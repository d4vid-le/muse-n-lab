#!/usr/bin/env python3
"""Generate the frozen Muse-N BFCL-lite tool-calling suite (120 items) + verifier.

Each item: 6-8 tool schemas (JSON), one user request with explicit argument values in varied
phrasings, one expected {"name","arguments"} call. Deterministic seed 20261226.
"""
import argparse
import json
import random
import re
from pathlib import Path

LAB = Path(__file__).resolve().parents[1]

TOOLS = {
    "get_weather": {
        "desc": "Get the current weather for a city.",
        "params": {"city": "string", "unit": "string (celsius or fahrenheit)"},
    },
    "send_email": {
        "desc": "Send an email.",
        "params": {"to": "string (email address)", "subject": "string"},
    },
    "create_calendar_event": {
        "desc": "Create a calendar event.",
        "params": {"title": "string", "date": "string YYYY-MM-DD", "time": "string HH:MM"},
    },
    "search_products": {
        "desc": "Search a product catalog.",
        "params": {"query": "string", "max_price": "number (USD)"},
    },
    "transfer_funds": {
        "desc": "Transfer money between two accounts.",
        "params": {"from_account": "string", "to_account": "string", "amount": "number (USD)"},
    },
    "book_meeting_room": {
        "desc": "Book a meeting room.",
        "params": {"room": "string", "date": "string YYYY-MM-DD", "start_time": "string HH:MM", "end_time": "string HH:MM"},
    },
    "convert_currency": {
        "desc": "Convert an amount between currencies.",
        "params": {"amount": "number", "from_currency": "string (ISO code)", "to_currency": "string (ISO code)"},
    },
    "lookup_order": {
        "desc": "Look up an order by ID.",
        "params": {"order_id": "string"},
    },
    "schedule_reminder": {
        "desc": "Schedule a reminder.",
        "params": {"text": "string", "datetime": "string YYYY-MM-DD HH:MM"},
    },
    "cancel_booking": {
        "desc": "Cancel an existing booking.",
        "params": {"booking_id": "string", "reason": "string"},
    },
}

CITIES = ["Paris", "Tokyo", "Lisbon", "Denver", "Nairobi", "Sydney", "Oslo", "Lima", "Seoul", "Cairo"]
NAMES = ["alice", "bob", "carol", "dave", "erin", "frank", "grace", "heidi"]
DOMAINS = ["example.com", "mail.test", "lab.org"]
ROOMS = ["Aurora", "Beacon", "Cedar", "Delta", "Ember", "Fjord"]
PRODUCTS = ["wireless mouse", "usb-c hub", "mechanical keyboard", "27 inch monitor", "noise cancelling headphones",
            "webcam", "laptop stand", "portable ssd", "hdmi cable", "desk lamp"]
CURRENCIES = ["USD", "EUR", "GBP", "JPY", "CAD", "CHF"]
REASONS = ["changed plans", "booked by mistake", "duplicate reservation", "weather warning"]


def rnd_date(rng):
    return f"2027-{rng.randint(1,12):02d}-{rng.randint(1,28):02d}"


def rnd_time(rng, start=8, end=18):
    return f"{rng.randint(start, end):02d}:{rng.choice(['00','15','30','45'])}"


def make_request(tool, rng):
    if tool == "get_weather":
        city = rng.choice(CITIES); unit = rng.choice(["celsius", "fahrenheit"])
        unit_phrase = "Celsius" if unit == "celsius" else "Fahrenheit"
        texts = [f"What's the weather in {city} right now? Give it in {unit_phrase}.",
                 f"Tell me the current weather for {city}, please use {unit_phrase}.",
                 f"Can you check the weather in {city}? I want the {unit_phrase} value."]
        return rng.choice(texts), {"city": city, "unit": unit}
    if tool == "send_email":
        to = f"{rng.choice(NAMES)}@{rng.choice(DOMAINS)}"
        subj = rng.choice(["Weekly sync notes", "Invoice #4831", "Project update", "Lunch on Friday", "Server alert follow-up"])
        texts = [f"Send an email to {to} with the subject \"{subj}\".",
                 f"Email {to} about this: subject line \"{subj}\".",
                 f"Please send a message to {to}; make the subject \"{subj}\"."]
        return rng.choice(texts), {"to": to, "subject": subj}
    if tool == "create_calendar_event":
        title = rng.choice(["Design review", "Dentist appointment", "Quarterly planning", "Team offsite", "1:1 with Sam", "Budget review"])
        date = rnd_date(rng); tm = rnd_time(rng)
        texts = [f"Create a calendar event titled \"{title}\" on {date} at {tm}.",
                 f"Put \"{title}\" on my calendar for {date} {tm}.",
                 f"Schedule an event called \"{title}\" for {date} at {tm}."]
        return rng.choice(texts), {"title": title, "date": date, "time": tm}
    if tool == "search_products":
        q = rng.choice(PRODUCTS); price = rng.choice([25, 40, 60, 90, 120, 180, 250])
        texts = [f"Search for \"{q}\" with a maximum price of ${price}.",
                 f"Find me a {q} under ${price}.",
                 f"Look up {q} in the catalog, max price {price} dollars."]
        return rng.choice(texts), {"query": q, "max_price": price}
    if tool == "transfer_funds":
        accs = [f"ACC-{1000+i}" for i in range(1, 9)] + ["checking-001", "savings-002", "broker-009"]
        a, b = rng.sample(accs, 2); amt = rng.choice([25, 50, 120, 300, 450, 1000, 2500])
        texts = [f"Transfer ${amt} from {a} to {b}.",
                 f"Move {amt} dollars out of {a} into {b}.",
                 f"Please send ${amt} from account {a} to account {b}."]
        return rng.choice(texts), {"from_account": a, "to_account": b, "amount": amt}
    if tool == "book_meeting_room":
        room = rng.choice(ROOMS); date = rnd_date(rng); s = rnd_time(rng, 8, 14); e_h = int(s[:2]) + rng.choice([1, 2]); e = f"{e_h:02d}:{s[3:]}"
        texts = [f"Book meeting room {room} on {date} from {s} to {e}.",
                 f"Reserve {room} for {date}, {s} until {e}.",
                 f"I need room {room} on {date} starting {s} ending {e}."]
        return rng.choice(texts), {"room": room, "date": date, "start_time": s, "end_time": e}
    if tool == "convert_currency":
        amt = rng.choice([10, 50, 100, 250, 500, 1200]); a, b = rng.sample(CURRENCIES, 2)
        texts = [f"Convert {amt} {a} to {b}.", f"How much is {amt} {a} in {b}?", f"Give me the {b} value of {amt} {a}."]
        return rng.choice(texts), {"amount": amt, "from_currency": a, "to_currency": b}
    if tool == "lookup_order":
        oid = f"ORD-{rng.randint(10000, 99999)}"
        texts = [f"Look up order {oid}.", f"What's the status of order {oid}?", f"Find order {oid} in the system."]
        return rng.choice(texts), {"order_id": oid}
    if tool == "schedule_reminder":
        txt = rng.choice(["call the dentist", "submit the expense report", "water the plants", "renew the domain", "buy groceries"])
        dt = f"{rnd_date(rng)} {rnd_time(rng, 7, 20)}"
        texts = [f"Remind me to {txt} at {dt}.", f"Set a reminder: \"{txt}\" on {dt}.", f"Schedule a reminder to {txt}, {dt}."]
        return rng.choice(texts), {"text": txt, "datetime": dt}
    if tool == "cancel_booking":
        bid = f"BK-{rng.randint(1000, 9999)}"; reason = rng.choice(REASONS)
        texts = [f"Cancel booking {bid}; the reason is {reason}.", f"Please cancel booking {bid} because of {reason}.", f"I need to cancel {bid} (reason: {reason})."]
        return rng.choice(texts), {"booking_id": bid, "reason": reason}
    raise ValueError(tool)


def tools_text(names):
    lines = []
    for n in names:
        t = TOOLS[n]
        params = ", ".join(f'"{k}": {v}' for k, v in t["params"].items())
        lines.append(f'- {n}: {t["desc"]} arguments {{{params}}}')
    return "\n".join(lines)


def prompt_for(item):
    return ("You are a tool-calling agent. Available tools:\n" + tools_text(item["tools"]) +
            f"\n\nUser request: {item['request']}\n\n"
            "Reply with ONLY one JSON object: {\"name\": \"<tool_name>\", \"arguments\": {...}} with the exact argument values. No prose.")


def make_item(i, rng):
    tool = rng.choice(list(TOOLS.keys()))
    req, args = make_request(tool, rng)
    others = [t for t in TOOLS if t != tool]
    names = [tool] + rng.sample(others, rng.randint(4, 6))
    rng.shuffle(names)
    return {"id": f"bfcl_{i:03d}", "tools": names, "request": req, "expected": {"name": tool, "arguments": args}, "prompt": None}


def norm(v):
    if isinstance(v, bool):
        return v
    if isinstance(v, (int, float)):
        return float(v)
    if isinstance(v, str):
        s = v.strip()
        return s.lower() if re.fullmatch(r"[A-Za-z0-9_\-\.@ ]+", s) else s
    return v


def verify(item, call):
    if not isinstance(call, dict):
        return False, "not object"
    name = call.get("name") or call.get("tool")
    args = call.get("arguments") or call.get("args") or call.get("parameters")
    if not isinstance(name, str) or not isinstance(args, dict):
        return False, "bad shape"
    exp = item["expected"]
    if name.strip() != exp["name"]:
        return False, f"wrong tool {name!r}"
    for k, v in exp["arguments"].items():
        if k not in args:
            return False, f"missing {k}"
        if norm(args[k]) != norm(v):
            return False, f"arg {k} mismatch"
    extra = set(args) - set(exp["arguments"])
    if extra:
        return False, f"extra args {sorted(extra)}"
    return True, "ok"


def main():
    ap = argparse.ArgumentParser()
    ap.add_argument("--n", type=int, default=120)
    ap.add_argument("--seed", type=int, default=20261226)
    ap.add_argument("--out", default=str(LAB / "data" / "bfcl_lite_120.jsonl"))
    args = ap.parse_args()
    rng = random.Random(args.seed)
    items = [make_item(i, rng) for i in range(args.n)]
    for it in items:
        it["prompt"] = prompt_for(it)
        ok, why = verify(it, it["expected"])
        assert ok, (it["id"], why)
    with open(args.out, "w") as f:
        for it in items:
            f.write(json.dumps(it, ensure_ascii=False) + "\n")
    from collections import Counter
    print(f"wrote {len(items)} items -> {args.out}")
    print("tool distribution:", Counter(it["expected"]["name"] for it in items))
    print("sample:", json.dumps({k: items[0][k] for k in ("id", "request", "expected")})[:400])


if __name__ == "__main__":
    main()
