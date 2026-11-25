"""High-performance training utilities for CINEMAFORGE ForgeVideo.

Supports automatic mixed precision, gradient accumulation, EMA weights,
optional torch.compile, resumable RNG snapshots and atomic checkpoints.
"""
from __future__ import annotations

import copy
import os
import random
import tempfile
from contextlib import nullcontext
from pathlib import Path
from typing import Any

import numpy as np
import torch
from torch import nn


def seed_everything(seed: int, deterministic: bool = False) -> None:
    random.seed(seed)
    np.random.seed(seed)
    torch.manual_seed(seed)
    if torch.cuda.is_available():
        torch.cuda.manual_seed_all(seed)
    if deterministic:
        torch.backends.cudnn.benchmark = False
        torch.backends.cudnn.deterministic = True
    else:
        torch.backends.cudnn.benchmark = True


def resolve_precision(device: torch.device, requested: str = "auto"):
    if requested not in {"auto", "fp32", "fp16", "bf16"}:
        raise ValueError("precision must be auto, fp32, fp16 or bf16")
    if device.type != "cuda":
        return torch.float32, False, "fp32"
    if requested == "auto":
        if torch.cuda.is_bf16_supported():
            return torch.bfloat16, False, "bf16"
        return torch.float16, True, "fp16"
    if requested == "fp32":
        return torch.float32, False, "fp32"
    if requested == "bf16":
        if not torch.cuda.is_bf16_supported():
            raise RuntimeError("This CUDA device does not support bfloat16.")
        return torch.bfloat16, False, "bf16"
    return torch.float16, True, "fp16"


def autocast_context(device: torch.device, dtype: torch.dtype):
    if device.type == "cuda" and dtype in (torch.float16, torch.bfloat16):
        return torch.autocast(device_type="cuda", dtype=dtype)
    return nullcontext()


class ExponentialMovingAverage:
    """EMA shadow copy; keeps inference weights smoother than raw updates."""

    def __init__(self, model: nn.Module, decay: float = 0.999):
        if not 0.0 < decay < 1.0:
            raise ValueError("EMA decay must be between 0 and 1.")
        self.module = copy.deepcopy(model).eval()
        self.decay = float(decay)
        for parameter in self.module.parameters():
            parameter.requires_grad_(False)

    @torch.no_grad()
    def update(self, model: nn.Module) -> None:
        source = model.module if hasattr(model, "module") else model
        target_params = dict(self.module.named_parameters())
        for name, parameter in source.named_parameters():
            target = target_params[name]
            target.lerp_(parameter.detach().to(device=target.device, dtype=target.dtype), 1.0 - self.decay)
        source_buffers = dict(source.named_buffers())
        for name, target in self.module.named_buffers():
            if name in source_buffers:
                target.copy_(source_buffers[name].detach().to(device=target.device, dtype=target.dtype))

    def state_dict(self):
        return {"decay": self.decay, "module": self.module.state_dict()}

    def load_state_dict(self, state):
        self.decay = float(state["decay"])
        self.module.load_state_dict(state["module"])


def make_grad_scaler(device: torch.device, enabled: bool):
    # GradScaler is only needed for CUDA float16; bf16 has a wider exponent.
    return torch.amp.GradScaler("cuda", enabled=bool(enabled and device.type == "cuda"))


def atomic_torch_save(payload: dict[str, Any], destination: str | Path) -> None:
    path = Path(destination)
    path.parent.mkdir(parents=True, exist_ok=True)
    fd, temporary_name = tempfile.mkstemp(prefix=path.name + ".", suffix=".tmp", dir=path.parent)
    os.close(fd)
    try:
        torch.save(payload, temporary_name)
        os.replace(temporary_name, path)
    finally:
        if os.path.exists(temporary_name):
            os.unlink(temporary_name)


def capture_rng_state() -> dict[str, Any]:
    state = {
        "python": random.getstate(),
        "numpy": np.random.get_state(),
        "torch": torch.get_rng_state(),
    }
    if torch.cuda.is_available():
        state["cuda"] = torch.cuda.get_rng_state_all()
    return state


def restore_rng_state(state: dict[str, Any]) -> None:
    random.setstate(state["python"])
    np.random.set_state(state["numpy"])
    torch.set_rng_state(state["torch"])
    if torch.cuda.is_available() and "cuda" in state:
        torch.cuda.set_rng_state_all(state["cuda"])


def maybe_compile(model: nn.Module, enabled: bool) -> nn.Module:
    if not enabled:
        return model
    if not hasattr(torch, "compile"):
        raise RuntimeError("This PyTorch build does not provide torch.compile.")
    return torch.compile(model, mode="max-autotune", dynamic=True)
