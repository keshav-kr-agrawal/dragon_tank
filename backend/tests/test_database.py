"""Runs classes.sql for real: PostgreSQL behind PostgREST, which is what Supabase uses.

Needs POSTGREST_URL and POSTGREST_JWT_SECRET. The "database" job in .github/workflows/ci.yml sets them.
"""
import base64
import hashlib
import hmac
import json
import os
import sys
import uuid
from concurrent.futures import ThreadPoolExecutor

import httpx
import pytest

sys.path.insert(0, os.path.join(os.path.dirname(__file__), ".."))

URL = os.getenv("POSTGREST_URL", "")
if not URL:
    pytest.skip("no test database", allow_module_level=True)

from postgrest import SyncPostgrestClient
from classes import ClassError, Classes, SupabaseStore
from limits import Limiter
from signing import Signer

SIGNER = Signer("test")


def connect(role):
    part = lambda data: base64.urlsafe_b64encode(data).rstrip(b"=").decode()
    head = f'{part(json.dumps({"alg": "HS256", "typ": "JWT"}).encode())}.{part(json.dumps({"role": role}).encode())}'
    token = f"{head}.{part(hmac.new(os.environ['POSTGREST_JWT_SECRET'].encode(), head.encode(), hashlib.sha256).digest())}"
    return SyncPostgrestClient(URL, headers={"Authorization": f"Bearer {token}"}, http_client=httpx.Client(limits=httpx.Limits(max_connections=50)))


BACKEND = connect("service_role")


def desk(limit=40):
    return Classes(SupabaseStore(BACKEND), SIGNER, limit)


def receipt(pitch=None, score=50, at=1):
    pillars = {k: {"score": 5, "evidence": "tested"} for k in ("need", "money", "feasibility", "scale")}
    return SIGNER.seal("receipt", {
        "pitch_id": pitch or str(uuid.uuid4()), "at": at, "project": {"name": "Hostel snacks ₹"}, "red_flags": [],
        "assessment": {"score": score, "verdict": "v", "pillars": pillars}, "said": "we said",
    })


def test_a_rush_cannot_overfill_a_class():
    room = desk(20).create("Rush", "")
    def send(i):
        try:
            return desk().submit(room["code"], f"Team {i}", receipt())["score"]
        except ClassError as e:
            return e.status
    with ThreadPoolExecutor(30) as pool:
        results = list(pool.map(send, range(60)))
    assert results.count(50) == 20 and results.count(409) == 40
    assert len(desk().report(room["code"], room["key"])["teams"]) == 20


def test_double_tap_and_progress():
    room, pitch = desk().create("Progress", ""), str(uuid.uuid4())
    with ThreadPoolExecutor(8) as pool:
        list(pool.map(lambda _: desk().submit(room["code"], "A", receipt(pitch, 30, 10)), range(8)))
    desk().submit(room["code"], "A", receipt(pitch, 55, 20))
    with pytest.raises(ClassError, match="newer"):
        desk().submit(room["code"], "A", receipt(pitch, 30, 10))
    [team] = desk().report(room["code"], room["key"])["teams"]
    assert (team["first_score"], team["score"], team["attempts"]) == (30, 55, 2)
    assert desk().team(room["code"], room["key"], team["id"])["said"] == "we said"
    desk().withdraw(room["code"], receipt(pitch))
    assert desk().report(room["code"], room["key"])["teams"] == []
    desk().submit(room["code"], "A", receipt(pitch))
    desk().remove(room["code"], room["key"])
    assert SupabaseStore(BACKEND).find("submissions", "id", pitch_id=pitch) == []


def test_all_servers_count_together():
    key = str(uuid.uuid4())
    with ThreadPoolExecutor(30) as pool:  # every request on a new Limiter, like a new copy of the server
        results = list(pool.map(lambda _: Limiter(BACKEND).hit([(key, 25, 86_400), (f"{key}-all", 100, 86_400)]), range(80)))
    assert results.count(None) == 25 and results.count(0) == 55


@pytest.mark.parametrize("role", ["anon", "authenticated"])
def test_browsers_are_locked_out(role):
    room = desk().create("Private", "")
    browser = connect(role)
    for attack in (
        lambda: browser.table("classes").select("*").execute(),
        lambda: browser.table("submissions").select("*").execute(),
        lambda: browser.table("request_counts").select("*").execute(),
        lambda: browser.table("classes").update({"team_limit": 999}).eq("code", room["code"]).execute(),
        lambda: browser.table("request_counts").delete().neq("key", "").execute(),
        lambda: browser.rpc("hit_limits", {"p_keys": ["x"], "p_limits": [1], "p_seconds": [60]}).execute(),
        lambda: browser.rpc("submit_verdict", {
            "p_id": str(uuid.uuid4()), "p_class_id": str(uuid.uuid4()), "p_pitch_id": "x", "p_team": "x",
            "p_score": 100, "p_summary": {}, "p_report": {},
        }).execute(),
    ):
        with pytest.raises(Exception, match="permission denied"):
            attack()
