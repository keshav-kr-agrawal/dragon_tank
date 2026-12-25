#!/usr/bin/env bash

# Starts the backend (port 8000), the website (port 3000) and, if Voqalize is set up, the voice worker.
# The first time, run ./setup.sh

cd "$(dirname "${BASH_SOURCE[0]}")"
PY=python3
[ -x venv/bin/python ] && PY=venv/bin/python

cleanup() {
    trap - SIGINT SIGTERM EXIT
    echo ""
    echo "Shutting down Dragon Tank..."
    kill $(jobs -p) 2>/dev/null
    wait 2>/dev/null
}
trap cleanup EXIT
trap 'exit 0' SIGINT SIGTERM

echo "Starting the backend on http://localhost:8000 ..."
"$PY" -m uvicorn backend.server:app --host 0.0.0.0 --port 8000 --reload --reload-dir backend &

echo "Starting the website on http://localhost:3000 ..."
(cd frontend && exec node node_modules/next/dist/bin/next dev) &

if grep -qE '^VOQALIZE_AGENT_SECRET=.+' backend/.env 2>/dev/null && ! grep -q '^VOQALIZE_AGENT_SECRET=your_' backend/.env; then
    sleep 4
    echo "Starting the voice worker ..."
    "$PY" backend/voice.py &
fi

echo ""
echo ">> Open http://localhost:3000 in your browser. Press Ctrl+C here to stop."
wait
