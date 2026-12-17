#!/usr/bin/env python3
"""
Ingere fotos manuais colocadas em `inbox_pessoas/` para `assets/pessoas/`
e atualiza `data/person_photos.json` e `data/person_photos.js`.

Nomeie os arquivos na pasta `inbox_pessoas/` como `<nome-da-pessoa>.jpg` (ou .png/.webp).
Ex: `inbox_pessoas/marcelinho-calil.jpg`
"""

from __future__ import annotations

import json
import re
import shutil
import sys
import unicodedata
from pathlib import Path

BASE_DIR = Path(__file__).resolve().parent.parent
INBOX_DIR = BASE_DIR / "inbox_pessoas"
ASSETS_DIR = BASE_DIR / "assets" / "pessoas"
PHOTOS_JSON = BASE_DIR / "data" / "person_photos.json"
PHOTOS_JS = BASE_DIR / "data" / "person_photos.js"
VALID_EXTS = {".jpg", ".jpeg", ".png", ".webp"}


def norm_key(stem: str) -> str:
    n = unicodedata.normalize("NFKD", stem).encode("ascii", "ignore").decode("ascii")
    return re.sub(r"[^a-z0-9]+", " ", n.lower()).strip()


def main() -> int:
    if not INBOX_DIR.exists():
        print(f"Crie {INBOX_DIR.relative_to(BASE_DIR)} e coloque as fotos lá primeiro.")
        return 1

    ASSETS_DIR.mkdir(parents=True, exist_ok=True)
    photos_map = json.loads(PHOTOS_JSON.read_text(encoding="utf-8")) if PHOTOS_JSON.exists() else {}

    files = sorted(p for p in INBOX_DIR.iterdir() if p.is_file() and p.suffix.lower() in VALID_EXTS)
    if not files:
        print("Nenhuma imagem válida encontrada em inbox_pessoas/.")
        return 1

    for src in files:
        pk = norm_key(src.stem)
        slug = pk.replace(" ", "-")
        ext = src.suffix.lower()
        dest = ASSETS_DIR / f"{slug}{ext}"
        shutil.copy2(src, dest)
        size_kb = round(dest.stat().st_size / 1024, 1)
        photos_map[pk] = {
            "key": pk,
            "slug": slug,
            "name": src.stem.replace("-", " ").title(),
            "wave": 0,
            "url": f"assets/pessoas/{dest.name}",
            "size_kb": size_kb,
            "source_url": "",
            "source_title": "Acervo Passarela Dados",
        }
        print(f"  OK: {src.name} -> assets/pessoas/{dest.name} ({size_kb} KB)")

    PHOTOS_JSON.write_text(json.dumps(photos_map, ensure_ascii=False, indent=2) + "\n", encoding="utf-8")
    compact = {
        k: {"url": v["url"], "source": v.get("source_url", ""), "title": v.get("source_title", "")}
        for k, v in sorted(photos_map.items())
    }
    PHOTOS_JS.write_text(
        "// Arquivo gerado automaticamente\n"
        f"window.PERSON_PHOTOS = {json.dumps(compact, ensure_ascii=False, separators=(',', ':'))};\n",
        encoding="utf-8",
    )
    print(f"Atualizado: {len(photos_map)} fotos no índice.")
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
