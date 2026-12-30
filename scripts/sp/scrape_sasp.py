#!/usr/bin/env python3
"""
Coletor, parser e normalizador do acervo do Carnaval de São Paulo
(SASP / Carnaval Paulistano: https://www.carnavalpaulistano.com.br/)
Abrange TODAS as divisões disponíveis (Especial, Acesso 1, Acesso 2, UESP/Bairros,
Blocos/Outros) de 1949 a 2027.

Usa apenas stdlib + requests (sem bs4/lxml).
Salva cache local em scraper_cache/sp/ e gera scraper_cache/sp/sasp_raw.json.
"""

from __future__ import annotations

import datetime as dt
import html as html_lib
import json
import re
import threading
import time
import unicodedata
from concurrent.futures import ThreadPoolExecutor, as_completed
from pathlib import Path
from typing import Any

import requests

BASE_DIR = Path(__file__).resolve().parent.parent.parent
CACHE_DIR = BASE_DIR / "scraper_cache" / "sp"
ANOS_CACHE = CACHE_DIR / "anos"
DESFILES_CACHE = CACHE_DIR / "desfiles"
RAW_OUT = CACHE_DIR / "sasp_raw.json"

BASE_URL = "https://www.carnavalpaulistano.com.br"
HEADERS = {
    "User-Agent": (
        "Mozilla/5.0 (Windows NT 10.0; Win64; x64) "
        "AppleWebKit/537.36 (KHTML, like Gecko) Chrome/126.0.0.0 Safari/537.36"
    ),
    "Accept-Language": "pt-BR,pt;q=0.9,en;q=0.8",
}
WEEKDAYS_PT = ["Segunda", "Terça", "Quarta", "Quinta", "Sexta", "Sábado", "Domingo"]
MAX_WORKERS = 8
REQUEST_TIMEOUT = 25

_thread_local = threading.local()


def get_session() -> requests.Session:
    if not hasattr(_thread_local, "session"):
        s = requests.Session()
        s.headers.update(HEADERS)
        _thread_local.session = s
    return _thread_local.session


def fetch_cached(url: str, cache_path: Path, force: bool = False, retries: int = 3) -> str:
    if cache_path.exists() and not force and cache_path.stat().st_size > 200:
        return cache_path.read_text(encoding="utf-8", errors="replace")

    cache_path.parent.mkdir(parents=True, exist_ok=True)
    last_err: Exception | None = None
    for attempt in range(retries):
        try:
            r = get_session().get(url, timeout=REQUEST_TIMEOUT)
            if r.status_code == 404:
                return ""
            if r.status_code >= 500 or r.status_code == 429:
                time.sleep(1.5 * (attempt + 1))
                continue
            r.raise_for_status()
            # SASP serves mostly windows-1252 / iso-8859-1, occasionally UTF-8
            raw = r.content
            try:
                text = raw.decode("utf-8")
            except UnicodeDecodeError:
                text = raw.decode("cp1252", errors="replace")
            cache_path.write_text(text, encoding="utf-8")
            return text
        except Exception as e:
            last_err = e
            time.sleep(1.0 * (attempt + 1))
    if last_err:
        print(f"  [WARN] Falha ao baixar {url}: {last_err}")
    return ""


def strip_accents(s: str) -> str:
    return "".join(
        ch for ch in unicodedata.normalize("NFKD", str(s or "")) if not unicodedata.combining(ch)
    )


def slugify(s: str) -> str:
    t = strip_accents(s).lower()
    t = re.sub(r"[^a-z0-9]+", "-", t).strip("-")
    return re.sub(r"-{2,}", "-", t)


def clean_inline(s: str) -> str:
    s = re.sub(r"<script[^>]*>.*?</script>", " ", s, flags=re.S | re.I)
    s = re.sub(r"<style[^>]*>.*?</style>", " ", s, flags=re.S | re.I)
    s = re.sub(r"<[^>]+>", " ", s)
    s = html_lib.unescape(s)
    s = s.replace("\xa0", " ").replace("\r", " ").replace("\n", " ")
    s = re.sub(r"\s+", " ", s).strip()
    return s


def clean_field_val(val: str) -> str:
    v = clean_inline(val)
    if not v:
        return ""
    low = strip_accents(v).lower().strip()
    if low in {
        "nao consta", "nao informado", "nao houve", "nao definido", "nao divulgado",
        "-", "--", "---", ",", ".", "...", "?", "??", "???", "x", "n/c", "nc", "n/i",
        "sem dados", "aguardando", "em breve",
    }:
        return ""
    v = re.sub(r"^[,\s;\-]+|[,\s;\-]+$", "", v).strip()
    return v


def clean_school_name(full_name: str) -> str:
    s = re.sub(r"\.{2,}\s*$", "", full_name.strip())
    s = re.sub(r"\s+", " ", s).strip()
    # Remove common Brazilian school-of-samba legal prefixes
    prefix_re = re.compile(
        r"^(?:"
        r"G\.?\s*R\.?\s*C\.?\s*S\.?\s*E\.?\s*S\.?|"
        r"G\.?\s*R\.?\s*E\.?\s*S\.?|"
        r"G\.?\s*R\.?\s*C\.?\s*E\.?\s*S\.?|"
        r"G\.?\s*R\.?\s*C\.?\s*B\.?\s*C\.?|"
        r"G\.?\s*R\.?\s*B\.?\s*C\.?|"
        r"S\.?\s*R\.?\s*B\.?\s*C\.?|"
        r"S\.?\s*R\.?\s*C\.?\s*S\.?|"
        r"S\.?\s*R\.?\s*E\.?\s*S\.?|"
        r"S\.?\s*C\.?\s*E\.?\s*S\.?|"
        r"E\.?\s*S\.?|"
        r"C\.?\s*C\.?\s*E\.?\s*S\.?|"
        r"C\.?\s*R\.?\s*E\.?\s*S\.?|"
        r"A\.?\s*C\.?\s*E\.?\s*S\.?|"
        r"A\.?\s*R\.?\s*C\.?\s*E\.?\s*S\.?|"
        r"B\.?\s*C\.?|"
        r"GRCSES|GRES|GRCES|GRCBC|GRBC|SRBC|SRES|ACES|CCES"
        r")\s+",
        re.I,
    )
    cleaned = prefix_re.sub("", s).strip()
    # Title-case ALL CAPS names preserving Portuguese prepositions
    if cleaned.isupper() and len(cleaned) > 3:
        minor = {"de", "da", "do", "das", "dos", "e", "em", "na", "no", "para"}
        parts = []
        for idx, tok in enumerate(cleaned.lower().split()):
            if idx > 0 and tok in minor:
                parts.append(tok)
            elif "-" in tok:
                parts.append("-".join(p.capitalize() for p in tok.split("-")))
            elif tok in {"x-9", "sp", "ii", "iii", "iv"}:
                parts.append(tok.upper())
            else:
                parts.append(tok.capitalize())
        cleaned = " ".join(parts)
    # Fix common acronyms
    cleaned = re.sub(r"\bX-9\b", "X-9", cleaned, flags=re.I)
    cleaned = re.sub(r"\bIi\b", "II", cleaned)
    cleaned = re.sub(r"\bIii\b", "III", cleaned)
    cleaned = re.sub(r"\bSp\b", "SP", cleaned)
    return cleaned or s


def normalize_grupo(grupo_raw: str, year: int) -> tuple[str, bool]:
    """Returns (canonical_grupo, is_bloco)."""
    raw = strip_accents(grupo_raw).lower().strip()
    if not raw:
        return ("Acesso de Bairros / Outros", False)

    if "bloco" in raw or "cordao" in raw:
        return ("Blocos", True)

    # Grupo Especial (1ª divisão)
    if re.search(r"\bespecial\b", raw) and "bairro" not in raw:
        return ("Grupo Especial", False)
    if year < 1990 and re.search(r"\b(grupo\s*1|1[ºo°]?\s*grupo|primeira\s*divisao|1a?\s*divisao)\b", raw):
        return ("Grupo Especial", False)
    if year < 1990 and re.search(r"\bgrupo\s*i\b", raw):
        return ("Grupo Especial", False)

    # Especial de Bairros (UESP top tier)
    if "especial" in raw and "bairro" in raw:
        return ("Especial de Bairros", False)

    # Acesso 2
    if re.search(r"acesso\s*(2|ii)\b", raw):
        return ("Acesso 2", False)

    # Acesso 1 (inclui "Grupo de Acesso" único histórico e Grupo 1 pós-1990)
    if re.search(r"\bacesso\b", raw) and "bairro" not in raw:
        return ("Acesso 1", False)
    if year >= 1990 and re.search(r"\b(grupo\s*1|1[ºo°]?\s*grupo|grupo\s*i|grupo\s*1\s*-?\s*uesp)\b", raw):
        if "uesp" in raw and year >= 2000:
            return ("Especial de Bairros", False)
        return ("Acesso 1", False)
    if year < 1990 and re.search(r"\b(grupo\s*2|2[ºo°]?\s*grupo|grupo\s*ii|segunda\s*divisao)\b", raw):
        return ("Acesso 1", False)

    # Acesso 2 / Grupo 2 / Grupo 2-UESP
    if re.search(r"\b(grupo\s*2|2[ºo°]?\s*grupo|grupo\s*ii)\b", raw):
        if "uesp" in raw and year >= 2000:
            return ("Acesso de Bairros / Outros", False)
        return ("Acesso 2", False)

    return ("Acesso de Bairros / Outros", False)


def parse_int(val: str) -> int | None:
    if not val:
        return None
    m = re.search(r"\d+", val.replace(".", ""))
    return int(m.group(0)) if m else None


def parse_float(val: str) -> float | None:
    if not val:
        return None
    m = re.search(r"(-?\d+(?:[.,]\d+)?)", val)
    if not m:
        return None
    try:
        return float(m.group(1).replace(",", "."))
    except ValueError:
        return None


def parse_date_weekday(val: str) -> tuple[str, str]:
    m = re.search(r"(\d{1,2})/(\d{1,2})/(\d{4})", val)
    if not m:
        return (val, "")
    d, mo, y = int(m.group(1)), int(m.group(2)), int(m.group(3))
    try:
        wd = WEEKDAYS_PT[dt.date(y, mo, d).weekday()]
        return (f"{d:02d}/{mo:02d}/{y:04d}", wd)
    except ValueError:
        return (f"{d:02d}/{mo:02d}/{y:04d}", "")


def clean_lyrics_block(raw_html: str) -> str:
    txt = re.sub(r"<script[^>]*>.*?</script>", "", raw_html, flags=re.S | re.I)
    txt = re.sub(r"<style[^>]*>.*?</style>", "", txt, flags=re.S | re.I)
    txt = re.sub(r"<!--.*?-->", "", txt, flags=re.S)
    txt = re.sub(r"<br\s*/?>", "\n", txt, flags=re.I)
    txt = re.sub(r"</p\s*>", "\n\n", txt, flags=re.I)
    txt = re.sub(r"</div\s*>", "\n", txt, flags=re.I)
    txt = re.sub(r"</tr\s*>", "\n", txt, flags=re.I)
    txt = re.sub(r"<[^>]+>", "", txt)
    txt = html_lib.unescape(txt)
    txt = txt.replace("\xa0", " ").replace("\r\n", "\n").replace("\r", "\n")
    lines = []
    for line in txt.split("\n"):
        l = re.sub(r"[ \t]+", " ", line).strip()
        # Drop boilerplate lines from SASP Word/FrontPage HTML
        low = strip_accents(l).lower()
        if any(p in low for p in [
            "nova pagina", "versao estudio", "versao da escola", "ao vivo da avenida",
            "clique aqui", "ouca o samba", "todos os direitos reservados", "sasp - sociedade",
            "carnaval paulistano", "document.on",
        ]):
            continue
        lines.append(l)
    joined = "\n".join(lines)
    joined = re.sub(r"\n{3,}", "\n\n", joined).strip()
    return joined


def parse_desfile_page(desfile_id: str, html_text: str, year_hint: int | None = None) -> dict[str, Any] | None:
    if not html_text or len(html_text) < 400:
        return None

    # Header: ::.. CARNAVAL 2025 - G.R.C.S.E.S. VAI-VAI..
    hm = re.search(r"CARNAVAL\s+(\d{4})\s*[-–]\s*([^<\n]+)", html_text, re.I)
    year = int(hm.group(1)) if hm else year_hint
    if not year:
        return None
    school_full = html_lib.unescape(hm.group(2)).strip() if hm else ""
    school_full = re.sub(r"\.{2,}\s*$", "", school_full).strip()
    school_full = re.sub(r"\s+", " ", school_full)

    # School numeric ID from SASP
    em = re.search(r"a_escola\.asp\?rg_escola=(\d+)", html_text, re.I)
    rg_escola = em.group(1) if em else ""

    # School logo URL if present
    lm = re.search(r'src=["\']([^"\']*(?:bandeira|logo|brasao|escudo|conteudo/escola/\d+/[^"\']+\.(?:gif|jpg|jpeg|png)))["\']', html_text, re.I)
    logo_url = ""
    if lm:
        lu = lm.group(1).strip()
        logo_url = lu if lu.startswith("http") else f"{BASE_URL}/{lu.lstrip('/')}"

    # Extract FICHA TÉCNICA section up to SAMBA-DE-ENREDO or SINOPSE
    fi = re.search(r"FICHA\s+T(?:&Eacute;|É|E)CNICA", html_text, re.I)
    ficha_end = len(html_text)
    if fi:
        end_m = re.search(r"(?:SAMBA[\-\s]+DE[\-\s]+ENREDO|SAMBA[\-\s]+ENREDO|SINOPSE\s+DO\s+ENREDO)", html_text[fi.start():], re.I)
        if end_m:
            ficha_end = fi.start() + end_m.start()
        ficha_html = html_text[fi.start():ficha_end]
    else:
        ficha_html = html_text[:15000]

    # Parse <td>label</td><td>value</td> pairs cleanly (tolerating unclosed <tr>)
    tds = re.findall(r"<td[^>]*>(.*?)</td>", ficha_html, flags=re.S | re.I)
    fields: dict[str, str] = {}
    raw_field_html: dict[str, str] = {}
    i = 0
    while i < len(tds) - 1:
        k_raw = clean_inline(tds[i]).rstrip(":").strip()
        k = strip_accents(k_raw).lower()
        if k in {
            "data", "ordem de entrada", "enredo", "carnavalesco", "grupo",
            "classificacao", "pontuacao total", "nº de componentes", "no de componentes",
            "n° de componentes", "componentes", "nº de alegorias", "no de alegorias",
            "n° de alegorias", "alegorias", "nº de alas", "no de alas", "n° de alas",
            "alas", "presidente", "diretor de carnaval", "direcao de carnaval",
            "diretoria de harmonia", "diretor de harmonia", "direcao de harmonia",
            "mestre de bateria", "bateria", "interprete",
            "coreografo da comissao de frente", "comissao de frente",
            "rainha de bateria", "mestre-sala", "mestre sala", "porta-bandeira",
            "porta bandeira",
        }:
            fields[k] = clean_field_val(tds[i + 1])
            raw_field_html[k] = tds[i + 1]
            i += 2
            continue
        i += 1

    # Check if justificativa.pdf link is inside Pontuação Total
    just_url = ""
    jm = re.search(r'href=["\']([^"\']*justificativa[^"\']*\.pdf)["\']', html_text, re.I)
    if jm:
        ju = jm.group(1).strip()
        just_url = ju if ju.startswith("http") else f"{BASE_URL}/{ju.lstrip('/')}"

    # Audio MP3 URLs
    mp3s = sorted(set(re.findall(r'https?://[^"\'<>\s]+\.mp3|/conteudo/[^"\'<>\s]+\.mp3', html_text, re.I)))
    audio_urls: dict[str, str] = {}
    for m in mp3s:
        full_m = m if m.startswith("http") else f"{BASE_URL}/{m.lstrip('/')}"
        ml = full_m.lower()
        if "aovivo" in ml:
            audio_urls["ao_vivo"] = full_m
        elif "sambaod" in ml:
            audio_urls["escola"] = full_m
        elif "samba" in ml:
            audio_urls["estudio"] = full_m
        else:
            audio_urls.setdefault("outro", full_m)
    audio_url = audio_urls.get("estudio") or audio_urls.get("ao_vivo") or audio_urls.get("escola") or audio_urls.get("outro") or ""

    # Parse SAMBA-DE-ENREDO (compositores + letra) and SINOPSE DO ENREDO
    compositores = ""
    letra = ""
    sinopse = ""

    sm = re.search(r"(?:SAMBA[\-\s]+DE[\-\s]+ENREDO|SAMBA[\-\s]+ENREDO)", html_text, re.I)
    sin_m = re.search(r"SINOPSE\s+DO\s+ENREDO", html_text, re.I)
    gal_m = re.search(r"(?:GALERIA\s+DE\s+FOTOS|DESFILE\s+COMPLETO|RELA(?:&Ccedil;|Ç)ÃO\s+DE\s+FOTOS|class=[\"']rodape|<!--\s*rodape)", html_text, re.I)

    if sm:
        s_start = sm.end()
        s_end = sin_m.start() if (sin_m and sin_m.start() > s_start) else (gal_m.start() if (gal_m and gal_m.start() > s_start) else len(html_text))
        # Clamp at closing footer table
        samba_chunk = html_text[s_start:min(s_end, s_start + 30000)]
        cm = re.search(r"COMPOSITORES?\s*:\s*([^<\n]+)", samba_chunk, re.I)
        if cm:
            compositores = clean_field_val(cm.group(1))
            # Strip compositores line out of lyrics chunk
            samba_body = samba_chunk[cm.end():]
        else:
            samba_body = samba_chunk
        # Stop at obvious end-of-content markers (copyright/footer)
        end_body = re.search(r"(?:</form>|</td>\s*</tr>\s*</table>\s*</td>\s*</tr>\s*</table>\s*<table[^>]*>\s*<tr[^>]*>\s*<td[^>]*>\s*<div[^>]*>\s*<span[^>]*>\s*Copyright|SASP\s*-\s*Sociedade\s+Amantes|Todos\s+os\s+direitos\s+reservados|Desenvolvido\s+por|google-analytics)", samba_body, re.I)
        if end_body:
            samba_body = samba_body[:end_body.start()]
        # Sometimes SASP repeats the school name / title before compositores or at start
        letra = clean_lyrics_block(samba_body)
        if letra:
            # Remove leading garbage single-line like school name repeated right after compositores
            first_lines = letra.split("\n")
            while first_lines and not first_lines[0].strip():
                first_lines.pop(0)
            if first_lines and len(first_lines[0]) < 80 and "http" in first_lines[0].lower():
                first_lines.pop(0)
            letra = "\n".join(first_lines).strip()
        if len(letra) < 25:
            letra = ""

    if sin_m:
        sin_start = sin_m.end()
        sin_end = len(html_text)
        end_sin = re.search(r"(?:GALERIA\s+DE\s+FOTOS|Todos\s+os\s+direitos\s+reservados|SASP\s*-\s*Sociedade\s+Amantes|Desenvolvido\s+por|www\.carnavalpaulistano\.com\.br/a_equipe|Copyright)", html_text[sin_start:sin_start + 35000], re.I)
        if end_sin:
            sin_end = sin_start + end_sin.start()
        else:
            sin_end = min(len(html_text), sin_start + 25000)
        sinopse = clean_lyrics_block(html_text[sin_start:sin_end])
        if len(sinopse) < 40:
            sinopse = ""

    # Normalize fields
    grupo_raw = fields.get("grupo", "")
    grupo, is_bloco = normalize_grupo(grupo_raw, year)
    data_str, dia_desfile = parse_date_weekday(fields.get("data", ""))
    ordem = parse_int(fields.get("ordem de entrada", ""))
    posicao = parse_int(fields.get("classificacao", ""))
    pontos = parse_float(fields.get("pontuacao total", ""))
    # Ignore placeholder scores like 0 when no classification exists
    if pontos is not None and pontos == 0 and posicao is None:
        pontos = None

    ms = fields.get("mestre-sala") or fields.get("mestre sala") or ""
    pb = fields.get("porta-bandeira") or fields.get("porta bandeira") or ""
    if ms and pb:
        casal_mspb = f"{ms} e {pb}"
    else:
        casal_mspb = ms or pb

    school_clean = clean_school_name(school_full)
    if not school_clean:
        return None

    return {
        "circuit": "sp",
        "sasp_desfile_id": str(desfile_id),
        "sasp_escola_id": rg_escola,
        "school_full": school_full,
        "school": school_clean,
        "school_slug": slugify(school_clean),
        "year": year,
        "decade": (year // 10) * 10,
        "grupo_raw": grupo_raw,
        "grupo": grupo,
        "is_bloco": is_bloco,
        "data_desfile": data_str,
        "dia_desfile": dia_desfile,
        "ordem_desfile": ordem,
        "enredo": fields.get("enredo", ""),
        "carnavalesco": fields.get("carnavalesco", ""),
        "posicao": posicao,
        "pontos": pontos,
        "justificativa_url": just_url,
        "componentes": parse_int(
            fields.get("nº de componentes") or fields.get("no de componentes")
            or fields.get("n° de componentes") or fields.get("componentes") or ""
        ),
        "num_alegorias": parse_int(
            fields.get("nº de alegorias") or fields.get("no de alegorias")
            or fields.get("n° de alegorias") or fields.get("alegorias") or ""
        ),
        "num_alas": parse_int(
            fields.get("nº de alas") or fields.get("no de alas")
            or fields.get("n° de alas") or fields.get("alas") or ""
        ),
        "presidente": fields.get("presidente", ""),
        "direcao_carnaval": fields.get("diretor de carnaval") or fields.get("direcao de carnaval") or "",
        "direcao_harmonia": fields.get("diretoria de harmonia") or fields.get("diretor de harmonia") or fields.get("direcao de harmonia") or "",
        "direcao_bateria": fields.get("mestre de bateria") or fields.get("bateria") or "",
        "interprete": fields.get("interprete", ""),
        "comissao_frente": fields.get("coreografo da comissao de frente") or fields.get("comissao de frente") or "",
        "rainha_bateria": fields.get("rainha de bateria", ""),
        "casal_mspb": casal_mspb,
        "compositores": compositores,
        "letra": letra,
        "sinopse": sinopse,
        "audio_url": audio_url,
        "audio_urls": audio_urls,
        "logo_url": logo_url,
        "source": "SASP / Carnaval Paulistano",
        "source_url": f"{BASE_URL}/a_escola_carnaval_dados.asp?rg_carnaval={desfile_id}",
    }


def main() -> None:
    CACHE_DIR.mkdir(parents=True, exist_ok=True)
    ANOS_CACHE.mkdir(parents=True, exist_ok=True)
    DESFILES_CACHE.mkdir(parents=True, exist_ok=True)

    print("[1/4] Baixando índice A_CARNAVAIS.asp ...")
    idx_html = fetch_cached(f"{BASE_URL}/A_CARNAVAIS.asp", CACHE_DIR / "index_carnavais.html")
    years = sorted(set(int(y) for y in re.findall(r"a_carnaval\.asp\?rg_carnaval=(\d{4})", idx_html, re.I)))
    print(f"  -> {len(years)} anos encontrados: {years[0]}–{years[-1]}")

    print("[2/4] Baixando páginas anuais a_carnaval.asp ...")
    year_to_ids: dict[int, list[str]] = {}
    all_id_year: list[tuple[str, int]] = []
    seen_ids: set[str] = set()

    def dl_year(yr: int) -> tuple[int, list[str]]:
        yh = fetch_cached(f"{BASE_URL}/a_carnaval.asp?rg_carnaval={yr}", ANOS_CACHE / f"{yr}.html")
        ids = sorted(set(re.findall(r"a_escola_carnaval_dados\.asp\?rg_carnaval=(\d+)", yh, re.I)), key=int)
        return yr, ids

    with ThreadPoolExecutor(max_workers=MAX_WORKERS) as ex:
        futs = [ex.submit(dl_year, yr) for yr in years]
        for fut in as_completed(futs):
            yr, ids = fut.result()
            year_to_ids[yr] = ids

    for yr in sorted(year_to_ids):
        for did in year_to_ids[yr]:
            if did not in seen_ids:
                seen_ids.add(did)
                all_id_year.append((did, yr))

    print(f"  -> {len(all_id_year)} desfiles únicos listados em {len(year_to_ids)} anos.")

    print(f"[3/4] Baixando e parseando {len(all_id_year)} páginas de desfile (workers={MAX_WORKERS}) ...")
    records: list[dict[str, Any]] = []
    errors = 0
    done = 0

    def dl_and_parse(item: tuple[str, int]) -> dict[str, Any] | None:
        did, yr = item
        dh = fetch_cached(f"{BASE_URL}/a_escola_carnaval_dados.asp?rg_carnaval={did}", DESFILES_CACHE / f"{did}.html")
        if not dh:
            return None
        return parse_desfile_page(did, dh, year_hint=yr)

    t0 = time.time()
    with ThreadPoolExecutor(max_workers=MAX_WORKERS) as ex:
        futs = [ex.submit(dl_and_parse, it) for it in all_id_year]
        for fut in as_completed(futs):
            done += 1
            rec = fut.result()
            if rec:
                records.append(rec)
            else:
                errors += 1
            if done % 500 == 0 or done == len(all_id_year):
                elapsed = time.time() - t0
                print(f"  ... {done}/{len(all_id_year)} ({len(records)} ok, {errors} vazios/erro, {elapsed:.1f}s)")

    print("[4/4] Canonicalizando nomes/slugs por rg_escola ...")
    # Pick the most recent / most frequent clean name for each SASP rg_escola
    by_eid: dict[str, list[dict[str, Any]]] = {}
    for r in records:
        eid = r.get("sasp_escola_id") or ""
        if eid:
            by_eid.setdefault(eid, []).append(r)

    eid_canonical: dict[str, tuple[str, str]] = {}
    for eid, recs in by_eid.items():
        # Prefer name from latest year
        latest = max(recs, key=lambda x: (x["year"], len(x.get("school", ""))))
        cname = latest["school"]
        cslug = slugify(cname)
        eid_canonical[eid] = (cname, cslug)

    for r in records:
        eid = r.get("sasp_escola_id") or ""
        if eid and eid in eid_canonical:
            r["school"], r["school_slug"] = eid_canonical[eid]

    records.sort(key=lambda x: (x["year"], x["grupo"], x["posicao"] or 999, x["school_slug"]))

    # Assign unique Passarela IDs prefixed with sp:
    id_counts: dict[str, int] = {}
    for r in records:
        base_id = f"sp:{r['school_slug']}-{r['year']}"
        if base_id not in id_counts:
            id_counts[base_id] = 1
            r["id"] = base_id
        else:
            id_counts[base_id] += 1
            r["id"] = f"{base_id}-{id_counts[base_id]}"

    payload = {
        "generated_at": dt.datetime.now(dt.timezone.utc).isoformat(),
        "source": "https://www.carnavalpaulistano.com.br/",
        "total_records": len(records),
        "total_errors": errors,
        "years": sorted(year_to_ids.keys()),
        "records": records,
    }
    RAW_OUT.write_text(json.dumps(payload, ensure_ascii=False, indent=2), encoding="utf-8")

    # Quick summary
    from collections import Counter
    grp_c = Counter(r["grupo"] for r in records)
    with_letra = sum(1 for r in records if r.get("letra"))
    with_sinopse = sum(1 for r in records if r.get("sinopse"))
    with_audio = sum(1 for r in records if r.get("audio_url"))
    with_pos = sum(1 for r in records if r.get("posicao") is not None)
    print(f"\nCONCLUÍDO! Salvo em {RAW_OUT}")
    print(f"  Total registros: {len(records)} | Escolas/blocos únicos: {len(set(r['school_slug'] for r in records))}")
    print(f"  Com letra: {with_letra} | Com sinopse: {with_sinopse} | Com áudio: {with_audio} | Com colocação: {with_pos}")
    print(f"  Distribuição por grupo: {dict(grp_c.most_common())}")


if __name__ == "__main__":
    main()
