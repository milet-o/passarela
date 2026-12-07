#!/usr/bin/env python3
"""
Enriquecimento completo da base data/sambas.json com:
  - Pacote 1: Ordem e dia do desfile, ficha técnica completa (carnavalesco,
    intérprete, bateria, 1º casal MS/PB, comissão de frente, presidente, porte),
    áudio MP3, aderência à sinopse, continuidade de equipe, macro-temas,
    campos semânticos e Delta acima da média histórica da escola (WAR).
  - Pacote 2: Notas oficiais dos jurados por quesito (1984-2026 via Wikipedia API)
    e premiações do Estandarte de Ouro (1972-2026 via Wikipedia + Galeria).
  - Pacote 3: Pesos estatísticos auditáveis para o Simulador de Título.

Re-exporta:
  - data/sambas.json
  - data/sambas.js
  - data/sambas.csv
"""

from __future__ import annotations

import csv
import datetime as dt
import html
import json
import math
import re
import threading
import time
import unicodedata
from collections import Counter, defaultdict
from concurrent.futures import ThreadPoolExecutor, as_completed
from pathlib import Path
from typing import Any

import requests
from bs4 import BeautifulSoup

BASE_DIR = Path(__file__).resolve().parent.parent
CACHE_DIR = BASE_DIR / "scraper_cache"
DATA_DIR = BASE_DIR / "data"
JSON_PATH = DATA_DIR / "sambas.json"
JS_PATH = DATA_DIR / "sambas.js"
CSV_PATH = DATA_DIR / "sambas.csv"

HEADERS = {
    "User-Agent": (
        "Mozilla/5.0 (Windows NT 10.0; Win64; x64) "
        "AppleWebKit/537.36 (KHTML, like Gecko) Chrome/126.0.0.0 Safari/537.36"
    ),
    "Accept-Language": "pt-BR,pt;q=0.9,en;q=0.8",
}
WIKI_HEADERS = {"User-Agent": "EscolasRJ-Research/1.0 (carnival statistical analysis)"}

WEEKDAYS_PT = ["Segunda", "Terça", "Quarta", "Quinta", "Sexta", "Sábado", "Domingo"]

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
    "até", "cá", "dá", "dão", "ele", "eles", "ela", "elas", "essas", "esses",
    "isso", "isto", "aquele", "aquela", "aqueles", "aquelas", "aquilo",
    "muito", "muita", "muitos", "muitas", "onde", "quando", "quanto", "quanta",
    "qual", "quais", "porque", "pois", "então", "assim", "aqui", "ali", "aí",
    "ainda", "sempre", "nunca", "tão", "todo", "toda", "todos", "todas", "outro",
    "outra", "outros", "outras", "mesmo", "mesma", "mesmos", "mesmas", "cada",
    "vos", "vós", "vosso", "vossa", "fui", "fomos", "foram", "eram", "somos",
    "está", "estão", "estava", "estive", "esteve", "havia", "tenho", "temos",
    "têm", "tinha", "tive", "teve", "faz", "fez", "vou", "vamos", "vão", "ia",
    "iam", "pode", "pôde", "podem", "quer", "quero", "querem", "bem", "mal",
    "sim", "não", "seja", "sejam", "fosse", "fossem", "for", "forem", "nuns",
    "numas", "dum", "duma", "co", "pros", "pras",
}

GENERIC_SCHOOL_WORDS = {
    "unidos", "academicos", "escola", "samba", "gremio", "recreativo", "cultural",
    "associacao", "bloco", "independente", "independentes", "uniao", "imperio",
    "mocidade", "estacao", "primeira", "paraiso", "grande", "alegria", "favorita",
    "novo", "nova", "vila", "parque", "jardim", "morro", "rio", "janeiro",
    "nossa", "senhora", "sao", "santa", "santo", "pai", "filhos", "flor",
    "verde", "rosa", "azul", "branco", "ouro", "prata", "real", "imperial",
}

# Abreviações comuns da Wikipedia para o slug canônico da Galeria do Samba
WIKI_SCHOOL_ALIASES = {
    "mangueira": "estacao-primeira-de-mangueira",
    "estacao primeira": "estacao-primeira-de-mangueira",
    "beija flor": "beija-flor-de-nilopolis",
    "beija-flor": "beija-flor-de-nilopolis",
    "portela": "portela",
    "salgueiro": "academicos-do-salgueiro",
    "viradouro": "unidos-do-viradouro",
    "imperatriz": "imperatriz-leopoldinense",
    "grande rio": "academicos-do-grande-rio",
    "mocidade": "mocidade-independente-de-padre-miguel",
    "vila isabel": "unidos-de-vila-isabel",
    "vila": "unidos-de-vila-isabel",
    "unidos da tijuca": "unidos-da-tijuca",
    "tijuca": "unidos-da-tijuca",
    "tuiuti": "paraiso-do-tuiuti",
    "paraiso do tuiuti": "paraiso-do-tuiuti",
    "imperio serrano": "imperio-serrano",
    "imperio": "imperio-serrano",
    "porto da pedra": "unidos-do-porto-da-pedra",
    "p da pedra": "unidos-do-porto-da-pedra",
    "estacio": "estacio-de-sa",
    "estacio de sa": "estacio-de-sa",
    "uniao da ilha": "uniao-da-ilha-do-governador",
    "u da ilha": "uniao-da-ilha-do-governador",
    "ilha": "uniao-da-ilha-do-governador",
    "sao clemente": "sao-clemente",
    "caprichosos": "caprichosos-de-pilares",
    "tradicao": "tradicao",
    "upm": "unidos-de-padre-miguel",
    "padre miguel": "unidos-de-padre-miguel",
    "unidos de padre miguel": "unidos-de-padre-miguel",
    "a niteroi": "academicos-de-niteroi",
    "niteroi": "academicos-de-niteroi",
    "academicos de niteroi": "academicos-de-niteroi",
    "imperio da tijuca": "imperio-da-tijuca",
    "imp da tijuca": "imperio-da-tijuca",
    "santa cruz": "academicos-de-santa-cruz",
    "rocinha": "academicos-da-rocinha",
    "cubango": "academicos-do-cubango",
    "renascer": "renascer-de-jacarepagua",
    "inocentes": "inocentes-de-belford-roxo",
    "unidos da ponte": "unidos-da-ponte",
    "ponte": "unidos-da-ponte",
    "cabucu": "unidos-do-cabucu",
    "jacarezinho": "unidos-do-jacarezinho",
    "engenho": "academicos-do-engenho-da-rainha",
    "engenho da rainha": "academicos-do-engenho-da-rainha",
    "lucas": "unidos-de-lucas",
    "unidos de lucas": "unidos-de-lucas",
    "em cima da hora": "em-cima-da-hora",
    "arranco": "arranco",
    "bangu": "unidos-de-bangu",
    "lins": "lins-imperial",
    "lins imperial": "lins-imperial",
    "leao": "leao-de-nova-iguacu",
    "leao de nova iguacu": "leao-de-nova-iguacu",
    "alegria": "alegria-da-zona-sul",
    "alegria da zona sul": "alegria-da-zona-sul",
    "marica": "uniao-de-marica",
    "uniao de marica": "uniao-de-marica",
    "sossego": "academicos-do-sossego",
    "botafogo": "botafogo-samba-clube",
    "vigario geral": "academicos-de-vigario-geral",
    "acari": "uniao-do-parque-acari",
    "sereno": "sereno-de-campo-grande",
    "vizinha faladeira": "vizinha-faladeira",
    "unidos da vila santa tereza": "unidos-da-vila-santa-tereza",
}

TEMA_LEXICON = {
    "Afro-religioso / Ancestralidade": {
        "orixa", "orixas", "oxala", "exu", "ogum", "oxum", "iansa", "oya", "xango",
        "iemanja", "nanã", "omolu", "obaluae", "oxossi", "ossain", "logun", "candomble",
        "umbanda", "axe", "sarava", "terreiro", "xire", "atabaque", "babalao", "iyalorixa",
        "quilombo", "palmares", "zumbi", "africa", "africana", "africano", "ancestral",
        "ancestralidade", "negro", "negra", "negritude", "senzala", "dende", "bembe",
        "macumba", "macumbeiro", "afoxe", "maracatu", "jongo", "capoeira", "aruanda",
        "angola", "ioruba", "ifa", "ketu", "jeje", "nagô", "nago", "oduduwa", "ebó", "ebo",
    },
    "Homenagem / Biografia": {
        "homenagem", "tributo", "centenario", "mestre", "poeta", "compositor", "genio",
        "imortal", "vida", "obra", "trajetoria", "biografia", "legado", "memoria",
        "eterno", "eterna", "estrela", "cantor", "cantora", "dama", "senhor", "senhora",
        "rei", "rainha", "principe", "professora", "operario", "doutor", "patrono",
        "chico", "cartola", "candeia", "pixinguinha", "noel", "clara", "beth", "milton",
        "rita", "sacaca", "carolina", "lula", "martinho", "alcione", "jamelao", "cica",
        "laila", "ney", "arlindo", "paulinho", "donga", "joaosinho", "pamphona", "natal",
    },
    "Região / Estado / Cultura Local": {
        "bahia", "baiano", "baiana", "salvador", "pelo", "pelourinho", "amazonia", "amazonas",
        "para", "belem", "marajo", "parintins", "nordeste", "sertao", "pernambuco", "recife",
        "olinda", "ceara", "maranhao", "sao", "luis", "minas", "gerais", "ouro", "preto",
        "rio", "guanabara", "carioca", "suburbio", "madureira", "mangueira", "lapa",
        "copacabana", "ipanema", "niteroi", "marica", "baixada", "pantanal", "sul", "pampa",
        "gaucho", "brasil", "brasileiro", "brasileira", "brasilidade", "terra", "regiao",
    },
    "História do Brasil / Indígenas": {
        "historia", "historico", "imperio", "imperial", "indio", "indios", "indigena",
        "indigenas", "tupi", "guarani", "yanomami", "caiapo", "aldeia", "oca", "paje",
        "descobrimento", "caravela", "independencia", "republica", "abolicao", "colonia",
        "coroa", "reinado", "trono", "dom", "pedro", "princesa", "isabel", "tiradentes",
        "bandeirante", "inconfidencia", "revolucao", "passado", "seculo", "era", "tempo",
        "brasilis", "pindorama", "caboclo", "tupinamba", "marajoara", "jurema", "floresta",
    },
    "Arte, Música & Literatura": {
        "arte", "artista", "artes", "musica", "musical", "teatro", "palco", "cinema",
        "circo", "picadeiro", "literatura", "livro", "poema", "poesia", "verso", "versos",
        "rima", "pintura", "aquarela", "tela", "pincel", "escultura", "danca", "baila",
        "bailado", "opera", "choro", "chorinho", "frevo", "bossa", "seresta", "modinha",
        "radio", "televisao", "novela", "imprensa", "jornal", "cordel", "folheto", "cancao",
    },
    "Crítica Social / Liberdade": {
        "liberdade", "livre", "libertacao", "luta", "lutar", "resistencia", "resistir",
        "povo", "fome", "miseria", "pobreza", "justica", "injustica", "esperanca",
        "preconceito", "racial", "desigualdade", "trabalhador", "operario", "democracia",
        "paz", "direito", "direitos", "protesto", "clamor", "grito", "voz", "corrente",
        "grilhoes", "escravidao", "escravo", "revolucao", "rebeldia", "igualdade", "uniao",
    },
}

CAMPOS_SEMANTICOS = {
    "afro": {
        "orixa", "orixas", "oxala", "exu", "ogum", "oxum", "iansa", "xango", "iemanja",
        "candomble", "umbanda", "axe", "sarava", "terreiro", "xire", "atabaque", "quilombo",
        "zumbi", "palmares", "africa", "africana", "africano", "negro", "negra", "negritude",
        "senzala", "dende", "afoxe", "jongo", "capoeira", "aruanda", "angola", "ioruba", "ifa",
    },
    "fe": {
        "fe", "deus", "deuses", "santo", "santa", "santos", "cruz", "igreja", "altar",
        "oracao", "reza", "rezar", "prece", "bencao", "abencoa", "abencoe", "divino",
        "divinal", "sagrado", "sagrada", "milagre", "procissao", "romaria", "senhor",
        "criador", "ceu", "anjo", "anjos", "luz", "alma", "espirito", "graca", "promessa",
    },
    "festa": {
        "festa", "carnaval", "alegria", "felicidade", "feliz", "samba", "sambar", "folia",
        "fantasia", "apoteose", "passarela", "sapucai", "avenida", "bateria", "tambor",
        "tambores", "desfile", "festejar", "celebrar", "brincar", "riso", "sorriso",
        "sorrir", "cantar", "canto", "show", "espetaculo", "esplendor", "brilho", "cores",
    },
    "luta": {
        "liberdade", "luta", "lutar", "resistencia", "resistir", "guerra", "guerreiro",
        "forca", "forte", "coragem", "vencer", "vitoria", "conquista", "conquistar",
        "grito", "clamar", "clamor", "justica", "povo", "esperanca", "sonho", "sonhar",
        "futuro", "amanha", "livre", "corrente", "escravidao", "batalha", "bravura",
    },
    "natureza": {
        "mar", "mares", "oceano", "agua", "aguas", "rio", "rios", "floresta", "mata",
        "matas", "verde", "sol", "lua", "estrela", "estrelas", "ceu", "vento", "ventos",
        "chuva", "flor", "flores", "jardim", "terra", "chao", "raiz", "raizes", "semente",
        "passaro", "ave", "voo", "voar", "amazonia", "natureza", "serra", "monte",
    },
    "amor": {
        "amor", "amar", "coracao", "paixao", "apaixonado", "saudade", "saudades", "beijo",
        "abraco", "carinho", "ternura", "emocao", "emocionar", "lagrima", "lagrimas",
        "chorar", "choro", "doce", "encanto", "encantar", "vida", "alma", "peito", "querido",
    },
}

_thread_local = threading.local()


def get_session() -> requests.Session:
    if not hasattr(_thread_local, "session"):
        s = requests.Session()
        s.headers.update(HEADERS)
        _thread_local.session = s
    return _thread_local.session


def strip_accents(s: str) -> str:
    return "".join(c for c in unicodedata.normalize("NFKD", s or "") if not unicodedata.combining(c))


def norm_key(s: str) -> str:
    s = strip_accents(s or "").lower()
    s = re.sub(r"\bg\.?r\.?e\.?s\.?\b", " ", s)
    s = re.sub(r"[^a-z0-9]+", " ", s)
    return re.sub(r"\s+", " ", s).strip()


def decode_html_bytes(raw: bytes) -> str:
    try:
        return raw.decode("utf-8")
    except UnicodeDecodeError:
        return raw.decode("iso-8859-1", errors="replace")


def fetch_cached(url: str, cache_path: Path, retries: int = 3) -> str:
    if cache_path.exists() and cache_path.stat().st_size > 150:
        return cache_path.read_text(encoding="utf-8", errors="replace")
    cache_path.parent.mkdir(parents=True, exist_ok=True)
    for attempt in range(retries):
        try:
            r = get_session().get(url, timeout=20)
            if r.status_code == 404:
                return ""
            if r.status_code in (429, 500, 502, 503, 504):
                raise RuntimeError(f"HTTP {r.status_code}")
            r.raise_for_status()
            txt = decode_html_bytes(r.content)
            cache_path.write_text(txt, encoding="utf-8")
            return txt
        except Exception:
            time.sleep(0.6 * (2 ** attempt))
    return ""


def fetch_wiki_cached(page_title: str, cache_path: Path, retries: int = 5) -> str:
    if cache_path.exists() and cache_path.stat().st_size > 150:
        return cache_path.read_text(encoding="utf-8", errors="replace")
    cache_path.parent.mkdir(parents=True, exist_ok=True)
    for attempt in range(retries):
        try:
            time.sleep(0.35)
            r = get_session().get(
                "https://pt.wikipedia.org/w/api.php",
                params={"action": "parse", "page": page_title, "prop": "text", "format": "json", "redirects": 1},
                headers=WIKI_HEADERS,
                timeout=25,
            )
            if r.status_code == 429:
                wait = float(r.headers.get("Retry-After", 2.0 * (2 ** attempt)))
                time.sleep(min(wait, 12.0))
                continue
            r.raise_for_status()
            data = r.json()
            if "parse" not in data:
                return ""
            txt = data["parse"]["text"]["*"]
            cache_path.write_text(txt, encoding="utf-8")
            return txt
        except Exception:
            time.sleep(1.2 * (2 ** attempt))
    return ""


def tokenize_noacc(text: str) -> list[str]:
    clean = re.sub(
        r"\(\s*(?:bis|2x|3x|4x|refr[aã]o|coro|repete(?:\s+\d+x)?)\s*\)|\[\s*(?:bis|2x|3x|refr[aã]o|coro|repete(?:\s+\d+x)?)\s*\]",
        " ",
        text or "",
        flags=re.I,
    )
    clean = re.sub(r"\)\s*bis\b|\bbis\s*$", " ", clean, flags=re.I | re.M)
    words = re.findall(r"[a-zà-öø-ÿ]+", unicodedata.normalize("NFC", clean).lower())
    return [strip_accents(w) for w in words if len(w) >= 2 and w not in STOPWORDS_PT]


def tokenize_raw(text: str) -> list[str]:
    clean = re.sub(
        r"\(\s*(?:bis|2x|3x|4x|refr[aã]o|coro|repete(?:\s+\d+x)?)\s*\)|\[\s*(?:bis|2x|3x|refr[aã]o|coro|repete(?:\s+\d+x)?)\s*\]",
        " ",
        text or "",
        flags=re.I,
    )
    clean = re.sub(r"\)\s*bis\b|\bbis\s*$", " ", clean, flags=re.I | re.M)
    return re.findall(r"[a-zà-öø-ÿ]+", unicodedata.normalize("NFC", clean).lower())


# ---------------------------------------------------------------------------
# 1. PARSING DE FICHA TÉCNICA, DESFILE, PORTE, ÁUDIO & SINOPSE (GALERIA + 2026)
# ---------------------------------------------------------------------------

def parse_desfile_info(raw_desfile: str, fallback_year: int) -> tuple[int | None, str, str]:
    """Retorna (ordem_desfile, dia_desfile, local_desfile)."""
    if not raw_desfile:
        return None, "", ""
    ordem = None
    m_ord = re.search(r"(\d{1,2})\s*[ªº°]\s*escola", raw_desfile, re.I)
    if m_ord:
        ordem = int(m_ord.group(1))

    dia = ""
    m_dt = re.search(r"(\d{1,2})/(\d{1,2})/(\d{2,4})", raw_desfile)
    if m_dt:
        d_i, m_i, y_s = int(m_dt.group(1)), int(m_dt.group(2)), m_dt.group(3)
        if len(y_s) == 2:
            yy = int(y_s)
            # Desambigua século usando o ano do carnaval
            century = (fallback_year // 100) * 100
            y_i = century + yy
            if abs(y_i - fallback_year) > 50:
                y_i = (century - 100) + yy
        else:
            y_i = int(y_s)
        try:
            wd = dt.date(y_i, m_i, d_i).weekday()
            dia = WEEKDAYS_PT[wd]
        except ValueError:
            pass

    local = ""
    parts = [p.strip() for p in raw_desfile.split("|")]
    if len(parts) >= 3:
        raw_loc = parts[-1]
        low = strip_accents(raw_loc).lower()
        if "passarela" in low or "sapucai" in low or "marques" in low:
            local = "Passarela do Samba (Sapucaí)"
        elif "vargas" in low:
            local = "Av. Presidente Vargas"
        elif "rio branco" in low:
            local = "Av. Rio Branco"
        elif "intendente" in low or "ernani cardoso" in low:
            local = "Intendente Magalhães"
        elif "praca xi" in low or "praça xi" in low or "onze" in low:
            local = "Praça XI"
        elif "candelaria" in low or "antonio carlos" in low:
            local = "Centro (Candelária / Pres. Antônio Carlos)"
        else:
            local = raw_loc[:50]
    return ordem, dia, local


def extract_galeria_ficha_and_sinopse(html_text: str, year: int, lyric_tokens_noacc: set[str]) -> dict[str, Any]:
    out: dict[str, Any] = {}
    if not html_text:
        return out

    # Extrair todos os pares <span class="subheader">KEY</span><br>VALUE
    fields: dict[str, str] = {}
    for m in re.finditer(
        r'<span class="subheader"[^>]*>(.*?)</span>\s*(?:<br\s*/?>)?\s*(.*?)(?=<span class="subheader"|<div|<p|</small>|SAMBA DE ENREDO|$)',
        html_text,
        flags=re.S | re.I,
    ):
        k = strip_accents(html.unescape(re.sub(r"<[^>]+>", " ", m.group(1)))).lower()
        k = re.sub(r"\s+", " ", k).strip()
        v = html.unescape(re.sub(r"<[^>]+>", " ", m.group(2)))
        v = re.sub(r"\s+", " ", v).strip()
        if k and v and k not in fields:
            fields[k] = v

    if "desfile" in fields:
        ordem, dia, local = parse_desfile_info(fields["desfile"], year)
        if ordem is not None:
            out["ordem_desfile"] = ordem
        if dia:
            out["dia_desfile"] = dia
        if local:
            out["local_desfile"] = local

    for src_k, dst_k in [
        ("carnavalesco", "carnavalesco"),
        ("carnavalescos", "carnavalesco"),
        ("presidente", "presidente"),
        ("direcao de bateria", "direcao_bateria"),
        ("1º casal de mestre-sala e porta-bandeira", "casal_mspb"),
        ("1o casal de mestre-sala e porta-bandeira", "casal_mspb"),
        ("responsavel pela comissao de frente", "comissao_frente"),
        ("rainha de bateria", "rainha_bateria"),
        ("direcao de harmonia", "direcao_harmonia"),
        ("direcao de carnaval", "direcao_carnaval"),
    ]:
        if src_k in fields and fields[src_k] and dst_k not in out:
            val = fields[src_k]
            if val.lower() not in ("não informado", "nao informado", "---", "-", "?"):
                out[dst_k] = val

    if "ritmistas" in fields:
        m_r = re.search(r"(\d+)", fields["ritmistas"])
        if m_r:
            out["ritmistas"] = int(m_r.group(1))
    if "contingente" in fields:
        m_c = re.search(r"(\d[\d.]*)\s*(?:componentes|desfilantes|pessoas|integrantes)?", fields["contingente"], re.I)
        if m_c:
            try:
                val_c = int(m_c.group(1).replace(".", ""))
                if 50 <= val_c <= 15000:
                    out["componentes"] = val_c
            except ValueError:
                pass
        m_a = re.search(r"(\d+)\s*alas", fields["contingente"], re.I)
        if m_a:
            out["num_alas"] = int(m_a.group(1))
    if "numero de alas" in fields and "num_alas" not in out:
        m_na = re.search(r"(\d+)", fields["numero de alas"])
        if m_na:
            out["num_alas"] = int(m_na.group(1))

    # Áudio MP3
    m_aud = re.search(r'<source\s+src=["\']([^"\']+\.mp3)["\']', html_text, flags=re.I)
    if m_aud:
        src = m_aud.group(1).strip()
        if src.startswith("../"):
            src = "https://www.galeriadosamba.com.br/" + src.lstrip("./")
        elif src.startswith("/"):
            src = "https://www.galeriadosamba.com.br" + src
        out["audio_url"] = src

    # Sinopse (extrai cobertura lexical sem inflar o JSON)
    idx_sin = html_text.find("SINOPSE DO ENREDO")
    if idx_sin != -1:
        tail = html_text[idx_sin:]
        end_p = len(tail)
        for mk in ('class="ad-alert"', "adsbygoogle", "OUTRAS PÁGINAS", "OUTRAS P&Aacute;GINAS", "© 20"):
            p = tail.find(mk)
            if p != -1 and p < end_p:
                end_p = p
        sin_html = tail[:end_p]
        sin_txt = html.unescape(re.sub(r"<[^>]+>", " ", sin_html))
        sin_txt = re.sub(r"SINOPSE DO ENREDO|Sinopse", " ", sin_txt, count=2)
        sin_toks = tokenize_noacc(sin_txt)
        if len(sin_toks) >= 20:
            sin_set = set(sin_toks)
            out["has_sinopse"] = True
            out["sinopse_words"] = len(sin_toks)
            if lyric_tokens_noacc:
                overlap_lyric = (len(lyric_tokens_noacc & sin_set) / len(lyric_tokens_noacc)) * 100.0
                out["sinopse_overlap"] = round(overlap_lyric, 1)
    return out


def ensure_2024_2025_galeria_cache(sambas: list[dict[str, Any]]) -> None:
    targets = []
    for s in sambas:
        if s["year"] in (2024, 2025):
            p = CACHE_DIR / "galeria_anos" / f"{s['school_slug']}_{s['year']}.html"
            if not p.exists():
                targets.append((s["school_slug"], s["year"], p))
    if not targets:
        return
    print(f"  Baixando {len(targets)} páginas de ficha técnica (2024-2025) na Galeria do Samba...")
    with ThreadPoolExecutor(max_workers=10) as pool:
        futs = [
            pool.submit(
                fetch_cached,
                f"https://www.galeriadosamba.com.br/escolas-de-samba/{slug}/{yr}/",
                path,
            )
            for slug, yr, path in targets
        ]
        for f in as_completed(futs):
            try:
                f.result()
            except Exception:
                pass


def parse_sambario_2026_carnavalescos(school_resolver) -> dict[tuple[str, int], str]:
    p = CACHE_DIR / "sambario_resultados" / "r2026.html"
    if not p.exists():
        return {}
    txt = p.read_text(encoding="utf-8", errors="replace")
    bm = list(re.finditer(r"<body\b[^>]*>(.*?)</body>", txt, flags=re.S | re.I))
    content = bm[-1].group(1) if bm else txt
    clean = re.sub(r"<br\s*/?>|</?(?:p|div|tr|li)\b[^>]*>", "\n", content, flags=re.I)
    clean = html.unescape(re.sub(r"<[^>]+>", " ", clean))
    lines = [re.sub(r"\s+", " ", l).strip() for l in clean.splitlines() if l.strip()]

    out: dict[tuple[str, int], str] = {}
    cur_slug = None
    for l in lines:
        m_pos = re.match(r"^\d{1,2}[ªº°]\s+(.+)$", l)
        if m_pos:
            cur_slug = school_resolver(m_pos.group(1).strip())
            continue
        if cur_slug and re.match(r"^Carnavalesc[oa]s?\s*:", l, re.I):
            val = l.split(":", 1)[1].strip()
            if val:
                out[(cur_slug, 2026)] = val
            cur_slug = None
    return out


# ---------------------------------------------------------------------------
# 2. NOTAS OFICIAIS POR QUESITO (WIKIPEDIA 1984-2026)
# ---------------------------------------------------------------------------

def normalize_quesito(name: str) -> str:
    n = strip_accents(name or "").lower().strip()
    if "samba" in n:
        return "samba"
    if "bateria" in n:
        return "bateria"
    if "enredo" in n:
        return "enredo"
    if "harmonia" in n:
        return "harmonia"
    if "evolu" in n:
        return "evolucao"
    if "alegoria" in n:
        return "alegorias"
    if "fantasia" in n:
        return "fantasias"
    if "comissao" in n:
        return "comissao"
    if "mestre" in n or "porta-bandeira" in n or "porta bandeira" in n:
        return "mspb"
    if "conjunto" in n:
        return "conjunto"
    return ""


def parse_wiki_score_cell(txt: str) -> float | None:
    t = (txt or "").strip().replace(",", ".")
    # Remove notas de rodapé como [1]
    t = re.sub(r"\[[^\]]+\]", "", t).strip()
    m = re.search(r"(\d{1,2}(?:\.\d+)?)", t)
    if not m:
        return None
    try:
        v = float(m.group(1))
        if 0.0 <= v <= 10.5:
            return v
    except ValueError:
        pass
    return None


def collect_wiki_scores(school_resolver) -> dict[tuple[str, int], dict[str, Any]]:
    years = [y for y in range(1984, 2027) if y != 2021]

    def fetch_one(yr: int) -> tuple[int, str]:
        page = f"Resultados_do_Carnaval_do_Rio_de_Janeiro_em_{yr}"
        return yr, fetch_wiki_cached(page, CACHE_DIR / "wiki_notas" / f"{yr}.html")

    html_by_year: dict[int, str] = {}
    with ThreadPoolExecutor(max_workers=2) as pool:
        for fut in as_completed([pool.submit(fetch_one, yr) for yr in years]):
            yr, h_txt = fut.result()
            if h_txt:
                html_by_year[yr] = h_txt

    out: dict[tuple[str, int], dict[str, Any]] = {}
    for yr, h_txt in sorted(html_by_year.items()):
        soup = BeautifulSoup(h_txt, "html.parser")
        wiki_url = f"https://pt.wikipedia.org/wiki/Resultados_do_Carnaval_do_Rio_de_Janeiro_em_{yr}"

        for tbl in soup.find_all("table", class_="wikitable"):
            raw_text = tbl.get_text(" ")
            if not re.search(r"samba[\s-]enredo", raw_text, re.I):
                continue
            if not re.search(r"\bJ1\b", raw_text) and not re.search(r"Escolas", raw_text, re.I):
                continue
            rows = tbl.find_all("tr")
            if len(rows) < 7:
                continue

            # Localiza a linha de cabeçalho que contém os nomes dos quesitos (Samba-Enredo / Bateria)
            q_row_idx = -1
            for r_i, tr in enumerate(rows[:5]):
                r_txt = tr.get_text(" ")
                if re.search(r"samba[\s-]enredo", r_txt, re.I) and re.search(r"bateria", r_txt, re.I):
                    q_row_idx = r_i
                    break
            if q_row_idx == -1:
                continue

            # Mapeia intervalos de colunas (começando após a coluna da Escola)
            # Checa se Escolas tem colspan ou é coluna 0
            q_cells = rows[q_row_idx].find_all(["th", "td"])
            col_to_quesito: dict[int, str] = {}
            cur_col = 1  # Coluna 0 é a escola (geralmente com rowspan na linha 0)
            # Se a própria linha q_row tem "Escola" na primeira célula, pula ela (cur_col já é 1)
            first_q_txt = strip_accents(q_cells[0].get_text()).lower() if q_cells else ""
            start_cell = 1 if "escola" in first_q_txt else 0
            for cell in q_cells[start_cell:]:
                cs = int(cell.get("colspan") or 1)
                q_key = normalize_quesito(cell.get_text(" "))
                if q_key:
                    for c_idx in range(cur_col, cur_col + cs):
                        col_to_quesito[c_idx] = q_key
                cur_col += cs

            if "samba" not in col_to_quesito.values():
                continue

            cur_dia = ""
            order_in_dia = 0
            overall_order = 0
            for tr in rows[q_row_idx + 1 :]:
                cells = tr.find_all(["th", "td"])
                if not cells:
                    continue
                first_txt = re.sub(r"\s+", " ", cells[0].get_text()).strip()
                low_first = strip_accents(first_txt).lower()

                # Linha separadora de dia (Domingo / Segunda / Terça / Sábado)
                if len(cells) <= 3 or any(low_first.startswith(d) for d in ("domingo", "segunda", "terca", "sabado", "sexta")):
                    if "domingo" in low_first:
                        cur_dia = "Domingo"
                        order_in_dia = 0
                    elif "segunda" in low_first:
                        cur_dia = "Segunda"
                        order_in_dia = 0
                    elif "terca" in low_first:
                        cur_dia = "Terça"
                        order_in_dia = 0
                    elif "sabado" in low_first:
                        cur_dia = "Sábado"
                        order_in_dia = 0
                    # Se a primeira célula era só o dia e o restante são cabeçalhos J1/J2, pula
                    if len(cells) > 3:
                        continue
                    continue

                if low_first in ("escolas", "escola", "total", "pen.", "cron.") or not first_txt:
                    continue

                slug = school_resolver(first_txt)
                if not slug:
                    continue

                # Extrai notas por coluna respeitando eventuais colspans nas linhas de notas
                expanded: list[str] = []
                for c in cells:
                    cs = int(c.get("colspan") or 1)
                    txt = re.sub(r"\s+", " ", c.get_text()).strip()
                    for _ in range(cs):
                        expanded.append(txt)

                q_scores: dict[str, list[float]] = defaultdict(list)
                for col_i, q_key in col_to_quesito.items():
                    if col_i < len(expanded):
                        val = parse_wiki_score_cell(expanded[col_i])
                        if val is not None:
                            q_scores[q_key].append(val)

                if "samba" not in q_scores:
                    continue

                order_in_dia += 1
                overall_order += 1
                notas_avg = {k: round(sum(vals) / len(vals), 2) for k, vals in q_scores.items() if vals}
                samba_vals = q_scores["samba"]
                gabaritou = all(abs(v - 10.0) < 1e-6 for v in samba_vals)

                key = (slug, yr)
                # Em 1984 houve dois dias, mantemos se já existe só se tiver mais notas
                if key not in out:
                    out[key] = {
                        "nota_samba": notas_avg["samba"],
                        "gabaritou_samba": gabaritou,
                        "notas_quesitos": notas_avg,
                        "notas_source_url": wiki_url,
                        "wiki_dia": cur_dia,
                        "wiki_ordem": order_in_dia if cur_dia else overall_order,
                    }
    return out


# ---------------------------------------------------------------------------
# 3. ESTANDARTE DE OURO (WIKIPEDIA + GALERIA /PREMIACOES/)
# ---------------------------------------------------------------------------

def collect_estandarte(sambas: list[dict[str, Any]], school_resolver) -> dict[tuple[str, int], dict[str, Any]]:
    awards: dict[tuple[str, int], dict[str, Any]] = {}

    def ensure_entry(slug: str, yr: int) -> dict[str, Any]:
        return awards.setdefault((slug, yr), {"estandarte_escola": False, "estandarte_samba": False, "estandarte_total": 0})

    # 3A. Wikipedia Estandarte de Ouro (Melhor Escola - Grupo Especial & Acesso)
    eh = fetch_wiki_cached("Estandarte_de_Ouro", CACHE_DIR / "wiki_notas" / "estandarte_de_ouro.html")
    if eh:
        esoup = BeautifulSoup(eh, "html.parser")
        for tbl in esoup.find_all("table", class_="wikitable"):
            rows = tbl.find_all("tr")
            if len(rows) < 10:
                continue
            hdr = [strip_accents(c.get_text()).lower() for c in rows[0].find_all(["th", "td"])]
            if not any("estandarte" in h for h in hdr):
                continue
            for tr in rows[1:]:
                cells = [re.sub(r"\s+", " ", c.get_text()).strip() for c in tr.find_all(["th", "td"])]
                if len(cells) < 2:
                    continue
                m_yr = re.search(r"(19\d{2}|20\d{2})", cells[0])
                if not m_yr:
                    continue
                yr = int(m_yr.group(1))
                winner_raw = re.sub(r"\([^)]*\)|\[[^\]]*\]", "", cells[1]).strip()
                # Às vezes há empate separado por " e " ou "/"
                for part in re.split(r"\s+e\s+|/", winner_raw):
                    slug = school_resolver(part.strip())
                    if slug:
                        ent = ensure_entry(slug, yr)
                        ent["estandarte_escola"] = True

    # 3B. Galeria do Samba /premiacoes/ para todas as escolas do Especial & Ouro
    target_slugs = sorted({
        s["school_slug"]
        for s in sambas
        if s["grupo"] in ("Grupo Especial", "Série Ouro / Acesso")
    })

    def fetch_prem(slug: str) -> tuple[str, str]:
        url = f"https://www.galeriadosamba.com.br/escolas-de-samba/{slug}/premiacoes/"
        return slug, fetch_cached(url, CACHE_DIR / "galeria_premiacoes" / f"{slug}.html")

    with ThreadPoolExecutor(max_workers=12) as pool:
        for fut in as_completed([pool.submit(fetch_prem, sl) for sl in target_slugs]):
            slug, h_txt = fut.result()
            if not h_txt or "ESTANDARTE DE OURO" not in h_txt.upper():
                continue
            soup = BeautifulSoup(h_txt, "html.parser")
            for tbl in soup.find_all("table"):
                # Verifica se a tabela pertence ao bloco Estandarte de Ouro
                prev = tbl.find_previous(["h2", "h3", "h4", "p", "strong", "span"])
                hdr_txt = tbl.get_text(" ")[:200]
                prev_txt = prev.get_text(" ") if prev else ""
                if "ESTANDARTE DE OURO" not in (prev_txt + " " + hdr_txt).upper():
                    # Também checa contexto de 400 chars antes da tabela no HTML bruto
                    continue
                for tr in tbl.find_all("tr"):
                    cells = [re.sub(r"\s+", " ", c.get_text()).strip() for c in tr.find_all("td")]
                    if len(cells) < 2:
                        continue
                    m_yr = re.match(r"^(19\d{2}|20\d{2})$", cells[0])
                    if not m_yr:
                        continue
                    yr = int(m_yr.group(1))
                    cat = strip_accents(cells[1]).lower()
                    ent = ensure_entry(slug, yr)
                    ent["estandarte_total"] += 1
                    if "samba" in cat:
                        ent["estandarte_samba"] = True
                    if cat in ("escola", "melhor escola") or "melhor escola" in cat:
                        ent["estandarte_escola"] = True
            # Fallback se o layout de Estandarte estiver fora de <table> ou com texto antes
            idx_e = h_txt.upper().find("ESTANDARTE DE OURO")
            if idx_e != -1:
                sub = h_txt[idx_e : idx_e + 35000]
                # Para na próxima premiação importante se houver
                end_m = re.search(r"TAMBORIM DE OURO|ESTRELA DO CARNAVAL|S@MBA-NET|PLACAR", sub[50:], re.I)
                if end_m:
                    sub = sub[: 50 + end_m.start()]
                sub_soup = BeautifulSoup(sub, "html.parser")
                for tr in sub_soup.find_all("tr"):
                    cells = [re.sub(r"\s+", " ", c.get_text()).strip() for c in tr.find_all("td")]
                    if len(cells) < 2:
                        continue
                    m_yr = re.match(r"^(19\d{2}|20\d{2})$", cells[0])
                    if not m_yr:
                        continue
                    yr = int(m_yr.group(1))
                    cat = strip_accents(cells[1]).lower()
                    ent = ensure_entry(slug, yr)
                    # Evita contar dobrado se já contou no loop anterior
                    if ent["estandarte_total"] == 0:
                        pass
                    if "samba" in cat:
                        ent["estandarte_samba"] = True
                    if cat in ("escola", "melhor escola") or "melhor escola" in cat:
                        ent["estandarte_escola"] = True

    return awards


# ---------------------------------------------------------------------------
# 4. CLASSIFICADOR DE TEMAS, CAMPOS SEMÂNTICOS & MODELO MULTIFATORIAL
# ---------------------------------------------------------------------------

def classify_tema(enredo: str, letra: str) -> str:
    enr_toks = tokenize_noacc(enredo)
    let_toks = tokenize_noacc(letra)
    scores: dict[str, int] = {}
    for tema, lex in TEMA_LEXICON.items():
        sc = 0
        for w in enr_toks:
            if w in lex:
                sc += 3
        for w in let_toks:
            if w in lex:
                sc += 1
        scores[tema] = sc
    best_tema, best_sc = max(scores.items(), key=lambda x: x[1])
    if best_sc < 3:
        return "Festa, Folclore & Fantasia"
    return best_tema


def compute_campos(tokens_noacc: list[str]) -> dict[str, float]:
    n = len(tokens_noacc) or 1
    out: dict[str, float] = {}
    for campo, lex in CAMPOS_SEMANTICOS.items():
        hits = sum(1 for w in tokens_noacc if w in lex)
        out[campo] = round((hits / n) * 100.0, 2)
    return out


def count_composers(comp_str: str) -> int | None:
    if not comp_str:
        return None
    low = strip_accents(comp_str).lower().strip()
    if any(x in low for x in ("???", "nao informado", "desconhecido", "ala de compositores", "ala dos compositores")):
        if "," not in low and " e " not in low:
            return None
    # Remove notas entre parênteses
    clean = re.sub(r"\([^)]*\)", "", comp_str)
    parts = re.split(r"\s*,\s*|\s+e\s+|\s*&\s*|\s*/\s*", clean)
    valid = [p.strip() for p in parts if len(p.strip()) >= 2 and "?" not in p]
    return len(valid) if valid else None


def person_tokens(name: str) -> set[str]:
    clean = strip_accents(name or "").lower()
    clean = re.sub(r"\([^)]*\)|comiss[aã]o de carnaval|comissao", " ", clean)
    toks = re.findall(r"[a-z]{3,}", clean)
    ignore = {"filho", "neto", "junior", "mestre", "dona", "tia", "professor", "irmaos"}
    return {t for t in toks if t not in ignore}


def same_team(prev: str | None, cur: str | None) -> bool | None:
    if not prev or not cur:
        return None
    tp = person_tokens(prev)
    tc = person_tokens(cur)
    if not tp or not tc:
        return None
    # Sobreposição de pelo menos 1 nome/sobrenome significativo (ou >= 50% do menor conjunto)
    overlap = len(tp & tc)
    return overlap >= 1 and (overlap >= 2 or overlap / min(len(tp), len(tc)) >= 0.5)


def build_predictive_model(records: list[dict[str, Any]]) -> dict[str, Any]:
    """
    Constrói modelo auditável (pesos Bayesianos aditivos por fator sobre log-odds
    de Vitória/Pódio e delta de Score) para 'overall' e 'grupo_especial'.
    """
    def factor_buckets(s: dict[str, Any]) -> dict[str, str]:
        ord_d = s.get("ordem_desfile")
        if ord_d is None:
            ord_b = "Não informada"
        elif ord_d == 1:
            ord_b = "1ª (Abre a noite)"
        elif ord_d == 2:
            ord_b = "2ª escola"
        elif ord_d == 3:
            ord_b = "3ª escola"
        elif ord_d == 4:
            ord_b = "4ª escola"
        elif ord_d == 5:
            ord_b = "5ª escola"
        else:
            ord_b = "6ª+ (Fecha a noite)"

        dia_b = s.get("dia_desfile") or "Não informado"
        if dia_b in ("Quarta", "Quinta", "Sexta", "Sábado"):
            dia_b = "Sexta / Sábado / Outros"

        wc = s.get("word_count", 0)
        if wc < 120:
            wc_b = "Curta (< 120 palavras)"
        elif wc < 170:
            wc_b = "Média-curta (120–169)"
        elif wc < 220:
            wc_b = "Média-longa (170–219)"
        else:
            wc_b = "Longa (220+ palavras)"

        nc = s.get("num_compositores")
        if nc is None:
            comp_b = "Não informado"
        elif nc <= 2:
            comp_b = "1–2 compositores"
        elif nc <= 5:
            comp_b = "3–5 compositores"
        elif nc <= 8:
            comp_b = "6–8 compositores"
        else:
            comp_b = "9+ compositores"

        return {
            "ordem": ord_b,
            "dia": dia_b,
            "tema": s.get("tema_enredo", "Festa, Folclore & Fantasia"),
            "reedicao": "Reedição" if s.get("is_reedicao") else "Inédito",
            "manteve_carnavalesco": "Manteve" if s.get("manteve_carnavalesco") is True else ("Trocou" if s.get("manteve_carnavalesco") is False else "Sem dado"),
            "manteve_interprete": "Manteve" if s.get("manteve_interprete") is True else ("Trocou" if s.get("manteve_interprete") is False else "Sem dado"),
            "manteve_bateria": "Manteve" if s.get("manteve_bateria") is True else ("Trocou" if s.get("manteve_bateria") is False else "Sem dado"),
            "manteve_casal": "Manteve" if s.get("manteve_casal") is True else ("Trocou" if s.get("manteve_casal") is False else "Sem dado"),
            "defendendo_titulo": "Sim" if s.get("defendendo_titulo") else "Não",
            "subiu_grupo": "Sim" if s.get("subiu_grupo") else "Não",
            "tamanho_letra": wc_b,
            "parceria": comp_b,
            "auto_citacao": "Sim" if s.get("auto_citacao") else "Não",
            "estandarte_escola": "Sim" if s.get("estandarte_escola") else "Não",
            "estandarte_samba": "Sim" if s.get("estandarte_samba") else "Não",
        }

    def fit_subset(subset: list[dict[str, Any]]) -> dict[str, Any]:
        ranked = [s for s in subset if s.get("rank_score") is not None]
        n_tot = len(ranked) or 1
        base_win = sum(1 for s in ranked if s.get("is_campea")) / n_tot
        base_pod = sum(1 for s in ranked if s.get("is_podio")) / n_tot
        base_score = sum(s["rank_score"] for s in ranked) / n_tot

        m_smooth = 20.0
        agg: dict[str, dict[str, dict[str, float]]] = defaultdict(lambda: defaultdict(lambda: {"n": 0, "wins": 0, "pods": 0, "sum_sc": 0.0, "sum_delta": 0.0, "n_delta": 0}))
        for s in ranked:
            fb = factor_buckets(s)
            for fname, fval in fb.items():
                if fval in ("Não informado", "Não informada", "Sem dado"):
                    continue
                b = agg[fname][fval]
                b["n"] += 1
                b["wins"] += 1 if s.get("is_campea") else 0
                b["pods"] += 1 if s.get("is_podio") else 0
                b["sum_sc"] += s["rank_score"]
                if s.get("delta_escola") is not None:
                    b["sum_delta"] += s["delta_escola"]
                    b["n_delta"] += 1

        eps = 1e-4
        base_win_logit = math.log(max(eps, min(1 - eps, base_win)) / max(eps, 1 - base_win))
        base_pod_logit = math.log(max(eps, min(1 - eps, base_pod)) / max(eps, 1 - base_pod))

        factors_out: dict[str, dict[str, Any]] = {}
        for fname, vals in agg.items():
            factors_out[fname] = {}
            for fval, b in vals.items():
                n = b["n"]
                p_win = (b["wins"] + m_smooth * base_win) / (n + m_smooth)
                p_pod = (b["pods"] + m_smooth * base_pod) / (n + m_smooth)
                sc_bayes = (b["sum_sc"] + m_smooth * base_score) / (n + m_smooth)
                delta_avg = (b["sum_delta"] / b["n_delta"]) if b["n_delta"] > 0 else 0.0
                d_win_logit = math.log(max(eps, min(1 - eps, p_win)) / max(eps, 1 - p_win)) - base_win_logit
                d_pod_logit = math.log(max(eps, min(1 - eps, p_pod)) / max(eps, 1 - p_pod)) - base_pod_logit
                factors_out[fname][fval] = {
                    "n": int(n),
                    "wins": int(b["wins"]),
                    "win_pct": round((b["wins"] / n) * 100, 1),
                    "pod_pct": round((b["pods"] / n) * 100, 1),
                    "score_avg": round(b["sum_sc"] / n, 1),
                    "delta_avg": round(delta_avg, 2),
                    "d_win_logit": round(d_win_logit, 4),
                    "d_pod_logit": round(d_pod_logit, 4),
                    "d_score": round(sc_bayes - base_score, 2),
                }

        return {
            "n": n_tot,
            "base_win_pct": round(base_win * 100, 2),
            "base_pod_pct": round(base_pod * 100, 2),
            "base_score": round(base_score, 2),
            "factors": factors_out,
        }

    return {
        "overall": fit_subset(records),
        "grupo_especial": fit_subset([s for s in records if s.get("grupo") == "Grupo Especial"]),
    }


def main() -> None:
    t0 = time.time()
    assert JSON_PATH.exists(), f"Base não encontrada: {JSON_PATH}"
    payload = json.loads(JSON_PATH.read_text(encoding="utf-8"))
    sambas: list[dict[str, Any]] = payload["sambas"]

    # Construir resolvedor de nomes de escola para slug canônico
    school_norm_map: dict[str, str] = {}
    for s in sambas:
        school_norm_map[norm_key(s["school"])] = s["school_slug"]
        school_norm_map[s["school_slug"].replace("-", " ")] = s["school_slug"]

    def resolve_school_name(raw: str) -> str:
        nk = norm_key(raw)
        if not nk:
            return ""
        if nk in WIKI_SCHOOL_ALIASES:
            return WIKI_SCHOOL_ALIASES[nk]
        if nk in school_norm_map:
            return school_norm_map[nk]
        # Tenta remover prefixos "a ", "u ", "p "
        nk2 = re.sub(r"^(?:a|u|p|g|s|i|m)\s+", "", nk)
        if nk2 in WIKI_SCHOOL_ALIASES:
            return WIKI_SCHOOL_ALIASES[nk2]
        # Busca substring em escolas conhecidas (prioriza Grupo Especial / mais frequentes)
        for alias, slug in WIKI_SCHOOL_ALIASES.items():
            if alias in nk or nk in alias:
                if len(alias) >= 5 and len(nk) >= 4:
                    return slug
        for k, slug in school_norm_map.items():
            if len(nk) >= 5 and (nk == k or (nk in k and len(nk) >= len(k) * 0.6)):
                return slug
        return ""

    print("[1/5] Garantindo cache de fichas técnicas 2024-2025 na Galeria do Samba...")
    ensure_2024_2025_galeria_cache(sambas)

    print("[2/5] Coletando notas oficiais por quesito (Wikipedia 1984-2026)...")
    wiki_scores = collect_wiki_scores(resolve_school_name)
    print(f"  Registros com notas por quesito coletados: {len(wiki_scores)}")

    print("[3/5] Coletando premiações Estandarte de Ouro (Wikipedia + Galeria)...")
    estandarte_map = collect_estandarte(sambas, resolve_school_name)
    print(f"  Entradas de Estandarte de Ouro mapeadas: {len(estandarte_map)}")

    carnavalescos_2026 = parse_sambario_2026_carnavalescos(resolve_school_name)

    print("[4/5] Extraindo fichas técnicas, sinopses, temas, campos semânticos e áudio...")
    # Passa por cada samba extraindo ficha técnica + sinopse + notas + estandarte
    for s in sambas:
        slug = s["school_slug"]
        yr = s["year"]
        toks_noacc = tokenize_noacc(s["letra"])
        toks_raw = tokenize_raw(s["letra"])
        tok_set = set(toks_noacc)

        # Galeria cache
        g_path = CACHE_DIR / "galeria_anos" / f"{slug}_{yr}.html"
        if g_path.exists():
            g_html = g_path.read_text(encoding="utf-8", errors="replace")
            ficha = extract_galeria_ficha_and_sinopse(g_html, yr, tok_set)
            for k, v in ficha.items():
                s[k] = v

        # Carnavalesco 2026 via Sambario se ainda não houver
        if (slug, yr) in carnavalescos_2026 and not s.get("carnavalesco"):
            s["carnavalesco"] = carnavalescos_2026[(slug, yr)]

        # Notas por quesito (Wikipedia)
        wk = wiki_scores.get((slug, yr))
        if wk:
            s["nota_samba"] = wk["nota_samba"]
            s["gabaritou_samba"] = wk["gabaritou_samba"]
            s["notas_quesitos"] = wk["notas_quesitos"]
            s["notas_source_url"] = wk["notas_source_url"]
            if not s.get("dia_desfile") and wk.get("wiki_dia"):
                s["dia_desfile"] = wk["wiki_dia"]
            if s.get("ordem_desfile") is None and wk.get("wiki_ordem"):
                s["ordem_desfile"] = wk["wiki_ordem"]

        # Estandarte de Ouro
        est = estandarte_map.get((slug, yr))
        s["estandarte_escola"] = bool(est and est["estandarte_escola"])
        s["estandarte_samba"] = bool(est and est["estandarte_samba"])
        s["estandarte_total"] = int(est["estandarte_total"]) if est else 0

        # Métricas poéticas e temáticas
        s["num_compositores"] = count_composers(s.get("compositores", ""))
        uniq_raw = set(toks_raw)
        s["vocab_unico"] = len(uniq_raw)
        s["indice_repeticao"] = round(len(toks_raw) / len(uniq_raw), 2) if uniq_raw else 1.0
        s["enredo_word_count"] = len(re.findall(r"[a-zà-öø-ÿ]+", (s.get("enredo") or "").lower()))
        s["tema_enredo"] = classify_tema(s.get("enredo", ""), s["letra"])
        s["campos"] = compute_campos(toks_noacc)

        # Auto-citação da escola
        sc_raw_toks = re.findall(r"[a-z]+", strip_accents(s["school"].lower()))
        sc_id_toks = [t for t in sc_raw_toks if len(t) >= 4 and t not in GENERIC_SCHOOL_WORDS]
        if not sc_id_toks:
            sc_id_toks = [t for t in sc_raw_toks if len(t) >= 4]
        lyric_noacc_full = strip_accents(s["letra"].lower())
        s["auto_citacao"] = any(re.search(rf"\b{re.escape(t)}\b", lyric_noacc_full) for t in sc_id_toks)

    print("[5/5] Calculando Delta da escola (WAR), continuidade de equipe e modelo preditivo...")
    # Agrupa por escola e ordena cronologicamente
    by_school: dict[str, list[dict[str, Any]]] = defaultdict(list)
    for s in sambas:
        by_school[s["school_slug"]].append(s)

    div_rank = {
        "Grupo Especial": 5,
        "Série Ouro / Acesso": 4,
        "Série Prata": 3,
        "Série Bronze": 2,
        "Grupo de Avaliação / Outros": 1,
    }

    for slug, items in by_school.items():
        items.sort(key=lambda x: x["year"])

        # Média leave-one-out por escola + divisão (fallback: escola inteira)
        ranked_by_div: dict[str, list[float]] = defaultdict(list)
        all_ranked_scores: list[float] = []
        for it in items:
            if it.get("rank_score") is not None:
                ranked_by_div[it["grupo"]].append(it["rank_score"])
                all_ranked_scores.append(it["rank_score"])

        seen_enredos: set[str] = set()
        prev_item: dict[str, Any] | None = None
        for it in items:
            # Reedição
            enr_norm = norm_key(it.get("enredo", ""))
            is_re = "reedi" in strip_accents(it.get("enredo", "")).lower() or (
                bool(enr_norm) and len(enr_norm) > 6 and enr_norm in seen_enredos
            )
            it["is_reedicao"] = is_re
            if enr_norm:
                seen_enredos.add(enr_norm)

            # Delta da escola (leave-one-out)
            rs = it.get("rank_score")
            if rs is not None:
                div_scores = ranked_by_div[it["grupo"]]
                if len(div_scores) >= 4:
                    mean_other = (sum(div_scores) - rs) / (len(div_scores) - 1)
                elif len(all_ranked_scores) >= 3:
                    mean_other = (sum(all_ranked_scores) - rs) / (len(all_ranked_scores) - 1)
                else:
                    mean_other = None
                if mean_other is not None:
                    it["escola_media_hist"] = round(mean_other, 2)
                    it["delta_escola"] = round(rs - mean_other, 2)

            # Continuidade em relação ao desfile anterior da escola (até 2 anos de gap máximo)
            if prev_item is not None and (it["year"] - prev_item["year"]) <= 2:
                it["manteve_carnavalesco"] = same_team(prev_item.get("carnavalesco"), it.get("carnavalesco"))
                it["manteve_interprete"] = same_team(prev_item.get("interprete"), it.get("interprete"))
                it["manteve_bateria"] = same_team(prev_item.get("direcao_bateria"), it.get("direcao_bateria"))
                it["manteve_casal"] = same_team(prev_item.get("casal_mspb"), it.get("casal_mspb"))
                it["subiu_grupo"] = div_rank.get(it["grupo"], 0) > div_rank.get(prev_item["grupo"], 0)
                it["defendendo_titulo"] = bool(prev_item.get("is_campea") and prev_item["grupo"] == it["grupo"])
            else:
                it["manteve_carnavalesco"] = None
                it["manteve_interprete"] = None
                it["manteve_bateria"] = None
                it["manteve_casal"] = None
                it["subiu_grupo"] = False
                it["defendendo_titulo"] = False

            prev_item = it

    # Treinar modelo preditivo auditável
    model_data = build_predictive_model(sambas)
    payload["model"] = model_data

    # Atualiza meta
    meta = payload["meta"]
    meta["generated_at"] = dt.datetime.now(dt.timezone.utc).astimezone().isoformat(timespec="seconds")
    meta["with_desfile_order"] = sum(1 for s in sambas if s.get("ordem_desfile") is not None)
    meta["with_carnavalesco"] = sum(1 for s in sambas if s.get("carnavalesco"))
    meta["with_nota_samba"] = sum(1 for s in sambas if s.get("nota_samba") is not None)
    meta["with_estandarte"] = sum(1 for s in sambas if s.get("estandarte_escola") or s.get("estandarte_samba"))
    meta["with_sinopse"] = sum(1 for s in sambas if s.get("has_sinopse"))
    meta["with_audio"] = sum(1 for s in sambas if s.get("audio_url"))

    # Exporta JSON, JS e CSV
    JSON_PATH.write_text(json.dumps(payload, ensure_ascii=False, indent=2), encoding="utf-8")
    JS_PATH.write_text("window.SAMBAS_DB = " + json.dumps(payload, ensure_ascii=False, separators=(",", ":")) + ";\n", encoding="utf-8")

    csv_cols = [
        "id", "year", "decade", "school_slug", "school", "grupo",
        "posicao", "total_grupo", "pontos", "rank_score", "delta_escola", "is_campea", "is_podio",
        "ordem_desfile", "dia_desfile", "local_desfile",
        "tema_enredo", "is_reedicao", "nota_samba", "gabaritou_samba",
        "estandarte_escola", "estandarte_samba", "estandarte_total",
        "enredo", "compositores", "num_compositores", "interprete", "carnavalesco",
        "direcao_bateria", "casal_mspb", "comissao_frente",
        "manteve_carnavalesco", "manteve_interprete", "manteve_bateria", "manteve_casal",
        "subiu_grupo", "defendendo_titulo", "sinopse_overlap", "audio_url",
        "word_count", "vocab_unico", "indice_repeticao", "auto_citacao",
        "source", "source_url", "resultado_source_url", "notas_source_url", "letra",
    ]
    with CSV_PATH.open("w", encoding="utf-8-sig", newline="") as f:
        w = csv.DictWriter(f, fieldnames=csv_cols, extrasaction="ignore")
        w.writeheader()
        w.writerows(sambas)

    print("\n=== ENRIQUECIMENTO CONCLUÍDO ===")
    for p in (JSON_PATH, JS_PATH, CSV_PATH):
        print(f"  {p} ({p.stat().st_size / (1024 * 1024):.2f} MB)")
    print(json.dumps(meta, ensure_ascii=False, indent=2))
    print(f"Concluído em {time.time() - t0:.1f}s")


if __name__ == "__main__":
    main()
