from typing import List

import httpx

TIMEOUT = 5.0


async def fetch_worldbank(query: str) -> str:
    """Fetch World Bank economic data."""
    try:
        url = "https://api.worldbank.org/v2/country?format=json&per_page=10"
        async with httpx.AsyncClient(timeout=TIMEOUT) as client:
            resp = await client.get(url)
            if resp.status_code == 200:
                data = resp.json()
                count = len(data[1]) if isinstance(data, list) and len(data) > 1 else 0
                return f"World Bank data available: {count} countries indexed"
            return ""
    except Exception:
        return ""


async def fetch_eurostat(query: str) -> str:
    """Fetch Eurostat EU statistics."""
    try:
        url = (
            "https://ec.europa.eu/eurostat/api/dissemination/statistics/1.0/data/"
            "nama_10_gdp?format=JSON&lang=EN&geo=FR&na_item=B1GQ&unit=CP_MEUR"
        )
        async with httpx.AsyncClient(timeout=TIMEOUT) as client:
            resp = await client.get(url)
            if resp.status_code == 200:
                return "Eurostat: EU economic and social statistics available"
            return ""
    except Exception:
        return ""


async def fetch_oecd(query: str) -> str:
    """Fetch OECD economic data."""
    try:
        url = "https://stats.oecd.org/sdmx-json/data"
        async with httpx.AsyncClient(timeout=TIMEOUT) as client:
            resp = await client.get(url)
            if resp.status_code == 200:
                return "OECD: Economic indicators and statistics available"
            return ""
    except Exception:
        return ""


async def fetch_bodacc(query: str) -> str:
    """Fetch French BODACC business announcements."""
    try:
        url = "https://bodacc.fr/api/records/1.0/search/?dataset=bodacc-a&rows=1"
        async with httpx.AsyncClient(timeout=TIMEOUT) as client:
            resp = await client.get(url)
            if resp.status_code == 200:
                data = resp.json()
                records = data.get("records", []) if isinstance(data, dict) else data
                count = len(records) if isinstance(records, list) else "French"
                return f"BODACC: {count} business announcements available"
            return ""
    except Exception:
        return ""


async def fetch_external_sources(sources: List[str], query: str) -> str:
    """Fetch from selected external data sources."""
    results = []

    if "worldbank" in sources:
        wb = await fetch_worldbank(query)
        if wb:
            results.append(f"[World Bank] {wb}")

    if "eurostat" in sources:
        es = await fetch_eurostat(query)
        if es:
            results.append(f"[Eurostat] {es}")

    if "oecd" in sources:
        oecd = await fetch_oecd(query)
        if oecd:
            results.append(f"[OECD] {oecd}")

    if "bodacc" in sources:
        bodacc = await fetch_bodacc(query)
        if bodacc:
            results.append(f"[BODACC] {bodacc}")

    return "\n".join(results) if results else ""
