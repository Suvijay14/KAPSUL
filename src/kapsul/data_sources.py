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
                countries = data[1] if isinstance(data, list) and len(data) > 1 else []
                if countries:
                    return (
                        f"World Bank: Data for {len(countries)} countries available. "
                        "Latest economic indicators indexed."
                    )
                return "World Bank: Economic data available"
            return ""
    except Exception as e:
        print(f"[worldbank] Error: {e}")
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
                data = resp.json()

                dimension = data.get("dimension", {})
                values = data.get("value", {})

                if values:
                    time_labels = (
                        dimension.get("time", {})
                        .get("category", {})
                        .get("label", {})
                    )
                    points = []
                    for idx, time_label in enumerate(time_labels.values()):
                        val = values.get(str(idx))
                        if val is not None:
                            points.append((time_label, val))

                    if points:
                        year, amount = sorted(points, key=lambda p: p[0])[-1]
                        return f"Eurostat GDP Data: {amount:,.1f} million EUR (France, {year})"

                return "Eurostat: EU economic statistics available"
            return ""
    except Exception as e:
        print(f"[eurostat] Error: {e}")
        return ""


async def fetch_oecd(query: str) -> str:
    """Fetch OECD economic data."""
    try:
        url = (
            "https://stats.oecd.org/SDMX-JSON/data/QNA/FRA.B1_GE.CARSA.A"
            "?dimensionAtObservation=AllDimensions&startPeriod=2020&endPeriod=2024"
        )
        async with httpx.AsyncClient(timeout=TIMEOUT, follow_redirects=True) as client:
            resp = await client.get(url)
            if resp.status_code == 200:
                payload = resp.json()
                inner = payload.get("data") or payload
                datasets = inner.get("dataSets") or []
                if not datasets:
                    return "OECD: Economic indicators available"

                series_map = datasets[0].get("series") or {}
                time_periods = []
                structures = inner.get("structures") or []
                if structures:
                    for dim in structures[0].get("dimensions", {}).get("observation", []):
                        if dim.get("id") == "TIME_PERIOD":
                            time_periods = [v.get("id", "") for v in dim.get("values", [])]

                latest_year = None
                latest_value = None
                for series in series_map.values():
                    for idx_str, obs in series.get("observations", {}).items():
                        idx = int(idx_str)
                        if idx >= len(time_periods):
                            continue
                        year = time_periods[idx]
                        if not year.startswith("20"):
                            continue
                        val = obs[0] if isinstance(obs, list) and obs else obs
                        if val is None:
                            continue
                        if latest_year is None or year > latest_year:
                            latest_year = year
                            latest_value = val

                if latest_value is not None and latest_year:
                    return (
                        f"OECD France GDP growth indicator: {latest_value:.2f}% "
                        f"({latest_year})"
                    )

                return "OECD: Economic indicators and statistics available"
            return ""
    except Exception as e:
        print(f"[oecd] Error: {e}")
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
    except Exception as e:
        print(f"[bodacc] Error: {e}")
        return ""


_ENTREPRISES_GENERIC = {
    "fr": (
        "Données Entreprises FR disponibles — demandez des informations "
        "sur une entreprise française spécifique pour des résultats détaillés."
    ),
    "en": (
        "Entreprises FR data available — ask about a specific French company "
        "(name or SIREN) for detailed results."
    ),
}


async def fetch_external_sources(
    sources: List[str],
    query: str,
    lang: str = "fr",
) -> tuple[str, list[str]]:
    """Fetch from selected external data sources.

    Returns (prompt_text, source_ids_that_contributed).
    """
    results: list[str] = []
    used: list[str] = []
    content_lang = "en" if lang == "en" else "fr"

    if "entreprises" in sources:
        msg = _ENTREPRISES_GENERIC.get(content_lang, _ENTREPRISES_GENERIC["fr"])
        results.append(f"[Entreprises FR] {msg}")
        used.append("entreprises")

    if "worldbank" in sources:
        wb = await fetch_worldbank(query)
        if wb:
            results.append(f"[World Bank] {wb}")
            used.append("worldbank")

    if "eurostat" in sources:
        es = await fetch_eurostat(query)
        if es:
            results.append(f"[Eurostat] {es}")
            used.append("eurostat")

    if "oecd" in sources:
        oecd = await fetch_oecd(query)
        if oecd:
            results.append(f"[OECD] {oecd}")
            used.append("oecd")

    if "bodacc" in sources:
        bodacc = await fetch_bodacc(query)
        if bodacc:
            results.append(f"[BODACC] {bodacc}")
            used.append("bodacc")

    text = "\n".join(results) if results else ""
    return text, used
