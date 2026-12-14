#!/usr/bin/env python3
"""
Radar de enriquecimento para enredos históricos do Passarela Dados.

Consulta apenas fontes públicas e sem CAPTCHA:
  1. Wikimedia Commons API (fotos históricas com licença aberta e créditos)
  2. Internet Archive API (publicações, vídeos e acervos digitalizados)
  3. Hemeroteca Digital Brasileira (apenas busca pública GET em docreader.aspx
     para catalogar quantidade real de ocorrências, bib, pagfis e permalinks;
     NÃO tenta baixar imagens nem contornar CAPTCHA).

Uso:
  python scripts/historic_enrichment_radar.py beija-flor-de-nilopolis-1989 \
      --queries "Beija-Flor 1989" "Ratos e Urubus" "Joãosinho Trinta" \
      --save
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
import urllib.error
import urllib.parse
import urllib.request
from datetime import datetime, timezone
from pathlib import Path

BASE_DIR = Path(__file__).resolve().parent.parent
SAMBAS_JSON = BASE_DIR / "data" / "sambas.json"
CACHE_DIR = BASE_DIR / "scraper_cache" / "historic"

USER_AGENT = "PassarelaDados/1.0 (https://passareladados.vercel.app; contato@passareladados.vercel.app)"
BROWSER_UA = (
    "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 "
    "(KHTML, like Gecko) Chrome/131.0.0.0 Safari/537.36"
)

# Catálogo de periódicos cariocas na Hemeroteca Digital Brasileira por faixa de décadas.
# Códigos bib podem ser expandidos conforme novos enredos históricos forem pesquisados.
RJ_PERIODICOS: list[dict] = [
    # Década de 1980
    {"bib": "030015_10", "nome": "Jornal do Brasil (RJ)", "periodo": "1980 a 1989", "inicio": 1980, "fim": 1989},
    {"bib": "154083_04", "nome": "Tribuna da Imprensa (RJ)", "periodo": "1980 a 1989", "inicio": 1980, "fim": 1989},
    {"bib": "100439_12", "nome": "O Fluminense (RJ)", "periodo": "1980 a 1989", "inicio": 1980, "fim": 1989},
    {"bib": "112518_05", "nome": "Jornal dos Sports (RJ)", "periodo": "1980 a 1989", "inicio": 1980, "fim": 1989},
    # Década de 1970
    {"bib": "030015_09", "nome": "Jornal do Brasil (RJ)", "periodo": "1970 a 1979", "inicio": 1970, "fim": 1979},
    {"bib": "154083_03", "nome": "Tribuna da Imprensa (RJ)", "periodo": "1970 a 1979", "inicio": 1970, "fim": 1979},
    {"bib": "100439_11", "nome": "O Fluminense (RJ)", "periodo": "1970 a 1979", "inicio": 1970, "fim": 1979},
    {"bib": "112518_04", "nome": "Jornal dos Sports (RJ)", "periodo": "1970 a 1979", "inicio": 1970, "fim": 1979},
    # Década de 1960
    {"bib": "030015_08", "nome": "Jornal do Brasil (RJ)", "periodo": "1960 a 1969", "inicio": 1960, "fim": 1969},
    {"bib": "154083_02", "nome": "Tribuna da Imprensa (RJ)", "periodo": "1960 a 1969", "inicio": 1960, "fim": 1969},
    {"bib": "100439_10", "nome": "O Fluminense (RJ)", "periodo": "1960 a 1969", "inicio": 1960, "fim": 1969},
    {"bib": "112518_03", "nome": "Jornal dos Sports (RJ)", "periodo": "1960 a 1969", "inicio": 1960, "fim": 1969},
    # Década de 1950
    {"bib": "030015_07", "nome": "Jornal do Brasil (RJ)", "periodo": "1950 a 1959", "inicio": 1950, "fim": 1959},
    {"bib": "154083_01", "nome": "Tribuna da Imprensa (RJ)", "periodo": "1949 a 1959", "inicio": 1949, "fim": 1959},
    {"bib": "112518_02", "nome": "Jornal dos Sports (RJ)", "periodo": "1950 a 1959", "inicio": 1950, "fim": 1959},
    # Décadas de 1930 e 1940
    {"bib": "030015_06", "nome": "Jornal do Brasil (RJ)", "periodo": "1940 a 1949", "inicio": 1940, "fim": 1949},
    {"bib": "030015_05", "nome": "Jornal do Brasil (RJ)", "periodo": "1930 a 1939", "inicio": 1930, "fim": 1939},
    {"bib": "112518_01", "nome": "Jornal dos Sports (RJ)", "periodo": "1931 a 1949", "inicio": 1931, "fim": 1949},
    # Revista Manchete (acervo amplo)
    {"bib": "004120", "nome": "Manchete (RJ)", "periodo": "1952 a 2000", "inicio": 1952, "fim": 2000},
]

ALLOWED_MIMES = {"image/jpeg", "image/png", "image/webp"}


def strip_html(raw: str) -> str:
    if not raw:
        return ""
    cleaned = re.sub(r"<[^>]+>", " ", str(raw))
    cleaned = html_lib.unescape(cleaned)
    return re.sub(r"\s+", " ", cleaned).strip()


def load_enredo_record(enredo_id: str) -> dict | None:
    if not SAMBAS_JSON.exists():
        return None
    data = json.loads(SAMBAS_JSON.read_text(encoding="utf-8"))
    for item in data.get("sambas", []):
        if item.get("id") == enredo_id:
            return item
    return None


def search_wikimedia_commons(queries: list[str], limit_per_query: int = 10) -> list[dict]:
    ctx = ssl.create_default_context()
    seen_titles: set[str] = set()
    results: list[dict] = []

    for q in queries:
        params = urllib.parse.urlencode({
            "action": "query",
            "generator": "search",
            "gsrsearch": q,
            "gsrnamespace": "6",
            "gsrlimit": str(limit_per_query),
            "prop": "imageinfo",
            "iiprop": "url|size|mime|extmetadata",
            "iiurlwidth": "1280",
            "format": "json",
        })
        url = f"https://commons.wikimedia.org/w/api.php?{params}"
        req = urllib.request.Request(url, headers={"User-Agent": USER_AGENT})
        try:
            with urllib.request.urlopen(req, timeout=20, context=ctx) as resp:
                payload = json.loads(resp.read().decode("utf-8", errors="replace"))
        except Exception as exc:
            print(f"[WMC] Erro na busca '{q}': {exc}", file=sys.stderr)
            continue

        pages = payload.get("query", {}).get("pages", {})
        for page in pages.values():
            title = str(page.get("title", "")).strip()
            if not title or title in seen_titles:
                continue
            ii_list = page.get("imageinfo") or []
            if not ii_list:
                continue
            ii = ii_list[0]
            mime = str(ii.get("mime", "")).lower()
            width = int(ii.get("width") or 0)
            height = int(ii.get("height") or 0)
            if mime not in ALLOWED_MIMES or width < 500:
                continue

            ext = ii.get("extmetadata") or {}
            thumburl = str(ii.get("thumburl") or ii.get("url") or "").strip()
            orig_url = str(ii.get("url") or "").strip()
            # Remover parâmetros de rastreio se existirem
            thumburl = re.sub(r"\?utm_source=.*$", "", thumburl)
            orig_url = re.sub(r"\?utm_source=.*$", "", orig_url)

            seen_titles.add(title)
            results.append({
                "query": q,
                "title": title,
                "thumburl": thumburl,
                "url": orig_url,
                "width": width,
                "height": height,
                "mime": mime,
                "descriptionurl": str(ii.get("descriptionurl") or "").strip(),
                "artist": strip_html((ext.get("Artist") or {}).get("value", "")),
                "license": strip_html((ext.get("LicenseShortName") or {}).get("value", "")),
                "date": strip_html((ext.get("DateTimeOriginal") or {}).get("value", "")),
                "description": strip_html((ext.get("ImageDescription") or {}).get("value", ""))[:400],
            })
        time.sleep(0.35)

    return results


def search_internet_archive(queries: list[str], rows: int = 8) -> list[dict]:
    ctx = ssl.create_default_context()
    seen_ids: set[str] = set()
    results: list[dict] = []

    for q in queries:
        params = urllib.parse.urlencode([
            ("q", q),
            ("fl[]", "identifier"),
            ("fl[]", "title"),
            ("fl[]", "date"),
            ("fl[]", "creator"),
            ("fl[]", "mediatype"),
            ("rows", str(rows)),
            ("output", "json"),
        ])
        url = f"https://archive.org/advancedsearch.php?{params}"
        req = urllib.request.Request(url, headers={"User-Agent": USER_AGENT})
        try:
            with urllib.request.urlopen(req, timeout=20, context=ctx) as resp:
                payload = json.loads(resp.read().decode("utf-8", errors="replace"))
        except Exception as exc:
            print(f"[IA] Erro na busca '{q}': {exc}", file=sys.stderr)
            continue

        docs = payload.get("response", {}).get("docs", [])
        for d in docs:
            ident = str(d.get("identifier") or "").strip()
            if not ident or ident in seen_ids:
                continue
            seen_ids.add(ident)
            creator = d.get("creator")
            if isinstance(creator, list):
                creator = ", ".join(str(c) for c in creator[:3])
            results.append({
                "query": q,
                "identifier": ident,
                "title": str(d.get("title") or ident).strip(),
                "date": str(d.get("date") or "").strip(),
                "creator": str(creator or "").strip(),
                "mediatype": str(d.get("mediatype") or "").strip(),
                "url": f"https://archive.org/details/{ident}",
                "thumb": f"https://archive.org/services/img/{ident}",
            })
        time.sleep(0.35)

    return results


def search_hemeroteca_public(year: int, term: str) -> list[dict]:
    candidates = [p for p in RJ_PERIODICOS if p["inicio"] <= year <= p["fim"]]
    if not candidates:
        return []

    cj = http.cookiejar.CookieJar()
    opener = urllib.request.build_opener(
        urllib.request.HTTPCookieProcessor(cj),
        urllib.request.HTTPSHandler(context=ssl.create_default_context()),
    )
    opener.addheaders = [("User-Agent", BROWSER_UA)]

    q_exact = f'"{term}"' if not term.startswith('"') else term
    q_enc = urllib.parse.quote(q_exact)
    results: list[dict] = []

    for p in candidates:
        bib = p["bib"]
        busca_url = f"https://memoria.bn.gov.br/DocReader/docreader.aspx?bib={bib}&pesq={q_enc}"
        entry = {
            "bib": bib,
            "nome": p["nome"],
            "periodo": p["periodo"],
            "termo": q_exact,
            "busca_url": busca_url,
            "status": "ok",
            "title_html": "",
            "ocorrencias": 0,
            "primeiro_pagfis": "",
            "permalink_primeiro": "",
        }
        try:
            with opener.open(busca_url, timeout=20) as resp:
                if resp.status != 200:
                    entry["status"] = f"http_{resp.status}"
                else:
                    body = resp.read().decode("iso-8859-1", errors="replace")
                    t_match = re.search(r"<title>(.*?)</title>", body, re.S | re.I)
                    if t_match:
                        entry["title_html"] = re.sub(r"\s+", " ", html_lib.unescape(t_match.group(1))).strip()
                    oc_match = re.search(r'id="OcorNroLbl"[^>]*>([^<]*)<', body)
                    if oc_match:
                        oc_txt = oc_match.group(1).strip()
                        n_match = re.search(r"/\s*(\d+)", oc_txt)
                        if n_match:
                            entry["ocorrencias"] = int(n_match.group(1))
                    pf_match = re.search(r'id="hPagFis"[^>]*value="(\d+)"', body)
                    if pf_match and entry["ocorrencias"] > 0:
                        pf = pf_match.group(1)
                        entry["primeiro_pagfis"] = pf
                        entry["permalink_primeiro"] = (
                            f"https://memoria.bn.gov.br/DocReader/docreader.aspx?bib={bib}&pagfis={pf}"
                        )
        except urllib.error.HTTPError as exc:
            entry["status"] = f"http_{exc.code}"
        except Exception as exc:
            entry["status"] = f"err:{type(exc).__name__}"

        results.append(entry)
        time.sleep(1.0)

    return results


def build_default_queries(rec: dict | None, enredo_id: str) -> tuple[list[str], str, int]:
    if not rec:
        year_m = re.search(r"(\d{4})$", enredo_id)
        year = int(year_m.group(1)) if year_m else 1989
        label = enredo_id.replace("-", " ")
        return [label], label, year

    school = str(rec.get("school") or "").strip()
    year = int(rec.get("year") or 0)
    enredo = str(rec.get("enredo") or "").strip()
    carnav = str(rec.get("carnavalesco") or "").strip()

    queries = []
    if school and year:
        queries.append(f"{school} {year}")
    if enredo:
        short_enredo = enredo.split(",")[0].strip()
        queries.append(short_enredo)
    if carnav:
        queries.append(carnav.split(",")[0].split(" e ")[0].strip())

    # Termo curto para busca na Hemeroteca Digital
    hemo_term = enredo.split(",")[0].strip() if enredo else school
    return queries, hemo_term, year


def main() -> int:
    parser = argparse.ArgumentParser(description="Radar de fontes históricas abertas + Hemeroteca pública")
    parser.add_argument("enredo_id", help="ID do enredo (ex: beija-flor-de-nilopolis-1989)")
    parser.add_argument("--queries", nargs="*", help="Queries extras para Wikimedia Commons e Internet Archive")
    parser.add_argument("--hemeroteca-term", help="Termo exato para busca na Hemeroteca Digital")
    parser.add_argument("--save", action="store_true", help="Salva manifesto em scraper_cache/historic/<enredo_id>.json")
    parser.add_argument("--skip-hemeroteca", action="store_true", help="Pula consulta pública na Hemeroteca")
    parser.add_argument("--skip-ia", action="store_true", help="Pula consulta no Internet Archive")
    args = parser.parse_args()

    rec = load_enredo_record(args.enredo_id)
    default_queries, default_hemo, year = build_default_queries(rec, args.enredo_id)
    queries = list(dict.fromkeys((args.queries or []) + default_queries))
    hemo_term = args.hemeroteca_term or default_hemo

    print(f"Radar: {args.enredo_id} (ano={year})")
    print(f"  Queries abertas: {queries}")

    wmc = search_wikimedia_commons(queries)
    print(f"  [Wikimedia Commons] {len(wmc)} imagem(ns) válida(s)")

    ia = [] if args.skip_ia else search_internet_archive(queries[:3])
    print(f"  [Internet Archive]  {len(ia)} item(ns)")

    hemo = [] if args.skip_hemeroteca else search_hemeroteca_public(year, hemo_term)
    if hemo:
        total_oc = sum(h["ocorrencias"] for h in hemo)
        print(f"  [Hemeroteca BN]     {len(hemo)} periódico(s) consultado(s), {total_oc} ocorrência(s) totais")
        for h in hemo:
            print(f"    - {h['nome']} ({h['bib']}): {h['ocorrencias']} ocorr. | status={h['status']} | pagfis={h['primeiro_pagfis'] or '-'}")

    manifest = {
        "enredo_id": args.enredo_id,
        "generated_at": datetime.now(timezone.utc).isoformat(timespec="seconds"),
        "year": year,
        "school": rec.get("school", "") if rec else "",
        "enredo": rec.get("enredo", "") if rec else "",
        "queries": queries,
        "hemeroteca_term": hemo_term,
        "wikimedia_commons": wmc,
        "internet_archive": ia,
        "hemeroteca_digital": hemo,
    }

    if args.save:
        CACHE_DIR.mkdir(parents=True, exist_ok=True)
        out_path = CACHE_DIR / f"{args.enredo_id}.json"
        out_path.write_text(json.dumps(manifest, ensure_ascii=False, indent=2), encoding="utf-8")
        print(f"  -> Salvo em {out_path.relative_to(BASE_DIR)}")

    return 0


if __name__ == "__main__":
    raise SystemExit(main())
