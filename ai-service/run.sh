#!/usr/bin/env bash
set -euo pipefail

SERVICE_DIR="$(cd -- "$(dirname -- "${BASH_SOURCE[0]}")" && pwd)"
cd "$SERVICE_DIR"
MODEL_ID="${WHISPER_MODEL:-DontHash/neptrans-v4-ct2}"
MODEL_REVISION="${WHISPER_MODEL_REVISION:-v4.0.0}"

if [[ -z "${GROQ_API_KEY:-}" ]] && ! command -v ffmpeg >/dev/null 2>&1; then
  echo "FFmpeg is required for audio decoding. Install it and run build.sh again." >&2
  exit 1
fi

if [[ ! -x .venv/bin/python ]]; then
  echo "AI service environment is missing. Run ./build.sh first." >&2
  exit 1
fi

if [[ -z "${GROQ_API_KEY:-}" ]]; then
  .venv/bin/python - "$MODEL_ID" "$MODEL_REVISION" <<'PY'
import os
import sys

from huggingface_hub import snapshot_download

model_id, revision = sys.argv[1:]
try:
    if model_id == "DontHash/neptrans-v4-ct2":
        snapshot_download(model_id, revision=revision, local_files_only=True)
except Exception as error:
    print(
        f"Required model {model_id}@{revision} is not cached. "
        "Run ./build.sh while online first.",
        file=sys.stderr,
    )
    raise SystemExit(1) from error
PY
fi

exec .venv/bin/python -u app.py
