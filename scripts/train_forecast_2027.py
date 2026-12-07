#!/usr/bin/env python3
"""
Coletor oficial dos dados divulgados do Carnaval 2027 (Grupo Especial RJ) +
críticas pré-desfile históricas do Sambario (2013–2026), treinamento do
Modelo Preditivo V2 Por Quesito (Weighted Ridge + Nested Walk-Forward CV +
Ratings Bayesianos Causais) e Simulação de Monte Carlo Heterocedástica em
9 Quesitos Correlacionados (20.000 apurações para 2027).

Gera:
  - data/forecast_2027.json
  - data/forecast_2027.js (window.FORECAST_2027 = ...;)
"""

from __future__ import annotations

import concurrent.futures
import datetime as dt
import html
import json
import math
import re
import sys
import time
from collections import Counter, defaultdict
from pathlib import Path
from typing import Any

import numpy as np
import requests
from bs4 import BeautifulSoup

BASE_DIR = Path(__file__).resolve().parent.parent
sys.path.insert(0, str(BASE_DIR / "scripts"))
import enrich_carnival_stats as ecs
import scrape_sambas as ss

CACHE_2027 = BASE_DIR / "scraper_cache" / "sambario_2027"
CACHE_CRITICS = BASE_DIR / "scraper_cache" / "sambario_critics"
DATA_DIR = BASE_DIR / "data"
JSON_PATH = DATA_DIR / "sambas.json"
OUT_JSON = DATA_DIR / "forecast_2027.json"
OUT_JS = DATA_DIR / "forecast_2027.js"

HEADERS = {
    "User-Agent": (
        "Mozilla/5.0 (Windows NT 10.0; Win64; x64) "
        "AppleWebKit/537.36 (KHTML, like Gecko) Chrome/126.0.0.0 Safari/537.36"
    ),
    "Accept-Language": "pt-BR,pt;q=0.9,en;q=0.8",
}

QUESITOS = [
    "samba", "bateria", "enredo", "harmonia", "evolucao",
    "alegorias", "fantasias", "comissao", "mspb",
]
QUESITO_LABELS = {
    "samba": "Samba-Enredo",
    "bateria": "Bateria",
    "enredo": "Enredo",
    "harmonia": "Harmonia",
    "evolucao": "Evolução",
    "alegorias": "Alegorias",
    "fantasias": "Fantasias",
    "comissao": "Comissão de Frente",
    "mspb": "Mestre-Sala e PB",
}

LIESA_GE_COUNTS = {
    1990: 16, 1991: 16, 1992: 15, 1993: 14, 1994: 16, 1995: 18, 1996: 18, 1997: 16,
    1998: 14, 1999: 14, 2000: 14, 2001: 14, 2002: 15, 2003: 14, 2004: 14, 2005: 14,
    2006: 14, 2007: 13, 2008: 12, 2009: 12, 2010: 12, 2011: 12, 2012: 13, 2013: 12,
    2014: 12, 2015: 12, 2016: 12, 2017: 12, 2018: 13, 2019: 14, 2020: 13, 2022: 12,
    2023: 12, 2024: 12, 2025: 12, 2026: 12,
}

V1_BASELINE_METRICS = {
    "mae_pos_avg": 3.1,
    "spearman_avg": 0.58,
    "top6_hits_avg": 4.27,
    "champ_in_top3_pct": 54.5,
    "champ_in_top5_pct": 54.5,
    "calibrated_sigma": 26.61,
}

# ---------------------------------------------------------------------------
# MINIDESFILES DA CIDADE DO SAMBA (27–29/11/2026 · CARNAVAL 2027)
# Consenso calibrado com peso modesto (3+ fontes independentes por noite)
# ---------------------------------------------------------------------------
MINIDESFILE_WEIGHT_Z = 0.08  # ±1,44 pts/DP (~20% do peso da crítica Sambario)

MINIDESFILE_2027_NIGHTS = [
    {
        "noite": 1,
        "titulo": "Sexta-feira · Noite 1",
        "data": "27/11/2026",
        "contexto": "Abertura da temporada na Cidade do Samba com grande adesão do público e disputa vocal acirrada.",
        "fontes": [
            {"nome": "CARNAVALESCO", "url": "https://www.carnavalesco.com.br/"},
            {"nome": "O Dia na Folia", "url": "https://odia.ig.com.br/"},
            {"nome": "Revista Carnaval", "url": "https://revistacarnaval.com.br/"},
            {"nome": "Mundo do Carnaval", "url": "https://mundodocarnaval.com.br/"},
        ],
    },
    {
        "noite": 2,
        "titulo": "Sábado · Noite 2 (sob chuva forte)",
        "data": "28/11/2026",
        "contexto": "Chuva intensa testou a resistência das comunidades; Imperatriz e Salgueiro dividiram o protagonismo.",
        "fontes": [
            {"nome": "CARNAVALESCO", "url": "https://www.carnavalesco.com.br/"},
            {"nome": "O Dia na Folia", "url": "https://odia.ig.com.br/"},
            {"nome": "Veja Rio", "url": "https://vejario.abril.com.br/"},
            {"nome": "Revista Carnaval", "url": "https://revistacarnaval.com.br/"},
            {"nome": "Roteiros Cariocas", "url": "https://roteiroscariocas.com.br/"},
        ],
    },
    {
        "noite": 3,
        "titulo": "Domingo · Noite 3 (lotação recorde)",
        "data": "29/11/2026",
        "contexto": "Público recorde (~40 mil no fim de semana, portões fechados) e noite tecnicamente altíssima.",
        "fontes": [
            {"nome": "CARNAVALESCO", "url": "https://www.carnavalesco.com.br/"},
            {"nome": "SRzd", "url": "https://www.srzd.com/"},
            {"nome": "Veja Rio", "url": "https://vejario.abril.com.br/"},
            {"nome": "Revista Carnaval", "url": "https://revistacarnaval.com.br/"},
            {"nome": "Band Carnaval", "url": "https://www.band.com.br/"},
        ],
    },
]

MINIDESFILE_2027_SCORES = {
    "beija-flor-de-nilopolis": {
        "noite": 1,
        "data": "27/11/2026",
        "rank_noite": 1,
        "nota_consenso": 9.8,
        "tier": "Destaque da Noite",
        "resumo": "Grande destaque de canto da sexta-feira (CARNAVALESCO, O Dia): comunidade 'rolo compressor' cantou 'Zeneida' de cima a baixo em forte comunhão com o público; comissão e casal firmes.",
        "fontes_citadas": ["CARNAVALESCO", "O Dia na Folia", "Revista Carnaval"],
    },
    "paraiso-do-tuiuti": {
        "noite": 1,
        "data": "27/11/2026",
        "rank_noite": 2,
        "nota_consenso": 9.4,
        "tier": "Muito Forte",
        "resumo": "Grata surpresa da abertura (CARNAVALESCO, O Dia, Revista Carnaval): canto valente da comunidade, bateria potente e forte impacto visual das fantasias em 'Ciata'.",
        "fontes_citadas": ["CARNAVALESCO", "O Dia na Folia", "Revista Carnaval"],
    },
    "unidos-de-vila-isabel": {
        "noite": 1,
        "data": "27/11/2026",
        "rank_noite": 3,
        "nota_consenso": 9.0,
        "tier": "Consistente",
        "resumo": "Passagem organizada fechando a sexta com 'Torto Arado' (CARNAVALESCO, Revista Carnaval, Mundo do Carnaval): boa leitura estética e casal entrosado, sem o mesmo pico explosivo de canto.",
        "fontes_citadas": ["CARNAVALESCO", "Revista Carnaval", "Mundo do Carnaval"],
    },
    "uniao-de-marica": {
        "noite": 1,
        "data": "27/11/2026",
        "rank_noite": 4,
        "nota_consenso": 8.7,
        "tier": "Promissora com Oscilações",
        "resumo": "Estreia empolgante na elite com ótima plástica inicial e explosão nos refrões (O Dia, Revista Carnaval), mas analistas (CARNAVALESCO) notaram leve oscilação na constância do canto.",
        "fontes_citadas": ["CARNAVALESCO", "O Dia na Folia", "Revista Carnaval"],
    },
    "imperatriz-leopoldinense": {
        "noite": 2,
        "data": "28/11/2026",
        "rank_noite": 1,
        "nota_consenso": 9.7,
        "tier": "Destaque da Noite",
        "resumo": "Eleita destaque do sábado ao lado do Salgueiro (CARNAVALESCO, Veja Rio, O Dia): potência musical, precisão da Swing da Leopoldina e canto forte mesmo sob chuva forte.",
        "fontes_citadas": ["CARNAVALESCO", "Veja Rio", "O Dia na Folia"],
    },
    "academicos-do-salgueiro": {
        "noite": 2,
        "data": "28/11/2026",
        "rank_noite": 2,
        "nota_consenso": 9.6,
        "tier": "Destaque da Noite",
        "resumo": "Dividiu a preferência do público no sábado (CARNAVALESCO, O Dia, Veja Rio, Roteiros Cariocas): comunidade cantou 'Xica da Silva' do início ao fim com força coreográfica e evolução solta.",
        "fontes_citadas": ["CARNAVALESCO", "O Dia na Folia", "Veja Rio", "Roteiros Cariocas"],
    },
    "unidos-da-tijuca": {
        "noite": 2,
        "data": "28/11/2026",
        "rank_noite": 3,
        "nota_consenso": 9.1,
        "tier": "Consistente",
        "resumo": "Evolução leve e chão contagiante mesmo na pista molhada (CARNAVALESCO, O Dia, Revista Carnaval); boa condução da Pura Cadência e identidade sertaneja de 'A Cabeça do Santo'.",
        "fontes_citadas": ["CARNAVALESCO", "O Dia na Folia", "Revista Carnaval"],
    },
    "mocidade-independente-de-padre-miguel": {
        "noite": 2,
        "data": "28/11/2026",
        "rank_noite": 4,
        "nota_consenso": 8.9,
        "tier": "Guerreira sob Temporal",
        "resumo": "Abriu a noite sob o pior momento do temporal (Revista Carnaval, O Dia, Roteiros Cariocas): boa comissão de frente de Misailidis e estreia firme de Evandro Malandro (CARNAVALESCO), mas chuva limitou o teto.",
        "fontes_citadas": ["CARNAVALESCO", "Revista Carnaval", "O Dia na Folia"],
    },
    "estacao-primeira-de-mangueira": {
        "noite": 3,
        "data": "29/11/2026",
        "rank_noite": 1,
        "nota_consenso": 10.0,
        "tier": "Sensação Geral",
        "resumo": "Unanimidade de público e crítica (CARNAVALESCO, Veja Rio, Revista Carnaval, SRzd): fechou o evento em 'catarse coletiva' e 'arrastão' com 'Oyá Por Nós', samba mais cantado da pré-temporada.",
        "fontes_citadas": ["CARNAVALESCO", "Veja Rio", "Revista Carnaval", "SRzd"],
    },
    "unidos-do-viradouro": {
        "noite": 3,
        "data": "29/11/2026",
        "rank_noite": 2,
        "nota_consenso": 9.7,
        "tier": "Impecável",
        "resumo": "Atual campeã manteve padrão cirúrgico em todos os quesitos (CARNAVALESCO, Revista Carnaval): comissão de frente muito elogiada, acabamento impecável e bateria de Mestre Ciça firme.",
        "fontes_citadas": ["CARNAVALESCO", "Revista Carnaval", "SRzd"],
    },
    "academicos-do-grande-rio": {
        "noite": 3,
        "data": "29/11/2026",
        "rank_noite": 3,
        "nota_consenso": 9.5,
        "tier": "Muito Forte",
        "resumo": "Excelente reencontro com a pista (CARNAVALESCO, Band, O Dia, Veja Rio): samba 'Sankofa Tabon' rendeu muito bem no chão com forte adesão popular e estreia midiática de Anitta na Invocada.",
        "fontes_citadas": ["CARNAVALESCO", "Band Carnaval", "Veja Rio", "O Dia na Folia"],
    },
    "portela": {
        "noite": 3,
        "data": "29/11/2026",
        "rank_noite": 4,
        "nota_consenso": 9.2,
        "tier": "Emocionante e Crescente",
        "resumo": "Abriu a noite mais disputada com homenagem emocionante a Monarco (Revista Carnaval, CARNAVALESCO, SRzd): canto cresceu ao longo da pista e casais seguros, um degrau abaixo do trio seguinte.",
        "fontes_citadas": ["CARNAVALESCO", "Revista Carnaval", "SRzd"],
    },
}

SLUGS_2027_MAP = {
    "viradouro2027": ("unidos-do-viradouro", "Unidos do Viradouro"),
    "beija2027": ("beija-flor-de-nilopolis", "Beija-Flor de Nilópolis"),
    "vila2027": ("unidos-de-vila-isabel", "Unidos de Vila Isabel"),
    "salgueiro2027": ("academicos-do-salgueiro", "Acadêmicos do Salgueiro"),
    "imperatriz2027": ("imperatriz-leopoldinense", "Imperatriz Leopoldinense"),
    "mangueira2027": ("estacao-primeira-de-mangueira", "Estação Primeira de Mangueira"),
    "tijuca2027": ("unidos-da-tijuca", "Unidos da Tijuca"),
    "granderio2027": ("academicos-do-grande-rio", "Acadêmicos do Grande Rio"),
    "tuiuti2027": ("paraiso-do-tuiuti", "Paraíso do Tuiuti"),
    "portela2027": ("portela", "Portela"),
    "mocidade2027": ("mocidade-independente-de-padre-miguel", "Mocidade Independente de Padre Miguel"),
    "marica2027": ("uniao-de-marica", "União de Maricá"),
}

CRITIC_ORDER_2027 = [
    "unidos-do-viradouro",
    "beija-flor-de-nilopolis",
    "unidos-de-vila-isabel",
    "academicos-do-salgueiro",
    "imperatriz-leopoldinense",
    "estacao-primeira-de-mangueira",
    "unidos-da-tijuca",
    "academicos-do-grande-rio",
    "paraiso-do-tuiuti",
    "portela",
    "mocidade-independente-de-padre-miguel",
    "uniao-de-marica",
]

SCHOOL_CRITIC_ALIASES = {
    "unidos-do-viradouro": ["viradouro", "unidos do viradouro"],
    "beija-flor-de-nilopolis": ["beija-flor", "beija flor", "beija-flor de nilopolis"],
    "unidos-de-vila-isabel": ["vila isabel", "unidos de vila isabel", "vila"],
    "academicos-do-salgueiro": ["salgueiro", "academicos do salgueiro"],
    "imperatriz-leopoldinense": ["imperatriz", "imperatriz leopoldinense"],
    "estacao-primeira-de-mangueira": ["mangueira", "estacao primeira de mangueira"],
    "unidos-da-tijuca": ["unidos da tijuca", "tijuca"],
    "academicos-do-grande-rio": ["grande rio", "academicos do grande rio"],
    "paraiso-do-tuiuti": ["paraiso do tuiuti", "tuiuti"],
    "portela": ["portela"],
    "mocidade-independente-de-padre-miguel": ["mocidade", "mocidade independente", "mocidade independente de padre miguel"],
    "sao-clemente": ["sao clemente"],
    "uniao-da-ilha-do-governador": ["uniao da ilha", "uniao da ilha do governador", "ilha"],
    "imperio-serrano": ["imperio serrano"],
    "unidos-do-porto-da-pedra": ["porto da pedra", "unidos do porto da pedra"],
    "academicos-de-niteroi": ["academicos de niteroi", "niteroi"],
    "unidos-de-padre-miguel": ["unidos de padre miguel", "padre miguel", "upm"],
    "estacio-de-sa": ["estacio de sa", "estacio"],
    "imperio-da-tijuca": ["imperio da tijuca"],
    "inocentes-de-belford-roxo": ["inocentes de belford roxo", "inocentes"],
    "uniao-de-marica": ["uniao de marica", "marica"],
    "renascer-de-jacarepagua": ["renascer de jacarepagua", "renascer"],
}


def is_true_liesa_ge(s: dict[str, Any]) -> bool:
    """Filtra estritamente as escolas do Grupo Especial oficial da LIESA."""
    yr = s.get("year")
    if s.get("grupo") != "Grupo Especial" or s.get("rank_score") is None or yr not in LIESA_GE_COUNTS:
        return False
    if s.get("total_grupo") != LIESA_GE_COUNTS[yr]:
        return False
    dia = s.get("dia_desfile") or ""
    if yr == 2022:
        return dia in ("Sexta", "Sábado", "")
    if yr >= 2025:
        return dia in ("Domingo", "Segunda", "Terça", "")
    return dia in ("Domingo", "Segunda", "")


def clean_ge_positions(rows):
    warnings = []
    out = [dict(r) for r in rows]
    by_year = defaultdict(list)
    for r in out:
        by_year[r["year"]].append(r)
    for yr, xs in by_year.items():
        n = len(xs)
        if n < 2:
            continue
        pos_counts = Counter(r.get("posicao") for r in xs)
        dup_positions = [p for p, c in pos_counts.items() if c > 1]
        if not dup_positions:
            continue
        for pos in dup_positions:
            tied = [r for r in xs if r.get("posicao") == pos]
            pts = [r.get("pontos") for r in tied]
            if any(p is None for p in pts):
                warnings.append(f"{yr}: pos {pos} tie but missing pontos - left as-is")
                continue
            spread = max(pts) - min(pts)
            if spread > 1.0:
                warnings.append(
                    f"{yr}: pos {pos} tie with large pontos spread {spread:.2f} - left as-is (possible data error)"
                )
                continue
            tied_sorted = sorted(tied, key=lambda r: -float(r.get("pontos") or 0))
            for new_pos, r in enumerate(tied_sorted, start=pos):
                r["posicao"] = new_pos
                r["rank_score"] = round(100.0 * (n - new_pos) / max(1, n - 1), 2)
            all_sorted = sorted(xs, key=lambda r: (r["posicao"], -float(r.get("pontos") or 0)))
            for i, r in enumerate(all_sorted, start=1):
                if r["posicao"] != i:
                    r["posicao"] = i
                    r["rank_score"] = round(100.0 * (n - i) / max(1, n - 1), 2)
    return out, warnings


def apply_ge_data_fixes(all_sambas: list[dict[str, Any]]) -> tuple[list[dict[str, Any]], list[dict[str, Any]], list[str], list[str]]:
    """Aplica correções conhecidas de 2011 e desempate oficial em memória (sem alterar sambas.json)."""
    patched = [dict(s) for s in all_sambas]
    for s in patched:
        if s.get("year") == 2011:
            if s.get("school_slug") in ("academicos-do-grande-rio", "portela", "uniao-da-ilha-do-governador") and s.get("total_grupo") is None:
                s["total_grupo"] = 12
            if s.get("school_slug") == "paraiso-do-tuiuti" and s.get("posicao") == 1:
                s["posicao"] = 2
                s["rank_score"] = 90.91
                s["dia_desfile"] = "Domingo"
    ge_raw = [s for s in patched if is_true_liesa_ge(s) and 1990 <= s["year"] <= 2026]
    val_warns = validate_ge_data(ge_raw)
    ge_clean, clean_warns = clean_ge_positions(ge_raw)
    cleaned_index = {(r["school_slug"], r["year"]): r for r in ge_clean}
    for s in patched:
        cr = cleaned_index.get((s.get("school_slug"), s.get("year")))
        if cr is not None:
            s["posicao"] = cr["posicao"]
            s["rank_score"] = cr["rank_score"]
    return patched, ge_clean, val_warns, clean_warns


def validate_ge_data(rows):
    warnings = []
    by_year = defaultdict(list)
    for r in rows:
        by_year[r["year"]].append(r)
    for yr, xs in sorted(by_year.items()):
        if yr not in LIESA_GE_COUNTS:
            warnings.append(f"{yr}: not in LIESA_GE_COUNTS")
            continue
        if len(xs) != LIESA_GE_COUNTS[yr]:
            warnings.append(f"{yr}: {len(xs)} rows but expected {LIESA_GE_COUNTS[yr]}")
        pos = [r.get("posicao") for r in xs]
        if len(pos) != len(set(pos)):
            warnings.append(f"{yr}: duplicate positions {[p for p, c in Counter(pos).items() if c > 1]}")
        ordered = sorted(xs, key=lambda r: r.get("posicao") or 99)
        pts = [r.get("pontos") for r in ordered if r.get("pontos") is not None]
        if len(pts) >= 4:
            inversions = sum(1 for i in range(len(pts) - 1) if pts[i] < pts[i + 1] - 0.5)
            if inversions > 2:
                warnings.append(f"{yr}: {inversions} pos/pontos inversions (possible data error)")
    return warnings


def fetch_cached(url: str, cache_dir: Path, filename: str, default_encoding: str = "utf-8") -> str:
    p = cache_dir / filename
    # Revalidate cache older than 7 days (avoids stale order/notas pages)
    _ttl_seconds = 7 * 24 * 3600
    _stale = (not p.exists()) or p.stat().st_size <= 150 or (time.time() - p.stat().st_mtime) > _ttl_seconds
    if not _stale:
        return p.read_text(encoding="utf-8", errors="replace")
    p.parent.mkdir(parents=True, exist_ok=True)
    for attempt in range(4):
        try:
            r = requests.get(url, headers=HEADERS, timeout=20)
            r.raise_for_status()
            raw = r.content
            if default_encoding == "iso-8859-1":
                txt = raw.decode("iso-8859-1", errors="replace")
                if "charset=utf-8" in txt[:600].lower():
                    txt = raw.decode("utf-8", errors="replace")
            else:
                try:
                    txt = raw.decode("utf-8")
                except UnicodeDecodeError:
                    txt = raw.decode("iso-8859-1", errors="replace")
            p.write_text(txt, encoding="utf-8")
            return txt
        except Exception:
            time.sleep(0.8 * (2 ** attempt))
    return ""


def fetch_cached_2027(url: str, filename: str) -> str:
    return fetch_cached(url, CACHE_2027, filename, default_encoding="utf-8")


def norm_name_to_slug_2027(raw: str) -> str:
    nk = ecs.norm_key(raw)
    if nk in ecs.WIKI_SCHOOL_ALIASES:
        return ecs.WIKI_SCHOOL_ALIASES[nk]
    for _, (slug, name) in SLUGS_2027_MAP.items():
        canon_nk = ecs.norm_key(name)
        if nk == canon_nk or (len(nk) >= 4 and (nk in canon_nk or canon_nk in nk)):
            return slug
    return ""


# ---------------------------------------------------------------------------
# 1. SCRAPING DOS DADOS OFICIAIS DIVULGADOS DE 2027 + CRÍTICAS HISTÓRICAS
# ---------------------------------------------------------------------------

def scrape_2027_data() -> list[dict[str, Any]]:
    print("[1/5] Coletando dados oficiais divulgados do Carnaval 2027 (Grupo Especial)...")
    ord_html = fetch_cached_2027("https://www.sambariocarnaval.com/index.php?sambando=ordem", "ordem.html")
    bm = list(re.finditer(r"<body\b[^>]*>(.*?)</body>", ord_html, flags=re.S | re.I))
    soup = BeautifulSoup(bm[-1].group(1) if bm else ord_html, "html.parser")

    ordem_info: dict[str, dict[str, Any]] = {}
    for tbl in soup.find_all("table"):
        trs = tbl.find_all("tr", recursive=False) or tbl.find_all("tr")
        if 3 <= len(trs) <= 10 and "DOMINGO" in tbl.get_text(" ") and "Maric" in tbl.get_text(" "):
            days = ["Domingo", "Segunda", "Terça"]
            for r_i, tr in enumerate(trs[1:], start=1):
                tds = tr.find_all(["td", "th"], recursive=False)
                for col_i, td in enumerate(tds[:3]):
                    lines = [l for l in ss.html_fragment_to_lines(str(td)) if l]
                    if not lines:
                        continue
                    header_parts = []
                    enredo = ""
                    carnavalesco = ""
                    interprete = ""
                    for idx_l, l in enumerate(lines):
                        low = l.lower()
                        if low.startswith("enredo:"):
                            enr_p = [l.split(":", 1)[1].strip()]
                            j = idx_l + 1
                            while j < len(lines) and not re.match(r"^(?:carnavalesc|int[ée]rprete|leia a sinopse)", lines[j].lower()):
                                enr_p.append(lines[j])
                                j += 1
                            enredo = " ".join(x for x in enr_p if x).strip()
                        elif re.match(r"^carnavalesc[oa]s?\s*:", low):
                            car_p = [l.split(":", 1)[1].strip()]
                            j = idx_l + 1
                            while j < len(lines) and not re.match(r"^(?:int[ée]rprete|leia a sinopse)", lines[j].lower()):
                                car_p.append(lines[j])
                                j += 1
                            carnavalesco = " ".join(x for x in car_p if x).strip()
                        elif re.match(r"^int[ée]rpretes?\s*:", low):
                            int_p = [l.split(":", 1)[1].strip()]
                            j = idx_l + 1
                            while j < len(lines) and "sinopse" not in lines[j].lower():
                                int_p.append(lines[j])
                                j += 1
                            interprete = " ".join(x for x in int_p if x).strip()
                        elif not enredo and not carnavalesco:
                            header_parts.append(l)

                    hdr = " ".join(header_parts)
                    m_ord = re.match(r"^(\d{1,2})\s*[ªº°]?\s*(.+)$", hdr)
                    ordem_num = int(m_ord.group(1)) if m_ord else r_i
                    raw_school = m_ord.group(2).strip() if m_ord else hdr
                    slug = norm_name_to_slug_2027(raw_school)

                    sin_a = None
                    for cand_a in td.find_all("a", href=True):
                        if "sinopse" in cand_a.get_text(" ").lower():
                            sin_a = cand_a
                            break
                    if not sin_a:
                        for cand_a in td.find_all("a", href=True):
                            if "2027" in cand_a["href"]:
                                sin_a = cand_a
                                break
                    sin_url = ""
                    if sin_a and "sambando=" in sin_a["href"]:
                        sin_url = "https://www.sambariocarnaval.com/" + sin_a["href"].lstrip("/")

                    if slug:
                        ordem_info[slug] = {
                            "dia_desfile": days[col_i],
                            "ordem_desfile": ordem_num,
                            "enredo_ordem": enredo,
                            "carnavalesco": carnavalesco,
                            "interprete": interprete,
                            "sinopse_url": sin_url,
                        }
            break

    # Notas dos críticos do Sambario (2027claudio e 2027carlos)
    critic_scores: dict[str, list[float]] = defaultdict(list)
    critic_details: dict[str, dict[str, float]] = defaultdict(dict)

    cl_html = fetch_cached_2027("https://www.sambariocarnaval.com/index.php?sambando=2027claudio", "2027claudio.html")
    bm_cl = list(re.finditer(r"<body\b[^>]*>(.*?)</body>", cl_html, flags=re.S | re.I))
    cl_lines = [l for l in ss.html_fragment_to_lines(bm_cl[-1].group(1) if bm_cl else cl_html) if l]
    cur_slug = ""
    for l in cl_lines:
        m_sc = re.match(r"^([A-Za-zÀ-ÖØ-öø-ÿ\s\-]+?)\s*:\s+", l)
        if m_sc and len(m_sc.group(1)) <= 25:
            cand = norm_name_to_slug_2027(m_sc.group(1))
            if cand:
                cur_slug = cand
        m_n = re.search(r"Nota\s*[:\-]?\s*(\d{1,2}(?:[.,]\d)?)", l, re.I)
        if m_n and cur_slug:
            val = float(m_n.group(1).replace(",", "."))
            if 5.0 <= val <= 10.0 and "Cláudio Carvalho" not in critic_details[cur_slug]:
                critic_scores[cur_slug].append(val)
                critic_details[cur_slug]["Cláudio Carvalho"] = val

    ca_html = fetch_cached_2027("https://www.sambariocarnaval.com/index.php?sambando=2027carlos", "2027carlos.html")
    bm_ca = list(re.finditer(r"<body\b[^>]*>(.*?)</body>", ca_html, flags=re.S | re.I))
    ca_lines = [l for l in ss.html_fragment_to_lines(bm_ca[-1].group(1) if bm_ca else ca_html) if l]
    ca_notas = []
    for l in ca_lines:
        for m_n in re.finditer(r"Nota\s*[:\-]?\s*(\d{1,2}(?:[.,]\d)?)", l, re.I):
            val = float(m_n.group(1).replace(",", "."))
            if 5.0 <= val <= 10.0:
                ca_notas.append(val)
    if len(ca_notas) == 12:
        for slug, val in zip(CRITIC_ORDER_2027, ca_notas):
            critic_scores[slug].append(val)
            critic_details[slug]["Carlos Fonseca"] = val

    schools_2027: list[dict[str, Any]] = []
    for sr_slug, (canon_slug, canon_name) in SLUGS_2027_MAP.items():
        url = f"https://www.sambariocarnaval.com/index.php?sambando={sr_slug}"
        h_txt = fetch_cached_2027(url, f"{sr_slug}.html")
        bm_s = list(re.finditer(r"<body\b[^>]*>(.*?)</body>", h_txt, flags=re.S | re.I))
        lines = ss.html_fragment_to_lines(bm_s[-1].group(1) if bm_s else h_txt)

        non_empty = [(i, l) for i, l in enumerate(lines) if l]
        enredo = ""
        compositores = ""
        lyric_start = 0
        for pos, (orig_i, l) in enumerate(non_empty[:18]):
            low = l.lower()
            if low.startswith("enredo:"):
                enr_p = [l.split(":", 1)[1].strip()]
                k = pos + 1
                while k < len(non_empty) and not re.match(r"^(?:compositores?|autor|int[ée]rprete)", non_empty[k][1].lower()):
                    if non_empty[k][0] - orig_i > 5 and enr_p[-1]:
                        break
                    enr_p.append(non_empty[k][1].strip())
                    orig_i = non_empty[k][0]
                    k += 1
                enredo = " ".join(x for x in enr_p if x).strip()
                lyric_start = max(lyric_start, orig_i + 1)
            elif re.match(r"^(?:compositores?|autor(?:es|\(es\))?)\s*:", low):
                comp_p = [l.split(":", 1)[1].strip()]
                k = pos + 1
                while k < len(non_empty):
                    nxt_i, nxt_l = non_empty[k]
                    if re.match(r"^int[ée]rprete", nxt_l.lower()):
                        break
                    prev = comp_p[-1]
                    if (not prev or prev.rstrip().endswith((",", " e", "&", ":")) or ("," in nxt_l and len(nxt_l) < 110)) and (nxt_i - orig_i <= 5):
                        comp_p.append(nxt_l.strip())
                        orig_i = nxt_i
                        k += 1
                    else:
                        break
                compositores = " ".join(x for x in comp_p if x).strip()
                lyric_start = max(lyric_start, orig_i + 1)

        tail_lines, enredo, compositores, _ = ss.strip_leading_metadata_block(lines[lyric_start:], enredo, compositores, "")
        letra = ss.clean_lyric_lines(tail_lines)

        oi = ordem_info.get(canon_slug, {})
        enredo_final = enredo or oi.get("enredo_ordem", "")

        sinopse_overlap = None
        if oi.get("sinopse_url"):
            s_slug = re.search(r"sambando=([a-z0-9_-]+)", oi["sinopse_url"], re.I)
            if s_slug:
                sh = fetch_cached_2027(oi["sinopse_url"], f"sinopse_{s_slug.group(1)}.html")
                bm_sin = list(re.finditer(r"<body\b[^>]*>(.*?)</body>", sh, flags=re.S | re.I))
                sin_txt = html.unescape(re.sub(r"<[^>]+>", " ", bm_sin[-1].group(1) if bm_sin else sh))
                sin_toks = set(ecs.tokenize_noacc(sin_txt))
                lyr_toks = set(ecs.tokenize_noacc(letra))
                if len(sin_toks) >= 20 and lyr_toks:
                    sinopse_overlap = round((len(lyr_toks & sin_toks) / len(lyr_toks)) * 100.0, 1)

        toks_noacc = ecs.tokenize_noacc(letra)
        toks_raw = ecs.tokenize_raw(letra)
        uniq_raw = set(toks_raw)
        wc = len(toks_raw)
        rep = round(wc / len(uniq_raw), 2) if uniq_raw else 1.0

        sc_raw_toks = re.findall(r"[a-z]+", ecs.strip_accents(canon_name.lower()))
        sc_id_toks = [t for t in sc_raw_toks if len(t) >= 4 and t not in ecs.GENERIC_SCHOOL_WORDS] or [t for t in sc_raw_toks if len(t) >= 4]
        lyric_noacc_full = ecs.strip_accents(letra.lower())
        auto_cit = any(re.search(rf"\b{re.escape(t)}\b", lyric_noacc_full) for t in sc_id_toks)

        c_vals = critic_scores.get(canon_slug, [])
        nota_critica = round(sum(c_vals) / len(c_vals), 2) if c_vals else None

        schools_2027.append({
            "id": f"{canon_slug}-2027",
            "year": 2027,
            "decade": 2020,
            "school_slug": canon_slug,
            "school": canon_name,
            "grupo": "Grupo Especial",
            "enredo": enredo_final,
            "compositores": compositores,
            "num_compositores": ecs.count_composers(compositores),
            "carnavalesco": oi.get("carnavalesco", ""),
            "interprete": oi.get("interprete", ""),
            "dia_desfile": oi.get("dia_desfile", ""),
            "ordem_desfile": oi.get("ordem_desfile"),
            "sinopse_overlap": sinopse_overlap,
            "sinopse_url": oi.get("sinopse_url", ""),
            "source": "Sambario",
            "source_url": url,
            "letra": letra,
            "word_count": wc,
            "vocab_unico": len(uniq_raw),
            "indice_repeticao": rep,
            "auto_citacao": auto_cit,
            "tema_enredo": ecs.classify_tema(enredo_final, letra),
            "campos": ecs.compute_campos(toks_noacc),
            "is_reedicao": "reedi" in ecs.strip_accents(enredo_final).lower(),
            "nota_critica_2027": nota_critica,
            "notas_criticos": critic_details.get(canon_slug, {}),
        })

    print(f"  12 escolas de 2027 coletadas ({sum(1 for x in schools_2027 if x['nota_critica_2027'])} com notas pré-desfile da crítica).")
    return schools_2027


def _parse_single_critic_html(html_txt: str, yr_slugs: set[str]) -> dict[str, float]:
    bm = list(re.finditer(r"<body\b[^>]*>(.*?)</body>", html_txt, flags=re.S | re.I))
    body = bm[-1].group(1) if bm else html_txt
    soup = BeautifulSoup(body, "html.parser")
    for br in soup.find_all("br"):
        br.replace_with("\n")
    text = soup.get_text("\n")
    lines = [re.sub(r"\s+", " ", l).strip() for l in text.splitlines()]
    lines = [l for l in lines if l]

    alias_pairs = []
    for sl in yr_slugs:
        for al in SCHOOL_CRITIC_ALIASES.get(sl, [sl.replace("-", " ")]):
            alias_pairs.append((al, sl))
    alias_pairs.sort(key=lambda x: -len(x[0]))

    def match_header_school(line: str) -> str:
        nk = ecs.strip_accents(line).lower().strip()
        nk2 = re.sub(r"^\d{1,2}\s*[-–ªº.]*\s*", "", nk).strip()
        m_pre = re.match(r"^([a-z\s\-]{3,35}?)(?:\s*[:\-–]\s*|$)", nk2)
        cand = m_pre.group(1).strip() if m_pre else nk2
        if len(nk) <= 68:
            for al, sl in alias_pairs:
                if cand == al or nk2 == al or nk2.startswith(al + ":") or nk2.startswith(al + " -"):
                    return sl
        for al, sl in alias_pairs:
            if re.match(rf"^(?:\d{{1,2}}\s*[-–.]\s*)?{re.escape(al)}\b\s*(?:[:\-–\(]|$)", nk):
                return sl
        return ""

    # Join adjacent split "NOTA:" + "10" lines
    merged: list[str] = []
    i = 0
    while i < len(lines):
        cur = lines[i]
        if i + 1 < len(lines) and re.search(r"(?:nota(?:\s+do\s+samba|\s+da\s+grava[çc][ãa]o)?\s*[:\-]?|nota\s+da)$", cur, re.I):
            cur = cur + " " + lines[i + 1]
            i += 2
            if re.search(r"(?:grava[çc][ãa]o|samba)\s*[:\-]?$", cur, re.I) and i < len(lines):
                cur = cur + " " + lines[i]
                i += 1
            merged.append(cur)
        else:
            merged.append(cur)
            i += 1

    scores: dict[str, float] = {}
    cur_slug = ""
    for l in merged:
        sc = match_header_school(l)
        if sc:
            cur_slug = sc
        if cur_slug and cur_slug not in scores:
            m = re.search(r"(?:Nota(?:\s+do\s+samba|\s+da\s+grava[çc][ãa]o)?\s*[:\-]?)\s*(\d{1,2}(?:[.,]\d)?)", l, re.I)
            if not m and sc:
                m = re.search(r":\s*(\d{1,2}(?:[.,]\d)?)\b", l)
            if not m and len(l) > 25:
                # Fallback for 2014claudio style ending directly with " 9,6" or " 10"
                m = re.search(r"\.\s*(10(?:[.,]0)?|[789][.,]\d)\s*$", l)
            if m:
                val = float(m.group(1).replace(",", "."))
                if 4.0 <= val <= 10.0:
                    scores[cur_slug] = val
    return scores


def scrape_historical_critics(
    ge_sambas: list[dict[str, Any]],
    schools_2027: list[dict[str, Any]],
) -> tuple[dict[tuple[str, int], dict[str, Any]], dict[int, dict[str, Any]]]:
    print("[2/5] Coletando histórico de críticas pré-desfile do Sambario (2013–2026 + 2027)...")
    by_yr_slugs: dict[int, set[str]] = defaultdict(set)
    for s in ge_sambas:
        if 2013 <= s["year"] <= 2026:
            by_yr_slugs[s["year"]].add(s["school_slug"])

    critic_years = [y for y in range(2013, 2027) if y != 2021]

    def fetch_idx(yr: int) -> tuple[int, str]:
        return yr, fetch_cached(
            f"https://www.sambariocarnaval.com/index.php?sambando={yr}",
            CACHE_CRITICS,
            f"idx_{yr}.html",
            default_encoding="iso-8859-1",
        )

    with concurrent.futures.ThreadPoolExecutor(max_workers=6) as ex:
        idx_res = dict(ex.map(fetch_idx, critic_years))

    to_fetch: list[tuple[int, str]] = []
    for yr in critic_years:
        c_slugs = sorted(set(re.findall(
            rf"sambando=({yr}(?:claudio|carlos|maciel|joao|bruno|luiz|victor))\b",
            idx_res.get(yr, ""),
            re.I,
        )))
        for cs in c_slugs:
            to_fetch.append((yr, cs.lower()))

    def fetch_page(pair: tuple[int, str]) -> tuple[int, str, str]:
        yr, cs = pair
        html_txt = fetch_cached(
            f"https://www.sambariocarnaval.com/index.php?sambando={cs}",
            CACHE_CRITICS,
            f"{cs}.html",
            default_encoding="iso-8859-1",
        )
        return yr, cs, html_txt

    with concurrent.futures.ThreadPoolExecutor(max_workers=8) as ex:
        pages = list(ex.map(fetch_page, to_fetch))

    critic_map: dict[tuple[str, int], dict[str, Any]] = {}
    coverage_report: dict[int, dict[str, Any]] = {}

    pages_by_yr: dict[int, list[tuple[str, str]]] = defaultdict(list)
    for yr, cs, txt in pages:
        pages_by_yr[yr].append((cs, txt))

    for yr in critic_years:
        yr_slugs = by_yr_slugs[yr]
        # Store per-critic z-scores so critics on 4–10 scale (Joao) and 9.5–10 scale (Claudio/Carlos) combine cleanly
        z_lists: dict[str, list[float]] = defaultdict(list)
        raw_lists: dict[str, list[float]] = defaultdict(list)
        critics_used = 0
        for cs, txt in pages_by_yr[yr]:
            parsed = _parse_single_critic_html(txt, yr_slugs)
            if len(parsed) < 6:
                continue
            critics_used += 1
            vals = np.array(list(parsed.values()), dtype=float)
            mu = float(vals.mean())
            sd = max(0.05, float(vals.std()))
            for slug, val in parsed.items():
                z_val = float(np.clip((val - mu) / sd, -2.5, 2.5))
                z_lists[slug].append(z_val)
                raw_lists[slug].append(val)

        if len(z_lists) >= 6:
            # Re-standardize the averaged critic z-score within the year
            avg_z_raw = {slug: float(np.mean(zs)) for slug, zs in z_lists.items()}
            arr_z = np.array(list(avg_z_raw.values()), dtype=float)
            mu_a = float(arr_z.mean())
            sd_a = max(0.10, float(arr_z.std()))
            _shrink_hist = min(1.0, critics_used / 3.0)
            for slug, zv in avg_z_raw.items():
                critic_map[(slug, yr)] = {
                    "critic_z": float(np.clip((zv - mu_a) / sd_a, -2.5, 2.5) * _shrink_hist),
                    "critic_mean": round(float(np.mean(raw_lists[slug])), 2),
                    "critic_n": len(raw_lists[slug]),
                }
        coverage_report[yr] = {
            "schools_rated": len(z_lists),
            "schools_total": len(yr_slugs),
            "critics_used": critics_used,
        }

    # Add 2027 critic scores standardized per critic
    crit_2027_names = sorted({k for sc in schools_2027 for k in (sc.get("notas_criticos") or {}).keys()})
    z27_lists: dict[str, list[float]] = defaultdict(list)
    raw27_lists: dict[str, list[float]] = defaultdict(list)
    for cname in crit_2027_names:
        c_pairs = [(sc["school_slug"], sc["notas_criticos"][cname]) for sc in schools_2027 if cname in (sc.get("notas_criticos") or {})]
        if len(c_pairs) >= 6:
            arr = np.array([v for _, v in c_pairs], dtype=float)
            mu, sd = float(arr.mean()), max(0.05, float(arr.std()))
            for sl, val in c_pairs:
                z27_lists[sl].append(float(np.clip((val - mu) / sd, -2.5, 2.5)))
                raw27_lists[sl].append(val)
    if len(z27_lists) >= 6:
        avg27 = {sl: float(np.mean(zs)) for sl, zs in z27_lists.items()}
        arr27 = np.array(list(avg27.values()), dtype=float)
        mu27, sd27 = float(arr27.mean()), max(0.10, float(arr27.std()))
        _shrink_27 = min(1.0, len(crit_2027_names) / 3.0) * min(1.0, sd27 / 0.5)
        for sl, zv in avg27.items():
            critic_map[(sl, 2027)] = {
                "critic_z": float(np.clip((zv - mu27) / sd27, -2.5, 2.5) * _shrink_27),
                "critic_mean": round(float(np.mean(raw27_lists[sl])), 2),
                "critic_n": len(raw27_lists[sl]),
            }
    coverage_report[2027] = {
        "schools_rated": len(z27_lists),
        "schools_total": len(schools_2027),
        "critics_used": len(crit_2027_names),
    }

    cov_str = ", ".join(
        f"{y}:{coverage_report[y]['schools_rated']}/{coverage_report[y]['schools_total']}({coverage_report[y]['critics_used']}c)"
        for y in sorted(coverage_report)
    )
    print(f"  Cobertura crítica histórica: {cov_str}")
    return critic_map, coverage_report


# ---------------------------------------------------------------------------
# 2. FEATURE ENGINEERING CAUSAL V2 (ORTONORMAL, SEM VAZAMENTO, COM VOLATILIDADE)
# ---------------------------------------------------------------------------

def split_names_norm(raw: str | None) -> list[str]:
    if not raw:
        return []
    low = ecs.strip_accents(raw).lower()
    if any(x in low for x in ("???", "nao informado", "comissao")):
        return []
    clean = re.sub(r"\([^)]*\)", "", raw)
    parts = re.split(r"\s*,\s*|\s+e\s+|\s*&\s*|\s*/\s*", clean)
    out = []
    for p in parts:
        nk = ecs.norm_key(p)
        if len(nk) >= 4:
            out.append(nk)
    return out


def compute_year_quesito_z(ge_sambas: list[dict[str, Any]]) -> tuple[dict[tuple[str, int], dict[str, float]], dict[str, float]]:
    by_year: dict[int, list[dict[str, Any]]] = defaultdict(list)
    for s in ge_sambas:
        if s.get("notas_quesitos"):
            by_year[s["year"]].append(s)

    z_map: dict[tuple[str, int], dict[str, float]] = {}
    recent_sds: dict[str, list[float]] = defaultdict(list)
    for yr, items in by_year.items():
        for q in QUESITOS:
            vals = [(it["school_slug"], it["notas_quesitos"][q]) for it in items if q in it["notas_quesitos"]]
            if len(vals) < 6:
                continue
            arr = np.array([v for _, v in vals], dtype=float)
            mu = float(arr.mean())
            sd = max(1e-4, float(arr.std()))
            if yr >= 2015:
                recent_sds[q].append(float(arr.std()))
            for slug, v in vals:
                z_map.setdefault((slug, yr), {})[q] = float(np.clip((v - mu) / sd, -3.0, 2.2))

    # Empirical LIESA dispersion weights across 2015–2026 normalized to mean 1.0
    raw_q_sd = {q: (float(np.mean(recent_sds[q])) if recent_sds[q] else 0.10) for q in QUESITOS}
    mean_sd = float(np.mean(list(raw_q_sd.values()))) or 0.10
    q_weights = {q: raw_q_sd[q] / mean_sd for q in QUESITOS}
    return z_map, q_weights


def compute_targets_and_sinopse_z(
    ge_sambas: list[dict[str, Any]],
    schools_2027: list[dict[str, Any]],
    q_z_map: dict[tuple[str, int], dict[str, float]] | None = None,
) -> tuple[dict[tuple[str, int], float], dict[tuple[str, int], float]]:
    by_year: dict[int, list[dict[str, Any]]] = defaultdict(list)
    for s in ge_sambas:
        by_year[s["year"]].append(s)

    target_map: dict[tuple[str, int], float] = {}
    sin_z_map: dict[tuple[str, int], float] = {}

    for yr, items in by_year.items():
        # Rank z-score baseline
        r_arr = np.array([float(it["rank_score"]) for it in items], dtype=float)
        r_mu, r_sd = float(r_arr.mean()), max(1e-4, float(r_arr.std()))
        r_z = {it["school_slug"]: float(np.clip((float(it["rank_score"]) - r_mu) / r_sd, -2.5, 2.2)) for it in items}

        # Check consistent pontos scale in year (all schools within 35 pts, >= 85% coverage)
        pts_items = [(it["school_slug"], float(it["pontos"])) for it in items if it.get("pontos") is not None]
        use_pts = False
        if len(pts_items) >= max(8, int(0.85 * len(items))):
            p_arr = np.array([p for _, p in pts_items], dtype=float)
            if float(p_arr.max() - p_arr.min()) <= 35.0 and float(p_arr.std()) > 0.05:
                use_pts = True
                p_mu, p_sd = float(p_arr.mean()), max(1e-4, float(p_arr.std()))
                p_z = {sl: float(np.clip((pv - p_mu) / p_sd, -2.8, 2.0)) for sl, pv in pts_items}

        # Target: pontos (raw, when reliable) blended with rank; quesitos stay as a
        # separate signal used in the Monte Carlo and in per-quesito features.
        # (Quesito mean z correlates 0.90 with final rank vs 0.93 for pontos, so
        #  blending it into the target only dilutes the cleaner pontos signal.)
        for it in items:
            sl = it["school_slug"]
            if use_pts and sl in p_z:
                target_map[(sl, yr)] = 0.65 * p_z[sl] + 0.35 * r_z[sl]
            else:
                target_map[(sl, yr)] = r_z[sl]

        sin_items = [(it["school_slug"], float(it["sinopse_overlap"])) for it in items if it.get("sinopse_overlap") is not None]
        if len(sin_items) >= 6:
            s_arr = np.array([v for _, v in sin_items], dtype=float)
            s_mu, s_sd = float(s_arr.mean()), max(2.0, float(s_arr.std()))
            for sl, sv in sin_items:
                sin_z_map[(sl, yr)] = float(np.clip((sv - s_mu) / s_sd, -2.5, 2.5))

    sin27 = [(sc["school_slug"], float(sc["sinopse_overlap"])) for sc in schools_2027 if sc.get("sinopse_overlap") is not None]
    if len(sin27) >= 6:
        s_arr = np.array([v for _, v in sin27], dtype=float)
        s_mu, s_sd = float(s_arr.mean()), max(2.0, float(s_arr.std()))
        for sl, sv in sin27:
            sin_z_map[(sl, 2027)] = float(np.clip((sv - s_mu) / s_sd, -2.5, 2.5))

    return target_map, sin_z_map


FEATURE_NAMES_BASE = [
    "Intercepto",
    "Força recente da escola (3 anos)",
    "Tradição da escola (10 anos)",
    "Histórico do Carnavalesco",
    "Histórico do Intérprete (Samba)",
    "Histórico dos Compositores (Samba)",
    "Abrir a noite (1ª escola)",
    "Posição na ordem da noite",
    "Noite de Domingo",
    "Noite de Terça (3ª noite)",
    "Noite de Sábado",
    "Era 3 noites (2025+)",
    "Domingo × 3 noites",
    "Recém-promovida do Acesso",
    "Densidade lexical Afro",
    "Auto-citação da escola",
    "Aderência à Sinopse oficial",
]
FEATURE_NAMES_CRITIC = FEATURE_NAMES_BASE + ["Crítica pré-desfile (Sambario)"]


class CausalFeatureBuilderV2:
    def __init__(
        self,
        all_sambas: list[dict[str, Any]],
        schools_2027: list[dict[str, Any]],
        critic_map: dict[tuple[str, int], dict[str, Any]],
    ):
        self.all_sambas = [s for s in all_sambas if s.get("rank_score") is not None]
        self.ge_sambas = sorted(
            [s for s in self.all_sambas if is_true_liesa_ge(s)],
            key=lambda x: (x["year"], x["school"]),
        )
        self.critic_map = critic_map
        self.q_z_map, self.q_weights = compute_year_quesito_z(self.ge_sambas)
        self.target_map, self.sin_z_map = compute_targets_and_sinopse_z(self.ge_sambas, schools_2027, self.q_z_map)
        self._feat_cache: dict[tuple[str, bool], tuple[np.ndarray, dict[str, float]]] = {}

        self.by_school_all: dict[str, list[dict[str, Any]]] = defaultdict(list)
        self.by_school_ge: dict[str, list[dict[str, Any]]] = defaultdict(list)
        self.by_carn: dict[str, list[dict[str, Any]]] = defaultdict(list)
        self.by_int: dict[str, list[dict[str, Any]]] = defaultdict(list)
        self.by_comp: dict[str, list[dict[str, Any]]] = defaultdict(list)

        for s in sorted(self.all_sambas, key=lambda x: x["year"]):
            self.by_school_all[s["school_slug"]].append(s)
        for s in self.ge_sambas:
            self.by_school_ge[s["school_slug"]].append(s)
            for nm in split_names_norm(s.get("carnavalesco")):
                self.by_carn[nm].append(s)
            for nm in split_names_norm(s.get("interprete")):
                self.by_int[nm].append(s)
            for nm in split_names_norm(s.get("compositores")):
                self.by_comp[nm].append(s)

    def _ewma_rating(
        self,
        items: list[dict[str, Any]],
        target_year: int,
        half_life: float,
        prior_mean: float,
        prior_weight: float,
        value_fn=None,
    ) -> float:
        num = prior_weight * prior_mean
        den = prior_weight
        for it in items:
            if it["year"] >= target_year:
                continue
            val = value_fn(it) if value_fn else it["rank_score"]
            if val is None:
                continue
            age = target_year - it["year"]
            w = math.exp(-math.log(2) * age / half_life)
            num += w * val
            den += w
        return num / den

    def _school_last_item(self, slug: str, target_year: int) -> dict[str, Any] | None:
        hist = [x for x in self.by_school_all[slug] if x["year"] < target_year]
        return hist[-1] if hist else None

    def _school_vol_multiplier(self, slug: str, target_year: int, subiu: float) -> float:
        recent = [
            x for x in self.by_school_ge[slug]
            if (target_year - 9) <= x["year"] < target_year
        ]
        # Baseline LIESA within-school swing std ≈ 18.0 rank_score points
        if len(recent) >= 3:
            diffs = [abs(recent[i]["rank_score"] - recent[i - 1]["rank_score"]) for i in range(1, len(recent))]
            # Typical diff = sqrt(2)*sigma -> normalize around ~20
            emp_ratio = float(np.mean(diffs)) / 20.0
            # Bayesian shrinkage toward 1.0
            w_prior = 3.0
            vol_mult = (w_prior * 1.0 + len(diffs) * emp_ratio) / (w_prior + len(diffs))
        else:
            vol_mult = 1.15
        if subiu > 0.5 or len([x for x in recent if x["year"] >= target_year - 6]) < 2:
            vol_mult *= 1.16
        return float(np.clip(vol_mult, 0.80, 1.30))

    def build_features(self, item: dict[str, Any], include_critic: bool = True) -> tuple[np.ndarray, dict[str, float]]:
        cache_key = (item.get("id", f"{item['school_slug']}-{item['year']}"), include_critic)
        if cache_key in self._feat_cache:
            return self._feat_cache[cache_key]
        yr = item["year"]
        slug = item["school_slug"]
        last = self._school_last_item(slug, yr)

        if last is not None and (yr - last["year"]) <= 2:
            subiu = 1.0 if not is_true_liesa_ge(last) else 0.0
            defendendo = 1.0 if (is_true_liesa_ge(last) and last.get("is_campea")) else 0.0
            mant_carn = 1.0 if ecs.same_team(last.get("carnavalesco"), item.get("carnavalesco")) is True else 0.0
            mant_int = 1.0 if ecs.same_team(last.get("interprete"), item.get("interprete")) is True else 0.0
            # Bateria e Casal: quando o item nao traz o dado (ex.: 2027 nao scrapeia),
            # imputa a taxa historica de continuidade em vez de 0.0 (evita shift de distribuicao).
            if item.get("bateria") is None:
                mant_bat = 0.77
            else:
                mant_bat = 1.0 if (ecs.same_team(last.get("bateria"), item.get("bateria")) is True) else 0.0
            if item.get("casal") is None:
                mant_casal = 0.74
            else:
                mant_casal = 1.0 if (ecs.same_team(last.get("casal"), item.get("casal")) is True) else 0.0
        else:
            subiu = 1.0 if not any(x["year"] >= yr - 5 and x["year"] < yr for x in self.by_school_ge[slug]) else 0.0
            defendendo = 0.0
            mant_carn = 0.0
            mant_int = 0.0
            mant_bat = 0.0
            mant_casal = 0.0

        prior_sc = 22.0 if subiu > 0.5 else 48.0
        school_ewma_3 = self._ewma_rating(self.by_school_ge[slug], yr, half_life=2.5, prior_mean=prior_sc, prior_weight=1.3)
        school_ewma_10 = self._ewma_rating(self.by_school_ge[slug], yr, half_life=10.0, prior_mean=prior_sc, prior_weight=2.0)
        school_momentum = school_ewma_3 - school_ewma_10

        carn_names = split_names_norm(item.get("carnavalesco"))
        if carn_names:
            carn_rating = float(np.mean([
                self._ewma_rating(self.by_carn[nm], yr, half_life=7.5, prior_mean=50.0, prior_weight=2.5)
                for nm in carn_names
            ]))
        else:
            carn_rating = 50.0

        int_names = split_names_norm(item.get("interprete"))
        if int_names:
            int_samba_z = float(np.mean([
                self._ewma_rating(
                    self.by_int[nm], yr, half_life=8.0, prior_mean=0.0, prior_weight=3.0,
                    value_fn=lambda x: self.q_z_map.get((x["school_slug"], x["year"]), {}).get("samba"),
                )
                for nm in int_names
            ]))
        else:
            int_samba_z = 0.0

        comp_names = split_names_norm(item.get("compositores"))
        if comp_names:
            comp_samba_z = float(np.mean([
                self._ewma_rating(
                    self.by_comp[nm], yr, half_life=8.0, prior_mean=0.0, prior_weight=4.5,
                    value_fn=lambda x: self.q_z_map.get((x["school_slug"], x["year"]), {}).get("samba"),
                )
                for nm in comp_names
            ]))
        else:
            comp_samba_z = 0.0

        ordem = item.get("ordem_desfile")
        is_first = 1.0 if ordem == 1 else 0.0
        ordem_norm = ((ordem - 1) / 3.0) if (yr >= 2025 and ordem) else (((min(ordem, 6) - 1) / 5.0) if ordem else 0.5)
        dia = item.get("dia_desfile", "")
        is_domingo = 1.0 if dia == "Domingo" else 0.0
        is_terca = 1.0 if dia == "Terca" or dia == "Terça" else 0.0
        is_sabado = 1.0 if dia == "Sabado" or dia == "Sábado" else 0.0
        era_3noites = 1.0 if yr >= 2025 else 0.0
        domingo_x_3noites = is_domingo * era_3noites

        campos = item.get("campos") or {}
        afro_pct = float(campos.get("afro", 0.0)) / 10.0
        auto_cit = 1.0 if item.get("auto_citacao") else 0.0
        sin_z = self.sin_z_map.get((slug, yr), 0.0)
        crit_info = self.critic_map.get((slug, yr), {})
        critic_z = float(crit_info.get("critic_z", 0.0)) if include_critic else 0.0
        vol_mult = self._school_vol_multiplier(slug, yr, subiu)

        q_hist_z = {}
        q_prior = -0.65 if subiu > 0.5 else 0.0
        for q in QUESITOS:
            q_hist_z[q] = self._ewma_rating(
                self.by_school_ge[slug], yr, half_life=4.0, prior_mean=q_prior, prior_weight=2.0,
                value_fn=lambda x, qq=q: self.q_z_map.get((x["school_slug"], x["year"]), {}).get(qq),
            )

        fd = {
            "school_ewma_3": (school_ewma_3 - 50.0) / 25.0,
            "school_ewma_10": (school_ewma_10 - 50.0) / 25.0,
            "school_momentum": school_momentum / 20.0,
            "carn_rating": (carn_rating - 50.0) / 25.0,
            "int_samba_z": int_samba_z,
            "comp_samba_z": comp_samba_z,
            "is_first": is_first,
            "ordem_norm": ordem_norm - 0.5,
            "is_domingo": is_domingo,
            "is_terca": is_terca,
            "is_sabado": is_sabado,
            "era_3noites": era_3noites,
            "domingo_x_3noites": domingo_x_3noites,
            "subiu": subiu,
            "afro_pct": afro_pct,
            "auto_cit": auto_cit,
            "sinopse_overlap_z": sin_z,
            "critic_z": critic_z,
            "mant_carn": mant_carn,
            "mant_int": mant_int,
            "mant_bat": mant_bat,
            "mant_casal": mant_casal,
            "defendendo": defendendo,
            "raw_school_ewma_3": school_ewma_3,
            "raw_carn_rating": carn_rating,
            "vol_mult": vol_mult,
        }
        for q in QUESITOS:
            fd[f"q_hist_{q}"] = q_hist_z[q]

        base_cols = [
            1.0,
            fd["school_ewma_3"],
            fd["school_ewma_10"],
            fd["carn_rating"],
            fd["int_samba_z"],
            fd["comp_samba_z"],
            fd["is_first"],
            fd["ordem_norm"],
            fd["is_domingo"],
            fd["is_terca"],
            fd["is_sabado"],
            fd["era_3noites"],
            fd["domingo_x_3noites"],
            fd["subiu"],
            fd["afro_pct"],
            fd["auto_cit"],
            fd["sinopse_overlap_z"],
        ]
        if include_critic:
            base_cols.append(fd["critic_z"])
        res = (np.array(base_cols, dtype=float), fd)
        self._feat_cache[cache_key] = res
        return res


def fit_weighted_ridge(X: np.ndarray, y: np.ndarray, weights: np.ndarray, alpha: float) -> np.ndarray:
    W = weights[:, None]
    XtW = (X * W).T
    A = XtW @ X
    reg = np.eye(X.shape[1]) * alpha
    reg[0, 0] = 0.0
    b = XtW @ y
    return np.linalg.solve(A + reg, b)


def spearman_corr(a: list[float], b: list[float]) -> float:
    n = len(a)
    if n < 3:
        return 0.0
    ra = np.argsort(np.argsort(a)).astype(float)
    rb = np.argsort(np.argsort(b)).astype(float)
    ra -= ra.mean()
    rb -= rb.mean()
    den = float(np.sqrt((ra ** 2).sum() * (rb ** 2).sum()))
    return float((ra * rb).sum() / den) if den > 0 else 0.0


# ---------------------------------------------------------------------------
# 3. TREINO V2 POR QUESITO + NESTED WALK-FORWARD TUNING
# ---------------------------------------------------------------------------

def train_and_predict_year_v2(
    fb: CausalFeatureBuilderV2,
    target_year: int,
    target_items: list[dict[str, Any]],
    include_critic: bool = True,
    alpha_main: float = 45.0,
    half_life: float = 9.0,
    blend_q: float = 0.50,
) -> tuple[np.ndarray, np.ndarray, dict[str, np.ndarray], list[dict[str, float]], np.ndarray]:
    train_items = [s for s in fb.ge_sambas if 1990 <= s["year"] < target_year]
    X_list, y_list, w_list, fdicts_train = [], [], [], []
    for s in train_items:
        vec, fd = fb.build_features(s, include_critic=include_critic)
        y_val = fb.target_map.get((s["school_slug"], s["year"]), 0.0)
        X_list.append(vec)
        y_list.append(y_val)
        w_list.append(math.exp(-math.log(2) * (target_year - s["year"]) / half_life))
        fdicts_train.append(fd)

    X_tr = np.vstack(X_list)
    y_tr = np.array(y_list, dtype=float)
    w_tr = np.array(w_list, dtype=float)
    coef_main = fit_weighted_ridge(X_tr, y_tr, w_tr, alpha=alpha_main)

    # Quesito-specific Weighted Ridge
    q_coefs: dict[str, np.ndarray] = {}
    for q in QUESITOS:
        Xq, yq, wq = [], [], []
        for s, fd in zip(train_items, fdicts_train):
            qz = fb.q_z_map.get((s["school_slug"], s["year"]), {}).get(q)
            if qz is None:
                continue
            mant_spec = (
                fd["mant_carn"] if q in ("alegorias", "fantasias", "enredo")
                else fd["mant_bat"] if q == "bateria"
                else fd["mant_casal"] if q == "mspb"
                else fd["mant_int"]
            )
            Xq.append([
                1.0,
                fd[f"q_hist_{q}"],
                fd["school_ewma_3"],
                fd["carn_rating"],
                fd["int_samba_z"] if q in ("samba", "harmonia") else 0.0,
                fd["comp_samba_z"] if q == "samba" else 0.0,
                fd["critic_z"] if (include_critic and q in ("samba", "enredo", "harmonia")) else 0.0,
                fd["is_first"],
                fd["ordem_norm"],
                fd["subiu"],
                mant_spec,
            ])
            yq.append(qz)
            wq.append(math.exp(-math.log(2) * (target_year - s["year"]) / half_life))
        if len(Xq) >= 30:
            q_coefs[q] = fit_weighted_ridge(np.array(Xq), np.array(yq), np.array(wq), alpha=22.0)

    X_te_list, fd_te_list = [], []
    for it in target_items:
        vec, fd = fb.build_features(it, include_critic=include_critic)
        X_te_list.append(vec)
        fd_te_list.append(fd)
    X_te = np.vstack(X_te_list)
    pred_main_z = X_te @ coef_main

    q_preds: dict[str, np.ndarray] = {}
    q_weighted_sum = np.zeros(len(target_items), dtype=float)
    w_sum = sum(fb.q_weights[q] for q in QUESITOS)
    for q in QUESITOS:
        if q not in q_coefs:
            q_preds[q] = np.zeros(len(target_items))
            continue
        Xq_te = np.array([
            [
                1.0,
                fd[f"q_hist_{q}"],
                fd["school_ewma_3"],
                fd["carn_rating"],
                fd["int_samba_z"] if q in ("samba", "harmonia") else 0.0,
                fd["comp_samba_z"] if q == "samba" else 0.0,
                fd["critic_z"] if (include_critic and q in ("samba", "enredo", "harmonia")) else 0.0,
                fd["is_first"],
                fd["ordem_norm"],
                fd["subiu"],
                (
                    fd["mant_carn"] if q in ("alegorias", "fantasias", "enredo")
                    else fd["mant_bat"] if q == "bateria"
                    else fd["mant_casal"] if q == "mspb"
                    else fd["mant_int"]
                ),
            ]
            for fd in fd_te_list
        ])
        qp = Xq_te @ q_coefs[q]
        q_preds[q] = qp
        q_weighted_sum += fb.q_weights[q] * qp

    # Center within-year for relative quesito balance without shifting overall mean
    q_comp_z = (q_weighted_sum / max(1e-4, w_sum)) * 2.1
    blended_z = (1.0 - blend_q) * pred_main_z + blend_q * q_comp_z
    return blended_z, pred_main_z, q_preds, fd_te_list, coef_main


def select_causal_hyperparams(
    fb: CausalFeatureBuilderV2,
    target_year: int,
    include_critic: bool,
) -> tuple[float, float, float]:
    val_years = [y for y in range(max(2010, target_year - 5), target_year) if y != 2021]
    val_years = [y for y in val_years if len([s for s in fb.ge_sambas if s["year"] == y]) >= 10]
    if len(val_years) < 2:
        return (45.0, 9.0, 0.50)

    grid = [
        (alpha, hl, bq)
        for alpha in (20.0, 45.0, 90.0)
        for hl in (6.0, 9.0, 13.0)
        for bq in (0.0, 0.15, 0.25, 0.35, 0.50)
    ]
    best_cfg = (45.0, 9.0, 0.50)
    best_key = (999.0, 999.0)

    for alpha, hl, bq in grid:
        maes, rmses = [], []
        for yv in val_years:
            items = sorted([s for s in fb.ge_sambas if s["year"] == yv], key=lambda x: x["school"])
            preds_z, _, _, _, _ = train_and_predict_year_v2(
                fb, yv, items, include_critic=include_critic, alpha_main=alpha, half_life=hl, blend_q=bq
            )
            pred_order = np.argsort(-preds_z)
            pred_rank = {items[idx]["school_slug"]: rk for rk, idx in enumerate(pred_order, start=1)}
            real_pos = np.array([s["posicao"] for s in items], dtype=float)
            est_pos = np.array([pred_rank[s["school_slug"]] for s in items], dtype=float)
            maes.append(float(np.mean(np.abs(real_pos - est_pos))))
            act_z = np.array([fb.target_map[(s["school_slug"], yv)] for s in items], dtype=float)
            rmses.append(float(np.sqrt(np.mean((act_z - preds_z) ** 2))))
        key = (round(float(np.mean(maes)), 4), round(float(np.mean(rmses)), 4))
        if key < best_key:
            best_key = key
            best_cfg = (alpha, hl, bq)
    return best_cfg


# ---------------------------------------------------------------------------
# 3B. MOTOR PLACKETT-LUCE (VEROSSIMILHANÇA LISTWISE O(N) VETORIZADA)
# ---------------------------------------------------------------------------

def zscore_arr(v: np.ndarray) -> np.ndarray:
    mu = float(v.mean())
    sd = float(v.std())
    return (v - mu) / max(1e-6, sd)


def fit_plackett_luce(
    X_tr: np.ndarray,
    train_items: list[dict[str, Any]],
    target_year: int,
    half_life: float,
    alpha: float,
) -> np.ndarray:
    """Listwise Plackett-Luce maximum likelihood via O(N) vectorized Barzilai-Borwein GD."""
    X = X_tr[:, 1:]
    mu = X.mean(axis=0)
    sd = np.maximum(1e-4, X.std(axis=0))
    Xs = (X - mu) / sd
    d = Xs.shape[1]

    by_y: dict[int, list[int]] = defaultdict(list)
    for idx, s in enumerate(train_items):
        by_y[s["year"]].append(idx)

    year_blocks = []
    for yr, idxs in by_y.items():
        if len(idxs) < 3:
            continue
        idxs_sorted = sorted(idxs, key=lambda idx: float(train_items[idx]["posicao"]))
        yw = math.exp(-math.log(2) * (target_year - yr) / half_life)
        year_blocks.append((yw * (12.0 / len(idxs_sorted)), Xs[idxs_sorted]))

    w = np.zeros(d, dtype=float)

    def nll_and_grad(wv: np.ndarray) -> tuple[float, np.ndarray]:
        loss = 0.5 * alpha * float(np.dot(wv, wv))
        grad = alpha * wv.copy()
        for yw, Xy in year_blocks:
            s = np.clip(Xy @ wv, -20.0, 20.0)
            m = float(np.max(s))
            exps = np.exp(s - m)
            denom = np.cumsum(exps[::-1])[::-1]
            num_x = np.cumsum((exps[:, None] * Xy)[::-1], axis=0)[::-1]
            loss += yw * float(np.sum(m + np.log(denom[:-1]) - s[:-1]))
            grad += yw * np.sum((num_x[:-1] / denom[:-1, None]) - Xy[:-1], axis=0)
        return loss, grad

    cur_loss, grad = nll_and_grad(w)
    lr = 0.05
    prev_w = w.copy()
    prev_g = grad.copy()
    for it in range(100):
        if float(np.linalg.norm(grad)) < 1e-4:
            break
        if it > 0:
            dw = w - prev_w
            dg = grad - prev_g
            den = float(np.dot(dw, dg))
            if den > 1e-9:
                lr = float(np.clip(np.dot(dw, dw) / den, 1e-4, 1.0))
        step_lr = lr
        accepted = False
        g2 = float(np.dot(grad, grad))
        while step_lr > 1e-6:
            w_try = w - step_lr * grad
            l_try, g_try = nll_and_grad(w_try)
            if l_try <= cur_loss - 1e-4 * step_lr * g2:
                prev_w, prev_g = w, grad
                w, cur_loss, grad = w_try, l_try, g_try
                accepted = True
                break
            step_lr *= 0.5
        if not accepted:
            break

    coef = np.zeros(X_tr.shape[1], dtype=float)
    coef[1:] = w / sd
    return coef


def _build_year_matrices(
    fb: CausalFeatureBuilderV2,
    target_year: int,
    target_items: list[dict[str, Any]],
    include_critic: bool,
):
    train_items = [s for s in fb.ge_sambas if 1990 <= s["year"] < target_year]
    X_list, y_list, fd_tr = [], [], []
    for s in train_items:
        vec, fd = fb.build_features(s, include_critic=include_critic)
        X_list.append(vec)
        y_list.append(fb.target_map.get((s["school_slug"], s["year"]), 0.0))
        fd_tr.append(fd)
    X_te_list, fd_te = [], []
    for it in target_items:
        vec, fd = fb.build_features(it, include_critic=include_critic)
        X_te_list.append(vec)
        fd_te.append(fd)
    return train_items, np.vstack(X_list), np.array(y_list, dtype=float), fd_tr, np.vstack(X_te_list), fd_te


def _compute_quesito_bundle(
    fb: CausalFeatureBuilderV2,
    train_items: list[dict[str, Any]],
    fd_tr: list[dict[str, float]],
    fd_te: list[dict[str, float]],
    target_year: int,
    half_life: float,
    include_critic: bool,
) -> tuple[dict[str, np.ndarray], np.ndarray]:
    q_preds: dict[str, np.ndarray] = {}
    q_weighted_sum = np.zeros(len(fd_te), dtype=float)
    w_sum = sum(fb.q_weights[q] for q in QUESITOS)
    for q in QUESITOS:
        Xq, yq, wq = [], [], []
        for s, fd in zip(train_items, fd_tr):
            qz = fb.q_z_map.get((s["school_slug"], s["year"]), {}).get(q)
            if qz is None:
                continue
            mant_spec = (
                fd["mant_carn"] if q in ("alegorias", "fantasias", "enredo")
                else fd["mant_bat"] if q == "bateria"
                else fd["mant_casal"] if q == "mspb"
                else fd["mant_int"]
            )
            Xq.append([
                1.0,
                fd[f"q_hist_{q}"],
                fd["school_ewma_3"],
                fd["carn_rating"],
                fd["int_samba_z"] if q in ("samba", "harmonia") else 0.0,
                fd["comp_samba_z"] if q == "samba" else 0.0,
                fd["critic_z"] if (include_critic and q in ("samba", "enredo", "harmonia")) else 0.0,
                fd["is_first"],
                fd["ordem_norm"],
                fd["subiu"],
                mant_spec,
            ])
            yq.append(qz)
            wq.append(math.exp(-math.log(2) * (target_year - s["year"]) / half_life))
        if len(Xq) < 30:
            q_preds[q] = np.zeros(len(fd_te))
            continue
        coef_q = fit_weighted_ridge(np.array(Xq), np.array(yq), np.array(wq), alpha=22.0)
        Xq_te = np.array([
            [
                1.0,
                fd[f"q_hist_{q}"],
                fd["school_ewma_3"],
                fd["carn_rating"],
                fd["int_samba_z"] if q in ("samba", "harmonia") else 0.0,
                fd["comp_samba_z"] if q == "samba" else 0.0,
                fd["critic_z"] if (include_critic and q in ("samba", "enredo", "harmonia")) else 0.0,
                fd["is_first"],
                fd["ordem_norm"],
                fd["subiu"],
                (
                    fd["mant_carn"] if q in ("alegorias", "fantasias", "enredo")
                    else fd["mant_bat"] if q == "bateria"
                    else fd["mant_casal"] if q == "mspb"
                    else fd["mant_int"]
                ),
            ]
            for fd in fd_te
        ])
        qp = Xq_te @ coef_q
        q_preds[q] = qp
        q_weighted_sum += fb.q_weights[q] * qp
    q_comp_raw = (q_weighted_sum / max(1e-4, w_sum)) * 2.1
    return q_preds, q_comp_raw


def train_and_predict_year_plackett(
    fb: CausalFeatureBuilderV2,
    target_year: int,
    target_items: list[dict[str, Any]],
    include_critic: bool = True,
    alpha_main: float = 15.0,
    half_life: float = 9.0,
    blend_q: float = 0.25,
) -> tuple[np.ndarray, np.ndarray, dict[str, np.ndarray], list[dict[str, float]], np.ndarray, float]:
    train_items, X_tr, _, fd_tr, X_te, fd_te = _build_year_matrices(fb, target_year, target_items, include_critic)
    coef_pl = fit_plackett_luce(X_tr, train_items, target_year, half_life=half_life, alpha=alpha_main)
    raw_pred = X_te @ coef_pl
    raw_sd = max(1e-4, float(np.std(raw_pred)))
    pred_main_z = zscore_arr(raw_pred)
    q_preds, q_comp_raw = _compute_quesito_bundle(fb, train_items, fd_tr, fd_te, target_year, half_life, include_critic)
    q_comp_z = zscore_arr(q_comp_raw)
    blended_z = (1.0 - blend_q) * pred_main_z + blend_q * q_comp_z
    return blended_z, pred_main_z, q_preds, fd_te, coef_pl, raw_sd


def select_causal_hyperparams_plackett(
    fb: CausalFeatureBuilderV2,
    target_year: int,
    include_critic: bool,
) -> tuple[float, float, float]:
    val_years = [y for y in range(max(2010, target_year - 5), target_year) if y != 2021]
    val_years = [y for y in val_years if len([s for s in fb.ge_sambas if s["year"] == y]) >= 10]
    if len(val_years) < 2:
        return (15.0, 9.0, 0.25)

    # Precompute matrices, quesito bundles (per hl) and PL main preds (per alpha, hl) once
    cache_y: dict[int, dict[str, Any]] = {}
    for yv in val_years:
        items = sorted([s for s in fb.ge_sambas if s["year"] == yv], key=lambda x: x["school"])
        train_items, X_tr, _, fd_tr, X_te, fd_te = _build_year_matrices(fb, yv, items, include_critic)
        q_cache = {}
        main_cache = {}
        for hl in (6.0, 9.0, 13.0):
            _, q_raw = _compute_quesito_bundle(fb, train_items, fd_tr, fd_te, yv, hl, include_critic)
            q_cache[hl] = zscore_arr(q_raw)
            for a in (5.0, 15.0, 40.0):
                coef = fit_plackett_luce(X_tr, train_items, yv, half_life=hl, alpha=a)
                main_cache[(a, hl)] = zscore_arr(X_te @ coef)
        cache_y[yv] = {
            "items": items,
            "real_pos": np.array([s["posicao"] for s in items], dtype=float),
            "act_z": np.array([fb.target_map[(s["school_slug"], yv)] for s in items], dtype=float),
            "q": q_cache,
            "m": main_cache,
        }

    best_cfg = (15.0, 9.0, 0.25)
    best_key = (999.0, 999.0)
    for alpha in (5.0, 15.0, 40.0):
        for hl in (6.0, 9.0, 13.0):
            for bq in (0.0, 0.15, 0.25, 0.35, 0.50):
                maes, rmses = [], []
                for yv in val_years:
                    c = cache_y[yv]
                    items = c["items"]
                    preds_z = (1.0 - bq) * c["m"][(alpha, hl)] + bq * c["q"][hl]
                    pred_order = np.argsort(-preds_z)
                    pred_rank = {items[idx]["school_slug"]: rk for rk, idx in enumerate(pred_order, start=1)}
                    est_pos = np.array([pred_rank[s["school_slug"]] for s in items], dtype=float)
                    maes.append(float(np.mean(np.abs(c["real_pos"] - est_pos))))
                    rmses.append(float(np.sqrt(np.mean((c["act_z"] - zscore_arr(preds_z)) ** 2))))
                key = (round(float(np.mean(maes)), 4), round(float(np.mean(rmses)), 4))
                if key < best_key:
                    best_key = key
                    best_cfg = (alpha, hl, bq)
    return best_cfg


# ---------------------------------------------------------------------------
# 4. MONTE CARLO CORRELACIONADO EM 9 QUESITOS + CALIBRAÇÃO DE IC 80%
# ---------------------------------------------------------------------------

def build_shrunk_quesito_cov(res_q_rows: list[list[float]]) -> np.ndarray:
    if len(res_q_rows) < 20:
        return np.eye(len(QUESITOS)) * 0.85
    mat = np.array(res_q_rows, dtype=float)
    emp_cov = np.cov(mat, rowvar=False)
    diag_var = np.diag(np.diag(emp_cov))
    cov = 0.75 * emp_cov + 0.25 * diag_var
    # Ensure positive semi-definite
    eigvals, eigvecs = np.linalg.eigh(cov)
    eigvals = np.maximum(eigvals, 1e-3)
    return (eigvecs * eigvals) @ eigvecs.T


def run_monte_carlo_v2(
    pred_main_z: np.ndarray,
    q_preds: dict[str, np.ndarray],
    q_weights: dict[str, float],
    vol_mults: np.ndarray,
    cov_q: np.ndarray,
    sigma_main: float,
    blend_q: float,
    cal_scale: float,
    n_sims: int = 20000,
    seed: int = 2027,
    floor_lambda: float = 0.05,
    t_df: float = 4.0,
) -> tuple[np.ndarray, list[dict[str, Any]]]:
    rng = np.random.default_rng(seed)
    k = len(pred_main_z)
    nq = len(QUESITOS)

    # Common year-tail scale (Student-t). One scalar per simulation so that
    # a "bad year" scales all schools/quesitos together -> heavier, honest tails.
    chi2 = rng.chisquare(t_df, size=n_sims)
    t_scale = np.sqrt(t_df / np.clip(chi2, 1e-6, None))  # (n_sims,)

    # Correlated 9-quesito shocks (normal), scaled by t_scale + vol_mults
    L = np.linalg.cholesky(cov_q)
    z_raw = rng.normal(0.0, 1.0, size=(n_sims, k, nq))
    q_shocks = (z_raw @ L.T)
    q_shocks = q_shocks * (t_scale[:, None, None] * cal_scale * vol_mults[None, :, None])

    # Parameter uncertainty: small independent noise on the quesito base
    q_shocks = q_shocks + rng.normal(0.0, 0.10, size=(n_sims, k, nq)) * vol_mults[None, :, None]

    # Realistic parade-day operational accident tail (p=0.055)
    acc_flag = (rng.random(size=(n_sims, k)) < 0.055).astype(float)
    idx_aleg = QUESITOS.index("alegorias")
    idx_evol = QUESITOS.index("evolucao")
    sd_aleg = math.sqrt(float(cov_q[idx_aleg, idx_aleg]))
    sd_evol = math.sqrt(float(cov_q[idx_evol, idx_evol]))
    q_shocks[:, :, idx_aleg] -= acc_flag * (1.45 * sd_aleg * cal_scale * t_scale[:, None])
    q_shocks[:, :, idx_evol] -= acc_flag * (1.15 * sd_evol * cal_scale * t_scale[:, None])

    q_base = np.column_stack([q_preds[q] for q in QUESITOS])  # (k, 9)
    q_sim = q_base[None, :, :] + q_shocks

    w_vec = np.array([q_weights[q] for q in QUESITOS], dtype=float)
    q_comp_sim = ((q_sim @ w_vec) / max(1e-4, float(w_vec.sum()))) * 2.1

    # Main (global score) shocks with heavy tails + parameter uncertainty
    main_shocks = rng.normal(0.0, 1.0, size=(n_sims, k)) * (sigma_main * cal_scale * vol_mults[None, :])
    main_shocks = main_shocks * t_scale[:, None]
    main_shocks = main_shocks + rng.normal(0.0, 0.08, size=(n_sims, k)) * vol_mults[None, :]

    # Common year shock: one offset per simulation added to all schools
    year_shock = rng.normal(0.0, 0.12, size=(n_sims, 1)) * t_scale[:, None]
    main_shocks = main_shocks + year_shock

    main_sim = pred_main_z[None, :] + main_shocks
    total_sim = (1.0 - blend_q) * main_sim + blend_q * q_comp_sim

    order = np.argsort(-total_sim, axis=1)
    ranks = np.empty_like(order)
    rows_idx = np.arange(n_sims)[:, None]
    ranks[rows_idx, order] = np.arange(1, k + 1)[None, :]

    out = []
    ranks_1k = np.arange(1, k + 1, dtype=float)
    for i in range(k):
        r_i = ranks[:, i]
        raw_dist = np.array([float(np.mean(r_i == pos)) for pos in range(1, k + 1)])
        # Uniform floor: no school is "impossible"
        dist = (1.0 - floor_lambda) * raw_dist + floor_lambda * (1.0 / k)
        dist = dist / dist.sum()
        p_win = float(dist[0] * 100.0)
        p_pod = float(dist[:3].sum() * 100.0)
        p_top6 = float(dist[:6].sum() * 100.0)
        p_reb = float(dist[-1] * 100.0)
        # Coherent summary stats derived directly from the smoothed distribution
        pos_media = float(np.sum(dist * ranks_1k))
        cdf = np.cumsum(dist)
        p10 = int(np.clip(np.searchsorted(cdf, 0.10) + 1, 1, k))
        p50 = int(np.clip(np.searchsorted(cdf, 0.50) + 1, 1, k))
        p90 = int(np.clip(np.searchsorted(cdf, 0.90) + 1, 1, k))
        vm = float(vol_mults[i])
        vlabel = "Baixa" if vm < 0.94 else ("Alta" if vm > 1.07 else "Média")
        out.append({
            "prob_campea": round(p_win, 2),
            "prob_podio": round(p_pod, 2),
            "prob_top6": round(p_top6, 2),
            "prob_rebaixamento": round(p_reb, 2),
            "pos_media": round(pos_media, 2),
            "pos_mediana": p50,
            "ic80_min": p10,
            "ic80_max": p90,
            "pos_distribution": [round(float(x * 100.0), 2) for x in dist],
            "vol_mult": round(vm, 2),
            "vol_label": vlabel,
        })
    return ranks, out

def calibrate_scale_on_folds(
    folds: list[dict[str, Any]],
    q_weights: dict[str, float],
    cov_q: np.ndarray,
    sigma_main: float,
) -> float:
    best_scale = 1.0
    best_diff = 999.0
    for sc in np.linspace(0.35, 1.35, 21):
        hits, total = 0, 0
        for fl in folds:
            _, mc = run_monte_carlo_v2(
                fl["pred_main_z"], fl["q_preds"], q_weights, fl["vol_mults"],
                cov_q, sigma_main, fl["blend_q"], cal_scale=float(sc), n_sims=1500, seed=2000 + fl["year"]
            )
            for idx, m in enumerate(mc):
                rp = fl["real_pos"][idx]
                if m["ic80_min"] <= rp <= m["ic80_max"]:
                    hits += 1
                total += 1
        cov = hits / max(1, total)
        diff = abs(cov - 0.80)
        if diff < best_diff:
            best_diff = diff
            best_scale = float(sc)
    return round(best_scale, 3)


def _evaluate_walk_forward_folds(
    fb: CausalFeatureBuilderV2,
    folds: list[dict[str, Any]],
    all_main_res: list[float],
    all_q_res: list[list[float]],
    test_years: list[int],
    mode_lbl: str,
) -> dict[str, Any]:
    all_mae, all_sp, all_top6, champ_ranks = [], [], [], []
    ic_hits, ic_total = 0, 0
    ic_widths: list[float] = []
    year_reports = []

    for fl in folds:
        yr = fl["year"]
        items = fl["items"]
        blended_z = fl["blended_z"]
        other_folds = [o for o in folds if o["year"] != yr]
        other_main_res = [r for o in other_folds for r in o["main_res_yr"]]
        other_q_res = [r for o in other_folds for r in o["q_res_yr"]]
        cov_loyo = build_shrunk_quesito_cov(other_q_res)
        sig_loyo = max(0.35, float(np.std(other_main_res)))
        scale_loyo = calibrate_scale_on_folds(other_folds, fb.q_weights, cov_loyo, sig_loyo)

        _, mc = run_monte_carlo_v2(
            fl["pred_main_z"], fl["q_preds"], fb.q_weights, fl["vol_mults"],
            cov_loyo, sig_loyo, fl["blend_q"], cal_scale=scale_loyo, n_sims=4000, seed=3000 + yr
        )

        pred_order = np.argsort(-blended_z)
        pred_rank = {items[idx]["school_slug"]: rk for rk, idx in enumerate(pred_order, start=1)}
        real_pos = fl["real_pos"]
        est_pos = [pred_rank[s["school_slug"]] for s in items]

        mae = float(np.mean(np.abs(np.array(real_pos) - np.array(est_pos))))
        sp = spearman_corr(real_pos, est_pos)
        real_top6 = {s["school_slug"] for s in items if s["posicao"] <= 6}
        pred_top6 = {items[idx]["school_slug"] for idx in pred_order[:6]}
        top6_hits = len(real_top6 & pred_top6)

        champ = min(items, key=lambda x: x["posicao"])
        champ_rk = pred_rank[champ["school_slug"]]

        yr_hits = 0
        for idx, m in enumerate(mc):
            ic_widths.append(float(m["ic80_max"] - m["ic80_min"] + 1))
            ic_total += 1
            if m["ic80_min"] <= real_pos[idx] <= m["ic80_max"]:
                ic_hits += 1
                yr_hits += 1

        all_mae.append(mae)
        all_sp.append(sp)
        all_top6.append(top6_hits)
        champ_ranks.append(champ_rk)

        year_reports.append({
            "year": yr,
            "n_schools": len(items),
            "mae_pos": round(mae, 2),
            "spearman": round(sp, 3),
            "top6_hits": top6_hits,
            "champ_real": champ["school"],
            "champ_pred_rank": champ_rk,
            "pred_top3": [items[idx]["school"] for idx in pred_order[:3]],
            "real_top3": [s["school"] for s in sorted(items, key=lambda x: x["posicao"])[:3]],
            "ic80_cov_yr": round((yr_hits / len(items)) * 100.0, 1),
            "hyperparams": fl["hyperparams"],
        })

    full_cov_q = build_shrunk_quesito_cov(all_q_res)
    full_sigma_main = max(0.35, float(np.std(all_main_res)))
    full_cal_scale = calibrate_scale_on_folds(folds, fb.q_weights, full_cov_q, full_sigma_main)

    summary = {
        "years_tested": len(year_reports),
        "period": f"{test_years[0]}–{test_years[-1]}",
        "mae_pos_avg": round(float(np.mean(all_mae)), 2),
        "spearman_avg": round(float(np.mean(all_sp)), 3),
        "top6_hits_avg": round(float(np.mean(all_top6)), 2),
        "champ_in_top3_pct": round(float(np.mean([r <= 3 for r in champ_ranks]) * 100.0), 1),
        "champ_in_top5_pct": round(float(np.mean([r <= 5 for r in champ_ranks]) * 100.0), 1),
        "ic80_coverage_pct": round((ic_hits / max(1, ic_total)) * 100.0, 1),
        "avg_ic80_width": round(float(np.mean(ic_widths)), 2),
        "sigma_main_z": round(full_sigma_main, 3),
        "cal_scale": full_cal_scale,
        "by_year": list(reversed(year_reports)),
    }
    print(
        f"  [{mode_lbl}] MAE=±{summary['mae_pos_avg']} pos | Spearman={summary['spearman_avg']} | "
        f"Top-6={summary['top6_hits_avg']}/6 | Campeã Top-3={summary['champ_in_top3_pct']}% | "
        f"IC80% Cobertura={summary['ic80_coverage_pct']}% (largura média={summary['avg_ic80_width']} pos)"
    )
    return {"summary": summary, "cov_q": full_cov_q, "sigma_main": full_sigma_main, "cal_scale": full_cal_scale}


def _collect_walk_forward_folds(
    fb: CausalFeatureBuilderV2,
    include_critic: bool,
    method: str,
) -> tuple[list[int], list[dict[str, Any]], list[float], list[list[float]]]:
    test_years = [y for y in range(2015, 2027) if y != 2021]
    folds: list[dict[str, Any]] = []
    all_main_res: list[float] = []
    all_q_res: list[list[float]] = []

    for yr in test_years:
        items = sorted([s for s in fb.ge_sambas if s["year"] == yr], key=lambda x: x["school"])
        if method == "plackett":
            alpha, hl, bq = select_causal_hyperparams_plackett(fb, yr, include_critic=include_critic)
            blended_z, pred_main_z, q_preds, fd_list, _, _ = train_and_predict_year_plackett(
                fb, yr, items, include_critic=include_critic, alpha_main=alpha, half_life=hl, blend_q=bq
            )
        else:
            alpha, hl, bq = select_causal_hyperparams(fb, yr, include_critic=include_critic)
            blended_z, pred_main_z, q_preds, fd_list, _ = train_and_predict_year_v2(
                fb, yr, items, include_critic=include_critic, alpha_main=alpha, half_life=hl, blend_q=bq
            )

        act_z = np.array([fb.target_map[(s["school_slug"], yr)] for s in items], dtype=float)
        all_main_res.extend((act_z - pred_main_z).tolist())
        for idx, s in enumerate(items):
            nq_map = fb.q_z_map.get((s["school_slug"], yr), {})
            if len(nq_map) == len(QUESITOS):
                all_q_res.append([nq_map[q] - float(q_preds[q][idx]) for q in QUESITOS])

        folds.append({
            "year": yr,
            "items": items,
            "blended_z": blended_z,
            "pred_main_z": pred_main_z,
            "q_preds": q_preds,
            "vol_mults": np.array([fd["vol_mult"] for fd in fd_list], dtype=float),
            "blend_q": bq,
            "hyperparams": {"alpha": alpha, "half_life": hl, "blend_q": bq},
            "real_pos": [int(s["posicao"]) for s in items],
            "main_res_yr": (act_z - pred_main_z).tolist(),
            "q_res_yr": [
                [fb.q_z_map[(s["school_slug"], yr)][q] - float(q_preds[q][idx]) for q in QUESITOS]
                for idx, s in enumerate(items)
                if len(fb.q_z_map.get((s["school_slug"], yr), {})) == len(QUESITOS)
            ],
        })
    return test_years, folds, all_main_res, all_q_res


def run_walk_forward_backtest_v2(fb: CausalFeatureBuilderV2, include_critic: bool) -> dict[str, Any]:
    mode_lbl = "COM Crítica Histórica" if include_critic else "SEM Crítica (Estrutural)"
    print(f"[3/5] Backtest Walk-Forward V2 Ridge ({mode_lbl}, 2015–2026)...")
    test_years, folds, all_main_res, all_q_res = _collect_walk_forward_folds(fb, include_critic, "ridge")
    return _evaluate_walk_forward_folds(fb, folds, all_main_res, all_q_res, test_years, mode_lbl)


def run_walk_forward_backtest_plackett(fb: CausalFeatureBuilderV2, include_critic: bool) -> dict[str, Any]:
    mode_lbl = "Plackett-Luce COM Crítica" if include_critic else "Plackett-Luce SEM Crítica"
    print(f"[3B/5] Backtest Walk-Forward {mode_lbl} (2015–2026)...")
    test_years, folds, all_main_res, all_q_res = _collect_walk_forward_folds(fb, include_critic, "plackett")
    return _evaluate_walk_forward_folds(fb, folds, all_main_res, all_q_res, test_years, mode_lbl)


def compute_minidesfile_z(schools_2027: list[dict[str, Any]]) -> tuple[np.ndarray, dict[str, dict[str, Any]]]:
    raw_notes = [float(MINIDESFILE_2027_SCORES[sc["school_slug"]]["nota_consenso"]) for sc in schools_2027]
    arr = np.array(raw_notes, dtype=float)
    mu, sd = float(arr.mean()), max(0.10, float(arr.std()))
    z_list = [float(np.clip((val - mu) / sd, -2.5, 2.5)) for val in raw_notes]
    info_map: dict[str, dict[str, Any]] = {}
    for sc, zv in zip(schools_2027, z_list):
        sl = sc["school_slug"]
        base = MINIDESFILE_2027_SCORES[sl]
        info_map[sl] = {
            **base,
            "z": round(zv, 3),
            "fontes_count": len(base.get("fontes_citadas") or []),
        }
    return np.array(z_list, dtype=float), info_map


def apply_minidesfile_adjustment(
    pred_main_z: np.ndarray,
    q_preds: dict[str, np.ndarray],
    q_weights: dict[str, float],
    blend_q: float,
    mini_z_arr: np.ndarray,
    zscore_q: bool = False,
) -> tuple[np.ndarray, np.ndarray, dict[str, np.ndarray]]:
    main_post = pred_main_z + MINIDESFILE_WEIGHT_Z * mini_z_arr
    q_post = {k: v.copy() for k, v in q_preds.items()}
    q_post["samba"] = q_post["samba"] + MINIDESFILE_WEIGHT_Z * mini_z_arr
    q_post["harmonia"] = q_post["harmonia"] + MINIDESFILE_WEIGHT_Z * mini_z_arr
    w_sum = sum(q_weights[q] for q in QUESITOS)
    q_weighted_sum = np.zeros_like(main_post)
    for q in QUESITOS:
        q_weighted_sum += q_weights[q] * q_post[q]
    q_comp_z = (q_weighted_sum / max(1e-4, w_sum)) * 2.1
    if zscore_q:
        q_comp_z = zscore_arr(q_comp_z)
    blended_post = (1.0 - blend_q) * main_post + blend_q * q_comp_z
    return blended_post, main_post, q_post


def _rank_snapshot(
    schools_2027: list[dict[str, Any]],
    blended_z: np.ndarray,
    mc_out: list[dict[str, Any]],
) -> dict[str, dict[str, Any]]:
    rows = []
    for i, sc in enumerate(schools_2027):
        score = round(float(np.clip(55.0 + blended_z[i] * 18.0, 0.0, 100.0)), 1)
        rows.append({
            "school_slug": sc["school_slug"],
            "score": score,
            "prob_campea": mc_out[i]["prob_campea"],
            "prob_top6": mc_out[i]["prob_top6"],
            "prob_rebaixamento": mc_out[i]["prob_rebaixamento"],
            "pos_media": mc_out[i]["pos_media"],
        })
    rows.sort(key=lambda x: (-x["score"], -x["prob_campea"], x["pos_media"]))
    out: dict[str, dict[str, Any]] = {}
    for rk, r in enumerate(rows, start=1):
        out[r["school_slug"]] = {
            "rank": rk,
            "score": r["score"],
            "prob_campea": r["prob_campea"],
            "prob_top6": r["prob_top6"],
            "prob_rebaixamento": r["prob_rebaixamento"],
        }
    return out


def compute_2027_timeline(
    all_sambas: list[dict[str, Any]],
    schools_2027: list[dict[str, Any]],
    critic_map: dict[tuple[str, int], dict[str, Any]],
    bt_pure: dict[str, Any],
    alpha_p: float,
    hl_p: float,
    bq_p: float,
    blended_p: np.ndarray,
    mc_pure: list[dict[str, Any]],
    blended_c_pre: np.ndarray,
    mc_pre: list[dict[str, Any]],
    blended_c_post: np.ndarray,
    mc_full: list[dict[str, Any]],
    method: str = "ridge",
) -> dict[str, Any]:
    milestones = [
        {
            "id": "2026-05",
            "label": "Mai/26",
            "full_label": "Mai/2026 · Base Pós-2026",
            "description": "Histórico das escolas e acesso de Maricá, antes do sorteio de ordem, equipes e sambas.",
        },
        {
            "id": "2026-06",
            "label": "Jun/26",
            "full_label": "Jun/2026 · Sorteio da Ordem",
            "description": "Entrada oficial das noites (Domingo, Segunda, Terça) e posições de desfile.",
        },
        {
            "id": "2026-08",
            "label": "Ago/26",
            "full_label": "Ago/2026 · Equipes & Enredos",
            "description": "Definição de carnavalescos e intérpretes titulares para 2027.",
        },
        {
            "id": "2026-10",
            "label": "Out/26",
            "full_label": "Out/2026 · Escolha dos Sambas",
            "description": "Disputa de sambas encerrada: letras, compositores, sinopse e densidade afro.",
        },
        {
            "id": "2026-11",
            "label": "Nov/26",
            "full_label": "Nov/2026 · Crítica Sambario",
            "description": "Avaliação pré-desfile dos analistas sobre os sambas-enredo gravados.",
        },
        {
            "id": "2026-12",
            "label": "Dez/26",
            "full_label": "Dez/2026 · Pós-Minidesfiles",
            "description": "Incorporação com peso modesto do desempenho na Cidade do Samba (27–29/11).",
        },
    ]

    def run_masked_stage(mask_mode: str, seed: int) -> dict[str, dict[str, Any]]:
        masked = []
        for sc in schools_2027:
            c = dict(sc)
            c["compositores"] = None
            c["campos"] = {}
            c["auto_citacao"] = False
            c["sinopse_overlap"] = None
            if mask_mode == "may":
                c["ordem_desfile"] = None
                c["dia_desfile"] = ""
                c["carnavalesco"] = None
                c["interprete"] = None
            elif mask_mode == "jun":
                c["carnavalesco"] = None
                c["interprete"] = None
            masked.append(c)
        fb_m = CausalFeatureBuilderV2(all_sambas, masked, critic_map)
        if method == "plackett":
            bl_m, main_m, q_m, fd_m, _, _ = train_and_predict_year_plackett(
                fb_m, 2027, masked, include_critic=False, alpha_main=alpha_p, half_life=hl_p, blend_q=bq_p
            )
        else:
            bl_m, main_m, q_m, fd_m, _ = train_and_predict_year_v2(
                fb_m, 2027, masked, include_critic=False, alpha_main=alpha_p, half_life=hl_p, blend_q=bq_p
            )
        vm_m = np.array([fd["vol_mult"] for fd in fd_m], dtype=float)
        _, mc_m = run_monte_carlo_v2(
            main_m, q_m, fb_m.q_weights, vm_m,
            bt_pure["cov_q"], bt_pure["sigma_main"], bq_p, bt_pure["cal_scale"],
            n_sims=10000, seed=seed,
        )
        return _rank_snapshot(schools_2027, bl_m, mc_m)

    snapshots = {
        "2026-05": run_masked_stage("may", 202605),
        "2026-06": run_masked_stage("jun", 202606),
        "2026-08": run_masked_stage("aug", 202608),
        "2026-10": _rank_snapshot(schools_2027, blended_p, mc_pure),
        "2026-11": _rank_snapshot(schools_2027, blended_c_pre, mc_pre),
        "2026-12": _rank_snapshot(schools_2027, blended_c_post, mc_full),
    }

    ordered_slugs = sorted(
        [sc["school_slug"] for sc in schools_2027],
        key=lambda sl: snapshots["2026-12"][sl]["rank"],
    )
    name_map = {sc["school_slug"]: sc["school"] for sc in schools_2027}
    series = []
    for sl in ordered_slugs:
        pts = []
        for ms in milestones:
            st = snapshots[ms["id"]][sl]
            pts.append({"milestone_id": ms["id"], **st})
        first_pt = pts[0]
        last_pt = pts[-1]
        series.append({
            "school_slug": sl,
            "school": name_map[sl],
            "delta_rank_mai_dez": int(first_pt["rank"] - last_pt["rank"]),
            "delta_prob_mai_dez": round(float(last_pt["prob_campea"] - first_pt["prob_campea"]), 2),
            "points": pts,
        })
    return {"milestones": milestones, "series": series}


def assemble_forecast_rows(
    fb: CausalFeatureBuilderV2,
    schools_2027: list[dict[str, Any]],
    blended_c_pre: np.ndarray,
    blended_c_post: np.ndarray,
    q_preds_c_post: dict[str, np.ndarray],
    coef_c: np.ndarray,
    mc_pre: list[dict[str, Any]],
    mc_full: list[dict[str, Any]],
    blended_p: np.ndarray,
    q_preds_p: dict[str, np.ndarray],
    mc_pure: list[dict[str, Any]],
    mini_info_map: dict[str, dict[str, Any]],
    driver_scale: float = 18.0,
    center_drivers: bool = False,
) -> list[dict[str, Any]]:
    vecs_and_fds = [fb.build_features(sc, include_critic=True) for sc in schools_2027]
    col_means = np.mean(np.vstack([v for v, _ in vecs_and_fds]), axis=0) if center_drivers else np.zeros(len(FEATURE_NAMES_CRITIC))

    forecast_rows = []
    for i, sc in enumerate(schools_2027):
        sl = sc["school_slug"]
        vec_c, fd = vecs_and_fds[i]
        mini_impact_pts = round(float(blended_c_post[i] - blended_c_pre[i]) * 18.0, 2)
        drivers = []
        for f_idx in range(1, len(FEATURE_NAMES_CRITIC)):
            contrib_pts = float((vec_c[f_idx] - col_means[f_idx]) * coef_c[f_idx]) * driver_scale
            if abs(contrib_pts) >= 0.35:
                drivers.append({
                    "feature": FEATURE_NAMES_CRITIC[f_idx],
                    "impact": round(contrib_pts, 2),
                })
        if abs(mini_impact_pts) >= 0.35:
            drivers.append({
                "feature": "Minidesfile Cidade do Samba (3+ fontes)",
                "impact": mini_impact_pts,
            })
        drivers.sort(key=lambda x: -abs(x["impact"]))

        q_proj_c, q_proj_p = {}, {}
        for q in QUESITOS:
            zc = float(q_preds_c_post[q][i])
            zp = float(q_preds_p[q][i])
            q_proj_c[q] = {
                "label": QUESITO_LABELS[q],
                "z": round(zc, 2),
                "nota_est": round(float(np.clip(9.89 + zc * 0.085, 9.50, 10.00)), 2),
            }
            q_proj_p[q] = {
                "label": QUESITO_LABELS[q],
                "z": round(zp, 2),
                "nota_est": round(float(np.clip(9.89 + zp * 0.085, 9.50, 10.00)), 2),
            }

        score_pre = float(np.clip(55.0 + blended_c_pre[i] * 18.0, 0.0, 100.0))
        score_c = float(np.clip(55.0 + blended_c_post[i] * 18.0, 0.0, 100.0))
        score_p = float(np.clip(55.0 + blended_p[i] * 18.0, 0.0, 100.0))

        mini_obj = dict(mini_info_map[sl])
        mini_obj["impact_pts"] = mini_impact_pts

        row = {
            **sc,
            "score_projetado": round(score_c, 1),
            "score_pre_minidesfile": round(score_pre, 1),
            "prob_campea_pre_minidesfile": mc_pre[i]["prob_campea"],
            "score_sem_critica": round(score_p, 1),
            "escola_forca_recente": round(float(fd["raw_school_ewma_3"]), 1),
            "carnavalesco_rating": round(float(fd["raw_carn_rating"]), 1),
            "manteve_carnavalesco": bool(fd["mant_carn"] > 0.5),
            "manteve_interprete": bool(fd["mant_int"] > 0.5),
            "defendendo_titulo": bool(fd["defendendo"] > 0.5),
            "subiu_grupo": bool(fd["subiu"] > 0.5),
            **mc_full[i],
            "prob_campea_sem_critica": mc_pure[i]["prob_campea"],
            "prob_podio_sem_critica": mc_pure[i]["prob_podio"],
            "prob_top6_sem_critica": mc_pure[i]["prob_top6"],
            "prob_rebaix_sem_critica": mc_pure[i]["prob_rebaixamento"],
            "pos_mediana_sem_critica": mc_pure[i]["pos_mediana"],
            "ic80_min_sem_critica": mc_pure[i]["ic80_min"],
            "ic80_max_sem_critica": mc_pure[i]["ic80_max"],
            "pos_distribution_sem_critica": mc_pure[i]["pos_distribution"],
            "quesitos_proj": q_proj_c,
            "quesitos_proj_sem_critica": q_proj_p,
            "minidesfile_2027": mini_obj,
            "drivers": drivers[:8],
        }
        forecast_rows.append(row)

    forecast_rows.sort(key=lambda x: (-x["score_projetado"], -x["prob_campea"], x["pos_media"]))
    for rk, r in enumerate(forecast_rows, start=1):
        r["rank_projetado"] = rk
    return forecast_rows


def build_weight_tables(
    coef_c: np.ndarray,
    coef_p: np.ndarray,
    scale_c: float = 18.0,
    scale_p: float = 18.0,
) -> tuple[list[dict[str, Any]], list[dict[str, Any]]]:
    mw = [
        {"feature": FEATURE_NAMES_CRITIC[i], "coef": round(float(coef_c[i]) * scale_c, 3)}
        for i in range(1, len(FEATURE_NAMES_CRITIC))
    ]
    mw.append({
        "feature": "Minidesfile Cidade do Samba (prior modesto)",
        "coef": round(MINIDESFILE_WEIGHT_Z * 18.0, 3),
    })
    mw.sort(key=lambda x: -abs(x["coef"]))

    mw_p = [
        {"feature": FEATURE_NAMES_BASE[i], "coef": round(float(coef_p[i]) * scale_p, 3)}
        for i in range(1, len(FEATURE_NAMES_BASE))
    ]
    mw_p.sort(key=lambda x: -abs(x["coef"]))
    return mw, mw_p


def main() -> None:
    t0 = time.time()
    data = json.loads(JSON_PATH.read_text(encoding="utf-8"))
    all_sambas = data["sambas"]

    schools_2027 = scrape_2027_data()
    all_sambas, ge_clean, val_warns, clean_warns = apply_ge_data_fixes(all_sambas)
    if val_warns:
        print("[data] GE data-quality warnings:")
        for w in val_warns:
            print("   -", w)
    for w in clean_warns:
        print("[data]", w)
    critic_map, critic_coverage = scrape_historical_critics(ge_clean, schools_2027)

    fb = CausalFeatureBuilderV2(all_sambas, schools_2027, critic_map)
    bt_crit = run_walk_forward_backtest_v2(fb, include_critic=True)
    bt_pure = run_walk_forward_backtest_v2(fb, include_critic=False)
    bt_pl_crit = run_walk_forward_backtest_plackett(fb, include_critic=True)
    bt_pl_pure = run_walk_forward_backtest_plackett(fb, include_critic=False)

    print("[4/5] Treinando V2 Ridge + Plackett-Luce (1990–2026) + Minidesfiles + 20.000 simulações Monte Carlo...")
    alpha_c, hl_c, bq_c = select_causal_hyperparams(fb, 2027, include_critic=True)
    alpha_p, hl_p, bq_p = select_causal_hyperparams(fb, 2027, include_critic=False)

    blended_c, main_c, q_preds_c, fd_list_c, coef_c = train_and_predict_year_v2(
        fb, 2027, schools_2027, include_critic=True, alpha_main=alpha_c, half_life=hl_c, blend_q=bq_c
    )
    blended_p, main_p, q_preds_p, _, coef_p = train_and_predict_year_v2(
        fb, 2027, schools_2027, include_critic=False, alpha_main=alpha_p, half_life=hl_p, blend_q=bq_p
    )

    vol_mults = np.array([fd["vol_mult"] for fd in fd_list_c], dtype=float)
    _, mc_pre = run_monte_carlo_v2(
        main_c, q_preds_c, fb.q_weights, vol_mults,
        bt_crit["cov_q"], bt_crit["sigma_main"], bq_c, bt_crit["cal_scale"],
        n_sims=20000, seed=2027,
    )
    _, mc_pure = run_monte_carlo_v2(
        main_p, q_preds_p, fb.q_weights, vol_mults,
        bt_pure["cov_q"], bt_pure["sigma_main"], bq_p, bt_pure["cal_scale"],
        n_sims=20000, seed=2027,
    )

    mini_z_arr, mini_info_map = compute_minidesfile_z(schools_2027)
    blended_c_post, main_c_post, q_preds_c_post = apply_minidesfile_adjustment(
        main_c, q_preds_c, fb.q_weights, bq_c, mini_z_arr, zscore_q=False
    )
    _, mc_full = run_monte_carlo_v2(
        main_c_post, q_preds_c_post, fb.q_weights, vol_mults,
        bt_crit["cov_q"], bt_crit["sigma_main"], bq_c, bt_crit["cal_scale"],
        n_sims=20000, seed=2027,
    )

    timeline_2027 = compute_2027_timeline(
        all_sambas=all_sambas, schools_2027=schools_2027, critic_map=critic_map,
        bt_pure=bt_pure, alpha_p=alpha_p, hl_p=hl_p, bq_p=bq_p,
        blended_p=blended_p, mc_pure=mc_pure,
        blended_c_pre=blended_c, mc_pre=mc_pre,
        blended_c_post=blended_c_post, mc_full=mc_full,
        method="ridge",
    )
    forecast_rows = assemble_forecast_rows(
        fb, schools_2027, blended_c, blended_c_post, q_preds_c_post, coef_c,
        mc_pre, mc_full, blended_p, q_preds_p, mc_pure, mini_info_map,
        driver_scale=18.0, center_drivers=False,
    )
    model_weights, model_weights_sem_critica = build_weight_tables(coef_c, coef_p)

    # Plackett-Luce 2027 training, timeline & Monte Carlo
    pl_alpha_c, pl_hl_c, pl_bq_c = select_causal_hyperparams_plackett(fb, 2027, include_critic=True)
    pl_alpha_p, pl_hl_p, pl_bq_p = select_causal_hyperparams_plackett(fb, 2027, include_critic=False)

    pl_bl_c, pl_main_c, pl_q_c, _, pl_coef_c, pl_sd_c = train_and_predict_year_plackett(
        fb, 2027, schools_2027, include_critic=True, alpha_main=pl_alpha_c, half_life=pl_hl_c, blend_q=pl_bq_c
    )
    pl_bl_p, pl_main_p, pl_q_p, _, pl_coef_p, pl_sd_p = train_and_predict_year_plackett(
        fb, 2027, schools_2027, include_critic=False, alpha_main=pl_alpha_p, half_life=pl_hl_p, blend_q=pl_bq_p
    )

    _, pl_mc_pre = run_monte_carlo_v2(
        pl_main_c, pl_q_c, fb.q_weights, vol_mults,
        bt_pl_crit["cov_q"], bt_pl_crit["sigma_main"], pl_bq_c, bt_pl_crit["cal_scale"],
        n_sims=20000, seed=2027,
    )
    _, pl_mc_pure = run_monte_carlo_v2(
        pl_main_p, pl_q_p, fb.q_weights, vol_mults,
        bt_pl_pure["cov_q"], bt_pl_pure["sigma_main"], pl_bq_p, bt_pl_pure["cal_scale"],
        n_sims=20000, seed=2027,
    )
    pl_bl_c_post, pl_main_c_post, pl_q_c_post = apply_minidesfile_adjustment(
        pl_main_c, pl_q_c, fb.q_weights, pl_bq_c, mini_z_arr, zscore_q=True
    )
    _, pl_mc_full = run_monte_carlo_v2(
        pl_main_c_post, pl_q_c_post, fb.q_weights, vol_mults,
        bt_pl_crit["cov_q"], bt_pl_crit["sigma_main"], pl_bq_c, bt_pl_crit["cal_scale"],
        n_sims=20000, seed=2027,
    )

    pl_timeline_2027 = compute_2027_timeline(
        all_sambas=all_sambas, schools_2027=schools_2027, critic_map=critic_map,
        bt_pure=bt_pl_pure, alpha_p=pl_alpha_p, hl_p=pl_hl_p, bq_p=pl_bq_p,
        blended_p=pl_bl_p, mc_pure=pl_mc_pure,
        blended_c_pre=pl_bl_c, mc_pre=pl_mc_pre,
        blended_c_post=pl_bl_c_post, mc_full=pl_mc_full,
        method="plackett",
    )
    pl_rows = assemble_forecast_rows(
        fb, schools_2027, pl_bl_c, pl_bl_c_post, pl_q_c_post, pl_coef_c,
        pl_mc_pre, pl_mc_full, pl_bl_p, pl_q_p, pl_mc_pure, mini_info_map,
        driver_scale=18.0 / pl_sd_c, center_drivers=True,
    )
    pl_weights, pl_weights_p = build_weight_tables(
        pl_coef_c, pl_coef_p, scale_c=18.0 / pl_sd_c, scale_p=18.0 / pl_sd_p
    )

    bt_c_sum = bt_crit["summary"]
    bt_pl_sum = bt_pl_crit["summary"]
    v1 = V1_BASELINE_METRICS
    mini_source_urls = sorted({src["url"] for nt in MINIDESFILE_2027_NIGHTS for src in nt["fontes"]})
    out_payload = {
        "meta": {
            "version": "V2",
            "generated_at": dt.datetime.now(dt.timezone.utc).astimezone().isoformat(timespec="seconds"),
            "target_year": 2027,
            "division": "Grupo Especial (LIESA)",
            "n_simulations": 20000,
            "floor_lambda": 0.05,
            "minidesfile_weight_z": MINIDESFILE_WEIGHT_Z,
            "train_period": "1990–2026 (LIESA limpo · Crítica 2013–2026 · Minidesfiles Nov/2026)",
            "clean_ge_count": len(ge_clean),
            "sigma_pista": round(bt_c_sum["sigma_main_z"] * 18.0, 2),
            "hyperparams_2027": {"alpha": alpha_c, "half_life": hl_c, "blend_q": bq_c},
            "hyperparams_2027_sem_critica": {"alpha": alpha_p, "half_life": hl_p, "blend_q": bq_p},
            "critic_coverage": critic_coverage,
            "v1_comparison": {
                "v1_mae_pos": v1["mae_pos_avg"],
                "v2_mae_pos": bt_c_sum["mae_pos_avg"],
                "v1_spearman": v1["spearman_avg"],
                "v2_spearman": bt_c_sum["spearman_avg"],
                "v1_top6_hits": v1["top6_hits_avg"],
                "v2_top6_hits": bt_c_sum["top6_hits_avg"],
                "v1_champ_top3_pct": v1["champ_in_top3_pct"],
                "v2_champ_top3_pct": bt_c_sum["champ_in_top3_pct"],
            },
            "sources": [
                "https://www.sambariocarnaval.com/index.php?sambando=sambas2027",
                "https://www.sambariocarnaval.com/index.php?sambando=ordem",
                "https://www.sambariocarnaval.com/index.php?sambando=2027",
                *mini_source_urls,
            ],
        },
        "backtest": bt_c_sum,
        "backtest_sem_critica": bt_pure["summary"],
        "model_weights": model_weights,
        "model_weights_sem_critica": model_weights_sem_critica,
        "minidesfiles_2027": {
            "peso_z": MINIDESFILE_WEIGHT_Z,
            "peso_pts_por_sd": round(MINIDESFILE_WEIGHT_Z * 18.0, 2),
            "periodo": "27 a 29 de novembro de 2026",
            "local": "Cidade do Samba (Rio de Janeiro)",
            "noites": MINIDESFILE_2027_NIGHTS,
        },
        "timeline_2027": timeline_2027,
        "schools": forecast_rows,
        "plackett_luce": {
            "meta": {
                "name": "Plackett-Luce (Ranking Listwise)",
                "version": "PL-V2",
                "n_simulations": 20000,
                "floor_lambda": 0.05,
                "minidesfile_weight_z": MINIDESFILE_WEIGHT_Z,
                "train_period": "1990–2026 (LIESA limpo · Crítica 2013–2026 · Minidesfiles Nov/2026)",
                "sigma_pista": round(bt_pl_sum["sigma_main_z"] * 18.0, 2),
                "hyperparams_2027": {"alpha": pl_alpha_c, "half_life": pl_hl_c, "blend_q": pl_bq_c},
                "hyperparams_2027_sem_critica": {"alpha": pl_alpha_p, "half_life": pl_hl_p, "blend_q": pl_bq_p},
            },
            "backtest": bt_pl_sum,
            "backtest_sem_critica": bt_pl_pure["summary"],
            "model_weights": pl_weights,
            "model_weights_sem_critica": pl_weights_p,
            "timeline_2027": pl_timeline_2027,
            "schools": pl_rows,
        },
    }

    print("[5/5] Salvando data/forecast_2027.json e data/forecast_2027.js...")
    OUT_JSON.write_text(json.dumps(out_payload, ensure_ascii=False, indent=2), encoding="utf-8")
    OUT_JS.write_text("window.FORECAST_2027 = " + json.dumps(out_payload, ensure_ascii=False, separators=(",", ":")) + ";\n", encoding="utf-8")

    print("\n=== RESUMO 2027: WEIGHTED RIDGE V2 vs PLACKETT-LUCE (20.000 SIMS) ===")
    print(f"Soma prob título Ridge: {sum(r['prob_campea'] for r in forecast_rows):.2f}% | Plackett-Luce: {sum(r['prob_campea'] for r in pl_rows):.2f}%")
    pl_by_sl = {r["school_slug"]: r for r in pl_rows}
    for r in forecast_rows:
        pr = pl_by_sl[r["school_slug"]]
        print(
            f"  {r['school']:38s} | Ridge #{r['rank_projetado']:2d} ({r['prob_campea']:5.1f}%) | "
            f"PL #{pr['rank_projetado']:2d} ({pr['prob_campea']:5.1f}%) | Diff {pr['prob_campea'] - r['prob_campea']:+5.1f} pp"
        )
    print(f"\nConcluído em {time.time() - t0:.1f}s")


if __name__ == "__main__":
    main()
