"""Какие фото сняты на белом фоне и где на них бутылка: только такие можно ровно поставить на полку у Игоря.

Каждое фото смотрим один раз, ответ хранится в базе. Без Pillow сбор цен работает как раньше.
"""
import asyncio
import io
import json
import logging

import httpx

from . import db

log = logging.getLogger("photos")
UA = {"User-Agent": "Mozilla/5.0"}


def small(url: str) -> str:
    host = url.split("/")[2]
    return url + "?w=160" if host.endswith("wolt.com") else url


def box(data: bytes) -> list[int] | None:
    """Рамка бутылки в процентах [слева, сверху, справа, снизу] и ширина фото в процентах от высоты; None, если фон не белый."""
    from PIL import Image, ImageFilter
    im = Image.open(io.BytesIO(data))
    im.draft("RGB", (320, 320))
    im.thumbnail((200, 200))
    im = im.convert("RGBA")
    white = Image.new("RGBA", im.size, "white")
    g = Image.alpha_composite(white, im).convert("L")
    w, h = g.size
    if w < 40 or h < 40:
        return None
    edge = [g.getpixel((x, y)) for x in range(w) for y in (0, 1, h - 1)] + [g.getpixel((x, y)) for y in range(h) for x in (0, 1, w - 1)]
    if sum(v >= 244 for v in edge) < len(edge) * 0.985:
        return None
    b = g.filter(ImageFilter.MedianFilter(3)).point(lambda v: 255 if v < 236 else 0).getbbox()
    if not b or b[3] - b[1] < h * 0.5 or b[2] - b[0] > (b[3] - b[1]) * 0.95:
        return None  # слишком мелко или не бутылка
    return [b[0] * 100 // w, b[1] * 100 // h, -(-b[2] * 100 // w), -(-b[3] * 100 // h), round(w * 100 / h)]


async def scan(urls: list[str]) -> int:
    gate, done = asyncio.Semaphore(8), []

    async def one(client: httpx.AsyncClient, url: str) -> None:
        async with gate:
            try:
                r = await client.get(small(url))
                r.raise_for_status()
                done.append((url, json.dumps(box(r.content)), db.now()))
            except httpx.HTTPError:
                pass  # сеть моргнула, посмотрим в другой раз
            except Exception as e:  # файл не картинка
                log.info("фото %s: %s", url, e)
                done.append((url, "null", db.now()))

    async with httpx.AsyncClient(headers=UA, timeout=20, follow_redirects=True) as client:
        await asyncio.gather(*(one(client, u) for u in urls))
    with db.session() as c:
        c.executemany("INSERT OR REPLACE INTO photos(url, box, at) VALUES(?,?,?)", done)
    return len(done)


def known() -> dict[str, list | None]:
    with db.session() as c:
        return {r["url"]: json.loads(r["box"]) for r in c.execute("SELECT url, box FROM photos")}
