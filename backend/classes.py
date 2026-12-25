"""Classes: a teacher or organiser makes a class, teams submit their final verdict, the teacher sees them all.

There are no accounts. The teacher holds a secret key (only its hash is stored). A team proves that a verdict
is real with a receipt that this server signed, so a score cannot be edited in the browser.
"""
import hashlib
import hmac
import json
import os
import re
import secrets
import time
import uuid
from datetime import datetime, timezone
from typing import Any, Dict, List, Optional

ALPHABET = "ABCDEFGHJKMNPQRSTUVWXYZ23456789"  # no 0/O, 1/I/L
CODE_LENGTH = 6
MAX_RECEIPT = 60_000


class ClassError(Exception):
    def __init__(self, status: int, message: str):
        super().__init__(message)
        self.status, self.message = status, message


def now() -> str:
    return datetime.now(timezone.utc).isoformat()


# -----------------------------------------------------------------------------
# Storage. Both stores have the same five methods.
# -----------------------------------------------------------------------------
class SupabaseStore:
    def __init__(self, client):
        self.client = client

    def insert(self, table: str, row: Dict[str, Any]) -> None:
        self.client.table(table).insert(row).execute()

    def find(self, table: str, columns: str = "*", **where) -> List[Dict[str, Any]]:
        query = self.client.table(table).select(columns)
        for key, value in where.items():
            query = query.eq(key, value)
        return query.limit(1000).execute().data or []

    def update(self, table: str, row_id: str, values: Dict[str, Any]) -> None:
        self.client.table(table).update(values).eq("id", row_id).execute()

    def delete(self, table: str, **where) -> int:
        query = self.client.table(table).delete()
        for key, value in where.items():
            query = query.eq(key, value)
        return len(query.execute().data or [])


class MemoryStore:
    """For trying classes on your own computer. Everything is lost when the server stops."""

    def __init__(self):
        self.tables: Dict[str, List[Dict[str, Any]]] = {"classes": [], "submissions": []}

    def insert(self, table, row):
        self.tables[table].append(json.loads(json.dumps(row)))

    def find(self, table, columns="*", **where):
        return [dict(r) for r in self.tables[table] if all(r.get(k) == v for k, v in where.items())]

    def update(self, table, row_id, values):
        for row in self.tables[table]:
            if row["id"] == row_id:
                row.update(json.loads(json.dumps(values)))

    def delete(self, table, **where):
        gone = self.find(table, **where)
        ids = {r["id"] for r in gone}
        self.tables[table] = [r for r in self.tables[table] if r["id"] not in ids]
        if table == "classes":  # the database does this with ON DELETE CASCADE
            for row in gone:
                self.delete("submissions", class_id=row["id"])
        return len(gone)


# -----------------------------------------------------------------------------
# Classes
# -----------------------------------------------------------------------------
class Classes:
    def __init__(self, store, signing_secret: str, team_limit: int = 40):
        self.store = store
        self.team_limit = team_limit
        self.signing_key = hashlib.sha256(b"dragon-tank-receipt:" + signing_secret.encode()).digest()

    # Receipts ------------------------------------------------------------------
    def _sign(self, payload: str) -> str:
        return hmac.new(self.signing_key, payload.encode(), hashlib.sha256).hexdigest()

    def receipt(self, pitch_id: str, turn: Dict[str, Any], said: str) -> Dict[str, str]:
        """A signed copy of a final verdict. Without a valid signature nothing can be submitted."""
        plan = turn["plan"]
        payload = json.dumps({
            "pitch_id": pitch_id,
            "at": int(time.time()),
            "project": turn["project"],
            "assessment": turn["assessment"],
            "votes": turn["votes"],
            "summary": turn["reply"],
            "red_flags": plan["red_flags"],
            "next_steps": plan["next_steps"],
            "strongest_point": plan["strongest_point"],
            "said": said[:6000],
        }, ensure_ascii=False)
        return {"payload": payload, "signature": self._sign(payload)}

    def _verdict(self, receipt: Dict[str, str]) -> Dict[str, Any]:
        payload, signature = receipt.get("payload", ""), receipt.get("signature", "")
        if len(payload) > MAX_RECEIPT or not hmac.compare_digest(self._sign(payload).encode(), signature.encode()):
            raise ClassError(400, "This verdict could not be confirmed. Ask for the final verdict again, then submit.")
        return json.loads(payload)

    # Lookups -------------------------------------------------------------------
    def _class(self, code: str) -> Dict[str, Any]:
        code = re.sub(r"[^A-Z0-9]", "", code.upper())
        found = self.store.find("classes", code=code) if len(code) == CODE_LENGTH else []
        if not found:
            raise ClassError(404, "There is no class with this code. Check it with your teacher.")
        return found[0]

    def _owned(self, code: str, key: str) -> Dict[str, Any]:
        room = self._class(code)
        if not hmac.compare_digest(room["key_hash"], hashlib.sha256(key.encode()).hexdigest()):
            raise ClassError(403, "This link does not open this class. Use the private link you saved when you made it.")
        return room

    @staticmethod
    def _public(room: Dict[str, Any]) -> Dict[str, Any]:
        return {"code": room["code"], "name": room["name"], "organiser": room["organiser"]}

    # Actions -------------------------------------------------------------------
    def create(self, name: str, organiser: str) -> Dict[str, Any]:
        code = "".join(secrets.choice(ALPHABET) for _ in range(CODE_LENGTH))
        key = secrets.token_urlsafe(24)
        room = {
            "id": str(uuid.uuid4()), "code": code, "name": name, "organiser": organiser,
            "key_hash": hashlib.sha256(key.encode()).hexdigest(), "team_limit": self.team_limit, "created_at": now(),
        }
        self.store.insert("classes", room)
        return {**self._public(room), "key": key}

    def show(self, code: str) -> Dict[str, Any]:
        return self._public(self._class(code))

    def submit(self, code: str, team: str, receipt: Dict[str, str]) -> Dict[str, Any]:
        room, verdict = self._class(code), self._verdict(receipt)
        score = verdict["assessment"]["score"]
        mine = self.store.find("submissions", class_id=room["id"], pitch_id=verdict["pitch_id"])
        if mine:
            row = mine[0]
            if verdict["at"] != row["report"]["at"]:
                row["attempts"] += 1
            self.store.update("submissions", row["id"], {
                "team": team, "score": score, "attempts": row["attempts"], "report": verdict, "updated_at": now(),
            })
        else:
            if len(self.store.find("submissions", "id", class_id=room["id"])) >= room["team_limit"]:
                raise ClassError(409, f"This class is full. It has room for {room['team_limit']} teams. Tell your teacher.")
            self.store.insert("submissions", {
                "id": str(uuid.uuid4()), "class_id": room["id"], "pitch_id": verdict["pitch_id"], "team": team,
                "first_score": score, "score": score, "attempts": 1, "report": verdict,
                "created_at": now(), "updated_at": now(),
            })
        return {**self._public(room), "score": score}

    def withdraw(self, code: str, receipt: Dict[str, str]) -> None:
        room, verdict = self._class(code), self._verdict(receipt)
        self.store.delete("submissions", class_id=room["id"], pitch_id=verdict["pitch_id"])

    def report(self, code: str, key: str) -> Dict[str, Any]:
        room = self._owned(code, key)
        teams = [{k: row[k] for k in ("id", "team", "first_score", "score", "attempts", "updated_at")}
                 | {"report": {k: v for k, v in row["report"].items() if k != "pitch_id"}}
                 for row in self.store.find("submissions", class_id=room["id"])]
        return {**self._public(room), "team_limit": room["team_limit"], "teams": sorted(teams, key=lambda t: -t["score"])}

    def remove_team(self, code: str, key: str, team_id: str) -> None:
        self.store.delete("submissions", class_id=self._owned(code, key)["id"], id=team_id)

    def remove(self, code: str, key: str) -> None:
        self.store.delete("classes", id=self._owned(code, key)["id"])


def connect(supabase_client: Optional[Any], supabase_key: str) -> Optional[Classes]:
    """Classes need somewhere to keep submissions, so they are off until Supabase is set up."""
    limit = int(os.getenv("CLASS_TEAM_LIMIT", "40"))
    if supabase_client:
        return Classes(SupabaseStore(supabase_client), os.getenv("SIGNING_SECRET") or supabase_key, limit)
    if os.getenv("CLASSES_IN_MEMORY") == "1":
        return Classes(MemoryStore(), secrets.token_hex(32), limit)
    return None
