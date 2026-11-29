import json

from research.preflight import build_report


def _record(video, split):
    return {
        "video": video,
        "caption": "A red ball rolls slowly across a studio floor.",
        "creator": "CINEMAFORGE test creator",
        "source_record": "test-permission-record",
        "rights_basis": "owned",
        "rights_verified": True,
        "license": "CINEMAFORGE-owned synthetic test clip",
        "split": split,
    }


def test_preflight_requires_train_and_validation_records(tmp_path):
    (tmp_path / "train.mp4").write_bytes(b"test placeholder")
    (tmp_path / "validation.mp4").write_bytes(b"test placeholder")
    manifest = tmp_path / "manifest.jsonl"
    manifest.write_text(
        json.dumps(_record("train.mp4", "train")) + "\n"
        + json.dumps(_record("validation.mp4", "validation")) + "\n",
        encoding="utf-8",
    )

    report = build_report(manifest, tmp_path)

    assert report["records_total"] == 2
    assert report["records_by_split"] == {"train": 1, "validation": 1}
    assert report["ready_for_training"] is True
    assert "No model training" in report["note"]


def test_preflight_does_not_mark_train_only_data_ready(tmp_path):
    (tmp_path / "train.mp4").write_bytes(b"test placeholder")
    manifest = tmp_path / "manifest.jsonl"
    manifest.write_text(json.dumps(_record("train.mp4", "train")) + "\n", encoding="utf-8")

    report = build_report(manifest, tmp_path)

    assert report["ready_for_training"] is False
