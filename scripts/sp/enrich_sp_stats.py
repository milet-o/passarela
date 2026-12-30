#!/usr/bin/env python3
"""
Enriquecimento completo da base do Carnaval de São Paulo (data/sp/sambas.json).

Etapas:
  1. Limpa ruídos de letra/sinopse ("Não há conteúdo", JS inline) e normaliza nomes/grupos.
  2. Coleta e parseia notas por quesito da Wikipédia PT-BR (1966-2026, foco GE 2005-2026)
     usando as mesmas 9 chaves do RJ: bateria, samba, enredo, harmonia, evolucao,
     alegorias, fantasias, comissao, mspb.
  3. Extrai premiações (Troféu Nota 10, Prêmio SRzd SP, Estrela do Carnaval SP).
  4. Aplica tabela-verdade data/sp/audit_champions_ge.json para Grupo Especial (1968-2026).
  5. Coleta URLs de logos oficiais 2027 da Liga-SP (ligasp.com.br).
  6. Calcula métricas estatísticas derivadas no mesmo contrato de data/sambas.json (RJ).
  7. Exporta: data/sp/sambas.json, data/sp/sambas.js, data/sp/sambas_letras.json,
     data/sp/sambas.csv, data/sp/school_logos.json.
"""

from __future__ import annotations

import csv
import datetime as dt
import html as html_lib
import json
import re
import time
import unicodedata
from collections import Counter, defaultdict
from pathlib import Path
from typing import Any

import requests

BASE_DIR = Path(__file__).resolve().parent.parent.parent
CACHE_DIR = BASE_DIR / "scraper_cache" / "sp"
WIKI_CACHE = CACHE_DIR / "wiki"
RAW_IN = CACHE_DIR / "sasp_raw.json"
DATA_DIR = BASE_DIR / "data" / "sp"
CHAMPIONS_PATH = DATA_DIR / "audit_champions_ge.json"

OUT_JSON = DATA_DIR / "sambas.json"
OUT_JS = DATA_DIR / "sambas.js"
OUT_LETRAS = DATA_DIR / "sambas_letras.json"
OUT_CSV = DATA_DIR / "sambas.csv"
OUT_LOGOS = DATA_DIR / "school_logos.json"

WIKI_API = "https://pt.wikipedia.org/w/api.php"
WIKI_HEADERS = {"User-Agent": "PassarelaDados/1.0 (https://passareladados.vercel.app; pesquisa cultural)"}
WEB_HEADERS = {"User-Agent": "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 Chrome/126.0.0.0 Safari/537.36"}

STOPWORDS_PT = {
    "a", "à", "ao", "aos", "as", "às", "com", "como", "da", "das", "de", "dela",
    "dele", "deles", "delas", "do", "dos", "e", "é", "em", "entre", "era",
    "essa", "esse", "esta", "este", "eu", "foi", "há", "já", "lá", "lhe", "lhes",
    "mais", "mas", "me", "meu", "meus", "minha", "minhas", "na", "nas", "nem",
    "no", "nos", "nós", "nossa", "nosso", "nossos", "nossas", "num", "numa",
    "o", "os", "ou", "para", "pela", "pelas", "pelo", "pelos", "por", "pra",
    "pro", "que", "quem", "se", "sem", "ser", "seu", "seus", "só", "sob", "sobre",
    "sou", "sua", "suas", "são", "também", "te", "tem", "ter", "teu", "teus",
    "ti", "tua", "tuas", "tudo", "um", "uma", "umas", "uns", "vai", "vem", "você",
    "até", "cá", "dá", "dão", "ele", "eles", "ela", "elas", "isso", "isto",
    "muito", "muita", "onde", "quando", "qual", "porque", "pois", "então", "assim",
    "aqui", "ali", "aí", "ainda", "sempre", "nunca", "todo", "toda", "todos", "todas",
    "sim", "não", "seja", "fosse", "for",
}

SEMANTIC_FIELDS = {
    "afro": {"africa", "africano", "africana", "negro", "negra", "orixa", "orixas", "exu", "oxala", "xango", "iemanja", "oxum", "ogum", "oxossi", "iansa", "oba", "nana", "omolu", "obaluae", "axe", "terreiro", "candomble", "umbanda", "tambor", "batuque", "atabaque", "zumbi", "quilombo", "palmares", "ancestral", "ancestralidade", "aruanda", "agô", "ago", "sarava", "eparrei", "laroye", "yaba", "nagô", "nago", "ioruba", "bantu"},
    "fe": {"deus", "fe", "cristo", "jesus", "maria", "santa", "santo", "senhor", "cruz", "igreja", "altar", "oracao", "reza", "bencao", "abencoa", "milagre", "ceu", "anjos", "anjo", "biblia", "divino", "sagrado", "sagrada", "procissao", "romaria", "graca", "amem", "aleluia", "espirito"},
    "festa": {"festa", "carnaval", "samba", "folia", "alegria", "bateria", "passarela", "anhembi", "avenida", "desfile", "fantasia", "mascara", "confete", "serpentina", "tamborim", "surdo", "agogo", "cuica", "pandero", "pandeiro", "cavaquinho", "danca", "canto", "cantar", "festejar", "sorriso", "felicidade"},
    "luta": {"luta", "liberdade", "povo", "guerra", "coragem", "forca", "resistencia", "justica", "igualdade", "direito", "grito", "clama", "vencer", "vitoria", "batalha", "revolucao", "historia", "memoria", "esperanca", "futuro", "correntes", "escravidao", "abolicão", "abolicao", "sangue"},
    "natureza": {"terra", "mar", "rio", "agua", "aguas", "sol", "lua", "estrela", "estrelas", "ceu", "vento", "chuva", "flor", "flores", "mata", "floresta", "verde", "natureza", "fauna", "flora", "passaro", "passaros", "beija", "aguia", "ouro", "fogo", "montanha", "amazonia", "oceano"},
    "amor": {"amor", "coracao", "paixao", "saudade", "abraco", "beijo", "carinho", "ternura", "sonho", "sonhos", "encanto", "magia", "poesia", "emocao", "alma", "sentimento", "eterno", "eterna", "vida", "esperanca", "querido", "querida"},
}

GENERIC_SCHOOL_WORDS = {
    "unidos", "academicos", "escola", "samba", "gremio", "recreativo", "cultural",
    "associacao", "bloco", "independente", "independentes", "uniao", "imperio",
    "mocidade", "estacao", "primeira", "paraiso", "grande", "alegria", "vila",
    "parque", "jardim", "morro", "sao", "paulo", "nossa", "senhora", "santa",
    "santo", "verde", "rosa", "azul", "branco", "ouro", "prata", "real", "imperial",
    "zona", "sul", "norte", "leste", "oeste",
}

# Mapping SP school aliases (from Wikipedia) to canonical SASP slug
SP_WIKI_ALIASES = {
    "vai-vai": "vai-vai",
    "vai vai": "vai-vai",
    "mocidade alegre": "mocidade-alegre",
    "mocidade": "mocidade-alegre",
    "rosas de ouro": "rosas-de-ouro",
    "rosas": "rosas-de-ouro",
    "mancha verde": "mancha-verde",
    "mancha": "mancha-verde",
    "gavioes da fiel": "gavioes-da-fiel",
    "gavioes": "gavioes-da-fiel",
    "academicos do tatuape": "academicos-do-tatuape",
    "tatuape": "academicos-do-tatuape",
    "imperio de casa verde": "imperio-de-casa-verde",
    "imperio": "imperio-de-casa-verde",
    "nene de vila matilde": "nene-de-vila-matilde",
    "nene": "nene-de-vila-matilde",
    "camisa verde e branco": "camisa-verde-e-branco",
    "camisa": "camisa-verde-e-branco",
    "camisa verde": "camisa-verde-e-branco",
    "aguia de ouro": "aguia-de-ouro",
    "aguia": "aguia-de-ouro",
    "dragoes da real": "dragoes-da-real",
    "dragoes": "dragoes-da-real",
    "tom maior": "tom-maior",
    "unidos de vila maria": "unidos-de-vila-maria",
    "vila maria": "unidos-de-vila-maria",
    "barroca zona sul": "barroca-zona-sul",
    "barroca": "barroca-zona-sul",
    "estrela do terceiro milenio": "estrela-do-terceiro-milenio",
    "terceiro milenio": "estrela-do-terceiro-milenio",
    "milenio": "estrela-do-terceiro-milenio",
    "colorado do bras": "colorado-do-bras",
    "colorado": "colorado-do-bras",
    "academicos do tucuruvi": "academicos-do-tucuruvi",
    "tucuruvi": "academicos-do-tucuruvi",
    "mocidade unida da mooca": "mocidade-unida-da-mooca",
    "mooca": "mocidade-unida-da-mooca",
    "independente tricolor": "independente-tricolor",
    "independente": "independente-tricolor",
    "unidos do peruche": "unidos-do-peruche",
    "peruche": "unidos-do-peruche",
    "x-9 paulistana": "x-9-paulistana",
    "x-9": "x-9-paulistana",
    "x9": "x-9-paulistana",
    "perola negra": "perola-negra",
    "perola": "perola-negra",
    "leandro de itaquera": "leandro-de-itaquera",
    "leandro": "leandro-de-itaquera",
    "dom bosco de itaquera": "dom-bosco-de-itaquera",
    "dom bosco": "dom-bosco-de-itaquera",
    "morro da casa verde": "morro-da-casa-verde",
    "imperador do ipiranga": "imperador-do-ipiranga",
    "imperador": "imperador-do-ipiranga",
    "imperatriz da pauliceia": "imperatriz-da-pauliceia",
    "brinco da marquesa": "brinco-da-marquesa",
    "camisa 12": "camisa-12",
    "primeira da cidade lider": "primeira-da-cidade-lider",
    "unidos de santa barbara": "unidos-de-santa-barbara",
    "torcida jovem": "torcida-jovem",
    "nenê de vila matilde": "nene-de-vila-matilde",
}

QUESITO_PATTERNS = [
    ("mspb", r"mestre[\-\s]*sala|porta[\-\s]*bandeira|ms\s*/?\s*pb|casal"),
    ("comissao", r"comiss[aã]o\s*de\s*frente|\bcf\b"),
    ("alegorias", r"alegoria"),
    ("fantasias", r"fantasia"),
    ("samba", r"samba[\-\s]*enredo|\bsamba\b"),
    ("enredo", r"\benredo\b"),
    ("bateria", r"\bbateria\b"),
    ("harmonia", r"\bharmonia\b"),
    ("evolucao", r"\bevolu[cç][aã]o\b"),
]


def strip_accents(s: str) -> str:
    return "".join(
        ch for ch in unicodedata.normalize("NFKD", str(s or "")) if not unicodedata.combining(ch)
    )


def slugify(s: str) -> str:
    t = strip_accents(s).lower()
    t = re.sub(r"[^a-z0-9]+", "-", t).strip("-")
    return re.sub(r"-{2,}", "-", t)


CANONICAL_SP_SCHOOLS = {
    "g-gavioes-da-fiel-torcida": ("Gaviões da Fiel", "gavioes-da-fiel"),
    "gavioes-da-fiel-torcida": ("Gaviões da Fiel", "gavioes-da-fiel"),
    "mocidade-camisa-verde-e-branco": ("Camisa Verde e Branco", "camisa-verde-e-branco"),
    "s-barroca-zona-sul": ("Barroca Zona Sul", "barroca-zona-sul"),
    "s-rosas-de-ouro": ("Rosas de Ouro", "rosas-de-ouro"),
}


def clean_extra_prefix(name: str) -> str:
    s = re.sub(
        r"^(?:[A-Z]\.){2,7}\s*",
        "",
        name.strip(),
        flags=re.I,
    ).strip()
    s = re.sub(r"^[GS]\.\s+", "", s, flags=re.I).strip()
    return s or name


def clean_letra_text(letra: str) -> str:
    if not letra:
        return ""
    low = strip_accents(letra).lower().strip()
    if "nao ha conteudo para este topico" in low or "nao consta" in low or len(low) < 40:
        return ""
    # Strip trailing boilerplate
    letra = re.sub(r"\s*function\s+right\s*\(.*$", "", letra, flags=re.S | re.I).strip()
    return letra if len(letra) >= 40 else ""


def clean_sinopse_text(sinopse: str) -> str:
    if not sinopse:
        return ""
    s = sinopse
    # Remove SASP inline JS block (function right(e){...})
    s = re.sub(r"function\s+right\s*\([^)]*\)\s*\{.*?\}", "", s, flags=re.S | re.I)
    s = re.sub(r"document\.on\w+\s*=[^;\n]+;?", "", s, flags=re.I)
    s = re.sub(r"if\s*\(navigator\.appName[^}]+}", "", s, flags=re.S | re.I)
    s = re.sub(r"www\.sasp\.com\.br[^\n]*", "", s, flags=re.I)
    s = re.sub(r"^O\s+Gr[eê]mio\s+Recreativo\s*", "", s.strip(), flags=re.I)
    s = re.sub(r"Autores?:\s*[^\n]+", "", s, flags=re.I)
    s = re.sub(r"\n{3,}", "\n\n", s).strip()
    low = strip_accents(s).lower()
    if "nao ha conteudo para este topico" in low or "nao consta" in low or len(low) < 60:
        return ""
    return s


def map_quesito_key(header_txt: str) -> str | None:
    h = strip_accents(re.sub(r"<[^>]+>", " ", header_txt)).lower().strip()
    h = re.sub(r"\[\[[^|\]]+\|([^\]]+)\]\]", r"\1", h)
    h = re.sub(r"\[\[([^\]]+)\]\]", r"\1", h)
    for key, pat in QUESITO_PATTERNS:
        if re.search(pat, h):
            return key
    return None


def fetch_wiki_year(yr: int) -> str:
    WIKI_CACHE.mkdir(parents=True, exist_ok=True)
    cp = WIKI_CACHE / f"{yr}.txt"
    if cp.exists():
        return cp.read_text(encoding="utf-8", errors="replace")
    time.sleep(0.15)
    try:
        r = requests.get(
            WIKI_API,
            params={
                "action": "parse",
                "page": f"Resultados do Carnaval de São Paulo em {yr}",
                "prop": "wikitext",
                "format": "json",
            },
            headers=WIKI_HEADERS,
            timeout=20,
        )
        if r.status_code != 200:
            cp.write_text("", encoding="utf-8")
            return ""
        wt = r.json().get("parse", {}).get("wikitext", {}).get("*", "")
        cp.write_text(wt, encoding="utf-8")
        return wt
    except Exception:
        return ""


def parse_wiki_notas_for_year(wt: str, yr: int, school_slugs_known: set[str]) -> dict[str, dict[str, Any]]:
    """Returns dict[school_slug, {notas_quesitos, nota_samba, gabaritou_samba, pontos_wiki, premios}]."""
    if not wt:
        return {}
    out: dict[str, dict[str, Any]] = {}

    # Focus on Grupo Especial section (up to next top-level grupo section like Acesso)
    ge_m = re.search(r"==\s*Grupo\s+Especial\s*==", wt, re.I)
    if ge_m:
        next_grp = re.search(r"\n==\s*(?:Grupo\s+de\s+Acesso|Acesso|Grupo\s+1|Grupo\s+2|UESP|Blocos)", wt[ge_m.end():], re.I)
        ge_sec = wt[ge_m.end():ge_m.end() + next_grp.start()] if next_grp else wt[ge_m.end():]
    else:
        ge_sec = wt

    # Find tables inside ge_sec that contain quesitos
    pos = 0
    while True:
        st = ge_sec.find("{|", pos)
        if st == -1:
            break
        en = ge_sec.find("|}", st + 2)
        if en == -1:
            break
        tbl = ge_sec[st:en + 2]
        pos = en + 2

        if not (("bateria" in tbl.lower()) and ("enredo" in tbl.lower()) and ("alegoria" in tbl.lower())):
            continue

        # Parse header row to map column ranges -> quesito keys
        # Accept both `!` headers (2004-2014, 2020-2026) and `|` headers (2017-2019)
        rows = tbl.split("|-")
        if len(rows) < 3:
            continue
        col_quesito: list[str | None] = []
        hdr_parsed = False
        hdr_row_idx = -1
        for r_idx, rchunk in enumerate(rows[:4]):
            hlines = [
                ln.strip()
                for ln in rchunk.splitlines()
                if ln.strip().startswith("!") or (ln.strip().startswith("|") and "colspan" in ln.lower())
            ]
            if not hlines:
                continue
            temp_cols: list[tuple[str | None, int]] = []
            for hl in hlines:
                sep = "!!" if hl.startswith("!") else "||"
                for part in hl[1:].split(sep):
                    cs = 1
                    m_cs = re.search(r"colspan\s*=\s*\"?(\d+)\"?", part, re.I)
                    if m_cs:
                        cs = int(m_cs.group(1))
                    qkey = map_quesito_key(part)
                    temp_cols.append((qkey, cs))
            q_hits = sum(1 for qk, _ in temp_cols if qk is not None)
            if q_hits >= 6:
                for qk, cs in temp_cols:
                    for _ in range(cs):
                        col_quesito.append(qk)
                hdr_parsed = True
                hdr_row_idx = r_idx
                break
        if not hdr_parsed:
            continue

        # Skip the first column (school name)
        q_cols = [c for c in col_quesito if c is not None]
        if len(q_cols) < 9:
            continue

        # Detect which rows are schools (skip header rows)
        for rchunk in rows[hdr_row_idx + 1:]:
            if "colspan=\"4\"" in rchunk.lower() or "colspan=4" in rchunk.lower():
                continue
            lines = [ln.strip() for ln in rchunk.splitlines() if ln.strip() and not ln.strip().startswith("!") and not ln.strip().startswith("|}")]
            if not lines:
                continue
            # Flatten cells
            cells: list[str] = []
            for ln in lines:
                if ln.startswith("|"):
                    for p in ln[1:].split("||"):
                        cells.append(p.strip())
                elif cells:
                    cells[-1] += " " + ln
            if len(cells) < 10:
                continue
            # Identify school from first cell
            c0 = cells[0]
            lm = re.search(r"\[\[([^|\]]+)(?:\|([^\]]+))?\]\]", c0)
            raw_school = (lm.group(2) or lm.group(1)) if lm else re.sub(r"<[^>]+>|'{2,}", "", c0)
            raw_school = re.sub(r"\(escola de samba\)", "", raw_school, flags=re.I).strip()
            rs_norm = strip_accents(raw_school).lower().strip()
            slug = SP_WIKI_ALIASES.get(rs_norm) or slugify(raw_school)
            if not slug or slug in {"sexta-feira", "sabado", "domingo", "j1", "j2", "j3", "j4"}:
                continue
            # Fuzzy fallback against known slugs
            if slug not in school_slugs_known:
                matched = None
                for k, v in SP_WIKI_ALIASES.items():
                    if k in rs_norm:
                        matched = v
                        break
                if matched:
                    slug = matched

            # Extract numeric scores per quesito column (ignoring discarded <s>/<del> scores)
            score_cells = cells[1:]
            # Align score_cells with q_cols (handle optional leading empty/color column)
            if len(score_cells) > len(q_cols) + 3:
                score_cells = score_cells[1:]

            by_q_valid: dict[str, list[float]] = defaultdict(list)
            by_q_all: dict[str, list[float]] = defaultdict(list)
            for idx, qk in enumerate(q_cols):
                if idx >= len(score_cells):
                    break
                cell = score_cells[idx]
                is_discarded = bool(re.search(r"<(s|del|strike)\b", cell, re.I))
                # Strip tags and refs to get number
                ct = re.sub(r"<ref[^>]*/>", "", cell)
                ct = re.sub(r"<ref[^>]*>.*?</ref>", "", ct, flags=re.S)
                ct = re.sub(r"<[^>]+>", "", ct).strip()
                nm = re.search(r"\b(10(?:[.,]0+)?|[5-9](?:[.,]\d+)?)\b", ct)
                if nm:
                    val = float(nm.group(1).replace(",", "."))
                    if 0.0 <= val <= 10.0:
                        by_q_all[qk].append(val)
                        if not is_discarded:
                            by_q_valid[qk].append(val)

            notas_q: dict[str, float] = {}
            for qk in ["bateria", "samba", "enredo", "harmonia", "evolucao", "alegorias", "fantasias", "comissao", "mspb"]:
                vals = by_q_valid.get(qk) or by_q_all.get(qk) or []
                if vals:
                    notas_q[qk] = round(sum(vals) / len(vals), 2)

            if len(notas_q) >= 7:
                samba_vals = by_q_valid.get("samba") or by_q_all.get("samba") or []
                gabaritou = bool(samba_vals) and all(v >= 10.0 for v in samba_vals)
                out[slug] = {
                    "notas_quesitos": notas_q,
                    "nota_samba": notas_q.get("samba"),
                    "gabaritou_samba": gabaritou,
                    "notas_source_url": f"https://pt.wikipedia.org/wiki/Resultados_do_Carnaval_de_S%C3%A3o_Paulo_em_{yr}",
                }

    # Parse Premiações section (if present) for critic awards
    pm = re.search(r"===\s*Premia[cç][oõ]es\s*===(.*?)(?:\n==[^=]|$)", ge_sec, re.S | re.I)
    if pm:
        psec = pm.group(1)
        for line in psec.splitlines():
            if not re.match(r"^\*|\|", line.strip()):
                continue
            lclean = re.sub(r"<ref[^>]*/>|<ref[^>]*>.*?</ref>", "", line, flags=re.S)
            lclean = strip_accents(re.sub(r"<[^>]+>", "", lclean)).lower()
            for alias, cslug in SP_WIKI_ALIASES.items():
                if len(alias) >= 5 and re.search(rf"\b{re.escape(alias)}\b", lclean):
                    rec = out.setdefault(cslug, {})
                    prems = rec.setdefault("premios_critica", [])
                    if "samba" in lclean and "samba" not in prems:
                        prems.append("samba")
                        rec["premio_samba"] = True
                    elif ("melhor escola" in lclean or "desfile" in lclean or "melhor desfile" in lclean) and "escola" not in prems:
                        prems.append("escola")
                        rec["premio_escola"] = True
                    else:
                        if "quesito" not in prems:
                            prems.append("quesito")
                    rec["premios_total"] = len(prems)
                    break

    return out


def fetch_ligasp_logos(school_slugs: set[str]) -> dict[str, str]:
    """Extracts official school logo URLs from ligasp.com.br home & 2027 school pages."""
    logos: dict[str, str] = {}
    cache_home = CACHE_DIR / "ligasp_home.html"
    if cache_home.exists() and cache_home.stat().st_size > 1000:
        html_home = cache_home.read_text(encoding="utf-8", errors="replace")
    else:
        try:
            r = requests.get("https://ligasp.com.br/", headers=WEB_HEADERS, timeout=20)
            html_home = r.text if r.status_code == 200 else ""
            if html_home:
                cache_home.write_text(html_home, encoding="utf-8")
        except Exception:
            html_home = ""

    slugs_2027 = sorted(set(re.findall(r"/([a-z0-9-]+)-carnaval-2027", html_home)))
    l27_dir = CACHE_DIR / "ligasp_2027"
    l27_dir.mkdir(parents=True, exist_ok=True)
    for sl in slugs_2027:
        cp = l27_dir / f"{sl}.html"
        if cp.exists() and cp.stat().st_size > 500:
            ht = cp.read_text(encoding="utf-8", errors="replace")
        else:
            try:
                r = requests.get(f"https://ligasp.com.br/{sl}-carnaval-2027", headers=WEB_HEADERS, timeout=15)
                ht = r.text if r.status_code == 200 else ""
                if ht:
                    cp.write_text(ht, encoding="utf-8")
            except Exception:
                ht = ""
        m = re.search(r'"thumbnailUrl"\s*:\s*"([^"]+)"', ht)
        if m:
            cslug = SP_WIKI_ALIASES.get(sl.replace("-", " ")) or sl
            logos[cslug] = m.group(1)
    return logos


def compute_semantic_fields(letra: str) -> dict[str, float]:
    tokens = [strip_accents(t) for t in re.findall(r"[a-zà-öø-ÿ]+", letra.lower())]
    content = [t for t in tokens if t not in STOPWORDS_PT and len(t) >= 3]
    denom = max(1, len(content))
    return {
        k: round((100.0 * sum(1 for t in content if t in kws)) / denom, 2)
        for k, kws in SEMANTIC_FIELDS.items()
    }


def compute_sinopse_overlap(letra: str, sinopse: str) -> float | None:
    if not letra or not sinopse:
        return None
    l_toks = set(strip_accents(t) for t in re.findall(r"[a-zà-öø-ÿ]+", letra.lower()) if t not in STOPWORDS_PT and len(t) >= 4)
    s_toks = set(strip_accents(t) for t in re.findall(r"[a-zà-öø-ÿ]+", sinopse.lower()) if t not in STOPWORDS_PT and len(t) >= 4)
    if not l_toks or not s_toks:
        return None
    return round((100.0 * len(l_toks & s_toks)) / len(l_toks), 1)


def main() -> None:
    DATA_DIR.mkdir(parents=True, exist_ok=True)
    raw = json.loads(RAW_IN.read_text(encoding="utf-8"))
    records: list[dict[str, Any]] = raw["records"]

    champs_gt = json.loads(CHAMPIONS_PATH.read_text(encoding="utf-8"))
    champs_by_year: dict[str, list[str]] = champs_gt["champions_by_year"]

    print(f"[1/5] Limpando {len(records)} registros SASP ...")
    for r in records:
        r["school"] = clean_extra_prefix(r.get("school", ""))
        r["school_slug"] = slugify(r["school"])
        if r["school_slug"] in CANONICAL_SP_SCHOOLS:
            r["school"], r["school_slug"] = CANONICAL_SP_SCHOOLS[r["school_slug"]]
        # Re-normalize tricky legacy group values: "1" in SP post-1990 = Acesso 1 (when not Especial)
        # Keep Especial strictly aligned with champions ground truth
        r["letra"] = clean_letra_text(r.get("letra", ""))
        r["sinopse"] = clean_sinopse_text(r.get("sinopse", ""))
        r["has_sinopse"] = bool(r["sinopse"])
        r["sinopse_words"] = len(re.findall(r"\S+", r["sinopse"])) if r["sinopse"] else 0

    school_slugs_known = set(r["school_slug"] for r in records)

    # Ensure every official champion from 1968-2026 is tagged Grupo Especial + is_campea
    for r in records:
        yr_s = str(r["year"])
        if yr_s in champs_by_year and r["school_slug"] in champs_by_year[yr_s] and not r.get("is_bloco"):
            r["grupo"] = "Grupo Especial"

    # Rebuild unique IDs after slug cleanup
    id_counts: dict[str, int] = {}
    for r in records:
        bid = f"sp:{r['school_slug']}-{r['year']}"
        if bid not in id_counts:
            id_counts[bid] = 1
            r["id"] = bid
        else:
            id_counts[bid] += 1
            r["id"] = f"{bid}-{id_counts[bid]}"

    print("[2/5] Coletando notas por quesito da Wikipédia PT-BR (2004–2026) ...")
    wiki_notas_by_year: dict[int, dict[str, dict[str, Any]]] = {}
    for yr in range(2004, 2027):
        wt = fetch_wiki_year(yr)
        parsed = parse_wiki_notas_for_year(wt, yr, school_slugs_known)
        if parsed:
            wiki_notas_by_year[yr] = parsed
    years_with_notas = sorted(y for y, d in wiki_notas_by_year.items() if any("notas_quesitos" in v for v in d.values()))
    print(f"  -> {len(years_with_notas)} anos com notas por quesito extraídas: {years_with_notas}")

    matched_notas = 0
    matched_premios = 0
    for r in records:
        if r["grupo"] != "Grupo Especial":
            continue
        yd = wiki_notas_by_year.get(r["year"])
        if not yd:
            continue
        wd = yd.get(r["school_slug"])
        if wd:
            if wd.get("notas_quesitos"):
                r["notas_quesitos"] = wd["notas_quesitos"]
                r["nota_samba"] = wd.get("nota_samba")
                r["gabaritou_samba"] = wd.get("gabaritou_samba", False)
                r["notas_source_url"] = wd.get("notas_source_url", "")
                matched_notas += 1
            if wd.get("premios_critica"):
                r["premios_critica"] = wd["premios_critica"]
                r["premio_escola"] = wd.get("premio_escola", False)
                r["premio_samba"] = wd.get("premio_samba", False)
                r["premios_total"] = wd.get("premios_total", 0)
                matched_premios += 1
        r.setdefault("premio_escola", False)
        r.setdefault("premio_samba", False)
        r.setdefault("premios_total", 0)
    print(f"  -> Notas casadas em registros GE: {matched_notas} | Premiações casadas: {matched_premios}")

    print("[3/5] Coletando logos oficiais 2027 da Liga-SP ...")
    ligasp_logos = fetch_ligasp_logos(school_slugs_known)
    # Complement with SASP logo URLs for schools not in Liga-SP 2027
    all_logos = dict(ligasp_logos)
    for r in sorted(records, key=lambda x: x["year"], reverse=True):
        if r.get("logo_url") and r["school_slug"] not in all_logos:
            all_logos[r["school_slug"]] = r["logo_url"]
    OUT_LOGOS.write_text(json.dumps(all_logos, ensure_ascii=False, indent=2), encoding="utf-8")
    print(f"  -> {len(ligasp_logos)} logos Liga-SP 2027 + {len(all_logos) - len(ligasp_logos)} fallbacks SASP = {len(all_logos)} logos.")

    print("[4/5] Calculando métricas estatísticas derivadas (contrato RJ) ...")
    # Group sizes per (year, grupo)
    grp_counts: Counter[tuple[int, str]] = Counter()
    grp_max_pos: dict[tuple[int, str], int] = defaultdict(int)
    for r in records:
        k = (r["year"], r["grupo"])
        grp_counts[k] += 1
        if r.get("posicao") is not None and r["posicao"] > grp_max_pos[k]:
            grp_max_pos[k] = r["posicao"]

    # Sort by (school_slug, year) for continuity flags
    by_school: dict[str, list[dict[str, Any]]] = defaultdict(list)
    for r in records:
        by_school[r["school_slug"]].append(r)

    for slug, s_recs in by_school.items():
        s_recs.sort(key=lambda x: x["year"])
        prev: dict[str, Any] | None = None
        for r in s_recs:
            # Ground truth champion flag for Grupo Especial 1968-2026
            yr_s = str(r["year"])
            if r["grupo"] == "Grupo Especial" and yr_s in champs_by_year:
                r["is_campea"] = r["school_slug"] in champs_by_year[yr_s]
                if r["is_campea"]:
                    r["posicao"] = 1
            else:
                r["is_campea"] = (r.get("posicao") == 1)

            k = (r["year"], r["grupo"])
            tot = max(grp_counts[k], grp_max_pos[k])
            r["total_grupo"] = tot if tot > 0 else None
            pos = r.get("posicao")
            if pos is not None and tot >= 2:
                r["is_podio"] = (pos <= 3)
                r["is_bottom"] = (tot >= 6 and pos >= tot - 1) if r["grupo"] == "Grupo Especial" else (tot >= 6 and pos == tot)
                r["rank_score"] = round(max(0.0, min(100.0, 100.0 * (tot - pos) / (tot - 1))), 2)
                pts_txt = f" · {r['pontos']:.1f} pts".replace(".", ",") if r.get("pontos") is not None else ""
                camp_txt = " · Campeã" if r["is_campea"] else ""
                r["resultado_texto"] = f"{pos}ª de {tot}{camp_txt}{pts_txt}"
            else:
                r["is_podio"] = False
                r["is_bottom"] = False
                r["rank_score"] = None
                r["resultado_texto"] = ""

            # Lexical metrics
            letra = r.get("letra", "")
            toks = re.findall(r"[a-zà-öø-ÿ]+", letra.lower())
            r["word_count"] = len(toks)
            r["vocab_unico"] = len(set(toks))
            r["indice_repeticao"] = round(len(toks) / len(set(toks)), 2) if toks else 0.0
            r["campos"] = compute_semantic_fields(letra) if letra else {}
            r["sinopse_overlap"] = compute_sinopse_overlap(letra, r.get("sinopse", ""))

            comp = r.get("compositores", "")
            if comp:
                parts = [p.strip() for p in re.split(r"[,;/]|\s+e\s+", comp) if p.strip()]
                r["num_compositores"] = len(parts)
            else:
                r["num_compositores"] = 0

            # Auto-citação (school identity word appears in lyrics)
            if letra:
                id_words = [
                    strip_accents(w).lower()
                    for w in re.findall(r"[a-zà-öø-ÿ]+", r["school"])
                    if len(w) >= 4 and strip_accents(w).lower() not in GENERIC_SCHOOL_WORDS
                ]
                l_norm = strip_accents(letra).lower()
                r["auto_citacao"] = any(re.search(rf"\b{re.escape(w)}\b", l_norm) for w in id_words)
            else:
                r["auto_citacao"] = False

            # Continuity flags vs previous year
            if prev and prev["year"] == r["year"] - 1:
                for field, mkey in [
                    ("carnavalesco", "manteve_carnavalesco"),
                    ("interprete", "manteve_interprete"),
                    ("direcao_bateria", "manteve_bateria"),
                    ("casal_mspb", "manteve_casal"),
                ]:
                    a, b = strip_accents(prev.get(field, "")).lower().strip(), strip_accents(r.get(field, "")).lower().strip()
                    r[mkey] = (a == b) if (a and b) else None
                r["subiu_grupo"] = (prev["grupo"] != "Grupo Especial" and r["grupo"] == "Grupo Especial")
                r["defendendo_titulo"] = bool(prev.get("is_campea") and prev["grupo"] == "Grupo Especial" and r["grupo"] == "Grupo Especial")
            else:
                r["manteve_carnavalesco"] = None
                r["manteve_interprete"] = None
                r["manteve_bateria"] = None
                r["manteve_casal"] = None
                r["subiu_grupo"] = False
                r["defendendo_titulo"] = False
            prev = r

    # Re-edition detection (same school + identical normalized lyrics)
    seen_lyrics: dict[tuple[str, str], int] = {}
    for r in sorted(records, key=lambda x: x["year"]):
        lt = strip_accents(r.get("letra", "")).lower()
        lt_key = re.sub(r"[^a-z0-9]", "", lt)[:200]
        if len(lt_key) >= 80:
            key = (r["school_slug"], lt_key)
            if key in seen_lyrics and seen_lyrics[key] != r["year"]:
                r["is_reedicao"] = True
            else:
                r["is_reedicao"] = False
                seen_lyrics[key] = r["year"]
        else:
            r["is_reedicao"] = False

    # School historical mean rank_score & delta_escola
    for slug, s_recs in by_school.items():
        scores = [x["rank_score"] for x in s_recs if x["rank_score"] is not None]
        mean_sc = round(sum(scores) / len(scores), 2) if scores else None
        for r in s_recs:
            r["escola_media_hist"] = mean_sc
            r["delta_escola"] = round(r["rank_score"] - mean_sc, 2) if (r["rank_score"] is not None and mean_sc is not None) else None

    records.sort(key=lambda x: (x["year"], x["grupo"], x["posicao"] or 999, x["school_slug"]))

    meta = {
        "circuit": "sp",
        "generated_at": dt.datetime.now(dt.timezone.utc).isoformat(),
        "total_sambas": len(records),
        "total_schools": len(set(r["school_slug"] for r in records)),
        "total_escolas_samba": len(set(r["school_slug"] for r in records if not r.get("is_bloco"))),
        "ranked_sambas": sum(1 for r in records if r["rank_score"] is not None),
        "champions_count": sum(1 for r in records if r["is_campea"]),
        "min_year": min(r["year"] for r in records),
        "max_year": max(r["year"] for r in records),
        "sources": {
            "SASP / Carnaval Paulistano": len(records),
            "Wikipedia PT-BR (notas)": matched_notas,
        },
        "with_letra": sum(1 for r in records if r.get("letra")),
        "with_sinopse": sum(1 for r in records if r.get("has_sinopse")),
        "with_desfile_order": sum(1 for r in records if r.get("ordem_desfile") is not None),
        "with_carnavalesco": sum(1 for r in records if r.get("carnavalesco")),
        "with_interprete": sum(1 for r in records if r.get("interprete")),
        "with_notas_quesitos": sum(1 for r in records if r.get("notas_quesitos")),
        "with_audio": sum(1 for r in records if r.get("audio_url")),
    }

    print("[5/5] Gravando arquivos em data/sp/ ...")
    OUT_JSON.write_text(json.dumps({"meta": meta, "sambas": records}, ensure_ascii=False, indent=2), encoding="utf-8")

    # Split lightweight JS + separate lyrics JSON (same pattern as RJ)
    slim = [{k: v for k, v in r.items() if k not in ("letra", "sinopse")} for r in records]
    letras_map = {r["id"]: r["letra"] for r in records if r.get("letra")}
    OUT_JS.write_text(
        "window.PASSARELA_SP_DB = " + json.dumps({"meta": meta, "sambas": slim}, ensure_ascii=False, separators=(",", ":")) + ";",
        encoding="utf-8",
    )
    OUT_LETRAS.write_text(json.dumps(letras_map, ensure_ascii=False, separators=(",", ":")), encoding="utf-8")

    csv_cols = [
        "id", "year", "grupo", "is_bloco", "school", "school_slug", "enredo",
        "posicao", "total_grupo", "pontos", "is_campea", "rank_score", "dia_desfile",
        "ordem_desfile", "carnavalesco", "interprete", "direcao_bateria", "casal_mspb",
        "presidente", "compositores", "word_count", "vocab_unico", "has_sinopse",
        "nota_samba", "gabaritou_samba", "audio_url",
    ]
    with OUT_CSV.open("w", encoding="utf-8-sig", newline="") as f:
        w = csv.DictWriter(f, fieldnames=csv_cols, extrasaction="ignore")
        w.writeheader()
        for r in records:
            w.writerow(r)

    print(f"\nCONCLUÍDO! meta = {json.dumps(meta, ensure_ascii=False, indent=2)}")


if __name__ == "__main__":
    main()
