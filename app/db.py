"""Общая база SQLite: её используют бот, веб-страница и навык Claude (через API)."""
import json
import re
import sqlite3
import time
from contextlib import contextmanager

from . import config

SCHEMA = """
CREATE TABLE IF NOT EXISTS users (
    id INTEGER PRIMARY KEY,           -- Telegram user id
    name TEXT,
    weekly_limit REAL,                -- лимит стандартных порций в неделю (NULL = без лимита)
    created_at INTEGER
);
CREATE TABLE IF NOT EXISTS bar_items (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    user_id INTEGER NOT NULL,
    name TEXT NOT NULL,
    category TEXT,                    -- виски, вино, джин...
    volume_ml INTEGER,
    abv REAL,
    level TEXT DEFAULT 'full',        -- full | half | low | empty
    notes TEXT,
    added_at INTEGER
);
CREATE TABLE IF NOT EXISTS tastings (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    user_id INTEGER NOT NULL,
    name TEXT NOT NULL,
    category TEXT,
    rating INTEGER,                   -- 1..10
    notes TEXT,
    price_azn REAL,
    place TEXT,
    created_at INTEGER
);
CREATE TABLE IF NOT EXISTS drinks (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    user_id INTEGER NOT NULL,
    name TEXT,
    volume_ml REAL,
    abv REAL,
    units REAL,                       -- стандартные порции (10 г чистого спирта)
    created_at INTEGER
);
CREATE TABLE IF NOT EXISTS chat_history (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    user_id INTEGER NOT NULL,
    role TEXT NOT NULL,
    content TEXT NOT NULL,
    created_at INTEGER
);
CREATE TABLE IF NOT EXISTS venues (
    slug TEXT PRIMARY KEY,
    name TEXT,
    address TEXT,
    rating REAL,
    updated_at INTEGER
);
CREATE TABLE IF NOT EXISTS offers (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    source TEXT NOT NULL,             -- wolt
    venue_slug TEXT NOT NULL,
    item_id TEXT NOT NULL,
    name TEXT NOT NULL,
    norm_key TEXT NOT NULL,           -- нормализованное имя без объёма, для группировки
    category TEXT,
    volume_ml INTEGER,
    price_azn REAL NOT NULL,
    original_price_azn REAL,
    seen_at INTEGER,
    UNIQUE (source, venue_slug, item_id)
);
CREATE INDEX IF NOT EXISTS offers_key ON offers(norm_key);
CREATE TABLE IF NOT EXISTS price_history (
    norm_key TEXT NOT NULL,
    volume_ml INTEGER,
    day TEXT NOT NULL,
    min_price REAL, avg_price REAL, max_price REAL, n_offers INTEGER,
    PRIMARY KEY (norm_key, volume_ml, day)
);
CREATE TABLE IF NOT EXISTS meta (k TEXT PRIMARY KEY, v TEXT);
CREATE TABLE IF NOT EXISTS photos (url TEXT PRIMARY KEY, box TEXT, at INTEGER);  -- рамка бутылки на белом фоне или null
CREATE TABLE IF NOT EXISTS food (                                               -- где утром подают хаш
    slug TEXT PRIMARY KEY, name TEXT, dish TEXT, price REAL, rating REAL,
    lat REAL, lon REAL, address TEXT, hours TEXT, seen_at INTEGER, info_at INTEGER
);
"""


def connect() -> sqlite3.Connection:
    config.DB_PATH.parent.mkdir(parents=True, exist_ok=True)
    conn = sqlite3.connect(config.DB_PATH, timeout=30)
    conn.row_factory = sqlite3.Row
    conn.execute("PRAGMA journal_mode=WAL")
    conn.execute("PRAGMA foreign_keys=ON")
    return conn


@contextmanager
def session():
    conn = connect()
    try:
        yield conn
        conn.commit()
    finally:
        conn.close()


def init() -> None:
    with session() as c:
        c.executescript(SCHEMA)
        cols = {r[1] for r in c.execute("PRAGMA table_info(offers)")}
        if "image_url" not in cols:  # миграция: фото товаров
            c.execute("ALTER TABLE offers ADD COLUMN image_url TEXT")
        if "gtin" not in cols:  # миграция: штрихкоды
            c.execute("ALTER TABLE offers ADD COLUMN gtin TEXT")
        vcols = {r[1] for r in c.execute("PRAGMA table_info(venues)")}
        for col in ("lat REAL", "lon REAL", "hours TEXT", "info_at INTEGER", "branches TEXT"):  # миграция: где магазин и когда открыт
            if col.split()[0] not in vcols:
                c.execute(f"ALTER TABLE venues ADD COLUMN {col}")


def now() -> int:
    return int(time.time())


def rows(cur) -> list[dict]:
    return [dict(r) for r in cur.fetchall()]


# ---------- нормализация названий товаров ----------

_VOL_RE = re.compile(r"(\d+(?:[.,]\d+)?)\s*(ml|мл|l|л|lt|litr|litre|liter|cl)\b", re.I)


def parse_volume_ml(text: str) -> int | None:
    m = _VOL_RE.search(text or "")
    if not m:
        return None
    num = float(m.group(1).replace(",", "."))
    unit = m.group(2).lower()
    if unit in ("ml", "мл"):
        ml = num
    elif unit == "cl":
        ml = num * 10
    else:
        ml = num * 1000
    return int(round(ml)) if 20 <= ml <= 10000 else None


def norm_key(name: str) -> str:
    s = _VOL_RE.sub(" ", name.lower())
    s = re.sub(r"\d+(?:[.,]\d+)?\s*%", " ", s)  # крепость
    s = re.sub(r"[^\w\s]", " ", s, flags=re.UNICODE)
    s = re.sub(r"\s+", " ", s).strip()
    return s


# ---------- пользователи ----------

def ensure_user(user_id: int, name: str | None = None) -> None:
    with session() as c:
        c.execute(
            "INSERT INTO users(id, name, created_at) VALUES(?,?,?) "
            "ON CONFLICT(id) DO UPDATE SET name=COALESCE(excluded.name, users.name)",
            (user_id, name, now()),
        )


# ---------- бар ----------

def bar_list(user_id: int) -> list[dict]:
    with session() as c:
        return rows(c.execute(
            "SELECT * FROM bar_items WHERE user_id=? ORDER BY level='empty', category, name", (user_id,)))


def bar_add(user_id: int, name: str, category: str | None = None, volume_ml: int | None = None,
            abv: float | None = None, level: str = "full", notes: str | None = None) -> dict:
    with session() as c:
        cur = c.execute(
            "INSERT INTO bar_items(user_id,name,category,volume_ml,abv,level,notes,added_at) VALUES(?,?,?,?,?,?,?,?)",
            (user_id, name, category, volume_ml, abv, level or "full", notes, now()))
        return dict(c.execute("SELECT * FROM bar_items WHERE id=?", (cur.lastrowid,)).fetchone())


def bar_update(user_id: int, item_id: int, **fields) -> dict | None:
    allowed = {k: v for k, v in fields.items() if k in {"name", "category", "volume_ml", "abv", "level", "notes"}}
    with session() as c:
        if allowed:
            sets = ", ".join(f"{k}=?" for k in allowed)
            c.execute(f"UPDATE bar_items SET {sets} WHERE id=? AND user_id=?", (*allowed.values(), item_id, user_id))
        r = c.execute("SELECT * FROM bar_items WHERE id=? AND user_id=?", (item_id, user_id)).fetchone()
        return dict(r) if r else None


def bar_delete(user_id: int, item_id: int) -> bool:
    with session() as c:
        return c.execute("DELETE FROM bar_items WHERE id=? AND user_id=?", (item_id, user_id)).rowcount > 0


# ---------- дегустации ----------

def tasting_add(user_id: int, name: str, rating: int | None = None, category: str | None = None,
                notes: str | None = None, price_azn: float | None = None, place: str | None = None) -> dict:
    with session() as c:
        cur = c.execute(
            "INSERT INTO tastings(user_id,name,category,rating,notes,price_azn,place,created_at) VALUES(?,?,?,?,?,?,?,?)",
            (user_id, name, category, rating, notes, price_azn, place, now()))
        return dict(c.execute("SELECT * FROM tastings WHERE id=?", (cur.lastrowid,)).fetchone())


def tasting_list(user_id: int, query: str | None = None, limit: int = 100) -> list[dict]:
    with session() as c:
        if query:
            q = f"%{query.lower()}%"
            return rows(c.execute(
                "SELECT * FROM tastings WHERE user_id=? AND (lower(name) LIKE ? OR lower(coalesce(category,'')) LIKE ? "
                "OR lower(coalesce(notes,'')) LIKE ?) ORDER BY created_at DESC LIMIT ?",
                (user_id, q, q, q, limit)))
        return rows(c.execute(
            "SELECT * FROM tastings WHERE user_id=? ORDER BY created_at DESC LIMIT ?", (user_id, limit)))


def tasting_delete(user_id: int, tid: int) -> bool:
    with session() as c:
        return c.execute("DELETE FROM tastings WHERE id=? AND user_id=?", (tid, user_id)).rowcount > 0


# ---------- счётчик ----------

def units_for(volume_ml: float, abv: float) -> float:
    """Стандартная порция = 10 г чистого спирта (плотность спирта 0.789 г/мл)."""
    return round(volume_ml * (abv / 100) * 0.789 / 10, 2)


def drink_add(user_id: int, name: str, volume_ml: float, abv: float) -> dict:
    u = units_for(volume_ml, abv)
    with session() as c:
        cur = c.execute(
            "INSERT INTO drinks(user_id,name,volume_ml,abv,units,created_at) VALUES(?,?,?,?,?,?)",
            (user_id, name, volume_ml, abv, u, now()))
        return dict(c.execute("SELECT * FROM drinks WHERE id=?", (cur.lastrowid,)).fetchone())


def drink_delete(user_id: int, did: int) -> bool:
    with session() as c:
        return c.execute("DELETE FROM drinks WHERE id=? AND user_id=?", (did, user_id)).rowcount > 0


def drink_stats(user_id: int) -> dict:
    t = now()
    with session() as c:
        def total(sec):
            return c.execute("SELECT coalesce(sum(units),0) FROM drinks WHERE user_id=? AND created_at>=?",
                             (user_id, t - sec)).fetchone()[0]
        limit = c.execute("SELECT weekly_limit FROM users WHERE id=?", (user_id,)).fetchone()
        days = c.execute(
            "SELECT count(DISTINCT date(created_at,'unixepoch','+4 hours')) FROM drinks WHERE user_id=? AND created_at>=?",
            (user_id, t - 7 * 86400)).fetchone()[0]
        recent = rows(c.execute("SELECT * FROM drinks WHERE user_id=? ORDER BY created_at DESC LIMIT 30", (user_id,)))
        return {
            "units_24h": round(total(86400), 2),
            "units_7d": round(total(7 * 86400), 2),
            "units_30d": round(total(30 * 86400), 2),
            "drinking_days_7d": days,
            "weekly_limit": limit[0] if limit else None,
            "recent": recent,
        }


def set_weekly_limit(user_id: int, limit: float | None) -> None:
    with session() as c:
        c.execute("UPDATE users SET weekly_limit=? WHERE id=?", (limit, user_id))


# ---------- история чата ----------

def history_get(user_id: int, limit: int = 16) -> list[dict]:
    with session() as c:
        r = rows(c.execute(
            "SELECT role, content FROM chat_history WHERE user_id=? ORDER BY id DESC LIMIT ?", (user_id, limit)))
    r.reverse()
    while r and r[0]["role"] != "user":  # история должна начинаться с сообщения пользователя
        r.pop(0)
    return r


def history_add(user_id: int, role: str, content: str) -> None:
    with session() as c:
        c.execute("INSERT INTO chat_history(user_id,role,content,created_at) VALUES(?,?,?,?)",
                  (user_id, role, content, now()))


def history_clear(user_id: int) -> None:
    with session() as c:
        c.execute("DELETE FROM chat_history WHERE user_id=?", (user_id,))


# ---------- цены ----------

def price_search(query: str, limit: int = 10, category: str | None = None) -> list[dict]:
    """Ищет товар во всех каталогах и возвращает мин/сред/макс цену по каждой позиции+объёму."""
    words = [w for w in norm_key(query).split() if w]
    if not words:
        return []
    where = " AND ".join("(norm_key LIKE ? OR lower(name) LIKE ?)" for _ in words)
    params: list = []
    for w in words:
        params += [f"%{w}%", f"%{w}%"]
    if category:
        where += " AND lower(coalesce(category,'')) LIKE ?"
        params.append(f"%{category.lower()}%")
    with session() as c:
        groups = rows(c.execute(
            f"""SELECT norm_key, volume_ml, min(name) AS name, min(category) AS category,
                       min(price_azn) AS min_price, round(avg(price_azn),2) AS avg_price,
                       max(price_azn) AS max_price, count(*) AS n_offers
                FROM offers WHERE {where}
                GROUP BY norm_key, volume_ml ORDER BY n_offers DESC, min_price LIMIT ?""",
            (*params, limit)))
        for g in groups:
            g["cheapest"] = rows(c.execute(
                """SELECT o.price_azn, o.original_price_azn, o.venue_slug, coalesce(v.name, o.venue_slug) AS venue,
                          'https://wolt.com/az/aze/baku/venue/' || o.venue_slug AS url
                   FROM offers o LEFT JOIN venues v ON v.slug=o.venue_slug
                   WHERE o.norm_key=? AND coalesce(o.volume_ml,-1)=coalesce(?,-1)
                   ORDER BY o.price_azn LIMIT 3""",
                (g["norm_key"], g["volume_ml"])))
    return groups


def catalog_stats() -> dict:
    with session() as c:
        n = c.execute("SELECT count(*), count(DISTINCT venue_slug), count(DISTINCT norm_key) FROM offers").fetchone()
        last = c.execute("SELECT v FROM meta WHERE k='last_sync'").fetchone()
        cats = rows(c.execute(
            "SELECT category, count(*) AS n, round(avg(price_azn),2) AS avg_price FROM offers "
            "GROUP BY category ORDER BY n DESC LIMIT 25"))
    return {"offers": n[0], "venues": n[1], "products": n[2],
            "last_sync": json.loads(last[0]) if last else None, "top_categories": cats}
