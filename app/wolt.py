"""Сбор цен на алкоголь в Баку из каталогов магазинов на Wolt.

Wolt — главный онлайн-каталог алкомаркетов Азербайджана (Alcoport, Nektar, винные дома и т.д.).
Используем публичные JSON-эндпоинты, которые открывает сам сайт wolt.com.
"""
import asyncio
import json
import logging
import re
import time

import httpx

from . import config, db

log = logging.getLogger("wolt")

UA = {"User-Agent": "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 Chrome/131 Safari/537.36",
      "Accept": "application/json"}
LIST_URL = "https://restaurant-api.wolt.com/v1/pages/venue-list/category-alcohol"
ASSORTMENT_URL = ("https://consumer-api.wolt.com/consumer-api/consumer-assortment/v1/venues/slug/"
                  "{slug}/assortment?language=en")
CATEGORY_URL = ("https://consumer-api.wolt.com/consumer-api/consumer-assortment/v1/venues/slug/"
                "{slug}/assortment/categories/slug/{cat}?language=en")

INFO_URL = "https://consumer-api.wolt.com/order-xp/web/v1/pages/venue/slug/{slug}/static"
DAYS = ("monday", "tuesday", "wednesday", "thursday", "friday", "saturday", "sunday")
INFO_TTL = 3 * 86400  # часы работы перечитываем раз в 3 дня
STALE = 3 * 86400     # магазин, которого не видно 3 дня, убираем

# Категории внутри магазинов, которые точно не алкоголь
SKIP_CATEGORY_WORDS = (
    "water", "juice", "soda", "snack", "chips", "cigar", "tobacco", "hookah", "accessor", "ice", "glass",
    "cup", "gift", "candy", "chocolate", "nuts", "energy", "cola", "lemonade", "non-alcohol", "non alcohol",
    "alcohol-free", "alcohol free", "coffee", "tea", "milk", "sweets", "food", "bread", "cheese",
    "sauce", "fruit and veg", "vape", "lighter", "bag", "package", "sigaret", "su ", "şirə",
)


def _skip_category(name: str) -> bool:
    n = f"{name.lower()} "
    return any(w in n for w in SKIP_CATEGORY_WORDS)


async def discover_venues(client: httpx.AsyncClient) -> dict[str, dict]:
    venues: dict[str, dict] = {}
    for lat, lon in config.WOLT_POINTS:
        r = await client.get(LIST_URL, params={"lat": lat, "lon": lon})
        r.raise_for_status()
        for sec in r.json().get("sections", []):
            for it in sec.get("items", []):
                v = it.get("venue") or {}
                if v.get("slug") and v.get("product_line") == "alcohol":
                    venues[v["slug"]] = {
                        "slug": v["slug"],
                        "name": v.get("name"),
                        "address": v.get("address"),
                        "rating": (v.get("rating") or {}).get("score"),
                        "loc": v.get("location"),  # [долгота, широта]
                    }
    for slug in config.WOLT_EXTRA_VENUES:
        venues.setdefault(slug, {"slug": slug, "name": slug, "address": None, "rating": None})
    return venues


def _walk_categories(cats, parent="", out=None):
    """item_id -> 'Категория / Подкатегория'."""
    out = {} if out is None else out
    for c in cats or []:
        name = f"{parent} / {c.get('name')}" if parent else (c.get("name") or "")
        for iid in c.get("item_ids") or []:
            out[iid] = name
        _walk_categories(c.get("subcategories"), name, out)
    return out


def week_intervals(opening: dict) -> list[list[int]]:
    """События open/close по дням -> интервалы [начало, конец] в минутах от понедельника 00:00."""
    ev = sorted((d * 1440 + e["value"] // 60, e["type"])
                for d, day in enumerate(DAYS) for e in opening.get(day) or [] if e.get("type") in ("open", "close"))
    opens = [t for t, k in ev if k == "open"]
    closes = [t for t, k in ev if k == "close"]
    if not opens:
        return []
    if not closes:
        return [[0, 7 * 1440]]
    out: list[list[int]] = []
    for o in opens:
        end = next((c for c in closes if c > o), closes[0] + 7 * 1440)
        if out and o <= out[-1][1]:  # закрылся и открылся в одну минуту — это круглосуточно
            out[-1][1] = max(out[-1][1], end)
        else:
            out.append([o, end])
    return out


async def refresh_info(client: httpx.AsyncClient) -> int:
    """Часы работы и адреса магазинов (не чаще раза в 3 дня на магазин)."""
    with db.session() as c:
        slugs = [r["slug"] for r in c.execute(
            "SELECT slug FROM venues WHERE coalesce(info_at,0) < ? AND updated_at > ? ORDER BY coalesce(info_at,0)",
            (db.now() - INFO_TTL, db.now() - STALE))]
    done = 0
    for slug in slugs:
        try:
            r = await client.get(INFO_URL.format(slug=slug))
            for _ in range(2):  # Wolt просит подождать — ждём
                if r.status_code != 429:
                    break
                await asyncio.sleep(90)
                r = await client.get(INFO_URL.format(slug=slug))
            if r.status_code == 429:
                log.warning("Wolt всё ещё просит подождать, часы работы дочитаем в другой раз")
                break
            r.raise_for_status()
            j = r.json()
            v = j.get("venue") or {}
            hours = week_intervals((j.get("venue_raw") or {}).get("opening_times") or {})
            with db.session() as c:
                c.execute("UPDATE venues SET hours=?, address=coalesce(?, address), info_at=? WHERE slug=?",
                          (json.dumps(hours) if hours else None, v.get("address"), db.now(), slug))
            done += 1
        except Exception as e:  # часы — дополнение, цены из-за них не теряем
            log.warning("info %s failed: %s", slug, e)
        await asyncio.sleep(2.5)  # чаще Wolt отвечает 429
    return done


async def fetch_venue(client: httpx.AsyncClient, slug: str) -> list[dict]:
    r = await client.get(ASSORTMENT_URL.format(slug=slug))
    if r.status_code != 200:
        raise RuntimeError(f"HTTP {r.status_code}")  # сбой не должен стирать цены магазина
    data = r.json()
    cat_of = _walk_categories(data.get("categories"))
    raw_items = list(data.get("items", []))
    if data.get("loading_strategy") == "partial":
        # большие каталоги отдаются по разделам и страницам — догружаем каждый алкогольный
        for c in data.get("categories") or []:
            for leaf in c.get("subcategories") or [c]:
                if _skip_category(c.get("name") or "") or _skip_category(leaf.get("name") or ""):
                    continue
                label = c["name"] if leaf is c else f"{c['name']} / {leaf['name']}"
                part = await category_items(client, slug, leaf["slug"])
                for it in part:
                    cat_of.setdefault(it.get("id"), label)
                raw_items += part
                await asyncio.sleep(0.4)
    items = []
    seen = set()
    for it in raw_items:
        if it.get("id") in seen:
            continue
        seen.add(it.get("id"))
        cat = cat_of.get(it.get("id"), "")
        if not it.get("price") or not it.get("name") or _skip_category(cat):
            continue
        items.append(item_row(it, it["name"].strip(), cat))
    return items


async def category_items(client: httpx.AsyncClient, slug: str, cat: str, get=None) -> list[dict]:
    """Все страницы одного раздела."""
    out, token = [], None
    for _ in range(20):
        url = CATEGORY_URL.format(slug=slug, cat=cat) + (f"&page_token={token}" if token else "")
        r = await (get(client, url) if get else client.get(url))
        if r.status_code != 200:
            raise RuntimeError(f"{cat}: HTTP {r.status_code}")
        d = r.json()
        out += d.get("items", [])
        token = (d.get("metadata") or {}).get("next_page_token")
        if not token:
            break
        await asyncio.sleep(0.4)
    return out


def gtin(code) -> str | None:
    """Штрихкод без ведущих нулей. Внутренние коды магазинов и коды с неверной контрольной цифрой не берём."""
    s = re.sub(r"\D", "", str(code or "")).lstrip("0")
    d = [int(x) for x in reversed(s)]
    if not 7 <= len(s) <= 14 or (sum(d[0::2]) + 3 * sum(d[1::2])) % 10:
        return None
    return None if (len(s) in (8, 13) and s[0] == "2") or (len(s) == 12 and s[0] in "24") else s


def item_row(it: dict, name: str, cat: str) -> dict:
    return {
        "item_id": it["id"],
        "name": name,
        "category": cat,
        "volume_ml": db.parse_volume_ml(name) or db.parse_volume_ml(it.get("description") or ""),
        "price_azn": it["price"] / 100,
        "original_price_azn": (it.get("original_price") or 0) / 100 or None,
        "image_url": ((it.get("images") or [{}])[0] or {}).get("url"),
        "gtin": gtin(it.get("barcode_gtin")),
    }


def store(c, source: str, slug: str, items: list[dict], ts: int) -> None:
    """Снимок магазина целиком: что пропало из каталога — удаляем."""
    c.execute("DELETE FROM offers WHERE source=? AND venue_slug=?", (source, slug))
    c.executemany(
        "INSERT OR REPLACE INTO offers(source,venue_slug,item_id,name,norm_key,category,volume_ml,"
        "price_azn,original_price_azn,image_url,gtin,seen_at) VALUES(?,?,?,?,?,?,?,?,?,?,?,?)",
        [(source, slug, it["item_id"], it["name"], db.norm_key(it["name"]), it["category"], it["volume_ml"],
          it["price_azn"], it["original_price_azn"], it["image_url"], it.get("gtin"), ts) for it in items])


async def sync(progress=None) -> dict:
    """Полное обновление каталога. Занимает ~2–4 минуты для ~100 магазинов."""
    started = time.time()
    total = 0
    failed = []
    async with httpx.AsyncClient(headers=UA, timeout=30, follow_redirects=True) as client:
        venues = await discover_venues(client)
        log.info("Найдено алкомаркетов на Wolt: %d", len(venues))
        for i, (slug, v) in enumerate(venues.items(), 1):
            try:
                items = await fetch_venue(client, slug)
            except Exception as e:  # сеть/формат — пропускаем магазин, не роняем весь сбор
                log.warning("venue %s failed: %s", slug, e)
                failed.append(slug)
                continue
            ts = db.now()
            with db.session() as c:
                c.execute("INSERT INTO venues(slug,name,address,rating,updated_at) VALUES(?,?,?,?,?) "
                          "ON CONFLICT(slug) DO UPDATE SET name=excluded.name, address=coalesce(venues.address, excluded.address), "
                          "rating=excluded.rating, updated_at=excluded.updated_at",
                          (slug, v["name"], v["address"], v["rating"], ts))
                if v.get("loc"):
                    c.execute("UPDATE venues SET lon=?, lat=? WHERE slug=?", (*v["loc"], slug))
                store(c, "wolt", slug, items, ts)
            total += len(items)
            if progress:
                progress(i, len(venues), v["name"], len(items))
            await asyncio.sleep(0.7)  # бережно к Wolt

        if not venues or len(failed) > len(venues) * 0.3:
            raise RuntimeError(f"не ответили {len(failed)} магазинов из {len(venues)}, попробуем позже")
        from . import chains
        try:
            chain_res = await chains.sync(client)
        except Exception as e:  # список сетей не открылся — алкомаркеты всё равно обновлены
            log.warning("сети: %s", e)
            chain_res = {"ошибка": str(e)}
        total += sum(n for n in chain_res.values() if isinstance(n, int))
        log.info("Часы работы обновлены: %d", await refresh_info(client))
        from . import xash
        try:
            log.info("Хаш: %d мест", await xash.sync(client))
        except Exception as e:  # хаш подождёт, цены важнее
            log.warning("хаш: %s", e)

    with db.session() as c:
        c.execute("DELETE FROM offers WHERE seen_at < ?", (db.now() - STALE,))
        c.execute("DELETE FROM venues WHERE updated_at < ?", (db.now() - STALE,))
        c.execute(
            """INSERT OR REPLACE INTO price_history(norm_key, volume_ml, day, min_price, avg_price, max_price, n_offers)
               SELECT norm_key, volume_ml, date('now','+4 hours'), min(price_azn), round(avg(price_azn),2),
                      max(price_azn), count(*) FROM offers GROUP BY norm_key, volume_ml""")
        summary = {"at": db.now(), "venues": len(venues), "failed": len(failed), "offers": total, "chains": chain_res,
                   "seconds": round(time.time() - started)}
        c.execute("INSERT OR REPLACE INTO meta(k,v) VALUES('last_sync', ?)", (json.dumps(summary),))
    log.info("Сбор цен завершён: %s", summary)
    return summary


if __name__ == "__main__":
    logging.basicConfig(level=logging.INFO)
    db.init()
    print(asyncio.run(sync(lambda i, n, name, k: print(f"[{i}/{n}] {name}: {k}"))))
