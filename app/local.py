"""Что сделано или разлито в Азербайджане: по штрихкоду (476 выдают только здесь), по местным маркам и по полке магазина."""
import re

_TR = str.maketrans("əıöüçşğ", "aioucsg")

# марки, которые делают только у нас. Лицензионные (Tuborg, Carlsberg, Efes, Абрау, Хортица, Мороша) сюда нельзя:
# их и привозят, и разливают здесь, поэтому про них верим только штрихкоду
_ANY = re.compile(r"\b(?:[xk]?h?[iy]rdalan|nzs|a?efsana|afsana|efsane|kulice|salyan|savalan|chabiant|m[ae][iy]s[ae]r[iy]|hillside|"
                  r"(?<!genghis )(?<!chingiz )(?:xan|khan)|abs[h]?eron|az ?granata|banquet(?:naya)?|banket(?:naya)?|tovuz|gabala|qabala|qebele|goy ?gol|"
                  r"yelenendorf|helenendorf|agsu|grante|yeddi goz[ae]l|7 gozel|sheki wines|ivanovka|[kqg]aragoz|shirvan|(?<!durso )agh?dam|talistan|rubai|"
                  r"nectarin[ae]|montavell[ei]|marandi|caspian (?:coast|pike)|maiden tower|q[iy]z gal[ae]?a?s[iy]|az[ae]ri|az[ae]rbai?[jy][ac]a?n[iy]?|"
                  r"g[ae]nja|g[ae]n?c[ae]|[kq]arabag?k?h?|khurremi|hayat xo|az ?abrau|abrau 1870|abrau.* sh?eki|gilavar|lumberjack|black jack|brennor|martelli|sharur|serur|"
                  r"mamedoff|samaxi|shamakhi|nar bag[iy]|baku)\b")
# обычные слова: марка только на винной полке
_WINE = re.compile(r"^(?:heritage|1954)\b|\b(?:seaside|bohema|piano|romance|beloved|ch?inar|nazli|serenata|caspea|sevgilim|grand lake|winemaker)\b")
# есть и привозные: без штрихкода про них молчим
LICENSE = re.compile(r"abrau|tuborg|carl?sberg|kronenbo?urg|cronenburg|1664|^blanc|efes|baltika|medoff|morosha|k?h?[xh]?ortits?[ck]?a|xortic|rada|celsius|rasputin", re.I)
# Грузия, Россия и прочие, которых магазины кладут к местным или подписывают чужим штрихкодом
FOREIGN = re.compile(r"mukuzani|pirosmani|marani|iveria|kindzmar|khvanch|alazan|akhashen|tbil|donnafugata|\bponte\b|lunato|aleksandrov|castello(?!.*talistan)|"
                     r"domashnee|badagoni|ranina", re.I)


def _norm(name: str) -> str:
    return " ".join(re.findall(r"[^\W_]+", name.lower().replace("i̇", "i").translate(_TR)))


def by_code(codes) -> bool:
    return any(str(c).startswith("476") for c in codes or ())


def by_brand(name: str, t: str) -> bool:
    n = _norm(name)
    return bool(_ANY.search(n) or (t in ("вино", "игристое") and _WINE.search(n)))


def mark(products: list[dict], shelf: set[str]) -> None:
    """Ставит cc="AZ". shelf: номера карточек, которые большинство магазинов держит на полке местного."""
    line: dict[tuple, set[bool]] = {}  # та же бутылка другого объёма: код 476 у одной говорит и про остальные
    for p in products:
        if p.get("b"):
            line.setdefault((p["g"], p["t"]), set()).add(by_code(p["b"]))
    for p in products:
        if p.get("cc") or FOREIGN.search(p["n"]):
            continue
        same = not p.get("b") and line.get((p["g"], p["t"])) == {True}
        if by_code(p.get("b")) or by_brand(p["n"], p["t"]) or (not LICENSE.search(p["n"]) and (same or p["id"] in shelf)):
            p["cc"] = "AZ"
