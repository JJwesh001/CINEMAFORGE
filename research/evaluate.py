"""Held-out evaluation for CINEMAFORGE ForgeVideo research checkpoints.

Reports reconstruction L1/PSNR/temporal-difference error for the autoencoder,
or epsilon-prediction MSE for the conditional diffusion denoiser. These are
engineering diagnostics, not substitutes for human quality evaluation or FVD.
"""
from __future__ import annotations

import argparse
import math

import torch
import torch.nn.functional as F
from torch.utils.data import DataLoader

try:
    from .forge_components import ForgeVideoAutoencoder, ForgeTextEncoder
    from .forge_dataset import ForgeVideoDataset
    from .forge_video_model import ForgeVideoConfig, ForgeVideoDiffusionTransformer
    from .train import LinearNoiseSchedule
except ImportError:
    from forge_components import ForgeVideoAutoencoder, ForgeTextEncoder
    from forge_dataset import ForgeVideoDataset
    from forge_video_model import ForgeVideoConfig, ForgeVideoDiffusionTransformer
    from train import LinearNoiseSchedule


def _state_for_autoencoder(checkpoint):
    if checkpoint.get("format") == "cinemaforge-training-checkpoint-v1":
        args = checkpoint.get("extra", {}).get("args", {})
        return checkpoint.get("models", {}).get("autoencoder"), int(args.get("ae_channels", 32))
    return checkpoint.get("autoencoder"), 32


@torch.no_grad()
def evaluate(args):
    device = torch.device("cuda" if torch.cuda.is_available() else "cpu")
    data = ForgeVideoDataset(
        args.manifest, args.data_root, split="validation",
        frames=args.frames, height=args.height, width=args.width,
    )
    loader = DataLoader(data, batch_size=args.batch_size, shuffle=False, num_workers=args.workers)
    checkpoint = torch.load(args.checkpoint, map_location="cpu", weights_only=False)

    if args.stage == "autoencoder":
        weights, channels = _state_for_autoencoder(checkpoint)
        if not weights:
            raise ValueError("Checkpoint does not contain autoencoder weights.")
        model = ForgeVideoAutoencoder(base_channels=channels).to(device)
        model.load_state_dict(weights)
        model.eval()
        total_l1 = total_temporal = total_psnr = 0.0
        count = 0
        for batch in loader:
            video = batch["video"].to(device)
            reconstruction, _ = model(video)
            l1 = F.l1_loss(reconstruction, video)
            temporal = F.l1_loss(
                reconstruction[:, :, 1:] - reconstruction[:, :, :-1],
                video[:, :, 1:] - video[:, :, :-1],
            ) if video.shape[2] > 1 else l1.new_zeros(())
            mse = F.mse_loss(reconstruction, video).clamp_min(1e-10)
            total_l1 += float(l1) * video.shape[0]
            total_temporal += float(temporal) * video.shape[0]
            total_psnr += float(10 * torch.log10(4.0 / mse)) * video.shape[0]
            count += video.shape[0]
        print(f"validation_clips={count}")
        print(f"reconstruction_l1={total_l1/count:.6f}")
        print(f"temporal_difference_l1={total_temporal/count:.6f}")
        print(f"psnr_db={total_psnr/count:.3f}")
        return

    if checkpoint.get("stage") != "diffusion":
        raise ValueError("Diffusion evaluation requires a diffusion-stage checkpoint.")
    extra = checkpoint.get("extra", {})
    training_args = extra.get("args", {})
    ae_weights = extra.get("autoencoder")
    config_data = extra.get("config")
    model_states = checkpoint.get("models", {})
    if not all((ae_weights, config_data, model_states.get("text_encoder"), model_states.get("denoiser"))):
        raise ValueError("Diffusion checkpoint is missing required model components.")
    ae = ForgeVideoAutoencoder(base_channels=int(training_args.get("ae_channels", 32))).to(device)
    ae.load_state_dict(ae_weights)
    ae.eval()
    for parameter in ae.parameters():
        parameter.requires_grad_(False)
    text = ForgeTextEncoder(
        output_dim=int(config_data["text_dim"]),
        max_length=int(training_args.get("text_length", 160)),
        width=int(training_args.get("text_width", 256)),
        layers=int(training_args.get("text_layers", 4)),
        heads=int(training_args.get("text_heads", 4)),
    ).to(device)
    text.load_state_dict(model_states["text_encoder"])
    text.eval()
    config = ForgeVideoConfig(**config_data)
    denoiser = ForgeVideoDiffusionTransformer(config).to(device)
    denoiser.load_state_dict(
        checkpoint.get("ema", {}).get("module", model_states["denoiser"])
    )
    denoiser.eval()
    steps = int(extra.get("noise_steps", 1000))
    schedule = LinearNoiseSchedule(steps, device)
    total_loss = 0.0
    count = 0
    for batch in loader:
        video = batch["video"].to(device)
        latents = ae.encode(video)
        token_ids = text.tokenizer.batch(batch["caption"]).to(device)
        embeddings = text(token_ids)
        noise = torch.randn_like(latents)
        timesteps = torch.randint(0, steps, (video.shape[0],), device=device)
        noisy = schedule.add_noise(latents, noise, timesteps)
        prediction = denoiser(noisy, timesteps, embeddings)
        loss = F.mse_loss(prediction.float(), noise.float())
        total_loss += float(loss) * video.shape[0]
        count += video.shape[0]
    print(f"validation_clips={count}")
    print(f"conditional_epsilon_mse={total_loss/count:.6f}")
    print("This metric measures denoising fit only; it does not measure visual realism or prompt faithfulness.")


def main():
    parser = argparse.ArgumentParser(description="Evaluate a CINEMAFORGE checkpoint on held-out validation videos.")
    parser.add_argument("--manifest", required=True)
    parser.add_argument("--data-root", required=True)
    parser.add_argument("--checkpoint", required=True)
    parser.add_argument("--stage", choices=("autoencoder", "diffusion"), required=True)
    parser.add_argument("--frames", type=int, default=8)
    parser.add_argument("--height", type=int, default=64)
    parser.add_argument("--width", type=int, default=64)
    parser.add_argument("--batch-size", type=int, default=1)
    parser.add_argument("--workers", type=int, default=0)
    args = parser.parse_args()
    evaluate(args)


if __name__ == "__main__":
    main()
