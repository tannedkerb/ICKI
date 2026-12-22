"""Перед публикацией сайта (GitHub Actions): список файлов с хешами, по нему приложение обновляет само себя.

Запуск: python app/bundle.py site
"""
import hashlib
import json
import pathlib
import sys

root = pathlib.Path(sys.argv[1])
SKIP = {"sw.js", "data/catalog.json", "manifest.webmanifest"}  # цены приложение берёт отдельно
files = {}
for f in sorted(root.rglob("*")):
    rel = f.relative_to(root).as_posix()
    if f.is_file() and rel not in SKIP and not rel.startswith("app/"):
        files[rel] = hashlib.sha256(f.read_bytes()).hexdigest()
v = hashlib.sha256(json.dumps(files, sort_keys=True).encode()).hexdigest()[:12]
need = json.loads((root / "app/version.json").read_text(encoding="utf-8"))["need"]
(root / "app/bundle.json").write_text(json.dumps({"v": v, "need": need, "files": files}), encoding="utf-8")
# сайт отдаёт оболочку из кеша, поэтому номер кеша меняется вместе с кодом
sw = root / "sw.js"
s = sw.read_text(encoding="utf-8")
assert "shell-v0" in s
sw.write_text(s.replace("shell-v0", "shell-v" + v), encoding="utf-8")
print(v, len(files))
