"""Production-minded, resumable trainer for original CINEMAFORGE ForgeVideo.

Features: AMP (fp16/bf16), gradient accumulation, gradient clipping, EMA,
activation checkpointing, optional torch.compile, atomic checkpoints and resume.
No pretrained weights are loaded. Model quality depends on rights-cleared data
and sufficient compute; this is research software, not a trained model.
"""
from __future__ import annotations

import argparse
import math
from pathlib import Path

import torch
from torch import nn
from torch.utils.data import DataLoader

try:
    from .forge_components import ForgeVideoAutoencoder, ForgeTextEncoder
    from .forge_dataset import ForgeVideoDataset
    from .forge_video_model import ForgeVideoConfig, ForgeVideoDiffusionTransformer
    from .forge_training import (
        ExponentialMovingAverage, atomic_torch_save, autocast_context,
        capture_rng_state, make_grad_scaler, maybe_compile, resolve_precision,
        restore_rng_state, seed_everything,
    )
except ImportError:
    from forge_components import ForgeVideoAutoencoder, ForgeTextEncoder
    from forge_dataset import ForgeVideoDataset
    from forge_video_model import ForgeVideoConfig, ForgeVideoDiffusionTransformer
    from forge_training import (
        ExponentialMovingAverage, atomic_torch_save, autocast_context,
        capture_rng_state, make_grad_scaler, maybe_compile, resolve_precision,
        restore_rng_state, seed_everything,
    )


class LinearNoiseSchedule:
    def __init__(self, steps: int, device: torch.device):
        self.config = type("Config", (), {"num_train_timesteps": steps})()
        self.betas = torch.linspace(0.0001, 0.02, steps, device=device)
        self.alphas_cumprod = torch.cumprod(1.0 - self.betas, dim=0)

    def add_noise(self, clean, noise, timesteps):
        alpha = self.alphas_cumprod[timesteps].view(-1, 1, 1, 1, 1)
        return alpha.sqrt() * clean + (1.0 - alpha).sqrt() * noise


def save_training_state(path, stage, epoch, step, models, optimizer, scaler, ema=None, extra=None):
    payload = {
        "format": "cinemaforge-training-checkpoint-v1",
        "stage": stage,
        "epoch": epoch,
        "step": step,
        "models": {name: model.state_dict() for name, model in models.items()},
        "optimizer": optimizer.state_dict(),
        "scaler": scaler.state_dict(),
        "rng": capture_rng_state(),
        "extra": extra or {},
    }
    if ema is not None:
        payload["ema"] = ema.state_dict()
    atomic_torch_save(payload, path)


def restore_training_state(path, models, optimizer, scaler, ema=None, map_location="cpu"):
    state = torch.load(path, map_location=map_location, weights_only=False)
    if state.get("format") != "cinemaforge-training-checkpoint-v1":
        raise ValueError("Unsupported or legacy checkpoint format.")
    for name, model in models.items():
        if name not in state["models"]:
            raise ValueError(f"Checkpoint is missing model component: {name}")
        model.load_state_dict(state["models"][name])
    optimizer.load_state_dict(state["optimizer"])
    scaler.load_state_dict(state.get("scaler", {}))
    if ema is not None and "ema" in state:
        ema.load_state_dict(state["ema"])
    if "rng" in state:
        restore_rng_state(state["rng"])
    return int(state["epoch"]), int(state["step"]), state.get("extra", {})


def make_loader(args, split, device):
    dataset = ForgeVideoDataset(
        args.manifest, args.data_root, split=split,
        frames=args.frames, height=args.height, width=args.width,
    )
    return DataLoader(
        dataset, batch_size=args.batch_size, shuffle=(split == "train"),
        num_workers=args.workers, pin_memory=device.type == "cuda",
        persistent_workers=args.workers > 0,
        drop_last=(split == "train" and len(dataset) >= args.batch_size),
    )


def train_autoencoder(args, loader, device, dtype, use_scaler):
    model = ForgeVideoAutoencoder(base_channels=args.ae_channels).to(device)
    optimizer = torch.optim.AdamW(model.parameters(), lr=args.learning_rate, weight_decay=args.weight_decay)
    scaler = make_grad_scaler(device, use_scaler)
    start_epoch = step = 0
    if args.resume:
        start_epoch, step, _ = restore_training_state(
            args.resume, {"autoencoder": model}, optimizer, scaler, map_location=device
        )
    for epoch in range(start_epoch, args.epochs):
        model.train()
        optimizer.zero_grad(set_to_none=True)
        running = 0.0
        for batch_index, batch in enumerate(loader):
            video = batch["video"].to(device, non_blocking=True)
            with autocast_context(device, dtype):
                reconstruction, _ = model(video)
                pixel = nn.functional.l1_loss(reconstruction.float(), video.float())
                temporal = (
                    nn.functional.l1_loss(
                        (reconstruction[:, :, 1:] - reconstruction[:, :, :-1]).float(),
                        (video[:, :, 1:] - video[:, :, :-1]).float(),
                    ) if video.shape[2] > 1 else pixel.new_zeros(())
                )
                loss = (pixel + args.temporal_weight * temporal) / args.grad_accum
            scaler.scale(loss).backward()
            running += float(loss.detach()) * args.grad_accum
            boundary = (batch_index + 1) % args.grad_accum == 0 or batch_index + 1 == len(loader)
            if boundary:
                scaler.unscale_(optimizer)
                nn.utils.clip_grad_norm_(model.parameters(), args.grad_clip)
                scaler.step(optimizer)
                scaler.update()
                optimizer.zero_grad(set_to_none=True)
                step += 1
                if args.save_every and step % args.save_every == 0:
                    save_training_state(
                        args.output, "autoencoder", epoch, step,
                        {"autoencoder": model}, optimizer, scaler,
                        extra={"args": vars(args)},
                    )
            if step and step % args.log_every == 0:
                print(f"stage=autoencoder epoch={epoch+1}/{args.epochs} step={step} loss={running/(batch_index+1):.6f}")
        save_training_state(
            args.output, "autoencoder", epoch + 1, step,
            {"autoencoder": model}, optimizer, scaler,
            extra={"args": vars(args), "complete_epoch": epoch + 1},
        )
    print(f"Autoencoder training checkpoint saved: {args.output}")


def train_diffusion(args, loader, device, dtype, use_scaler):
    if not args.ae_checkpoint:
        raise ValueError("--ae-checkpoint is required for diffusion training.")
    ae_state = torch.load(args.ae_checkpoint, map_location="cpu", weights_only=False)
    if ae_state.get("format") == "cinemaforge-training-checkpoint-v1":
        if ae_state.get("stage") != "autoencoder":
            raise ValueError("Expected an autoencoder-stage checkpoint from CINEMAFORGE.")
        autoencoder_weights = ae_state.get("models", {}).get("autoencoder")
        saved_args = ae_state.get("extra", {}).get("args", {})
        saved_channels = int(saved_args.get("ae_channels", args.ae_channels))
    elif ae_state.get("stage") == "autoencoder":
        autoencoder_weights = ae_state.get("autoencoder")
        saved_channels = args.ae_channels
    else:
        raise ValueError("Expected an autoencoder-stage checkpoint from CINEMAFORGE.")
    if not autoencoder_weights:
        raise ValueError("Autoencoder checkpoint is missing its model weights.")
    if saved_channels != args.ae_channels:
        raise ValueError(f"Autoencoder checkpoint uses ae_channels={saved_channels}; pass the same value to diffusion training.")
    autoencoder = ForgeVideoAutoencoder(base_channels=args.ae_channels).to(device)
    autoencoder.load_state_dict(autoencoder_weights)
    autoencoder.eval()
    for parameter in autoencoder.parameters():
        parameter.requires_grad_(False)

    text_encoder = ForgeTextEncoder(
        output_dim=args.text_dim, max_length=args.text_length,
        width=args.text_width, layers=args.text_layers, heads=args.text_heads,
    ).to(device)
    config = ForgeVideoConfig(
        latent_channels=4, patch_size=args.patch_size, hidden_size=args.hidden_size,
        depth=args.depth, heads=args.heads, text_dim=args.text_dim, dropout=args.dropout,
    )
    denoiser = ForgeVideoDiffusionTransformer(config).to(device)
    denoiser.activation_checkpointing = bool(args.activation_checkpointing)
    trainable = list(text_encoder.parameters()) + list(denoiser.parameters())
    optimizer = torch.optim.AdamW(trainable, lr=args.learning_rate, weight_decay=args.weight_decay)
    scaler = make_grad_scaler(device, use_scaler)
    ema = ExponentialMovingAverage(denoiser, args.ema_decay) if args.ema_decay > 0 else None
    schedule = LinearNoiseSchedule(args.noise_steps, device)
    start_epoch = step = 0
    models = {"text_encoder": text_encoder, "denoiser": denoiser}
    if args.resume:
        start_epoch, step, _ = restore_training_state(
            args.resume, models, optimizer, scaler, ema, map_location=device
        )
    compiled_denoiser = maybe_compile(denoiser, args.compile)
    for epoch in range(start_epoch, args.epochs):
        denoiser.train()
        text_encoder.train()
        optimizer.zero_grad(set_to_none=True)
        running = 0.0
        for batch_index, batch in enumerate(loader):
            video = batch["video"].to(device, non_blocking=True)
            with torch.no_grad():
                latents = autoencoder.encode(video)
            token_ids = text_encoder.tokenizer.batch(batch["caption"]).to(device, non_blocking=True)
            with autocast_context(device, dtype):
                text_embeddings = text_encoder(token_ids)
                noise = torch.randn_like(latents)
                timesteps = torch.randint(0, args.noise_steps, (video.shape[0],), device=device)
                noisy = schedule.add_noise(latents, noise, timesteps)
                if args.activation_checkpointing:
                    # Checkpoint transformer blocks without retaining their activations.
                    prediction = compiled_denoiser(noisy, timesteps, text_embeddings)
                else:
                    prediction = compiled_denoiser(noisy, timesteps, text_embeddings)
                loss = nn.functional.mse_loss(prediction.float(), noise.float()) / args.grad_accum
            scaler.scale(loss).backward()
            running += float(loss.detach()) * args.grad_accum
            boundary = (batch_index + 1) % args.grad_accum == 0 or batch_index + 1 == len(loader)
            if boundary:
                scaler.unscale_(optimizer)
                nn.utils.clip_grad_norm_(trainable, args.grad_clip)
                scaler.step(optimizer)
                scaler.update()
                optimizer.zero_grad(set_to_none=True)
                step += 1
                if ema is not None:
                    ema.update(denoiser)
                if args.save_every and step % args.save_every == 0:
                    save_training_state(
                        args.output, "diffusion", epoch, step, models, optimizer, scaler, ema,
                        extra={"autoencoder": autoencoder.state_dict(), "config": config.__dict__, "noise_steps": args.noise_steps, "args": vars(args)},
                    )
            if step and step % args.log_every == 0:
                print(f"stage=diffusion epoch={epoch+1}/{args.epochs} step={step} loss={running/(batch_index+1):.6f}")
        save_training_state(
            args.output, "diffusion", epoch + 1, step, models, optimizer, scaler, ema,
            extra={"autoencoder": autoencoder.state_dict(), "config": config.__dict__, "noise_steps": args.noise_steps, "args": vars(args)},
        )
    print(f"Diffusion training checkpoint saved: {args.output}")
    print("Note: validation quality, prompt adherence and temporal consistency still require a held-out evaluation set.")


def main():
    parser = argparse.ArgumentParser(description="Train the original CINEMAFORGE ForgeVideo research model.")
    parser.add_argument("--manifest", required=True)
    parser.add_argument("--data-root", required=True)
    parser.add_argument("--stage", choices=("autoencoder", "diffusion"), required=True)
    parser.add_argument("--output", required=True)
    parser.add_argument("--ae-checkpoint")
    parser.add_argument("--resume")
    parser.add_argument("--epochs", type=int, default=1)
    parser.add_argument("--batch-size", type=int, default=1)
    parser.add_argument("--grad-accum", type=int, default=1)
    parser.add_argument("--frames", type=int, default=8)
    parser.add_argument("--height", type=int, default=64)
    parser.add_argument("--width", type=int, default=64)
    parser.add_argument("--workers", type=int, default=0)
    parser.add_argument("--learning-rate", type=float, default=1e-4)
    parser.add_argument("--weight-decay", type=float, default=0.01)
    parser.add_argument("--precision", choices=("auto", "fp32", "fp16", "bf16"), default="auto")
    parser.add_argument("--compile", action="store_true")
    parser.add_argument("--activation-checkpointing", action="store_true")
    parser.add_argument("--ae-channels", type=int, default=32)
    parser.add_argument("--text-dim", type=int, default=256)
    parser.add_argument("--text-width", type=int, default=256)
    parser.add_argument("--text-layers", type=int, default=4)
    parser.add_argument("--text-heads", type=int, default=4)
    parser.add_argument("--text-length", type=int, default=160)
    parser.add_argument("--patch-size", type=int, default=2)
    parser.add_argument("--hidden-size", type=int, default=192)
    parser.add_argument("--depth", type=int, default=4)
    parser.add_argument("--heads", type=int, default=6)
    parser.add_argument("--dropout", type=float, default=0.0)
    parser.add_argument("--noise-steps", type=int, default=1000)
    parser.add_argument("--ema-decay", type=float, default=0.999)
    parser.add_argument("--temporal-weight", type=float, default=0.25)
    parser.add_argument("--grad-clip", type=float, default=1.0)
    parser.add_argument("--save-every", type=int, default=500)
    parser.add_argument("--log-every", type=int, default=10)
    parser.add_argument("--seed", type=int, default=17)
    args = parser.parse_args()
    if min(args.epochs, args.batch_size, args.grad_accum, args.frames, args.height, args.width, args.noise_steps) < 1:
        parser.error("Epochs, batch, accumulation, frames, dimensions and noise steps must be positive.")
    if args.height % 16 or args.width % 16:
        parser.error("For the current autoencoder and denoiser, height and width must be divisible by 16.")
    if args.hidden_size % args.heads or args.text_width % args.text_heads:
        parser.error("hidden-size must divide by heads and text-width must divide by text-heads.")
    if args.patch_size < 1 or args.save_every < 0 or args.log_every < 1:
        parser.error("Invalid patch size or logging/checkpoint interval.")
    seed_everything(args.seed)
    device = torch.device("cuda" if torch.cuda.is_available() else "cpu")
    dtype, use_scaler, precision_name = resolve_precision(device, args.precision)
    if args.compile and not hasattr(torch, "compile"):
        parser.error("--compile requires a PyTorch build with torch.compile.")
    print(f"CINEMAFORGE ForgeVideo | device={device} | precision={precision_name} | compile={args.compile}")
    print("This trains from random initialization. There is no pretrained video model.")
    loader = make_loader(args, "train", device)
    if args.stage == "autoencoder":
        train_autoencoder(args, loader, device, dtype, use_scaler)
    else:
        train_diffusion(args, loader, device, dtype, use_scaler)


if __name__ == "__main__":
    main()
