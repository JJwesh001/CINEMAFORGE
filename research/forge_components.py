"""Original CINEMAFORGE video and text representation modules.

All modules are randomly initialized. No external model weights are loaded.
Video input/output layout: [B, C, T, H, W], RGB values normalized to [-1, 1].
"""
from __future__ import annotations

import torch
from torch import nn


class ForgeVideoAutoencoder(nn.Module):
    """Compact trainable 3D convolutional video autoencoder."""

    def __init__(self, latent_channels: int = 4, base_channels: int = 32):
        super().__init__()
        if latent_channels < 1 or base_channels < 8 or base_channels % 8:
            raise ValueError("latent_channels must be positive and base_channels a positive multiple of 8.")
        self.latent_channels = latent_channels
        self.encoder = nn.Sequential(
            nn.Conv3d(3, base_channels, (3, 4, 4), stride=(1, 2, 2), padding=(1, 1, 1)),
            nn.GroupNorm(8, base_channels),
            nn.SiLU(),
            nn.Conv3d(base_channels, base_channels * 2, (3, 4, 4), stride=(1, 2, 2), padding=(1, 1, 1)),
            nn.GroupNorm(8, base_channels * 2),
            nn.SiLU(),
            nn.Conv3d(base_channels * 2, latent_channels, 3, padding=1),
        )
        self.decoder = nn.Sequential(
            nn.Conv3d(latent_channels, base_channels * 2, 3, padding=1),
            nn.GroupNorm(8, base_channels * 2),
            nn.SiLU(),
            nn.ConvTranspose3d(base_channels * 2, base_channels, (3, 4, 4), stride=(1, 2, 2), padding=(1, 1, 1)),
            nn.GroupNorm(8, base_channels),
            nn.SiLU(),
            nn.ConvTranspose3d(base_channels, 3, (3, 4, 4), stride=(1, 2, 2), padding=(1, 1, 1)),
            nn.Tanh(),
        )

    def encode(self, video: torch.Tensor) -> torch.Tensor:
        if video.ndim != 5 or video.shape[1] != 3:
            raise ValueError("Expected RGB video tensor [B,3,T,H,W].")
        return self.encoder(video)

    def decode(self, latents: torch.Tensor) -> torch.Tensor:
        return self.decoder(latents)

    def forward(self, video: torch.Tensor):
        latents = self.encode(video)
        reconstruction = self.decode(latents)
        # Transposed convolutions can differ by one pixel for odd dimensions.
        reconstruction = reconstruction[..., :video.shape[-2], :video.shape[-1]]
        return reconstruction, latents


class ForgeByteTokenizer:
    """Deterministic UTF-8 byte tokenizer; 0 is padding, bytes map to 1..256."""

    pad_id = 0
    vocab_size = 257

    def __init__(self, max_length: int = 160):
        self.max_length = max_length

    def encode(self, text: str) -> torch.Tensor:
        if self.max_length < 1:
            raise ValueError("max_length must be positive.")
        raw = list(str(text).encode("utf-8")[: self.max_length]) or [32]
        ids = [value + 1 for value in raw]
        ids += [self.pad_id] * (self.max_length - len(ids))
        return torch.tensor(ids, dtype=torch.long)

    def batch(self, texts: list[str]) -> torch.Tensor:
        if not texts:
            raise ValueError("At least one caption is required.")
        return torch.stack([self.encode(text) for text in texts])


class ForgeTextEncoder(nn.Module):
    """Trainable from-scratch byte-level Transformer text encoder."""

    def __init__(
        self,
        output_dim: int = 256,
        max_length: int = 160,
        width: int = 256,
        layers: int = 4,
        heads: int = 4,
        dropout: float = 0.1,
    ):
        super().__init__()
        if width % heads:
            raise ValueError("width must be divisible by heads.")
        self.tokenizer = ForgeByteTokenizer(max_length=max_length)
        self.token_embedding = nn.Embedding(self.tokenizer.vocab_size, width, padding_idx=0)
        self.position_embedding = nn.Parameter(torch.randn(1, max_length, width) * 0.01)
        layer = nn.TransformerEncoderLayer(
            d_model=width, nhead=heads, dim_feedforward=width * 4,
            dropout=dropout, batch_first=True, norm_first=True, activation="gelu",
        )
        self.transformer = nn.TransformerEncoder(layer, num_layers=layers)
        self.norm = nn.LayerNorm(width)
        self.projection = nn.Linear(width, output_dim)

    def forward(self, token_ids: torch.Tensor) -> torch.Tensor:
        if token_ids.ndim != 2 or token_ids.shape[1] > self.position_embedding.shape[1]:
            raise ValueError("Token IDs must have shape [B,L] within configured max_length.")
        padding_mask = token_ids.eq(self.tokenizer.pad_id)
        x = self.token_embedding(token_ids) + self.position_embedding[:, :token_ids.shape[1]]
        x = self.transformer(x, src_key_padding_mask=padding_mask)
        return self.projection(self.norm(x))
