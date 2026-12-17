#!/usr/bin/env python3
"""
Auditoria gatekeeper completa da base do Passarela Dados.

Valida:
  1. Contagem exata de títulos no Grupo Especial contra data/audit_champions_ge.json.
  2. Nenhum ano do Grupo Especial com campeã fora da tabela-verdade oficial.
  3. 12/12 escolas do Grupo Especial 2027 (forecast_2027.json) com presidente,
     carnavalesco e intérprete preenchidos e atualizados.
  4. Ausência de lixo HTML (&amp;, <br>, etc.) em nomes de escolas e integrantes.
  5. Detecção de letras duplicadas entre anos distintos da mesma escola (alerta WARN).
  6. Gera RELATORIO_AUDITORIA_BASE.md.

Retorna código de saída 0 somente quando FAIL == 0.
"""

from __future__ import annotations

import json
import re
import sys
import unicodedata
from collections import defaultdict
from datetime import datetime, timezone
from pathlib import Path


def strip_accents(s: str) -> str:
    return unicodedata.normalize("NFKD", str(s or "")).encode("ascii", "ignore").decode("ascii")

BASE_DIR = Path(__file__).resolve().parent.parent
DATA_DIR = BASE_DIR / "data"

SAMBAS_JSON = DATA_DIR / "sambas.json"
FORECAST_JSON = DATA_DIR / "forecast_2027.json"
CHAMPIONS_PATH = DATA_DIR / "audit_champions_ge.json"
REPORT_MD = BASE_DIR / "RELATORIO_AUDITORIA_BASE.md"

STAFF_FIELDS = [
    "presidente",
    "carnavalesco",
    "interprete",
    "direcao_bateria",
    "casal_mspb",
    "rainha_bateria",
    "comissao_frente",
    "direcao_carnaval",
    "direcao_harmonia",
]


def main() -> int:
    sambas = json.loads(SAMBAS_JSON.read_text(encoding="utf-8"))["sambas"]
    fc = json.loads(FORECAST_JSON.read_text(encoding="utf-8"))["schools"]
    champs_cfg = json.loads(CHAMPIONS_PATH.read_text(encoding="utf-8"))
    champions_by_year: dict[str, list[str]] = champs_cfg["champions_by_year"]
    expected_ge: dict[str, int] = champs_cfg["expected_ge_titles"]

    fails: list[str] = []
    warns: list[str] = []
    passes: list[str] = []

    # 1. Contagem de títulos GE por escola
    ge_titles: dict[str, list[int]] = defaultdict(list)
    all_titles: dict[str, list[tuple[int, str]]] = defaultdict(list)
    school_names: dict[str, str] = {}

    for s in sambas:
        slug = s.get("school_slug", "")
        school_names[slug] = s.get("school", slug)
        yr = int(s["year"])
        if s.get("is_campea") or s.get("posicao") == 1:
            all_titles[slug].append((yr, s.get("grupo", "")))
            if s.get("grupo") == "Grupo Especial":
                ge_titles[slug].append(yr)

    for slug, exp_count in expected_ge.items():
        got = len(ge_titles.get(slug, []))
        if got == exp_count:
            passes.append(f"Títulos GE `{school_names.get(slug, slug)}`: {got}/{exp_count} OK")
        else:
            fails.append(f"Títulos GE `{school_names.get(slug, slug)}`: esperado {exp_count}, encontrado {got} ({sorted(ge_titles.get(slug, []))})")

    # 2. Verificar se há alguma campeã GE fora da tabela-verdade
    for s in sambas:
        if s.get("grupo") == "Grupo Especial" and (s.get("is_campea") or s.get("posicao") == 1):
            yr_str = str(s["year"])
            slug = s.get("school_slug", "")
            if slug not in champions_by_year.get(yr_str, []):
                fails.append(f"Campeã GE indevida em {yr_str}: {s.get('school')} ({slug})")

    if not any("Campeã GE indevida" in f for f in fails):
        passes.append("Nenhuma campeã de Acesso marcada como Grupo Especial")

    # 3. Verificar staff 2027 (12 escolas)
    if len(fc) != 12:
        fails.append(f"forecast_2027.json deveria ter 12 escolas, tem {len(fc)}")
    else:
        passes.append("forecast_2027.json com 12 escolas")

    for sc in fc:
        for req in ("presidente", "carnavalesco", "interprete"):
            if not str(sc.get(req) or "").strip():
                fails.append(f"2027 `{sc.get('school')}` sem `{req}`")
    if not any("2027 `" in f for f in fails):
        passes.append("Todas as 12 escolas 2027 possuem presidente, carnavalesco e intérprete")

    # 4. Verificar lixo HTML em nomes
    html_trash = []
    for s in sambas + fc:
        for f in ["school", "enredo"] + STAFF_FIELDS:
            val = str(s.get(f) or "")
            if re.search(r"&(?:amp|quot|lt|gt|nbsp);|<[a-z/]+>", val, re.I):
                html_trash.append(f"{s.get('id')} [{f}]: {val[:60]}")
    if html_trash:
        warns.extend(html_trash[:15])
    else:
        passes.append("Zero tags/entidades HTML residuais em nomes e enredos")

    # 5. Verificar letras duplicadas na mesma escola
    lyrics_seen: dict[tuple[str, str], int] = {}
    dup_lyrics = []
    for s in sambas:
        letra = re.sub(r"\s+", " ", str(s.get("letra") or "")).strip().lower()
        if len(letra) < 80:
            continue
        key = (s.get("school_slug", ""), letra)
        if key in lyrics_seen and lyrics_seen[key] != int(s["year"]):
            dup_lyrics.append(f"{s.get('school')} ({lyrics_seen[key]} == {s['year']})")
        else:
            lyrics_seen[key] = int(s["year"])
    if dup_lyrics:
        for d in dup_lyrics:
            warns.append(f"Letra idêntica em anos distintos: {d}")
    else:
        passes.append("Zero letras duplicadas entre anos distintos da mesma escola")

    # 5b. Verificar duplicidade Mestre X vs X e presença de Moacyr da Silva Pinto / Nome Civil (Apelido)
    bat_names = set()
    civil_paren_left = []
    for s in sambas + fc:
        b = str(s.get("direcao_bateria") or "").strip()
        if b:
            for part in re.split(r"\s*(?:,|e|/)\s*", b, flags=re.I):
                if part.strip():
                    bat_names.add(part.strip().lower())
        for f in STAFF_FIELDS:
            v = str(s.get(f) or "")
            if "moacyr da silva pinto" in v.lower():
                civil_paren_left.append(f"{s.get('id')} [{f}]: {v}")
    mestre_dups = [nm for nm in bat_names if nm.startswith("mestre ") and nm[7:] in bat_names]
    if mestre_dups:
        fails.append(f"Duplicidade 'Mestre X' vs 'X' em bateria: {mestre_dups[:10]}")
    else:
        passes.append("Zero duplicidade 'Mestre X' vs 'X' em direcao_bateria")
    if civil_paren_left:
        fails.append(f"Nome civil duplicado restante: {civil_paren_left[:5]}")
    else:
        passes.append("Zero duplicidade 'Moacyr da Silva Pinto' vs 'Ciça'")

    # 5b. Zero colisões de acento/pontuação/caixa entre nomes de pessoas
    sep_re = re.compile(r"(\s*,\s*|\s+e\s+|\s*/\s*)", re.I)
    by_norm_variants: dict[str, set[str]] = defaultdict(set)
    legend_ge_titles: dict[str, set[tuple[int, str]]] = defaultdict(set)
    for rec in sambas + fc:
        is_ge_c = bool(rec.get("is_campea") and rec.get("grupo") == "Grupo Especial")
        for f in STAFF_FIELDS:
            val = str(rec.get(f) or "")
            if not val:
                continue
            for part in sep_re.split(val):
                p_strip = part.strip()
                if not p_strip or sep_re.fullmatch(part):
                    continue
                nk = re.sub(r"\s+", " ", re.sub(r"[^a-z0-9]+", " ", strip_accents(p_strip).lower())).strip()
                if nk:
                    by_norm_variants[nk].add(p_strip)
                if is_ge_c:
                    legend_ge_titles[p_strip].add((int(rec.get("year") or 0), str(rec.get("school") or "")))

    acc_dups = [sorted(vs) for vs in by_norm_variants.values() if len(vs) > 1]
    if acc_dups:
        fails.append(f"Colisões de acentuação/caixa/pontuação restantes ({len(acc_dups)}): {acc_dups[:6]}")
    else:
        passes.append("Zero colisões de acentuação/caixa/pontuação nos elencos")

    expected_legends = {
        "Neguinho da Beija-Flor": 15,
        "Jamelão": 11,
        "Selminha Sorriso": 11,
        "Claudinho": 11,
        "Joãosinho Trinta": 9,
        "Farid Abrahão David": 8,
        "Wagner Araújo": 4,
        "Rosa Magalhães": 7,
        "Rute Alves": 6,
        "Ghislaine Cavalcanti": 6,
        "Dominguinhos do Estácio": 5,
        "Priscila Mota": 5,
        "Rodrigo Neri": 5,
        "Wander Pires": 4,
        "Ciça": 4,
        "Paulo Barros": 4,
        "Renato Lage": 4,
    }
    legend_mismatches = []
    for lname, exp_cnt in expected_legends.items():
        got = len(legend_ge_titles.get(lname, set()))
        if got != exp_cnt:
            legend_mismatches.append(f"{lname} (esperado {exp_cnt} GE, obtido {got})")
    if legend_mismatches:
        fails.append(f"Títulos GE de lendas divergentes: {legend_mismatches}")
    else:
        passes.append(f"Títulos GE conferidos para {len(expected_legends)} lendas-chave (incl. Wander Pires=4, Joãosinho=9, Claudinho=11)")

    # 6. Gerar relatório
    lines = [
        "# Relatório de Auditoria da Base — Passarela Dados",
        "",
        f"Gerado em: `{datetime.now(timezone.utc).isoformat(timespec='seconds')}`",
        "",
        f"- **Registros históricos (`sambas.json`):** {len(sambas)}",
        f"- **Projeção 2027 (`forecast_2027.json`):** {len(fc)} escolas",
        f"- **Checks PASS:** {len(passes)} | **WARN:** {len(warns)} | **FAIL:** {len(fails)}",
        "",
        "## Títulos no Grupo Especial (Auditados)",
        "",
        "| Escola | Títulos GE | Total (incl. Acesso) | Anos no GE |",
        "|---|---:|---:|---|",
    ]
    for slug in sorted(ge_titles.keys(), key=lambda k: (-len(ge_titles[k]), school_names.get(k, k))):
        yrs_str = ", ".join(str(y) for y in sorted(ge_titles[slug]))
        lines.append(f"| {school_names.get(slug, slug)} | {len(ge_titles[slug])} | {len(all_titles[slug])} | {yrs_str} |")

    lines.extend(["", "## Equipe Atual das 12 Escolas (Carnaval 2027)", "", "| Escola | Presidente | Carnavalesco | Intérprete | Mestre de Bateria |", "|---|---|---|---|---|"])
    for sc in fc:
        lines.append(
            f"| {sc.get('school')} | {sc.get('presidente') or '-'} | {sc.get('carnavalesco') or '-'} | "
            f"{sc.get('interprete') or '-'} | {sc.get('direcao_bateria') or '-'} |"
        )

    if warns:
        lines.extend(["", "## Alertas (WARN)", ""])
        for w in warns:
            lines.append(f"- {w}")
    if fails:
        lines.extend(["", "## Falhas (FAIL)", ""])
        for fl in fails:
            lines.append(f"- {fl}")

    REPORT_MD.write_text("\n".join(lines) + "\n", encoding="utf-8")

    print(f"AUDITORIA DA BASE: {len(passes)} PASS | {len(warns)} WARN | {len(fails)} FAIL")
    for fl in fails:
        print("  [FAIL]", fl)
    for w in warns[:10]:
        print("  [WARN]", w)
    print(f"Relatório salvo em {REPORT_MD.name}")
    return 1 if fails else 0


if __name__ == "__main__":
    raise SystemExit(main())
