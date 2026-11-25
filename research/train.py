"""Command-line training entry point for the original CINEMAFORGE research model.

Example:
  python -m research.train --manifest ./data/manifest.jsonl --data-root ./data \
      --stage autoencoder --epochs 2 --output ./checkpoints/forge-ae.pt
  python -m research.train --manifest ./data/manifest.jsonl --data-root ./data \
      --stage diffusion --ae-checkpoint ./checkpoints/forge-ae.pt \
      --epochs 2 --output ./checkpoints/forge-video.pt

This script trains research prototypes; it does not promise production video quality.
"""
from __future__ import annotations

import argparse
import random
from pathlib import Path

import torch
from torch import nn
from torch.utils.data import DataLoader

try:
    from .forge_components import ForgeVideoAutoencoder, ForgeTextEncoder
    from .forge_dataset import ForgeVideoDataset
    from .forge_video_model import ForgeVideoConfig, ForgeVideoDiffusionTransformer
except ImportError:  # Supports direct execution from the research directory.
    from forge_components import ForgeVideoAutoencoder, ForgeTextEncoder
    from forge_dataset import ForgeVideoDataset
    from forge_video_model import ForgeVideoConfig, ForgeVideoDiffusionTransformer


class LinearNoiseSchedule:
    def __init__(self, steps: int = 1000, device="cpu"):
        self.config = type("Config", (), {"num_train_timesteps": steps})()
        self.betas = torch.linspace(0.0001, 0.02, steps, device=device)
        self.alphas_cumprod = torch.cumprod(1.0 - self.betas, dim=0)

    def add_noise(self, clean, noise, timesteps):
        alpha = self.alphas_cumprod[timesteps].view(-1, 1, 1, 1, 1)
        return alpha.sqrt() * clean + (1.0 - alpha).sqrt() * noise


def seed_everything(seed: int):
    random.seed(seed)
    torch.manual_seed(seed)
    if torch.cuda.is_available():
        torch.cuda.manual_seed_all(seed)


def save_checkpoint(path, **items):
    destination = Path(path)
    destination.parent.mkdir(parents=True, exist_ok=True)
    temporary = destination.with_suffix(destination.suffix + ".tmp")
    torch.save(items, temporary)
    temporary.replace(destination)


def main():
    parser = argparse.ArgumentParser(description="Train CINEMAFORGE ForgeVideo research models.")
    parser.add_argument("--manifest", required=True)
    parser.add_argument("--data-root", required=True)
    parser.add_argument("--stage", choices=("autoencoder", "diffusion"), required=True)
    parser.add_argument("--output", required=True)
    parser.add_argument("--ae-checkpoint")
    parser.add_argument("--epochs", type=int, default=1)
    parser.add_argument("--batch-size", type=int, default=1)
    parser.add_argument("--frames", type=int, default=8)
    parser.add_argument("--height", type=int, default=64)
    parser.add_argument("--width", type=int, default=64)
    parser.add_argument("--learning-rate", type=float, default=1e-4)
    parser.add_argument("--workers", type=int, default=0)
    parser.add_argument("--seed", type=int, default=17)
    parser.add_argument("--max-steps", type=int, default=0, help="Optional smoke-test cap; 0 means no cap.")
    args = parser.parse_args()

    if args.epochs < 1 or args.batch_size < 1:
        parser.error("--epochs and --batch-size must be positive.")
    seed_everything(args.seed)
    device = torch.device("cuda" if torch.cuda.is_available() else "cpu")
    dataset = ForgeVideoDataset(
        args.manifest, args.data_root, split="train",
        frames=args.frames, height=args.height, width=args.width,
    )
    loader = DataLoader(
        dataset, batch_size=args.batch_size, shuffle=True,
        num_workers=args.workers, pin_memory=device.type == "cuda",
    )
    autoencoder = ForgeVideoAutoencoder().to(device)

    if args.stage == "autoencoder":
        trainable = list(autoencoder.parameters())
        optimizer = torch.optim.AdamW(trainable, lr=args.learning_rate)
        autoencoder.train()
        step = 0
        for epoch in range(args.epochs):
            for batch in loader:
                video = batch["video"].to(device)
                reconstruction, _ = autoencoder(video)
                reconstruction_loss = nn.functional.l1_loss(reconstruction, video)
                # Encourage adjacent reconstructed frames to preserve temporal change.
                if video.shape[2] > 1:
                    temporal_loss = nn.functional.l1_loss(
                        reconstruction[:, :, 1:] - reconstruction[:, :, :-1],
                        video[:, :, 1:] - video[:, :, :-1],
                    )
                else:
                    temporal_loss = reconstruction_loss.new_zeros(())
                loss = reconstruction_loss + 0.25 * temporal_loss
                optimizer.zero_grad(set_to_none=True)
                loss.backward()
                nn.utils.clip_grad_norm_(trainable, 1.0)
                optimizer.step()
                step += 1
                print(f"epoch={epoch + 1} step={step} loss={loss.item():.5f} recon={reconstruction_loss.item():.5f}")
                if args.max_steps and step >= args.max_steps:
                    break
            if args.max_steps and step >= args.max_steps:
                break
        save_checkpoint(args.output, stage="autoencoder", autoencoder=autoencoder.state_dict(), config={"latent_channels": 4})
        print(f"Saved autoencoder checkpoint: {args.output}")
        return

    if not args.ae_checkpoint:
        parser.error("--ae-checkpoint is required for diffusion stage.")
    checkpoint = torch.load(args.ae_checkpoint, map_location="cpu", weights_only=False)
    if checkpoint.get("stage") != "autoencoder" or "autoencoder" not in checkpoint:
        parser.error("Autoencoder checkpoint is not a CINEMAFORGE autoencoder checkpoint.")
    autoencoder.load_state_dict(checkpoint["autoencoder"])
    autoencoder.eval()
    for parameter in autoencoder.parameters():
        parameter.requires_grad_(False)

    text_encoder = ForgeTextEncoder(output_dim=256).to(device)
    model_config = ForgeVideoConfig(
        latent_channels=4, patch_size=2, hidden_size=192,
        depth=4, heads=6, text_dim=256, dropout=0.0,
    )
    denoiser = ForgeVideoDiffusionTransformer(model_config).to(device)
    optimizer = torch.optim.AdamW(
        list(text_encoder.parameters()) + list(denoiser.parameters()),
        lr=args.learning_rate,
    )
    schedule = LinearNoiseSchedule(device=device)
    step = 0
    for epoch in range(args.epochs):
        denoiser.train()
        text_encoder.train()
        for batch in loader:
            video = batch["video"].to(device)
            with torch.no_grad():
                latents = autoencoder.encode(video)
            token_ids = text_encoder.tokenizer.batch(batch["caption"]).to(device)
            text_embeddings = text_encoder(token_ids)
            noise = torch.randn_like(latents)
            timesteps = torch.randint(0, schedule.config.num_train_timesteps, (video.shape[0],), device=device)
            noisy = schedule.add_noise(latents, noise, timesteps)
            predicted = denoiser(noisy, timesteps, text_embeddings)
            loss = nn.functional.mse_loss(predicted.float(), noise.float())
            optimizer.zero_grad(set_to_none=True)
            loss.backward()
            nn.utils.clip_grad_norm_(
                list(text_encoder.parameters()) + list(denoiser.parameters()), 1.0
            )
            optimizer.step()
            step += 1
            print(f"epoch={epoch + 1} step={step} diffusion_loss={loss.item():.5f}")
            if args.max_steps and step >= args.max_steps:
                break
        if args.max_steps and step >= args.max_steps:
            break
    save_checkpoint(
        args.output, stage="diffusion",
        autoencoder=autoencoder.state_dict(),
        text_encoder=text_encoder.state_dict(),
        denoiser=denoiser.state_dict(),
        model_config=model_config.__dict__,
        tokenizer={"type": "utf8-byte", "max_length": text_encoder.tokenizer.max_length},
        noise_steps=schedule.config.num_train_timesteps,
    )
    print(f"Saved ForgeVideo diffusion checkpoint: {args.output}")


if __name__ == "__main__":
    main()
