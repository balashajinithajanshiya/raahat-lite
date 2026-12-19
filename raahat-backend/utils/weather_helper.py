import json
import urllib.request


def get_cold_severity(lat: float = 28.6139, lon: float = 77.2090, timeout: float = 2.5) -> dict:
    """Returns optional weather fields + coldBonus score (0-15) with safe offline fallback."""
    url = (
        f"https://api.open-meteo.com/v1/forecast"
        f"?latitude={lat}&longitude={lon}&current=temperature_2m,wind_speed_10m"
    )
    try:
        with urllib.request.urlopen(url, timeout=timeout) as resp:
            data = json.loads(resp.read().decode("utf-8"))
            cur = data.get("current", {})
            temp_c = float(cur.get("temperature_2m", 4.0))
            wind_kmh = float(cur.get("wind_speed_10m", 15.0))
            source = "live"
    except Exception:
        temp_c = 4.0
        wind_kmh = 18.0
        source = "fallback"

    bonus = 0
    if temp_c <= 2:
        bonus += 10
    elif temp_c <= 6:
        bonus += 6
    if wind_kmh >= 15:
        bonus += 5

    return {
        "tempC": round(temp_c, 1),
        "windKmh": round(wind_kmh, 1),
        "weatherLabel": f"{round(temp_c, 1)}°C, wind {round(wind_kmh, 1)} km/h ({source})",
        "coldBonus": bonus,
    }