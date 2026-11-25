"""
CINEMAFORGE ForgeVideo: original research architecture.

This is a from-scratch, randomly initialized spatiotemporal diffusion-transformer
skeleton. It is NOT a pretrained generator and cannot produce realistic videos
until trained on a large, properly licensed video dataset using substantial
GPU compute.

Input latents: [batch, channels, frames, height, width]
Text conditioning: [batch, text_tokens, text_dim]
Output: predicted diffusion noise with the same shape as input latents.

The design factorizes attention into within-frame spatial attention and
across-frame temporal attention, then applies text cross-attention. This is
an original CINEMAFORGE implementation informed by public research principles,
not copied source code or weights.
"""
from __future__ import annotations

import math
from dataclasses import dataclass
from typing import Optional

import torch
from torch import nn
from torch.utils.checkpoint import checkpoint


@dataclass
class ForgeVideoConfig:
    latent_channels: int = 4
    patch_size: int = 2
    hidden_size: int = 384
    depth: int = 8
    heads: int = 6
    text_dim: int = 768
    mlp_ratio: float = 4.0
    dropout: float = 0.0

    def __post_init__(self):
        if self.latent_channels < 1 or self.patch_size < 1:
            raise ValueError("latent_channels and patch_size must be positive.")
        if self.hidden_size < 1 or self.depth < 1 or self.heads < 1:
            raise ValueError("hidden_size, depth and heads must be positive.")
        if self.hidden_size % self.heads:
            raise ValueError("hidden_size must be divisible by heads.")
        if self.text_dim < 1 or self.mlp_ratio <= 0:
            raise ValueError("text_dim and mlp_ratio must be positive.")
        if not 0 <= self.dropout < 1:
            raise ValueError("dropout must be in [0, 1).")


def sinusoidal_embedding(timesteps: torch.Tensor, dim: int) -> torch.Tensor:
    """Create continuous sinusoidal embeddings for diffusion timesteps."""
    half = dim // 2
    scale = math.log(10000) / max(half - 1, 1)
    frequencies = torch.exp(
        torch.arange(half, device=timesteps.device, dtype=torch.float32) * -scale
    )
    angles = timesteps.float().reshape(-1, 1) * frequencies.reshape(1, -1)
    embedding = torch.cat([angles.sin(), angles.cos()], dim=-1)
    if dim % 2:
        embedding = torch.nn.functional.pad(embedding, (0, 1))
    return embedding


class FeedForward(nn.Module):
    def __init__(self, width: int, ratio: float, dropout: float):
        super().__init__()
        inner = int(width * ratio)
        self.net = nn.Sequential(
            nn.Linear(width, inner),
            nn.GELU(approximate="tanh"),
            nn.Dropout(dropout),
            nn.Linear(inner, width),
            nn.Dropout(dropout),
        )

    def forward(self, x: torch.Tensor) -> torch.Tensor:
        return self.net(x)


class FactorizedVideoBlock(nn.Module):
    """Spatial self-attention, temporal self-attention, text cross-attention."""

    def __init__(self, cfg: ForgeVideoConfig):
        super().__init__()
        w = cfg.hidden_size
        self.spatial_norm = nn.LayerNorm(w)
        self.spatial_attention = nn.MultiheadAttention(
            w, cfg.heads, dropout=cfg.dropout, batch_first=True
        )
        self.temporal_norm = nn.LayerNorm(w)
        self.temporal_attention = nn.MultiheadAttention(
            w, cfg.heads, dropout=cfg.dropout, batch_first=True
        )
        self.text_norm = nn.LayerNorm(w)
        self.text_context_norm = nn.LayerNorm(w)
        self.text_attention = nn.MultiheadAttention(
            w, cfg.heads, dropout=cfg.dropout, batch_first=True
        )
        self.mlp_norm = nn.LayerNorm(w)
        self.mlp = FeedForward(w, cfg.mlp_ratio, cfg.dropout)
        self.time_affine = nn.Sequential(nn.SiLU(), nn.Linear(w, w * 2))

    def forward(
        self,
        x: torch.Tensor,
        text: torch.Tensor,
        time_condition: torch.Tensor,
        frames: int,
        patches_per_frame: int,
    ) -> torch.Tensor:
        batch, _, width = x.shape
        scale, shift = self.time_affine(time_condition).chunk(2, dim=-1)
        x = x * (1 + scale[:, None, :]) + shift[:, None, :]

        # Attend over spatial patches independently in each frame.
        spatial = x.reshape(batch * frames, patches_per_frame, width)
        q = self.spatial_norm(spatial)
        spatial = spatial + self.spatial_attention(q, q, q, need_weights=False)[0]
        x = spatial.reshape(batch, frames * patches_per_frame, width)

        # Attend over time independently at each spatial patch location.
        temporal = x.reshape(batch, frames, patches_per_frame, width)
        temporal = temporal.permute(0, 2, 1, 3).reshape(
            batch * patches_per_frame, frames, width
        )
        q = self.temporal_norm(temporal)
        temporal = temporal + self.temporal_attention(q, q, q, need_weights=False)[0]
        x = temporal.reshape(batch, patches_per_frame, frames, width)
        x = x.permute(0, 2, 1, 3).reshape(batch, frames * patches_per_frame, width)

        q = self.text_norm(x)
        context = self.text_context_norm(text)
        x = x + self.text_attention(q, context, context, need_weights=False)[0]
        x = x + self.mlp(self.mlp_norm(x))
        return x


class ForgeVideoDiffusionTransformer(nn.Module):
    """
    CINEMAFORGE's initial trainable video denoiser.

    A separate video autoencoder and text encoder must be trained or selected
    and connected before end-to-end text-to-video training can happen.
    """

    def __init__(self, config: Optional[ForgeVideoConfig] = None):
        super().__init__()
        self.config = config or ForgeVideoConfig()
        self.activation_checkpointing = False
        c = self.config
        self.patch_in = nn.Conv3d(
            c.latent_channels,
            c.hidden_size,
            kernel_size=(1, c.patch_size, c.patch_size),
            stride=(1, c.patch_size, c.patch_size),
        )
        self.text_projection = nn.Linear(c.text_dim, c.hidden_size)
        self.temporal_position = nn.Parameter(torch.randn(1, c.hidden_size, 64) * 0.01)
        self.spatial_position = nn.Parameter(torch.randn(1, c.hidden_size, 32, 32) * 0.01)
        self.time_mlp = nn.Sequential(
            nn.Linear(c.hidden_size, c.hidden_size * 4),
            nn.SiLU(),
            nn.Linear(c.hidden_size * 4, c.hidden_size),
        )
        self.blocks = nn.ModuleList(
            [FactorizedVideoBlock(c) for _ in range(c.depth)]
        )
        self.output_norm = nn.LayerNorm(c.hidden_size)
        self.patch_out = nn.Linear(
            c.hidden_size,
            c.latent_channels * c.patch_size * c.patch_size,
        )
        self._initialize()

    def _initialize(self) -> None:
        nn.init.xavier_uniform_(self.patch_in.weight.flatten(1))
        nn.init.zeros_(self.patch_in.bias)
        nn.init.zeros_(self.patch_out.weight)
        nn.init.zeros_(self.patch_out.bias)

    def forward(
        self,
        noisy_video_latents: torch.Tensor,
        timesteps: torch.Tensor,
        text_embeddings: torch.Tensor,
    ) -> torch.Tensor:
        if noisy_video_latents.ndim != 5:
            raise ValueError("Video latents must have shape [B,C,T,H,W].")
        batch, channels, frames, height, width = noisy_video_latents.shape
        if channels != self.config.latent_channels:
            raise ValueError(f"Expected {self.config.latent_channels} latent channels, received {channels}.")
        if timesteps.ndim != 1 or timesteps.shape[0] != batch:
            raise ValueError("timesteps must have shape [B] matching the video batch.")
        if text_embeddings.ndim != 3 or text_embeddings.shape[0] != batch:
            raise ValueError("text_embeddings must have shape [B,L,text_dim].")
        if text_embeddings.shape[2] != self.config.text_dim:
            raise ValueError(f"Expected text embedding width {self.config.text_dim}.")
        if frames < 1:
            raise ValueError("Video must contain at least one frame.")
        p = self.config.patch_size
        if height % p or width % p:
            raise ValueError("Latent height and width must be divisible by patch_size.")

        tokens = self.patch_in(noisy_video_latents)
        _, _, patched_frames, grid_h, grid_w = tokens.shape
        patches_per_frame = grid_h * grid_w
        tokens = tokens.permute(0, 2, 3, 4, 1).reshape(
            batch, patched_frames * patches_per_frame, self.config.hidden_size
        )
        # Explicit space/time coordinates prevent permutation-equivariant ambiguity.
        temporal_pos = torch.nn.functional.interpolate(
            self.temporal_position, size=patched_frames, mode="linear", align_corners=False
        ).transpose(1, 2).unsqueeze(2)
        spatial_pos = torch.nn.functional.interpolate(
            self.spatial_position, size=(grid_h, grid_w), mode="bilinear", align_corners=False
        ).flatten(2).transpose(1, 2).unsqueeze(1)
        position = (temporal_pos + spatial_pos).reshape(
            1, patched_frames * patches_per_frame, self.config.hidden_size
        )
        tokens = tokens + position

        text = self.text_projection(text_embeddings)
        time_condition = self.time_mlp(
            sinusoidal_embedding(timesteps, self.config.hidden_size)
        )
        for block in self.blocks:
            if self.training and self.activation_checkpointing:
                tokens = checkpoint(
                    block, tokens, text, time_condition, patched_frames,
                    patches_per_frame, use_reentrant=False
                )
            else:
                tokens = block(
                    tokens, text, time_condition, patched_frames, patches_per_frame
                )

        tokens = self.patch_out(self.output_norm(tokens))
        tokens = tokens.reshape(
            batch, patched_frames, grid_h, grid_w,
            self.config.latent_channels, p, p
        )
        # Fold patch axes back into the latent video tensor.
        tokens = tokens.permute(0, 4, 1, 2, 5, 3, 6)
        prediction = tokens.reshape(
            batch, self.config.latent_channels, patched_frames,
            grid_h * p, grid_w * p
        )
        return prediction


def diffusion_training_loss(
    model: ForgeVideoDiffusionTransformer,
    clean_video_latents: torch.Tensor,
    text_embeddings: torch.Tensor,
    noise_scheduler,
) -> torch.Tensor:
    """Simple epsilon-prediction objective; scheduler supplies add_noise()."""
    noise = torch.randn_like(clean_video_latents)
    batch = clean_video_latents.shape[0]
    timesteps = torch.randint(
        0, noise_scheduler.config.num_train_timesteps, (batch,),
        device=clean_video_latents.device, dtype=torch.long,
    )
    noisy = noise_scheduler.add_noise(clean_video_latents, noise, timesteps)
    predicted_noise = model(noisy, timesteps, text_embeddings)
    return torch.nn.functional.mse_loss(predicted_noise.float(), noise.float())
