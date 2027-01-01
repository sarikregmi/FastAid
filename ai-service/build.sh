#!/usr/bin/env bash
set -euo pipefail

SERVICE_DIR="$(cd -- "$(dirname -- "${BASH_SOURCE[0]}")" && pwd)"
cd "$SERVICE_DIR"

PYTHON_BIN="${PYTHON:-python3}"
MODEL_ID="${WHISPER_MODEL:-DontHash/neptrans-v4-ct2}"
MODEL_REVISION="${WHISPER_MODEL_REVISION:-v4.0.0}"

if ! command -v "$PYTHON_BIN" >/dev/null 2>&1; then
  echo "Python executable not found: $PYTHON_BIN" >&2
  exit 1
fi

if [[ -z "${GROQ_API_KEY:-}" ]] && ! command -v ffmpeg >/dev/null 2>&1; then
  echo "FFmpeg is required for audio decoding. Install it and run build.sh again." >&2
  exit 1
fi

if [[ ! -x .venv/bin/python ]]; then
  "$PYTHON_BIN" -m venv .venv
fi

.venv/bin/python -m pip install --upgrade pip
.venv/bin/python -m pip install -r requirements.txt

if [[ -n "${GROQ_API_KEY:-}" ]]; then
  echo "GROQ_API_KEY is set; skipping local model download."
elif [[ "$MODEL_ID" == "DontHash/neptrans-v4-ct2" ]]; then
  .venv/bin/python - "$MODEL_ID" "$MODEL_REVISION" <<'PY'
import sys

from huggingface_hub import snapshot_download

model_id, revision = sys.argv[1:]
path = snapshot_download(model_id, revision=revision)
print(f"Model ready: {model_id}@{revision} ({path})")
PY
else
  echo "Custom WHISPER_MODEL selected ($MODEL_ID); skipping NepTrans v4 download."
fi

.venv/bin/python -m unittest discover -v
