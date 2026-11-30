"""HTTP API + веб-страница (Telegram Mini App). Та же база, что и у бота."""
import base64
import hashlib
import hmac
import json
import time
from urllib.parse import parse_qsl

from fastapi import Depends, FastAPI, Header, HTTPException
from fastapi.responses import RedirectResponse
from fastapi.staticfiles import StaticFiles
from pydantic import BaseModel

from . import agent, config, db

app = FastAPI(title="Alco agent")


def _check_init_data(init_data: str) -> dict:
    """Проверка подписи Telegram WebApp initData (https://core.telegram.org/bots/webapps)."""
    pairs = dict(parse_qsl(init_data, keep_blank_values=True))
    received = pairs.pop("hash", "")
    check = "\n".join(f"{k}={v}" for k, v in sorted(pairs.items()))
    secret = hmac.new(b"WebAppData", config.TELEGRAM_BOT_TOKEN.encode(), hashlib.sha256).digest()
    calc = hmac.new(secret, check.encode(), hashlib.sha256).hexdigest()
    if not received or not hmac.compare_digest(calc, received):
        raise HTTPException(401, "bad initData")
    if time.time() - int(pairs.get("auth_date", "0")) > 7 * 86400:
        raise HTTPException(401, "initData expired")
    return json.loads(pairs.get("user", "{}"))


def current_user(x_telegram_init_data: str | None = Header(None),
                 x_api_token: str | None = Header(None)) -> int:
    if x_telegram_init_data and config.TELEGRAM_BOT_TOKEN:
        u = _check_init_data(x_telegram_init_data)
        uid = int(u["id"])
        if uid not in config.ALLOWED_USER_IDS:
            raise HTTPException(403, "not allowed")
        db.ensure_user(uid, " ".join(filter(None, [u.get("first_name"), u.get("last_name")])) or None)
        return uid
    if x_api_token:
        if not config.API_TOKEN or not hmac.compare_digest(x_api_token, config.API_TOKEN):
            raise HTTPException(401, "bad api token")
        if not config.OWNER_USER_ID:
            raise HTTPException(500, "OWNER_USER_ID не задан")
        db.ensure_user(config.OWNER_USER_ID)
        return config.OWNER_USER_ID
    if config.DEV_USER_ID:
        db.ensure_user(config.DEV_USER_ID, "dev")
        return config.DEV_USER_ID
    raise HTTPException(401, "Откройте страницу из Telegram")


User = Depends(current_user)


# ---------- бар ----------
class BarIn(BaseModel):
    name: str
    category: str | None = None
    volume_ml: int | None = None
    abv: float | None = None
    level: str = "full"
    notes: str | None = None


class BarPatch(BaseModel):
    name: str | None = None
    category: str | None = None
    volume_ml: int | None = None
    abv: float | None = None
    level: str | None = None
    notes: str | None = None


@app.get("/api/bar")
def bar_list(uid: int = User):
    return db.bar_list(uid)


@app.post("/api/bar")
def bar_add(item: BarIn, uid: int = User):
    return db.bar_add(uid, **item.model_dump())


@app.patch("/api/bar/{item_id}")
def bar_patch(item_id: int, p: BarPatch, uid: int = User):
    r = db.bar_update(uid, item_id, **p.model_dump(exclude_none=True))
    if not r:
        raise HTTPException(404)
    return r


@app.delete("/api/bar/{item_id}")
def bar_delete(item_id: int, uid: int = User):
    return {"deleted": db.bar_delete(uid, item_id)}


# ---------- дневник ----------
class TastingIn(BaseModel):
    name: str
    rating: int | None = None
    category: str | None = None
    notes: str | None = None
    price_azn: float | None = None
    place: str | None = None


@app.get("/api/tastings")
def tastings(q: str | None = None, uid: int = User):
    return db.tasting_list(uid, q)


@app.post("/api/tastings")
def tasting_add(t: TastingIn, uid: int = User):
    return db.tasting_add(uid, **t.model_dump())


@app.delete("/api/tastings/{tid}")
def tasting_delete(tid: int, uid: int = User):
    return {"deleted": db.tasting_delete(uid, tid)}


# ---------- счётчик ----------
class DrinkIn(BaseModel):
    name: str
    volume_ml: float
    abv: float


class LimitIn(BaseModel):
    limit: float | None = None


@app.get("/api/drinks")
def drinks(uid: int = User):
    return db.drink_stats(uid)


@app.post("/api/drinks")
def drink_add(d: DrinkIn, uid: int = User):
    return db.drink_add(uid, d.name, d.volume_ml, d.abv)


@app.delete("/api/drinks/{did}")
def drink_delete(did: int, uid: int = User):
    return {"deleted": db.drink_delete(uid, did)}


@app.put("/api/limit")
def set_limit(body: LimitIn, uid: int = User):
    db.set_weekly_limit(uid, body.limit)
    return {"ok": True}


# ---------- цены ----------
@app.get("/api/prices")
def prices(q: str, category: str | None = None, limit: int = 20, uid: int = User):
    return db.price_search(q, limit=min(limit, 50), category=category)


@app.get("/api/catalog")
def catalog(uid: int = User):
    return db.catalog_stats()


# ---------- чат с агентом ----------
class ChatIn(BaseModel):
    text: str = ""
    image_base64: str | None = None
    image_type: str = "image/jpeg"


@app.post("/api/chat")
async def chat(body: ChatIn, uid: int = User):
    image = (base64.b64decode(body.image_base64), body.image_type) if body.image_base64 else None
    return {"reply": await agent.ask(uid, body.text, image)}


@app.get("/api/history")
def history(uid: int = User):
    return db.history_get(uid, limit=40)


@app.delete("/api/history")
def history_clear(uid: int = User):
    db.history_clear(uid)
    return {"ok": True}


@app.get("/")
def root():
    return RedirectResponse("/app/")


app.mount("/app", StaticFiles(directory=str(config.ROOT / "webapp"), html=True), name="webapp")
