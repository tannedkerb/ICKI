# Игорь — карманный бармен Баку (репозиторий ICKI)

**Приложение для Android (сайт):** https://tannedkerb.github.io/ICKI/ — открыть в Chrome → «Установить приложение».

Без ИИ, только реальные данные: цены и фото из ~100 алкомаркетов Баку (Wolt), рецепты TheCocktailDB,
описания из Википедии. Цены собирает компьютер (`update-prices.ps1`, задача планировщика в 12:00, при сбое повтор каждый час до 23:00):
Wolt не пускает серверы GitHub. GitHub Actions только публикует сайт (`.github/workflows/update.yml`).
Мой бар, дневник и счётчик хранятся на телефоне. Код сайта — `site/`, сбор данных — `app/wolt.py`, `app/export.py`, правила чистки каталога — `app/classify.py`, переводы рецептов — `app/recipes_ru.py` (классика) и `app/recipes_ru_more.py` (остальные). Магазины рядом, бюджет, меню для гостей, готовка и закуски — `site/more.js`, QR — `site/qr.js`.

---

# Бармен-сомелье: Telegram-бот + веб-страница + навык Claude

Один сервер, одна база данных (SQLite, `data/alco.db`):

```
                ┌──────────── сервер (main.py) ────────────┐
Telegram-бот ──►│ aiogram-бот ─┐                            │
                │              ├─► агент (Claude + инструменты) ──► web_search
Веб-страница ──►│ FastAPI API ─┘          │                 │
(Mini App)      │                    SQLite база ◄── сбор цен Wolt (каждый день)
Навык Claude ──►│ (alco.py → API)                           │
                └───────────────────────────────────────────┘
```

**Что знает об Азербайджане:** каждый день в 05:00 (по Баку) скачивает каталоги ~100 алкомаркетов
Баку на Wolt (~17 000 позиций, ~7 700 товаров) и считает минимальную, среднюю и максимальную цену
каждой позиции. Чего нет в базе, агент ищет в интернете.

## Файлы
- `main.py`: запускает всё сразу
- `app/wolt.py`: сбор цен (`python -m app.wolt`: обновить вручную)
- `app/agent.py`: мозг: системный промпт и инструменты агента
- `app/bot.py`: Telegram-бот (текст, фото этикеток, /bar, /prices, /clear, /sync, /myid)
- `app/web.py`: API для страницы и навыка
- `webapp/index.html`: веб-страница (вкладки Бар · Цены · Бармен · Дневник · Счётчик)
- `skill/`: навык Claude (уже установлен в `C:\Users\Iman\.claude\skills\alco-sommelier`)

## Запуск у себя на компьютере
1. Скопируйте `.env.example` в `.env` (локальный `.env` уже создан для теста) и впишите `ANTHROPIC_API_KEY`.
2. `.venv\Scripts\python main.py`, потом откройте http://localhost:8000/app/
   (в режиме `DEV_USER_ID=1` страница работает без Telegram).

## Подключение Telegram
1. В Telegram откройте @BotFather → `/newbot` → получите токен → `TELEGRAM_BOT_TOKEN` в `.env`.
2. Запустите сервер, напишите боту `/myid` и впишите свой ID в `ALLOWED_USER_IDS` и `OWNER_USER_ID`.
3. Чтобы в боте появилась кнопка «Мой бар», нужен публичный **HTTPS**-адрес сервера → `PUBLIC_URL`.

## Как это работает на этом компьютере (выбранный вариант)
- `autostart.ps1` создаёт задачу планировщика `\alco-agent\server`: при входе в Windows запускается `start.ps1`
  без окна (туннель Cloudflare из `tools\cloudflared.exe` + сервер). `autostart.ps1 -Undo` всё убирает.
- Перезапуск после правки `.env`: `.\stop.ps1`, затем `Start-ScheduledTask -TaskPath \alco-agent\ -TaskName server`.
- Логи: `data\server.log`, `data\tunnel.log`. Бот работает, пока компьютер включён и не спит.

## Другие варианты хостинга
- **VPS** (Hetzner/DigitalOcean и т.п., ~4–6 $/мес): `docker build -t alco . && docker run -d --env-file .env -v alco-data:/data -p 8000:8000 alco`,
  плюс Caddy для HTTPS. Самый надёжный вариант.
- **Свой компьютер + Cloudflare Tunnel** (бесплатно): `cloudflared tunnel --url http://localhost:8000` даёт HTTPS-адрес.
  Работает, только пока компьютер включён.

После переезда на сервер поменяйте в `C:\Users\Iman\.claude\skills\alco-sommelier\alco.env`
адрес `ALCO_API_URL` на `PUBLIC_URL`. `API_TOKEN` там и в `.env` сервера должны совпадать.
**На сервере `DEV_USER_ID` должен быть пустым**, иначе страница откроется кому угодно.

## Стоимость
Модель: `claude-opus-5-5` ($4 / $20 за 1M токенов). Обычный вопрос боту стоит примерно 2–6 центов
(оценка, не замер), вопрос с веб-поиском или фото дороже. Чтобы было дешевле, поставьте в `.env` `CLAUDE_MODEL=claude-sonnet-5-5`
или `CLAUDE_EFFORT=low`. Сбор цен с Wolt бесплатный.
