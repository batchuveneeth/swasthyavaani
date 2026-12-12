"""Benchmark runner across synthetic prescription dataset; outputs docs/BENCHMARK_REPORT.md."""
from __future__ import annotations

import json
from pathlib import Path
import sys
import time

SERVER_DIR = Path(__file__).resolve().parents[1]
ROOT_DIR = SERVER_DIR.parent
sys.path.insert(0, str(SERVER_DIR))

from app.config import get_settings
from app.consensus.engine import build_consensus
from app.parser.rules import MedicineCatalog
from app.readers.registry import build_readers
from app.vision.preprocessor import preprocess_page, validate_and_rasterize

DATASET_DIR = SERVER_DIR / "datasets" / "prescriptions"
REPORT_PATH = ROOT_DIR / "docs" / "BENCHMARK_REPORT.md"


def _norm(v: object) -> str:
    return str(v or "").strip().lower()


def run_benchmark(sample_limit_cloud: int = 4) -> dict[str, object]:
    settings = get_settings()
    catalog = MedicineCatalog()
    readers = build_readers(settings)
    manifest = json.loads((DATASET_DIR / "manifest.json").read_text(encoding="utf-8"))
    all_items = manifest["items"]
    # Pick balanced subset (printed + handwritten) first so cloud cap covers both categories
    printed_items = [i for i in all_items if i["category"] != "handwritten"]
    hand_items = [i for i in all_items if i["category"] == "handwritten"]
    items = []
    for p, h in zip(printed_items, hand_items):
        items.extend([p, h])
    items.extend(printed_items[len(hand_items):])
    items.extend(hand_items[len(printed_items):])

    stats: dict[str, dict[str, dict[str, float]]] = {}
    for rid in readers:
        stats[rid] = {
            "printed": {"total_fields": 0, "correct": 0, "flagged": 0, "confident_wrong": 0, "runs": 0, "latency_sum": 0, "errors": 0},
            "handwritten": {"total_fields": 0, "correct": 0, "flagged": 0, "confident_wrong": 0, "runs": 0, "latency_sum": 0, "errors": 0},
        }

    cloud_calls = 0
    for item in items:
        gt = json.loads((DATASET_DIR / item["gt"]).read_text(encoding="utf-8"))
        raw = (DATASET_DIR / item["file"]).read_bytes()
        raw_pages = validate_and_rasterize(raw, item["file"], None)
        proc_pages = [preprocess_page(p, i).processed_png for i, p in enumerate(raw_pages)]
        cat = "handwritten" if item["category"] == "handwritten" else "printed"
        exp = gt["expected"]
        exp_meds = exp["medicines"]

        for rid, reader in readers.items():
            if not reader.is_available():
                continue
            if reader.is_cloud and cloud_calls >= sample_limit_cloud:
                continue
            if reader.is_cloud:
                cloud_calls += 1

            bucket = stats[rid][cat]
            bucket["runs"] += 1
            t0 = time.perf_counter()
            try:
                out = reader.read(proc_pages)
                bucket["latency_sum"] += (time.perf_counter() - t0) * 1000
                _header, consensus_meds = build_consensus(out, None, catalog, [])
                for idx, em in enumerate(exp_meds):
                    fields = ["name", "strength", "form", "frequency", "food_timing", "duration_days"]
                    bucket["total_fields"] += len(fields)
                    pred = consensus_meds[idx] if idx < len(consensus_meds) else None
                    for f in fields:
                        if pred is None:
                            bucket["flagged"] += 1
                            continue
                        fv = getattr(pred, f)
                        if fv.status == "flagged":
                            bucket["flagged"] += 1
                        is_match = _norm(fv.value) == _norm(em[f])
                        if is_match:
                            bucket["correct"] += 1
                        elif fv.status == "agreed":
                            bucket["confident_wrong"] += 1
            except Exception:
                bucket["errors"] += 1
                bucket["latency_sum"] += (time.perf_counter() - t0) * 1000

    return {"readers": stats, "availability": {rid: r.is_available() for rid, r in readers.items()}, "dataset_count": len(items)}


def write_report(res: dict[str, object]) -> None:
    avail: dict[str, bool] = res["availability"]  # type: ignore[assignment]
    stats: dict[str, dict[str, dict[str, float]]] = res["readers"]  # type: ignore[assignment]

    lines = [
        "# Prescription Reader Benchmark Report (`BENCHMARK_REPORT.md`)",
        "",
        f"- **Dataset:** {res['dataset_count']} labeled **synthetic** prescriptions (`server/datasets/prescriptions/`, generated via `generate_synthetic_dataset.py`).",
        "- **Important honesty note:** Synthetic handwriting-style fonts do not capture true cursive physician handwriting difficulty; real-world accuracy will differ and requires user verification.",
        "",
        "## Reader Runtime Availability on Host",
        "| Reader | Available | Notes |",
        "|---|---|---|",
        f"| R1 `gemini` | {avail.get('gemini')} | Gemini Vision API (`LOCAL_ONLY=false`, capped at 4 sample calls to respect free-tier rate limits) |",
        f"| R2 `ollama` | {avail.get('ollama')} | Local VLM (`OLLAMA_MODEL` unset / no Ollama daemon detected) |",
        f"| R3 `paddle` | {avail.get('paddle')} | PaddleOCR (requires Python <=3.12 or Docker Linux container; not installed on host Python 3.14) |",
        f"| R4 `tesseract` | {avail.get('tesseract')} | Tesseract OCR binary (`tesseract` binary not installed on host Windows PATH; included in `server/Dockerfile`) |",
        "",
        "## Metrics (Printed vs. Handwritten)",
        "| Reader | Category | Runs | Errors | Field Accuracy | Flagged Rate | Confident-Wrong Rate | Avg Latency (ms) |",
        "|---|---|---:|---:|---:|---:|---:|---:|",
    ]

    for rid, cats in stats.items():
        for cat in ("printed", "handwritten"):
            b = cats[cat]
            runs = int(b["runs"])
            if runs == 0:
                lines.append(f"| `{rid}` | {cat} | 0 | — | Not run (unavailable/skipped) | — | — | — |")
                continue
            tf = max(1, int(b["total_fields"]))
            acc = f"{(b['correct'] / tf) * 100:.1f}%" if b["total_fields"] else "0.0%"
            flg = f"{(b['flagged'] / tf) * 100:.1f}%" if b["total_fields"] else "0.0%"
            cw = f"{(b['confident_wrong'] / tf) * 100:.1f}%" if b["total_fields"] else "0.0%"
            lat = f"{b['latency_sum'] / runs:.0f}"
            lines.append(f"| `{rid}` | {cat} | {runs} | {int(b['errors'])} | {acc} | {flg} | {cw} | {lat} |")

    REPORT_PATH.write_text("\n".join(lines) + "\n", encoding="utf-8")
    print(f"Wrote {REPORT_PATH}")


if __name__ == "__main__":
    result = run_benchmark()
    write_report(result)
