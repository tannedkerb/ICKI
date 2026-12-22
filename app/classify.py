"""Правила (без ИИ): что за напиток, какой объём, какая страна и какие названия — один и тот же товар."""
import re
import unicodedata

# 1) слова, которые прямо называют тип; 2) типы по категории магазина; 3) бренды и сорта
_WORDS = [
    ("коньяк", r"grappa|граппа"),  # раньше игристого: бывает граппа из просекко
    ("вермут", r"vermouth|vermut|вермут"),
    ("ликёр", r"liqueurs?|ликер|ликёр|lik[oö]r|nastoy\w*|настойк\w*|tincture|sambuca|самбука|limoncello|absinthe?|absin|абсент|amaretto|triple sec|schnapps"),
    ("раки", r"rak[iı]|ouzo"),
    ("игристое", r"champagne|шампанское|şampan|prosecco|proseco|cremant|spumante|lambrusco|sparkling|cava|(?<!barbera d')asti|brut(?!\s+ipa)|martini ros[eé] extra dry"),
    ("виски", r"whiske?y|viskisi|виски|viski|bourbon|scotch|single malt|kavalan|tamnavulin"),
    ("коньяк", r"cognac|коньяк|konyak|conyak|brandy|бренди|armagnac|calvados|grappa|граппа|chacha|чача"),
    ("текила", r"tequila|текила|mezcal|мескаль"),
    ("джин", r"gin|джин"),
    ("ром", r"rum|ром"),
    ("водка", r"vodka|водка|araq"),
    ("пиво", r"beer|пиво|piv[əae]|ale|lager|stout|porter|cider|сидр|weiss?bier|\w*bier|ipa"),
    ("другое", r"sake|choya|umeshu|soju"),  # японское и корейское лежит в «винах»
    ("вино", r"wine|вино|şərab|sharab|sherab"),
]
_CATS = [
    ("вермут", r"vermu|martini|biter\b|^bitter"),
    ("раки", r"^rak[iı]|\braki"),
    ("игристое", r"champ|prosec|sparkl|prossec"),
    ("ликёр", r"liqu?e?[uo]r|lik[oö]r|liqör|licor|l[iİ]queur|nastoy|absin|schnapp|sambuca|balsam"),
    ("виски", r"whisk|viski"),
    ("коньяк", r"cogna|conyak|konyak|brandy|grappa|chacha|^caca|armagnac"),
    ("текила", r"tek[iİ]la|tequila"),
    ("джин", r"^gin\b|\bgins?\b|^ginnings|^genie|^demons"),
    ("ром", r"^rum|^rom$|^roma$|^romans"),
    ("водка", r"vodka|^araq"),
    ("пиво", r"beer|piv[əa]"),
    ("вино", r"\bwines?\b|şərab"),
]
_BRANDS = [
    ("вермут", r"martini|cinzano|campari|aperol|lillet|dubonnet|luxardo bitter|bitter truth"),
    ("ликёр", r"baileys|j[aä]germeister|kahlua|cointreau|becherovka|sheridan\w*|passoa|midori|malibu|batida|grand marnier|de kuyper|bols|galliano|frangelico|fruit harmony"),
    ("раки", r"yeni rak[iı]|tekirdag|efe rak[iı]|gobek|beylerbeyi"),
    ("игристое", r"dom perignon|moet|moët|veuve clicquot|mumm|asti|brut|freixenet"),
    ("виски", r"jameson|jack daniel\w*|johnn?ie walker|chivas|ballantine\w*|jim beam|macallan|glen\w+|tullamore|bushmills|monkey shoulder|grant'?s|dewar'?s|famous grouse|teacher'?s|black label|red label|wild turkey|dalmore|talisker|lagavulin|ardbeg|laphroaig|bowmore"),
    ("коньяк", r"hennessy|martell|remy martin|rémy martin|ararat|арарат|courvoisier|camus|metaxa|torres 1\d"),
    ("текила", r"sierra|olmeca|jose cuervo|patron|agavita|don julio|sauza|espolon|clase azul"),
    ("джин", r"bombay|gordon'?s|beefeater|tanqueray|hendrick'?s|greenall'?s|malfy|roku"),
    ("ром", r"bacardi|captain morgan|havana club|kraken|diplomatico|zacapa"),
    ("водка", r"absolut|smirnoff|finlandia|beluga|stolichnaya|grey goose|nemiroff|khortytsa|хортиця|zubrowka|żubrówka|russian standard|tsarskaya|husky|xan premium|arkhangelskaya|green mark|bulbash|belenkaya"),
    ("пиво", r"efes|x[ıi]rdalan|khirdalan|heineken|corona extra|stella artois|tuborg|carlsberg|hoegaarden|leffe|guinness|miller|paulaner|kozel|baltika|bitburger|erdinger|weihenstephaner\w*|krusovice"),
    ("вино", r"merlot|cabernet|saperavi|chardonnay|sauvignon|pinot (?:noir|grigio|gris)|riesling|malbec|shiraz|syrah|tempranillo|madrasa|matrasa|rkatsiteli|chianti|bordeaux|rioja|barolo|savalan|chabiant|meysari|ivanovka|kagor|кагор|sherry|херес|kindzmarauli|khvanchkara"),
]
WORDS = [(t, re.compile(rf"(?<!\w)(?:{p})(?!\w)", re.I)) for t, p in _WORDS]
CATS = [(t, re.compile(p, re.I)) for t, p in _CATS]
BRANDS = [(t, re.compile(rf"(?<!\w)(?:{p})(?!\w)", re.I)) for t, p in _BRANDS]
ALC_CAT = re.compile(r"alcohol(?!.*(?:non|free))|spirit|exclusive|brand|limited|discount|miniature|new items|aperitif|sake|gift", re.I)
FOOD_CAT = re.compile(r"cookie|snack|appeti|soft drink|cold drink|cool drink|hot drink|^drinks$|sea prod|syrup|fries|sukhari|meze|fried|meal|sauce|"
                      r"sausage|cigar|siqar|smoke|terea|gum\b|grocer|fruit|convenience|storage|energy|water|juice|nitro|tobacco|fouggers|qoruyu|burial|"
                      r"pie special|fresheners|cook\b|combo menu|participated|contribut|chips|nuts|glass|accessor|beer (?:app|snack|set)", re.I)
NON_ALC = re.compile(r"non.?alc|alcohol.?free|alkoqolsuz|безалк|(?<![\d.,])0(?:[.,]0+)?\s*%|(?<![\w.,])0[.,]0(?![\d\w])|\bzero\b", re.I)
SOFT = re.compile(r"\b(?:energy|cola|pepsi|sprite|fanta|fuse tea|red bull|water|su|juice|сок|cigars?|sigaret|tobacco|hookah|chips|lays|doritos|snacks?|"
                  r"nuts?|peanuts?|pistachio\w*|cheese|sausages?|meat|chicken|fish|olives?|plastic|cup|glass(?:es)?|opener|corkscrew|"
                  r"ice|lemon|syrup|tonic|soda|durex|lighter|бокал\w*|лёд|goblet|sukhari|grenki|crackers?|nuggets|fries|pizza|burger)\b", re.I)


# посуда, детское «шампанское», баллончики, освежители и вафли, которые магазины кладут к вину и пиву
NOT_DRINK = re.compile(r"^plastic (?:cup|mug|glass)|\bspiegelau\b|\briedel\b|children|\bdetsk|детск|\buşaq|^nitro\b|per bag|\bglade\b|freshener|təravətləndirici|\bwaffles?\b|\btadim\b|assorted sherry|\bdish rack\b|multivitamin", re.I)


def drink_type(name: str, category: str) -> str | None:
    if NOT_DRINK.search(name) or NON_ALC.search(name) or re.search(r"non.?alc|alcohol.?free", category, re.I):
        return None
    if FOOD_CAT.search(category):
        return None
    cat = next((t for t, rx in CATS if rx.search(category.strip())), None)
    word = next((t for t, rx in WORDS if rx.search(name)), None)
    brand = next((t for t, rx in BRANDS if rx.search(name)), None)
    if SOFT.search(name) and not word and not brand and parse_volume(name) is None:
        return None
    if word and brand and word != brand and word in ("пиво", "вино") and cat == brand:
        return brand
    if word or cat or brand:
        # бренд ликёра/вермута точнее категории «BAR»/«WHISKEY», коньячный дом точнее полки «WINE»; иначе магазин знает лучше
        return word or (brand if brand in ("вермут", "ликёр") or (brand == "коньяк" and cat == "вино") else None) or cat or brand
    if SOFT.search(name):
        return None
    if ALC_CAT.search(category) and parse_volume(name):
        return "другое"
    return None


# ---------- объём ----------
_VOL = re.compile(r"(\d+(?:[.,]\d+)?)\s*(ml|мл|l|л|lt|ltr|litr|litre|liter|cl|gr?)\b\.?", re.I)
_BARE = re.compile(r"(?<![\d.,])(0[.,]\d{1,3}|[12][.,][05])(?![\d%.,]|\s*%)")


def parse_volume(text: str) -> int | None:
    text = re.sub(r"(?<![\d.,])0 (\d{1,2})\s*(lt?)\b", r"0.\1\2", text, flags=re.I)  # «0 5lt» — это 0,5 л
    m = _VOL.search(text)
    if m:
        n, u = float(m.group(1).replace(",", ".")), m.group(2).lower()
        if u in ("g", "gr"):
            return None
        ml = n * 10 if u == "cl" else n if u in ("ml", "мл") and n >= 10 else n * 1000
    else:
        m = _BARE.search(text)
        if not m:
            return None
        ml = float(m.group(1).replace(",", ".")) * 1000
    ml = int(round(ml))
    return ml if 20 <= ml <= 10000 else None


def parse_abv(text: str) -> float | None:
    m = re.search(r"(?<![\d.,])(\d{1,2}(?:[.,]\d)?)\s*%", text)
    v = float(m.group(1).replace(",", ".")) if m else None
    return v if v and 2 <= v <= 80 else None


# ---------- чистое название, страна, ключ ----------
_FLAG = re.compile("[\U0001F1E6-\U0001F1FF]{2}")
_JUNK = re.compile("[\U0001F000-\U0001FAFF\U000E0000-\U000E007F☀-➿️‍®™*]")


def flag(name: str) -> str | None:
    m = _FLAG.search(name)
    return "".join(chr(ord(ch) - 0x1F1E6 + 65) for ch in m.group()) if m else None


def clean(name: str) -> str:
    s = _JUNK.sub(" ", name)
    s = re.sub(r"\(\s*\)", "", s)
    s = re.sub(r"\s+", " ", s).strip(" -–,;")
    if len(s) > 5 and s.upper() == s:
        s = re.sub(r"[^\W\d_]+(?:'[^\W\d_]+)?", lambda m: m.group() if len(m.group()) <= 2 else m.group().capitalize(), s)
    return s or name


_NOISE = {
    "виски": "whisky whiskey viski viskisi scotch blended", "водка": "vodka araq", "пиво": "beer pivo piva bottle", "джин": "gin",
    "ром": "rum", "текила": "tequila", "ликёр": "liqueur liquor likor", "коньяк": "cognac konyak brandy", "вермут": "vermouth vermut",
    "вино": "wine", "игристое": "wine sparkling",
}


def key(name: str, t: str) -> str:
    s = unicodedata.normalize("NFKD", clean(name).lower().replace("ı", "i").replace("ə", "e"))
    s = "".join(ch for ch in s if not unicodedata.combining(ch))
    s = _VOL.sub(" ", s)
    s = _BARE.sub(" ", s)
    s = re.sub(r"\d+(?:[.,]\d+)?\s*%", " ", s)
    s = re.sub(r"\b(\d+)\s*(?:y\.?/?o\.?|years?(?: old)?|yrs?|y|yas|лет)\b", r"\1y", s)
    s = re.sub(r"['’`´]", "", s)
    s = re.sub(r"[^\w]+", " ", s)
    noise = set(_NOISE.get(t, "").split()) | {"ml", "lt", "l"}
    toks = sorted({w for w in s.split() if w not in noise})
    return " ".join(toks) or s.strip()
