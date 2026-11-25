"""Generate a short research sample from a trained CINEMAFORGE checkpoint.

This is a DDIM-style latent sampler for the project's own trained weights.
It cannot produce meaningful output from randomly initialized weights.
"""
from __future__ import annotations

import argparse
from pathlib import Path

import torch

try:
    from .forge_components import ForgeVideoAutoencoder, ForgeTextEncoder
    from .forge_video_model import ForgeVideoConfig, ForgeVideoDiffusionTransformer
except ImportError:
    from forge_components import ForgeVideoAutoencoder, ForgeTextEncoder
    from forge_video_model import ForgeVideoConfig, ForgeVideoDiffusionTransformer


@torch.no_grad()
def sample(checkpoint_path, prompt, output_path, frames=8, height=64, width=64, steps=30, seed=17):
    if height % 8 or width % 8:
        raise ValueError("Height and width must be divisible by 8.")
    if frames < 2 or steps < 2:
        raise ValueError("frames and steps must be at least 2.")
    device = torch.device("cuda" if torch.cuda.is_available() else "cpu")
    checkpoint = torch.load(checkpoint_path, map_location="cpu", weights_only=False)
    if checkpoint.get("stage") != "diffusion":
        raise ValueError("Expected a trained ForgeVideo diffusion checkpoint.")
    torch.manual_seed(seed)

    # Accept both the early prototype checkpoint and the resumable trainer format.
    if checkpoint.get("format") == "cinemaforge-training-checkpoint-v1":
        extra = checkpoint.get("extra", {})
        autoencoder_state = extra.get("autoencoder")
        model_states = checkpoint.get("models", {})
        text_state = model_states.get("text_encoder")
        denoiser_state = (
            checkpoint.get("ema", {}).get("module")
            if checkpoint.get("ema") else model_states.get("denoiser")
        )
        model_config = extra.get("config")
        training_args = extra.get("args", {})
        text_cfg = {
            "max_length": training_args.get("text_length", 160),
            "width": training_args.get("text_width", 256),
            "layers": training_args.get("text_layers", 4),
            "heads": training_args.get("text_heads", 4),
        }
        ae_channels = training_args.get("ae_channels", 32)
        train_steps = int(extra.get("noise_steps", 1000))
    else:
        autoencoder_state = checkpoint.get("autoencoder")
        text_state = checkpoint.get("text_encoder")
        denoiser_state = checkpoint.get("denoiser")
        model_config = checkpoint.get("model_config")
        text_cfg = checkpoint.get("tokenizer", {})
        ae_channels = 32
        train_steps = int(checkpoint.get("noise_steps", 1000))
    if not all((autoencoder_state, text_state, denoiser_state, model_config)):
        raise ValueError("Checkpoint is incomplete: missing encoder, text model or denoiser weights.")

    autoencoder = ForgeVideoAutoencoder(base_channels=int(ae_channels)).to(device)
    autoencoder.load_state_dict(autoencoder_state)
    text_encoder = ForgeTextEncoder(
        output_dim=model_config["text_dim"],
        max_length=int(text_cfg.get("max_length", 160)),
        width=int(text_cfg.get("width", 256)),
        layers=int(text_cfg.get("layers", 4)),
        heads=int(text_cfg.get("heads", 4)),
    ).to(device)
    text_encoder.load_state_dict(text_state)
    config = ForgeVideoConfig(**model_config)
    denoiser = ForgeVideoDiffusionTransformer(config).to(device)
    denoiser.load_state_dict(denoiser_state)
    autoencoder.eval()
    text_encoder.eval()
    denoiser.eval()

    token_ids = text_encoder.tokenizer.batch([prompt]).to(device)
    text = text_encoder(token_ids)
    latent_shape = (1, config.latent_channels, frames, height // 4, width // 4)
    latents = torch.randn(latent_shape, device=device)

    betas = torch.linspace(0.0001, 0.02, train_steps, device=device)
    alpha_bar = torch.cumprod(1.0 - betas, dim=0)
    indices = torch.linspace(train_steps - 1, 0, steps, device=device).long().unique_consecutive()
    for position, timestep in enumerate(indices):
        t = int(timestep.item())
        t_batch = torch.tensor([t], device=device, dtype=torch.long)
        predicted_noise = denoiser(latents, t_batch, text)
        a_t = alpha_bar[t]
        a_previous = alpha_bar[int(indices[position + 1].item())] if position + 1 < len(indices) else torch.tensor(1.0, device=device)
        clean_estimate = (latents - (1.0 - a_t).sqrt() * predicted_noise) / a_t.sqrt()
        latents = a_previous.sqrt() * clean_estimate + (1.0 - a_previous).sqrt() * predicted_noise

    video = autoencoder.decode(latents).clamp(-1, 1)[0]
    video = ((video.permute(1, 2, 3, 0) + 1.0) * 127.5).round().byte().cpu().numpy()
    try:
        import cv2
    except ImportError as exc:
        raise RuntimeError("MP4 export requires opencv-python-headless.") from exc
    destination = Path(output_path)
    destination.parent.mkdir(parents=True, exist_ok=True)
    writer = cv2.VideoWriter(
        str(destination), cv2.VideoWriter_fourcc(*"mp4v"), 8.0, (width, height)
    )
    if not writer.isOpened():
        raise RuntimeError("Could not initialize MP4 writer; check OpenCV codec support.")
    for frame in video:
        writer.write(cv2.cvtColor(frame, cv2.COLOR_RGB2BGR))
    writer.release()
    print(f"Saved research sample to {destination}")


def main():
    parser = argparse.ArgumentParser(description="Sample a trained CINEMAFORGE ForgeVideo model.")
    parser.add_argument("--checkpoint", required=True)
    parser.add_argument("--prompt", required=True)
    parser.add_argument("--output", default="forge-sample.mp4")
    parser.add_argument("--frames", type=int, default=8)
    parser.add_argument("--height", type=int, default=64)
    parser.add_argument("--width", type=int, default=64)
    parser.add_argument("--steps", type=int, default=30)
    parser.add_argument("--seed", type=int, default=17)
    args = parser.parse_args()
    sample(args.checkpoint, args.prompt, args.output, args.frames, args.height, args.width, args.steps, args.seed)


if __name__ == "__main__":
    main()
