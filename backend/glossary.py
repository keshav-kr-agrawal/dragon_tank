"""Plain-language glossary used when the AI is unavailable, and to underline hard words in replies.

Every entry: aliases, meaning, formula (or None), worked example, common mistake.
"""
import re
from typing import Any, Dict, List, Optional

GLOSSARY: Dict[str, Dict[str, Any]] = {
    "CAC": {
        "aliases": ["cac", "customer acquisition cost", "acquisition cost"],
        "meaning": "Customer Acquisition Cost: how much you spend, on average, to get one new paying customer.",
        "formula": "CAC = Sales and marketing spend ÷ New paying customers",
        "example": "You spend ₹5,000 on posters and Instagram ads and 50 people buy. CAC = 5,000 ÷ 50 = ₹100.",
        "watch_out": "Count your own time and free samples too. Free sign-ups are not customers.",
    },
    "LTV": {
        "aliases": ["ltv", "clv", "lifetime value", "customer lifetime value"],
        "meaning": "Lifetime Value: the total profit one customer brings you before they stop buying.",
        "formula": "LTV = Profit per order × Orders per month × Months they stay",
        "example": "₹40 profit per order, 2 orders a month, stays 6 months. LTV = 40 × 2 × 6 = ₹480.",
        "watch_out": "Use profit, not revenue. A common rule of thumb is that LTV should be at least 3 times CAC.",
    },
    "Gross margin": {
        "aliases": ["gross margin", "gross margins", "margin", "margins", "gross profit"],
        "meaning": "The share of the selling price left after paying the direct cost of making or delivering the product.",
        "formula": "Gross margin % = (Price − Direct cost) ÷ Price × 100",
        "example": "Price ₹200, direct cost ₹120. (200 − 120) ÷ 200 × 100 = 40%.",
        "watch_out": "Divide by price, not by cost. Include packaging, delivery, payment fees and server cost.",
    },
    "Contribution margin": {
        "aliases": ["contribution margin", "contribution", "unit contribution"],
        "meaning": "What each sale leaves behind to pay your fixed costs, after every cost that rises with each sale.",
        "formula": "Contribution per unit = Price − All variable costs per unit",
        "example": "Price ₹200, making it ₹100, delivery ₹30, ad cost ₹20. Contribution = ₹50.",
        "watch_out": "If this is negative, selling more makes you lose money faster.",
    },
    "Unit economics": {
        "aliases": ["unit economics"],
        "meaning": "The profit or loss on one single unit: one order, one user or one device.",
        "formula": "Unit profit = Price per unit − Cost per unit",
        "example": "You sell a notebook for ₹80 that costs ₹55 to make and deliver. Unit profit = ₹25.",
        "watch_out": "Fix this before you grow. Volume does not repair a loss on each unit.",
    },
    "Break-even": {
        "aliases": ["break-even", "break even", "breakeven", "break-even point"],
        "meaning": "The number of sales at which you stop losing money: income equals all costs.",
        "formula": "Break-even units = Fixed costs ÷ (Price − Cost per unit)",
        "example": "Fixed costs ₹15,000 a month, ₹60 profit per unit. 15,000 ÷ 60 = 250 units a month.",
        "watch_out": "Compare it with how many you actually sell today, not with how many people could buy.",
    },
    "Burn rate": {
        "aliases": ["burn rate", "burn", "monthly burn"],
        "meaning": "How much money the business loses each month.",
        "formula": "Net burn = Money going out per month − Money coming in per month",
        "example": "You spend ₹30,000 and earn ₹12,000 a month. Burn = ₹18,000 a month.",
        "watch_out": "Unpaid team time hides the true burn. Ask what happens when you must pay people.",
    },
    "Runway": {
        "aliases": ["runway", "cash runway"],
        "meaning": "How many months you can survive before the money runs out.",
        "formula": "Runway (months) = Cash in bank ÷ Net monthly burn",
        "example": "₹90,000 in the bank, burning ₹18,000 a month. Runway = 5 months.",
        "watch_out": "Start fixing the problem with 6 months left, not with 1.",
    },
    "TAM": {
        "aliases": ["tam", "total addressable market", "market size", "market sizing"],
        "meaning": "Total Addressable Market: the money you would earn in a year if every possible customer bought from you.",
        "formula": "TAM = Number of possible customers × What each pays per year",
        "example": "4,000 hostel students × ₹600 a year = ₹24 lakh a year for one campus.",
        "watch_out": "Count people who have the problem and can pay, not the whole population of India.",
    },
    "SAM and SOM": {
        "aliases": ["sam", "som", "serviceable market", "obtainable market"],
        "meaning": "SAM is the part of the market you can serve today. SOM is the part you can realistically win in the next year or two.",
        "formula": "SOM = SAM × Realistic share you can win",
        "example": "SAM of 4,000 students × 5% share = 200 customers.",
        "watch_out": "Justify the share from real sales, not by saying 'just 1% of the market'.",
    },
    "Retention": {
        "aliases": ["retention", "retention rate", "repeat rate", "repeat customers"],
        "meaning": "How many customers come back and keep using or buying.",
        "formula": "Retention % = Customers still active ÷ Customers you started with × 100",
        "example": "100 people used it in January, 25 of them used it in February. Retention = 25%.",
        "watch_out": "Downloads and sign-ups say nothing about retention.",
    },
    "Churn": {
        "aliases": ["churn", "churn rate"],
        "meaning": "How many customers leave in a period. It is the opposite of retention.",
        "formula": "Churn % = Customers lost ÷ Customers at the start × 100",
        "example": "You start with 80 and lose 20 in a month. Churn = 25% a month.",
        "watch_out": "Ask the people who left why they left. That is your best free research.",
    },
    "Cohort": {
        "aliases": ["cohort", "cohorts"],
        "meaning": "A group of customers who started in the same period, tracked together over time.",
        "formula": None,
        "example": "Everyone who joined in August is the August cohort. You check how many still use it in September and October.",
        "watch_out": "Mixing old and new users together can hide that people are leaving.",
    },
    "Moat": {
        "aliases": ["moat", "moats", "tech moat", "defensibility"],
        "meaning": "What stops a bigger company from copying you and taking your customers.",
        "formula": None,
        "example": "Private data nobody else has, exclusive contracts, a patent, or a habit customers will not break.",
        "watch_out": "'We are first' and 'we use AI' are not moats. Anyone can call the same AI service.",
    },
    "MVP": {
        "aliases": ["mvp", "minimum viable product"],
        "meaning": "Minimum Viable Product: the smallest version that lets you test whether people really want it.",
        "formula": None,
        "example": "Taking food orders on WhatsApp for a week before building an app.",
        "watch_out": "An MVP exists to learn something. Decide what result would make you stop.",
    },
    "Product-market fit": {
        "aliases": ["product-market fit", "product market fit", "pmf"],
        "meaning": "The point where people want the product so much that they return, pay and tell others without being pushed.",
        "formula": None,
        "example": "Orders keep coming in a week when you did no marketing at all.",
        "watch_out": "Friends being polite is not product-market fit.",
    },
    "Valuation": {
        "aliases": ["valuation", "pre-money", "post-money"],
        "meaning": "The price tag placed on the whole company when someone buys a part of it.",
        "formula": "Valuation = Money asked ÷ (Equity % ÷ 100)",
        "example": "₹10 lakh for 10% means 10 ÷ 0.10 = ₹1 crore for the whole company.",
        "watch_out": "This formula gives post-money value. Without revenue you will be asked to justify every rupee.",
    },
    "Equity": {
        "aliases": ["equity", "stake", "dilution"],
        "meaning": "Ownership in the company. Giving equity means giving away a permanent share of it.",
        "formula": "Equity % = Money invested ÷ Post-money valuation × 100",
        "example": "₹5 lakh into a company valued at ₹50 lakh buys 10%.",
        "watch_out": "Do not hand out large shares to friends before agreeing who does what, and for how long.",
    },
    "ARR and MRR": {
        "aliases": ["arr", "mrr", "recurring revenue", "annual recurring revenue", "monthly recurring revenue"],
        "meaning": "Money from subscriptions that repeats: MRR is per month, ARR is per year.",
        "formula": "MRR = Paying subscribers × Monthly price;  ARR = MRR × 12",
        "example": "60 subscribers × ₹99 = ₹5,940 MRR, which is ₹71,280 ARR.",
        "watch_out": "One-time sales are not recurring revenue.",
    },
    "Working capital": {
        "aliases": ["working capital", "working capital cycle", "cash cycle"],
        "meaning": "The money stuck in day-to-day running: stock you have bought and payments you are waiting for.",
        "formula": "Working capital = Current assets − Current liabilities",
        "example": "Stock ₹20,000 + customers owe you ₹10,000 − you owe suppliers ₹12,000 = ₹18,000 stuck.",
        "watch_out": "A business that is profitable on paper can still die waiting for payments.",
    },
    "RTO": {
        "aliases": ["rto", "return to origin"],
        "meaning": "Return To Origin: a parcel the customer never accepted, so the courier brings it back and you pay for the trip.",
        "formula": "RTO % = Orders returned undelivered ÷ Orders shipped × 100",
        "example": "20 out of 100 parcels come back. RTO = 20%.",
        "watch_out": "Cash-on-delivery orders usually return more often than prepaid ones.",
    },
    "Conversion rate": {
        "aliases": ["conversion rate", "conversion", "conversions"],
        "meaning": "The share of interested people who actually take the step you want, such as paying.",
        "formula": "Conversion % = People who paid ÷ People who saw or tried it × 100",
        "example": "400 sign-ups, 12 pay. Conversion = 3%.",
        "watch_out": "Test with real payment. 'I would pay' in a survey is not a conversion.",
    },
    "Willingness to pay": {
        "aliases": ["willingness to pay"],
        "meaning": "The highest price a customer would really hand over, proven by payment and not by opinion.",
        "formula": None,
        "example": "Ask 20 people for a ₹50 advance booking. If 6 pay, you have evidence.",
        "watch_out": "Asking 'would you pay for this?' gets polite answers. Ask for the money.",
    },
    "Go-to-market": {
        "aliases": ["go-to-market", "go to market", "gtm", "distribution channel"],
        "meaning": "Your exact plan for reaching the first customers: who, where, with what message and at what cost.",
        "formula": None,
        "example": "Stand outside two hostel messes at 8 pm for five days and sign up 30 students by UPI.",
        "watch_out": "'We will use social media' is not a plan. Name the place, the number and the cost.",
    },
    "Bootstrapped": {
        "aliases": ["bootstrapped", "bootstrap", "bootstrapping"],
        "meaning": "Building the business with your own money and customer payments, without investors.",
        "formula": None,
        "example": "Using the profit from your first 50 orders to buy stock for the next 100.",
        "watch_out": "It keeps you in control, but growth is limited by the profit you make.",
    },
}

_ALIASES = {alias: term for term, entry in GLOSSARY.items() for alias in entry["aliases"]}


def lookup(phrase: str) -> Optional[Dict[str, Any]]:
    """Find a glossary entry for a selected phrase, preferring the longest matching alias."""
    text = re.sub(r"\s+", " ", re.sub(r"[^\w\s-]", " ", phrase.lower())).strip()
    if not text:
        return None
    term = _ALIASES.get(text)
    # A whole selected sentence is not a request for one word inside it.
    if term is None and len(text.split()) <= 5:
        for alias in sorted(_ALIASES, key=len, reverse=True):
            if re.search(rf"(?<!\w){re.escape(alias)}(?!\w)", text):
                term = _ALIASES[alias]
                break
    return {"term": term, **GLOSSARY[term]} if term else None


def terms_in(text: str) -> List[str]:
    """Hard words that appear in a reply, exactly as written there. Longer phrases win."""
    found: List[str] = []
    taken: List[range] = []
    for alias in sorted(_ALIASES, key=len, reverse=True):
        # Two- and three-letter aliases such as SAM are also ordinary words, so they must be in capitals.
        pattern = alias.upper() if len(alias) <= 3 else alias
        match = re.search(rf"(?<!\w){re.escape(pattern)}(?!\w)", text, 0 if len(alias) <= 3 else re.I)
        if match and not any(match.start() in r or match.end() - 1 in r for r in taken):
            taken.append(range(*match.span()))
            found.append(match.group(0))
    return found
