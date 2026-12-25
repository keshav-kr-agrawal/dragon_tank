"""Signs what the browser has to carry for us, so nobody can edit it on the way back.

The server keeps no pitch in memory. The browser returns the conversation and the scores with every message.
Whatever decides a score must therefore carry a signature that only this server can make.
"""
import hashlib
import hmac
import json
from typing import Any, Dict, Optional


class Signer:
    def __init__(self, secret: str):
        self._key = hashlib.sha256(b"dragon-tank:" + secret.encode()).digest()

    def _signature(self, kind: str, payload: str) -> str:
        return hmac.new(self._key, f"{kind}:{payload}".encode(), hashlib.sha256).hexdigest()

    def seal(self, kind: str, data: Dict[str, Any]) -> Dict[str, str]:
        payload = json.dumps(data, ensure_ascii=False, separators=(",", ":"))
        return {"payload": payload, "signature": self._signature(kind, payload)}

    def open(self, kind: str, sealed: Optional[Dict[str, str]]) -> Optional[Dict[str, Any]]:
        """The data, or None if it was edited, was made for something else or was never signed here."""
        if not sealed:
            return None
        payload, signature = sealed.get("payload", ""), sealed.get("signature", "")
        try:
            genuine = hmac.compare_digest(self._signature(kind, payload).encode(), signature.encode())
        except UnicodeEncodeError:
            return None
        return json.loads(payload) if genuine else None

    def network_id(self, address: str) -> str:
        """Lets us count visits from a network without writing its address down anywhere."""
        return hmac.new(self._key, b"network:" + address.encode(), hashlib.sha256).hexdigest()[:24]


def digest(*parts: str) -> str:
    return hashlib.sha256("\n".join(parts).encode("utf-8", "replace")).hexdigest()[:20]
