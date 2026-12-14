#!/usr/bin/env python3
"""
Ingere recortes ou capas de jornais salvos manualmente em:
  inbox_imprensa/<enredo_id>/

Copia os arquivos válidos (.jpg, .jpeg, .png, .webp) com nomes normalizados para:
  assets/imprensa/<enredo_id>/

e imprime um esqueleto JSON pronto para colar em `imprensa_historica`
do arquivo content/enredos/<enredo_id>.json.

Uso:
  python scripts/ingest_imprensa.py beija-flor-de-nilopolis-1989
"""

from __future__ import annotations

import argparse
import json
import re
import shutil
import sys
import unicodedata
from pathlib import Path

BASE_DIR = Path(__file__).resolve().parent.parent
INBOX_ROOT = BASE_DIR / "inbox_imprensa"
ASSETS_ROOT = BASE_DIR / "assets" / "imprensa"
VALID_EXTS = {".jpg", ".jpeg", ".png", ".webp"}


def slugify_filename(stem: str) -> str:
    norm = unicodedata.normalize("NFKD", stem).encode("ascii", "ignore").decode("ascii")
    norm = re.sub(r"[^a-zA-Z0-9]+", "-", norm.lower()).strip("-")
    return norm or "recorte"


def main() -> int:
    parser = argparse.ArgumentParser(description="Ingere imagens locais de imprensa histórica")
    parser.add_argument("enredo_id", help="ID do enredo (ex: beija-flor-de-nilopolis-1989)")
    args = parser.parse_args()

    inbox = INBOX_ROOT / args.enredo_id
    if not inbox.exists():
        print(f"Pasta não encontrada: {inbox.relative_to(BASE_DIR)}", file=sys.stderr)
        print("Crie a pasta e coloque arquivos .jpg/.jpeg/.png/.webp antes de rodar novamente.", file=sys.stderr)
        return 1

    files = sorted(p for p in inbox.iterdir() if p.is_file() and p.suffix.lower() in VALID_EXTS)
    if not files:
        print(f"Nenhuma imagem válida encontrada em {inbox.relative_to(BASE_DIR)}", file=sys.stderr)
        return 1

    dest_dir = ASSETS_ROOT / args.enredo_id
    dest_dir.mkdir(parents=True, exist_ok=True)

    skeleton: list[dict] = []
    for idx, src in enumerate(files, start=1):
        ext = src.suffix.lower()
        clean_name = f"{idx:02d}-{slugify_filename(src.stem)}{ext}"
        dest = dest_dir / clean_name
        shutil.copy2(src, dest)
        size_kb = dest.stat().st_size / 1024
        rel_url = f"assets/imprensa/{args.enredo_id}/{clean_name}"
        print(f"  OK: {src.name} -> {rel_url} ({size_kb:.1f} KB)")
        skeleton.append({
            "jornal": "PREENCHER (ex: Jornal do Brasil)",
            "data": "PREENCHER (ex: 08/02/1989)",
            "edicao": "",
            "pagina": "",
            "manchete": "PREENCHER manchete real da capa/matéria",
            "resumo": "PREENCHER resumo fiel ao conteúdo da imagem.",
            "trecho": "",
            "imagem_url": rel_url,
            "fonte_url": "https://memoria.bn.gov.br/hdb/periodico.aspx",
            "bib": "",
            "pagfis": "",
            "credito": "Hemeroteca Digital Brasileira / Fundação Biblioteca Nacional",
            "tipo": "capa",
        })

    print("\nEsqueleto JSON para `imprensa_historica`:")
    print(json.dumps(skeleton, ensure_ascii=False, indent=2))
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
