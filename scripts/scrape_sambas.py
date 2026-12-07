#!/usr/bin/env python3
"""
Coletor, parser, normalizador e mesclador de letras de sambas-enredo das
escolas de samba do Rio de Janeiro (1932-2026).

Fontes:
  1. Galeria do Samba (https://www.galeriadosamba.com.br)
  2. Sambario (https://www.sambariocarnaval.com)

Gera:
  - data/sambas.json
  - data/sambas.js
  - data/sambas.csv
"""

from __future__ import annotations

import csv
import datetime as dt
import html
import json
import os
import re
import threading
import time
import unicodedata
from concurrent.futures import ThreadPoolExecutor, as_completed
from pathlib import Path
from typing import Any

import requests
from bs4 import BeautifulSoup

BASE_DIR = Path(__file__).resolve().parent.parent
CACHE_DIR = BASE_DIR / "scraper_cache"
DATA_DIR = BASE_DIR / "data"

HEADERS = {
    "User-Agent": (
        "Mozilla/5.0 (Windows NT 10.0; Win64; x64) "
        "AppleWebKit/537.36 (KHTML, like Gecko) Chrome/126.0.0.0 Safari/537.36"
    ),
    "Accept-Language": "pt-BR,pt;q=0.9,en;q=0.8",
}

MAX_WORKERS = 12
REQUEST_TIMEOUT = 25
MIN_YEAR = 1928
MAX_YEAR = 2026

GALERIA_GROUPS = [
    ("grupo-especial", "Grupo Especial"),
    ("grupo-a", "Série Ouro / Acesso"),
    ("grupo-d", "Série Prata"),
    ("grupo-e", "Série Bronze"),
    ("grupo-f", "Grupo de Avaliação / Outros"),
    ("inativas-ou-extintas", "Inativas / Extintas"),
]

SAMBARIO_INDEX_PAGES = [
    ("sambas2024especial", 2024, "Grupo Especial"),
    ("sambas2024serieouro", 2024, "Série Ouro / Acesso"),
    ("sambas2025especial", 2025, "Grupo Especial"),
    ("sambas2025serieouro", 2025, "Série Ouro / Acesso"),
    ("sambas2026", 2026, "Grupo Especial"),
    ("sambas2026acesso", 2026, "Série Ouro / Acesso"),
]

# Mapeamento explícito de slugs/prefixos do Sambario para o slug canônico da Galeria do Samba
SAMBARIO_TO_GALERIA_SLUG = {
    # Slugs de páginas de escolas no Sambario
    "acadniteroi": "academicos-de-niteroi",
    "mocidadevicente": "mocidade-unida-de-vicente-de-carvalho",
    "vigario": "academicos-de-vigario-geral",
    "tuiuti": "paraiso-do-tuiuti",
    "dende": "academicos-do-dende",
    "portela": "portela",
    "sossego": "academicos-do-sossego",
    "portodapedra": "unidos-do-porto-da-pedra",
    "alegria": "alegria-da-zona-sul",
    "renascer": "renascer-de-jacarepagua",
    "arranco": "arranco",
    "rocinha": "academicos-da-rocinha",
    "cascadura": "arrastao-de-cascadura",
    "salgueiro": "academicos-do-salgueiro",
    "beijaflor": "beija-flor-de-nilopolis",
    "santacruz": "academicos-de-santa-cruz",
    "boi": "boi-da-ilha-do-governador",
    "saoclemente": "sao-clemente",
    "botafogo": "botafogo-samba-clube",
    "serenocg": "sereno-de-campo-grande",
    "caprichosos": "caprichosos-de-pilares",
    "tradicao": "tradicao",
    "cubango": "academicos-do-cubango",
    "uniaodailha": "uniao-da-ilha-do-governador",
    "dificil": "dificil-e-o-nome",
    "jacarepagua": "uniao-de-jacarepagua",
    "emcimadahora": "em-cima-da-hora",
    "marica": "uniao-de-marica",
    "engenho": "academicos-do-engenho-da-rainha",
    "amarelinho": "uniao-do-parque-acari",
    "estacio": "estacio-de-sa",
    "curicica": "uniao-do-parque-curicica",
    "flordamina": "flor-da-mina-do-andarai",
    "unidosdaponte": "unidos-da-ponte",
    "granderio": "academicos-do-grande-rio",
    "santatereza": "unidos-da-vila-santa-tereza",
    "imperatriz": "imperatriz-leopoldinense",
    "unidostijuca": "unidos-da-tijuca",
    "imperiotijuca": "imperio-da-tijuca",
    "bangu": "unidos-de-bangu",
    "imperioserrano": "imperio-serrano",
    "lucas": "unidos-de-lucas",
    "independente": "independente-da-praca-da-bandeira",
    "miguel": "unidos-de-padre-miguel",
    "inocentes": "inocentes-de-belford-roxo",
    "cabucu": "unidos-do-cabucu",
    "jacarezinho": "unidos-do-jacarezinho",
    "vilaisabel": "unidos-de-vila-isabel",
    "leao": "leao-de-nova-iguacu",
    "villarica": "unidos-da-villa-rica",
    "lins": "lins-imperial",
    "viradouro": "unidos-do-viradouro",
    "mangueira": "estacao-primeira-de-mangueira",
    "vizinha": "vizinha-faladeira",
    "mocidade": "mocidade-independente-de-padre-miguel",
    "canarios": "canarios-das-laranjeiras",
    "cordovil": "independentes-de-cordovil",
    "favo": "favo-de-acari",
    "mocidadeunida": "mocidade-unida-de-jacarepagua",
    "folioes": "folioes-de-botafogo",
    "tupi": "tupy-de-bras-de-pina",
    "maranga": "imperio-do-maranga",
    # Prefixos curtos das páginas individuais de 2024-2026
    "beija": "beija-flor-de-nilopolis",
    "niteroi": "academicos-de-niteroi",
    "tijuca": "unidos-da-tijuca",
    "vila": "unidos-de-vila-isabel",
    "porto": "unidos-do-porto-da-pedra",
    "acari": "uniao-do-parque-acari",
    "ilha": "uniao-da-ilha-do-governador",
    "imperio": "imperio-serrano",
    "imperiodatijuca": "imperio-da-tijuca",
    "ponte": "unidos-da-ponte",
    "sereno": "sereno-de-campo-grande",
}

SAMBARIO_MENU_SLUGS = {
    "arquivo", "carloscolunas", "carnavalescos", "claudiocolunas", "colunasantigas",
    "comentarios", "denisecolunas", "discografia", "download3", "editorial123",
    "editorialcolunas", "enciclopedia", "equipe", "escolas", "fotosdesfiles",
    "historiacolunas", "interpretes", "joaocolunas", "liesv", "luizcolunas",
    "marcelocolunas", "olhar", "olhar23", "olhar24", "olhar25", "ordem",
    "ostelinocolunas", "passarelacolunas", "paulista69", "peruche2021",
    "quesitocolunas", "resultados", "rixxa61", "rixxa80", "rixxacolunas",
    "sambacolunas", "sambas", "sambinhacolunas", "variedades", "outrasescolas",
    "quadra",
}

_thread_local = threading.local()


def get_session() -> requests.Session:
    if not hasattr(_thread_local, "session"):
        s = requests.Session()
        s.headers.update(HEADERS)
        _thread_local.session = s
    return _thread_local.session


def decode_html_bytes(raw: bytes) -> str:
    """Decodifica HTML tentando UTF-8 primeiro (corrige headers ISO-8859-1 mentirosos)."""
    try:
        return raw.decode("utf-8")
    except UnicodeDecodeError:
        return raw.decode("iso-8859-1", errors="replace")


def fetch_cached(url: str, cache_path: Path, retries: int = 4) -> str:
    if cache_path.exists() and cache_path.stat().st_size > 200:
        return cache_path.read_text(encoding="utf-8", errors="replace")

    cache_path.parent.mkdir(parents=True, exist_ok=True)
    last_err: Exception | None = None
    for attempt in range(retries):
        try:
            resp = get_session().get(url, timeout=REQUEST_TIMEOUT)
            if resp.status_code == 404:
                return ""
            if resp.status_code in (429, 500, 502, 503, 504):
                raise RuntimeError(f"HTTP {resp.status_code}")
            resp.raise_for_status()
            text = decode_html_bytes(resp.content)
            cache_path.write_text(text, encoding="utf-8")
            return text
        except Exception as exc:
            last_err = exc
            time.sleep(0.8 * (2 ** attempt))
    raise RuntimeError(f"Falha ao baixar {url}: {last_err}")


def strip_accents(s: str) -> str:
    nfkd = unicodedata.normalize("NFKD", s)
    return "".join(ch for ch in nfkd if not unicodedata.combining(ch))


def norm_key(s: str) -> str:
    s = strip_accents(s or "").lower()
    s = re.sub(r"\bg\.?r\.?e\.?s\.?\b", " ", s)
    s = re.sub(r"[^a-z0-9]+", " ", s)
    return re.sub(r"\s+", " ", s).strip()


def html_fragment_to_lines(fragment: str) -> list[str]:
    """Converte um fragmento HTML preservando quebras reais de <br>, <p>, <div>, <li>, <tr>."""
    # Remove scripts, styles, audio, ins
    frag = re.sub(r"<(script|style|audio|ins|noscript)[^>]*>.*?</\1>", " ", fragment, flags=re.S | re.I)
    # Normaliza tags de quebra de linha / bloco em \n
    frag = re.sub(r"<br\s*/?>", "\n", frag, flags=re.I)
    frag = re.sub(r"</?(?:p|div|li|tr|h[1-6]|blockquote|section|article)\b[^>]*>", "\n", frag, flags=re.I)
    # Remove as demais tags inline sem inserir quebras de linha
    frag = re.sub(r"<[^>]+>", " ", frag)
    frag = html.unescape(frag)
    frag = frag.replace("\xa0", " ").replace("\r", "\n")

    out: list[str] = []
    for raw_line in frag.split("\n"):
        line = re.sub(r"[ \t]+", " ", raw_line).strip()
        # Colapsa espaços antes de pontuação comum em quebras inline
        line = re.sub(r"\s+([,.;:!?])", r"\1", line)
        out.append(line)
    return out


def clean_lyric_lines(lines: list[str]) -> str:
    """Limpa cabeçalhos/rodapés residuais e colapsa linhas vazias múltiplas."""
    # Remove linhas vazias no início e fim
    while lines and not lines[0]:
        lines.pop(0)
    while lines and not lines[-1]:
        lines.pop()

    cleaned: list[str] = []
    blank_run = 0
    for line in lines:
        low = line.lower()
        if any(
            marker in low
            for marker in [
                "publicidade",
                "adsbygoogle",
                "outras páginas",
                "outras paginas",
                "galeria do samba",
                "direitos reservados",
                "voltar à seção",
                "voltar a secao",
                "voltar ao topo",
                "sinopse do enredo",
            ]
        ):
            break
        if not line:
            blank_run += 1
            if blank_run <= 1 and cleaned:
                cleaned.append("")
        else:
            blank_run = 0
            cleaned.append(line)

    while cleaned and not cleaned[-1]:
        cleaned.pop()
    return "\n".join(cleaned).strip()


def is_valid_lyric(lyric: str) -> bool:
    if not lyric or len(lyric) < 35:
        return False
    non_empty = [l for l in lyric.splitlines() if l.strip()]
    if len(non_empty) < 2:
        return False
    low = strip_accents(lyric).lower()
    placeholders = [
        "letra nao disponivel",
        "sem letra",
        "em breve",
        "aguarde",
        "nao informado",
        "indisponivel",
    ]
    if len(lyric) < 120 and any(p in low for p in placeholders):
        return False
    # Checa se tem palavras suficientes
    words = re.findall(r"[a-zA-ZÀ-ÖØ-öø-ÿ]+", lyric)
    return len(words) >= 8


def normalize_grupo(raw_text: str, fallback_group: str = "") -> str:
    src = strip_accents(f"{raw_text} {fallback_group}").lower()
    if any(k in src for k in ["grupo especial", "liesa", "1º grupo", "1o grupo", "grupo 1", "supercampeonato", "desfile principal", "grupo a (1"]):
        # Cuidado: "Grupo A (atual Série Ouro)" após 1995 é acesso, antes de 1995 Grupo 1A era principal
        if "grupo especial" in src or "liesa" in src:
            return "Grupo Especial"
    if any(k in src for k in ["serie ouro", "grupo de acesso a", "serie a", "grupo a", "acesso a", "2º grupo", "2o grupo", "grupo 2"]):
        return "Série Ouro / Acesso"
    if any(k in src for k in ["serie prata", "grupo b", "acesso b", "serie b", "grupo c", "grupo d"]):
        return "Série Prata"
    if any(k in src for k in ["serie bronze", "grupo e", "grupo 3", "3º grupo"]):
        return "Série Bronze"
    if any(k in src for k in ["avaliacao", "grupo f", "inativas", "extintas", "intendente"]):
        return "Grupo de Avaliação / Outros"
    if "grupo 1" in src or "1a" in src or "primeiro grupo" in src:
        return "Grupo Especial"
    if fallback_group in ("Grupo Especial", "Série Ouro / Acesso", "Série Prata", "Série Bronze"):
        return fallback_group
    return "Grupo de Avaliação / Outros"


def strip_musical_markers(lyric: str) -> str:
    clean = re.sub(
        r"\(\s*(?:bis|2x|3x|4x|refr[aã]o|coro|repete(?:\s+\d+x)?)\s*\)|\[\s*(?:bis|2x|3x|refr[aã]o|coro|repete(?:\s+\d+x)?)\s*\]",
        " ",
        lyric,
        flags=re.I,
    )
    clean = re.sub(r"\)\s*bis\b|\bbis\s*$", " ", clean, flags=re.I | re.M)
    return clean


def extract_words_count(lyric: str) -> int:
    clean = strip_musical_markers(lyric)
    return len(re.findall(r"[a-zA-ZÀ-ÖØ-öø-ÿ]+", clean))


# ---------------------------------------------------------------------------
# FONTE 1: GALERIA DO SAMBA
# ---------------------------------------------------------------------------

def collect_galeria_schools() -> dict[str, dict[str, str]]:
    schools: dict[str, dict[str, str]] = {}
    for grp_slug, grp_label in GALERIA_GROUPS:
        url = f"https://www.galeriadosamba.com.br/escolas-de-samba/{grp_slug}/"
        html_text = fetch_cached(url, CACHE_DIR / "galeria_groups" / f"{grp_slug}.html")
        soup = BeautifulSoup(html_text, "html.parser")
        for a in soup.find_all("a", href=True):
            m = re.search(r"/escolas-de-samba/([a-z0-9-]+)/$", a["href"])
            if not m:
                continue
            slug = m.group(1)
            if slug.startswith("grupo-") or slug in ("inativas-ou-extintas", "outras"):
                continue
            name = re.sub(r"\s+", " ", a.get_text()).strip()
            if not name or name.lower() in ("principal", "carnavais", "premiações", "notícias", "galerias"):
                continue
            if slug not in schools:
                schools[slug] = {"slug": slug, "name": name, "group_hint": grp_label}
    return schools


def collect_galeria_carnival_items(schools: dict[str, dict[str, str]]) -> list[dict[str, Any]]:
    items: list[dict[str, Any]] = []

    def process_school(slug: str) -> list[dict[str, Any]]:
        url = f"https://www.galeriadosamba.com.br/escolas-de-samba/{slug}/carnavais/"
        html_text = fetch_cached(url, CACHE_DIR / "galeria_carnavais" / f"{slug}.html")
        if not html_text:
            return []
        found: list[dict[str, Any]] = []
        # Cada linha <tr> contém ano, link para /{slug}/{year}/ e badge >L< quando há letra
        for row in re.findall(r"<tr\b[^>]*>(.*?)</tr>", html_text, flags=re.S | re.I):
            m = re.search(rf"/escolas-de-samba/{re.escape(slug)}/(\d{{4}})/", row)
            if not m:
                continue
            year = int(m.group(1))
            if year < MIN_YEAR or year > MAX_YEAR:
                continue
            if ">L<" not in row:
                continue
            row_txt = re.sub(r"<[^>]+>", " ", row)
            row_txt = html.unescape(re.sub(r"\s+", " ", row_txt)).strip()
            found.append({
                "school_slug": slug,
                "school": schools[slug]["name"],
                "group_hint": schools[slug]["group_hint"],
                "year": year,
                "row_txt": row_txt,
                "url": f"https://www.galeriadosamba.com.br/escolas-de-samba/{slug}/{year}/",
            })
        return found

    with ThreadPoolExecutor(max_workers=MAX_WORKERS) as pool:
        futures = {pool.submit(process_school, slug): slug for slug in schools}
        done = 0
        for fut in as_completed(futures):
            done += 1
            try:
                items.extend(fut.result())
            except Exception as exc:
                print(f"[WARN] Galeria carnavais {futures[fut]}: {exc}")
            if done % 80 == 0:
                print(f"  Galeria /carnavais/: {done}/{len(schools)} escolas verificadas ({len(items)} letras listadas)")
    return items


def strip_leading_metadata_block(lines: list[str], enredo: str, compositores: str, interprete: str) -> tuple[list[str], str, str, str]:
    """Remove blocos de Enredo:/Autores:/Compositores:/Intérprete: que vazaram para o início da letra."""
    # Verifica se há marcador explícito de Autores:/Compositores:/Intérprete: nas primeiras 8 linhas não vazias
    non_empty = [(idx, l) for idx, l in enumerate(lines[:16]) if l]
    header_end_idx = -1
    for pos, (idx, l) in enumerate(non_empty[:8]):
        low = l.lower()
        if re.match(r"^(?:autores?|autor\(es\)|compositores?|int[ée]rpretes?)\s*:", low):
            val = l.split(":", 1)[1].strip()
            j = pos
            # Se o valor estava vazio ou continua na(s) linha(s) seguinte(s) (ex.: "Autores:\nNome1, Nome2...")
            while j + 1 < len(non_empty):
                nxt_idx, nxt_l = non_empty[j + 1]
                nxt_low = nxt_l.lower()
                if re.match(r"^(?:int[ée]rpretes?|coloca[çc][ãa]o|grupo|resultado)\s*:", nxt_low):
                    break
                cur_l = non_empty[j][1]
                if (
                    not val
                    or cur_l.rstrip().endswith((",", " e", "&", ":"))
                    or (j == pos and ("," in nxt_l or " e " in nxt_l) and len(nxt_l) < 150)
                ):
                    val = (val + " " + nxt_l).strip()
                    j += 1
                    idx = nxt_idx
                else:
                    break
            if low.startswith("int") and not interprete:
                interprete = val
            elif not compositores:
                compositores = val
            header_end_idx = max(header_end_idx, idx)

    if header_end_idx != -1:
        lines = lines[header_end_idx + 1 :]
    return lines, enredo, compositores, interprete


def parse_galeria_year_page(item: dict[str, Any]) -> dict[str, Any] | None:
    slug = item["school_slug"]
    year = item["year"]
    url = item["url"]
    html_text = fetch_cached(url, CACHE_DIR / "galeria_anos" / f"{slug}_{year}.html")
    if not html_text:
        return None

    # Localiza bloco SAMBA DE ENREDO
    idx_samba = html_text.find("SAMBA DE ENREDO")
    if idx_samba == -1:
        return None

    # Metadados antes de SAMBA DE ENREDO
    meta_block = html_text[:idx_samba]
    enredo = ""
    m_enr = re.search(
        r'<span[^>]*>\s*enredo\s*</span>\s*(?:<br\s*/?>)?\s*(?:<h\d[^>]*>)?(.*?)(?:</h\d>|<span class="subheader")',
        meta_block,
        flags=re.S | re.I,
    )
    if m_enr:
        enredo = html.unescape(re.sub(r"<[^>]+>", " ", m_enr.group(1)))
        enredo = re.sub(r"\s+", " ", enredo).strip()

    resultado = ""
    m_res = re.search(
        r'<span[^>]*>\s*resultado\s*</span>\s*(?:<br\s*/?>)?(.*?)(?:</small>|<div|<p|<span class="subheader")',
        meta_block,
        flags=re.S | re.I,
    )
    if m_res:
        resultado = html.unescape(re.sub(r"<[^>]+>", " ", m_res.group(1)))
        resultado = re.sub(r"\s+", " ", resultado).strip()

    # Bloco da letra a partir de SAMBA DE ENREDO até o próximo bloco (publicidade / sinopse / outras páginas)
    tail = html_text[idx_samba:]
    end_markers = [
        'class="ad-alert"',
        "adsbygoogle",
        "SINOPSE DO ENREDO",
        "OUTRAS PÁGINAS",
        "OUTRAS P&Aacute;GINAS",
        "© 20",
        "&copy; 20",
    ]
    end_pos = len(tail)
    for marker in end_markers:
        p = tail.find(marker)
        if p != -1 and p < end_pos:
            end_pos = p
    samba_block = tail[:end_pos]

    # Extrair compositores e intérprete dentro do bloco SAMBA DE ENREDO
    compositores = ""
    m_comp = re.search(
        r'<span[^>]*>\s*compositores?\s*</span>\s*(?:<br\s*/?>)?(.*?)(?:<br\s*/?>\s*<span|<div|<p|</p>|<br\s*/?>\s*<br)',
        samba_block,
        flags=re.S | re.I,
    )
    if m_comp:
        compositores = html.unescape(re.sub(r"<[^>]+>", " ", m_comp.group(1)))
        compositores = re.sub(r"\s+", " ", compositores).strip()

    interprete = ""
    m_int = re.search(
        r'<span[^>]*>\s*int[ée]rpretes?\s*</span>\s*(?:<br\s*/?>)?(.*?)(?:<br\s*/?>|<div|<p)',
        samba_block,
        flags=re.S | re.I,
    )
    if m_int:
        interprete = html.unescape(re.sub(r"<[^>]+>", " ", m_int.group(1)))
        interprete = re.sub(r"\s+", " ", interprete).strip()

    # Remover cabeçalho de compositores/intérprete e player <audio> antes de extrair a letra
    lyric_html = samba_block
    # Remove até o final do span de intérprete ou compositores (incluindo o valor após <br>) ou áudio
    cut_patterns = [
        r"</audio>\s*</div>",
        r'<span[^>]*>\s*int[ée]rpretes?\s*</span>\s*(?:<br\s*/?>\s*)*[^<\n]*(?:<br\s*/?>)?',
        r'<span[^>]*>\s*compositores?\s*</span>\s*(?:<br\s*/?>\s*)*[^<\n]*(?:<br\s*/?>)?',
        r"SAMBA DE ENREDO</strong></span></p>",
        r"SAMBA DE ENREDO",
    ]
    cut_pos = 0
    for pat in cut_patterns:
        m_cut = re.search(pat, lyric_html, flags=re.S | re.I)
        if m_cut and m_cut.end() > cut_pos:
            cut_pos = m_cut.end()
    lyric_html = lyric_html[cut_pos:]

    lines = html_fragment_to_lines(lyric_html)
    # Remove qualquer linha residual de metadata (compositores/intérprete) no topo
    comp_norm = norm_key(compositores)
    int_norm = norm_key(interprete)
    while lines and (
        not lines[0]
        or lines[0].lower().startswith("compositor")
        or lines[0].lower().startswith("intérprete")
        or lines[0].lower().startswith("interprete")
        or (comp_norm and norm_key(lines[0]) == comp_norm)
        or (int_norm and norm_key(lines[0]) == int_norm)
    ):
        lines.pop(0)

    lines, enredo, compositores, interprete = strip_leading_metadata_block(lines, enredo, compositores, interprete)
    letra = clean_lyric_lines(lines)
    if not is_valid_lyric(letra):
        return None

    grupo = normalize_grupo(resultado or item["row_txt"], item["group_hint"])
    return {
        "school_slug": slug,
        "school": item["school"],
        "year": year,
        "decade": (year // 10) * 10,
        "grupo": grupo,
        "enredo": enredo or "(Enredo não informado)",
        "compositores": compositores,
        "interprete": interprete,
        "letra": letra,
        "source": "Galeria do Samba",
        "source_url": url,
        "_resultado_raw": resultado,
    }


def scrape_galeria() -> tuple[dict[str, dict[str, str]], list[dict[str, Any]]]:
    print("[1/3] Coletando lista de escolas na Galeria do Samba...")
    schools = collect_galeria_schools()
    print(f"  Encontradas {len(schools)} escolas únicas na Galeria do Samba.")

    print("[2/3] Varrendo páginas /carnavais/ para localizar letras disponíveis...")
    items = collect_galeria_carnival_items(schools)
    print(f"  Total de páginas escola-ano com badge 'L': {len(items)}")

    print("[3/3] Baixando e extraindo letras da Galeria do Samba...")
    records: list[dict[str, Any]] = []
    with ThreadPoolExecutor(max_workers=MAX_WORKERS) as pool:
        futures = {pool.submit(parse_galeria_year_page, it): it for it in items}
        done = 0
        for fut in as_completed(futures):
            done += 1
            try:
                rec = fut.result()
                if rec:
                    records.append(rec)
            except Exception as exc:
                it = futures[fut]
                print(f"[WARN] Galeria {it['school_slug']} {it['year']}: {exc}")
            if done % 300 == 0 or done == len(items):
                print(f"  Galeria letras: {done}/{len(items)} processadas ({len(records)} válidas)")
    return schools, records


# ---------------------------------------------------------------------------
# FONTE 2: SAMBARIO
# ---------------------------------------------------------------------------

def resolve_school(
    sambario_slug: str,
    raw_name: str,
    galeria_schools: dict[str, dict[str, str]],
    name_to_slug: dict[str, str],
) -> tuple[str, str]:
    base_slug = re.sub(r"(19|20)\d{2}.*$", "", sambario_slug).strip("_-")
    if sambario_slug in SAMBARIO_TO_GALERIA_SLUG:
        gs = SAMBARIO_TO_GALERIA_SLUG[sambario_slug]
        if gs in galeria_schools:
            return gs, galeria_schools[gs]["name"]
    if base_slug in SAMBARIO_TO_GALERIA_SLUG:
        gs = SAMBARIO_TO_GALERIA_SLUG[base_slug]
        if gs in galeria_schools:
            return gs, galeria_schools[gs]["name"]
        return gs, raw_name or gs.replace("-", " ").title()

    nk = norm_key(raw_name)
    if nk in name_to_slug:
        gs = name_to_slug[nk]
        return gs, galeria_schools[gs]["name"]

    # Fallback para escola que só existe no Sambario
    clean_slug = re.sub(r"[^a-z0-9]+", "-", strip_accents(raw_name).lower()).strip("-") or base_slug
    return clean_slug, raw_name or clean_slug


def parse_sambario_individual_page(
    slug: str,
    expected_year: int,
    expected_group: str,
    galeria_schools: dict[str, dict[str, str]],
    name_to_slug: dict[str, str],
) -> dict[str, Any] | None:
    url = f"https://www.sambariocarnaval.com/index.php?sambando={slug}"
    html_text = fetch_cached(url, CACHE_DIR / "sambario_ano" / f"{slug}.html")
    if not html_text:
        return None

    # Algumas páginas têm um documento HTML incluído dentro de outro; pega o último <body>
    body_matches = list(re.finditer(r"<body\b[^>]*>(.*?)</body>", html_text, flags=re.S | re.I))
    content_html = body_matches[-1].group(1) if body_matches else html_text

    lines = html_fragment_to_lines(content_html)
    # Mantém apenas linhas não vazias na fase de leitura do cabeçalho para não perder Enredo após muitos <br>
    # Guardamos os índices originais para preservar estrofes na letra
    non_empty_pairs = [(idx, l) for idx, l in enumerate(lines) if l]
    if not non_empty_pairs:
        return None

    # Se não havia <body> separado e sobrou menu no topo, pula até a linha de Enredo/Título
    start_ne = 0
    for k, (_, l) in enumerate(non_empty_pairs):
        if l.lower().startswith("enredo:") or re.search(r"-\s*(?:19|20)\d{2}\s*$", l):
            start_ne = max(0, k - 2)
            break

    # Extrair cabeçalho Escola - Ano, Enredo, Compositores/Autores
    raw_school = ""
    m_t = re.search(r"<title>(.*?)</title>", content_html, flags=re.S | re.I)
    if m_t:
        t_clean = html.unescape(re.sub(r"\s+", " ", m_t.group(1))).strip()
        raw_school = re.sub(r"\s*[-–]\s*(?:19|20)\d{2}.*$", "", t_clean).strip()

    enredo = ""
    compositores = ""
    interprete = ""
    lyric_start = non_empty_pairs[start_ne][0]

    scan_pairs = non_empty_pairs[start_ne : start_ne + 25]
    k = 0
    while k < len(scan_pairs):
        orig_i, l = scan_pairs[k]
        low = l.lower()
        m_title = re.match(r"^(.+?)\s*[-–]\s*((?:19|20)\d{2})\s*$", l)
        if m_title and not raw_school:
            raw_school = m_title.group(1).strip()
            lyric_start = max(lyric_start, orig_i + 1)
            k += 1
            continue
        if low.startswith("enredo:"):
            enredo_parts = [l.split(":", 1)[1].strip()]
            # Junta todas as linhas do enredo até encontrar Compositores:/Autores:/Intérprete:
            while k + 1 < len(scan_pairs):
                nxt_orig_i, nxt_l = scan_pairs[k + 1]
                nxt_low = nxt_l.lower()
                if re.match(r"^(?:compositores?|autor(?:es|\(es\))?|int[ée]rpretes?|puxador(?:es)?)\s*:", nxt_low):
                    break
                # Se não há Compositores depois e já temos texto suficiente + linha em branco separando verso
                if enredo_parts[-1] and (nxt_orig_i - orig_i > 4):
                    break
                enredo_parts.append(nxt_l.strip())
                k += 1
                orig_i = nxt_orig_i
                if len(enredo_parts) >= 6:
                    break
            enredo = " ".join(p for p in enredo_parts if p).strip()
            lyric_start = max(lyric_start, orig_i + 1)
        elif re.match(r"^(?:compositores?|autor(?:es|\(es\))?)\s*:", low):
            compositores = l.split(":", 1)[1].strip()
            while k + 1 < len(scan_pairs):
                nxt_orig_i, nxt_l = scan_pairs[k + 1]
                nxt_low = nxt_l.lower()
                if re.match(r"^(?:int[ée]rpretes?|puxador)", nxt_low):
                    break
                prev_l = scan_pairs[k][1]
                looks_like_names = (
                    not compositores
                    or prev_l.rstrip().endswith((",", " e", "&", ":"))
                    or ("," in nxt_l and len(nxt_l) < 120 and not any(w in nxt_low for w in ["samba", "carnaval", "meu ", "sou ", "vem "]))
                )
                if looks_like_names and (nxt_orig_i - orig_i <= 6):
                    compositores = (compositores + " " + nxt_l).strip()
                    k += 1
                    orig_i = nxt_orig_i
                else:
                    break
            lyric_start = max(lyric_start, orig_i + 1)
        elif re.match(r"^(?:int[ée]rpretes?|puxador(?:es)?)\s*:", low):
            interprete = l.split(":", 1)[1].strip()
            lyric_start = max(lyric_start, orig_i + 1)
        elif enredo or compositores:
            break
        k += 1

    # Garante que não ficou linha do Enredo/Compositores no começo da letra
    while lyric_start < len(lines) and (
        not lines[lyric_start]
        or lines[lyric_start] == enredo
        or re.match(r"^(?:enredo|compositores?|autor(?:es|\(es\))?|int[ée]rpretes?)\s*:", lines[lyric_start].lower())
    ):
        lyric_start += 1

    tail_lines, enredo, compositores, interprete = strip_leading_metadata_block(
        lines[lyric_start:], enredo, compositores, interprete
    )
    letra = clean_lyric_lines(tail_lines)
    if not is_valid_lyric(letra):
        return None

    # Nota de reedição (ex.: vila1993 em sambas2024especial)
    m_orig_yr = re.search(r"(19\d{2}|20\d{2})$", slug)
    if m_orig_yr and int(m_orig_yr.group(1)) != expected_year and enredo:
        enredo = f"{enredo} (Reedição de {m_orig_yr.group(1)})"

    school_slug, school_name = resolve_school(slug, raw_school, galeria_schools, name_to_slug)
    return {
        "school_slug": school_slug,
        "school": school_name,
        "year": expected_year,
        "decade": (expected_year // 10) * 10,
        "grupo": expected_group,
        "enredo": enredo or "(Enredo não informado)",
        "compositores": compositores,
        "interprete": interprete,
        "letra": letra,
        "source": "Sambario",
        "source_url": url,
    }


def collect_sambario_2024_2026(
    galeria_schools: dict[str, dict[str, str]],
    name_to_slug: dict[str, str],
) -> list[dict[str, Any]]:
    tasks: list[tuple[str, int, str]] = []
    seen_pairs: set[tuple[str, int]] = set()
    for page_slug, yr, grp in SAMBARIO_INDEX_PAGES:
        url = f"https://www.sambariocarnaval.com/index.php?sambando={page_slug}"
        html_text = fetch_cached(url, CACHE_DIR / "sambario_index" / f"{page_slug}.html")
        links = sorted(set(re.findall(r'sambando=([a-z0-9_-]+)', html_text, flags=re.I)))
        for l in links:
            low = l.lower()
            if low in SAMBARIO_MENU_SLUGS or low.startswith("sambas20") or low.startswith("esquentas"):
                continue
            if not re.search(r"(19|20)\d{2}", low):
                continue
            if (low, yr) not in seen_pairs:
                seen_pairs.add((low, yr))
                tasks.append((low, yr, grp))

    print(f"  Sambario 2024-2026: {len(tasks)} páginas individuais encontradas.")
    records: list[dict[str, Any]] = []
    with ThreadPoolExecutor(max_workers=MAX_WORKERS) as pool:
        futures = {
            pool.submit(parse_sambario_individual_page, slug, yr, grp, galeria_schools, name_to_slug): (slug, yr)
            for slug, yr, grp in tasks
        }
        for fut in as_completed(futures):
            try:
                rec = fut.result()
                if rec:
                    records.append(rec)
            except Exception as exc:
                print(f"[WARN] Sambario individual {futures[fut]}: {exc}")
    return records


def collect_sambario_school_history(
    galeria_schools: dict[str, dict[str, str]],
    name_to_slug: dict[str, str],
) -> list[dict[str, Any]]:
    school_entries: dict[str, str] = {}
    for page in ("escolas", "outrasescolas"):
        url = f"https://www.sambariocarnaval.com/index.php?sambando={page}"
        html_text = fetch_cached(url, CACHE_DIR / "sambario_index" / f"{page}.html")
        soup = BeautifulSoup(html_text, "html.parser")
        for a in soup.find_all("a", href=True):
            m = re.search(r"sambando=([a-z0-9_-]+)", a["href"], flags=re.I)
            if not m:
                continue
            slug = m.group(1)
            if slug in SAMBARIO_MENU_SLUGS or any(
                k in slug
                for k in [
                    "colunas", "olhar", "sambas", "paulista", "rixxa",
                    "editorial", "esquentas", "peruche",
                ]
            ):
                continue
            txt = re.sub(r"\s+", " ", a.get_text()).strip()
            if txt and slug not in school_entries:
                school_entries[slug] = txt

    print(f"  Sambario histórico: {len(school_entries)} escolas para varredura.")
    records: list[dict[str, Any]] = []

    def process_sc(sc_slug: str, sc_raw_name: str) -> list[dict[str, Any]]:
        url = f"https://www.sambariocarnaval.com/index.php?sambando={sc_slug}"
        html_text = fetch_cached(url, CACHE_DIR / "sambario_escolas" / f"{sc_slug}.html")
        if not html_text:
            return []
        idx = html_text.rfind("SAMBAS-ENREDO")
        if idx == -1:
            return []
        section = html_text[idx:]
        lines = html_fragment_to_lines(section)
        # Remove primeira linha se for o próprio título SAMBAS-ENREDO
        if lines and "SAMBAS-ENREDO" in lines[0].upper():
            lines = lines[1:]

        # Identifica inícios de bloco de ano: linha é um ano (1928-2030) e nas próximas linhas não vazias há Enredo/Autor/Compositor
        year_starts: list[tuple[int, int]] = []
        for i, line in enumerate(lines):
            m_yr = re.match(r"^((?:19|20)\d{2})(?:\s*[-–(].*)?$", line)
            if not m_yr:
                continue
            yr = int(m_yr.group(1))
            if yr < MIN_YEAR or yr > 2030:
                continue
            # Verifica lookahead ignorando linhas vazias (muitos <br> entre ano e Enredo)
            lookahead = [l for l in lines[i + 1 : i + 60] if l]
            if any(re.match(r"^(?:enredo|autor|compositor|int[ée]rprete)\b", la.lower()) for la in lookahead[:3]):
                year_starts.append((i, yr))

        school_slug, school_name = resolve_school(sc_slug, sc_raw_name, galeria_schools, name_to_slug)
        fallback_grp = galeria_schools.get(school_slug, {}).get("group_hint", "Grupo de Avaliação / Outros")
        found: list[dict[str, Any]] = []
        for idx_y, (start_i, yr) in enumerate(year_starts):
            if yr > MAX_YEAR:
                continue
            end_i = year_starts[idx_y + 1][0] if idx_y + 1 < len(year_starts) else len(lines)
            block = lines[start_i + 1 : end_i]

            enredo = ""
            compositores = ""
            interprete = ""
            lyric_idx = 0
            # Varre primeiras linhas não vazias do bloco com suporte a Enredo/Compositores multilinha
            non_empty_b = [(j, bl) for j, bl in enumerate(block) if bl]
            pos = 0
            while pos < min(len(non_empty_b), 16):
                j, bl = non_empty_b[pos]
                low = bl.lower()
                if low.startswith("enredo:"):
                    enr_parts = [bl.split(":", 1)[1].strip()]
                    while pos + 1 < len(non_empty_b):
                        nxt_j, nxt_bl = non_empty_b[pos + 1]
                        if re.match(r"^(?:compositores?|autor(?:es|\(es\))?|int[ée]rpretes?|coloca[çc][ãa]o|grupo|resultado)\s*:", nxt_bl.lower()):
                            break
                        if enr_parts[-1] and (nxt_j - j > 8):
                            break
                        enr_parts.append(nxt_bl.strip())
                        pos += 1
                        j = nxt_j
                        if len(enr_parts) >= 5:
                            break
                    enredo = " ".join(p for p in enr_parts if p).strip()
                    lyric_idx = max(lyric_idx, j + 1)
                elif re.match(r"^(?:compositores?|autor(?:es|\(es\))?)\s*:", low):
                    comp_parts = [bl.split(":", 1)[1].strip()]
                    while pos + 1 < len(non_empty_b):
                        nxt_j, nxt_bl = non_empty_b[pos + 1]
                        nxt_low = nxt_bl.lower()
                        if re.match(r"^(?:int[ée]rpretes?|coloca[çc][ãa]o|grupo|resultado)\s*:", nxt_low):
                            break
                        prev_txt = comp_parts[-1]
                        # Junta continuação de nomes (ex.: "Carlos Dias, André\nBoêmio" ou após "Autores:" vazio)
                        if (
                            not prev_txt
                            or prev_txt.rstrip().endswith((",", " e", "&", ":"))
                            or ("," in nxt_bl and len(nxt_bl) < 110)
                            or (len(nxt_bl.split()) <= 2 and nxt_j - j <= 3 and not re.search(r"[!?]", nxt_bl))
                        ) and (nxt_j - j <= 6):
                            comp_parts.append(nxt_bl.strip())
                            pos += 1
                            j = nxt_j
                        else:
                            break
                    compositores = " ".join(p for p in comp_parts if p).strip()
                    lyric_idx = max(lyric_idx, j + 1)
                elif re.match(r"^(?:int[ée]rpretes?|puxador(?:es)?)\s*:", low):
                    interprete = bl.split(":", 1)[1].strip()
                    lyric_idx = max(lyric_idx, j + 1)
                elif re.match(r"^(?:coloca[çc][ãa]o|grupo|resultado)\s*:", low):
                    lyric_idx = max(lyric_idx, j + 1)
                elif lyric_idx > 0 and not bl.startswith("("):
                    break
                pos += 1

            tail_b, enredo, compositores, interprete = strip_leading_metadata_block(
                block[lyric_idx:], enredo, compositores, interprete
            )
            letra = clean_lyric_lines(tail_b)
            if not is_valid_lyric(letra):
                continue

            found.append({
                "school_slug": school_slug,
                "school": school_name,
                "year": yr,
                "decade": (yr // 10) * 10,
                "grupo": normalize_grupo("", fallback_grp if fallback_grp != "Inativas / Extintas" else ""),
                "enredo": enredo or "(Enredo não informado)",
                "compositores": compositores,
                "interprete": interprete,
                "letra": letra,
                "source": "Sambario",
                "source_url": f"{url}#SAMBAS-ENREDO",
            })
        return found

    with ThreadPoolExecutor(max_workers=MAX_WORKERS) as pool:
        futures = {pool.submit(process_sc, slug, name): slug for slug, name in school_entries.items()}
        for fut in as_completed(futures):
            try:
                records.extend(fut.result())
            except Exception as exc:
                print(f"[WARN] Sambario escola {futures[fut]}: {exc}")
    return records


# ---------------------------------------------------------------------------
# MESCLAGEM, DEDUPLICAÇÃO E EXPORTAÇÃO
# ---------------------------------------------------------------------------

def merge_records(
    galeria_recs: list[dict[str, Any]],
    sambario_24_26: list[dict[str, Any]],
    sambario_hist: list[dict[str, Any]],
) -> list[dict[str, Any]]:
    # Indexa registros da Galeria por (school_slug, year)
    merged: dict[tuple[str, int, str], dict[str, Any]] = {}
    by_sy: dict[tuple[str, int], list[dict[str, Any]]] = {}

    def add_galeria(rec: dict[str, Any]) -> None:
        key_sy = (rec["school_slug"], rec["year"])
        enr_k = norm_key(rec["enredo"]) or "_"
        full_k = (rec["school_slug"], rec["year"], enr_k)
        if full_k in merged:
            # Mantém o mais completo
            if len(rec["letra"]) > len(merged[full_k]["letra"]):
                merged[full_k] = rec
            return
        merged[full_k] = rec
        by_sy.setdefault(key_sy, []).append(rec)

    for r in galeria_recs:
        add_galeria(r)

    # Sambario 2024-2026 individuais têm alta precisão de grupo e letra atualizada
    for r in sambario_24_26:
        key_sy = (r["school_slug"], r["year"])
        existing = by_sy.get(key_sy, [])
        if existing:
            # Atualiza grupo se Galeria tinha genérico; mantém Galeria se letra sólida, senão troca
            primary = existing[0]
            if r["grupo"] in ("Grupo Especial", "Série Ouro / Acesso"):
                primary["grupo"] = r["grupo"]
            if len(primary["letra"]) < 50 or len(primary["letra"].splitlines()) < 3:
                r["alt_source_url"] = primary["source_url"]
                enr_old = norm_key(primary["enredo"]) or "_"
                merged.pop((primary["school_slug"], primary["year"], enr_old), None)
                enr_new = norm_key(r["enredo"]) or "_"
                merged[(r["school_slug"], r["year"], enr_new)] = r
                by_sy[key_sy] = [r]
            else:
                primary["alt_source_url"] = r["source_url"]
        else:
            enr_k = norm_key(r["enredo"]) or "_"
            merged[(r["school_slug"], r["year"], enr_k)] = r
            by_sy.setdefault(key_sy, []).append(r)

    # Sambario histórico preenche lacunas (principalmente quando não existe na Galeria)
    for r in sambario_hist:
        key_sy = (r["school_slug"], r["year"])
        existing = by_sy.get(key_sy, [])
        if existing:
            # Já existe para essa escola/ano; apenas anexa referência cruzada se ainda não tiver
            for ex in existing:
                if "alt_source_url" not in ex:
                    ex["alt_source_url"] = r["source_url"]
        else:
            enr_k = norm_key(r["enredo"]) or "_"
            merged[(r["school_slug"], r["year"], enr_k)] = r
            by_sy.setdefault(key_sy, []).append(r)

    records = list(merged.values())
    records.sort(key=lambda x: (x["year"], x["school"], x["enredo"]))

    # Atribui IDs únicos e contagem básica de palavras
    id_counts: dict[str, int] = {}
    for rec in records:
        base_id = f"{rec['school_slug']}-{rec['year']}"
        id_counts[base_id] = id_counts.get(base_id, 0) + 1
        rec_id = base_id if id_counts[base_id] == 1 else f"{base_id}-{id_counts[base_id]}"
        rec["id"] = rec_id
        rec["word_count"] = extract_words_count(rec["letra"])

    # Corrige sufixo -1 se houve múltiplos no mesmo ano
    dup_bases = {k for k, v in id_counts.items() if v > 1}
    if dup_bases:
        seen_multi: dict[str, int] = {}
        for rec in records:
            base_id = f"{rec['school_slug']}-{rec['year']}"
            if base_id in dup_bases:
                seen_multi[base_id] = seen_multi.get(base_id, 0) + 1
                rec["id"] = f"{base_id}-{seen_multi[base_id]}"

    return records


# ---------------------------------------------------------------------------
# RESULTADOS / RANKING (GALERIA DO SAMBA + SAMBARIO 2024-2026)
# ---------------------------------------------------------------------------

def parse_pos_str(text: str) -> int | None:
    raw = (text or "").lower().strip()
    if not raw:
        return None
    t_noacc = strip_accents(raw)
    if "campea" in t_noacc or "campeao" in t_noacc:
        return 1
    # Prioriza ordinal explícito (ex.: 4ª, 12º) antes de dígitos soltos (ex.: "Grupo 1")
    # Importante: verificar [ªº°] antes de NFKD, pois NFKD decompõe ª -> a e º -> o!
    m = re.search(r"(?<!\d)(\d{1,2})\s*[ªº°]", raw)
    if not m and re.fullmatch(r"\d{1,2}", raw):
        m = re.match(r"(\d{1,2})", raw)
    if m:
        val = int(m.group(1))
        if 1 <= val <= 60:
            return val
    return None


def parse_points_str(text: str) -> float | None:
    t = (text or "").strip().replace(",", ".")
    m = re.search(r"\b(\d{2,3}(?:\.\d+)?)\b", t)
    if not m:
        return None
    try:
        return round(float(m.group(1)), 2)
    except ValueError:
        return None


def collect_galeria_results(years: list[int]) -> dict[tuple[str, int], list[dict[str, Any]]]:
    results: dict[tuple[str, int], list[dict[str, Any]]] = {}

    def process_year(yr: int) -> list[tuple[tuple[str, int], dict[str, Any]]]:
        url = f"https://www.galeriadosamba.com.br/carnaval/{yr}/resultado/"
        html_text = fetch_cached(url, CACHE_DIR / "galeria_resultados" / f"{yr}.html")
        if not html_text:
            return []
        soup = BeautifulSoup(html_text, "html.parser")
        out: list[tuple[tuple[str, int], dict[str, Any]]] = []
        for tbl in soup.find_all("table"):
            prev = tbl.find_previous(["p", "h2", "h3", "h4", "h5", "div"])
            heading = re.sub(r"\s+", " ", prev.get_text()).strip() if prev else ""
            rows_data: list[tuple[str, int | None, float | None]] = []
            for tr in tbl.find_all("tr"):
                a = tr.find("a", href=re.compile(rf"/escolas-de-samba/[a-z0-9-]+/{yr}/"))
                if not a:
                    continue
                m_slug = re.search(rf"/escolas-de-samba/([a-z0-9-]+)/{yr}/", a["href"])
                if not m_slug:
                    continue
                slug = m_slug.group(1)
                cells = [re.sub(r"\s+", " ", td.get_text()).strip() for td in tr.find_all("td")]
                pos = parse_pos_str(cells[0]) if cells else None
                pts = parse_points_str(cells[-1]) if len(cells) >= 2 else None
                rows_data.append((slug, pos, pts))
            if not rows_data:
                continue
            valid_positions = [p for _, p, _ in rows_data if p is not None]
            total_grupo = max(len(rows_data), max(valid_positions) if valid_positions else 0)
            for slug, pos, pts in rows_data:
                if pos is None:
                    continue
                out.append((
                    (slug, yr),
                    {
                        "posicao": pos,
                        "total_grupo": total_grupo,
                        "pontos": pts,
                        "heading": heading,
                        "url": url,
                    },
                ))
        return out

    target_years = sorted({y for y in years if y <= 2025})
    with ThreadPoolExecutor(max_workers=MAX_WORKERS) as pool:
        futures = {pool.submit(process_year, yr): yr for yr in target_years}
        for fut in as_completed(futures):
            try:
                for k, v in fut.result():
                    results.setdefault(k, []).append(v)
            except Exception as exc:
                print(f"[WARN] Galeria resultado {futures[fut]}: {exc}")
    return results


def collect_sambario_results(
    galeria_schools: dict[str, dict[str, str]],
    name_to_slug: dict[str, str],
) -> dict[tuple[str, int], dict[str, Any]]:
    results: dict[tuple[str, int], dict[str, Any]] = {}
    pages = [("r2026", 2026), ("r2025", 2025), ("r2024", 2024)]

    for page_slug, yr in pages:
        url = f"https://www.sambariocarnaval.com/index.php?sambando={page_slug}"
        html_text = fetch_cached(url, CACHE_DIR / "sambario_resultados" / f"{page_slug}.html")
        if not html_text:
            continue
        bm = list(re.finditer(r"<body\b[^>]*>(.*?)</body>", html_text, flags=re.S | re.I))
        content = bm[-1].group(1) if bm else html_text
        lines = [l for l in html_fragment_to_lines(content) if l]

        sections: list[tuple[str, list[tuple[str, int, float | None]]]] = []
        cur_sec = "Grupo Especial"
        cur_entries: list[tuple[str, int, float | None]] = []

        i = 0
        while i < len(lines):
            line = lines[i]
            up = strip_accents(line).upper().strip()
            if up in ("GRUPO ESPECIAL", "SERIE OURO", "SERIE PRATA", "SERIE BRONZE", "AVALIACAO", "GRUPO DE AVALIACAO", "GRUPO B"):
                if cur_entries:
                    sections.append((cur_sec, cur_entries))
                    cur_entries = []
                cur_sec = line.strip()
                i += 1
                continue

            m_pos = re.match(r"^(\d{1,2})[ªº°]\s+(.+)$", line)
            if m_pos:
                pos = int(m_pos.group(1))
                raw_school = m_pos.group(2).strip()
                pts: float | None = None
                j = i + 1
                while j < min(len(lines), i + 7):
                    nxt = lines[j]
                    if re.match(r"^(\d{1,2})[ªº°]\s+", nxt) or strip_accents(nxt).upper().strip() in (
                        "GRUPO ESPECIAL", "SERIE OURO", "SERIE PRATA", "SERIE BRONZE", "AVALIACAO", "GRUPO DE AVALIACAO"
                    ):
                        break
                    if re.match(r"^\d{2,3}[.,]\d+$", nxt):
                        pts = parse_points_str(nxt)
                        break
                    j += 1
                slug, _ = resolve_school("", raw_school, galeria_schools, name_to_slug)
                cur_entries.append((slug, pos, pts))
                i += 1
                continue
            i += 1

        if cur_entries:
            sections.append((cur_sec, cur_entries))

        for sec_name, entries in sections:
            max_pos = max((p for _, p, _ in entries), default=0)
            total_grupo = max(len(entries), max_pos)
            for slug, pos, pts in entries:
                key = (slug, yr)
                if key not in results:
                    results[key] = {
                        "posicao": pos,
                        "total_grupo": total_grupo,
                        "pontos": pts,
                        "heading": sec_name,
                        "url": url,
                    }
    return results


def attach_rankings(
    records: list[dict[str, Any]],
    galeria_results: dict[tuple[str, int], list[dict[str, Any]]],
    sambario_results: dict[tuple[str, int], dict[str, Any]],
) -> None:
    # Passo 1: associa posição, total_grupo e pontos brutos
    for rec in records:
        slug = rec["school_slug"]
        yr = rec["year"]
        raw_res = rec.pop("_resultado_raw", "")
        chosen: dict[str, Any] | None = None

        if yr == 2026:
            chosen = sambario_results.get((slug, yr))
        else:
            cands = galeria_results.get((slug, yr), [])
            if len(cands) == 1:
                chosen = cands[0]
            elif len(cands) > 1:
                # Desempata usando o texto resultado da página da escola (ex.: 1984 Supercampeonato vs Dia 1/2)
                raw_norm = strip_accents(raw_res).lower()
                raw_pos = parse_pos_str(raw_res)
                best_cand = None
                best_score = -1
                for c in cands:
                    sc = 0
                    h_norm = strip_accents(c["heading"]).lower()
                    if "supercampeonato" in raw_norm and "supercampeonato" in h_norm:
                        sc += 10
                    if raw_pos is not None and c["posicao"] == raw_pos:
                        sc += 5
                    if "especial" in h_norm or "grupo 1" in h_norm:
                        sc += 2
                    if sc > best_score:
                        best_score = sc
                        best_cand = c
                chosen = best_cand or cands[0]

            if chosen is None:
                chosen = sambario_results.get((slug, yr))

        if chosen is not None:
            rec["posicao"] = chosen["posicao"]
            rec["total_grupo"] = chosen["total_grupo"]
            rec["pontos"] = chosen["pontos"]
            rec["resultado_source_url"] = chosen["url"]
        else:
            # Fallback pelo texto resultado da própria página da escola
            pos_fb = parse_pos_str(raw_res)
            pts_fb = None
            m_pts = re.search(r"com\s+(\d+(?:[.,]\d+)?)\s+pontos", raw_res, flags=re.I)
            if m_pts:
                pts_fb = parse_points_str(m_pts.group(1))
            rec["posicao"] = pos_fb
            rec["total_grupo"] = None
            rec["pontos"] = pts_fb
            rec["resultado_source_url"] = rec["source_url"] if pos_fb is not None else ""

    # Passo 2: infere total_grupo para registros fallback usando o máximo observado em (year, grupo)
    max_pos_yg: dict[tuple[int, str], int] = {}
    for rec in records:
        if rec["posicao"] is not None:
            k = (rec["year"], rec["grupo"])
            cur_max = max_pos_yg.get(k, 0)
            cand_max = rec["total_grupo"] or rec["posicao"]
            if cand_max > cur_max:
                max_pos_yg[k] = cand_max

    for rec in records:
        pos = rec["posicao"]
        tot = rec["total_grupo"]
        if pos is not None and (tot is None or tot < pos):
            inferred = max_pos_yg.get((rec["year"], rec["grupo"]), pos)
            rec["total_grupo"] = inferred if inferred >= pos else pos
            tot = rec["total_grupo"]

        if pos is None:
            rec["is_campea"] = False
            rec["is_podio"] = False
            rec["is_bottom"] = False
            rec["rank_score"] = None
            rec["resultado_texto"] = ""
        else:
            rec["is_campea"] = pos == 1
            rec["is_podio"] = pos <= 3
            rec["is_bottom"] = bool(tot is not None and tot >= 4 and pos >= tot - 1)
            if pos == 1:
                rec["rank_score"] = 100.0
            elif tot is not None and tot > 1:
                raw_score = ((tot - pos) / (tot - 1)) * 100.0
                rec["rank_score"] = round(max(0.0, min(100.0, raw_score)), 2)
            else:
                rec["rank_score"] = None

            pts_txt = f" · {str(rec['pontos']).replace('.', ',')} pts" if rec["pontos"] is not None else ""
            tot_txt = f" de {tot}" if tot else ""
            champ_txt = " · Campeã" if pos == 1 else ""
            rec["resultado_texto"] = f"{pos}ª{tot_txt}{champ_txt}{pts_txt}"


def save_outputs(records: list[dict[str, Any]]) -> None:
    DATA_DIR.mkdir(parents=True, exist_ok=True)
    years = [r["year"] for r in records]
    schools = sorted({r["school"] for r in records})
    sources_count: dict[str, int] = {}
    ranked_count = 0
    champions_count = 0
    for r in records:
        sources_count[r["source"]] = sources_count.get(r["source"], 0) + 1
        if r.get("rank_score") is not None:
            ranked_count += 1
        if r.get("is_campea"):
            champions_count += 1

    payload = {
        "meta": {
            "generated_at": dt.datetime.now(dt.timezone.utc).astimezone().isoformat(timespec="seconds"),
            "total_sambas": len(records),
            "total_schools": len(schools),
            "ranked_sambas": ranked_count,
            "champions_count": champions_count,
            "min_year": min(years) if years else None,
            "max_year": max(years) if years else None,
            "sources": sources_count,
        },
        "sambas": records,
    }

    json_path = DATA_DIR / "sambas.json"
    json_path.write_text(json.dumps(payload, ensure_ascii=False, indent=2), encoding="utf-8")

    # JS compacto para carregamento rápido via <script src="data/sambas.js">
    js_path = DATA_DIR / "sambas.js"
    js_content = "window.SAMBAS_DB = " + json.dumps(payload, ensure_ascii=False, separators=(",", ":")) + ";\n"
    js_path.write_text(js_content, encoding="utf-8")

    csv_path = DATA_DIR / "sambas.csv"
    fieldnames = [
        "id", "year", "decade", "school_slug", "school", "grupo",
        "posicao", "total_grupo", "pontos", "rank_score", "is_campea", "is_podio",
        "enredo", "compositores", "interprete", "source", "source_url",
        "resultado_source_url", "word_count", "letra",
    ]
    with csv_path.open("w", encoding="utf-8-sig", newline="") as f:
        writer = csv.DictWriter(f, fieldnames=fieldnames, extrasaction="ignore")
        writer.writeheader()
        writer.writerows(records)

    print("\n=== ARQUIVOS GERADOS ===")
    for p in (json_path, js_path, csv_path):
        size_mb = p.stat().st_size / (1024 * 1024)
        print(f"  {p} ({size_mb:.2f} MB)")
    print(
        f"Total: {len(records)} sambas ({ranked_count} ranqueados, {champions_count} campeãs) | "
        f"{len(schools)} escolas | {min(years)}-{max(years)} | Fontes: {sources_count}"
    )


def main() -> None:
    t0 = time.time()
    galeria_schools, galeria_recs = scrape_galeria()
    name_to_slug = {norm_key(info["name"]): slug for slug, info in galeria_schools.items()}

    print("\n[4/6] Coletando Sambario (2024-2026 + histórico)...")
    sambario_24_26 = collect_sambario_2024_2026(galeria_schools, name_to_slug)
    sambario_hist = collect_sambario_school_history(galeria_schools, name_to_slug)
    print(f"  Sambario 2024-2026 válidos: {len(sambario_24_26)} | Sambario histórico válidos: {len(sambario_hist)}")

    print("\n[5/6] Mesclando letras e coletando resultados oficiais (1932-2026)...")
    records = merge_records(galeria_recs, sambario_24_26, sambario_hist)
    galeria_results = collect_galeria_results([r["year"] for r in records])
    sambario_results = collect_sambario_results(galeria_schools, name_to_slug)
    attach_rankings(records, galeria_results, sambario_results)

    print("\n[6/6] Exportando base enriquecida...")
    save_outputs(records)
    print(f"Concluído em {time.time() - t0:.1f}s")


if __name__ == "__main__":
    main()
