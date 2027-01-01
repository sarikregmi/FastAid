#!/usr/bin/env bash
set -euo pipefail

ROOT_DIR="$(cd -- "$(dirname -- "${BASH_SOURCE[0]}")" && pwd)"
BACKEND_DIR="$ROOT_DIR/Back_end"
FRONTEND_DIR="$ROOT_DIR/Front_end"
AI_DIR="$ROOT_DIR/ai-service"
PIDS=()
LOCAL_NODE_BIN="$HOME/.local/share/fastaid-node-v24.24.0/bin"

if ! command -v node >/dev/null 2>&1 && [[ -x "$LOCAL_NODE_BIN/node" ]]; then
  export PATH="$LOCAL_NODE_BIN:$PATH"
fi

for executable in node npm curl; do
  if ! command -v "$executable" >/dev/null 2>&1; then
    echo "Missing required command: $executable. Run ./build.sh after installing Node.js." >&2
    exit 1
  fi
done

BACKEND_PYTHON="$BACKEND_DIR/.venv/bin/python"
if [[ ! -x "$BACKEND_PYTHON" && -x "$BACKEND_DIR/venv/bin/python" ]]; then
  BACKEND_PYTHON="$BACKEND_DIR/venv/bin/python"
fi

for python in "$BACKEND_PYTHON" "$AI_DIR/.venv/bin/python"; do
  if [[ ! -x "$python" ]]; then
    echo "Missing Python environment: $python. Run ./build.sh first." >&2
    exit 1
  fi
done

if [[ -z "${SECRET_KEY:-}" && -z "${JWT_SECRET_KEY:-}" && ! -f "$BACKEND_DIR/.env" ]]; then
  SECRET_KEY="$("$BACKEND_PYTHON" -c 'import secrets; print(secrets.token_urlsafe(48))')"
  JWT_SECRET_KEY="$SECRET_KEY"
  export SECRET_KEY JWT_SECRET_KEY
  echo "No Back_end/.env found; using temporary auth secrets for this run."
fi

cleanup() {
  local pid
  for pid in "${PIDS[@]}"; do
    kill "$pid" 2>/dev/null || true
  done
  for pid in "${PIDS[@]}"; do
    wait "$pid" 2>/dev/null || true
  done
}
trap cleanup EXIT INT TERM

wait_for_http() {
  local url="$1"
  local label="$2"
  local attempt
  for attempt in $(seq 1 60); do
    if curl --max-time 2 -sS -o /dev/null "$url" 2>/dev/null; then
      echo "$label ready: $url"
      return 0
    fi
    sleep 1
  done
  echo "$label did not start at $url" >&2
  return 1
}

if ! curl --max-time 2 -fsS http://127.0.0.1:5001/api/ai/health >/dev/null 2>&1; then
  "$AI_DIR/run.sh" &
  PIDS+=("$!")
fi

backend_status="$(
  curl --max-time 2 -sS -o /dev/null -w '%{http_code}' \
    http://127.0.0.1:5000/api/calls/history 2>/dev/null || true
)"
if [[ "$backend_status" == "000" ]]; then
  (
    cd "$BACKEND_DIR"
    "$BACKEND_PYTHON" -u run.py
  ) &
  PIDS+=("$!")
elif [[ "$backend_status" != "401" && "$backend_status" != "200" ]]; then
  echo "Backend is responding with HTTP $backend_status; check its JWT secret configuration." >&2
  exit 1
fi

if ! curl --max-time 2 -sS -o /dev/null http://127.0.0.1:3000/ 2>/dev/null; then
  (
    cd "$FRONTEND_DIR"
    npm run dev
  ) &
  PIDS+=("$!")
fi

wait_for_http http://127.0.0.1:5001/api/ai/health "AI service"
wait_for_http http://127.0.0.1:5000/api/health "Backend"
wait_for_http http://127.0.0.1:3000/ "Frontend"

echo "FastAid is running at http://localhost:3000"
echo "Press Ctrl+C to stop services started by this script."

if [[ "${#PIDS[@]}" -eq 0 ]]; then
  echo "All services were already running; this script will wait until interrupted."
  while :; do sleep 60; done
fi

wait -n "${PIDS[@]}"
