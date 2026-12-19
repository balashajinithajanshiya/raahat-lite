from text_parser import parse_report
from duplicate_checker import find_duplicates
from weather_helper import get_cold_severity

# 1. Parser test
p = parse_report("4 people outside North Sector Bus Stand Gate 3, two small children, no blankets")
assert p["peopleCount"] == 4 and p["hasVulnerable"] is True and p["needsBlankets"] is True
print("Parser OK:", p)

# 2. Duplicate test
open_list = [
    {"reportId": "rpt_12", "location": "North Sector Bus Stand Gate 3", "status": "OPEN", "createdAt": 1766140000000}
]
dup = find_duplicates(
    {"reportId": "rpt_99", "location": "North Sector Bus Stand Gate 1", "createdAt": 1766140300000},
    open_list,
)
assert dup["isDuplicate"] is True and dup["possibleDuplicateOf"] == "rpt_12"
print("Duplicate OK:", dup)

# 3. Weather test (works online or offline)
w = get_cold_severity()
assert "tempC" in w and "coldBonus" in w
print("Weather OK:", w)