#!/usr/bin/env python3
"""
Gera um briefing estruturado com fatos verificados, letra numerada por seção/linha
e termos do glossário presentes na letra para um lote de enredos.

Uso:
  python scripts/prepare_enredo_batch.py <id1> <id2> ...
"""

from __future__ import annotations

import json
import re
import sys
import unicodedata
from pathlib import Path

BASE_DIR = Path(__file__).resolve().parent.parent
SAMBAS_JSON = BASE_DIR / "data" / "sambas.json"
GLOSSARIO_JSON = BASE_DIR / "content" / "glossario.json"


def norm(text: str) -> str:
    s = unicodedata.normalize("NFKD", str(text or "").lower())
    s = "".join(ch for ch in s if not unicodedata.combining(ch))
    return re.sub(r"\s+", " ", re.sub(r"[^a-z0-9]+", " ", s)).strip()


def split_sections(letra: str) -> list[dict]:
    blocks = [
        [ln.strip() for ln in b.split("\n") if ln.strip()]
        for b in re.split(r"\n{2,}", str(letra or "").replace("\r\n", "\n").strip())
    ]
    blocks = [b for b in blocks if b]
    return [{"label": f"Estrofe {i+1}", "linhas": b} for i, b in enumerate(blocks)]


def main() -> int:
    ids = [a.strip() for a in sys.argv[1:] if a.strip()]
    if not ids:
        print("Uso: python scripts/prepare_enredo_batch.py <id1> <id2> ...", file=sys.stderr)
        return 1

    sambas = {s["id"]: s for s in json.loads(SAMBAS_JSON.read_text(encoding="utf-8")).get("sambas", []) if s.get("id")}
    glossario = json.loads(GLOSSARIO_JSON.read_text(encoding="utf-8")) if GLOSSARIO_JSON.exists() else {}

    gloss_index = []
    for gid, entry in glossario.items():
        base_term = str(entry.get("termo", "")).split("(")[0].split("/")[0].strip()
        tn = norm(base_term)
        if len(tn) >= 4:
            gloss_index.append((gid, entry.get("termo", ""), tn))

    for eid in ids:
        rec = sambas.get(eid)
        if not rec:
            print(f"[ERRO] id não encontrado em sambas.json: {eid}", file=sys.stderr)
            continue

        print("=" * 78)
        print(f"ID: {rec['id']}")
        meta_keys = [
            "school", "year", "grupo", "enredo", "posicao", "total_grupo", "pontos",
            "is_campea", "estandarte_total", "carnavalesco", "compositores", "interprete",
            "direcao_bateria", "casal_mspb", "presidente", "source", "source_url",
            "alt_source_url", "resultado_source_url", "sinopse_url", "notas_quesitos",
        ]
        for k in meta_keys:
            v = rec.get(k)
            if v is not None and v != "":
                print(f"  {k}: {v}")

        letra_norm = norm(rec.get("letra", ""))
        matched_gloss = []
        for gid, termo, tn in gloss_index:
            if re.search(r"(?<![a-z0-9])" + re.escape(tn) + r"(?![a-z0-9])", letra_norm):
                matched_gloss.append(f"{gid} ({termo})")
        print(f"  glossario_hits ({len(matched_gloss)}): {', '.join(matched_gloss[:35])}")

        secs = split_sections(rec.get("letra", ""))
        print("  LETRA:")
        for s_idx, sec in enumerate(secs):
            print(f"    [secao_idx={s_idx} · {sec['label']}]")
            for l_idx, line in enumerate(sec["linhas"]):
                print(f"      linha_idx={l_idx}: {line}")
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
