import json
import os
import re
import uuid
from datetime import datetime, timezone, timedelta
from decimal import Decimal

import boto3
from botocore.config import Config
from botocore.exceptions import ClientError

TABLE_NAME = os.environ.get("TABLE_NAME", "Incidents")
ENDPOINT = os.environ.get("DYNAMODB_ENDPOINT", "http://dynamodb-local:8000")
IST = timezone(timedelta(hours=5, minutes=30))

CORS_HEADERS = {
    "Content-Type": "application/json",
    "Access-Control-Allow-Origin": "*",
    "Access-Control-Allow-Headers": "Content-Type,Authorization",
    "Access-Control-Allow-Methods": "GET,POST,OPTIONS",
}


class DecimalEncoder(json.JSONEncoder):
    def default(self, obj):
        if isinstance(obj, Decimal):
            return int(obj) if obj % 1 == 0 else float(obj)
        return super().default(obj)


def response(status_code, body):
    return {
        "statusCode": status_code,
        "headers": CORS_HEADERS,
        "body": json.dumps(body, cls=DecimalEncoder),
    }


def get_table():
    kwargs = {
        "region_name": os.environ.get("AWS_REGION", "us-east-1"),
        "config": Config(connect_timeout=5, read_timeout=5, retries={"max_attempts": 1}),
    }
    if ENDPOINT:
        kwargs.update(
            endpoint_url=ENDPOINT,
            aws_access_key_id="dummy",
            aws_secret_access_key="dummy",
        )
    print(f"DEBUG ENDPOINT={ENDPOINT!r} TABLE={TABLE_NAME!r}", flush=True)
    return boto3.resource("dynamodb", **kwargs).Table(TABLE_NAME)


def score_report(text, people_count=None, has_vulnerable=None):
    lower = (text or "").lower()
    reasons = []

    # People count
    if people_count is None:
        m = re.search(r"\b(\d+)\s*(?:people|person|persons|adults|kids|children|members|family|families|elderly)?\b", lower)
        people_count = int(m.group(1)) if m else 1
    people_count = max(1, int(people_count))

    score = 20
    people_bonus = min(25, people_count * 6)
    score += people_bonus
    reasons.append(f"{people_count} {'person' if people_count == 1 else 'people'} affected (+{people_bonus})")

    # Vulnerability check
    vuln_hit = bool(has_vulnerable) or bool(
        re.search(r"\b(child|children|kid|kids|baby|infant|toddler|elderly|old|senior|grandmother|grandfather|sick|ill|injured|pregnant)\b", lower)
    )
    if vuln_hit:
        score += 35
        reasons.append("vulnerable person present (+35)")

    # Shelter / blankets check
    if re.search(r"\b(no blanket|no blankets|without blanket|no shelter|open sky|exposed|no warm|no clothes|no sweater)\b", lower):
        score += 20
        reasons.append("no blankets/shelter (+20)")

    # Severe cold exposure
    if re.search(r"\b(shivering|freezing|wet|hypothermia|frost|numb|cold wind)\b", lower):
        score += 10
        reasons.append("severe cold exposure (+10)")

    score = min(100, score)
    if score >= 80:
        urgency = "CRITICAL"
    elif score >= 55:
        urgency = "HIGH"
    elif score >= 35:
        urgency = "MEDIUM"
    else:
        urgency = "LOW"

    return urgency, score, vuln_hit, people_count, "; ".join(reasons) + "."


def parse_body(event):
    raw = event.get("body") or "{}"
    if isinstance(raw, dict):
        return raw
    try:
        return json.loads(raw)
    except json.JSONDecodeError:
        return {}


def lambda_handler(event, context):
    method = (
        event.get("httpMethod")
        or event.get("requestContext", {}).get("http", {}).get("method", "")
    ).upper()
    path = (event.get("path") or event.get("rawPath") or "").rstrip("/")

    if method == "OPTIONS":
        return response(200, {"ok": True})

    try:
        table = get_table()

        # GET /incidents
        if method == "GET" and path == "/incidents":
            items = table.scan().get("Items", [])
            items.sort(key=lambda x: int(x.get("urgencyScore", 0)), reverse=True)
            return response(200, items)

        # POST /reports
        if method == "POST" and path == "/reports":
            body = parse_body(event)
            text = body.get("text") or body.get("description") or ""
            location = (body.get("location") or "").strip()
            if not location:
                return response(400, {"error": "location is required"})

            urgency, score, has_vulnerable, people_count, reason = score_report(
                text,
                people_count=body.get("peopleCount"),
                has_vulnerable=body.get("hasVulnerable"),
            )

            report_id = f"rpt_{uuid.uuid4().hex[:8]}"
            item = {
                "reportId": report_id,
                "location": location,
                "peopleCount": people_count,
                "hasVulnerable": has_vulnerable,
                "urgency": urgency,
                "urgencyScore": score,
                "reason": reason,
                "status": "OPEN",
                "volunteerId": "",
                "createdAt": datetime.now(IST).isoformat(timespec="seconds"),
            }
            table.put_item(Item=item)
            return response(201, item)

        # POST /incidents/{reportId}/{action}
        m = re.match(r"^/incidents/([^/]+)/(accept|decline|reassign|deliver)$", path)
        if method == "POST" and m:
            report_id, action = m.group(1), m.group(2)
            body = parse_body(event)

            if action == "accept":
                volunteer_id = (body.get("volunteerId") or "V-101").strip()
                res = table.update_item(
                    Key={"reportId": report_id},
                    UpdateExpression="SET #s = :assigned, volunteerId = :vid",
                    ConditionExpression="attribute_exists(reportId) AND (#s = :open OR #s = :reassigned)",
                    ExpressionAttributeNames={"#s": "status"},
                    ExpressionAttributeValues={
                        ":assigned": "ASSIGNED",
                        ":open": "OPEN",
                        ":reassigned": "REASSIGNED",
                        ":vid": volunteer_id,
                    },
                    ReturnValues="ALL_NEW",
                )
                return response(200, res["Attributes"])

            if action == "decline":
                res = table.update_item(
                    Key={"reportId": report_id},
                    UpdateExpression="SET #s = :open, volunteerId = :empty",
                    ConditionExpression="attribute_exists(reportId) AND #s = :assigned",
                    ExpressionAttributeNames={"#s": "status"},
                    ExpressionAttributeValues={
                        ":open": "OPEN",
                        ":assigned": "ASSIGNED",
                        ":empty": "",
                    },
                    ReturnValues="ALL_NEW",
                )
                return response(200, res["Attributes"])

            if action == "reassign":
                res = table.update_item(
                    Key={"reportId": report_id},
                    UpdateExpression="SET #s = :reassigned, volunteerId = :empty",
                    ConditionExpression="attribute_exists(reportId) AND (#s = :open OR #s = :assigned)",
                    ExpressionAttributeNames={"#s": "status"},
                    ExpressionAttributeValues={
                        ":reassigned": "REASSIGNED",
                        ":open": "OPEN",
                        ":assigned": "ASSIGNED",
                        ":empty": "",
                    },
                    ReturnValues="ALL_NEW",
                )
                return response(200, res["Attributes"])

            if action == "deliver":
                res = table.update_item(
                    Key={"reportId": report_id},
                    UpdateExpression="SET #s = :resolved",
                    ConditionExpression="attribute_exists(reportId) AND #s = :assigned",
                    ExpressionAttributeNames={"#s": "status"},
                    ExpressionAttributeValues={
                        ":resolved": "RESOLVED",
                        ":assigned": "ASSIGNED",
                    },
                    ReturnValues="ALL_NEW",
                )
                return response(200, res["Attributes"])

        return response(404, {"error": f"Route not found: {method} {path}"})

    except ClientError as e:
        code = e.response.get("Error", {}).get("Code", "")
        if code == "ConditionalCheckFailedException":
            return response(409, {"error": "Conflict: incident state does not allow this action or it is already claimed."})
        print(f"CLIENT ERROR: {e}", flush=True)
        return response(500, {"error": str(e)})
    except Exception as e:
        print(f"UNHANDLED ERROR: {e}", flush=True)
        return response(500, {"error": str(e)})