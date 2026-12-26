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
import threading
import time
import uuid
from datetime import datetime, timezone
from typing import Any, Dict, List, Optional

from signing import Signer

ALPHABET = "ABCDEFGHJKMNPQRSTUVWXYZ23456789"  # no 0/O, 1/I/L
CODE_LENGTH = 6
MAX_SAID = 30_000
TEAM_COLUMNS = "id,team,first_score,score,attempts,updated_at,summary"


class ClassError(Exception):
    def __init__(self, status: int, message: str):
        super().__init__(message)
        self.status, self.message = status, message


def now() -> str:
    return datetime.now(timezone.utc).isoformat()


# -----------------------------------------------------------------------------
# Storage. Both stores have the same four methods.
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

    def submit(self, row: Dict[str, Any]) -> str:
        """One step in the database, so teams that press submit together cannot overfill a class."""
        return self.client.rpc("submit_verdict", {f"p_{k}": v for k, v in row.items()}).execute().data

    def delete(self, table: str, **where) -> int:
        query = self.client.table(table).delete()
        for key, value in where.items():
            query = query.eq(key, value)
        return len(query.execute().data or [])


class MemoryStore:
    """For trying classes on your own computer. Everything is lost when the server stops."""

    def __init__(self):
        self.tables: Dict[str, List[Dict[str, Any]]] = {"classes": [], "submissions": []}
        self.lock = threading.Lock()

    def insert(self, table, row):
        self.tables[table].append(json.loads(json.dumps(row)))

    def find(self, table, columns="*", **where):
        found = [r for r in self.tables[table] if all(r.get(k) == v for k, v in where.items())]
        return [dict(r) if columns == "*" else {k: r[k] for k in columns.split(",")} for r in found]

    def submit(self, row):
        """The same rules as submit_verdict in classes.sql."""
        with self.lock:
            room = self.find("classes", id=row["class_id"])
            teams = [r for r in self.tables["submissions"] if r["class_id"] == row["class_id"]]
            mine = next((r for r in teams if r["pitch_id"] == row["pitch_id"]), None)
            if not room:
                return "gone"
            if mine and row["report"]["at"] < mine["report"]["at"]:
                return "older"
            if mine:
                again = mine["report"]["at"] == row["report"]["at"]
                mine.update({k: row[k] for k in ("team", "score", "summary", "report")},
                            attempts=mine["attempts"] + (not again), updated_at=now())
            elif len(teams) >= room[0]["team_limit"]:
                return "full"
            else:
                self.insert("submissions", {**row, "first_score": row["score"], "attempts": 1, "created_at": now(), "updated_at": now()})
            return "ok"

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
    def __init__(self, store, signer: Signer, team_limit: int = 40):
        self.store = store
        self.signer = signer
        self.team_limit = team_limit

    # Receipts ------------------------------------------------------------------
    def receipt(self, pitch_id: str, turn: Dict[str, Any], said: str) -> Dict[str, str]:
        """A signed copy of a final verdict. Without a valid signature nothing can be submitted."""
        plan = turn["plan"]
        if len(said) > MAX_SAID:  # say so, or a team could hide text from the teacher behind a very long message
            left_out = len(said) - MAX_SAID
            said = f"{said[:20_000]}\n\n[{left_out:,} characters are left out here]\n\n{said[-10_000:]}"
        return self.signer.seal("receipt", {
            "pitch_id": pitch_id,
            "at": int(time.time()),
            "project": turn["project"],
            "assessment": turn["assessment"],
            "votes": turn["votes"],
            "summary": turn["reply"],
            "red_flags": plan["red_flags"],
            "next_steps": plan["next_steps"],
            "strongest_point": plan["strongest_point"],
            "said": said,
        })

    def _verdict(self, receipt: Dict[str, str]) -> Dict[str, Any]:
        verdict = self.signer.open("receipt", receipt)
        if not verdict:
            raise ClassError(400, "This verdict could not be confirmed. Ask for the final verdict again, then submit.")
        return verdict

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
        assessment = verdict["assessment"]
        result = self.store.submit({
            "id": str(uuid.uuid4()), "class_id": room["id"], "pitch_id": verdict["pitch_id"], "team": team,
            "score": assessment["score"], "report": verdict,
            # The class list needs only this much. A full report is loaded when the teacher opens a team.
            "summary": {
                "project": str(verdict["project"].get("name") or verdict["project"].get("one_liner") or "")[:160],
                "verdict": assessment["verdict"],
                "risk": (verdict["red_flags"] or [""])[0],
                "pillars": {k: {"score": p["score"], "evidence": p["evidence"]} for k, p in assessment["pillars"].items()},
            },
        })
        if result == "full":
            raise ClassError(409, f"This class is full. It has room for {room['team_limit']} teams. Tell your teacher.")
        if result == "older":
            raise ClassError(409, "Your class already has a newer verdict from this pitch.")
        if result != "ok":
            raise ClassError(404, "This class was deleted. Check with your teacher.")
        return {**self._public(room), "score": assessment["score"]}

    def withdraw(self, code: str, receipt: Dict[str, str]) -> None:
        room, verdict = self._class(code), self._verdict(receipt)
        self.store.delete("submissions", class_id=room["id"], pitch_id=verdict["pitch_id"])

    def report(self, code: str, key: str) -> Dict[str, Any]:
        room = self._owned(code, key)
        teams = self.store.find("submissions", TEAM_COLUMNS, class_id=room["id"])
        return {**self._public(room), "team_limit": room["team_limit"], "teams": sorted(teams, key=lambda t: -t["score"])}

    def team(self, code: str, key: str, team_id: str) -> Dict[str, Any]:
        found = self.store.find("submissions", "report", class_id=self._owned(code, key)["id"], id=team_id)
        if not found:
            raise ClassError(404, "This team has withdrawn its verdict.")
        # The pitch id lets a team replace its own verdict, so nobody else may see it
        return {k: v for k, v in found[0]["report"].items() if k != "pitch_id"}

    def remove_team(self, code: str, key: str, team_id: str) -> None:
        self.store.delete("submissions", class_id=self._owned(code, key)["id"], id=team_id)

    def remove(self, code: str, key: str) -> None:
        self.store.delete("classes", id=self._owned(code, key)["id"])


def connect(database: Optional[Any], signer: Signer) -> Optional[Classes]:
    """Classes need somewhere to keep submissions, so they are off until Supabase is set up."""
    limit = int(os.getenv("CLASS_TEAM_LIMIT", "40"))
    if database:
        return Classes(SupabaseStore(database), signer, limit)
    if os.getenv("CLASSES_IN_MEMORY") == "1":
        return Classes(MemoryStore(), signer, limit)
    return None
