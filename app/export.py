"""Готовит данные для сайта (без ИИ — только реальные источники):

  site/data/catalog.json   — товары из ~100 алкомаркетов Баку (Wolt): фото, цены мин/сред/макс, где дешевле
  site/data/cocktails.json — все коктейли TheCocktailDB: фото, ингредиенты, рецепт

Запуск: python -m app.export          (коктейли качаются один раз и кешируются)
        python -m app.export --sync   (сначала обновить цены с Wolt)
"""
import asyncio
import hashlib
import json
import re
import statistics
import string
import sys
import time

import httpx

from . import classify, config, db, merge, photos, recipes_ru, recipes_ru_more, xash

SITE_DATA = config.ROOT / "site" / "data"
COCKTAILS_CACHE = config.ROOT / "data" / "cocktails_raw.json"

# сначала цвет словом, потом по сорту и месту; слово целое или с начала: в «Qarabağ» нет «ağ», а каберне-совиньон красный
WINE_COLORS = [("розовое", re.compile(r"\b(ros[eé](?! (du pin|pauillac|figeac|st|saint))|rosato|rosado|chiaretto|cerasuolo d.?abruzzo|blush|pink|çəhrayı|[cç][eə]hray[iı]|chehrayi)\b|розов", re.I)),
               ("красное", re.compile(r"\bred,? (dry|semi|sweet|sour|wine|table)", re.I)),  # «Cheval Blanc … red dry»
               ("белое", re.compile(r"\b(whites?|wei(ss|ß)|(?<!cheval )blancs?|blanca|blanco|bianc[oa]|branco|ağ|agh?)\b|\bбел(ое|ый)", re.I)),
               ("красное", re.compile(r"\b(reds?|rouge|ross[oa]|tint[oa]|q[iı]rm[iı]z[iı]|noir|nuar|nero)\b|красн", re.I)),
               ("красное", re.compile(r"\b(merlot?|cab|[ck]aberne|cabernet|saperavi|malbec|[sş]h?iraz|syrah|tempranillo|m[aəe]d?t?r[aəe]s[aəe]|sangiovese|"
                                      r"primitivo|zinfandel|montepulciano d|garnacha|grenache|carmen[eè]re|pinotage|aleatico|barbera|dolcetto|nebbiolo|"
                                      r"ner?groamaro|aglianico|corvina|k?[hx]indo[gqğ]n|alicante|(petit )?verdot)", re.I)),
               ("белое", re.compile(r"\b([csş]h?ardon|sauvignon|semillon|r[ie]+slin|pinot gri|rka[ts]+iteli|bayan ?[sş]h?ir|mosc?ato|mus[ck]at|"
                                    r"gew[uü]rz|traminer|verdejo|viog|vermentino|trebbiano|albari|chenin|chablis|soave|gavi|tsinandali|sancerre|"
                                    r"pouilly|sauternes|entre deux|muscadet|orvieto|tokaj)", re.I)),
               ("красное", re.compile(r"\b(chianti|barolo|barbaresco|brunello|valpolicella|amarone|bardolino|kindzmarauli|k?[hx]vanchkara|mukuzani|akhasheni|"
                                      r"[ck]a[gq]or|bordeaux|medoc|margaux|pauillac|pomerol|saint.emilion|rioja|priorat|vino nobile|montepulciano)\b", re.I))]


def wine_color(name: str) -> str | None:
    return next((c for c, rx in WINE_COLORS if rx.search(name)), None)


# магазины кладут в «местное» и чужое
FOREIGN = re.compile(r"mukuzani|pirosmani|marani|iveria|kindzmar|khvanch|alazan|akhashen|tbil|donnafugata|abrau|ponte|lunato|aleksandrov|castello|domashnee", re.I)
MIN_SHARE = 0.45  # цена ниже 45% медианы по магазинам — почти всегда ошибка магазина или другой товар


def _clean_offers(offers: list[dict]) -> list[dict]:
    """Убирает заведомо чужие цены внутри группы одинаковых названий."""
    by_venue: dict[str, list[dict]] = {}
    for o in offers:
        by_venue.setdefault(o["venue_slug"], []).append(o)
    out = []
    for lst in by_venue.values():
        ps = [o["price_azn"] for o in lst]
        # один магазин, одно имя, цены отличаются в 1.6+ раза — на Wolt перепутаны названия, верить нельзя
        if len(lst) > 1 and max(ps) > 1.6 * min(ps):
            continue
        out.append(min(lst, key=lambda o: o["price_azn"]))
    if len(out) == 2 and max(o["price_azn"] for o in out) > 3 * min(o["price_azn"] for o in out):
        out = [max(out, key=lambda o: o["price_azn"])]
    if len(out) >= 3:
        med = statistics.median(o["price_azn"] for o in out)
        out = [o for o in out if MIN_SHARE * med <= o["price_azn"] <= med / MIN_SHARE]
    return out


def _history(c, products: list[dict], day: str) -> None:
    c.execute("CREATE TABLE IF NOT EXISTS product_history (id TEXT, day TEXT, min REAL, avg REAL, PRIMARY KEY (id, day))")
    c.executemany("INSERT OR REPLACE INTO product_history VALUES (?,?,?,?)",
                  [(p["id"], day, p["min"], p["avg"]) for p in products])
    now = {p["id"] for p in products}
    owner = {x: p["id"] for p in products for x in p.get("x", []) if x not in now}  # карточки склеились: история общая
    days: dict[str, dict] = {}
    for r in c.execute("SELECT id, day, min FROM product_history WHERE day >= date('now','-90 days') ORDER BY day"):
        d = days.setdefault(owner.get(r["id"], r["id"]), {})
        d[r["day"]] = min(d.get(r["day"], r["min"]), r["min"])
    for p in products:
        h = p["h"] = []
        for d, m in days[p["id"]].items():
            if d == day:
                m = p["min"]  # утром карточек могло быть две
            if not h or h[-1][1] != m:
                h.append([d, m])  # только дни, когда цена менялась


def _inherit(products: list[dict], was: list[dict]) -> None:
    """Магазины сменили написание, и у карточки новый номер: вчерашние номера остаются за ней, избранное и бар её узнают."""
    owner = {x: p for p in reversed(products) for x in p.get("x", [])} | {p["id"]: p for p in products}
    for w in was:
        ids = [w["id"], *w.get("x", [])]
        p = next((owner[i] for i in ids if i in owner), None)
        for i in ids if p else []:
            if i not in owner:
                p.setdefault("x", []).append(i)
                owner[i] = p


def _venue(v: dict) -> dict:
    out = {"slug": v["slug"], "name": v["name"]}
    if v["lat"]:
        out["ll"] = [round(v["lat"], 5), round(v["lon"], 5)]
    if v["branches"]:
        out["br"] = json.loads(v["branches"])  # сеть: [широта, долгота, филиал на Wolt]
    elif v["address"] and "virtual venue" not in v["address"].lower():
        out["ad"] = v["address"]
    hours = json.loads(v["hours"] or "[]")
    # у части магазинов в расписании Wolt заполнен один день недели — такому не верим
    if sum(b - a for a, b in hours) >= 4 * 8 * 60:
        out["hr"] = hours  # интервалы в минутах от понедельника 00:00 (Баку)
    return out


def export_catalog(scan: int = 0) -> dict:
    """scan: сколько новых фото посмотреть за раз, чтобы выбрать снятые на белом фоне."""
    with db.session() as c:
        venues = {v["slug"]: v for v in db.rows(c.execute("SELECT * FROM venues"))}
        offers = db.rows(c.execute(
            "SELECT venue_slug, name, category, price_azn, original_price_azn, image_url, gtin "
            "FROM offers WHERE price_azn > 0"))
        last = c.execute("SELECT v FROM meta WHERE k='last_sync'").fetchone()
    updated = json.loads(last[0])["at"] if last else int(time.time())

    # у названия тип один на все магазины: решает большинство категорий
    votes: dict[str, dict] = {}
    for o in offers:
        o["clean"] = classify.clean(o["name"])
        t = classify.drink_type(o["name"], o["category"] or "")
        v = votes.setdefault(o["clean"].lower(), {})
        v[t] = v.get(t, 0) + 1
    types = {}
    for n, v in votes.items():
        real = {t: k for t, k in v.items() if t}
        types[n] = max(real, key=real.get) if real and sum(real.values()) >= v.get(None, 0) else None

    # одинаковый набор слов и объём = один товар; тип снова выбирает большинство
    groups: dict[tuple, dict] = {}
    for o in offers:
        t = types[o["clean"].lower()]
        if not t or o["venue_slug"] not in venues:
            continue
        vol = classify.parse_volume(o["name"])
        g = groups.setdefault((classify.key(o["name"], t), vol), {"offers": [], "t": {}})
        g["offers"].append(o)
        g["t"][t] = g["t"].get(t, 0) + 1

    venue_ids = {slug: i for i, slug in enumerate(sorted(venues))}
    products, dropped = [], 0
    for g in merge.merge(groups):
        k, vol = g["key"], g["vol"]
        good = _clean_offers(g["offers"])
        dropped += len(g["offers"]) - len(good)
        if not good:
            continue
        names: dict[str, int] = {}
        for o in good:
            names[o["clean"]] = names.get(o["clean"], 0) + 1
        name = merge.best_name(names)
        t = max(g["t"], key=g["t"].get)
        good.sort(key=lambda o: o["price_azn"])
        prices = [o["price_azn"] for o in good]
        p = {"id": hashlib.md5(f"{k}|{vol}".encode()).hexdigest()[:10], "n": name, "t": t, "v": vol,
             "g": hashlib.md5(g["line"].encode()).hexdigest()[:6],
             "min": prices[0], "max": prices[-1], "avg": round(sum(prices) / len(prices), 2), "c": len(prices),
             "img": list(dict.fromkeys(o["image_url"] for o in good if o["image_url"])),
             "o": [[venue_ids[o["venue_slug"]], o["price_azn"]] +
                   ([o["original_price_azn"]] if (o["original_price_azn"] or 0) > o["price_azn"] else []) for o in good]}
        # прежние номера склеенных карточек: по ним приложение узнаёт бутылки из бара и избранного
        old = [i for kv in g["old"] if (i := hashlib.md5(f"{kv[0]}|{kv[1]}".encode()).hexdigest()[:10]) != p["id"]]
        if k.startswith("~игристое "):  # «Асти» и «Брют» раньше числились вермутом или вином, номер карточки был другой
            old += [hashlib.md5(f"~{was} {k.split(' ', 1)[1]}|{vol}".encode()).hexdigest()[:10] for was in ("вермут", "вино")]
        for o in g["offers"]:  # «0 5lt» раньше читалось как 5 литров, номер карточки тоже был другой
            if m := re.search(r"(?<![\d.,])0 (\d{1,2})\s*lt?\b", o["name"], re.I):
                old.append(hashlib.md5(f"{classify.key(o['name'], t)}|{int(m[1]) * 1000 if len(m[1]) == 1 else None}".encode()).hexdigest()[:10])
        if old:
            p["x"] = list(dict.fromkeys(old))
        if g.get("codes"):
            p["b"] = g["codes"]
        abv = next((a for o in good if (a := classify.parse_abv(o["name"]))), None)
        if abv:
            p["a"] = abv
        fl = next((f for o in g["offers"] if (f := classify.flag(o["name"]))), None)
        local = sum(bool(re.search(r"azerb|local (wine|vodka|beer)", o["category"] or "", re.I)) for o in g["offers"])
        if not fl and local * 2 >= len(g["offers"]) and not FOREIGN.search(name):
            fl = "AZ"
        if fl:
            p["cc"] = fl
        if t == "вино":
            p["wc"] = wine_color(name)
        products.append(p)
    products.sort(key=lambda p: (-p["c"], p["n"]))
    boxes = photos.known()
    if scan and (new := list(dict.fromkeys(u for p in products for u in p["img"][:5] if u not in boxes))[:scan]):
        try:
            print("новых фото посмотрел:", asyncio.run(photos.scan(new)), "из", len(new))
            boxes = photos.known()
        except ImportError:
            print("нет Pillow: фото для полки не выбираю")
    for p in products:
        best = next((u for u in p["img"] if boxes.get(u)), None)
        if best:
            p["k"] = boxes[best]  # фото на белом фоне, рамка бутылки в процентах
        p["img"] = best or (p["img"][0] if p["img"] else None)
    try:
        _inherit(products, json.loads((SITE_DATA / "catalog.json").read_text(encoding="utf-8"))["products"])
    except (OSError, ValueError, KeyError) as e:
        print("вчерашнего каталога нет, номера не переношу:", e)
    day = time.strftime("%Y-%m-%d", time.gmtime(updated + 4 * 3600))
    with db.session() as c:
        _history(c, products, day)
        food = xash.export(db.rows(c.execute("SELECT * FROM food")))

    out = {"updated": updated, "venues": [_venue(venues[s]) for s in sorted(venues)], "products": products, "hash": food}
    SITE_DATA.mkdir(parents=True, exist_ok=True)
    (SITE_DATA / "catalog.json").write_text(json.dumps(out, ensure_ascii=False, separators=(",", ":")), encoding="utf-8")
    return {"products": len(products), "venues": len(venues), "dropped_offers": dropped,
            "with_photo": sum(1 for p in products if p["img"])}


# ---------- коктейли ----------
ING_RU = {
    "gin": "джин", "vodka": "водка", "light rum": "белый ром", "white rum": "белый ром", "dark rum": "тёмный ром",
    "rum": "ром", "spiced rum": "пряный ром", "tequila": "текила", "blanco tequila": "текила бланко",
    "bourbon": "бурбон", "scotch": "скотч", "whiskey": "виски", "whisky": "виски", "irish whiskey": "ирландский виски",
    "rye whiskey": "ржаной виски", "blended whiskey": "виски", "brandy": "бренди", "cognac": "коньяк",
    "apricot brandy": "абрикосовый бренди", "sweet vermouth": "красный вермут", "dry vermouth": "сухой вермут",
    "vermouth": "вермут", "campari": "Кампари", "aperol": "Апероль", "triple sec": "трипл сек", "cointreau": "Куантро",
    "amaretto": "амаретто", "kahlua": "Калуа", "coffee liqueur": "кофейный ликёр", "baileys irish cream": "Бейлис",
    "sambuca": "самбука", "absinthe": "абсент", "champagne": "шампанское", "prosecco": "просекко",
    "red wine": "красное вино", "white wine": "белое вино", "beer": "пиво", "lager": "светлое пиво",
    "angostura bitters": "биттер Ангостура", "bitters": "биттер", "lime juice": "сок лайма", "lemon juice": "сок лимона",
    "lime": "лайм", "lemon": "лимон", "orange": "апельсин", "orange juice": "апельсиновый сок",
    "pineapple juice": "ананасовый сок", "cranberry juice": "клюквенный сок", "grapefruit juice": "грейпфрутовый сок",
    "tomato juice": "томатный сок", "apple juice": "яблочный сок", "sugar": "сахар", "sugar syrup": "сахарный сироп",
    "simple syrup": "сахарный сироп", "powdered sugar": "сахарная пудра", "grenadine": "гренадин", "honey": "мёд",
    "mint": "мята", "ice": "лёд", "salt": "соль", "soda water": "содовая", "carbonated water": "газированная вода",
    "club soda": "содовая", "tonic water": "тоник", "ginger ale": "имбирный эль", "ginger beer": "имбирное пиво",
    "coca-cola": "кола", "cola": "кола", "sprite": "спрайт", "7-up": "спрайт", "water": "вода", "egg white": "яичный белок",
    "egg": "яйцо", "cream": "сливки", "heavy cream": "жирные сливки", "light cream": "сливки", "milk": "молоко",
    "coffee": "кофе", "espresso": "эспрессо", "nutmeg": "мускатный орех", "cinnamon": "корица",
    "maraschino cherry": "коктейльная вишня", "cherry": "вишня", "olive": "оливка", "worcestershire sauce": "вустерский соус",
    "tabasco sauce": "табаско", "pepper": "перец", "celery salt": "сельдерейная соль", "orange peel": "цедра апельсина",
    "lemon peel": "цедра лимона", "strawberries": "клубника", "banana": "банан", "coconut milk": "кокосовое молоко",
    "cream of coconut": "кокосовые сливки", "peach schnapps": "персиковый шнапс", "blue curacao": "блю кюрасао",
    "midori melon liqueur": "дынный ликёр Мидори", "galliano": "Гальяно", "drambuie": "Драмбуи", "port": "портвейн",
    "sherry": "херес", "pisco": "писко", "cachaca": "кашаса", "mezcal": "мескаль",
}
# что считается «есть дома всегда» — не мешает собрать коктейль
BASIC = re.compile(r"^(ice|sugar|sugar syrup|simple syrup|powdered sugar|salt|water|lime|lemon|lime juice|lemon juice|"
                   r"mint|soda water|carbonated water|club soda|orange|orange peel|lemon peel|lime peel|honey|pepper|"
                   r"black pepper|cinnamon|nutmeg|egg|egg white|egg yolk|milk|coffee)$")
SPIRIT_TYPES = [
    ("джин", r"\bgin\b|sloe gin"), ("водка", r"vodka|absolut|everclear|smirnoff"),
    ("ром", r"\brum\b|cachaca|cachaça|bacardi|151 proof|captain morgan"),
    ("текила", r"tequila|mezcal"), ("виски", r"whisk|bourbon|scotch|rye|wild turkey|jack daniel|crown royal|jim beam|johnnie walker|jameson"),
    ("коньяк", r"cognac|brandy|pisco|calvados|applejack"), ("вермут", r"vermouth|campari|aperol|lillet|dubonnet|bitter\b"),
    ("игристое", r"champagne|prosecco|sparkling wine|cava"), ("вино", r"\bwine\b|port\b|sherry|madeira"),
    ("пиво", r"\bbeer\b|lager|\bale\b|stout|guinness|cider"),
    ("ликёр", r"liqueur|triple sec|cointreau|curacao|amaretto|kahlua|baileys|sambuca|schnapps|galliano|drambuie|"
              r"chartreuse|benedictine|frangelico|creme de|crème de|midori|absinth|jägermeister|jagermeister|"
              r"grand marnier|maraschino liqueur|ouzo|anis|pernod|chambord|malibu|advocaat|irish cream|goldschlager|"
              r"southern comfort|tia maria|kirschwasser|limoncello|ricard|yukon jack|rumple minze|firewater|hpnotiq"),
    ("биттер", r"bitters"),
]
SPIRIT_RE = [(t, re.compile(p, re.I)) for t, p in SPIRIT_TYPES]


def classify_ingredient(name: str) -> dict:
    key = name.strip().lower()
    if re.search(r"ginger (ale|beer)|root beer|butterbeer|cream soda", key):
        return {"kind": "buy"}
    for t, rx in SPIRIT_RE:
        if rx.search(key):
            generic = t != "ликёр" and not FLAVORED.search(key)
            return {"kind": "alc", "type": t, "generic": generic}
    if BASIC.match(key):
        return {"kind": "basic"}
    return {"kind": "buy"}


async def fetch_cocktails_raw() -> list[dict]:
    if COCKTAILS_CACHE.exists():
        return json.loads(COCKTAILS_CACHE.read_text(encoding="utf-8"))
    drinks = {}
    async with httpx.AsyncClient(timeout=30) as client:
        for ch in string.ascii_lowercase + string.digits:
            r = await client.get("https://www.thecocktaildb.com/api/json/v1/1/search.php", params={"f": ch})
            for d in (r.json().get("drinks") or []):
                drinks[d["idDrink"]] = d
            await asyncio.sleep(0.3)
    raw = list(drinks.values())
    COCKTAILS_CACHE.parent.mkdir(parents=True, exist_ok=True)
    COCKTAILS_CACHE.write_text(json.dumps(raw, ensure_ascii=False), encoding="utf-8")
    return raw


GLASS = {k.lower(): v for k, v in recipes_ru.GLASS.items()}
# вкусовые варианты не заменяются «любой бутылкой этого типа»
FLAVORED = re.compile(r"malibu|apricot|cherry|peach|blackberry|coffee brandy|sloe|vanilla|citron|limon|peppar|kurant|cranberry|raspberry|lime vodka|apple")


def export_cocktails() -> dict:
    raw = asyncio.run(fetch_cocktails_raw())
    out = []
    for d in raw:
        ings = []
        for i in range(1, 16):
            name = (d.get(f"strIngredient{i}") or "").strip()
            if not name:
                continue
            info = classify_ingredient(name)
            ings.append({"en": name, "ru": ING_RU.get(name.lower()) or recipes_ru.ING.get(name.lower()), "m": (d.get(f"strMeasure{i}") or "").strip(), **info})
        out.append({
            "id": d["idDrink"], "n": d["strDrink"], "img": d.get("strDrinkThumb"),
            "cat": recipes_ru.CAT.get(d.get("strCategory"), d.get("strCategory")), "alc": d.get("strAlcoholic"),
            "glass": GLASS.get((d.get("strGlass") or "").lower(), d.get("strGlass")), "how": d.get("strInstructions") or "",
            "ru": recipes_ru.HOW.get(d["idDrink"]) or recipes_ru_more.HOW.get(d["idDrink"]),
            "cl": int(d["idDrink"] in recipes_ru.HOW), "v": d.get("strVideo"),
            "ing": ings,
        })
    out.sort(key=lambda x: x["n"].lower())
    SITE_DATA.mkdir(parents=True, exist_ok=True)
    (SITE_DATA / "cocktails.json").write_text(json.dumps(out, ensure_ascii=False, separators=(",", ":")), encoding="utf-8")
    return {"cocktails": len(out)}


if __name__ == "__main__":
    sys.stdout.reconfigure(encoding="utf-8")
    db.init()
    if "--sync" in sys.argv:
        from . import wolt
        print(asyncio.run(wolt.sync()))
    print(export_catalog(scan=1500))
    if "--no-cocktails" not in sys.argv:
        print(export_cocktails())
