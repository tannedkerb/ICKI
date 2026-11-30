"""Запуск всего сразу: веб-сервер (страница + API), Telegram-бот и ежедневное обновление цен."""
import asyncio
import datetime as dt
import logging

import uvicorn
from aiogram import Bot

from app import bot as tgbot
from app import config, db, wolt

logging.basicConfig(level=logging.INFO, format="%(asctime)s %(name)s %(levelname)s %(message)s")
log = logging.getLogger("main")
BAKU = dt.timezone(dt.timedelta(hours=4))


async def daily_sync():
    """Обновляет цены раз в сутки в SYNC_HOUR по Баку; при пустой базе — сразу."""
    if db.catalog_stats()["offers"] == 0:
        await wolt.sync()
    while True:
        now = dt.datetime.now(BAKU)
        nxt = now.replace(hour=config.SYNC_HOUR, minute=0, second=0, microsecond=0)
        if nxt <= now:
            nxt += dt.timedelta(days=1)
        await asyncio.sleep((nxt - now).total_seconds())
        try:
            await wolt.sync()
        except Exception:
            log.exception("daily sync failed")


async def main():
    db.init()
    server = uvicorn.Server(uvicorn.Config("app.web:app", host=config.HOST, port=config.PORT, log_level="info"))
    tasks = [asyncio.create_task(server.serve()), asyncio.create_task(daily_sync())]
    log.info("PUBLIC_URL: %s", config.PUBLIC_URL or "(не задан — кнопки «Мой бар» не будет)")
    if config.TELEGRAM_BOT_TOKEN:
        bot = Bot(config.TELEGRAM_BOT_TOKEN)
        await tgbot.setup(bot)
        tasks.append(asyncio.create_task(tgbot.dp.start_polling(bot)))
    else:
        log.warning("TELEGRAM_BOT_TOKEN не задан — работает только веб-страница и API")
    log.info("Готово: http://localhost:%s/app/", config.PORT)
    await asyncio.gather(*tasks)


if __name__ == "__main__":
    asyncio.run(main())
