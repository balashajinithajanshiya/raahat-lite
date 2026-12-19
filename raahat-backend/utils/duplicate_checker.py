from datetime import datetime, timezone


def _normalize(text: str) -> set:
    stop = {"near", "at", "the", "gate", "pillar", "outside", "under", "behind", "of", "in", "road"}
    words = [w.strip(".,;:").lower() for w in (text or "").split()]
    return {w for w in words if len(w) > 2 and w not in stop}


def _parse_ts(value) -> float:
    if isinstance(value, (int, float)):
        return value / 1000.0 if value > 1e12 else float(value)
    if isinstance(value, str):
        try:
            dt = datetime.fromisoformat(value.replace("Z", "+00:00"))
            return dt.timestamp()
        except ValueError:
            pass
    return datetime.now(timezone.utc).timestamp()


def find_duplicates(report: dict, open_reports: list, window_minutes: int = 45) -> dict:
    target_tokens = _normalize(report.get("location", ""))
    target_ts = _parse_ts(report.get("createdAt"))

    for existing in open_reports:
        if existing.get("status") == "RESOLVED":
            continue
        if existing.get("reportId") == report.get("reportId"):
            continue
        ex_ts = _parse_ts(existing.get("createdAt"))
        if abs(target_ts - ex_ts) > window_minutes * 60:
            continue

        ex_tokens = _normalize(existing.get("location", ""))
        if not target_tokens or not ex_tokens:
            continue

        overlap = len(target_tokens & ex_tokens) / max(len(target_tokens | ex_tokens), 1)
        if overlap >= 0.5:
            return {
                "isDuplicate": True,
                "possibleDuplicateOf": existing.get("reportId"),
                "matchReason": f"Similar location ('{existing.get('location')}') within {window_minutes} min",
            }

    return {"isDuplicate": False, "possibleDuplicateOf": None, "matchReason": ""}