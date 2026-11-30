"""CLI для навыка Claude: читает и меняет ту же базу, что бот и веб-страница, через HTTP API.

Настройки: переменные окружения ALCO_API_URL и ALCO_API_TOKEN или файл alco.env рядом со скриптом.
Примеры:
  python alco.py prices "jameson"
  python alco.py bar
  python alco.py bar-add "Bombay Sapphire" --category джин --volume 700
  python alco.py bar-level 3 half
  python alco.py tastings [--q виски]
  python alco.py tasting-add "Savalan Merlot 2021" --rating 8 --notes "мягкое, вишня"
  python alco.py drinks
  python alco.py catalog
"""
import argparse
import json
import os
import sys
import urllib.parse
import urllib.request
from pathlib import Path

HERE = Path(__file__).resolve().parent
for line in (HERE / "alco.env").read_text(encoding="utf-8").splitlines() if (HERE / "alco.env").exists() else []:
    if "=" in line and not line.strip().startswith("#"):
        k, v = line.split("=", 1)
        os.environ.setdefault(k.strip(), v.strip())

API = os.environ.get("ALCO_API_URL", "http://localhost:8000").rstrip("/")
TOKEN = os.environ.get("ALCO_API_TOKEN", "")


def call(method: str, path: str, body=None):
    req = urllib.request.Request(API + path, method=method,
                                 data=json.dumps(body).encode() if body is not None else None,
                                 headers={"Content-Type": "application/json", "X-Api-Token": TOKEN})
    try:
        with urllib.request.urlopen(req, timeout=180) as r:
            return json.loads(r.read().decode())
    except urllib.error.HTTPError as e:
        sys.exit(f"HTTP {e.code}: {e.read().decode()[:300]}")
    except urllib.error.URLError as e:
        sys.exit(f"Сервер агента недоступен ({API}): {e.reason}")


def main():
    p = argparse.ArgumentParser()
    sub = p.add_subparsers(dest="cmd", required=True)
    s = sub.add_parser("prices"); s.add_argument("q"); s.add_argument("--category"); s.add_argument("--limit", type=int, default=10)
    sub.add_parser("catalog")
    sub.add_parser("bar")
    s = sub.add_parser("bar-add"); s.add_argument("name"); s.add_argument("--category"); s.add_argument("--volume", type=int)
    s.add_argument("--abv", type=float); s.add_argument("--level", default="full"); s.add_argument("--notes")
    s = sub.add_parser("bar-level"); s.add_argument("id", type=int); s.add_argument("level", choices=["full", "half", "low", "empty"])
    s = sub.add_parser("bar-remove"); s.add_argument("id", type=int)
    s = sub.add_parser("tastings"); s.add_argument("--q")
    s = sub.add_parser("tasting-add"); s.add_argument("name"); s.add_argument("--rating", type=int); s.add_argument("--category")
    s.add_argument("--notes"); s.add_argument("--price", type=float); s.add_argument("--place")
    sub.add_parser("drinks")
    s = sub.add_parser("drink-add"); s.add_argument("name"); s.add_argument("volume_ml", type=float); s.add_argument("abv", type=float)
    s = sub.add_parser("ask"); s.add_argument("text")
    a = p.parse_args()

    q = urllib.parse.quote
    if a.cmd == "prices":
        out = call("GET", f"/api/prices?q={q(a.q)}&limit={a.limit}" + (f"&category={q(a.category)}" if a.category else ""))
    elif a.cmd == "catalog":
        out = call("GET", "/api/catalog")
    elif a.cmd == "bar":
        out = call("GET", "/api/bar")
    elif a.cmd == "bar-add":
        out = call("POST", "/api/bar", {"name": a.name, "category": a.category, "volume_ml": a.volume, "abv": a.abv,
                                        "level": a.level, "notes": a.notes})
    elif a.cmd == "bar-level":
        out = call("PATCH", f"/api/bar/{a.id}", {"level": a.level})
    elif a.cmd == "bar-remove":
        out = call("DELETE", f"/api/bar/{a.id}")
    elif a.cmd == "tastings":
        out = call("GET", "/api/tastings" + (f"?q={q(a.q)}" if a.q else ""))
    elif a.cmd == "tasting-add":
        out = call("POST", "/api/tastings", {"name": a.name, "rating": a.rating, "category": a.category,
                                             "notes": a.notes, "price_azn": a.price, "place": a.place})
    elif a.cmd == "drinks":
        out = call("GET", "/api/drinks")
    elif a.cmd == "drink-add":
        out = call("POST", "/api/drinks", {"name": a.name, "volume_ml": a.volume_ml, "abv": a.abv})
    elif a.cmd == "ask":
        out = call("POST", "/api/chat", {"text": a.text})
    sys.stdout.reconfigure(encoding="utf-8")
    print(json.dumps(out, ensure_ascii=False, indent=1))


if __name__ == "__main__":
    main()
