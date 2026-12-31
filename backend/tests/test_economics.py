"""The money: the demo from the brief, word for word, and everything that must never go wrong."""
import os
import sys
from decimal import Decimal

import pytest

sys.path.insert(0, os.path.dirname(os.path.dirname(os.path.abspath(__file__))))

from economics import (Deal, Edit, LedgerError, accept, answer_offer, apply_edits, calculate, current, discard, make_offer,
                       new_ledger, project_numbers, set_ask, story, undo, value_deal, view)
from spoken import check_proposals, money, numbers, plain, read, say_break_even, say_changes, say_deal, say_result, tokens

LUNCH = ("We sell lunch for 100 rupees. Ingredients cost 65, delivery costs 40, and there are no other variable costs. "
         "We sell 10,000 lunches a month.")


def hear(ledger, text):
    """What the service does with a sentence about numbers."""
    said = read(text, ledger)
    if said.kind == "question":
        return {**ledger, "pending": said.question}
    if said.kind == "control":
        return {"undo": undo, "discard": discard, "accept": accept}[said.action](ledger)
    assert said.kind == "edits", f"not understood: {text}"
    return apply_edits(ledger, said.edits, said.what_if, said.again)


def talk(*sentences):
    ledger = new_ledger()
    for sentence in sentences:
        ledger = hear(ledger, sentence)
    return ledger


def rupees(ledger, *fields):
    return [current(ledger)[f] / 100 for f in fields]


def result(ledger):
    r = calculate(current(ledger))
    return r["contribution"] / 100, r["margin"], None if r["monthly"] is None else r["monthly"] / 100


# --- The demo from the brief -------------------------------------------------
def test_the_demo_word_for_word():
    ledger = hear(new_ledger(), LUNCH)
    assert result(ledger) == (-5, "-5", -50000)
    ledger = hear(ledger, "Change delivery to 25 rupees.")
    assert result(ledger)[:2] == (10, "10") and ledger["preview"] is None
    baseline = ledger["baseline"]

    crisis = hear(ledger, "What if ingredients go up 20 percent?")
    assert rupees(crisis, "ingredients") == [78] and result(crisis)[0] == -3
    assert crisis["baseline"] == baseline
    answer = hear(crisis, "Raise the price to 110 in that scenario.")
    assert result(answer)[:2] == (7, "6.36") and answer["baseline"] == baseline
    after = hear(answer, "Discard this scenario.")
    assert rupees(after, "price", "ingredients", "delivery") == [100, 65, 25] and result(after)[0] == 10


def test_other_numbers_a_judge_may_choose():
    ledger = talk("Our price is 150, ingredients cost 80, delivery is 30 and packaging is 10.")
    assert result(ledger)[:2] == (30, "20")
    ledger = talk("We charge ₹249 per box. Raw materials cost 90.50, shipping is 45 and packaging 12. We sell 1,200 boxes a month and rent is 40,000 a month.")
    assert result(ledger) == (101.5, "40.76", 121800)
    assert calculate(ledger["baseline"])["break_even"] == 395


@pytest.mark.parametrize("sentence", [
    "Delivery forty, sorry, twenty-five.", "Delivery costs 40, no, 25 rupees.", "Delivery is 40, I mean 25.",
    "Change delivery from 40 to 25 rupees", "delivery 40 rupees, sorry, delivery 25 rupees",
])
def test_a_correction_is_one_final_edit(sentence):
    ledger = hear(new_ledger(), LUNCH)
    said = read(sentence, ledger)
    assert [(e.field, e.op, e.value) for e in said.edits] == [("delivery", "set", 25)]
    after = hear(ledger, sentence)
    assert after["revision"] == ledger["revision"] + 1 and rupees(after, "delivery") == [25]


# --- Hearing numbers ---------------------------------------------------------
@pytest.mark.parametrize("text,value", [
    ("1,00,000", 100000), ("twenty five", 25), ("twenty-five", 25), ("one hundred and ten", 110), ("one fifty", 150),
    ("two lakh fifty thousand", 250000), ("1.5 lakh", 150000), ("one and a half lakh", 150000), ("dhai lakh", 250000),
    ("half a crore", 5000000), ("2 crore", 20000000), ("10k", 10000), ("a thousand", 1000), ("डेढ़ लाख", 150000),
    ("पच्चीस रुपये", 25), ("२५", 25), ("पैंसठ", 65), ("teen sau", 300), ("pachees rupaye", 25), ("sixty five point five", 65.5),
    ("5 rupees 50 paise", 5.5), ("साढ़े तीन हजार", 3500), ("ek lakh", 100000), ("ten thousand five hundred", 10500),
])
def test_spoken_numbers(text, value):
    found = numbers(tokens(text))
    assert [n.value for n in found] == [Decimal(str(value))]


def test_ordinary_words_are_not_numbers():
    assert numbers(tokens("Do one thing for no one, I do deliver to teens and the cost per one order is so so")) == []


@pytest.mark.parametrize("sentence,expected", [
    ("डिलीवरी 25 रुपये कर दो", [("delivery", "set", 25)]),
    ("अगर सामग्री 20 प्रतिशत बढ़ जाए तो?", [("ingredients", "change_percent", 20)]),
    ("Agar delivery 10 percent kam ho jaye", [("delivery", "change_percent", -10)]),
    ("Increase the price by 10 rupees", [("price", "change_by", 10)]),
    ("What if delivery goes up to 45?", [("delivery", "set", 45)]),
    ("Suppose rent doubles", [("fixed", "change_percent", 100)]),
    ("A 15 percent increase in ingredients", [("ingredients", "change_percent", 15)]),
    ("We get 500 orders per month", [("volume", "set", 500)]),
    ("What if we cut delivery by 10 rupees and raise price by 5 percent?", [("delivery", "change_by", -10), ("price", "change_percent", 5)]),
    ("Delivery used to be 40 but now it is 25", [("delivery", "set", 25)]),
    ("हम 100 रुपये में लंच बेचते हैं। सामग्री 65 रुपये, डिलीवरी 40 रुपये, और कोई खर्चा नहीं। महीने में 10,000 ऑर्डर।",
     [("price", "set", 100), ("ingredients", "set", 65), ("delivery", "set", 40), ("other", "set", 0), ("volume", "set", 10000)]),
    ("lunch 100 rupees mein bechte hain, saamaan 65 ka hai, delivery 40 rupaye", [("price", "set", 100), ("ingredients", "set", 65), ("delivery", "set", 40)]),
])
def test_requests(sentence, expected):
    assert sorted((e.field, e.op, e.value) for e in read(sentence, new_ledger()).edits) == sorted(expected)


@pytest.mark.parametrize("sentence", [
    "We deliver snacks in hostels. 40 students paid us 60 rupees last week and 15 ordered again.",
    "I spoke to 30 students and 12 said yes",
    "We started in 2024",
    "It works well and people like it",
    "Our revenue was 2 lakh last month",
])
def test_what_is_not_clear_is_left_to_the_ai(sentence):
    assert read(sentence, new_ledger()).kind == "none"


# --- Asking instead of guessing ----------------------------------------------
def test_make_it_25_asks_which_number_and_then_uses_the_answer():
    ledger = hear(new_ledger(), LUNCH)
    asked = hear(ledger, "Make it 25.")
    assert "Which number" in asked["pending"]["say"] and asked["baseline"] == ledger["baseline"]
    after = hear(asked, "Delivery")
    assert rupees(after, "delivery") == [25] and after["pending"] is None


def test_fifteen_or_fifty():
    ledger = talk("Delivery is 50 rupees")
    asked = hear(ledger, "Delivery is 15")
    assert asked["pending"]["say"] == "Did you say 15 or 50 for delivery?"
    assert rupees(hear(asked, "fifteen"), "delivery") == [15]
    assert read("Delivery is 40", ledger).kind == "edits"


@pytest.mark.parametrize("sentence,part", [
    ("Delivery costs 4,000 a month", "single order"), ("We sell 400 lunches a day", "one month"),
    ("Rent is 2 lakh a year", "one month"), ("Delivery costs 2 dollars", "in rupees"), ("We sell 10,000 lunches", "for one month"),
])
def test_unclear_units_and_periods_are_asked(sentence, part):
    said = read(sentence, new_ledger())
    assert said.kind == "question" and part in said.question["say"]


def test_what_is_clear_is_kept_when_another_sentence_is_not():
    said = read("We sell lunch for 100 rupees. The canteen charges 80. Last week 40 students paid 60 each. We sell 10,000 lunches.", new_ledger())
    assert [(e.field, e.value) for e in said.edits] == [("price", 100)]
    assert said.unsure and said.question["kind"] == "period"


def test_a_yes_confirms_the_month():
    assert talk("We sell 10,000 lunches", "Yes")["baseline"]["volume"] == 10000


# --- Unknown stays unknown ---------------------------------------------------
def test_missing_inputs_stay_unknown():
    ledger = talk("We sell lunch for 100 rupees. Ingredients cost 65.")
    r = calculate(ledger["baseline"])
    assert r["contribution"] is None and r["missing"] == ["delivery", "other"] and say_result(ledger["baseline"]) == ""
    assert project_numbers(ledger) == {"price_inr": 100}
    with pytest.raises(LedgerError, match="do not know your delivery"):
        hear(ledger, "What if delivery goes up 20 percent?")


@pytest.mark.parametrize("price,cost,fixed,margin,break_even,note", [
    (100, 60, 1001, "40", 26, None), (100, 60, 0, "40", 0, None), (100, 100, 5000, "0", None, "never"),
    (100, 120, 5000, "-20", None, "never"), (0, 20, 5000, None, None, "never"), (100, 60, None, "40", None, "no_fixed"),
])
def test_break_even_and_zero_price(price, cost, fixed, margin, break_even, note):
    r = calculate({"price": price * 100, "ingredients": cost * 100, "delivery": 0, "other": 0, "volume": None,
                   "fixed": None if fixed is None else fixed * 100})
    assert (r["margin"], r["break_even"], r["break_even_note"], r["monthly"]) == (margin, break_even, note, None)


@pytest.mark.parametrize("edit", [{"field": "price", "value": -1}, {"field": "price", "value": 10**11 + 1}, {"field": "volume", "value": 2.5}])
def test_impossible_values_are_refused(edit):
    with pytest.raises(LedgerError):
        apply_edits(new_ledger(), [Edit(**edit)])


@pytest.mark.parametrize("raw", [
    {"field": "price", "value": 5, "note": "x"}, {"field": "colour", "value": 5}, {"field": "price", "value": "NaN"},
    {"field": "price", "op": "run", "value": 5}, "price",
])
def test_ai_proposals_with_the_wrong_shape_are_refused(raw):
    assert check_proposals([raw], "5") == []


def test_ai_proposals_must_use_amounts_the_founder_said():
    text = "Rice is 40, vegetables are 25 and the rider takes 40"
    assert len(check_proposals([{"field": "ingredients", "value": 65}, {"field": "delivery", "value": 40}], text)) == 2
    assert check_proposals([{"field": "ingredients", "value": 70}], text) == []
    assert check_proposals([{"field": "delivery", "value": 0}], "Delivery is free") and not check_proposals([{"field": "delivery", "value": 0}], text)


# --- Previews, undo and history ----------------------------------------------
def test_repeating_a_percentage_does_not_compound():
    crisis = talk(LUNCH, "What if ingredients go up 20 percent?")
    assert hear(crisis, "What if ingredients go up 20 percent?") is crisis
    assert rupees(hear(crisis, "What if ingredients go up another 20 percent?"), "ingredients") == [93.6]


def test_undo_goes_back_one_step_then_closes_the_preview():
    ledger = talk(LUNCH, "Change delivery to 25 rupees", "What if ingredients go up 20 percent?", "Raise the price to 110 in that scenario")
    one = hear(ledger, "Undo")
    assert rupees(one, "price", "ingredients") == [100, 78]
    two = hear(one, "Undo that")
    assert two["preview"] is None and rupees(two, "delivery") == [25]
    three = undo(two)
    assert rupees(three, "delivery") == [40]
    with pytest.raises(LedgerError):
        undo(undo(three))


def test_accepting_a_preview_makes_it_the_plan_and_can_be_undone():
    ledger = talk(LUNCH, "What if ingredients go up 20 percent?")
    kept = hear(ledger, "Accept this scenario")
    assert kept["preview"] is None and kept["baseline"]["ingredients"] == 7800
    assert undo(kept)["baseline"]["ingredients"] == 6500
    with pytest.raises(LedgerError):
        accept(kept)


def test_a_new_fact_during_a_what_if_is_kept_after_it_is_discarded():
    ledger = talk(LUNCH, "What if ingredients go up 20 percent?", "Rent is 20,000 a month")
    assert discard(ledger)["baseline"]["fixed"] == 2_000_000


def test_every_change_has_its_own_revision_and_nothing_is_changed_in_place():
    first = hear(new_ledger(), LUNCH)
    second = hear(first, "Change delivery to 25 rupees")
    assert [h["revision"] for h in second["history"]] == [1, 2] and first["baseline"]["delivery"] == 4000
    assert apply_edits(second, [Edit(field="delivery", value=25)]) is second
    ledger = second
    for i in range(200):
        ledger = apply_edits(ledger, [Edit(field="price", value=100 + i % 2 + 1)])
    assert len(ledger["history"]) <= 60 and len(ledger["undo"]) <= 20


def test_the_report_tells_the_story():
    ledger = talk(LUNCH, "Change delivery to 25 rupees", "What if ingredients go up 20 percent?", "Raise the price to 110 in that scenario", "Discard this scenario")
    told = story(ledger)
    assert told["first"]["result"]["contribution"] == -500 and told["final"]["result"]["contribution"] == 1000
    crisis, = told["crises"]
    assert crisis["shock"][0]["to"] == 7800 and crisis["shock_result"]["contribution"] == -300
    assert crisis["response"][0]["field"] == "price" and crisis["response_result"]["margin"] == "6.36" and crisis["ending"] == "discarded"
    assert view(ledger)["last"]["kind"] == "discarded"


# --- Practice offers ---------------------------------------------------------
def test_valuation():
    deal = value_deal(Deal(amount_inr=2_000_000, equity_percent=10))
    assert (deal["post"], deal["pre"]) == (2_00_00_000 * 100, 1_80_00_000 * 100)
    assert say_deal(deal) == "20 lakh rupees for 10 percent values your company at 2 crore rupees after the money comes in, and 1.8 crore rupees before it."
    ledger = new_ledger()
    said = read("I am asking for 20 lakh rupees for 10 percent", ledger)
    ledger = make_offer(set_ask(ledger, said.ask), Deal(amount_inr=1_500_000, equity_percent=15), "Risk")
    assert ledger["ask"] == deal and ledger["offers"][0]["post"] == 1_00_00_000 * 100
    assert read("I accept your offer", ledger).action == "offer_yes" and read("No deal", ledger).action == "offer_no"
    countered = set_ask(ledger, read("20 lakh for 12 percent", ledger).ask)
    assert countered["offers"][0]["status"] == "countered"
    assert answer_offer(ledger, True)["offers"][0]["status"] == "accepted"
    with pytest.raises(LedgerError):
        answer_offer(countered, True)


@pytest.mark.parametrize("amount,share", [(0, 10), (100, 0), (100, 100), (100, 140), (-5, 10)])
def test_impossible_offers(amount, share):
    with pytest.raises(ValueError):
        Deal(amount_inr=amount, equity_percent=share)


# --- Commands and speech -----------------------------------------------------
@pytest.mark.parametrize("text,action,target", [
    ("Show my margin", "show", "Margin"), ("Can you show my contribution?", "show", "Contribution"), ("What is my break even?", "show", "Break-even"),
    ("Show me my report", "report", ""), ("Give me the final verdict", "verdict", ""), ("Discard this scenario.", "discard", ""), ("Okay, undo that", "undo", ""),
    ("Save this as my new plan", "accept", ""), ("मेरा मार्जिन दिखाओ", "show", "Margin"), ("Goodbye", "end", ""), ("Compare before and after", "compare", ""),
])
def test_commands(text, action, target):
    said = read(text, new_ledger())
    assert (said.kind, said.action, said.target) == ("control", action, target)


@pytest.mark.parametrize("text", ["We undo the damage plastic does", "We keep the scenario of each patient safe in our database for years", "People drop the idea quickly"])
def test_a_pitch_is_not_a_command(text):
    assert read(text, new_ledger()).kind == "none"


def test_what_is_said_out_loud():
    values = hear(new_ledger(), LUNCH)["baseline"]
    assert say_result(values) == "You lose 5 rupees on every order, a contribution margin of minus 5 percent. That is minus 50,000 rupees a month."
    assert "profit" not in say_result({**values, "delivery": 2500})
    assert "5 रुपये का नुकसान" in say_result(values, hindi=True)
    assert say_break_even({**values, "delivery": 2500, "fixed": 2_000_000}) == "You need 2,000 orders a month to pay your fixed costs."
    assert "no break-even" in say_break_even({**values, "fixed": 100})
    assert say_changes([{"field": "delivery", "from": 4000, "to": 2500}]) == "Delivery is now 25 rupees."
    assert (plain(1250000), plain(1234567), money(-50), money(360)) == ("12.5 lakh", "12,34,567", "minus 0.5 rupees", "3.6 rupees")


@pytest.mark.parametrize("words", ["okay leave it", "never mind", "forget that", "chhodo", "रहने दो"])
def test_a_what_if_can_be_dropped_in_plain_words(words):
    ledger = talk(LUNCH, "Change delivery to 25 rupees", "What if ingredients go up 20 percent?")
    assert ledger["preview"] and hear(ledger, words)["preview"] is None
    assert read(words, talk(LUNCH)).kind != "control"  # without a what-if there is nothing to drop
