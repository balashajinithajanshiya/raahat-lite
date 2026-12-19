import json
import os
import re
import uuid
from datetime import datetime, timedelta, timezone
from decimal import Decimal

import boto3
from botocore.exceptions import ClientError
from aws_lambda_powertools import Logger
from aws_lambda_powertools.event_handler import APIGatewayRestResolver, CORSConfig, Response
from aws_lambda_powertools.utilities.typing import LambdaContext

logger = Logger()
app = APIGatewayRestResolver(cors=CORSConfig(allow_origin="*", allow_headers=["Content-Type"]))

IST = timezone(timedelta(hours=5, minutes=30))
TABLE_NAME = os.environ.get("TABLE_NAME", "Incidents")
ENDPOINT = os.environ.get("DYNAMODB_ENDPOINT", "http://host.docker.internal:8000")

# ---- Scoring rules (match README) ----
BASE = 20
PER_PERSON = 6
PEOPLE_CAP = 25
VULNERABLE = 35   # child, elderly or ill
NO_BLANKETS = 20
SEVERE_COLD = 10  # wet, shivering, freezing
MAX_SCORE = 100

VULNERABLE_RE = re.compile(
    r"\b(child|children|kid|kids|baby|babies|infant|elderly|old man|old woman|senior|"
    r"grandmother|grandfather|grandma|grandpa|ill|sick)\b", re.I)
NO_BLANKETS_RE = re.compile(r"\b(no|zero|without|lack of)\s+(any\s+)?(blankets?|shelter|warm clothes)\b", re.I)
SEVERE_COLD_RE = re.compile(r"\b(wet|soaked|shivering|freezing|hypothermi\w*)\b", re.I)


def get_table():
    # Same region and dummy credentials as seed_db.py, so both see the same local data
    kwargs = {"region_name": "ap-south-1"}
    if ENDPOINT:
        kwargs.update(endpoint_url=ENDPOINT,
                      aws_access_key_id="dummy", aws_secret_access_key="dummy")  # dummy values, local only
    return boto3.resource("dynamodb", **kwargs).Table(TABLE_NAME)


def now_ist():
    return datetime.now(IST).isoformat(timespec="seconds")


def parse_report(text):
    m = re.search(r"(\d+)\s*(?:people|persons|members|pax|of us)", text, re.I) or re.search(r"(\d+)", text)
    loc = re.search(r"(?:at|in|near)\s+([A-Za-z][A-Za-z ]*?)(?:[,.]|\s+(?:with|there|and|we|no)\b|$)", text, re.I)
    return {
        "location": loc.group(1).strip() if loc else "",
        "peopleCount": int(m.group(1)) if m else 0,
        "hasVulnerable": bool(VULNERABLE_RE.search(text)),
        "noBlankets": bool(NO_BLANKETS_RE.search(text)),
        "severeCold": bool(SEVERE_COLD_RE.search(text)),
    }


def level(score):
    if score >= 80:
        return "CRITICAL"
    if score >= 55:
        return "HIGH"
    if score >= 35:
        return "MEDIUM"
    return "LOW"


def score_report(people, vulnerable, no_blankets, severe_cold):
    score = BASE + min(people * PER_PERSON, PEOPLE_CAP)
    parts = [f"{people} people"]
    if vulnerable:
        score += VULNERABLE
        parts.append("child, elderly or ill person present")
    if no_blankets:
        score += NO_BLANKETS
        parts.append("no blankets")
    if severe_cold:
        score += SEVERE_COLD
        parts.append("severe cold exposure")
    score = min(score, MAX_SCORE)
    return score, level(score), ", ".join(parts)


def plain(obj):
    """Convert DynamoDB Decimals so json can handle them."""
    if isinstance(obj, Decimal):
        return int(obj) if obj == obj.to_integral_value() else float(obj)
    if isinstance(obj, dict):
        return {k: plain(v) for k, v in obj.items()}
    if isinstance(obj, list):
        return [plain(v) for v in obj]
    return obj


def error(status, message):
    return Response(status_code=status, content_type="application/json",
                    body=json.dumps({"error": message}))


def ok(status, data):
    return Response(status_code=status, content_type="application/json", body=json.dumps(data))


@app.post("/reports")
def post_report():
    body = app.current_event.json_body or {}
    text = " ".join(str(body.get(k) or "") for k in ("text", "report", "notes")).strip()
    parsed = parse_report(text) if text else {}

    location = body.get("location") or parsed.get("location") or ""
    if not location and not text:
        return error(400, "Please enter a location or report text")
    location = location or "Unknown"

    try:
        people = int(body.get("peopleCount") or parsed.get("peopleCount") or 1)
    except (TypeError, ValueError):
        return error(400, "peopleCount must be a number")
    people = max(people, 1)

    vulnerable = bool(body.get("hasVulnerable")) or parsed.get("hasVulnerable", False)
    no_blankets = bool(body.get("noBlankets")) or parsed.get("noBlankets", False)
    severe_cold = bool(body.get("severeCold")) or parsed.get("severeCold", False)

    score, urgency, reason = score_report(people, vulnerable, no_blankets, severe_cold)
    item = {
        "reportId": str(uuid.uuid4()),
        "location": location,
        "peopleCount": people,
        "hasVulnerable": vulnerable,
        "urgency": urgency,
        "urgencyScore": score,
        "reason": reason,
        "status": "OPEN",
        "volunteerId": "",
        "createdAt": now_ist(),
    }
    get_table().put_item(Item=item)
    logger.info("Saved report", reportId=item["reportId"])
    return ok(201, item)


@app.get("/incidents")
def get_incidents():
    items = plain(get_table().scan().get("Items", []))
    items.sort(key=lambda i: i.get("urgencyScore", 0), reverse=True)
    return ok(200, items)


# ---- Sunday: accept, decline, reassign, deliver ----

def change_status(report_id, allowed, new_status, volunteer_id, action):
    """Move a report to new_status only if its current status is in `allowed`.
    The condition is checked inside DynamoDB, so two people cannot both succeed."""
    table = get_table()
    names = {"#s": "status"}
    values = {":new": new_status, ":vol": volunteer_id}
    placeholders = []
    for i, st in enumerate(allowed):
        values[f":a{i}"] = st
        placeholders.append(f":a{i}")
    try:
        res = table.update_item(
            Key={"reportId": report_id},
            UpdateExpression="SET #s = :new, volunteerId = :vol",
            ConditionExpression="attribute_exists(reportId) AND #s IN (" + ", ".join(placeholders) + ")",
            ExpressionAttributeNames=names,
            ExpressionAttributeValues=values,
            ReturnValues="ALL_NEW",
        )
    except ClientError as e:
        if e.response["Error"]["Code"] != "ConditionalCheckFailedException":
            raise
        current = table.get_item(Key={"reportId": report_id}).get("Item")
        if not current:
            return error(404, "Report not found")
        return error(409, f"Cannot {action}: request is already {current.get('status')}")
    logger.info("Status changed", reportId=report_id, status=new_status)
    return ok(200, plain(res["Attributes"]))


def read_body():
    try:
        return app.current_event.json_body or {}
    except Exception:
        return {}


@app.post("/incidents/<report_id>/accept")
def accept(report_id: str):
    volunteer = str(read_body().get("volunteerId") or "volunteer-1")
    return change_status(report_id, ["OPEN", "REASSIGNED"], "ASSIGNED", volunteer, "accept")


@app.post("/incidents/<report_id>/decline")
def decline(report_id: str):
    return change_status(report_id, ["ASSIGNED"], "OPEN", "", "decline")


@app.post("/incidents/<report_id>/reassign")
def reassign(report_id: str):
    return change_status(report_id, ["OPEN", "ASSIGNED"], "REASSIGNED", "", "reassign")


@app.post("/incidents/<report_id>/deliver")
def deliver(report_id: str):
    return change_status(report_id, ["ASSIGNED"], "RESOLVED", "", "mark delivered")


@logger.inject_lambda_context
def lambda_handler(event: dict, context: LambdaContext) -> dict:
    return app.resolve(event, context)