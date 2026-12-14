#!/usr/bin/env python3
"""
Enriquecimento histórico em lote para todos os dossiês com ano <= 2009.

Preserva integralmente o modelo-base `beija-flor-de-nilopolis-1989`.
Usa apenas fontes abertas e públicas (sem contornar CAPTCHA):
  - Wikimedia Commons API (fotos com licença aberta + filtro estrito de relevância)
  - Hemeroteca Digital Brasileira (apenas busca pública GET para contar ocorrências
    reais e gerar links diretos por periódico, bib e pagfis)
  - Metadados factuais reais de data/sambas.json + do próprio dossiê JSON

Cache persistente em `scraper_cache/historic/<enredo_id>.json` (suporta `--resume`).

Uso:
  python scripts/batch_enrich_historic.py --resume
  python scripts/batch_enrich_historic.py --limit 10 --resume
"""

from __future__ import annotations

import argparse
import html as html_lib
import http.cookiejar
import json
import re
import ssl
import sys
import time
import unicodedata
import urllib.error
import urllib.parse
import urllib.request
from datetime import datetime, timezone
from pathlib import Path

BASE_DIR = Path(__file__).resolve().parent.parent
ENREDOS_DIR = BASE_DIR / "content" / "enredos"
SAMBAS_JSON = BASE_DIR / "data" / "sambas.json"
CACHE_DIR = BASE_DIR / "scraper_cache" / "historic"

PROTECTED_IDS = {"beija-flor-de-nilopolis-1989"}

USER_AGENT = "PassarelaDados/1.0 (https://passareladados.vercel.app; contato@passareladados.vercel.app)"
BROWSER_UA = (
    "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 "
    "(KHTML, like Gecko) Chrome/131.0.0.0 Safari/537.36"
)

ALLOWED_MIMES = {"image/jpeg", "image/png", "image/webp"}

# Catálogo expandido de periódicos cariocas na Hemeroteca Digital (1930-2009)
RJ_PERIODICOS: list[dict] = [
    # 2000-2009
    {"bib": "030015_12", "nome": "Jornal do Brasil (RJ)", "periodo": "2000 a 2009", "inicio": 2000, "fim": 2009},
    {"bib": "154083_06", "nome": "Tribuna da Imprensa (RJ)", "periodo": "2000 a 2009", "inicio": 2000, "fim": 2009},
    {"bib": "100439_14", "nome": "O Fluminense (RJ)", "periodo": "2000 a 2009", "inicio": 2000, "fim": 2009},
    {"bib": "112518_07", "nome": "Jornal dos Sports (RJ)", "periodo": "2000 a 2009", "inicio": 2000, "fim": 2009},
    # 1990-1999
    {"bib": "030015_11", "nome": "Jornal do Brasil (RJ)", "periodo": "1990 a 1999", "inicio": 1990, "fim": 1999},
    {"bib": "154083_05", "nome": "Tribuna da Imprensa (RJ)", "periodo": "1990 a 1999", "inicio": 1990, "fim": 1999},
    {"bib": "100439_13", "nome": "O Fluminense (RJ)", "periodo": "1990 a 1999", "inicio": 1990, "fim": 1999},
    {"bib": "112518_06", "nome": "Jornal dos Sports (RJ)", "periodo": "1990 a 1999", "inicio": 1990, "fim": 1999},
    # 1980-1989
    {"bib": "030015_10", "nome": "Jornal do Brasil (RJ)", "periodo": "1980 a 1989", "inicio": 1980, "fim": 1989},
    {"bib": "154083_04", "nome": "Tribuna da Imprensa (RJ)", "periodo": "1980 a 1989", "inicio": 1980, "fim": 1989},
    {"bib": "100439_12", "nome": "O Fluminense (RJ)", "periodo": "1980 a 1989", "inicio": 1980, "fim": 1989},
    {"bib": "112518_05", "nome": "Jornal dos Sports (RJ)", "periodo": "1980 a 1989", "inicio": 1980, "fim": 1989},
    # 1970-1979
    {"bib": "030015_09", "nome": "Jornal do Brasil (RJ)", "periodo": "1970 a 1979", "inicio": 1970, "fim": 1979},
    {"bib": "154083_03", "nome": "Tribuna da Imprensa (RJ)", "periodo": "1970 a 1979", "inicio": 1970, "fim": 1979},
    {"bib": "100439_11", "nome": "O Fluminense (RJ)", "periodo": "1970 a 1979", "inicio": 1970, "fim": 1979},
    {"bib": "112518_04", "nome": "Jornal dos Sports (RJ)", "periodo": "1970 a 1979", "inicio": 1970, "fim": 1979},
    # 1960-1969
    {"bib": "030015_08", "nome": "Jornal do Brasil (RJ)", "periodo": "1960 a 1969", "inicio": 1960, "fim": 1969},
    {"bib": "154083_02", "nome": "Tribuna da Imprensa (RJ)", "periodo": "1960 a 1969", "inicio": 1960, "fim": 1969},
    {"bib": "100439_10", "nome": "O Fluminense (RJ)", "periodo": "1960 a 1969", "inicio": 1960, "fim": 1969},
    {"bib": "112518_03", "nome": "Jornal dos Sports (RJ)", "periodo": "1960 a 1969", "inicio": 1960, "fim": 1969},
    {"bib": "089842_07", "nome": "Correio da Manhã (RJ)", "periodo": "1960 a 1969", "inicio": 1960, "fim": 1969},
    # 1950-1959
    {"bib": "030015_07", "nome": "Jornal do Brasil (RJ)", "periodo": "1950 a 1959", "inicio": 1950, "fim": 1959},
    {"bib": "154083_01", "nome": "Tribuna da Imprensa (RJ)", "periodo": "1949 a 1959", "inicio": 1949, "fim": 1959},
    {"bib": "112518_02", "nome": "Jornal dos Sports (RJ)", "periodo": "1950 a 1959", "inicio": 1950, "fim": 1959},
    {"bib": "089842_06", "nome": "Correio da Manhã (RJ)", "periodo": "1950 a 1959", "inicio": 1950, "fim": 1959},
    # 1940-1949
    {"bib": "030015_06", "nome": "Jornal do Brasil (RJ)", "periodo": "1940 a 1949", "inicio": 1940, "fim": 1949},
    {"bib": "089842_05", "nome": "Correio da Manhã (RJ)", "periodo": "1940 a 1949", "inicio": 1940, "fim": 1949},
    # 1930-1939
    {"bib": "030015_05", "nome": "Jornal do Brasil (RJ)", "periodo": "1930 a 1939", "inicio": 1930, "fim": 1939},
    {"bib": "089842_04", "nome": "Correio da Manhã (RJ)", "periodo": "1930 a 1939", "inicio": 1930, "fim": 1939},
    {"bib": "112518_01", "nome": "Jornal dos Sports (RJ)", "periodo": "1931 a 1949", "inicio": 1931, "fim": 1949},
    # Revista Manchete (acervo amplo)
    {"bib": "004120", "nome": "Manchete (RJ)", "periodo": "1952 a 2007", "inicio": 1952, "fim": 2007},
]

STOPWORDS = {
    "o", "a", "os", "as", "de", "do", "da", "dos", "das", "e", "em", "no", "na", "nos", "nas",
    "um", "uma", "uns", "umas", "para", "por", "com", "sem", "que", "se", "ao", "aos", "sua",
    "seu", "suas", "seus", "meu", "minha", "nosso", "nossa", "pelo", "pela", "num", "numa",
}


def norm_plain(text: str) -> str:
    n = unicodedata.normalize("NFKD", str(text or "")).encode("ascii", "ignore").decode("ascii")
    return re.sub(r"\s+", " ", n.lower()).strip()


def strip_html(raw: str) -> str:
    if not raw:
        return ""
    cleaned = re.sub(r"<[^>]+>", " ", str(raw))
    cleaned = html_lib.unescape(cleaned)
    return re.sub(r"\s+", " ", cleaned).strip()


def short_school_name(school: str) -> str:
    s = str(school or "").strip()
    replacements = {
        "Estação Primeira de Mangueira": "Mangueira",
        "Acadêmicos do Salgueiro": "Salgueiro",
        "Beija-Flor de Nilópolis": "Beija-Flor",
        "Mocidade Independente de Padre Miguel": "Mocidade",
        "Unidos de Vila Isabel": "Vila Isabel",
        "União da Ilha do Governador": "União da Ilha",
        "Imperatriz Leopoldinense": "Imperatriz",
        "Império Serrano": "Império Serrano",
        "Unidos da Tijuca": "Unidos da Tijuca",
        "Unidos do Viradouro": "Viradouro",
        "Acadêmicos do Grande Rio": "Grande Rio",
    }
    return replacements.get(s, s)


def get_era_info(year: int) -> tuple[str, str]:
    if year <= 1935:
        return "Praça Onze (1932-1935)", "Primeiros concursos oficiais das escolas de samba na Praça Onze."
    if year <= 1951:
        return "Era Praça Onze & Av. Presidente Vargas (1936-1951)", "Consolidação dos desfiles oficiais e das grandes matrizes do samba carioca."
    if year <= 1961:
        return "Era Presidente Vargas (1952-1961)", "Desfiles na Avenida Presidente Vargas em fase de expansão cênica e musical."
    if year <= 1973:
        return "Era Revolução Plástica (1962-1973)", "Ascensão da figura do carnavalesco e de grandes narrativas históricas e afro-brasileiras."
    if year <= 1983:
        return "Era Pré-Sambódromo (1974-1983)", "Avenida Presidente Vargas e Marquês de Sapucaí antes da construção da passarela permanente."
    if year <= 1999:
        return "Era Sambódromo Clássica (1984-1999)", "Primeiras décadas da Passarela do Samba Professor Darcy Ribeiro (Marquês de Sapucaí)."
    return "Era Sambódromo Contemporânea (2000-2009)", "Profissionalização da Cidade do Samba e consolidação do espetáculo moderno na Sapucaí."


def extract_hemo_terms(enredo: str, school_short: str) -> list[str]:
    clean = re.sub(r"[\"“”'()!?.;:]", " ", str(enredo or ""))
    clean = re.sub(r"\s+", " ", clean).strip()
    parts = [p.strip() for p in re.split(r"[,–—-]", clean) if p.strip()]
    terms: list[str] = []

    if parts:
        first = parts[0]
        words = first.split()
        if 2 <= len(words) <= 5:
            terms.append(first)
        elif len(words) > 5:
            terms.append(" ".join(words[:4]))
        elif len(words) == 1 and len(words[0]) >= 5:
            terms.append(f"{school_short} {words[0]}")

    # Se o enredo completo for curto, adicionar também
    all_words = clean.split()
    if 2 <= len(all_words) <= 4 and clean not in terms:
        terms.append(clean)

    # Fallback: nome curto da escola (apenas se nada do enredo achar)
    # Não adicionamos só a escola direto para evitar ruído excessivo.
    return terms


def search_wikimedia_strict(school_short: str, year: int, enredo: str, limit: int = 4) -> list[dict]:
    ctx = ssl.create_default_context()
    queries = [f"{school_short} {year}"]
    short_enr = re.sub(r"[,–—-].*$", "", str(enredo or "")).strip()
    if len(short_enr.split()) >= 2:
        queries.append(f"{short_enr} {year}")

    school_norm = norm_plain(school_short)
    year_str = str(year)
    seen: set[str] = set()
    kept: list[dict] = []

    for q in queries:
        params = urllib.parse.urlencode({
            "action": "query",
            "generator": "search",
            "gsrsearch": q,
            "gsrnamespace": "6",
            "gsrlimit": "10",
            "prop": "imageinfo",
            "iiprop": "url|size|mime|extmetadata",
            "iiurlwidth": "1280",
            "format": "json",
        })
        url = f"https://commons.wikimedia.org/w/api.php?{params}"
        req = urllib.request.Request(url, headers={"User-Agent": USER_AGENT})
        try:
            with urllib.request.urlopen(req, timeout=18, context=ctx) as resp:
                payload = json.loads(resp.read().decode("utf-8", errors="replace"))
        except Exception:
            time.sleep(1.0)
            continue

        pages = payload.get("query", {}).get("pages", {})
        for page in pages.values():
            title = str(page.get("title") or "").strip()
            if not title or title in seen:
                continue
            ii_list = page.get("imageinfo") or []
            if not ii_list:
                continue
            ii = ii_list[0]
            mime = str(ii.get("mime") or "").lower()
            width = int(ii.get("width") or 0)
            if mime not in ALLOWED_MIMES or width < 500:
                continue

            ext = ii.get("extmetadata") or {}
            desc = strip_html((ext.get("ImageDescription") or {}).get("value", ""))
            date_orig = strip_html((ext.get("DateTimeOriginal") or {}).get("value", ""))
            artist = strip_html((ext.get("Artist") or {}).get("value", ""))
            lic = strip_html((ext.get("LicenseShortName") or {}).get("value", ""))

            haystack = norm_plain(f"{title} {desc} {date_orig}")
            # Filtro estrito: precisa mencionar a escola E o ano exato do desfile
            if school_norm not in haystack or year_str not in haystack:
                continue
            # Evita logos/brasões/escudos quando estamos buscando fotos do desfile
            if any(bad in haystack for bad in ("logo", "brasao", "escudo", "bandeira", "flag of", "coat of arms")):
                continue

            thumburl = re.sub(r"\?utm_source=.*$", "", str(ii.get("thumburl") or ii.get("url") or "").strip())
            if not thumburl:
                continue

            seen.add(title)
            kept.append({
                "title": title,
                "thumburl": thumburl,
                "descriptionurl": str(ii.get("descriptionurl") or "").strip(),
                "artist": artist or "Wikimedia Commons",
                "license": lic or "Licença aberta",
                "date": date_orig,
                "description": desc[:260],
            })
            if len(kept) >= limit:
                return kept
        time.sleep(0.35)

    return kept


def search_hemeroteca_for_enredo(year: int, terms: list[str]) -> tuple[str, list[dict]]:
    candidates = [p for p in RJ_PERIODICOS if p["inicio"] <= year <= p["fim"]]
    # Limita a no máximo 5 periódicos por década para ser educado com o servidor
    candidates = candidates[:5]
    if not candidates or not terms:
        return "", []

    cj = http.cookiejar.CookieJar()
    opener = urllib.request.build_opener(
        urllib.request.HTTPCookieProcessor(cj),
        urllib.request.HTTPSHandler(context=ssl.create_default_context()),
    )
    opener.addheaders = [("User-Agent", BROWSER_UA)]

    for term in terms:
        q_exact = f'"{term}"' if not term.startswith('"') else term
        q_enc = urllib.parse.quote(q_exact)
        hits: list[dict] = []

        for p in candidates:
            bib = p["bib"]
            busca_url = f"https://memoria.bn.gov.br/DocReader/docreader.aspx?bib={bib}&pesq={q_enc}"
            try:
                with opener.open(busca_url, timeout=18) as resp:
                    if resp.status != 200:
                        continue
                    body = resp.read().decode("iso-8859-1", errors="replace")
                    oc_match = re.search(r'id="OcorNroLbl"[^>]*>([^<]*)<', body)
                    ocor = 0
                    if oc_match:
                        n_match = re.search(r"/\s*(\d+)", oc_match.group(1))
                        if n_match:
                            ocor = int(n_match.group(1))
                    if ocor <= 0:
                        continue
                    pf_match = re.search(r'id="hPagFis"[^>]*value="(\d+)"', body)
                    pf = pf_match.group(1) if pf_match else ""
                    hits.append({
                        "bib": bib,
                        "nome": p["nome"],
                        "periodo": p["periodo"],
                        "termo": term,
                        "busca_url": busca_url,
                        "ocorrencias": ocor,
                        "primeiro_pagfis": pf,
                        "status": "ok",
                    })
            except Exception:
                continue
            time.sleep(0.45)

        if hits:
            return term, hits

    return terms[0], []


def build_timeline(rec: dict, doc: dict) -> list[dict]:
    year = int(rec.get("year") or 0)
    school = rec.get("school", "")
    era_label, era_desc = get_era_info(year)
    grupo = rec.get("grupo") or "Grupo Especial"

    tl: list[dict] = [
        {
            "data": str(year),
            "fase": "Contexto",
            "titulo": era_label,
            "descricao": f"{era_desc} Desfile da {school} no {grupo}.",
            "destaque": False,
        }
    ]

    # Equipe & concepção (estritamente factual a partir do acervo)
    parts = []
    if rec.get("carnavalesco"):
        parts.append(f"carnavalesco(s): {rec['carnavalesco']}")
    comp = doc.get("compositores_full") or rec.get("compositores")
    if comp:
        parts.append(f"compositores: {comp}")
    if rec.get("interprete"):
        parts.append(f"intérprete: {rec['interprete']}")
    if parts:
        desc_equipe = f"Ficha criativa do desfile ({'; '.join(parts)})."
    elif doc.get("bastidores"):
        desc_equipe = str(doc["bastidores"]).strip()
    else:
        desc_equipe = f"Concepção e preparação do enredo \"{rec.get('enredo', '')}\" pela {school}."

    tl.append({
        "data": f"Pré-Carnaval {year}",
        "fase": "Concepção",
        "titulo": "Equipe e preparação do enredo",
        "descricao": desc_equipe,
        "destaque": False,
    })

    # Passagem na Avenida
    na_av = doc.get("na_avenida")
    if isinstance(na_av, list) and na_av:
        av_desc = str(na_av[0]).strip()
    elif isinstance(na_av, str) and na_av.strip():
        av_desc = na_av.strip()
    else:
        av_desc = str(doc.get("resumo_curto") or f"Apresentação de \"{rec.get('enredo', '')}\" pela {school} no carnaval de {year}.").strip()

    tl.append({
        "data": f"Carnaval {year}",
        "fase": "Avenida",
        "titulo": f"Desfile de \"{rec.get('enredo', '')}\"",
        "descricao": av_desc,
        "destaque": True,
    })

    # Resultado oficial
    pos = rec.get("posicao")
    total_g = rec.get("total_grupo")
    pts = rec.get("pontos")
    est = rec.get("estandarte_total")
    res_bits = []
    if pos is not None:
        pos_lbl = f"{pos}º lugar"
        if total_g:
            pos_lbl += f" entre {total_g} escolas"
        if rec.get("is_campea"):
            pos_lbl += " (Campeã)"
        res_bits.append(pos_lbl)
    if pts is not None:
        res_bits.append(f"{float(pts):.1f} pontos")
    if est:
        res_bits.append(f"{est} Estandarte(s) de Ouro")

    if res_bits:
        tl.append({
            "data": f"Apuração {year}",
            "fase": "Resultado",
            "titulo": "Campeã do carnaval" if rec.get("is_campea") else f"Classificação final ({pos}º lugar)" if pos is not None else "Resultado oficial",
            "descricao": f"Resultado oficial registrado no acervo: {', '.join(res_bits)}.",
            "destaque": bool(rec.get("is_campea")),
        })

    return tl


def build_legado(rec: dict, doc: dict, hemo_term: str, hemo_hits: list[dict]) -> list[dict]:
    cards: list[dict] = []
    pos = rec.get("posicao")
    pts = rec.get("pontos")
    est = rec.get("estandarte_total")
    year = rec.get("year")
    school = rec.get("school", "")

    if pos is not None or pts is not None:
        txt_bits = []
        if rec.get("is_campea"):
            txt_bits.append(f"A {school} conquistou o título do carnaval de {year}.")
        elif pos is not None:
            txt_bits.append(f"Classificação oficial de {pos}º lugar no carnaval de {year}.")
        if pts is not None:
            txt_bits.append(f"Pontuação final registrada: {float(pts):.1f} pontos.")
        if est:
            txt_bits.append(f"Premiações no Estandarte de Ouro: {est}.")
        cards.append({
            "tag": "Resultado Oficial",
            "titulo": "Campeã na Avenida" if rec.get("is_campea") else f"{pos}º lugar em {year}",
            "texto": " ".join(txt_bits),
        })

    if doc.get("analise_samba"):
        cards.append({
            "tag": "Samba-Enredo",
            "titulo": "Assinatura poética",
            "texto": str(doc["analise_samba"]).strip(),
        })

    total_oc = sum(h.get("ocorrencias", 0) for h in hemo_hits)
    if total_oc > 0:
        cards.append({
            "tag": "Hemeroteca Digital",
            "titulo": f"{total_oc} registros na imprensa da época",
            "texto": (
                f"A busca pública por \"{hemo_term}\" localizou {total_oc} ocorrência(s) distribuída(s) "
                f"em {len(hemo_hits)} periódico(s) digitalizado(s) pela Fundação Biblioteca Nacional."
            ),
        })

    if doc.get("resumo_curto"):
        cards.append({
            "tag": "Memória do Carnaval",
            "titulo": f"{school} ({year})",
            "texto": str(doc["resumo_curto"]).strip(),
        })

    return cards[:4]


def main() -> int:
    parser = argparse.ArgumentParser(description="Enriquecimento histórico em lote (<= 2009)")
    parser.add_argument("--resume", action="store_true", help="Reaproveita cache existente em scraper_cache/historic/")
    parser.add_argument("--limit", type=int, default=0, help="Limita quantidade de dossiês processados (0 = todos)")
    parser.add_argument("--max-year", type=int, default=2009, help="Ano máximo para considerar histórico")
    args = parser.parse_args()

    sambas_data = json.loads(SAMBAS_JSON.read_text(encoding="utf-8"))
    by_id = {s["id"]: s for s in sambas_data.get("sambas", []) if s.get("id")}

    CACHE_DIR.mkdir(parents=True, exist_ok=True)
    files = sorted(ENREDOS_DIR.glob("*.json"))
    targets: list[tuple[Path, dict]] = []

    for path in files:
        eid = path.stem
        if eid in PROTECTED_IDS:
            continue
        rec = by_id.get(eid)
        if not rec:
            continue
        yr = int(rec.get("year") or 9999)
        if yr <= args.max_year:
            targets.append((path, rec))

    if args.limit > 0:
        targets = targets[: args.limit]

    print(f"Lote histórico: {len(targets)} dossiê(s) (preservando {sorted(PROTECTED_IDS)})")

    enriched_photos = 0
    enriched_press = 0
    total_hemo_oc = 0

    for idx, (path, rec) in enumerate(targets, start=1):
        eid = path.stem
        year = int(rec["year"])
        school = rec.get("school", "")
        school_short = short_school_name(school)
        enredo = rec.get("enredo", "")
        doc = json.loads(path.read_text(encoding="utf-8"))
        cache_path = CACHE_DIR / f"{eid}.json"

        cached = None
        if args.resume and cache_path.exists():
            try:
                cached = json.loads(cache_path.read_text(encoding="utf-8"))
            except Exception:
                cached = None

        if cached and "batch_v1" in cached:
            wmc_kept = cached.get("wikimedia_strict", [])
            hemo_term = cached.get("hemeroteca_term", "")
            hemo_hits = cached.get("hemeroteca_hits", [])
        else:
            terms = extract_hemo_terms(enredo, school_short)
            wmc_kept = search_wikimedia_strict(school_short, year, enredo, limit=4)
            hemo_term, hemo_hits = search_hemeroteca_for_enredo(year, terms)

            manifest = {
                "enredo_id": eid,
                "batch_v1": True,
                "generated_at": datetime.now(timezone.utc).isoformat(timespec="seconds"),
                "year": year,
                "school": school,
                "enredo": enredo,
                "wikimedia_strict": wmc_kept,
                "hemeroteca_term": hemo_term,
                "hemeroteca_hits": hemo_hits,
            }
            cache_path.write_text(json.dumps(manifest, ensure_ascii=False, indent=2), encoding="utf-8")

        # Atualiza blocos históricos no JSON do dossiê
        doc["linha_do_tempo"] = build_timeline(rec, doc)

        galeria: list[dict] = []
        for w in wmc_kept:
            clean_title = re.sub(r"^File:", "", w["title"]).rsplit(".", 1)[0].replace("_", " ").strip()
            if len(clean_title) > 90:
                clean_title = clean_title[:87].rstrip() + "..."
            legenda = w["description"] or f"Registro fotográfico de arquivo associado a {school} no carnaval de {year}."
            galeria.append({
                "titulo": clean_title,
                "ano": year,
                "legenda": legenda,
                "imagem_url": w["thumburl"],
                "fonte_url": w["descriptionurl"],
                "credito": w["artist"],
                "licenca": w["license"],
            })
        if galeria:
            doc["galeria_historica"] = galeria
            enriched_photos += len(galeria)
        elif "galeria_historica" in doc:
            del doc["galeria_historica"]

        imprensa: list[dict] = []
        for h in hemo_hits:
            if h.get("ocorrencias", 0) <= 0:
                continue
            pagfis_info = f" Primeira ocorrência localizada na página física {h['primeiro_pagfis']}." if h.get("primeiro_pagfis") else ""
            imprensa.append({
                "jornal": h["nome"],
                "data": f"Acervo {h['periodo']}",
                "manchete": f"Busca indexada: \"{h['termo']}\"",
                "resumo": (
                    f"O acervo digitalizado de {h['nome']} ({h['periodo']}) registra "
                    f"{h['ocorrencias']} ocorrência(s) exata(s) para \"{h['termo']}\".{pagfis_info}"
                ),
                "fonte_url": h["busca_url"],
                "bib": h["bib"],
                "pagfis": h.get("primeiro_pagfis", ""),
                "ocorrencias_acervo": int(h["ocorrencias"]),
                "credito": "Hemeroteca Digital Brasileira / Fundação Biblioteca Nacional",
                "tipo": "indice_hemeroteca",
            })
            enriched_press += 1
            total_hemo_oc += int(h["ocorrencias"])

        if imprensa:
            doc["imprensa_historica"] = imprensa
        elif "imprensa_historica" in doc:
            del doc["imprensa_historica"]

        doc["legado_destaques"] = build_legado(rec, doc, hemo_term, hemo_hits)

        path.write_text(json.dumps(doc, ensure_ascii=False, indent=2) + "\n", encoding="utf-8")

        if idx % 10 == 0 or idx == len(targets):
            print(f"  [{idx}/{len(targets)}] {eid}: {len(galeria)} foto(s), {len(imprensa)} periódico(s)")

    print(
        f"\nConcluído: {len(targets)} dossiê(s) processado(s) | "
        f"{enriched_photos} foto(s) Wikimedia | {enriched_press} registro(s) Hemeroteca ({total_hemo_oc} ocorrências)"
    )
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
