"""Настройки из .env — одно место для всех ключей и путей."""
import os
from pathlib import Path

from dotenv import load_dotenv

ROOT = Path(__file__).resolve().parent.parent
load_dotenv(ROOT / ".env")

TELEGRAM_BOT_TOKEN = os.getenv("TELEGRAM_BOT_TOKEN", "")
# Публичный HTTPS-адрес сервера: нужен Telegram, чтобы открыть веб-страницу (Mini App)
PUBLIC_URL = os.getenv("PUBLIC_URL", "").rstrip("/")
# Разрешённые пользователи Telegram (через запятую). Пусто = бот открыт всем, кто его найдёт.
ALLOWED_USER_IDS = {int(x) for x in os.getenv("ALLOWED_USER_IDS", "").replace(" ", "").split(",") if x}
# Токен для навыка Claude и других скриптов (заголовок X-Api-Token)
API_TOKEN = os.getenv("API_TOKEN", "")
# Для какого пользователя работает API по токену (обычно ваш Telegram ID)
OWNER_USER_ID = int(os.getenv("OWNER_USER_ID", "0") or 0)
# Локальная отладка веб-страницы в обычном браузере, без Telegram.
# Как только сервер выставлен в интернет (PUBLIC_URL задан), режим отладки выключается принудительно.
DEV_USER_ID = 0 if PUBLIC_URL else int(os.getenv("DEV_USER_ID", "0") or 0)

DB_PATH = Path(os.getenv("DB_PATH", str(ROOT / "data" / "alco.db")))
HOST = os.getenv("HOST", "0.0.0.0")
PORT = int(os.getenv("PORT", "8000"))

CLAUDE_MODEL = os.getenv("CLAUDE_MODEL", "claude-opus-5-5")
CLAUDE_EFFORT = os.getenv("CLAUDE_EFFORT", "medium")

# Сбор цен с Wolt: координаты, вокруг которых ищем магазины (по умолчанию центр Баку)
WOLT_POINTS = [
    tuple(float(v) for v in p.split(":"))
    for p in os.getenv("WOLT_POINTS", "40.4093:49.8671").split(";")
    if p
]
WOLT_EXTRA_VENUES = [s for s in os.getenv("WOLT_EXTRA_VENUES", "").replace(" ", "").split(",") if s]
SYNC_HOUR = int(os.getenv("SYNC_HOUR", "5"))  # час (по Баку), когда обновлять цены
