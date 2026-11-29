"""Preflight checks for a lawful, reproducible ForgeVideo training run.

This command does not start training or download data. It verifies that the
rights-aware manifest contains usable train and validation records and reports
the available compute before the operator launches a paid GPU job.
"""
from __future__ import annotations

import argparse
import json
from collections import Counter
from pathlib import Path

import torch

try:
    from .forge_dataset import validate_manifest
except ImportError:
    from forge_dataset import validate_manifest


def build_report(manifest: str | Path, data_root: str | Path) -> dict:
    records = validate_manifest(manifest, data_root)
    counts = Counter(item["split"] for item in records)
    gpu = {"available": torch.cuda.is_available(), "devices": []}
    if gpu["available"]:
        for index in range(torch.cuda.device_count()):
            props = torch.cuda.get_device_properties(index)
            gpu["devices"].append({
                "index": index,
                "name": props.name,
                "memory_gib": round(props.total_memory / (1024 ** 3), 2),
                "compute_capability": f"{props.major}.{props.minor}",
            })
    return {
        "manifest": str(Path(manifest).resolve()),
        "data_root": str(Path(data_root).resolve()),
        "records_total": len(records),
        "records_by_split": dict(counts),
        "ready_for_training": counts.get("train", 0) > 0 and counts.get("validation", 0) > 0,
        "gpu": gpu,
        "note": "Preflight only. No model training, GPU rental, or data upload was started.",
    }


def main() -> int:
    parser = argparse.ArgumentParser(description="Check CINEMAFORGE ForgeVideo training readiness.")
    parser.add_argument("--manifest", required=True)
    parser.add_argument("--data-root", required=True)
    parser.add_argument("--require-gpu", action="store_true",
                        help="Return a failure status if CUDA is unavailable.")
    parser.add_argument("--json", action="store_true", help="Print machine-readable JSON.")
    args = parser.parse_args()

    try:
        report = build_report(args.manifest, args.data_root)
    except (FileNotFoundError, ValueError) as exc:
        parser.exit(2, f"TRAINING PREFLIGHT FAILED: {exc}\n")

    if args.json:
        print(json.dumps(report, indent=2))
    else:
        print("CINEMAFORGE ForgeVideo training preflight")
        print(f"Records: {report['records_total']}")
        for split in ("train", "validation", "test"):
            print(f"  {split}: {report['records_by_split'].get(split, 0)}")
        print(f"Dataset ready: {'yes' if report['ready_for_training'] else 'no'}")
        if report["gpu"]["available"]:
            for device in report["gpu"]["devices"]:
                print(f"CUDA {device['index']}: {device['name']} ({device['memory_gib']} GiB)")
        else:
            print("CUDA GPU: not detected")
        print(report["note"])

    if not report["ready_for_training"]:
        return 2
    if args.require_gpu and not report["gpu"]["available"]:
        return 3
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
