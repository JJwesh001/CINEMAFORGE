import json

import pytest
import torch

from research.forge_components import ForgeByteTokenizer, ForgeTextEncoder, ForgeVideoAutoencoder
from research.forge_dataset import validate_manifest
from research.forge_video_model import ForgeVideoConfig, ForgeVideoDiffusionTransformer
from research.forge_training import ExponentialMovingAverage, resolve_precision


def test_video_autoencoder_preserves_shape_and_gradients():
    model = ForgeVideoAutoencoder(latent_channels=4, base_channels=16)
    video = torch.randn(1, 3, 4, 32, 32)
    reconstruction, latents = model(video)
    assert reconstruction.shape == video.shape
    assert latents.shape == (1, 4, 4, 8, 8)
    reconstruction.mean().backward()
    assert model.encoder[0].weight.grad is not None


def test_byte_tokenizer_and_text_encoder():
    tokenizer = ForgeByteTokenizer(max_length=24)
    ids = tokenizer.batch(["A girl reads.", "A hero flies."])
    assert ids.shape == (2, 24)
    assert ids.max().item() <= 256
    encoder = ForgeTextEncoder(output_dim=32, max_length=24, width=32, layers=1, heads=4)
    result = encoder(ids)
    assert result.shape == (2, 24, 32)
    assert torch.isfinite(result).all()


def test_video_transformer_preserves_frame_and_spatial_shape():
    config = ForgeVideoConfig(
        latent_channels=4, patch_size=2, hidden_size=48,
        depth=1, heads=4, text_dim=32, dropout=0.0,
    )
    model = ForgeVideoDiffusionTransformer(config)
    video = torch.randn(2, 4, 3, 8, 10)
    timesteps = torch.tensor([2, 7])
    text = torch.randn(2, 12, 32)
    prediction = model(video, timesteps, text)
    assert prediction.shape == video.shape
    prediction.square().mean().backward()
    assert model.patch_in.weight.grad is not None


def test_manifest_requires_verified_rights_and_safe_paths(tmp_path):
    video = tmp_path / "sample.mp4"
    video.write_bytes(b"placeholder")
    manifest = tmp_path / "manifest.jsonl"
    row = {
        "video": "sample.mp4",
        "caption": "A red ball rolls across the floor.",
        "creator": "CINEMAFORGE test creator",
        "source_record": "internal test footage permission record",
        "rights_basis": "owned",
        "rights_verified": True,
        "license": "CINEMAFORGE-owned test footage",
        "split": "train",
    }
    manifest.write_text(json.dumps(row) + "\n", encoding="utf-8")
    records = validate_manifest(manifest, tmp_path, "train")
    assert len(records) == 1
    assert records[0]["_resolved_video"] == str(video.resolve())

    row["rights_verified"] = False
    manifest.write_text(json.dumps(row) + "\n", encoding="utf-8")
    with pytest.raises(ValueError, match="rights_verified"):
        validate_manifest(manifest, tmp_path, "train")


def test_manifest_rejects_path_escape(tmp_path):
    outside = tmp_path.parent / "outside.mp4"
    outside.write_bytes(b"not a real video")
    manifest = tmp_path / "manifest.jsonl"
    row = {
        "video": "../outside.mp4",
        "caption": "Test caption",
        "creator": "Creator",
        "source_record": "Permission record",
        "rights_basis": "consented",
        "rights_verified": True,
        "license": "Consented test footage",
        "split": "train",
    }
    manifest.write_text(json.dumps(row) + "\n", encoding="utf-8")
    with pytest.raises(ValueError, match="escapes data_root"):
        validate_manifest(manifest, tmp_path, "train")



def test_transformer_activation_checkpointing_backward():
    config = ForgeVideoConfig(
        latent_channels=4, patch_size=2, hidden_size=48,
        depth=2, heads=4, text_dim=32, dropout=0.0,
    )
    model = ForgeVideoDiffusionTransformer(config)
    model.activation_checkpointing = True
    model.train()
    video = torch.randn(1, 4, 2, 8, 8, requires_grad=True)
    text = torch.randn(1, 6, 32, requires_grad=True)
    output = model(video, torch.tensor([10]), text)
    output.mean().backward()
    assert video.grad is not None
    assert text.grad is not None


def test_transformer_rejects_wrong_text_embedding_width():
    model = ForgeVideoDiffusionTransformer(ForgeVideoConfig(
        latent_channels=4, patch_size=2, hidden_size=48,
        depth=1, heads=4, text_dim=32,
    ))
    with pytest.raises(ValueError, match="text embedding width"):
        model(torch.randn(1, 4, 2, 8, 8), torch.tensor([3]), torch.randn(1, 4, 16))


def test_ema_tracks_model_weights():
    model = torch.nn.Linear(3, 2)
    ema = ExponentialMovingAverage(model, decay=0.5)
    with torch.no_grad():
        model.weight.add_(2.0)
    ema.update(model)
    assert torch.allclose(ema.module.weight, model.weight - 1.0)


def test_cpu_precision_resolves_to_fp32():
    dtype, scaler, label = resolve_precision(torch.device("cpu"), "auto")
    assert dtype == torch.float32
    assert scaler is False
    assert label == "fp32"
