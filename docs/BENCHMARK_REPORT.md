# Prescription Reader Benchmark Report (`BENCHMARK_REPORT.md`)

- **Dataset:** 23 labeled **synthetic** prescriptions (`server/datasets/prescriptions/`, generated via `generate_synthetic_dataset.py`).
- **Important honesty note:** Synthetic handwriting-style fonts do not capture true cursive physician handwriting difficulty; real-world accuracy will differ and requires user verification.

## Reader Runtime Availability on Host
| Reader | Available | Notes |
|---|---|---|
| R1 `gemini` | True | Gemini Vision API (`LOCAL_ONLY=false`, capped at 4 sample calls to respect free-tier rate limits) |
| R2 `ollama` | False | Local VLM (`OLLAMA_MODEL` unset / no Ollama daemon detected) |
| R3 `paddle` | False | PaddleOCR (requires Python <=3.12 or Docker Linux container; not installed on host Python 3.14) |
| R4 `tesseract` | False | Tesseract OCR binary (`tesseract` binary not installed on host Windows PATH; included in `server/Dockerfile`) |

## Metrics (Printed vs. Handwritten)
| Reader | Category | Runs | Errors | Field Accuracy | Flagged Rate | Confident-Wrong Rate | Avg Latency (ms) |
|---|---|---:|---:|---:|---:|---:|---:|
| `gemini` | printed | 2 | 1 | 83.3% | 100.0% | 0.0% | 19039 |
| `gemini` | handwritten | 2 | 0 | 79.2% | 100.0% | 0.0% | 4045 |
| `ollama` | printed | 0 | — | Not run (unavailable/skipped) | — | — | — |
| `ollama` | handwritten | 0 | — | Not run (unavailable/skipped) | — | — | — |
| `paddle` | printed | 0 | — | Not run (unavailable/skipped) | — | — | — |
| `paddle` | handwritten | 0 | — | Not run (unavailable/skipped) | — | — | — |
| `tesseract` | printed | 0 | — | Not run (unavailable/skipped) | — | — | — |
| `tesseract` | handwritten | 0 | — | Not run (unavailable/skipped) | — | — | — |
