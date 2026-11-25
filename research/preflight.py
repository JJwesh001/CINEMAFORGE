"""CINEMAFORGE training preflight: audit rights manifest, clips and compute before training."""
from __future__ import annotations

import argparse
import json
import shutil
import sys
from collections import Counter
from pathlib import Path

import torch

try:
    from .forge_dataset import validate_manifest
except ImportError:
    from forge_dataset import validate_manifest


def inspect_video(path: str) -> dict:
    try:
        import cv2
    except ImportError:
        return {"path": path, "inspectable": False, "reason": "opencv-python-headless is not installed"}
    cap = cv2.VideoCapture(path)
    if not cap.isOpened():
        return {"path": path, "inspectable": False, "reason": "OpenCV could not open this file"}
    result = {
        "path": path,
        "inspectable": True,
        "frames": int(cap.get(cv2.CAP_PROP_FRAME_COUNT)),
        "fps": round(float(cap.get(cv2.CAP_PROP_FPS)), 3),
        "width": int(cap.get(cv2.CAP_PROP_FRAME_WIDTH)),
        "height": int(cap.get(cv2.CAP_PROP_FRAME_HEIGHT)),
    }
    cap.release()
    result["duration_seconds"] = round(result["frames"] / result["fps"], 3) if result["fps"] > 0 else None
    result["usable"] = result["frames"] >= 2 and result["width"] >= 16 and result["height"] >= 16 and bool(result["fps"])
    return result


def build_report(manifest: str, data_root: str) -> dict:
    root_path = Path(data_root).resolve()
    if not root_path.is_dir():
        raise FileNotFoundError(f"Data root does not exist or is not a directory: {root_path}")
    records = validate_manifest(manifest, root_path, split=None)
    clips = [inspect_video(row["_resolved_video"]) for row in records]
    split_counts = Counter(row["split"] for row in records)
    usable = sum(1 for clip in clips if clip.get("usable"))
    device = torch.device("cuda" if torch.cuda.is_available() else "cpu")
    cuda = None
    if device.type == "cuda":
        props = torch.cuda.get_device_properties(0)
        cuda = {
            "name": props.name,
            "total_memory_gib": round(props.total_memory / (1024 ** 3), 2),
            "compute_capability": f"{props.major}.{props.minor}",
        }
    return {
        "project": "CINEMAFORGE ForgeVideo",
        "status": "ready_for_small_experiment" if usable and split_counts.get("train", 0) and split_counts.get("validation", 0) else "not_ready",
        "data": {
            "manifest": str(Path(manifest).resolve()),
            "data_root": str(Path(data_root).resolve()),
            "verified_rights_records": len(records),
            "clips_by_split": dict(split_counts),
            "clips_inspected": len(clips),
            "usable_clips": usable,
            "clips": clips,
        },
        "compute": {
            "device": str(device),
            "cuda_available": torch.cuda.is_available(),
            "cuda_device": cuda,
            "pytorch": torch.__version__,
            "python": sys.version.split()[0],
            "free_disk_gib": round(shutil.disk_usage(Path(data_root).resolve()).free / (1024 ** 3), 2),
        },
        "warnings": [
            "Rights metadata is a record supplied by the dataset owner; this tool does not independently verify licenses or consent.",
            "A small smoke test validates the pipeline only. It does not establish visual quality or commercial readiness.",
            "CPU-only execution is suitable for code checks and tiny experiments, not competitive foundation-model training.",
            "Do not upload private, confidential or third-party footage without documented permission for the intended ML use.",
        ],
    }


def main():
    parser = argparse.ArgumentParser(description="Audit CINEMAFORGE data and training hardware.")
    parser.add_argument("--manifest", required=True)
    parser.add_argument("--data-root", required=True)
    parser.add_argument("--output", default="reports/forge-preflight.json")
    args = parser.parse_args()
    report = build_report(args.manifest, args.data_root)
    output = Path(args.output)
    output.parent.mkdir(parents=True, exist_ok=True)
    output.write_text(json.dumps(report, indent=2), encoding="utf-8")
    print(json.dumps({k: v for k, v in report.items() if k != "data"}, indent=2))
    print(f"Full audit written to: {output}")
    if report["status"] != "ready_for_small_experiment":
        raise SystemExit("Preflight failed: add at least one readable training clip and one validation clip with verified rights.")


if __name__ == "__main__":
    main()
