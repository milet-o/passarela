#!/usr/bin/env python3
"""
Auditoria completa da base de dados do Carnaval de São Paulo (data/sp/sambas.json).
Verifica:
  - Contagem total, escolas únicas, divisões (escolas vs blocos), anos.
  - Conferência EXATA de títulos oficiais do Grupo Especial (1968–2026) contra data/sp/audit_champions_ge.json.
  - Cobertura de letras, sinopses, áudios, fichas técnicas e notas_quesitos.
  - Integridade: duplicatas, notas fora de [0, 10], letras idênticas (reedições).
  - Cruzamento de profissionais RJ <-> SP (ponte de carreiras unificadas!).
Gera RELATORIO_AUDITORIA_SP.md na raiz do projeto.
"""

from __future__ import annotations

import datetime as dt
import json
import re
import unicodedata
from collections import Counter, defaultdict
from pathlib import Path
from typing import Any

BASE_DIR = Path(__file__).resolve().parent.parent.parent
SP_DB = BASE_DIR / "data" / "sp" / "sambas.json"
RJ_DB = BASE_DIR / "data" / "sambas.json"
CHAMPIONS_GT = BASE_DIR / "data" / "sp" / "audit_champions_ge.json"
TEMATICA_SP = BASE_DIR / "data" / "sp" / "enredos_tematica.json"
OUT_MD = BASE_DIR / "RELATORIO_AUDITORIA_SP.md"


def norm_person(name: str) -> str:
    s = "".join(c for c in unicodedata.normalize("NFKD", str(name or "")) if not unicodedata.combining(c))
    s = re.sub(r"[^a-z\s]", " ", s.lower())
    return re.sub(r"\s+", " ", s).strip()


def split_people(val: str) -> list[str]:
    if not val:
        return []
    parts = re.split(r"[,;/]|\s+e\s+", val)
    return [p.strip() for p in parts if len(p.strip()) >= 5 and norm_person(p) not in {"comissao", "comissao de carnaval", "mestre", "nao consta"}]


def main() -> None:
    db = json.loads(SP_DB.read_text(encoding="utf-8"))
    recs: list[dict[str, Any]] = db["sambas"]
    meta = db["meta"]
    gt = json.loads(CHAMPIONS_GT.read_text(encoding="utf-8"))
    champs_by_year = gt["champions_by_year"]
    totals_expected = gt["totals_expected"]

    passes: list[str] = []
    warns: list[str] = []
    fails: list[str] = []

    # 1. Basic counts
    total = len(recs)
    escolas_only = [r for r in recs if not r.get("is_bloco")]
    blocos_only = [r for r in recs if r.get("is_bloco")]
    if total >= 4000:
        passes.append(f"Volume histórico excelente: {total} desfiles ({len(escolas_only)} escolas + {len(blocos_only)} blocos)")
    else:
        warns.append(f"Volume abaixo do esperado: {total} desfiles")

    # 2. Unique IDs
    ids = [r["id"] for r in recs]
    if len(ids) == len(set(ids)):
        passes.append("Todos os IDs prefixados `sp:` são únicos")
    else:
        fails.append(f"IDs duplicados detectados: {len(ids) - len(set(ids))}")

    # 3. Exact GE Champions Audit (1968–2026)
    ge_wins: dict[str, list[int]] = defaultdict(list)
    for r in recs:
        if r["grupo"] == "Grupo Especial" and r.get("is_campea") and 1968 <= r["year"] <= 2026:
            ge_wins[r["school_slug"]].append(r["year"])

    for slug, exp in totals_expected.items():
        got = len(ge_wins.get(slug, []))
        if got == exp:
            passes.append(f"Títulos GE {slug}: {got} == {exp}")
        else:
            fails.append(f"Divergência títulos GE {slug}: obtido={got}, esperado={exp}, anos={sorted(ge_wins.get(slug, []))}")

    # Check every year in ground truth exists
    for yr_s, slist in champs_by_year.items():
        for sl in slist:
            if int(yr_s) not in ge_wins.get(sl, []):
                fails.append(f"Campeã ausente no GE: {yr_s} -> {sl}")

    # 4. Notes validity
    bad_notes = 0
    ge_modern = [r for r in recs if r["grupo"] == "Grupo Especial" and 2005 <= r["year"] <= 2026]
    ge_modern_with_notes = sum(1 for r in ge_modern if r.get("notas_quesitos"))
    for r in recs:
        nq = r.get("notas_quesitos") or {}
        for k, v in nq.items():
            if not (0.0 <= float(v) <= 10.0):
                bad_notes += 1
    if bad_notes == 0:
        passes.append("Todas as notas_quesitos estão na faixa válida [0.0, 10.0]")
    else:
        fails.append(f"Encontradas {bad_notes} notas fora da faixa [0, 10]")

    if ge_modern_with_notes >= 200:
        passes.append(f"Cobertura forte de notas GE (2005–2026): {ge_modern_with_notes}/{len(ge_modern)} desfiles")
    else:
        warns.append(f"Cobertura parcial de notas GE (2005–2026): {ge_modern_with_notes}/{len(ge_modern)} desfiles")

    # 5. Identical lyrics (re-editions / potential copy errors)
    by_lyric: dict[tuple[str, str], list[int]] = defaultdict(list)
    for r in recs:
        lt = re.sub(r"[^a-z]", "", norm_person(r.get("letra", "")))[:180]
        if len(lt) >= 90:
            by_lyric[(r["school_slug"], lt)].append(r["year"])
    dup_lyrics = [(k[0], sorted(set(v))) for k, v in by_lyric.items() if len(set(v)) > 1]
    for sl, yrs in dup_lyrics[:20]:
        warns.append(f"Letra idêntica em anos distintos: {sl} ({', '.join(str(y) for y in yrs)})")

    # 6. Cross-circuit RJ <-> SP professionals bridge!
    cross_roles: dict[str, list[str]] = {}
    if RJ_DB.exists():
        rj_recs = json.loads(RJ_DB.read_text(encoding="utf-8"))["sambas"]
        for role in ["carnavalesco", "interprete", "direcao_bateria", "casal_mspb"]:
            rj_set = {norm_person(p): p for r in rj_recs for p in split_people(r.get(role, ""))}
            sp_set = {norm_person(p): p for r in escolas_only for p in split_people(r.get(role, ""))}
            shared = sorted(set(rj_set.keys()) & set(sp_set.keys()))
            cross_roles[role] = [rj_set[k] for k in shared if len(k) >= 7]

    # 7. Coverage by group
    grp_c = Counter(r["grupo"] for r in recs)
    with_letra = sum(1 for r in recs if r.get("letra"))
    with_sin = sum(1 for r in recs if r.get("has_sinopse"))
    with_aud = sum(1 for r in recs if r.get("audio_url"))
    with_car = sum(1 for r in escolas_only if r.get("carnavalesco"))
    with_int = sum(1 for r in escolas_only if r.get("interprete"))
    with_bat = sum(1 for r in escolas_only if r.get("direcao_bateria"))
    with_casal = sum(1 for r in escolas_only if r.get("casal_mspb"))

    # 8. Build Markdown Report
    now_iso = dt.datetime.now(dt.timezone.utc).isoformat(timespec="seconds")
    lines = [
        "# Relatório de Auditoria da Base — Carnaval de São Paulo (passarela.)",
        "",
        f"Gerado em: `{now_iso}`",
        "",
        f"- **Registros históricos (`data/sp/sambas.json`):** {total} ({len(escolas_only)} escolas de samba + {len(blocos_only)} blocos)",
        f"- **Escolas/blocos únicos:** {meta['total_schools']} ({meta['total_escolas_samba']} escolas de samba)",
        f"- **Período:** {meta['min_year']}–{meta['max_year']}",
        f"- **Checks PASS:** {len(passes)} | **WARN:** {len(warns)} | **FAIL:** {len(fails)}",
        "",
        "## Cobertura Geral dos Campos",
        "",
        "| Métrica | Registros | % |",
        "|---|---:|---:|",
        f"| Com letra de samba-enredo | {with_letra} | {100*with_letra/total:.1f}% |",
        f"| Com sinopse limpa | {with_sin} | {100*with_sin/total:.1f}% |",
        f"| Com áudio MP3 | {with_aud} | {100*with_aud/total:.1f}% |",
        f"| Com carnavalesco (escolas) | {with_car} | {100*with_car/len(escolas_only):.1f}% |",
        f"| Com intérprete (escolas) | {with_int} | {100*with_int/len(escolas_only):.1f}% |",
        f"| Com mestre de bateria (escolas) | {with_bat} | {100*with_bat/len(escolas_only):.1f}% |",
        f"| Com 1º casal MS/PB (escolas) | {with_casal} | {100*with_casal/len(escolas_only):.1f}% |",
        f"| GE 2005–2026 com `notas_quesitos` | {ge_modern_with_notes}/{len(ge_modern)} | {100*ge_modern_with_notes/max(1,len(ge_modern)):.1f}% |",
        "",
        "## Distribuição por Divisão",
        "",
        "| Divisão | Desfiles |",
        "|---|---:|",
    ]
    for g, cnt in grp_c.most_common():
        lines.append(f"| {g} | {cnt} |")

    lines += [
        "",
        "## Títulos Oficiais no Grupo Especial (1968–2026 — Auditados)",
        "",
        "| Escola (`school_slug`) | Títulos Obtidos | Esperado | Anos |",
        "|---|---:|---:|---|",
    ]
    for slug, exp in totals_expected.items():
        yrs = sorted(ge_wins.get(slug, []))
        lines.append(f"| `{slug}` | {len(yrs)} | {exp} | {', '.join(str(y) for y in yrs)} |")

    if cross_roles:
        lines += [
            "",
            "## Ponte de Carreiras Unificadas (RJ ↔ SP)",
            "",
            "| Função | Profissionais em comum | Exemplos |",
            "|---|---:|---|",
        ]
        for role, names in cross_roles.items():
            lines.append(f"| `{role}` | {len(names)} | {', '.join(names[:8])} |")

    if TEMATICA_SP.exists():
        tem = json.loads(TEMATICA_SP.read_text(encoding="utf-8"))
        tge = tem["lentes"].get("grupo_especial_anhembi_1991_2026", {})
        if tge.get("temas"):
            lines += [
                "",
                f"## Classificação Temática — Grupo Especial Anhembi (1991–2026, n={tge['n']})",
                "",
                "| Tema Principal | Desfiles | % |",
                "|---|---:|---:|",
            ]
            for cat, info in tge["temas"].items():
                lines.append(f"| {cat} | {info['count']} | {info['pct']:.1f}% |")

    if fails:
        lines += ["", "## Falhas (FAIL)", ""]
        for f in fails:
            lines.append(f"- {f}")

    if warns:
        lines += ["", "## Alertas (WARN)", ""]
        for w in warns:
            lines.append(f"- {w}")

    OUT_MD.write_text("\n".join(lines) + "\n", encoding="utf-8")
    print(f"Auditoria SP concluída! PASS={len(passes)} | WARN={len(warns)} | FAIL={len(fails)}")
    print(f"Relatório salvo em: {OUT_MD}")
    if fails:
        print("FALHAS:")
        for f in fails:
            print("  -", f)


if __name__ == "__main__":
    main()
