"""A tiny OpenAI-compatible server around one open-weight model, for scripts/demo_backend.py record.

    pip install llama-cpp-python
    python scripts/local_ai.py gemma-4-12b-it-Q4_0.gguf        (huggingface.co/unsloth/gemma-4-12b-it-GGUF, Apache 2.0)
"""
import json
import sys
import time
from http.server import BaseHTTPRequestHandler, HTTPServer

from llama_cpp import Llama

llm = Llama(sys.argv[1], n_ctx=10240, n_threads=4, n_batch=512, use_mmap=False, flash_attn=True, type_k=8, type_v=8, swa_full=False, seed=7, verbose=False)


class Handler(BaseHTTPRequestHandler):
    def do_POST(self):
        ask = json.loads(self.rfile.read(int(self.headers["Content-Length"])))
        # Without a JSON grammar: it makes a CPU several times slower, and the app checks every answer anyway
        text, started = "", time.time()
        for part in llm.create_chat_completion(ask["messages"], temperature=ask.get("temperature", 0.5), max_tokens=3000, stream=True):
            text += part["choices"][0]["delta"].get("content") or ""
            print(f"\r{time.time() - started:.0f}s {len(text)} characters", end="", flush=True)
        print()
        answer = {"id": "local", "object": "chat.completion", "created": 0, "model": "local",
                  "choices": [{"index": 0, "finish_reason": "stop", "message": {"role": "assistant", "content": text}}]}
        body = json.dumps(answer).encode()
        self.send_response(200)
        self.send_header("Content-Type", "application/json")
        self.send_header("Content-Length", str(len(body)))
        self.end_headers()
        self.wfile.write(body)

    def log_message(self, *args):
        pass


HTTPServer(("127.0.0.1", 8081), Handler).serve_forever()
