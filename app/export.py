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
import string
import sys
import time

import httpx

from . import config, db

SITE_DATA = config.ROOT / "site" / "data"
COCKTAILS_CACHE = config.ROOT / "data" / "cocktails_raw.json"

# ---------- тип напитка по названию и категории магазина (правила, не ИИ) ----------
TYPE_RULES = [
    ("игристое", r"champagne|шампан|şampan|prosecco|cava\b|cremant|crémant|asti\b|spumante|brut|sparkling|игрист|lambrusco"),
    ("виски", r"whisk|виски|viski|bourbon|scotch|jameson|jack daniel|johnnie walker|chivas|ballantine|jim beam|macallan|glenfiddich|glenlivet|tullamore|bushmills|monkey shoulder|grant's|dewar|famous grouse|teacher's|black label|red label"),
    ("коньяк", r"cognac|коньяк|konyak|brandy|бренди|armagnac|calvados|hennessy|martell|remy martin|rémy|ararat|арарат|grappa|граппа|chacha|чача"),
    ("текила", r"tequila|текила|mezcal|мескаль"),
    ("джин", r"\bgin\b|джин|cin\b|bombay|gordon|beefeater|tanqueray|hendrick|greenall"),
    ("ром", r"\brum\b|\brom\b|\bром\b|bacardi|captain morgan|havana|kraken|malibu"),
    ("водка", r"vodka|водка|vodka|araq|araq|absolut|smirnoff|finlandia|beluga|stolichnaya|grey goose|xan |nemiroff|хортиця|khortytsa|zubrowka|żubrówka|russian standard|tsarskaya|husky|parliament"),
    ("вермут", r"vermouth|вермут|martini|мартини|cinzano|campari|aperol|biter|bitter|биттер"),
    ("ликёр", r"liqueur|ликер|ликёр|likör|liker|baileys|jägermeister|jagermeister|kahlua|amaretto|sambuca|самбука|cointreau|triple sec|limoncello|absinth|абсент|becherovka|nastoyka|настойк|tincture"),
    ("пиво", r"beer|пиво|pivə|piva|\bale\b|lager|stout|porter|cider|сидр|efes|xirdalan|heineken|corona|stella|tuborg|carlsberg|hoegaarden|leffe|guinness|bud\b|miller|paulaner|kozel|baltika"),
    ("вино", r"wine|вино|şərab|serab|sharab|vino|vin\b|merlot|cabernet|saperavi|саперави|chardonnay|sauvignon|pinot|riesling|malbec|shiraz|syrah|tempranillo|madrasa|matrasa|bayan|rkatsiteli|ркацители|rosé|rose\b|rosso|bianco|blanc|rouge|tinto|chianti|bordeaux|rioja|savalan|chabiant|meysari|ivanovka|porto|port\b|sherry|херес|kagor|кагор|pomegranate|nar "),
]
TYPE_RE = [(t, re.compile(p, re.I)) for t, p in TYPE_RULES]
NON_ALC = re.compile(r"non.?alc|alcohol.?free|безалког|0[.,]0\s*%|0\s*%|spritz.?0|energy|cola|water|su\b|juice|сок|cigar|sigaret|tobacco|кальян|hookah|chips|snack|орех|nuts|glass|бокал|stakan|ice\b|лёд|лед\b", re.I)


def drink_type(name: str, category: str) -> str | None:
    text = f"{name} {category}"
    if NON_ALC.search(text):
        return None
    for t, rx in TYPE_RE:  # порядок важен: «игристое» раньше «вина», «вермут» раньше «вина»
        if rx.search(name):
            return t
    for t, rx in TYPE_RE:
        if rx.search(category):
            return t
    return "другое"


def wine_color(name: str) -> str | None:
    n = name.lower()
    if re.search(r"ros[ée]|розов|çəhrayı|pink", n):
        return "розовое"
    if re.search(r"white|blanc|bianco|blanco|белое|ağ |chardonnay|sauvignon|riesling|pinot grigio|rkatsiteli|madrasa ağ|bayan", n):
        return "белое"
    if re.search(r"red|rouge|rosso|tinto|красн|qırmızı|merlot|cabernet|saperavi|malbec|shiraz|syrah|pinot noir|tempranillo|madrasa|matrasa", n):
        return "красное"
    return None


def export_catalog() -> dict:
    with db.session() as c:
        venues = {r["slug"]: r["name"] for r in c.execute("SELECT slug, name FROM venues")}
        offers = db.rows(c.execute(
            "SELECT venue_slug, name, norm_key, category, volume_ml, price_azn, original_price_azn, image_url "
            "FROM offers WHERE price_azn > 0"))
        last = c.execute("SELECT v FROM meta WHERE k='last_sync'").fetchone()

    groups: dict[tuple, dict] = {}
    for o in offers:
        g = groups.setdefault((o["norm_key"], o["volume_ml"]), {"offers": [], "names": {}, "cats": {}, "img": None})
        g["offers"].append(o)
        g["names"][o["name"]] = g["names"].get(o["name"], 0) + 1
        g["cats"][o["category"] or ""] = g["cats"].get(o["category"] or "", 0) + 1
        g["img"] = g["img"] or o["image_url"]

    venue_ids = {slug: i for i, slug in enumerate(sorted(venues))}
    products = []
    for (key, vol), g in groups.items():
        name = max(g["names"], key=g["names"].get)
        cat = max(g["cats"], key=g["cats"].get)
        t = drink_type(name, cat)
        if t is None:
            continue
        prices = sorted(o["price_azn"] for o in g["offers"])
        best = sorted(g["offers"], key=lambda o: o["price_azn"])
        seen, top = set(), []
        for o in best:  # самые дешёвые, по одному предложению на магазин
            if o["venue_slug"] in seen or o["venue_slug"] not in venue_ids:
                continue
            seen.add(o["venue_slug"])
            top.append([venue_ids[o["venue_slug"]], o["price_azn"], o["original_price_azn"]])
            if len(top) == 5:
                break
        p = {"id": hashlib.md5(f"{key}|{vol}".encode()).hexdigest()[:10], "n": name, "t": t, "v": vol, "min": prices[0], "max": prices[-1],
             "avg": round(sum(prices) / len(prices), 2), "c": len(prices), "img": g["img"], "o": top}
        if t == "вино":
            p["wc"] = wine_color(name)
        products.append(p)
    products.sort(key=lambda p: (-p["c"], p["n"]))

    out = {"updated": json.loads(last[0])["at"] if last else int(time.time()),
           "venues": [{"slug": s, "name": venues[s]} for s in sorted(venues)],
           "products": products}
    SITE_DATA.mkdir(parents=True, exist_ok=True)
    (SITE_DATA / "catalog.json").write_text(json.dumps(out, ensure_ascii=False, separators=(",", ":")), encoding="utf-8")
    return {"products": len(products), "venues": len(venues),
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
    for t, rx in SPIRIT_RE:
        if rx.search(key):
            generic = t not in ("ликёр",) or key in ("triple sec", "coffee liqueur", "orange liqueur")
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
            ings.append({"en": name, "ru": ING_RU.get(name.lower()), "m": (d.get(f"strMeasure{i}") or "").strip(), **info})
        out.append({
            "id": d["idDrink"], "n": d["strDrink"], "img": d.get("strDrinkThumb"),
            "cat": d.get("strCategory"), "alc": d.get("strAlcoholic"), "glass": d.get("strGlass"),
            "how": d.get("strInstructions") or "", "how_de": d.get("strInstructionsDE") or "",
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
    print(export_catalog())
    if "--no-cocktails" not in sys.argv:
        print(export_cocktails())
