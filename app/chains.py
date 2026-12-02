"""Сети супермаркетов (Bravo, Araz, Tamstore, Bazarstore, SPAR, OBA, Neptun, Wolt Market) и сайт neptun.az.

У сети десятки филиалов с почти одинаковыми ценами, поэтому сеть — один «магазин»: цены берём из одного
филиала-образца, а адреса всех филиалов храним, чтобы показать ближайший.
"""
import asyncio
import html
import json
import logging
import re

import httpx

from . import classify, db, wolt

log = logging.getLogger("chains")
GROCERY_URL = "https://consumer-api.wolt.com/v1/pages/venue-list/category-grocery"

# (название сети, какие филиалы на Wolt, филиал-образец)
CHAINS = [
    ("Bravo Hyper", r"^bravo hypermarket", "bravo-hypermarket-koroglu"),
    ("Bravo", r"^bravo (?!hypermarket)", "bravo-winter-park"),
    ("Araz", r"^araz\b", "araz-supermarket-nefilr"),
    ("Tamstore", r"^tamstore", "tamstore-genclik"),
    ("Bazarstore", r"^bazarstore", "bazarstore-yasamal"),
    ("SPAR", r"^spar\b", "spar-axundov"),
    ("OBA", r"^oba market", "oba-market-28-may"),
    ("Neptun", r"^neptun", "neptun-supermarket-28"),
    ("Wolt Market", r"^wolt market", "wolt-market-nasimi"),
]
ALC = re.compile(r"alcoho|\bbeers?\b|\bwines?\b|vodka|whisk|champagne|\bspirits?$|liquor|tequila|cognac|\braki\b|brandy", re.I)
NOT_ALC = re.compile(r"non.?alc|alcohol.?free|snack|cleans|offers|cocktail|glass|medical|hygien", re.I)
# названия разделов сети переведены автоматически («demon» — это джин) или смешивают разное
CAT_FIX = [(r"^demons?$", "Gin"), (r"playful", "Sparkling wine"), (r"^wine, champ", "Wine"), (r",|\bother|^alcoholic bev|^liquor$", "Spirits"),
           (r"^(red|white|pink|rose) wines?$", "Wine")]
NEPTUN = {"araq": "Vodka", "konyak": "Cognac", "pive": "Beer", "sampan": "Champagne", "serablar": "Wine", "viski-tekila": "Spirits"}
# азербайджанские слова neptun.az -> как пишут остальные, чтобы узнать тот же товар
AZ = [(r"abseron serab", "Absheron Sharab"), (r"serab[iı]?", "wine"), (r"q[iı]rm[iı]z[iı]", "red"), (r"a[gğ]", "white"), (r"[cç]ehrayi", "rose"), (r"kem turs", "semi dry"),
      (r"kem ?[sş]irin", "semi sweet"), (r"turs", "dry"), (r"[sş]irin", "sweet"), (r"araq", "vodka"), (r"viski", "whiskey"), (r"konyak", "cognac"),
      (r"pive", "beer"), (r"lik(?:yo|o)r", "liqueur"), (r"sampan", "sparkling wine"), (r"sise", "bottle")]
AZ = [(re.compile(rf"(?<!\w){p}(?!\w)", re.I), r) for p, r in AZ]


async def _get(client: httpx.AsyncClient, url: str, **kw) -> httpx.Response:
    for wait in (60, 120, 0):
        r = await client.get(url, **kw)
        if r.status_code != 429 or not wait:
            break
        await asyncio.sleep(wait)  # просят подождать — ждём
    r.raise_for_status()
    return r


def fix_category(name: str) -> str:
    return next((to for rx, to in CAT_FIX if re.search(rx, name.strip(), re.I)), name.strip())


async def fetch_chain(client: httpx.AsyncClient, slug: str) -> list[dict]:
    data = (await _get(client, wolt.ASSORTMENT_URL.format(slug=slug))).json()
    items: dict[str, dict] = {}
    for top in data.get("categories") or []:
        for leaf in top.get("subcategories") or [top]:
            if not (ALC.search(top["name"]) or re.search(r"alcoholic bev|\bbeer|\bwine|vodka|whisk", leaf["name"], re.I)):
                continue
            if NOT_ALC.search(top["name"]) or NOT_ALC.search(leaf["name"]) or leaf["slug"].startswith("offers"):
                continue
            cat = fix_category(leaf["name"])
            for it in await wolt.category_items(client, slug, leaf["slug"], get=_get):
                name = (it.get("name") or "").strip()
                if not name or not it.get("price"):
                    continue
                if cat == "Spirits" and not classify.drink_type(name, ""):
                    continue
                if cat in ("Wine", "Sparkling wine"):
                    name = re.sub(r"\bsour\b", "Dry", name, flags=re.I)  # turş перевели как «кислое»
                items[it["id"]] = wolt.item_row(it, name, cat)
            await asyncio.sleep(0.6)
    return list(items.values())


_CARD = re.compile(r'product-item-container(.*?)(?=product-item-container|$)', re.S)


def parse_neptun(text: str, cat: str) -> list[dict]:
    out = []
    for block in _CARD.findall(text):
        m = re.search(r'<h4><a href="https://neptun\.az/ickiler/([^"]+)">(.*?)</a></h4>', block, re.S)
        p = re.search(r'price-new">\s*([\d.]+)\s*₼', block)
        if not m or not p:
            continue
        old = re.search(r'price-old">\s*([\d.]+)\s*₼', block)
        img = re.search(r'<img data-src="(https://neptun\.az/image/[^"?]+)', block)
        name = classify.clean(html.unescape(m[2]).strip())
        for rx, to in AZ:
            name = rx.sub(to.title(), name)
        if re.search(r"cocktail|kokteyl", name, re.I) or (cat == "Spirits" and not classify.drink_type(name, "")):
            continue
        out.append({"item_id": m[1], "name": name, "category": cat, "volume_ml": db.parse_volume_ml(name), "price_azn": float(p[1]),
                    "original_price_azn": float(old[1]) if old else None,
                    "image_url": None if not img or "no_image" in img[1] or "placeholder" in img[1] else img[1].replace(" ", "%20")})
    return out


async def fetch_neptun(client: httpx.AsyncClient) -> list[dict]:
    items: dict[str, dict] = {}
    for path, cat in NEPTUN.items():
        pages, n = 1, 1
        while n <= min(pages, 40):
            t = (await _get(client, f"https://neptun.az/ickiler/{path}", params={"page": n} if n > 1 else None, headers={"Accept": "text/html"})).text
            pages = max([pages] + [int(x) for x in re.findall(r"[?&;]page=(\d+)", t)])
            for it in parse_neptun(t, cat):
                items.setdefault(it["item_id"], it)
            n += 1
            await asyncio.sleep(0.8)
    return list(items.values())


async def sync(client: httpx.AsyncClient) -> dict:
    """Возвращает {название: сколько товаров или ошибка}. Сбой одной сети остальным не мешает."""
    res: dict = {}
    from . import config
    branches: dict[str, dict] = {}
    for lat, lon in config.WOLT_POINTS:
        for sec in (await _get(client, GROCERY_URL, params={"lat": lat, "lon": lon})).json().get("sections", []):
            for it in sec.get("items", []):
                v = it.get("venue") or {}
                if v.get("slug") and v.get("location"):
                    branches[v["slug"]] = v
    neptun_br = []
    for title, rx, sample in CHAINS:
        own = [v for v in branches.values() if re.search(rx, v["name"], re.I)]
        if not own:
            res[title] = "нет филиалов"
            continue
        br = [[round(v["location"][1], 5), round(v["location"][0], 5), v["slug"]] for v in own]
        if title == "Neptun":
            neptun_br = br
        slug = sample if any(v["slug"] == sample for v in own) else own[0]["slug"]
        try:
            items = await fetch_chain(client, slug)
            if not items:
                raise RuntimeError("пусто")
            save("wolt", slug, title, items, br)
            res[title] = len(items)
        except Exception as e:
            log.warning("%s (%s): %s", title, slug, e)
            res[title] = f"ошибка {e}"
    try:
        items = await fetch_neptun(client)
        if not items:
            raise RuntimeError("пусто")
        save("neptun", "neptun.az", "neptun.az", items, neptun_br)
        res["neptun.az"] = len(items)
    except Exception as e:
        log.warning("neptun.az: %s", e)
        res["neptun.az"] = f"ошибка {e}"
    return res


def save(source: str, slug: str, title: str, items: list[dict], br: list) -> None:
    ts = db.now()
    with db.session() as c:
        c.execute("INSERT INTO venues(slug,name,updated_at,branches) VALUES(?,?,?,?) ON CONFLICT(slug) DO UPDATE SET "
                  "name=excluded.name, updated_at=excluded.updated_at, branches=coalesce(nullif(excluded.branches,'[]'), venues.branches)",
                  (slug, title, ts, json.dumps(br)))
        if source == "neptun":
            c.execute("UPDATE venues SET info_at=? WHERE slug=?", (ts, slug))  # на Wolt такого магазина нет, часов не ищем
        wolt.store(c, source, slug, items, ts)
