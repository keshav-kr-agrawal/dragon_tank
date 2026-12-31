"""Reads amounts and requests out of what a founder said, and says results back.

It understands digits, Indian grouping, lakh and crore, English number words and Hindi numbers, and
corrections ("delivery forty, sorry, twenty-five"). It acts only when every number in the sentence clearly
belongs somewhere. Otherwise it asks, or leaves the sentence to the AI, whose proposals are checked here too.
"""
import re
import unicodedata
from dataclasses import dataclass, field, replace
from decimal import Decimal
from itertools import combinations
from typing import Any, Dict, List, Optional, Tuple

from economics import COSTS, FIELDS, LABELS, Deal, Edit, calculate, current

# -----------------------------------------------------------------------------
# Numbers
# -----------------------------------------------------------------------------
_UNITS = "zero one two three four five six seven eight nine ten eleven twelve thirteen fourteen fifteen sixteen seventeen eighteen nineteen".split()
SMALL: Dict[str, int] = {w: i for i, w in enumerate(_UNITS)}
SMALL.update({w: (i + 2) * 10 for i, w in enumerate("twenty thirty forty fifty sixty seventy eighty ninety".split())})
SMALL.update({"fourty": 40, "fourtheen": 14})
_HINDI = (
    "शून्य एक दो तीन चार पांच छह सात आठ नौ दस ग्यारह बारह तेरह चौदह पंद्रह सोलह सत्रह अठारह उन्नीस "
    "बीस इक्कीस बाईस तेईस चौबीस पच्चीस छब्बीस सत्ताईस अट्ठाईस उनतीस तीस इकतीस बत्तीस तैंतीस चौंतीस पैंतीस छत्तीस सैंतीस अड़तीस उनतालीस "
    "चालीस इकतालीस बयालीस तैंतालीस चौवालीस पैंतालीस छियालीस सैंतालीस अड़तालीस उनचास पचास इक्यावन बावन तिरपन चौवन पचपन छप्पन सत्तावन अट्ठावन उनसठ "
    "साठ इकसठ बासठ तिरसठ चौंसठ पैंसठ छियासठ सड़सठ अड़सठ उनहत्तर सत्तर इकहत्तर बहत्तर तिहत्तर चौहत्तर पचहत्तर छिहत्तर सतहत्तर अठहत्तर उनासी "
    "अस्सी इक्यासी बयासी तिरासी चौरासी पचासी छियासी सत्तासी अट्ठासी नवासी नब्बे इक्यानवे बानवे तिरानवे चौरानवे पचानवे छियानवे सत्तानवे अट्ठानवे निन्यानवे"
).split()
SMALL.update({w: i for i, w in enumerate(_HINDI)})
SMALL.update({"पाँच": 5, "छः": 6, "छे": 6, "पन्द्रह": 15, "पचीस": 25, "अठ्ठाईस": 28, "पैसठ": 65})
# Hindi in Roman letters. Words that are also English words count only in front of a unit such as "sau".
_ROMAN = {
    "paanch": 5, "panch": 5, "das": 10, "gyarah": 11, "barah": 12, "pandrah": 15, "bees": 20, "pachees": 25, "pachis": 25,
    "tees": 30, "paintees": 35, "chalis": 40, "chaalis": 40, "paintalis": 45, "pachas": 50, "pachaas": 50, "pachpan": 55,
    "saath": 60, "painsath": 65, "sattar": 70, "pachattar": 75, "assi": 80, "nabbe": 90,
}
_RISKY = {"ek": 1, "do": 2, "teen": 3, "char": 4, "chaar": 4, "saat": 7, "aath": 8, "nau": 9, "saath": 60, "das": 10, "दो": 2}
SMALL.update({w: n for w, n in _ROMAN.items() if w not in _RISKY})
del SMALL["दो"]  # also "give" and "do it": "25 रुपये कर दो"
HUNDRED = {"hundred", "sau", "सौ"}
BIG = {
    "thousand": 10**3, "k": 10**3, "hazaar": 10**3, "hazar": 10**3, "hajar": 10**3, "हजार": 10**3, "हज़ार": 10**3,
    "lakh": 10**5, "lakhs": 10**5, "lac": 10**5, "lacs": 10**5, "l": 10**5, "लाख": 10**5,
    "crore": 10**7, "crores": 10**7, "cr": 10**7, "करोड़": 10**7, "million": 10**6,
}
# "dhai lakh" is two and a half lakh; "saadhe teen" is three and a half
_FRACTIONS = {"dedh": Decimal("1.5"), "डेढ़": Decimal("1.5"), "dhai": Decimal("2.5"), "ढाई": Decimal("2.5")}
_PLUS = {"saadhe": Decimal("0.5"), "sadhe": Decimal("0.5"), "साढ़े": Decimal("0.5"), "sava": Decimal("0.25"), "सवा": Decimal("0.25")}
RUPEES = {"rupees", "rupee", "rs", "inr", "rupaye", "rupay", "rupaiya", "₹", "रुपये", "रुपए", "रुपया", "रुपयों", "रूपये"}
PERCENT = {"percent", "%", "percentage", "pratishat", "प्रतिशत", "परसेंट", "फीसदी", "फ़ीसदी", "takka", "टका"}
FOREIGN = {"dollar", "dollars", "$", "usd", "euro", "euros", "€", "pound", "pounds", "£"}
_TOKEN = re.compile(r"\d+(?:\.\d+)?|[a-z]+(?:'[a-z]+)?|[\u0900-\u097F]+|[₹$€£%]", re.I)
_DEVANAGARI_DIGITS = str.maketrans("०१२३४५६७८९", "0123456789")


@dataclass
class Number:
    value: Decimal
    first: int  # position of its first and last word
    last: int
    unit: str = ""  # rupees, percent, foreign or nothing
    small: bool = False  # said as a bare 13-19 or 20-90, which are easy to mishear


def normalise(text: str) -> str:
    # A Devanagari letter can be written as one sign or as two. This makes them the same.
    text = unicodedata.normalize("NFC", text).translate(_DEVANAGARI_DIGITS).lower().replace("’", "'").replace("per cent", "percent")
    text = re.sub(r"(?<=\d),(?=\d)", "", text)
    return text


def tokens(text: str) -> List[str]:
    return [t for t in _TOKEN.findall(normalise(text).replace("-", " "))]


def _number_at(words: List[str], i: int) -> Optional[Tuple[Decimal, int]]:
    """The number that starts at word i, and the position after it."""
    total, now, last = Decimal(0), None, ""
    start = i
    while i < len(words):
        word = words[i]
        ahead = words[i + 1] if i + 1 < len(words) else ""
        if word[0].isdigit():
            if last not in ("", "big", "hundred"):
                break
            now, last = (now or 0) + Decimal(word), "digits"
        elif word in _FRACTIONS and last == "":
            now, last = _FRACTIONS[word], "digits"
        elif word in _PLUS and last == "" and ahead in SMALL:
            now, last = SMALL[ahead] + _PLUS[word], "digits"
            i += 1
        elif word in _RISKY and last in ("", "big", "hundred") and (ahead in HUNDRED or ahead in BIG or ahead in RUPEES or ahead in PERCENT):
            now, last = (now or 0) + _RISKY[word], "unit"
        elif word in SMALL:
            value = SMALL[word]
            if last in ("", "big", "hundred"):
                now, last = Decimal((now or 0) + value), "tens" if value >= 20 and value % 10 == 0 else "unit"
            elif last == "tens" and 0 < value < 10:
                now, last = now + value, "done"
            elif last == "unit" and now is not None and 1 <= now <= 9 and value >= 10:
                now, last = now * 100 + value, "tens" if value >= 20 and value % 10 == 0 else "done"  # "one fifty"
            else:
                break
        elif word in HUNDRED and last != "hundred":
            now, last = (now or Decimal(1)) * 100, "hundred"
        elif word in BIG and (last or word not in ("k", "l", "cr")):
            total, now, last = total + (now if now is not None else 1) * BIG[word], None, "big"
        elif word == "point" and last and ahead and (ahead in SMALL or ahead[0].isdigit()):
            digits = ""
            while i + 1 < len(words) and (words[i + 1].isdigit() or SMALL.get(words[i + 1], 10) < 10):
                i += 1
                digits += words[i] if words[i].isdigit() else str(SMALL[words[i]])
            now, last = (now or 0) + Decimal(f"0.{digits or 0}"), "digits"
        elif word == "and" and last and words[i + 1:i + 3] == ["a", "half"]:
            now, last = (now or 0) + Decimal("0.5"), "digits"
            i += 2
        elif word == "and" and last in ("big", "hundred") and ahead in SMALL:
            pass
        elif word in ("a", "an") and not last and (ahead in HUNDRED or (ahead in BIG and len(ahead) > 2)):
            pass
        elif word == "half" and not last and words[i + 1:i + 2] == ["a"] and words[i + 2:i + 3] and words[i + 2] in BIG:
            now, last = Decimal("0.5"), "digits"
            i += 1
        else:
            break
        i += 1
    if not last:
        return None
    # "one" is mostly not a number: "one order", "no one"
    if i - start == 1 and words[start] in ("one", "एक") and (i >= len(words) or words[i] not in RUPEES | PERCENT):
        return None
    return total + (now or 0), i


def numbers(words: List[str]) -> List[Number]:
    found, i = [], 0
    while i < len(words):
        read = _number_at(words, i)
        if not read:
            i += 1
            continue
        value, end = read
        first, last, unit = i, end - 1, ""
        before, after = words[i - 1] if i else "", words[end] if end < len(words) else ""
        if after in PERCENT:
            unit, last = "percent", end
        elif after in FOREIGN or before in FOREIGN:
            unit, last = "foreign", end if after in FOREIGN else last
        elif after in RUPEES:
            unit, last = "rupees", end
        elif after in ("paise", "paisa", "पैसे"):
            unit, value, last = "rupees", value / 100, end
        elif before in RUPEES:
            unit, first = "rupees", i - 1
        spoken_small = end - i == 1 and (13 <= value <= 19 or (30 <= value <= 90 and value % 10 == 0))
        # "20 lakh rupees", "5 rupees 50 paise"
        found.append(Number(value, first, last, unit, spoken_small))
        i = last + 1
    joined: List[Number] = []
    for n in found:
        if joined and n.first == joined[-1].last + 1 and n.last > n.first and words[n.last] in ("paise", "paisa", "पैसे"):
            joined[-1] = replace(joined[-1], value=joined[-1].value + n.value, last=n.last)
        else:
            joined.append(n)
    return joined


# -----------------------------------------------------------------------------
# What the words are about
# -----------------------------------------------------------------------------
FIELD_WORDS = {
    "price": r"selling price|price|charge|charges|charging|mrp|keemat|kimat|daam|कीमत|दाम|प्राइस|(?:sells?|selling|sold)(?: (?!for\b|at\b)[a-z]+){0,4} (?:for|at)",
    "ingredients": r"ingredients?|raw materials?|materials?|food cost|making cost|making|manufacturing|saamaan|samaan|सामग्री|सामान|कच्चा माल|इंग्रीडिएंट्स?|इनग्रेडिएंट्स?",
    "delivery": r"delivery|delivering|shipping|courier|riders?|डिलीवरी|डिलिवरी",
    "other": r"packaging|packing|payment fees?|other variable costs?|other costs?|other expenses?|other cost|पैकेजिंग|पैकिंग|बाकी खर्चा?|दूसरे खर्चे?|और कोई खर्चा?",
    "fixed": r"fixed costs?|rent|salary|salaries|overheads?|kiraya|किराया|सैलरी|वेतन",
}
_FIELD = {f: re.compile(rf"(?<!\S)(?:{p})(?!\S)") for f, p in FIELD_WORDS.items()}
_ITEM = r"(?:orders?|lunch(?:es)?|units?|customers?|sales|meals?|boxes|plates?|pieces?|tiffins?|dabbas?|cups?|products?|snacks?|items?|ऑर्डर|ग्राहक|डिब्बे|लंच)"
_MONTH = {"month", "monthly", "months", "mahine", "mahina", "महीने", "महीना", "माह"}
_OTHER_PERIOD = {"day", "daily", "week", "weekly", "year", "yearly", "annually", "annual", "din", "दिन", "हफ्ते", "साल", "रोज"}
_PER_ORDER = {"order", "each", "lunch", "unit", "piece", "plate", "meal", "ऑर्डर"}
_WHAT_IF = re.compile(r"what if|what happens if|suppose|imagine|let's say|scenario|\bagar\b|maan lo|man lo|अगर|मान लो|मान लीजिए|सिनेरियो")
_FIRST_PLAN = re.compile(r"\b(?:real|saved|actual|accepted|baseline|original) (?:plan|numbers?|price|baseline)\b|असली प्लान")
_AGAIN = re.compile(r"\b(?:again|another|further|more on top|once more|phir se|aur)\b|फिर से|और बढ़")
_UP = re.compile(r"\b(?:increas\w*|goes up|go up|going up|went up|rises?|rising|rose|raise[sd]?|jumps?|hike[sd]?|climbs?|up by|badh\w*)\b|बढ़|महंग")
_DOWN = re.compile(r"\b(?:decreas\w*|reduc\w*|cuts?|drops?|dropped|falls?|fell|goes down|go down|went down|lowers?|down by|ghat\w*|kam)\b|घट|(?<!\S)कम(?!\S)|सस्त")
_CORRECTION = {"sorry", "actually", "rather", "correction", "oops", "wait", "nahi", "matlab", "नहीं", "सॉरी", "मतलब"}
_HINDI_SELL = re.compile(r"(?:में|mein|me|का|ka)(?!\S).*(?:बेच|bech)")
# Somebody else's prices
_NOT_OURS = re.compile(r"\b(?:they|their|them|competitors?|rivals?|others|canteens?|swiggy|zomato|blinkit|zepto|market|restaurants?|shops?)\b|कैंटीन|दुकान|बाजार")
_NO_OTHER = re.compile(r"\bno (?:other|more|extra) (?:variable |extra )?(?:costs?|expenses?)|\bnothing else\b|और कोई खर्चा? नहीं|बाकी कोई खर्चा? नहीं|(?:aur )?koi (?:aur )?kharcha nahi")


@dataclass
class Reading:
    """What the founder asks for. kind: none, edits, question or control."""

    kind: str = "none"
    edits: List[Edit] = field(default_factory=list)
    what_if: bool = False
    again: bool = False
    unsure: bool = False  # it has amounts that we could not place
    question: Optional[Dict[str, Any]] = None  # what to ask, with what we already understood
    action: str = ""  # undo, discard, accept, show, compare, report, verdict, offer_yes, offer_no, end
    target: str = ""
    ask: Optional[Deal] = None


def _mentions(words: List[str]) -> List[Tuple[str, int, int]]:
    """(field, first word, last word), in order, longest first when they overlap."""
    text = " ".join(words)
    starts, position = {}, 0
    for i, word in enumerate(words):
        starts[position] = i
        position += len(word) + 1
    found = []
    for name, pattern in _FIELD.items():
        for match in pattern.finditer(text):
            first = starts.get(match.start())
            if first is not None:
                found.append((name, first, first + match.group().count(" ")))
    found.sort(key=lambda m: (m[1], -m[2]))
    kept: List[Tuple[str, int, int]] = []
    for mention in found:
        if not kept or mention[1] > kept[-1][2]:
            kept.append(mention)
    return kept


def _after(words: List[str], position: int, sentence_ends: set, count: int = 4) -> List[str]:
    near = []
    for i in range(position + 1, min(len(words), position + 1 + count)):
        if i - 1 in sentence_ends:
            break
        near.append(words[i])
    return near


_SPLIT = re.compile(r"(?<=[^\d])[.?!;।]|[.?!;।](?=\s|$)")


def _sentences(text: str) -> List[List[str]]:
    return [s for s in (tokens(part) for part in _SPLIT.split(text)) if s]


def read(text: str, ledger: Dict[str, Any]) -> Reading:
    control = _control(text, ledger)
    if control:
        return control
    pending = ledger.get("pending")
    if pending:
        answer = _answer_pending(text, pending)
        if answer:
            return answer
    ask = _read_ask(text)
    if ask:
        return Reading("edits", ask=ask)
    return _read_edits(text, ledger)


def _read_ask(text: str) -> Optional[Deal]:
    """'20 lakh rupees for 10 percent'"""
    words = tokens(text)
    found = numbers(words)
    if len(found) != 2 or _mentions(words) or _WHAT_IF.search(" ".join(words)):
        return None
    amount, share = found if found[1].unit == "percent" else found[::-1]
    between = words[found[0].last + 1:found[1].first]
    if share.unit != "percent" or amount.unit not in ("", "rupees") or amount.value < 1000 or len(between) > 6:
        return None
    if not re.search(r"\b(?:for|at|equity|stake|against|ke liye|ke badle)\b|के लिए|के बदले|हिस्स", " ".join(words)):
        return None
    try:
        return Deal(amount_inr=amount.value, equity_percent=share.value)
    except ValueError:
        return None


def _question(kind: str, say: str, say_hi: str, **known: Any) -> Dict[str, Any]:
    return {"kind": kind, "say": say, "say_hi": say_hi, **known}


def _read_edits(text: str, ledger: Dict[str, Any]) -> Reading:
    """Sentence by sentence. A sentence that is not fully clear changes nothing."""
    joined = " ".join(tokens(text))
    result = Reading(what_if=bool(_WHAT_IF.search(joined)) and not _FIRST_PLAN.search(joined), again=bool(_AGAIN.search(joined)))
    edits: Dict[str, Edit] = {}
    twice = set()
    for words in _sentences(text):
        read_here = None if _NOT_OURS.search(" ".join(words)) and numbers(words) else _read_sentence(words, ledger, result.what_if)
        if read_here is None:
            result.unsure = True
        elif isinstance(read_here, dict):
            result.question = result.question or read_here
        else:
            for edit in read_here:
                if edit.field in edits:
                    twice.add(edit.field)
                edits[edit.field] = edit
    # Two amounts for one thing in different sentences: let the AI read it
    result.unsure = result.unsure or bool(twice)
    result.edits = [e for e in edits.values() if e.field not in twice]
    result.kind = "edits" if result.edits else "question" if result.question else "none"
    return result


def _read_sentence(words: List[str], ledger: Dict[str, Any], what_if: bool):
    """A list of edits, a question to ask, or None if we do not understand its amounts."""
    text = " ".join(words)
    found, mentions = numbers(words), _mentions(words)
    edits: List[Edit] = []
    if _NO_OTHER.search(text):
        edits.append(Edit(field="other", value=0))
        mentions = [m for m in mentions if m[0] != "other"]
    if not found:
        double = re.search(r"\b(doubles?|doubled|halves|halved?)\b|दोगुन|आधा", text)
        if double and len(mentions) == 1:
            up = double.group().startswith(("doubl", "दोगुन"))
            edits.append(Edit(field=mentions[0][0], op="change_percent", value=100 if up else -50))
        return edits
    if any(n.unit == "foreign" for n in found):
        if mentions:
            return _question("currency", "I work in rupees. How much is that in rupees?", "मैं रुपये में हिसाब रखती हूं। यह कितने रुपये हुए?")
        return None

    # "forty, sorry, twenty five" and "from 100 to 110": only the last one counts
    final: List[Number] = []
    for i, n in enumerate(found):
        following = found[i + 1] if i + 1 < len(found) else None
        if following:
            gap = words[n.last + 1:following.first]
            own = {m[0] for m in mentions if n.last < m[1] < following.first}
            before = {m[0] for m in mentions if m[2] < n.first}
            corrected = bool(set(gap) & _CORRECTION) or gap[:1] == ["no"] or "i mean" in " ".join(gap) or "make that" in " ".join(gap) or "now" in gap
            ranged = n.first > 0 and words[n.first - 1] == "from" and gap[-1:] == ["to"]
            if len(gap) <= 6 and (ranged or corrected) and (not own or own <= before):
                continue
        final.append(n)

    used = set()
    for position, n in enumerate(final):
        # The words that belong to this number: from the one before it, or else up to the next one
        start = final[position - 1].last + 1 if position else 0
        end = final[position + 1].first if position + 1 < len(final) else len(words)
        lead, tail = " ".join(words[start:n.first]), " ".join(words[n.last + 1:end])
        direction = lead if _UP.search(lead) or _DOWN.search(lead) else tail
        up, down = _UP.search(direction), _DOWN.search(direction)
        near = _after(words, n.last, set())
        before_word = words[n.first - 1] if n.first else ""
        monthly = bool(set(near[:4]) & _MONTH)
        other_period = bool(set(near[:4]) & _OTHER_PERIOD)
        preceding = [m for m in mentions if m[2] < n.first and m not in used
                     and not any(o is not n and m[2] < o.first < n.first for o in final)]
        mention = preceding[-1] if preceding and n.first - preceding[-1][2] <= 10 else None
        # Another field right after the number, before the next one: "raise by 10 rupees the price"
        following = [m for m in mentions if m[1] > n.last and m[1] - n.last <= 4 and m not in used]
        joined_near = " ".join(near)

        if n.unit == "percent":
            mention = mention or (following[0] if following else None)
            if not mention:
                return None
            if bool(up) == bool(down):
                return None
            used.add(mention)
            edits.append(Edit(field=mention[0], op="change_percent", value=n.value if up else -n.value))
            continue

        is_count = n.unit == "" and re.match(rf"{_ITEM}(?!\S)", joined_near)
        sells = before_word in {"sell", "sold", "deliver", "do", "get", "serve", "make", "about", "around", "expect", "orders", "volume", "to"}
        if is_count or (n.unit == "" and monthly and sells and (not mention or mention[0] == "price")):
            if other_period and not monthly:
                return _question("volume", "How many is that in one month?", "एक महीने में कितने ऑर्डर हुए?", field="volume")
            if not monthly and not re.search(r"\bmonth|महीन", text):
                if not re.search(r"\b(?:sell|sold|orders?|volume|deliver|serve)\b|ऑर्डर|बेच", text) or re.search(r"\b(?:paid|asked|spoke|surveyed|interviewed|people|students|last week)\b", text):
                    return None
                return _question("period", f"Is {plain(n.value)} the number for one month?", f"क्या {plain(n.value)} एक महीने की संख्या है?",
                                 field="volume", value=str(n.value), what_if=what_if)
            edits.append(Edit(field="volume", value=n.value))
            if mention and mention[0] == "price" and words[mention[2]] not in ("for", "at"):
                used.add(mention)
            continue

        if mention is None and len(final) == 1 and len(following) == 1 and n.unit == "rupees" and near[:1] and near[0] in ("for", "on", "in"):
            mention = following[0]
        if mention is None and n.unit == "rupees" and _HINDI_SELL.match(joined_near):
            mention = ("price", n.first, n.first)
        if mention is None:
            alone = len(found) == 1 and re.search(r"\b(?:make|change|set|put|keep|do) (?:it|this|that)\b|इसे|\bise\b", text)
            if alone:
                return _question("field", f"Which number should be {plain(n.value)}: price, ingredients, delivery or something else?",
                                 f"कौन सी संख्या {plain(n.value)} करूं: कीमत, सामग्री, डिलीवरी या कुछ और?", value=str(n.value), what_if=what_if)
            return None
        used.add(mention)
        name = mention[0]
        label = LABELS[name].lower()
        if name == "fixed":
            if other_period and not monthly:
                return _question("value", "How much is that for one month?", "एक महीने का कितना हुआ?", field="fixed", what_if=what_if)
            if set(near[:3]) & _PER_ORDER:
                return _question("value", "Fixed costs are paid once a month. How much is it for the whole month?",
                                 "फिक्स्ड खर्च महीने का होता है। पूरे महीने का कितना है?", field="fixed", what_if=what_if)
        elif monthly or other_period:
            return _question("value", f"I need that for one order. What is the {label} for a single order?",
                             f"मुझे एक ऑर्डर का हिसाब चाहिए। एक ऑर्डर पर {HINDI_LABELS[name]} कितना है?", field=name, what_if=what_if)
        if (up or down) and before_word not in ("to", "at", "is", "now") and not (up and down):
            edits.append(Edit(field=name, op="change_by", value=n.value if up else -n.value))
        else:
            doubt = _mishear(n, name, ledger)
            if doubt:
                return _question("value", f"Did you say {doubt[0]} or {doubt[1]} for {label}?",
                                 f"{HINDI_LABELS[name]} {doubt[0]} है या {doubt[1]}?", field=name, what_if=what_if)
            edits.append(Edit(field=name, value=n.value))
    return edits


def _mishear(n: Number, name: str, ledger: Dict[str, Any]) -> Optional[Tuple[int, int]]:
    """Fifteen and fifty sound alike. Ask only if the other one fits the plan much better."""
    if not n.small or name == "volume":
        return None
    heard = int(n.value)
    twin = heard % 10 * 10 if heard < 20 else heard // 10 + 10
    old = current(ledger)[name]
    if not old or twin == heard:
        return None
    far = lambda v: max(v * 100 / old, old / (v * 100))
    return tuple(sorted((heard, twin))) if far(heard) >= 2.5 and far(twin) <= 1.5 else None


_YES = re.compile(r"^(?:yes|yeah|yep|correct|right|haan|han|ji|हां|हाँ|जी)\b")


def _answer_pending(text: str, pending: Dict[str, Any]) -> Optional[Reading]:
    """The founder answers the question we just asked. Anything longer is read from the start."""
    words = tokens(text)
    if not words or len(words) > 10:
        return None
    found, mentions = numbers(words), _mentions(words)
    what_if = bool(pending.get("what_if"))
    if pending["kind"] == "field" and len({m[0] for m in mentions}) == 1 and not found:
        return Reading("edits", edits=[Edit(field=mentions[0][0], value=Decimal(pending["value"]))], what_if=what_if)
    if pending["kind"] == "period" and not found and (_YES.match(" ".join(words)) or set(words) & _MONTH):
        return Reading("edits", edits=[Edit(field="volume", value=Decimal(pending["value"]))], what_if=what_if)
    if pending["kind"] in ("value", "volume", "period") and len(found) == 1 and found[0].unit in ("", "rupees"):
        if {m[0] for m in mentions} <= {pending["field"]}:
            return Reading("edits", edits=[Edit(field=pending["field"], value=found[0].value)], what_if=what_if)
    return None


# -----------------------------------------------------------------------------
# Short commands that need no judgement
# -----------------------------------------------------------------------------
SCENARIO = r"(?:this |that |the |my )?(?:scenario|what if|whatif|preview|crisis|change|changes|idea)"
TARGETS = [
    ("Break-even", r"break ?even|ब्रेक ?ईवन"), ("Margin", r"margins?|मार्जिन"),
    ("Monthly", r"monthly (?:contribution|total)|total contribution|per month|महीने का"),
    ("Contribution", r"contribution|numbers|economics|calculator|profit|loss|हिसाब|नंबर|कमाई|नुकसान"),
    ("Ingredients", FIELD_WORDS["ingredients"]), ("Delivery", FIELD_WORDS["delivery"]), ("Fixed costs", FIELD_WORDS["fixed"]),
    ("Other costs", FIELD_WORDS["other"]), ("Offer", r"offer|deal"), ("Price", r"price|कीमत|दाम"), ("Orders", r"orders|volume|ऑर्डर"),
]
_POLITE = re.compile(r"^(?:(?:okay|ok|please|mira|hey|now|so|yes|can you|could you|let's|just|and|then) )+")


def _control(text: str, ledger: Dict[str, Any]) -> Optional[Reading]:
    words = tokens(text)
    if not words or len(words) > 12 or numbers(words):
        return None
    said = _POLITE.sub("", " ".join(words)) if len(words) > 1 else words[0]
    is_ = lambda pattern: re.search(pattern, said)

    open_offer = ledger["offers"] and ledger["offers"][-1]["status"] == "open"
    if open_offer:
        if is_(r"^(?:reject|decline|refuse|no deal|don't accept|not accept)|^i (?:reject|decline|refuse|don't accept|do not accept)|मंजूर नहीं"):
            return Reading("control", action="offer_no")
        if is_(r"^(?:i )?(?:accept|take)(?: the| your| that| this)? (?:offer|deal)|^(?:it's a )?deal$|^done deal|मंजूर है"):
            return Reading("control", action="offer_yes")
    if is_(rf"^(?:discard|drop|cancel|forget|close|remove|throw away|end) {SCENARIO}$|^(?:discard|cancel) (?:it|this|that)$|^discard$|^go back to my (?:saved |real |original |actual )?plan$|(?:सिनेरियो|प्रीव्यू|इसे) (?:हटाओ|हटा दो|रद्द करो|बंद करो)|scenario (?:hatao|hata do)"):
        return Reading("control", action="discard")
    if ledger["preview"] and is_(r"^(?:(?:leave|forget|close|drop|remove) (?:it|this|that)|never mind|rehne do|chhodo|रहने दो|छोड़ो)$"):
        return Reading("control", action="discard")
    if is_(rf"^undo(?: (?:that|this|it|the last change|last change|last one))?$|^go back(?: one step)?$|^take that back$|^reverse (?:that|it)$|^(?:wapas karo|अनडू|अंडू|वापस करो|पिछला बदलाव हटाओ)$"):
        return Reading("control", action="undo")
    if is_(rf"^(?:accept|keep|save|lock|use|go with|apply) {SCENARIO}(?: as my (?:new )?(?:plan|baseline))?$|^(?:accept|keep|save) (?:it|this|that)(?: as my (?:new )?(?:plan|baseline))?$|^(?:accept|save)$|(?:इसे|यह) (?:सेव करो|रख लो|मंजूर)|^(?:ise )?(?:save karo|rakh lo)$"):
        return Reading("control", action="accept")
    if is_(r"^(?:goodbye|bye|bye bye|end (?:the )?(?:call|session)|stop (?:the )?(?:call|session)|अलविदा|कॉल बंद करो)$"):
        return Reading("control", action="end")
    if is_(r"\bfinal (?:verdict|decision)$|^(?:give|get|show|i want)\b.*\b(?:verdict|decision)$|^(?:call for|take|start) (?:the )?(?:decisions?|votes?)$|फैसला"):
        return Reading("control", action="verdict")
    if is_(r"^(?:show|open|give|read|see|get|finish|end|what is|what's|i want|i'm|i am)\b.*\b(?:report|assessment|score|pitch|done)$|रिपोर्ट|\breport (?:dikhao|do)\b") and not is_(r"\bhow\b"):
        return Reading("control", action="report")
    if is_(r"^(?:compare|show)\b.*\b(?:before and after|compare|comparison|difference|with my plan)\b|^compare(?: them| it| both| the plans)?$|तुलना"):
        return Reading("control", action="compare")
    if is_(r"^(?:show|highlight|point to|bring up|open|where is|where's|what is|what's|what are|tell me|see)\b|दिखाओ|दिखाइए|कितना है|कितनी है|\bdikhao\b|\bkitna hai\b"):
        for name, pattern in TARGETS:
            if re.search(rf"(?<!\S)(?:{pattern})(?!\S)", said):
                return Reading("control", action="show", target=name)
    return None


# -----------------------------------------------------------------------------
# Checking what the AI proposes
# -----------------------------------------------------------------------------
def was_said(value: Decimal, text: str) -> bool:
    """True if the founder really said this amount, or amounts that add up to it."""
    heard = [n.value for n in numbers(tokens(text))]
    return abs(value) in heard or any(sum(c) == value for size in (2, 3, 4) for c in combinations(heard[:12], size))


def check_proposals(raw: Any, text: str) -> List[Edit]:
    """Keeps the AI's edits only if they have the right shape and the founder said every amount."""
    edits: Dict[str, Edit] = {}
    for item in raw if isinstance(raw, list) else []:
        try:
            edit = Edit.model_validate(item)
        except ValueError:
            return []
        if edit.field in edits or not (was_said(edit.value, text) or (edit.value == 0 and re.search(r"\b(?:no|free|nothing|zero|without)\b|नहीं|मुफ्त|शून्य", normalise(text)))):
            return []
        edits[edit.field] = edit
    return list(edits.values())


# -----------------------------------------------------------------------------
# Saying results
# -----------------------------------------------------------------------------
HINDI_LABELS = {
    "price": "कीमत", "ingredients": "सामग्री का खर्च", "delivery": "डिलीवरी का खर्च", "other": "बाकी खर्च",
    "volume": "महीने के ऑर्डर", "fixed": "महीने का फिक्स्ड खर्च",
}


def grouped(value: int) -> str:
    digits = str(value)
    head, tail = digits[:-3], digits[-3:]
    head = re.sub(r"(?<=\d)(?=(\d\d)+$)", ",", head)
    return f"{head},{tail}" if head else tail


def plain(value: Any) -> str:
    """12,50,000 as '12.5 lakh', 50000 as '50,000'."""
    value = Decimal(str(value))
    for size, name in ((10**7, "crore"), (10**5, "lakh")):
        share = (value / size).normalize()
        if value >= size and -share.as_tuple().exponent <= 2:
            return f"{share:f} {name}"
    whole = int(value)
    rest = f"{value - whole:.2f}"[1:].rstrip("0").rstrip(".") if value != whole else ""
    return grouped(whole) + rest


def money(paise: int, hindi: bool = False) -> str:
    amount = plain(Decimal(abs(paise)) / 100)
    if hindi:
        amount = amount.replace("lakh", "लाख").replace("crore", "करोड़")
        return f"{'माइनस ' if paise < 0 else ''}{amount} रुपये"
    return f"{'minus ' if paise < 0 else ''}{amount} rupee{'' if abs(paise) == 100 else 's'}"


def percent(text: str, hindi: bool = False) -> str:
    sign, number = text.startswith("-"), text.lstrip("-")
    return f"{('माइनस ' if hindi else 'minus ') if sign else ''}{number} {'प्रतिशत' if hindi else 'percent'}"


def _amount(name: str, value: Optional[int], hindi: bool) -> str:
    if value is None:
        return "पता नहीं" if hindi else "unknown"
    return plain(value).replace("lakh", "लाख" if hindi else "lakh") if name == "volume" else money(value, hindi)


def say_changes(changes: List[Dict[str, Any]], hindi: bool = False) -> str:
    """'Delivery is now 25 rupees.'"""
    if hindi:
        parts = [f"{HINDI_LABELS[c['field']]} {_amount(c['field'], c['to'], True)}" for c in changes]
        return f"अब {', '.join(parts)} है।"
    parts = []
    for c in changes:
        name = {"volume": "orders a month", "fixed": "fixed costs a month", "other": "other costs"}.get(c["field"], c["field"])
        parts.append(f"{name} {'are' if c['field'] in ('ingredients', 'other', 'volume', 'fixed') else 'is'} "
                     f"{'now ' if c['from'] is not None else ''}{_amount(c['field'], c['to'], False)}")
    text = parts[0] if len(parts) == 1 else f"{', '.join(parts[:-1])} and {parts[-1]}"
    return f"{text[0].upper()}{text[1:]}."


def say_result(values: Dict[str, Any], hindi: bool = False, monthly: bool = True) -> str:
    """What one order leaves, never called profit: fixed costs still have to be paid from it."""
    result = calculate(values)
    kept = result["contribution"]
    if kept is None:
        return ""
    margin = result["margin"]
    if hindi:
        if kept < 0:
            text = f"हर ऑर्डर पर आपको {money(-kept, True)} का नुकसान है"
        elif kept == 0:
            text = "हर ऑर्डर पर आपके पास कुछ नहीं बचता"
        else:
            text = f"फिक्स्ड खर्च से पहले हर ऑर्डर पर {money(kept, True)} बचते हैं"
        text += f", यानी मार्जिन {percent(margin, True)} है।" if margin is not None else "। कीमत शून्य है, इसलिए मार्जिन नहीं निकलता।"
        if monthly and result["monthly"] is not None and kept:
            text += f" महीने में यह {money(result['monthly'], True)} है।"
        return text
    if kept < 0:
        text = f"You lose {money(-kept)} on every order"
    elif kept == 0:
        text = "Nothing is left from an order"
    else:
        text = f"Each order leaves {money(kept)} before fixed costs"
    text += f", a contribution margin of {percent(margin)}." if margin is not None else ". The price is zero, so there is no margin to calculate."
    if monthly and result["monthly"] is not None and kept:
        text += f" That is {money(result['monthly'])} a month."
    return text


def say_break_even(values: Dict[str, Any], hindi: bool = False) -> str:
    result = calculate(values)
    note = result["break_even_note"]
    if note == "never":
        return ("हर ऑर्डर पर कुछ नहीं बचता, इसलिए कोई भी संख्या में ऑर्डर फिक्स्ड खर्च नहीं निकाल सकते।" if hindi
                else "There is no break-even. An order leaves nothing, so no number of orders can pay your fixed costs.")
    if note == "no_fixed":
        return ("महीने का फिक्स्ड खर्च बताइए, तब मैं ब्रेक ईवन निकालूंगी।" if hindi
                else "I need your fixed costs for a month before I can work out break-even.")
    if note == "unknown":
        return say_missing(result["missing"], hindi)
    if hindi:
        return f"फिक्स्ड खर्च निकालने के लिए महीने में {plain(result['break_even'])} ऑर्डर चाहिए।"
    return f"You need {plain(result['break_even'])} orders a month to pay your fixed costs."


def say_missing(missing: List[str], hindi: bool = False) -> str:
    if hindi:
        return f"मुझे एक ऑर्डर के लिए यह भी चाहिए: {', '.join(HINDI_LABELS[m] for m in missing)}।"
    names = {"price": "your price", "ingredients": "what the ingredients or making cost", "delivery": "what delivery costs", "other": "any other costs"}
    parts = [names[m] for m in missing]
    text = parts[0] if len(parts) == 1 else f"{', '.join(parts[:-1])} and {parts[-1]}"
    return f"For one order I still need {text}."


def say_deal(deal: Dict[str, Any], hindi: bool = False) -> str:
    if hindi:
        return (f"{money(deal['amount'], True)} के बदले {percent(deal['equity'], True)} का मतलब है कि पैसा आने के बाद कंपनी की कीमत "
                f"{money(deal['post'], True)} और पहले {money(deal['pre'], True)} है।")
    return (f"{money(deal['amount'])[0].upper()}{money(deal['amount'])[1:]} for {percent(deal['equity'])} values your company at "
            f"{money(deal['post'])} after the money comes in, and {money(deal['pre'])} before it.")


assert set(HINDI_LABELS) == set(FIELDS) and set(COSTS) < set(FIELDS)
