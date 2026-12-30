#!/usr/bin/env python3
"""
Coletor estruturado da Wikipédia PT-BR para o Festival Folclórico de Parintins:
  1. Festival Folclórico de Parintins -> Resultados e temas (1966-2026)
  2. Boi Garantido -> Temas/subtemas (1986-2026) + Elenco histórico de todos os itens individuais
  3. Boi Caprichoso -> Temas/subtemas (1985-2026) + Elenco histórico de todos os itens individuais

Usa apenas requests + stdlib. Cache local em scraper_cache/parintins/wiki/.
Saídas:
  - scraper_cache/parintins/wiki_edicoes.json
  - data/parintins/elenco.json
"""

from __future__ import annotations

import datetime as dt
import json
import re
import time
import unicodedata
from pathlib import Path
from typing import Any

import requests

BASE_DIR = Path(__file__).resolve().parent.parent.parent
CACHE_DIR = BASE_DIR / "scraper_cache" / "parintins" / "wiki"
OUT_EDICOES = BASE_DIR / "scraper_cache" / "parintins" / "wiki_edicoes.json"
OUT_ELENCO = BASE_DIR / "data" / "parintins" / "elenco.json"

HEADERS = {
    "User-Agent": "PassarelaDados/1.0 (https://passareladados.vercel.app; pesquisa cultural)"
}
API_URL = "https://pt.wikipedia.org/w/api.php"


def strip_accents(s: str) -> str:
    return "".join(
        ch for ch in unicodedata.normalize("NFKD", str(s or "")) if not unicodedata.combining(ch)
    )


def slugify(s: str) -> str:
    t = strip_accents(s).lower()
    t = re.sub(r"[^a-z0-9]+", "-", t).strip("-")
    return re.sub(r"-{2,}", "-", t)


def fetch_wikitext(page: str, cache_name: str, force: bool = False) -> str:
    CACHE_DIR.mkdir(parents=True, exist_ok=True)
    cp = CACHE_DIR / f"{cache_name}.txt"
    if cp.exists() and not force and cp.stat().st_size > 1000:
        return cp.read_text(encoding="utf-8", errors="replace")

    time.sleep(0.25)
    r = requests.get(
        API_URL,
        params={"action": "parse", "page": page, "prop": "wikitext", "format": "json"},
        headers=HEADERS,
        timeout=25,
    )
    r.raise_for_status()
    wt = r.json().get("parse", {}).get("wikitext", {}).get("*", "")
    cp.write_text(wt, encoding="utf-8")
    return wt


def clean_wiki(text: str) -> str:
    if not text:
        return ""
    s = re.sub(r"<ref[^>]*/>", "", text)
    s = re.sub(r"<ref[^>]*>.*?</ref>", "", s, flags=re.S)
    s = re.sub(r"<!--.*?-->", "", s, flags=re.S)
    s = re.sub(r"\{\{[^{}]*font color\|[^|]*\|([^}]+)\}\}", r"\1", s, flags=re.I)
    s = re.sub(r"\{\{[^{}]*nowrap\|([^}]+)\}\}", r"\1", s, flags=re.I)
    s = re.sub(r"\{\{[^}]+\}\}", "", s)
    # Wiki links [[Target|Label]] -> Label, [[Target]] -> Target
    s = re.sub(r"\[\[[^|\]]+\|([^\]]+)\]\]", r"\1", s)
    s = re.sub(r"\[\[([^\]]+)\]\]", r"\1", s)
    s = re.sub(r"<br\s*/?>", " | ", s, flags=re.I)
    s = re.sub(r"<[^>]+>", "", s)
    s = s.replace("'''", "").replace("''", "")
    s = s.replace("❤︎", "").replace("★", "").replace("❤", "")
    s = s.replace("&nbsp;", " ").replace("\xa0", " ")
    s = re.sub(r"\s*\|\s*", " | ", s)
    s = re.sub(r"\s+", " ", s).strip()
    s = re.sub(r"^\|\s*|\s*\|$", "", s).strip()
    return s


def split_wiki_tables(wt: str) -> list[str]:
    tables = []
    pos = 0
    while True:
        start = wt.find("{|", pos)
        if start == -1:
            break
        depth = 0
        i = start
        end = -1
        while i < len(wt) - 1:
            two = wt[i:i + 2]
            if two == "{|":
                depth += 1
                i += 2
                continue
            if two == "|}":
                depth -= 1
                i += 2
                if depth == 0:
                    end = i
                    break
                continue
            i += 1
        if end == -1:
            break
        tables.append(wt[start:end])
        pos = end
    return tables


def parse_wiki_table(tbl: str) -> tuple[str, list[list[str]]]:
    """Returns (caption, rows of cells) with cell attributes stripped."""
    cap_m = re.search(r"^\|\+\s*(.+)$", tbl, re.M)
    caption = clean_wiki(cap_m.group(1)) if cap_m else ""
    body = tbl.split("|-")
    rows: list[list[str]] = []
    for chunk in body[1:]:
        lines = [ln.strip() for ln in chunk.splitlines() if ln.strip() and not ln.strip().startswith("|}")]
        if not lines:
            continue
        cells: list[str] = []
        cur = ""
        for ln in lines:
            if ln.startswith("!") or ln.startswith("|"):
                # Split on || or !! outside wiki links
                prefix = ln[0]
                rest = ln[1:]
                sep = "||" if prefix == "|" else "!!"
                parts = rest.split(sep)
                for p in parts:
                    # Strip leading style attributes like `style="..." | value` or `rowspan="2" | value`
                    # Care must be taken not to split [[Link|Label]]
                    m_attr = re.match(r"^(?:(?:rowspan|colspan|style|scope|class|align|bgcolor|width|data-[a-z-]+)\s*=\s*(?:\"[^\"]*\"|'[^']*'|[^\s|]+)\s*)+\|\s*(.*)$", p.strip(), re.I)
                    if m_attr:
                        val = m_attr.group(1)
                    else:
                        val = p
                    cells.append(val.strip())
            else:
                if cells:
                    cells[-1] = cells[-1] + " " + ln
        if cells:
            rows.append(cells)
    return caption, rows


def parse_results_table(wt: str) -> list[dict[str, Any]]:
    idx = wt.find("== Resultados e temas ==")
    if idx == -1:
        idx = wt.find("Resultados e temas")
    section = wt[idx:] if idx != -1 else wt
    tables = split_wiki_tables(section)
    if not tables:
        return []
    _, rows = parse_wiki_table(tables[0])

    edicoes: list[dict[str, Any]] = []
    for r in rows:
        # Clean raw cells
        if not r:
            continue
        # Extract edition number and year
        ed_txt = clean_wiki(r[0]) if len(r) > 0 else ""
        yr_txt = clean_wiki(r[1]) if len(r) > 1 else ""
        ed_m = re.search(r"(\d+)", ed_txt)
        yr_m = re.search(r"\b(19[6-9]\d|20[0-2]\d)\b", yr_txt)
        if not yr_m:
            continue
        ano = int(yr_m.group(1))
        edicao = int(ed_m.group(1)) if ed_m else None

        joined_clean = " ".join(clean_wiki(c) for c in r[2:])
        joined_low = strip_accents(joined_clean).lower()

        def extract_boi_and_theme(cell_raw: str) -> tuple[str, str]:
            # Raw cell often has: Garantido<br>''Tema do Boi''
            m_it = re.search(r"''([^']+)''", cell_raw)
            theme = clean_wiki(m_it.group(1)) if m_it else ""
            # Remove theme before identifying boi
            txt = clean_wiki(cell_raw)
            if "garantido" in txt.lower():
                boi = "garantido"
            elif "caprichoso" in txt.lower():
                boi = "caprichoso"
            else:
                boi = ""
            return boi, theme

        rec: dict[str, Any] = {
            "edicao": edicao,
            "ano": ano,
            "campeao": None,
            "vice": None,
            "empate": False,
            "sem_disputa": False,
            "controversia": False,
            "tema_garantido": "",
            "tema_caprichoso": "",
            "observacao": "",
        }

        # Special rows (1966, 1967, 1978, 2000, 2020, 2021, etc.)
        if "nao houve disputa" in joined_low or "cancelado" in joined_low or "pandemia" in joined_low or "nao houve festival" in joined_low:
            rec["campeao"] = "sem_disputa"
            rec["sem_disputa"] = True
            rec["observacao"] = joined_clean
        elif ano in (1966, 1967, 1978) or ("cnn brasil atribui" in joined_low):
            rec["campeao"] = "controverso"
            rec["controversia"] = True
            rec["observacao"] = joined_clean
        elif "empate" in joined_low or ano == 2000:
            rec["campeao"] = "empate"
            rec["empate"] = True
            rec["observacao"] = "Empate oficial entre Garantido e Caprichoso." if ano == 2000 else joined_clean
            for c in r[2:]:
                b, t = extract_boi_and_theme(c)
                if b == "garantido" and t:
                    rec["tema_garantido"] = t
                elif b == "caprichoso" and t:
                    rec["tema_caprichoso"] = t
        else:
            # Standard row: symbols + boi/theme cells
            parsed_bois: list[tuple[str, str]] = []
            for c in r[2:]:
                b, t = extract_boi_and_theme(c)
                if b:
                    parsed_bois.append((b, t))
            if len(parsed_bois) >= 1:
                champ_boi, champ_theme = parsed_bois[0]
                rec["campeao"] = champ_boi
                if champ_boi == "garantido" and champ_theme:
                    rec["tema_garantido"] = champ_theme
                elif champ_boi == "caprichoso" and champ_theme:
                    rec["tema_caprichoso"] = champ_theme
            if len(parsed_bois) >= 2:
                vice_boi, vice_theme = parsed_bois[1]
                rec["vice"] = vice_boi
                if vice_boi == "garantido" and vice_theme:
                    rec["tema_garantido"] = vice_theme
                elif vice_boi == "caprichoso" and vice_theme:
                    rec["tema_caprichoso"] = vice_theme

        edicoes.append(rec)
    return edicoes


def parse_subtemas_table(wt: str, boi: str) -> dict[int, dict[str, Any]]:
    idx = wt.find("== Festivais ==")
    if idx == -1:
        return {}
    end_idx = wt.find("== Integrantes", idx)
    section = wt[idx:end_idx if end_idx != -1 else len(wt)]
    tables = split_wiki_tables(section)
    out: dict[int, dict[str, Any]] = {}
    for tbl in tables:
        cap, rows = parse_wiki_table(tbl)
        if "tema" not in cap.lower() and "subtema" not in cap.lower():
            continue
        for r in rows:
            if not r:
                continue
            yr_m = re.search(r"\b(19[6-9]\d|20[0-2]\d)\b", clean_wiki(r[0]))
            if not yr_m:
                continue
            yr = int(yr_m.group(1))
            tema = clean_wiki(r[1]) if len(r) > 1 else ""
            subtemas = [clean_wiki(c) for c in r[2:] if clean_wiki(c) and clean_wiki(c) != "—"]
            out[yr] = {"tema": tema, "subtemas": subtemas, "boi": boi}
    return out


ITEM_HEADING_MAP = {
    "presidencia": "presidente",
    "apresentador": "apresentador",
    "levantadores de toadas": "levantador",
    "levantador de toadas": "levantador",
    "batucada": "batucada_marujada",
    "marujada de guerra": "batucada_marujada",
    "marujada": "batucada_marujada",
    "porta-estandarte": "porta_estandarte",
    "porta estandarte": "porta_estandarte",
    "amo do boi": "amo_do_boi",
    "sinhazinha da fazenda": "sinhazinha",
    "rainha do folclore": "rainha_folclore",
    "cunha-poranga": "cunha_poranga",
    "cunha poranga": "cunha_poranga",
    "evolucao do boi": "evolucao_boi",
    "paje": "paje",
    "galera": "galera",
}


def expand_period(period_str: str) -> list[int]:
    """Expands strings like '2014–2017', '2018, 2022–presente', '1999–2000; 2003' into years."""
    s = strip_accents(period_str).lower()
    s = re.sub(r"\([^)]*\)", " ", s)
    s = s.replace("presente", "2027").replace("atual", "2027").replace("atualmente", "2027")
    s = s.replace("—", "–").replace("−", "–")
    years: set[int] = set()
    # Ranges: 2014-2017 or 2014–2017
    for m in re.finditer(r"\b(19[6-9]\d|20[0-2]\d)\s*[–\-]\s*(19[6-9]\d|20[0-2]\d)\b", s):
        y1, y2 = int(m.group(1)), int(m.group(2))
        if y1 <= y2 and (y2 - y1) <= 65:
            years.update(range(y1, y2 + 1))
    # Single years
    for m in re.finditer(r"\b(19[6-9]\d|20[0-2]\d)\b", s):
        y = int(m.group(1))
        years.add(y)
    # Remove pandemic non-competition years from active years? Keep them annotated separately
    return sorted(y for y in years if 1965 <= y <= 2027)


def parse_elenco_sections(wt: str, boi: str) -> list[dict[str, Any]]:
    idx = wt.find("== Integrantes e funções no festival ==")
    if idx == -1:
        idx = wt.find("== Integrantes")
    if idx == -1:
        return []
    end_idx = re.search(r"\n==\s+(?:Prêmios|Ver também|Notas|Referências|Ligações|Bibliografia)", wt[idx:])
    section = wt[idx:idx + end_idx.start()] if end_idx else wt[idx:]

    # Split by level-3 headings === Heading ===
    parts = re.split(r"\n===\s*([^=]+?)\s*===\s*\n", section)
    entries: list[dict[str, Any]] = []

    for i in range(1, len(parts) - 1, 2):
        heading_raw = clean_wiki(parts[i])
        body = parts[i + 1]
        h_norm = strip_accents(heading_raw).lower().strip()
        item_key = ITEM_HEADING_MAP.get(h_norm)
        if not item_key:
            continue

        tables = split_wiki_tables(body)
        for tbl in tables:
            cap, rows = parse_wiki_table(tbl)
            # Detect columns: usually [Nome, Período] or [Ano/Período, Nome]
            for r in rows:
                if len(r) < 2:
                    continue
                c0 = clean_wiki(r[0])
                c1 = clean_wiki(r[1])
                c2 = clean_wiki(r[2]) if len(r) > 2 else ""
                if not c0 or not c1:
                    continue
                # Skip header rows
                if any(h in strip_accents(c0).lower() for h in ["presidente", "nome", "apresentador", "levantador", "item", "periodo", "ano"]):
                    if not re.search(r"\d{4}", c0) and not re.search(r"\d{4}", c1):
                        continue

                # Determine which column has the year(s)
                c0_has_yr = bool(re.search(r"\b(19[6-9]\d|20[0-2]\d)\b", c0))
                c1_has_yr = bool(re.search(r"\b(19[6-9]\d|20[0-2]\d)\b", c1))
                c2_has_yr = bool(re.search(r"\b(19[6-9]\d|20[0-2]\d)\b", c2))

                if c1_has_yr and not c0_has_yr:
                    nome, periodo_raw = c0, c1
                elif c0_has_yr and not c1_has_yr:
                    periodo_raw, nome = c0, c1
                elif c2_has_yr:
                    nome, periodo_raw = c0, c2
                else:
                    continue

                nome = re.sub(r"\([^)]*\)", "", nome).strip()
                nome = re.sub(r"\s+", " ", nome).strip(" -–|,;")
                if not nome or len(nome) < 2 or nome.lower() in {"—", "-", "vago", "sem registro"}:
                    continue

                # Handle multiple names separated by ` | ` in a single row (e.g. duos)
                sub_names = [n.strip() for n in nome.split(" | ") if n.strip()]
                anos = expand_period(periodo_raw)
                if not anos:
                    continue

                for nm in sub_names:
                    entries.append({
                        "boi": boi,
                        "item": item_key,
                        "item_label": heading_raw,
                        "nome": nm,
                        "slug": slugify(nm),
                        "periodo_raw": periodo_raw,
                        "ano_inicio": anos[0],
                        "ano_fim": anos[-1],
                        "anos": anos,
                        "nota_tabela": cap,
                    })
    return entries


def main() -> None:
    OUT_EDICOES.parent.mkdir(parents=True, exist_ok=True)
    OUT_ELENCO.parent.mkdir(parents=True, exist_ok=True)

    print("[1/3] Baixando Wikipédia: Festival Folclórico de Parintins ...")
    wt_fest = fetch_wikitext("Festival Folclórico de Parintins", "festival_parintins")
    edicoes = parse_results_table(wt_fest)
    print(f"  -> {len(edicoes)} edições extraídas ({edicoes[0]['ano']}–{edicoes[-1]['ano']})")

    print("[2/3] Baixando Wikipédia: Boi Garantido e Boi Caprichoso ...")
    wt_gar = fetch_wikitext("Boi Garantido", "boi_garantido")
    wt_cap = fetch_wikitext("Boi Caprichoso", "boi_caprichoso")

    sub_gar = parse_subtemas_table(wt_gar, "garantido")
    sub_cap = parse_subtemas_table(wt_cap, "caprichoso")
    print(f"  -> Subtemas: Garantido={len(sub_gar)} anos, Caprichoso={len(sub_cap)} anos")

    # Merge subtemas into edicoes
    for ed in edicoes:
        yr = ed["ano"]
        if yr in sub_gar:
            if not ed["tema_garantido"] and sub_gar[yr]["tema"]:
                ed["tema_garantido"] = sub_gar[yr]["tema"]
            ed["subtemas_garantido"] = sub_gar[yr]["subtemas"]
        else:
            ed["subtemas_garantido"] = []
        if yr in sub_cap:
            if not ed["tema_caprichoso"] and sub_cap[yr]["tema"]:
                ed["tema_caprichoso"] = sub_cap[yr]["tema"]
            ed["subtemas_caprichoso"] = sub_cap[yr]["subtemas"]
        else:
            ed["subtemas_caprichoso"] = []

    print("[3/3] Extraindo elencos históricos de itens individuais ...")
    elenco_gar = parse_elenco_sections(wt_gar, "garantido")
    elenco_cap = parse_elenco_sections(wt_cap, "caprichoso")
    elenco = elenco_gar + elenco_cap

    # Save raw wiki_edicoes
    ed_payload = {
        "generated_at": dt.datetime.now(dt.timezone.utc).isoformat(),
        "sources": [
            "https://pt.wikipedia.org/wiki/Festival_Folcl%C3%B3rico_de_Parintins",
            "https://pt.wikipedia.org/wiki/Boi_Garantido",
            "https://pt.wikipedia.org/wiki/Boi_Caprichoso",
        ],
        "edicoes": edicoes,
    }
    OUT_EDICOES.write_text(json.dumps(ed_payload, ensure_ascii=False, indent=2), encoding="utf-8")

    el_payload = {
        "generated_at": dt.datetime.now(dt.timezone.utc).isoformat(),
        "total_registros": len(elenco),
        "por_boi": {"garantido": len(elenco_gar), "caprichoso": len(elenco_cap)},
        "registros": elenco,
    }
    OUT_ELENCO.write_text(json.dumps(el_payload, ensure_ascii=False, indent=2), encoding="utf-8")

    # Quick summary
    from collections import Counter
    champ_c = Counter(e["campeao"] for e in edicoes)
    el_items = Counter((e["boi"], e["item"]) for e in elenco)
    with_both_themes = sum(1 for e in edicoes if e.get("tema_garantido") and e.get("tema_caprichoso"))
    print(f"\nCONCLUÍDO!")
    print(f"  Edições: {len(edicoes)} | Campeões: {dict(champ_c)}")
    print(f"  Anos com tema dos DOIS bois: {with_both_themes}")
    print(f"  Registros de elenco: {len(elenco)} (Gar={len(elenco_gar)}, Cap={len(elenco_cap)})")
    for (b, it), cnt in sorted(el_items.items()):
        print(f"    {b:10s} | {it:20s}: {cnt} registros")


if __name__ == "__main__":
    main()
