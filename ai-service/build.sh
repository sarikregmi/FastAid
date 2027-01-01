#!/usr/bin/env bash
set -euo pipefail

SERVICE_DIR="$(cd -- "$(dirname -- "${BASH_SOURCE[0]}")" && pwd)"
cd "$SERVICE_DIR"

PYTHON_BIN="${PYTHON:-python3}"
MODEL_ID="${WHISPER_MODEL:-DontHash/neptrans-v4-ct2}"
MODEL_REVISION="${WHISPER_MODEL_REVISION:-v4.0.0}"

if [[ -z "${PYTHON:-}" ]] &&
  "$PYTHON_BIN" -c 'import sys; raise SystemExit(0 if sys.version_info >= (3, 15) else 1)'
then
  if command -v python3.14 >/dev/null 2>&1; then
    PYTHON_BIN=python3.14
    echo "Using Python 3.14 for the AI service; PyAV cannot build with Python 3.15 or newer."
  else
    echo "The AI service dependencies cannot build with Python 3.15 or newer. Install Python 3.14 or set PYTHON to a compatible interpreter." >&2
    exit 1
  fi
fi

if ! command -v "$PYTHON_BIN" >/dev/null 2>&1; then
  echo "Python executable not found: $PYTHON_BIN" >&2
  exit 1
fi

if "$PYTHON_BIN" -c 'import sys; raise SystemExit(0 if sys.version_info >= (3, 15) else 1)'; then
  echo "The AI service dependencies cannot build with Python 3.15 or newer. Use Python 3.14 or older." >&2
  exit 1
fi

if [[ -z "${GROQ_API_KEY:-}" ]] && ! command -v ffmpeg >/dev/null 2>&1; then
  echo "FFmpeg is required for audio decoding. Install it and run build.sh again." >&2
  exit 1
fi

TARGET_PYTHON_VERSION="$("$PYTHON_BIN" -c 'import sys; print(f"{sys.version_info.major}.{sys.version_info.minor}")')"
if [[ -x .venv/bin/python ]]; then
  VENV_PYTHON_VERSION="$(
    .venv/bin/python -c 'import sys; print(f"{sys.version_info.major}.{sys.version_info.minor}")'
  )"
  if [[ "$VENV_PYTHON_VERSION" != "$TARGET_PYTHON_VERSION" ]]; then
    echo "Recreating the AI service environment with Python $TARGET_PYTHON_VERSION (was $VENV_PYTHON_VERSION)."
    "$PYTHON_BIN" -m venv --clear .venv
  fi
else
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
