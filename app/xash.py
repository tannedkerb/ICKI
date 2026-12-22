"""Хаш на утро: в каких ресторанах Баку он сейчас есть (поиск блюда на Wolt), цена, адрес и часы."""
import asyncio
import json
import logging
import re

import httpx

from . import config, db, wolt

log = logging.getLogger("xash")
SEARCH_URL = "https://restaurant-api.wolt.com/v1/pages/search"
# «Xaş-xaş» это мак, «xaşlama» другое блюдо
DISH = re.compile(r"^\W*(?:xaş|xash|хаш)(?![\w-]|\s+xaş)", re.I)
INFO_TTL = 7 * 86400
NO_ADDRESS = re.compile(r"virtual venue|^[2-9CFGHJMPQRVWX]{4,8}\+", re.I)  # заглушка или код с карты вместо улицы


async def sync(client: httpx.AsyncClient) -> int:
    found: dict[str, dict] = {}
    for lat, lon in config.WOLT_POINTS:
        for q in ("xaş", "xash"):
            r = await client.post(SEARCH_URL, json={"q": q, "target": "items", "lat": lat, "lon": lon})
            r.raise_for_status()
            for sec in r.json().get("sections", []):
                for it in sec.get("items", []):
                    m = (it.get("link") or {}).get("menu_item_details") or {}
                    if m.get("product_line") != "restaurant" or not m.get("venue_slug") or not m.get("price") or not DISH.search(m.get("name") or ""):
                        continue
                    price, old = m["price"] / 100, found.get(m["venue_slug"])
                    if not old or price < old["price"]:
                        found[m["venue_slug"]] = {"slug": m["venue_slug"], "name": m.get("venue_name"), "dish": m["name"].strip(), "price": price,
                                                  "rating": (m.get("venue_rating") or {}).get("score")}
            await asyncio.sleep(1)
    if not found:
        raise RuntimeError("хаш не нашёлся, оставляю прошлый список")
    ts = db.now()
    with db.session() as c:
        for f in found.values():
            c.execute("INSERT INTO food(slug,name,dish,price,rating,seen_at) VALUES(:slug,:name,:dish,:price,:rating,:ts) ON CONFLICT(slug) DO UPDATE SET "
                      "name=excluded.name, dish=excluded.dish, price=excluded.price, rating=excluded.rating, seen_at=excluded.seen_at", {**f, "ts": ts})
        c.execute("DELETE FROM food WHERE seen_at < ?", (ts - wolt.STALE,))
        todo = [r["slug"] for r in c.execute("SELECT slug FROM food WHERE coalesce(info_at,0) < ?", (ts - INFO_TTL,))]
    for slug in todo:
        await asyncio.sleep(2.5)  # чаще Wolt отвечает 429
        try:
            r = await client.get(wolt.INFO_URL.format(slug=slug))
            r.raise_for_status()
            j = r.json()
            raw = j.get("venue_raw") or {}
            lon, lat = ((raw.get("location") or {}).get("coordinates") or [None, None])[:2]
            hours = wolt.week_intervals(raw.get("opening_times") or {})
            with db.session() as c:
                c.execute("UPDATE food SET lat=?, lon=?, address=?, hours=?, info_at=? WHERE slug=?",
                          (lat, lon, (j.get("venue") or {}).get("address"), json.dumps(hours) if hours else None, db.now(), slug))
        except Exception as e:  # адрес дочитаем завтра
            log.warning("xash %s: %s", slug, e)
    return len(found)


def export(rows: list[dict]) -> list[dict]:
    out = []
    for r in sorted(rows, key=lambda r: r["price"]):
        v = {"slug": r["slug"], "n": r["name"], "d": r["dish"], "p": r["price"]}
        if r["rating"]:
            v["r"] = r["rating"]
        if r["lat"]:
            v["ll"] = [round(r["lat"], 5), round(r["lon"], 5)]
        if r["address"] and not NO_ADDRESS.search(r["address"]):
            v["ad"] = r["address"]
        if r["hours"]:
            v["hr"] = json.loads(r["hours"])
        out.append(v)
    return out
