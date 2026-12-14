#!/usr/bin/env python3
"""
Saneamento histórico auditado de data/sambas.json, data/sambas.js e data/sambas.csv:
  1. Corrige a letra duplicada de estacao-primeira-de-mangueira-1968 ("Samba, festa de um povo"),
     que repetia o samba de 1967 ("Monteiro Lobato").
  2. Corrige o rótulo `grupo` dos 36 desfiles do Império Serrano (1948–1983) de
     "Série Ouro / Acesso" para "Grupo Especial" (período contínuo na elite).
"""

from __future__ import annotations

import csv
import json
import re
from pathlib import Path

BASE_DIR = Path(__file__).resolve().parent.parent
DATA_DIR = BASE_DIR / "data"
JSON_PATH = DATA_DIR / "sambas.json"
JS_PATH = DATA_DIR / "sambas.js"
CSV_PATH = DATA_DIR / "sambas.csv"

MANGUEIRA_1968_LETRA = """Num cenário deslumbrante
Do folclore brasileiro
A Mangueira apresenta
A história do samba verdadeiro

Música... melodia bem distante
De uma era tão marcante
Que enriqueceu nosso celeiro
As diversas regiões entoavam as canções
Era um festival de alegria
Foi assim com sedução e fantasia
Que despontou o nosso samba com grande euforia

Foi na Praça Onze
Das famosas batucadas
Que o samba teve a sua glória
No limiar de sua história

Quantas saudades
Dos cordões da galeria
Onde o samba imperava
Matizando alegria

Oh! Melodia
Oh! Melodia triunfal
Sublime festa de um povo
Orgulho do nosso carnaval

Louvor aos artistas geniais
Que levaram para o estrangeiro
Glorificando
O nosso samba verdadeiro"""


def main() -> None:
    payload = json.loads(JSON_PATH.read_text(encoding="utf-8"))
    sambas = payload["sambas"]

    fixed_m68 = False
    fixed_imp = 0

    for s in sambas:
        if s.get("id") == "estacao-primeira-de-mangueira-1968":
            s["letra"] = MANGUEIRA_1968_LETRA
            tokens = re.findall(r"[a-zà-öø-ÿ]+", MANGUEIRA_1968_LETRA.lower())
            s["word_count"] = len(tokens)
            s["vocab_unico"] = len(set(tokens))
            s["indice_repeticao"] = round(len(tokens) / len(set(tokens)), 2) if tokens else 0
            fixed_m68 = True
        if s.get("school_slug") == "imperio-serrano" and 1948 <= int(s.get("year") or 0) <= 1983:
            if s.get("grupo") != "Grupo Especial":
                s["grupo"] = "Grupo Especial"
                fixed_imp += 1

    # Preserva header exato do CSV existente
    with CSV_PATH.open("r", encoding="utf-8-sig", newline="") as f:
        reader = csv.reader(f)
        csv_fields = next(reader)

    JSON_PATH.write_text(json.dumps(payload, ensure_ascii=False, indent=2), encoding="utf-8")

    # Mantém o prefixo exato window.SAMBAS_DB
    js_compact = json.dumps(payload, ensure_ascii=False, separators=(",", ":"))
    JS_PATH.write_text(f"window.SAMBAS_DB = {js_compact};\n", encoding="utf-8")

    with CSV_PATH.open("w", encoding="utf-8-sig", newline="") as f:
        writer = csv.DictWriter(f, fieldnames=csv_fields, extrasaction="ignore")
        writer.writeheader()
        for s in sambas:
            writer.writerow({k: s.get(k, "") for k in csv_fields})

    print(f"OK: Mangueira 1968 corrigida={fixed_m68} | Império Serrano 1948-1983 ajustados={fixed_imp}")


if __name__ == "__main__":
    main()
