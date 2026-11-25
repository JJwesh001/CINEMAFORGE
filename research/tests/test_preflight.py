import json

from research import preflight


def test_preflight_reports_data_splits_and_compute(tmp_path, monkeypatch):
    train = tmp_path / "train.mp4"
    validation = tmp_path / "validation.mp4"
    train.write_bytes(b"placeholder")
    validation.write_bytes(b"placeholder")
    rows = []
    for filename, split in (("train.mp4", "train"), ("validation.mp4", "validation")):
        rows.append({
            "video": filename,
            "caption": "A subject performs a visible action.",
            "creator": "CINEMAFORGE test creator",
            "source_record": "test-rights-record",
            "rights_basis": "owned",
            "rights_verified": True,
            "license": "CINEMAFORGE test footage",
            "split": split,
        })
    manifest = tmp_path / "manifest.jsonl"
    manifest.write_text("\n".join(json.dumps(row) for row in rows) + "\n", encoding="utf-8")

    monkeypatch.setattr(preflight, "inspect_video", lambda path: {
        "path": path, "inspectable": True, "frames": 12, "fps": 24.0,
        "width": 128, "height": 128, "duration_seconds": 0.5, "usable": True,
    })
    report = preflight.build_report(str(manifest), str(tmp_path))
    assert report["status"] == "ready_for_small_experiment"
    assert report["data"]["verified_rights_records"] == 2
    assert report["data"]["clips_by_split"] == {"train": 1, "validation": 1}
    assert report["compute"]["pytorch"]


def test_preflight_rejects_missing_data_root(tmp_path):
    manifest = tmp_path / "manifest.jsonl"
    manifest.write_text("", encoding="utf-8")
    try:
        preflight.build_report(str(manifest), str(tmp_path / "missing"))
    except FileNotFoundError as exc:
        assert "Data root" in str(exc)
    else:
        raise AssertionError("Expected missing data root to be rejected")
