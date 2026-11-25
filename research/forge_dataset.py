"""Rights-aware local video dataset loader for CINEMAFORGE.

Manifest format: one JSON object per line. No scraping or automatic downloading.
"""
from __future__ import annotations

import json
from pathlib import Path
from typing import Any

import torch
from torch.utils.data import Dataset


ALLOWED_RIGHTS_BASES = {"owned", "consented", "licensed"}
REQUIRED_FIELDS = {
    "video", "caption", "creator", "source_record",
    "rights_basis", "rights_verified", "license", "split",
}


def validate_manifest(manifest_path: str | Path, data_root: str | Path, split: str | None = None):
    manifest = Path(manifest_path).resolve()
    root = Path(data_root).resolve()
    if not manifest.is_file():
        raise FileNotFoundError(f"Manifest not found: {manifest}")
    records: list[dict[str, Any]] = []
    errors: list[str] = []
    for line_number, line in enumerate(manifest.read_text(encoding="utf-8").splitlines(), 1):
        if not line.strip() or line.lstrip().startswith("#"):
            continue
        try:
            item = json.loads(line)
        except json.JSONDecodeError as exc:
            errors.append(f"line {line_number}: invalid JSON ({exc.msg})")
            continue
        missing = REQUIRED_FIELDS - set(item)
        if missing:
            errors.append(f"line {line_number}: missing {', '.join(sorted(missing))}")
            continue
        if item["rights_basis"] not in ALLOWED_RIGHTS_BASES:
            errors.append(f"line {line_number}: rights_basis must be one of {sorted(ALLOWED_RIGHTS_BASES)}")
            continue
        if item["rights_verified"] is not True:
            errors.append(f"line {line_number}: rights_verified must be true")
            continue
        if not all(str(item[k]).strip() for k in ("caption", "creator", "source_record", "license")):
            errors.append(f"line {line_number}: caption, creator and source_record cannot be blank")
            continue
        if item["split"] not in {"train", "validation", "test"}:
            errors.append(f"line {line_number}: split must be train, validation or test")
            continue
        video_path = (root / item["video"]).resolve()
        if root != video_path and root not in video_path.parents:
            errors.append(f"line {line_number}: video path escapes data_root")
            continue
        if not video_path.is_file():
            errors.append(f"line {line_number}: video file does not exist: {item['video']}")
            continue
        if split is None or item["split"] == split:
            item["_resolved_video"] = str(video_path)
            records.append(item)
    if errors:
        raise ValueError("Manifest validation failed:\n" + "\n".join(errors))
    if not records:
        raise ValueError(f"No valid manifest records found for split={split!r}.")
    return records


class ForgeVideoDataset(Dataset):
    def __init__(
        self,
        manifest_path: str | Path,
        data_root: str | Path,
        split: str = "train",
        frames: int = 16,
        height: int = 128,
        width: int = 128,
    ):
        if frames < 2 or height < 16 or width < 16:
            raise ValueError("Use at least 2 frames and 16x16 pixels.")
        self.records = validate_manifest(manifest_path, data_root, split)
        self.frames, self.height, self.width = frames, height, width

    def __len__(self):
        return len(self.records)

    def __getitem__(self, index):
        try:
            import cv2
        except ImportError as exc:
            raise RuntimeError("Video loading requires opencv-python. Install research/requirements.txt.") from exc
        item = self.records[index]
        capture = cv2.VideoCapture(item["_resolved_video"])
        if not capture.isOpened():
            raise RuntimeError(f"Could not open video: {item['video']}")
        total = int(capture.get(cv2.CAP_PROP_FRAME_COUNT))
        if total < 1:
            capture.release()
            raise RuntimeError(f"Video contains no readable frames: {item['video']}")
        indices = torch.linspace(0, max(total - 1, 0), self.frames).round().long().tolist()
        decoded = []
        last = None
        wanted = set(indices)
        for frame_index in range(max(indices) + 1):
            ok, frame = capture.read()
            if not ok:
                break
            if frame_index in wanted:
                frame = cv2.cvtColor(frame, cv2.COLOR_BGR2RGB)
                frame = cv2.resize(frame, (self.width, self.height), interpolation=cv2.INTER_AREA)
                decoded.append((frame_index, frame))
        capture.release()
        if not decoded:
            raise RuntimeError(f"Could not decode frames from: {item['video']}")
        frame_map = dict(decoded)
        available = sorted(frame_map)
        frames = []
        for target in indices:
            if target in frame_map:
                selected = frame_map[target]
            else:
                nearest = min(available, key=lambda value: abs(value - target))
                selected = frame_map[nearest]
            frames.append(torch.from_numpy(selected.copy()))
        video = torch.stack(frames).permute(3, 0, 1, 2).float().div_(127.5).sub_(1.0)
        return {"video": video, "caption": item["caption"], "record_id": str(item.get("id", index))}
