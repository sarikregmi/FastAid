#!/usr/bin/env bash
set -euo pipefail

ROOT_DIR="$(cd -- "$(dirname -- "${BASH_SOURCE[0]}")" && pwd)"
LOCAL_NODE_BIN="$HOME/.local/share/fastaid-node-v24.24.0/bin"

if ! command -v node >/dev/null 2>&1 && [[ -x "$LOCAL_NODE_BIN/node" ]]; then
  export PATH="$LOCAL_NODE_BIN:$PATH"
fi

if ! command -v python3 >/dev/null 2>&1; then
  echo "Python 3 is required to build FastAid." >&2
  exit 1
fi

if ! command -v node >/dev/null 2>&1 || ! command -v npm >/dev/null 2>&1; then
  echo "Node.js and npm are required. Install them, then run ./build.sh again." >&2
  exit 1
fi

if [[ ! -f "$ROOT_DIR/Front_end/package-lock.json" ]]; then
  echo "Front_end/package-lock.json is missing; cannot run a reproducible npm install." >&2
  exit 1
fi

if ! command -v ffmpeg >/dev/null 2>&1; then
  echo "FFmpeg is required for audio transcription." >&2
  exit 1
fi

BACKEND_VENV="$ROOT_DIR/Back_end/.venv"
if [[ ! -x "$BACKEND_VENV/bin/python" && -x "$ROOT_DIR/Back_end/venv/bin/python" ]]; then
  BACKEND_VENV="$ROOT_DIR/Back_end/venv"
fi
if [[ ! -x "$BACKEND_VENV/bin/python" ]]; then
  python3 -m venv "$BACKEND_VENV"
fi
"$BACKEND_VENV/bin/python" -m pip install --upgrade pip
"$BACKEND_VENV/bin/python" -m pip install -r "$ROOT_DIR/Back_end/requirements.txt"

(
  cd "$ROOT_DIR/Front_end"
  npm ci
)

"$ROOT_DIR/ai-service/build.sh"

(
  cd "$ROOT_DIR/Back_end"
  "$BACKEND_VENV/bin/python" -m unittest discover -v
)
