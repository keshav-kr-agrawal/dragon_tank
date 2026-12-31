import json
import os
import sys
import threading
import time

import pytest
from fastapi.testclient import TestClient
from google.genai import errors as genai_errors

sys.path.insert(0, os.path.dirname(os.path.dirname(os.path.abspath(__file__))))

import server
from limits import Limiter
from evaluation import build_kit, build_turn, inr, judge_pillars, merge_project, number_checks, overall
from glossary import lookup, terms_in

IDS = list(server.DRAGON_PERSONAS)
PITCH = "We deliver snacks in hostels. 40 students paid us 60 rupees last week and 15 ordered again."


def pillar(evidence, score, proof=PITCH):
    return {"evidence": evidence, "score": score, "proof": proof, "why": "w", "raise_it": "r"}


def ai_answer(**changes):
    return {
        "speaker_id": "roaster",
        "reply": "Your CAC is unknown, so nobody can tell whether 60 rupees a snack makes money.",
        "question": "What does one delivery cost you?",
        "key_terms": ["CAC", "word that is not there"],
        "project": {"price_inr": 60, "unit_cost_inr": 45},
        "pillars": {k: pillar("claimed", 9) for k in ("need", "money", "feasibility", "scale")},
        **changes,
    }


def ai_verdict(**changes):
    votes = [{"dragon_id": d, "decision": "in_if", "reason": "r", "condition": "c"} for d in IDS]
    return ai_answer(**{"votes": votes, **changes})


def turn(raw, final=False, target=None):
    return build_turn(raw, {}, {}, PITCH, IDS, target, final)


@pytest.mark.parametrize("evidence,cap", [("claimed", 4), ("early_proof", 6), ("tested", 8), ("proven", 10)])
def test_score_cannot_exceed_evidence(evidence, cap):
    assert judge_pillars({}, {"need": pillar(evidence, 10)}, PITCH)["need"]["score"] == cap


def test_invented_proof_counts_as_a_claim():
    result = judge_pillars({}, {"need": pillar("proven", 10, "five hundred hospitals signed contracts")}, PITCH)["need"]
    assert (result["evidence"], result["score"], result["proof"]) == ("claimed", 4, "")


def test_client_cannot_send_back_an_inflated_old_score():
    assert judge_pillars({"need": {"evidence": "claimed", "score": 10}}, {}, PITCH)["need"]["score"] == 4


def test_generous_ai_still_gives_low_total_without_evidence():
    result = turn(ai_answer())["assessment"]
    assert result["score"] == 40
    assert result["verdict"] == "Needs real validation"


def test_missing_topics_earn_nothing_and_selling_at_a_loss_is_capped():
    only_need = judge_pillars({}, {"need": pillar("proven", 10)}, PITCH)
    assert overall(only_need, {})["score"] == 30
    strong = judge_pillars({}, {k: pillar("proven", 10) for k in ("need", "money", "feasibility", "scale")}, PITCH)
    assert overall(strong, {})["score"] == 100
    assert overall(strong, {"price_inr": 50, "unit_cost_inr": 60})["score"] == 40


def test_numbers():
    checks = {c["label"]: c for c in number_checks({
        "price_inr": 120, "unit_cost_inr": 60, "monthly_fixed_cost_inr": 15000, "users": 400, "paying_users": 12,
        "ask_inr": 2000000, "equity_percent": 5, "monthly_revenue_inr": 100000,
    })}
    assert checks["Gross margin"]["value"] == "50%"
    assert checks["Break-even"]["value"] == "250 a month"
    assert checks["Users who pay"]["value"] == "3.0%"
    assert checks["Valuation you ask for"]["value"] == "₹4,00,00,000"
    assert number_checks({"price_inr": 0, "unit_cost_inr": 0, "equity_percent": 0, "ask_inr": 5, "users": 0}) == []


@pytest.mark.parametrize("value,text", [(0, "₹0"), (999, "₹999"), (1234567, "₹12,34,567"), (-1500, "-₹1,500"), (12.5, "₹12.50")])
def test_inr(value, text):
    assert inr(value) == text


def test_facts_are_remembered_and_updated():
    merged = merge_project({"name": "A", "price_inr": 50}, {"price_inr": 70, "users": None, "customer": "null"})
    assert merged == {"name": "A", "price_inr": 70}


def test_turn_keeps_only_terms_in_the_reply_and_obeys_target():
    result = turn(ai_answer(), target="d2c")
    assert result["key_terms"] == ["CAC"]
    assert result["speaker_id"] == "d2c"


def test_weak_project_gets_no_unconditional_yes():
    votes = [{"dragon_id": d, "decision": "in", "reason": "r", "condition": "c"} for d in IDS] + [{"dragon_id": "x"}, 3]
    result = turn(ai_answer(votes=votes), final=True)["votes"]
    assert [v["decision"] for v in result] == ["in_if"] * 6


@pytest.mark.parametrize("votes", [None, [], [{"dragon_id": d, "decision": "out"} for d in IDS[:5]]])
def test_a_verdict_without_all_six_votes_is_not_accepted(votes):
    with pytest.raises(ValueError):
        turn(ai_answer(votes=votes), final=True)
    assert turn(ai_answer(votes=votes))["votes"] == []  # an ordinary turn needs none


def test_the_next_model_is_asked_when_votes_are_missing(api, monkeypatch):
    calls = use_ai(monkeypatch, json.dumps(ai_answer()), json.dumps(ai_verdict()))
    body = api.post("/api/pitch", json={"text": PITCH, "final": True}).json()
    assert len(body["votes"]) == 6 and len(calls) == 2


@pytest.mark.parametrize("raw", [None, [], {}, {"reply": "short"}])
def test_unusable_ai_answer_is_rejected(raw):
    with pytest.raises(ValueError):
        turn(raw)


def test_glossary():
    assert lookup("customer acquisition cost?")["term"] == "CAC"
    assert lookup("your gross margins")["term"] == "Gross margin"
    assert lookup("banana") is None
    assert terms_in("Same customer, high CAC, low repeat rate") == ["repeat rate", "CAC"]


@pytest.fixture
def api(monkeypatch):
    monkeypatch.setattr(server, "openai_client", None)
    monkeypatch.setattr(server, "gemini_client", None)
    monkeypatch.setattr(server, "supabase_client", None)
    monkeypatch.setattr(server, "limiter", Limiter())
    return TestClient(server.app)


def use_ai(monkeypatch, *answers):
    calls = []
    queue = list(answers)

    def fake(model, system, user, temperature):
        calls.append(user)
        answer = queue.pop(0)
        if isinstance(answer, Exception):
            raise answer
        return answer

    monkeypatch.setattr(server, "gemini_client", object())
    monkeypatch.setattr(server, "_ask_gemini", fake)
    return calls


def test_no_fake_review_when_ai_is_down(api, monkeypatch):
    response = api.post("/api/pitch", json={"text": PITCH})
    assert response.status_code == 503 and "GEMINI_API_KEY" in response.json()["detail"]
    use_ai(monkeypatch, *[RuntimeError("quota")] * 3)
    assert "try again" in api.post("/api/pitch", json={"text": PITCH}).json()["detail"]


def test_ai_is_told_which_tests_the_student_already_has(api, monkeypatch):
    use_ai(monkeypatch, json.dumps(ai_answer(next_steps=[{"task": "Call 30 students"}])))
    first = api.post("/api/pitch", json={"text": PITCH}).json()
    task = first["plan"]["next_steps"][0]["task"]
    calls = use_ai(monkeypatch, json.dumps(ai_answer()))
    api.post("/api/pitch", json={"text": "ok", "session_id": first["session_id"], "memory": first["memory"], "open_tasks": [task]})
    assert json.dumps([task]) in calls[0]


def test_pitch_moves_to_next_model_after_bad_json(api, monkeypatch):
    calls = use_ai(monkeypatch, "not json", "```json\n" + json.dumps(ai_answer()) + "\n```")
    body = api.post("/api/pitch", json={"text": PITCH, "history": [{"role": "founder", "content": "First idea"}]}).json()
    assert len(calls) == 2 and "First idea" in calls[0]
    assert body["speaker_id"] == "roaster" and len(body["session_id"]) == 36


def test_a_stalled_model_does_not_keep_the_student_waiting(api, monkeypatch):
    first, second = server.FALLBACK_MODELS[:2]
    stalled = threading.Event()
    asked = []

    def fake(model, *_):
        asked.append(model)
        if model == first:
            stalled.wait(3)
        return json.dumps(ai_answer())

    monkeypatch.setattr(server, "gemini_client", object())
    monkeypatch.setattr(server, "_ask_gemini", fake)
    monkeypatch.setattr(server, "LLM_BACKUP_SECONDS", 0.2, raising=False)
    started = time.time()
    body = api.post("/api/pitch", json={"text": PITCH}).json()
    waited = time.time() - started
    stalled.set()
    assert body["model"] == second and asked == [first, second] and waited < 1.5


def test_a_slow_first_model_still_wins_if_the_backups_fail(api, monkeypatch):
    first = server.FALLBACK_MODELS[0]

    def fake(model, *_):
        if model != first:
            raise RuntimeError("overloaded")
        time.sleep(0.6)
        return json.dumps(ai_answer())

    monkeypatch.setattr(server, "gemini_client", object())
    monkeypatch.setattr(server, "_ask_gemini", fake)
    monkeypatch.setattr(server, "LLM_BACKUP_SECONDS", 0.1, raising=False)
    assert api.post("/api/pitch", json={"text": PITCH}).json()["model"] == first


def refused(code, quota="", wait=""):
    """The error Google's own library raises."""
    details = [{"@type": "type.googleapis.com/google.rpc.QuotaFailure", "violations": [{"quotaId": quota}]},
               {"@type": "type.googleapis.com/google.rpc.RetryInfo", "retryDelay": wait}]
    return genai_errors.APIError(code, {"error": {"code": code, "status": "X", "message": "no", "details": details if quota else []}})


PER_DAY = "GenerateRequestsPerDayPerProjectPerModel-FreeTier"
PER_MINUTE = "GenerateRequestsPerMinutePerProjectPerModel-FreeTier"


def test_a_short_refusal_is_retried_without_the_student_noticing(api, monkeypatch):
    models = len(server.FALLBACK_MODELS)
    monkeypatch.setattr(server, "LLM_PAUSES", (0.05, 0.05))
    calls = use_ai(monkeypatch, *[refused(503)] * models, json.dumps(ai_answer()))
    assert api.post("/api/pitch", json={"text": PITCH}).status_code == 200
    assert len(calls) == models + 1


@pytest.mark.parametrize("error, says, tries", [
    (refused(429, PER_DAY, "30s"), "every day by 2 PM", 1),
    (refused(429, PER_MINUTE, "50s"), "Too many pitches", 1),
    (refused(429, PER_MINUTE, "0.01s"), "Too many pitches", 3),
    (refused(503), "very busy", 3),
    (refused(400), "could not answer", 1),
])
def test_the_student_is_told_why_and_nobody_asks_forever(api, monkeypatch, error, says, tries):
    monkeypatch.setattr(server, "LLM_PAUSES", (0.05, 0.05))
    calls = use_ai(monkeypatch, *[error] * 50)
    response = api.post("/api/pitch", json={"text": PITCH})
    assert response.status_code == 503 and says in response.json()["detail"] and "pitch is safe" in response.json()["detail"]
    assert len(calls) == tries * len(server.FALLBACK_MODELS)


def test_nobody_waits_when_every_model_is_silent(api, monkeypatch):
    silent = threading.Event()
    monkeypatch.setattr(server, "gemini_client", object())
    monkeypatch.setattr(server, "_ask_gemini", lambda *a: silent.wait(5))
    monkeypatch.setattr(server, "LLM_BACKUP_SECONDS", 0.1)
    monkeypatch.setattr(server, "LLM_GIVE_UP_SECONDS", 0.8)
    started = time.time()
    response = api.post("/api/pitch", json={"text": PITCH})
    waited = time.time() - started
    silent.set()
    assert "very busy" in response.json()["detail"] and waited < 2


def test_verdict_needs_a_pitch(api):
    assert api.post("/api/pitch", json={"final": True}).status_code == 422


def test_explain_uses_ai_then_glossary(api, monkeypatch):
    offline = api.post("/api/explain", json={"text": "CAC"}).json()
    assert offline["source"] == "glossary" and "÷" in offline["formula"]
    assert api.post("/api/explain", json={"text": "banana"}).status_code == 503
    assert api.post("/api/explain", json={"text": "CAC", "mode": "question", "question": "why?"}).status_code == 503
    calls = use_ai(monkeypatch, json.dumps({"title": "CAC", "meaning": "Cost to win a customer", "formula": None}))
    online = api.post("/api/explain", json={"text": "CAC", "hinglish": True, "project": {"price_inr": 60, "unit_cost_inr": 45}}).json()
    assert online["source"] == "ai" and online["formula"] == ""
    assert "Hinglish" in calls[0] and "25%" in calls[0]


FACTS = {"price_inr": 120, "unit_cost_inr": 78}
SAID = "We sold 1.8 lakh last month. 210 students ordered. We charge 120 and it costs us 78."


@pytest.mark.parametrize("text,unknown", [
    ("210 students ordered. We sold ₹1,80,000 and keep ₹42 on each order, a 35% margin.", []),
    ("We have 3 riders and [what riders cost per order].", []),
    ("We sold ₹18 lakh to 500 students and grow 40% a month.", ["₹18 lakh", "500", "40%"]),
])
def test_numbers_the_student_never_gave_are_flagged(text, unknown):
    raw = {"script": [{"part": "Proof", "text": text}], "slides": [{"title": "Students pay", "points": []}]}
    assert build_kit(raw, FACTS, SAID)["check_numbers"] == unknown


def test_kit_needs_a_pitch_and_a_complete_answer(api, monkeypatch):
    founder = [{"role": "founder", "content": SAID}]
    assert api.post("/api/kit", json={"history": [{"role": "dragon", "content": "Well?"}]}).status_code == 422
    assert api.post("/api/kit", json={"history": founder}).status_code == 503
    good = {"script": [{"part": "Problem", "text": "Hungry at night."}], "slides": [{"title": "Students pay", "points": ["210 ordered"]}]}
    calls = use_ai(monkeypatch, "{}", json.dumps(good))
    body = api.post("/api/kit", json={"history": founder, "project": FACTS}).json()
    assert len(calls) == 2 and "35%" in calls[1] and body["slides"][0]["title"] == "Students pay"


def test_one_visitor_cannot_use_up_the_budget(api, monkeypatch):
    monkeypatch.setattr(server, "REQUESTS_PER_MINUTE", 2)
    ask = lambda ip: api.post("/api/explain", json={"text": "CAC"}, headers={"x-forwarded-for": ip}).status_code
    assert [ask("1.1.1.1") for _ in range(3)] == [200, 200, 429] and ask("2.2.2.2") == 200
    # Our own frontend server, with no visitor address: students must not block each other
    assert [api.post("/api/explain", json={"text": "CAC"}).status_code for _ in range(4)] == [200] * 4
    monkeypatch.setattr(server, "REQUESTS_PER_DAY", 7)
    assert ask("3.3.3.3") == 429
    assert api.get("/api/health").status_code == 200


def test_oversized_request_is_refused(api):
    assert api.post("/api/explain", json={"text": "CAC", "project": {"x": "a" * 700_000}}).status_code == 413
