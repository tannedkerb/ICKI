"""Склейка дублей: одна бутылка у разных магазинов названа по-разному. Сомневаемся — не клеим."""
import re
import statistics
import unicodedata

from . import classify

MAX_RATIO = 1.5  # группы с такой разницей медианных цен — разные товары

# замены по порядку; строка уже в нижнем регистре, без акцентов, ещё со знаками
_SUBS = [(re.compile(p), r) for p, r in [
    (r"\bk\.\s?s\b\.?", " semisweet "), (r"\bk\.\s?t\b\.?", " semidry "), (r"\b([a-z])\.\s?([a-z])\b\.?", r" \1\2 "),  # сокращения из двух букв
    (r"\(?\b18\s*\+\)?", " "), (r"\b\d{7,}\b", " "),                              # «18+», штрихкоды
    (r"\bd\s?/\s?q\b", " can "), (r"\b(?:s|p|pl|k)\s?/\s?[qw]\b", " "),           # жестяная, стеклянная, пластиковая тара
    (r"\b(?:with|set)?\s*(?:of\s*)?[+&]?\s*\d\s*(?:shot |crystal )?(?:glass(?:es)?|gls?|shots?|stekan|bokal)\b", " giftset "),
    (r"\bgift (?:pack|set)\b", " giftset "), (r"\b(?:with|in a)? ?gift box\b|\bgb\b|\bqutuda?\b", " "),
    (r"\bglass (?:bottle|container)\b", " "),
    (r"\bn(?:o|um)?[.\s№]*7\b|\bold n(?:o)?[.\s]*7\b", " no7 "),
    (r"(?<![\w.,])(\d{1,2})\s*-?\s*(?:y\.?\s?/?\s?o\b|years?(?:[\s-]old)?\b|yrs?\b|il(?:lik)?\b|y\b|yas\b)", r" \1y "),
    (r"\b(\d)\s*(?:stars?|ulduz(?:lu)?)\b", r" \1star "),
    (r"\b(?:semi|medium)[\s-]*sweet\b|\bsemisweet\b|\bkem[\s-]?sirin\b|\byarim ?sirin\b", " semisweet "),
    (r"\b(?:semi|medium)[\s-]*dry\b|\bsemidry\b|\bkem[\s-]?turs\b", " semidry "),
    (r"\bqirmizi\b|\brouge\b|\brosso\b", " red "), (r"\bsirin\b", " sweet "), (r"\bturs\b", " dry "),
    (r"\b(?:un|non?|not)[\s-]*filter(?:ed|less)?\b|\bwithout filter\b|\bfilter(?:less|siz)\b|\bunfiltered\b", " unfiltered "),
    (r"\biron can\b|\b(?:bank|banka|jar|canned|teneke)\b", " can "),
    (r"\bblack currant\b", "blackcurrant"), (r"\bcrystal gold\b", "crystalgold"), (r"\bred ?berry\b", "redberry"),
    (r"\bweiss ?bier(?: style)?\b", "weissbier"), (r"\bx[iy]rdalan ?(\d)", r"xirdalan \1"), (r"\bjohn(?:n)?(?:y|ie) walker\b", "johnnie walker"),
    (r"\bj[ae]germa(?:i|e)?ster\b", "jagermeister"),
]]
_TYPE_WORDS = {
    "виски": "whisky whiskey viski viskisi wshiky whiski scotch blended", "водка": "vodka araq arag votka", "пиво": "beer pivo piva pive lager",
    "джин": "gin cin", "ром": "rum rom", "текила": "tequila tekila", "ликёр": "liqueur liquor likor likyor", "раки": "raki",
    "коньяк": "cognac konyak conyak brandy", "вермут": "vermouth vermut", "вино": "wine sharab serab", "игристое": "wine sparkling champagne sampan",
}
_NOISE = set("ml lt l li lit litr litre liter gr of the a in with imported bottle bottled suse sise box style flavored flavoured sade simple".split())
# слова, которые у бренда ничего не меняют: (бренд, убрать)
_BRAND = [("ballantine", {"finest", "finet", "filled"}), ("jack daniel", {"no7", "tennessee", "black", "old", "label"}), ("jagermeister", {"herbal"}),
          ("chivas", {"regal"}), ("johnnie walker", {"label"}), ("xirdalan", {"original", "filtered", "premium"}), ("jameson", {"irish"}),
          ("olmeca", {"mexico"}), ("absolut", {"original", "blue"}), ("martell", set())]
_AGED = {"виски", "ром", "коньяк"}


def _plain(name: str) -> str:
    s = unicodedata.normalize("NFKD", classify.clean(name).lower().replace("ı", "i").replace("ə", "e"))
    return "".join(ch for ch in s if not unicodedata.combining(ch)).replace("ё", "е")


def tokens(name: str, t: str) -> list[str]:
    s = classify._BARE.sub(" ", classify._VOL.sub(" ", _plain(name)))
    s = re.sub(r"\d+(?:[.,]\d+)?\s*%", " ", s)
    s = re.sub(r"['’`´‘]", "", s)
    for rx, to in _SUBS:
        s = rx.sub(to, s)
    words = re.sub(r"[^\w]+", " ", s).split()
    noise = _NOISE | set(_TYPE_WORDS.get(t, "").split())
    if "giftset" in words:
        noise = noise | {"gift", "set", "pack", "box"}
    out = set()
    for w in words:
        if w in noise or w in ("s", "l"):
            continue
        if t in _AGED and re.fullmatch(r"\d{1,2}", w) and 3 <= int(w) <= 50:
            w += "y"
        if len(w) > 5 and w.endswith("s") and not w.endswith("ss"):
            w = w[:-1]
        out.add(w)
    joined = " ".join(words)
    for brand, drop in _BRAND:
        if brand in joined and len(out - drop) >= 1:
            out -= drop
    return sorted(out)


def _near(a: str, b: str) -> bool:
    """Отличаются одной опечаткой: буква заменена, пропущена или две соседние переставлены."""
    if a == b or abs(len(a) - len(b)) > 1:
        return False
    i = 0
    while i < min(len(a), len(b)) and a[i] == b[i]:
        i += 1
    x, y = a[i:], b[i:]
    if len(a) == len(b):
        return x[1:] == y[1:] or (len(x) > 1 and x[0] == y[1] and x[1] == y[0] and x[2:] == y[2:])
    return x[1:] == y if len(a) > len(b) else x == y[1:]


def spelling(counts: dict[str, int]) -> dict[str, str]:
    """Редкое слово в одну опечатку от частого -> частое."""
    common = [w for w, n in counts.items() if n >= 15 and len(w) >= 6 and w.isalpha()]
    by: dict[str, list[str]] = {}
    for w in common:
        by.setdefault(w[:2], []).append(w)
    fix = {}
    for w, n in counts.items():
        if n > 3 or len(w) < 6 or not w.isalpha():
            continue
        near = [c for c in by.get(w[:2], []) if counts[c] >= 10 * n and _near(w, c)]
        if len(near) == 1:
            fix[w] = near[0]
    return fix


def _median(g: dict) -> float:
    return statistics.median(o["price_azn"] for o in g["offers"])


def _same(a: dict, b: dict) -> bool:
    ma, mb = _median(a), _median(b)
    if max(ma, mb) > MAX_RATIO * min(ma, mb):
        return False
    pa = {o["venue_slug"]: o["price_azn"] for o in a["offers"]}
    both = [(pa[o["venue_slug"]], o["price_azn"]) for o in b["offers"] if o["venue_slug"] in pa]
    diff = sum(max(x, y) > 1.12 * min(x, y) for x, y in both)
    # два магазина и больше продают обе под разными ценами — значит, это разные товары
    return not (diff >= 2 and diff * 2 > len(both))


def merge(groups: dict[tuple, dict]) -> list[dict]:
    """groups: {(старый ключ, объём): {offers, t}} -> список {key, vol, offers, t, old: [(ключ, объём)]}."""
    toks, counts = {}, {}
    for k, g in groups.items():
        t = max(g["t"], key=g["t"].get)
        toks[k] = (t, tokens(g["offers"][0]["name"], t))
        for w in toks[k][1]:
            counts[w] = counts.get(w, 0) + len(g["offers"])
    fix = spelling(counts)
    buckets: dict[tuple, list[tuple]] = {}
    for k, (t, ws) in toks.items():
        ws = sorted({fix.get(w, w) for w in ws})
        # без объёма не клеим; от названия ничего не осталось — тоже
        b = (t, " ".join(ws), k[1]) if k[1] and any(len(w) > 2 for w in ws) else ("=", k[0], k[1])
        buckets.setdefault(b, []).append(k)
    out = []
    for b, ks in buckets.items():
        ks.sort(key=lambda k: (-len(groups[k]["offers"]), k[0]))
        cluster: list[dict] = []
        for k in ks:
            g = groups[k]
            for c in cluster:
                if _same(c, g):
                    c["offers"] = c["offers"] + g["offers"]
                    for t, n in g["t"].items():
                        c["t"][t] = c["t"].get(t, 0) + n
                    c["old"].append(k)
                    break
            else:
                cluster.append({"key": k[0], "vol": k[1], "offers": list(g["offers"]), "t": dict(g["t"]), "old": [k], "line": b[1]})
        for i, c in enumerate(cluster):
            if len(c["old"]) > 1 and i == 0:
                c["key"] = "~" + b[0] + " " + b[1]  # ключ не зависит от того, у кого сколько магазинов сегодня
            out.append(c)
    return out


_UGLY = re.compile(r"\b\w{1,2}/q\b|\d{7,}|18\s*\+|^gift|\blt\b|\d{1,2}gl\b|imported|[\d]{3}ML\b|\dLT\b", re.I)


def best_name(names: dict[str, int]) -> str:
    """Самое частое и чистое название (без штрихкодов и «S/Q»)."""
    return max(names, key=lambda n: (not _UGLY.search(n), names[n], len(n) if len(n) < 45 else -len(n)))
