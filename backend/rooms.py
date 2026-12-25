"""Where a pitch lives during a voice call.

The website and the voice worker are different programs, so the pitch cannot be kept in the memory of one of them.
With Supabase it is a row in `voice_rooms`. Without it (only on your own computer) it is in this server's memory.

Every save names the version it started from. If someone else saved first, the save is refused and must be redone.
"""
import copy
import threading
import time
from datetime import datetime, timezone
from typing import Any, Dict, Optional

KEEP_SECONDS = 24 * 3600


def _when(seconds_from_now: float) -> str:
    return datetime.fromtimestamp(time.time() + seconds_from_now, timezone.utc).isoformat()


class SupabaseRooms:
    def __init__(self, client):
        self.table = lambda: client.table("voice_rooms")

    def get(self, pitch_id: str) -> Optional[Dict[str, Any]]:
        rows = self.table().select("data,version").eq("pitch_id", pitch_id).gt("expires_at", _when(0)).limit(1).execute().data
        return {**rows[0]["data"], "version": rows[0]["version"]} if rows else None

    def save(self, room: Dict[str, Any]) -> bool:
        """True if saved, False if the room was changed or removed in the meantime. A new room has version 0."""
        data = {k: v for k, v in room.items() if k != "version"}
        row = {"data": data, "version": room["version"] + 1, "expires_at": _when(KEEP_SECONDS)}
        if room["version"] == 0:
            self.table().delete().lt("expires_at", _when(0)).execute()  # every new call clears away what has expired
            saved = self.table().upsert({"pitch_id": room["pitch_id"], **row}, on_conflict="pitch_id", ignore_duplicates=True).execute().data
        else:
            saved = self.table().update(row).eq("pitch_id", room["pitch_id"]).eq("version", room["version"]).execute().data
        if saved:
            room["version"] += 1
        return bool(saved)

    def delete(self, pitch_id: str) -> None:
        self.table().delete().eq("pitch_id", pitch_id).execute()


class MemoryRooms:
    """For trying voice on your own computer. Everything is lost when the server stops."""

    def __init__(self):
        self.rows: Dict[str, Any] = {}
        self.lock = threading.Lock()

    def get(self, pitch_id):
        with self.lock:
            self.rows = {k: v for k, v in self.rows.items() if v["until"] > time.time()}
            return copy.deepcopy(self.rows[pitch_id]["room"]) if pitch_id in self.rows else None

    def save(self, room):
        with self.lock:
            held = self.rows.get(room["pitch_id"])
            if (held["room"]["version"] if held else 0) != room["version"]:
                return False
            room["version"] += 1
            self.rows[room["pitch_id"]] = {"room": copy.deepcopy(room), "until": time.time() + KEEP_SECONDS}
            return True

    def delete(self, pitch_id):
        with self.lock:
            self.rows.pop(pitch_id, None)
