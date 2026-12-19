import re

NUMBER_WORDS = {
    "one": 1, "two": 2, "three": 3, "four": 4, "five": 5,
    "six": 6, "seven": 7, "eight": 8, "nine": 9, "ten": 10,
}

VULNERABLE_KEYWORDS = [
    "child", "children", "kid", "infant", "baby", "toddler",
    "elderly", "old man", "old woman", "senior", "grandma", "grandpa",
    "pregnant", "sick", "shivering", "coughing", "disabled",
]

NO_BLANKET_KEYWORDS = ["no blanket", "zero blanket", "without blanket", "need blanket", "no warm clothes"]


def parse_report(text: str) -> dict:
    raw = (text or "").strip()
    lower = raw.lower()

    # Extract people count
    people_count = 1
    digit_match = re.search(r"\b(\d+)\s*(people|person|men|women|workers|travelers|travellers)?\b", lower)
    if digit_match:
        people_count = max(1, int(digit_match.group(1)))
    else:
        for word, val in NUMBER_WORDS.items():
            if re.search(rf"\b{word}\s+(people|person|child|children|elderly|man|woman|workers)\b", lower):
                people_count = val
                break

    # Detect vulnerable flag
    has_vulnerable = any(k in lower for k in VULNERABLE_KEYWORDS)

    # Detect blanket need
    needs_blankets = any(k in lower for k in NO_BLANKET_KEYWORDS)

    # Best-effort location extraction (after "near", "at", "outside", "under", "behind")
    loc_match = re.search(r"\b(?:near|at|outside|under|behind)\s+([^,.;]+)", raw, flags=re.IGNORECASE)
    location = loc_match.group(1).strip() if loc_match else "Unspecified location"

    return {
        "location": location,
        "peopleCount": people_count,
        "hasVulnerable": has_vulnerable,
        "needsBlankets": needs_blankets,
    }