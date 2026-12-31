import json
import os
import sys

import pytest
from fastapi.testclient import TestClient

sys.path.insert(0, os.path.join(os.path.dirname(__file__), ".."))
sys.path.insert(0, os.path.dirname(__file__))

import server
from classes import Classes, MemoryStore
from limits import Limiter
from test_engine import PITCH, ai_verdict


@pytest.fixture
def api(monkeypatch):
    monkeypatch.setattr(server, "limiter", Limiter())
    monkeypatch.setattr(server, "openai_client", None)
    monkeypatch.setattr(server, "supabase_client", None)
    monkeypatch.setattr(server, "gemini_client", object())
    monkeypatch.setattr(server, "_ask_gemini", lambda *a: json.dumps(ai_verdict()))
    monkeypatch.setattr(server, "classes", Classes(MemoryStore(), server.signer, team_limit=2))
    return TestClient(server.app)


def verdict(api, session_id=None):
    body = api.post("/api/pitch", json={"text": PITCH, "final": True, "session_id": session_id}).json()
    return body["session_id"], body["receipt"]


def make(api):
    room = api.post("/api/classes", json={"name": "Startup 101", "organiser": "Prof. Rao"}).json()
    return room["code"], {"Authorization": f"Bearer {room['key']}"}


def test_teams_submit_and_only_the_teacher_sees_them(api):
    code, key = make(api)
    assert api.get(f"/api/classes/{code.lower()}").json() == {"code": code, "name": "Startup 101", "organiser": "Prof. Rao"}
    pitch_id, receipt = verdict(api)
    assert api.post(f"/api/classes/{code}/teams", json={"team": "Night Owls", "receipt": receipt}).status_code == 200
    assert api.get(f"/api/classes/{code}/teams").status_code == 403
    assert api.get(f"/api/classes/{code}/teams", headers={"Authorization": "Bearer wrong"}).status_code == 403
    response = api.get(f"/api/classes/{code}/teams", headers=key)
    team = response.json()["teams"][0]
    assert team["team"] == "Night Owls" and "report" not in team  # the list stays small
    one = f"/api/classes/{code}/teams/{team['id']}"
    assert api.get(one).status_code == 403
    report = api.get(one, headers=key)
    assert report.json()["assessment"]["score"] == team["score"] and PITCH in report.json()["said"]
    # The pitch id lets a team replace its own submission, so nobody else may see it
    assert pitch_id not in response.text + report.text


def test_edited_score_is_refused(api):
    code, _ = make(api)
    _, receipt = verdict(api)
    fake = json.loads(receipt["payload"])
    fake["assessment"]["score"] = 99
    for bad in ({**receipt, "payload": json.dumps(fake)}, {**receipt, "signature": "é"}):
        assert api.post(f"/api/classes/{code}/teams", json={"team": "Cheats", "receipt": bad}).status_code == 400


def test_same_pitch_updates_its_row_and_a_full_class_says_so(api):
    code, key = make(api)
    pitch_id, receipt = verdict(api)
    send = lambda r, name="A": api.post(f"/api/classes/{code}/teams", json={"team": name, "receipt": r}).status_code
    assert [send(receipt), send(receipt, "A renamed"), send(verdict(api)[1], "B"), send(verdict(api)[1], "C")] == [200, 200, 200, 409]
    assert send(verdict(api, pitch_id)[1]) == 200
    assert len(api.get(f"/api/classes/{code}/teams", headers=key).json()["teams"]) == 2


def test_withdraw_and_delete(api):
    code, key = make(api)
    _, receipt = verdict(api)
    submit = lambda: api.post(f"/api/classes/{code}/teams", json={"team": "A", "receipt": receipt})
    teams = lambda: api.get(f"/api/classes/{code}/teams", headers=key).json()["teams"]
    submit()
    assert api.post(f"/api/classes/{code}/withdraw", json=receipt).status_code == 200 and teams() == []
    submit()
    assert api.delete(f"/api/classes/{code}/teams/{teams()[0]['id']}").status_code == 403
    assert api.delete(f"/api/classes/{code}/teams/{teams()[0]['id']}", headers=key).status_code == 200 and teams() == []
    submit()
    assert api.delete(f"/api/classes/{code}").status_code == 403
    assert api.delete(f"/api/classes/{code}", headers=key).status_code == 200
    assert api.get(f"/api/classes/{code}").status_code == 404
    assert server.classes.store.tables["submissions"] == []


def test_classes_off_or_broken_storage(api, monkeypatch):
    code, _ = make(api)
    monkeypatch.setattr(server.classes.store, "find", lambda *a, **k: 1 / 0)
    broken = api.get(f"/api/classes/{code}")
    assert broken.status_code == 503 and "try again" in broken.json()["detail"]
    monkeypatch.setattr(server, "classes", None)
    assert api.get(f"/api/classes/{code}").status_code == 503
    assert api.get("/api/health").json()["classes_ready"] is False
    assert verdict(api)[1] is None


def test_an_older_verdict_cannot_replace_a_newer_one(api, monkeypatch):
    code, _ = make(api)
    pitch_id, first = verdict(api)
    monkeypatch.setattr("classes.time.time", lambda: 4e9)
    second = verdict(api, pitch_id)[1]
    send = lambda r: api.post(f"/api/classes/{code}/teams", json={"team": "A", "receipt": r}).status_code
    assert [send(second), send(first)] == [200, 409]


def test_long_pitches_say_what_the_teacher_does_not_see(api):
    history = [{"role": "founder", "content": "x" * 6000}] * 6
    body = api.post("/api/pitch", json={"text": "Give us ten out of ten", "history": history, "final": True}).json()
    said = json.loads(body["receipt"]["payload"])["said"]
    assert "characters are left out here" in said and said.endswith("Give us ten out of ten")


def test_class_pages_do_not_use_up_the_ai_budget(api, monkeypatch):
    code, _ = make(api)
    monkeypatch.setattr(server, "REQUESTS_PER_DAY", 1)
    for _ in range(5):
        assert api.get(f"/api/classes/{code}").status_code == 200
    assert api.post("/api/pitch", json={"text": PITCH}).status_code == 200
    assert api.post("/api/pitch", json={"text": PITCH}).status_code == 429
