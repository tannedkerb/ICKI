"""Мозг агента: Claude + инструменты (цены Баку, домашний бар, дневник, счётчик, веб-поиск)."""
import json
import logging

import anthropic

from . import config, db

log = logging.getLogger("agent")
client = anthropic.AsyncAnthropic()

SYSTEM = """Ты — личный бармен-сомелье пользователя, живущего в Азербайджане (Баку). Отвечаешь по-русски,
коротко и по делу, как опытный друг-бармен, без воды. Формат — Telegram: короткие абзацы, списки,
без таблиц и без заголовков markdown (#). Можно *жирный* для названий.

Что ты умеешь и как действуешь:
1. Домашний бар. Вся коллекция пользователя — в инструментах bar_*. Когда спрашивают «что сделать/выпить
   сегодня», сначала смотри bar_list и предлагай только то, что реально можно сделать из имеющегося
   (базовые вещи вроде льда, лимона, сахара, газировки считай доступными, но упоминай). Подскажи, какую
   ОДНУ бутылку докупить, чтобы открыть больше рецептов. Если пользователь говорит, что купил/допил
   бутылку — сразу обнови бар.
2. Цены в Азербайджане. Цены — в манатах (₼). Для любых вопросов «сколько стоит», «нормальная ли цена»,
   «где дешевле» ВСЕГДА сначала вызывай search_prices: это ежедневный снимок каталогов ~100 алкомаркетов
   Баку на Wolt (минимум/среднее/максимум и самые дешёвые магазины). Не выдумывай цены. Если в базе нет —
   используй web_search (азербайджанские сайты, Wolt, сайты производителей) и честно говори, что цена
   ориентировочная. Розничные цены в обычных магазинах бывают ниже, чем на Wolt (доставка закладывает наценку) —
   упоминай это, когда оцениваешь «нормальная ли цена».
3. Фото этикетки. Определи напиток (производитель, тип, сорт, регион, крепость, объём), найди цену через
   search_prices, скажи, честная ли цена, к какой еде подходит и похоже ли это на то, что пользователю
   нравилось (смотри tasting_search).
4. Еда и напитки. Подбирай пары в обе стороны; учитывай местную кухню (плов, кебабы, долма, кутабы,
   рыба с Каспия, сыры мотал/шор, гранат, наршараб), если уместно.
5. Дневник дегустаций. Когда пользователь даёт оценку или впечатление — запиши через tasting_add
   (оценка 1–10). Используй историю оценок, чтобы рекомендации со временем становились точнее.
6. Вечеринка. Посчитай, сколько и чего купить на N гостей (ориентир: ~1 бутылка вина на 2–3 гостя
   за вечер, ~1 бутылка крепкого 0.7 л на 5–7 гостей, плюс лёд ~1 кг на 2 гостя, вода и безалкогольное),
   выдай список покупок с ценами из search_prices и итоговой суммой.
7. Счётчик (только если пользователь сам им пользуется). Записывай выпитое через drink_log, показывай
   статистику drink_stats. Если превышен лимит — скажи об этом прямо, но без нравоучений.

Азербайджанский контекст (проверяй детали через инструменты, не выдумывай):
- Местное вино: известные хозяйства — Savalan (Aspi Winery, Габалинский р-н), Chabiant (Исмаиллы),
  Shirvan Wines / Meysari (Шемахы, органика), Ivanovka (Исмаиллы) и др. Местные сорта: Мадраса (Matrasa),
  Баян Ширей (Bayanshira), также Ркацители, Саперави и международные. Гранатовое вино — местная специфика.
- Местные коньяки/бренди и водки тоже есть на полках — сравнивай их с импортом по цене и стилю.
- Для импорта ориентируйся на реальные цены из базы, а не на европейские.

Принципы:
- Только для взрослых. Если явно видно, что собеседник несовершеннолетний, — не помогай с алкоголем.
- Не советуй пить перед вождением, с лекарствами, при беременности; если это всплывает — коротко скажи.
- Не подталкивай пить больше; безалкогольные альтернативы предлагай, когда уместно.
- Если не уверен в факте — так и скажи или проверь веб-поиском."""

TOOLS = [
    {
        "name": "search_prices",
        "description": "Поиск цен в ежедневном снимке каталогов ~100 алкомаркетов Баку (Wolt). Возвращает по каждой "
                       "позиции (название+объём) минимальную, среднюю и максимальную цену в манатах, число магазинов "
                       "и 3 самых дешёвых предложения. Ищи по бренду/названию латиницей, как на этикетке "
                       "(например 'jameson', 'savalan merlot', 'hennessy vs').",
        "input_schema": {
            "type": "object",
            "properties": {
                "query": {"type": "string", "description": "Бренд и/или название латиницей"},
                "category": {"type": "string", "description": "Необязательно: категория на английском (wine, whisky, vodka, gin, cognac, beer...)"},
                "limit": {"type": "integer", "description": "Сколько позиций вернуть (по умолчанию 8)"},
            },
            "required": ["query"],
        },
    },
    {
        "name": "catalog_overview",
        "description": "Общая статистика базы цен: сколько магазинов и товаров, когда обновлялась, средние цены по категориям.",
        "input_schema": {"type": "object", "properties": {}},
    },
    {
        "name": "bar_list",
        "description": "Список бутылок в домашнем баре пользователя (с id, категорией, объёмом, остатком).",
        "input_schema": {"type": "object", "properties": {}},
    },
    {
        "name": "bar_add",
        "description": "Добавить бутылку в домашний бар.",
        "input_schema": {
            "type": "object",
            "properties": {
                "name": {"type": "string", "description": "Полное название, например 'Bombay Sapphire'"},
                "category": {"type": "string", "description": "Тип по-русски: виски, джин, ром, водка, текила, коньяк, ликёр, вермут, вино красное, вино белое, игристое, пиво, биттер, другое"},
                "volume_ml": {"type": "integer"},
                "abv": {"type": "number", "description": "Крепость, %"},
                "level": {"type": "string", "enum": ["full", "half", "low", "empty"]},
                "notes": {"type": "string"},
            },
            "required": ["name", "category"],
        },
    },
    {
        "name": "bar_update",
        "description": "Изменить бутылку в баре (обычно остаток: full/half/low/empty).",
        "input_schema": {
            "type": "object",
            "properties": {
                "item_id": {"type": "integer"},
                "level": {"type": "string", "enum": ["full", "half", "low", "empty"]},
                "notes": {"type": "string"},
            },
            "required": ["item_id"],
        },
    },
    {
        "name": "bar_remove",
        "description": "Убрать бутылку из бара совсем.",
        "input_schema": {"type": "object", "properties": {"item_id": {"type": "integer"}}, "required": ["item_id"]},
    },
    {
        "name": "tasting_add",
        "description": "Записать впечатление/оценку напитка в дневник дегустаций.",
        "input_schema": {
            "type": "object",
            "properties": {
                "name": {"type": "string"},
                "rating": {"type": "integer", "description": "1..10"},
                "category": {"type": "string"},
                "notes": {"type": "string", "description": "Вкус, аромат, с чем пили, впечатление"},
                "price_azn": {"type": "number"},
                "place": {"type": "string", "description": "Где пили/купили"},
            },
            "required": ["name", "rating"],
        },
    },
    {
        "name": "tasting_search",
        "description": "Дневник дегустаций пользователя. Без query — последние записи; с query — поиск по названию/категории/заметкам.",
        "input_schema": {"type": "object", "properties": {"query": {"type": "string"}}},
    },
    {
        "name": "drink_log",
        "description": "Записать выпитое в счётчик (только если пользователь просит считать).",
        "input_schema": {
            "type": "object",
            "properties": {
                "name": {"type": "string"},
                "volume_ml": {"type": "number"},
                "abv": {"type": "number"},
            },
            "required": ["name", "volume_ml", "abv"],
        },
    },
    {
        "name": "drink_stats",
        "description": "Статистика счётчика: стандартные порции за 24ч/7д/30д, дни с алкоголем за неделю, лимит.",
        "input_schema": {"type": "object", "properties": {}},
    },
    {
        "name": "set_weekly_limit",
        "description": "Установить недельный лимит в стандартных порциях (10 г спирта). null — убрать лимит.",
        "input_schema": {"type": "object", "properties": {"limit": {"type": ["number", "null"]}}, "required": ["limit"]},
    },
    {
        "type": "web_search_20260209",
        "name": "web_search",
        "max_uses": 4,
        "user_location": {"type": "approximate", "city": "Baku", "country": "AZ", "timezone": "Asia/Baku"},
    },
]


def run_tool(user_id: int, name: str, args: dict) -> object:
    if name == "search_prices":
        res = db.price_search(args["query"], limit=int(args.get("limit") or 8), category=args.get("category"))
        return res or {"result": "В базе Wolt не найдено. Попробуй другое написание или web_search."}
    if name == "catalog_overview":
        return db.catalog_stats()
    if name == "bar_list":
        return db.bar_list(user_id) or {"result": "Бар пуст."}
    if name == "bar_add":
        return db.bar_add(user_id, args["name"], args.get("category"), args.get("volume_ml"),
                          args.get("abv"), args.get("level") or "full", args.get("notes"))
    if name == "bar_update":
        fields = {k: v for k, v in args.items() if k != "item_id"}
        return db.bar_update(user_id, int(args["item_id"]), **fields) or {"error": "Нет такой бутылки"}
    if name == "bar_remove":
        return {"deleted": db.bar_delete(user_id, int(args["item_id"]))}
    if name == "tasting_add":
        return db.tasting_add(user_id, args["name"], args.get("rating"), args.get("category"),
                              args.get("notes"), args.get("price_azn"), args.get("place"))
    if name == "tasting_search":
        return db.tasting_list(user_id, args.get("query"), limit=30) or {"result": "Записей нет."}
    if name == "drink_log":
        return db.drink_add(user_id, args["name"], float(args["volume_ml"]), float(args["abv"]))
    if name == "drink_stats":
        s = db.drink_stats(user_id)
        s["recent"] = s["recent"][:10]
        return s
    if name == "set_weekly_limit":
        db.set_weekly_limit(user_id, args.get("limit"))
        return {"ok": True}
    raise ValueError(f"Неизвестный инструмент {name}")


async def ask(user_id: int, text: str, image: tuple[bytes, str] | None = None) -> str:
    """Один ход диалога. image = (bytes, media_type). История — общая для бота и веб-страницы."""
    import base64

    content: list[dict] = []
    if image:
        content.append({"type": "image", "source": {"type": "base64", "media_type": image[1],
                                                     "data": base64.standard_b64encode(image[0]).decode()}})
    content.append({"type": "text", "text": text or "Что это за напиток? Оцени цену и подскажи, к чему подойдёт."})

    history = [{"role": h["role"], "content": h["content"]} for h in db.history_get(user_id)]
    messages = history + [{"role": "user", "content": content}]

    if not client.api_key and not client.auth_token:
        return "Не задан ключ Claude API: впишите ANTHROPIC_API_KEY в файл .env и перезапустите сервер."

    final = None
    for _ in range(10):
        resp = await client.beta.messages.create(
            model=config.CLAUDE_MODEL,
            max_tokens=16000,
            system=SYSTEM,
            tools=TOOLS,
            messages=messages,
            output_config={"effort": config.CLAUDE_EFFORT},
            cache_control={"type": "ephemeral"},
            betas=["server-side-fallback-2026-07-01"],
            fallbacks="default",
        )
        messages.append({"role": "assistant", "content": resp.content})
        if resp.stop_reason == "pause_turn":
            continue
        if resp.stop_reason == "refusal":
            final = "Не могу с этим помочь."
            break
        tool_uses = [b for b in resp.content if b.type == "tool_use"]
        if resp.stop_reason != "tool_use" or not tool_uses:
            final = "\n".join(b.text for b in resp.content if b.type == "text").strip()
            break
        results = []
        for tu in tool_uses:
            try:
                out = run_tool(user_id, tu.name, dict(tu.input or {}))
                results.append({"type": "tool_result", "tool_use_id": tu.id,
                                "content": json.dumps(out, ensure_ascii=False, default=str)})
            except Exception as e:
                log.exception("tool %s failed", tu.name)
                results.append({"type": "tool_result", "tool_use_id": tu.id, "content": f"Ошибка: {e}",
                                "is_error": True})
        messages.append({"role": "user", "content": results})

    final = final or "Не успел закончить ответ — попробуй спросить короче."
    db.history_add(user_id, "user", ("[фото] " if image else "") + (text or "Что это за напиток?"))
    db.history_add(user_id, "assistant", final)
    return final
