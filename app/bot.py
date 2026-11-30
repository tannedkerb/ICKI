"""Telegram-бот: текст, фото этикеток, кнопка открытия веб-страницы (Mini App)."""
import asyncio
import logging

from aiogram import Bot, Dispatcher, F
from aiogram.enums import ChatAction, ParseMode
from aiogram.exceptions import TelegramBadRequest
from aiogram.filters import Command, CommandStart
from aiogram.types import (InlineKeyboardButton, InlineKeyboardMarkup, MenuButtonWebApp, Message,
                           WebAppInfo)

from . import agent, config, db, wolt

log = logging.getLogger("bot")
dp = Dispatcher()

LEVELS = {"full": "🟢 полная", "half": "🟡 половина", "low": "🟠 на донышке", "empty": "⚪ пустая"}


def allowed(m: Message) -> bool:
    # Пустой список = никому: бота может найти любой, а каждый ответ стоит денег
    return bool(m.from_user and m.from_user.id in config.ALLOWED_USER_IDS)


def webapp_kb() -> InlineKeyboardMarkup | None:
    if not config.PUBLIC_URL.startswith("https://"):
        return None
    return InlineKeyboardMarkup(inline_keyboard=[[
        InlineKeyboardButton(text="🍸 Открыть мой бар", web_app=WebAppInfo(url=f"{config.PUBLIC_URL}/app/"))]])


async def send_long(m: Message, text: str) -> None:
    for i in range(0, len(text), 3900):
        chunk = text[i:i + 3900]
        try:
            await m.answer(chunk, parse_mode=ParseMode.MARKDOWN)
        except TelegramBadRequest:  # кривая разметка — шлём как есть
            await m.answer(chunk)


async def keep_typing(bot: Bot, chat_id: int, stop: asyncio.Event) -> None:
    while not stop.is_set():
        await bot.send_chat_action(chat_id, ChatAction.TYPING)
        try:
            await asyncio.wait_for(stop.wait(), 4.5)
        except asyncio.TimeoutError:
            pass


async def answer_with_agent(m: Message, text: str, image=None) -> None:
    db.ensure_user(m.from_user.id, m.from_user.full_name)
    stop = asyncio.Event()
    typing = asyncio.create_task(keep_typing(m.bot, m.chat.id, stop))
    try:
        reply = await agent.ask(m.from_user.id, text, image)
    except Exception:
        log.exception("agent failed")
        reply = "Что-то пошло не так на моей стороне. Попробуй ещё раз через минуту."
    finally:
        stop.set()
        await typing
    await send_long(m, reply)


@dp.message(lambda m: not allowed(m))
async def denied(m: Message):
    if not config.ALLOWED_USER_IDS:
        await m.answer(f"Ваш Telegram ID: {m.from_user.id}\n\nВпишите его в файл .env в строки ALLOWED_USER_IDS= "
                       f"и OWNER_USER_ID= и перезапустите бота.")
    else:
        await m.answer("Это личный бот.")


@dp.message(CommandStart())
async def start(m: Message):
    db.ensure_user(m.from_user.id, m.from_user.full_name)
    await m.answer(
        "Привет! Я твой бармен-сомелье 🍷\n\n"
        "• Скажи, что стоит у тебя дома — запомню и буду предлагать коктейли из этого\n"
        "• Пришли фото этикетки в магазине — скажу, что это и нормальная ли цена\n"
        "• «Что взять к плову?», «Вечеринка на 8 человек», «Сколько стоит Jameson?»\n"
        "• Поставь оценку тому, что пил, — со временем буду советовать точнее\n\n"
        "Цены беру из каталогов ~100 алкомаркетов Баку, обновляю каждый день.\n"
        "/bar — мой бар, /prices <название> — быстрые цены, /clear — забыть переписку",
        reply_markup=webapp_kb())


@dp.message(Command("bar"))
async def bar(m: Message):
    items = db.bar_list(m.from_user.id)
    if not items:
        await m.answer("Бар пуст. Напиши, например: «дома есть Jameson, Bombay Sapphire и Martini Rosso».",
                       reply_markup=webapp_kb())
        return
    lines = [f"• {i['name']} ({i['category'] or '—'}) — {LEVELS.get(i['level'], i['level'])}" for i in items]
    await m.answer("Твой бар:\n" + "\n".join(lines), reply_markup=webapp_kb())


@dp.message(Command("prices"))
async def prices(m: Message):
    q = (m.text or "").partition(" ")[2].strip()
    if not q:
        await m.answer("Напиши так: /prices jameson")
        return
    res = db.price_search(q, limit=6)
    if not res:
        await m.answer("В каталогах не нашёл. Спроси меня обычным сообщением — поищу в интернете.")
        return
    out = []
    for g in res:
        vol = f" {g['volume_ml']} мл" if g["volume_ml"] else ""
        cheapest = g["cheapest"][0]
        out.append(f"*{g['name']}*{vol}\n{g['min_price']:.2f}–{g['max_price']:.2f} ₼ (сред. {g['avg_price']:.2f}, "
                   f"магазинов: {g['n_offers']})\nдешевле всего: {cheapest['venue']} — {cheapest['price_azn']:.2f} ₼")
    await send_long(m, "\n\n".join(out))


@dp.message(Command("clear"))
async def clear(m: Message):
    db.history_clear(m.from_user.id)
    await m.answer("Переписку забыл. Бар, дневник и счётчик на месте.")


@dp.message(Command("sync"))
async def sync_cmd(m: Message):
    if config.OWNER_USER_ID and m.from_user.id != config.OWNER_USER_ID:
        return
    await m.answer("Обновляю цены, это пара минут…")
    s = await wolt.sync()
    await m.answer(f"Готово: {s['venues']} магазинов, {s['offers']} позиций за {s['seconds']} с.")


@dp.message(Command("myid"))
async def myid(m: Message):
    await m.answer(f"Твой Telegram ID: {m.from_user.id}")


@dp.message(F.photo)
async def photo(m: Message):
    f = await m.bot.download(m.photo[-1].file_id)
    await answer_with_agent(m, m.caption or "", (f.read(), "image/jpeg"))


@dp.message(F.text)
async def text(m: Message):
    await answer_with_agent(m, m.text)


async def setup(bot: Bot) -> None:
    if config.PUBLIC_URL.startswith("https://"):
        await bot.set_chat_menu_button(menu_button=MenuButtonWebApp(
            text="Мой бар", web_app=WebAppInfo(url=f"{config.PUBLIC_URL}/app/")))
