#!/usr/bin/env bash
# First-time setup for Mac and Linux. Installs everything and asks for your keys.
# Safe to run again: press Enter to keep a value. Then start everything with ./start.sh
set -e
cd "$(dirname "${BASH_SOURCE[0]}")"

PY=""
for name in python3.12 python3.13 python3.14 python3; do
    if command -v "$name" >/dev/null && "$name" -c 'import sys; sys.exit(sys.version_info < (3, 12))' 2>/dev/null; then PY="$name"; break; fi
done
[ -n "$PY" ] || { echo "Please install Python 3.12 or newer from https://www.python.org/downloads/ and run this again."; exit 1; }
command -v node >/dev/null && node -e 'const [a, b] = process.versions.node.split(".").map(Number); process.exit(a > 20 || (a === 20 && b >= 9) ? 0 : 1)' \
    || { echo "Please install Node.js 20.9 or newer (the LTS version) from https://nodejs.org and run this again."; exit 1; }

echo "1/3 Installing the server. This takes a few minutes the first time."
[ -d venv ] || "$PY" -m venv venv
venv/bin/python -m pip install -q --disable-pip-version-check -r backend/requirements.txt -r backend/requirements-voice.txt
echo "2/3 Installing the website."
npm --prefix frontend ci --no-audit --no-fund --loglevel=error

echo "3/3 Your keys. They are saved only in backend/.env on this computer."
[ -f backend/.env ] || cp backend/.env.example backend/.env
[ -f frontend/.env.local ] || cp frontend/.env.example frontend/.env.local
chmod 600 backend/.env

# Values go through standard input, so they never show up in the list of running programs.
save() { printf '%s' "$3" | venv/bin/python -c '
import re, sys
path, name = sys.argv[1:]
value = sys.stdin.read().strip()
lines = open(path, encoding="utf-8").read().splitlines()
found = [i for i, line in enumerate(lines) if re.match(rf"{name}=", line)]
if found:
    lines[found[0]] = f"{name}={value}"
else:
    lines.append(f"{name}={value}")
open(path, "w", encoding="utf-8").write("\n".join(lines) + "\n")
' "$1" "$2"; }
missing() { ! grep -qE "^$1=.+" backend/.env || grep -qE "^$1=your_" backend/.env; }
ask() { # question, hidden or shown, then every setting that gets the answer
    local question="$1" how="$2" answer; shift 2
    if [ "$how" = hidden ]; then read -rsp "$question (nothing shows while you paste): " answer; echo; else read -rp "$question: " answer; fi
    [ -z "$answer" ] || for name in "$@"; do save backend/.env "$name" "$answer"; done
}
ask "Gemini API key" hidden GEMINI_API_KEY
ask "Voqalize agent ID" shown VOQALIZE_AGENT_ID
ask "Voqalize secret key, starts with sk_" hidden VOQALIZE_SECRET_KEY VOQALIZE_AGENT_SECRET
ask "Voqalize Cortex URL, starts with wss://" shown VOQALIZE_CORTEX_URL
if missing VOICE_INTERNAL_SECRET; then save backend/.env VOICE_INTERNAL_SECRET "$(venv/bin/python -c 'import secrets; print(secrets.token_urlsafe(32))')"; fi

echo
left=""
for name in GEMINI_API_KEY VOQALIZE_AGENT_ID VOQALIZE_SECRET_KEY VOQALIZE_CORTEX_URL; do if missing "$name"; then left="$left $name"; fi; done
case "$left" in *VOQALIZE*) save frontend/.env.local NEXT_PUBLIC_VOICE_ENABLED "" ;; *) save frontend/.env.local NEXT_PUBLIC_VOICE_ENABLED 1 ;; esac
if [ -n "$left" ]; then echo "Still missing:$left. Run ./setup.sh again when you have them."; else echo "All set."; fi
echo "Start Dragon Tank with: ./start.sh"
