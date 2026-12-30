#!/usr/bin/env python3
"""
Classificação temática auditada dos enredos do Carnaval de São Paulo (1949–2027),
reutilizando o motor lexical e as 9 categorias canônicas de scripts/classify_themes.py.

Gera:
  - data/sp/enredos_tematica.json
  - data/sp/enredos_tematica.js   (window.PASSARELA_SP_TEMATICA = ...)
  - data/sp/enredos_tematica.csv  (UTF-8 com BOM)
"""

from __future__ import annotations

import csv
import datetime as dt
import json
import sys
from collections import Counter, defaultdict
from pathlib import Path
from typing import Any

BASE_DIR = Path(__file__).resolve().parent.parent.parent
sys.path.insert(0, str(BASE_DIR / "scripts"))

import classify_themes as ct  # noqa: E402

DATA_DIR = BASE_DIR / "data" / "sp"
SAMBAS_PATH = DATA_DIR / "sambas.json"
OUT_JSON = DATA_DIR / "enredos_tematica.json"
OUT_JS = DATA_DIR / "enredos_tematica.js"
OUT_CSV = DATA_DIR / "enredos_tematica.csv"


def summarize_slice(items: list[dict[str, Any]]) -> dict[str, Any]:
    return ct.summarize_slice(items)


def main() -> None:
    db = json.loads(SAMBAS_PATH.read_text(encoding="utf-8"))
    sambas: list[dict[str, Any]] = db["sambas"]

    print(f"Classificando {len(sambas)} enredos de São Paulo com motor do Passarela ...")
    classified: list[dict[str, Any]] = []
    for r in sambas:
        res = ct.classify_record({
            "enredo": r.get("enredo", ""),
            "letra": r.get("letra", ""),
            "dossier_text": r.get("sinopse", ""),
        })
        yr = r["year"]
        classified.append({
            "id": r["id"],
            "school_slug": r["school_slug"],
            "school": r["school"],
            "year": yr,
            "decade": f"{(yr // 10) * 10}s",
            "grupo": r["grupo"],
            "is_bloco": bool(r.get("is_bloco")),
            "enredo": r.get("enredo", ""),
            "posicao": r.get("posicao"),
            "is_campea": bool(r.get("is_campea")),
            "is_podio": bool(r.get("is_podio")),
            "tema_principal": res["tema_principal"],
            "camada_religiosa": res["camada_religiosa"],
            "confianca": res["confianca"],
            "justificativa": res["justificativa"],
        })

    escolas_only = [x for x in classified if not x["is_bloco"]]
    ge_all = [x for x in escolas_only if x["grupo"] == "Grupo Especial"]
    ge_anhembi_hist = [x for x in ge_all if 1991 <= x["year"] <= 2026]
    ge_anhembi_27 = [x for x in ge_all if 1991 <= x["year"] <= 2027]
    ge_2015_2026 = [x for x in ge_all if 2015 <= x["year"] <= 2026]
    ge_2015_2027 = [x for x in ge_all if 2015 <= x["year"] <= 2027]
    ge_2020_2026 = [x for x in ge_all if 2020 <= x["year"] <= 2026]
    ge_2020_2027 = [x for x in ge_all if 2020 <= x["year"] <= 2027]
    ge_2027 = [x for x in ge_all if x["year"] == 2027]

    por_decada_geral: dict[str, Any] = {}
    por_decada_ge: dict[str, Any] = {}
    for dec in sorted(set(x["decade"] for x in escolas_only)):
        por_decada_geral[dec] = summarize_slice([x for x in escolas_only if x["decade"] == dec])
        ge_d = [x for x in ge_all if x["decade"] == dec]
        if ge_d:
            por_decada_ge[dec] = summarize_slice(ge_d)

    def perf_by_theme(items: list[dict[str, Any]]) -> dict[str, Any]:
        out = {}
        for cat in ct.CATEGORIES:
            sub = [x for x in items if x["tema_principal"] == cat]
            wins = sum(1 for x in sub if x["is_campea"])
            pods = sum(1 for x in sub if x["is_podio"])
            out[cat] = {
                "desfiles": len(sub),
                "campeas": wins,
                "podios": pods,
                "taxa_campea_pct": round(100.0 * wins / len(sub), 2) if sub else 0.0,
            }
        return out

    conf_c = Counter(x["confianca"] for x in classified)
    meta = {
        "circuit": "sp",
        "titulo": "Classificação Temática dos Enredos do Carnaval de São Paulo (1949–2027)",
        "generated_at": dt.datetime.now(dt.timezone.utc).isoformat(),
        "total_desfiles": len(classified),
        "total_escolas_samba": len(escolas_only),
        "periodo": f"{min(x['year'] for x in classified)}–{max(x['year'] for x in classified)}",
        "distribuicao_confianca": dict(conf_c),
        "categorias": ct.CATEGORIES,
    }

    payload = {
        "meta": meta,
        "lentes": {
            "geral_1949_2027": summarize_slice(escolas_only),
            "grupo_especial_1949_2027": summarize_slice(ge_all),
            "grupo_especial_1991_2027": summarize_slice(ge_anhembi_27),
            "grupo_especial_2015_2027": summarize_slice(ge_2015_2027),
            "grupo_especial_2020_2027": summarize_slice(ge_2020_2027),
            "grupo_especial_2027": summarize_slice(ge_2027),
            # Mantém chaves legadas para compatibilidade com scripts de auditoria
            "geral_escolas": summarize_slice(escolas_only),
            "grupo_especial_all": summarize_slice(ge_all),
            "grupo_especial_anhembi_1991_2026": summarize_slice(ge_anhembi_hist),
            "grupo_especial_2015_2026": summarize_slice(ge_2015_2026),
            "grupo_especial_2020_2026": summarize_slice(ge_2020_2026),
        },
        "por_decada_geral": por_decada_geral,
        "por_decada_ge": por_decada_ge,
        "desempenho_ge_anhembi_1991_2026": perf_by_theme(ge_anhembi_hist),
        "desempenho_ge_2015_2026": perf_by_theme(ge_2015_2026),
        "desempenho_ge_2020_2026": perf_by_theme(ge_2020_2026),
        "enredos": classified,
    }

    OUT_JSON.write_text(json.dumps(payload, ensure_ascii=False, indent=2), encoding="utf-8")
    OUT_JS.write_text(
        "window.PASSARELA_SP_TEMATICA = " + json.dumps(payload, ensure_ascii=False, separators=(",", ":")) + ";",
        encoding="utf-8",
    )

    with OUT_CSV.open("w", encoding="utf-8-sig", newline="") as f:
        w = csv.DictWriter(
            f,
            fieldnames=["id", "year", "decade", "grupo", "is_bloco", "school", "school_slug", "enredo", "posicao", "is_campea", "is_podio", "tema_principal", "camada_religiosa", "confianca", "justificativa"],
            extrasaction="ignore",
        )
        w.writeheader()
        w.writerows(classified)

    print(f"CONCLUÍDO! Salvo em {OUT_JSON}")
    print(f"  Confiança: {dict(conf_c)}")
    print(f"  GE Anhembi (1991–2026): n={len(ge_anhembi_hist)} | GE 2027: n={len(ge_2027)}")


if __name__ == "__main__":
    main()
