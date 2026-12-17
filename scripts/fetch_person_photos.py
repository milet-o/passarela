#!/usr/bin/env python3
"""
Coletor seguro e auditável de fotos de integrantes do carnaval carioca.

Fontes abertas:
  1. Wikipedia PT API (`action=query&prop=pageimages|extracts`) com filtro estrito
     anti-homônimo (exige confirmação de carnaval/samba na biografia).
  2. Wikimedia Commons API (`gsrnamespace=6`) como fallback para personalidades do
     carnaval sem imagem na Wikipedia PT.

Salva thumbnails 300px localmente em `assets/pessoas/<slug>.<ext>`,
gera `data/person_photos.json`, `data/person_photos.js` (`window.PERSON_PHOTOS`)
e uma página de revisão visual `scraper_cache/pessoas_review.html`.
"""

from __future__ import annotations

import argparse
import html as html_lib
import json
import re
import ssl
import sys
import time
import unicodedata
import urllib.error
import urllib.parse
import urllib.request
from collections import defaultdict
from pathlib import Path

BASE_DIR = Path(__file__).resolve().parent.parent
DATA_DIR = BASE_DIR / "data"
ASSETS_DIR = BASE_DIR / "assets" / "pessoas"
CACHE_PATH = BASE_DIR / "scraper_cache" / "pessoas_cache.json"
REVIEW_HTML = BASE_DIR / "scraper_cache" / "pessoas_review.html"

SAMBAS_JSON = DATA_DIR / "sambas.json"
FORECAST_JSON = DATA_DIR / "forecast_2027.json"
PHOTOS_JSON = DATA_DIR / "person_photos.json"
PHOTOS_JS = DATA_DIR / "person_photos.js"

USER_AGENT = "PassarelaDados/1.0 (https://passareladados.vercel.app; contato@passareladados.vercel.app)"

ROLE_KEYS = [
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

CARNAVAL_KEYWORDS = (
    "carnaval", "carnavalesco", "carnavalesca", "escola de samba", "samba-enredo",
    "sambodromo", "marques de sapucai", "sapucai", "interprete de samba", "puxador",
    "mestre de bateria", "bateria", "porta-bandeira", "mestre-sala", "rainha de bateria",
    "passista", "liesa", "mangueira", "portela", "salgueiro", "beija-flor", "viradouro",
    "imperatriz leopoldinense", "mocidade independente", "vila isabel", "grande rio",
    "unidos da tijuca", "imperio serrano", "estacio de sa", "paraiso do tuiuti",
    "uniao da ilha", "uniao de marica", "samba carioca", "sambista", "agremiacao",
)

BAD_IMAGE_TERMS = (
    "flag", "bandeira", "brasao", "coat_of_arms", "escudo", "logo", "symbol",
    "map_of", "mapa", "signature", "assinatura", "icon", "placeholder", "silhouette",
    "no_image", "default", "commons-logo", "wikimedia", "wikidata", "edit-clear",
    "ambox", "question_book", "crystal_clear", "nuvola", "disambig", "folder_hexagonal",
    "trophy", "trofeu", "album_cover", "capa_de",
)


def strip_accents(s: str) -> str:
    return unicodedata.normalize("NFKD", str(s or "")).encode("ascii", "ignore").decode("ascii")


def norm_person_key(name: str) -> str:
    return re.sub(r"\s+", " ", re.sub(r"[^a-z0-9]+", " ", strip_accents(name).lower())).strip()


def person_key_to_slug(pk: str) -> str:
    return re.sub(r"[^a-z0-9]+", "-", pk.strip().lower()).strip("-")


def split_person_names(raw: str) -> list[str]:
    if not raw:
        return []
    s = str(raw).strip()
    low = s.lower()
    if not s or "???" in low or "não informado" in low or "nao informado" in low:
        return []
    s = re.sub(r"comiss[ãa]o\s+(?:de\s+carnaval|t[ée]cnica)?\s*\(([^)]+)\)", r"\1", s, flags=re.I)
    s = re.sub(r"\([^)]*\)", " ", s)
    parts = re.split(r"\s*(?:,|\be\b|&|/|;)\s*", s, flags=re.I)
    out: list[str] = []
    for part in parts:
        clean = re.sub(r"^[-–•\s]+|[-–•\s]+$", "", part).strip()
        # Remover prefixo "Mestre " / "Mestres " apenas para busca? Mantemos display original, mas limpamos "Mestres "
        clean = re.sub(r"^Mestres?\s+", "", clean, flags=re.I).strip() if clean.lower().startswith("mestres ") else clean
        clow = norm_person_key(clean)
        if not clow or len(clow) < 3:
            continue
        if clow in ("comissao de carnaval", "comissao tecnica", "nao informado", "outros"):
            continue
        out.append(clean)
    return out


def title_matches_person(article_title: str, person_name: str) -> bool:
    t_norm = norm_person_key(re.sub(r"\([^)]*\)", "", article_title))
    p_norm = norm_person_key(re.sub(r"^(?:mestre|tia|dona|seu)\s+", "", person_name, flags=re.I))
    p_tokens = [tok for tok in p_norm.split() if len(tok) >= 2 and tok not in ("da", "de", "do", "dos", "das", "e")]
    if not p_tokens or not t_norm:
        return False
    if p_norm == t_norm or re.search(rf"\b{re.escape(p_norm)}\b", t_norm):
        return True
    # Para nomes compostos (ex: "Rosa Magalhães", "Joãosinho Trinta"), exige primeiro e último token no título
    if len(p_tokens) >= 2:
        return bool(re.search(rf"\b{re.escape(p_tokens[0])}\b", t_norm) and re.search(rf"\b{re.escape(p_tokens[-1])}\b", t_norm))
    return bool(re.search(rf"\b{re.escape(p_tokens[0])}\b", t_norm))


def http_get_json(url: str, ctx: ssl.SSLContext) -> dict | None:
    for attempt in range(2):
        req = urllib.request.Request(url, headers={"User-Agent": USER_AGENT})
        try:
            with urllib.request.urlopen(req, timeout=16, context=ctx) as resp:
                return json.loads(resp.read().decode("utf-8", errors="replace"))
        except urllib.error.HTTPError as exc:
            if exc.code == 429 and attempt == 0:
                time.sleep(2.5)
                continue
            return None
        except Exception:
            if attempt == 0:
                time.sleep(0.8)
                continue
            return None
    return None


def resolve_commons_file(file_title: str, ctx: ssl.SSLContext) -> dict | None:
    if not file_title:
        return None
    ft = file_title if file_title.startswith("File:") else f"File:{file_title}"
    low_ft = strip_accents(ft).lower()
    if low_ft.endswith(".svg") or any(b in low_ft for b in BAD_IMAGE_TERMS):
        return None
    params = urllib.parse.urlencode({
        "action": "query",
        "titles": ft,
        "prop": "imageinfo",
        "iiprop": "url|size|mime|extmetadata",
        "iiurlwidth": "300",
        "format": "json",
    })
    data = http_get_json(f"https://commons.wikimedia.org/w/api.php?{params}", ctx)
    if not data:
        return None
    for page in (data.get("query") or {}).get("pages", {}).values():
        ii_list = page.get("imageinfo") or []
        if not ii_list:
            continue
        ii = ii_list[0]
        mime = str(ii.get("mime") or "").lower()
        if mime not in ("image/jpeg", "image/png", "image/webp"):
            continue
        w = int(ii.get("thumbwidth") or ii.get("width") or 0)
        h = int(ii.get("thumbheight") or ii.get("height") or 0)
        if w < 100 or h < 100:
            continue
        thumb = re.sub(r"\?utm_source=.*$", "", str(ii.get("thumburl") or ii.get("url") or "").strip())
        if not thumb:
            continue
        return {
            "thumb_url": thumb,
            "source_url": str(ii.get("descriptionurl") or "").strip(),
            "source_title": f"Wikimedia Commons: {ft}",
        }
    return None


def search_wikidata_p18(qid: str, ctx: ssl.SSLContext) -> dict | None:
    if not qid:
        return None
    params = urllib.parse.urlencode({
        "action": "wbgetclaims",
        "entity": qid,
        "property": "P18",
        "format": "json",
    })
    data = http_get_json(f"https://www.wikidata.org/w/api.php?{params}", ctx)
    if not data:
        return None
    claims = (data.get("claims") or {}).get("P18") or []
    for cl in claims:
        val = ((cl.get("mainsnak") or {}).get("datavalue") or {}).get("value")
        if isinstance(val, str) and val.strip():
            hit = resolve_commons_file(val.strip(), ctx)
            if hit:
                return hit
    return None


def search_wikipedia_embedded_image(pageid: int, person_name: str, ctx: ssl.SSLContext) -> dict | None:
    if not pageid:
        return None
    params = urllib.parse.urlencode({
        "action": "query",
        "pageids": str(pageid),
        "prop": "images",
        "imlimit": "20",
        "format": "json",
    })
    data = http_get_json(f"https://pt.wikipedia.org/w/api.php?{params}", ctx)
    if not data:
        return None
    page = ((data.get("query") or {}).get("pages") or {}).get(str(pageid)) or {}
    images = page.get("images") or []
    p_norm = norm_person_key(re.sub(r"^(?:mestre|tia|dona|seu)\s+", "", person_name, flags=re.I))
    p_tokens = [tok for tok in p_norm.split() if len(tok) >= 3 and tok not in ("da", "de", "do", "dos", "das")]
    for img in images:
        ft = str(img.get("title") or "")
        clean_ft = norm_person_key(re.sub(r"^(?:File|Ficheiro|Arquivo):", "", ft, flags=re.I).rsplit(".", 1)[0])
        if not p_tokens or not any(tok in clean_ft for tok in p_tokens):
            continue
        hit = resolve_commons_file(ft, ctx)
        if hit:
            return hit
    return None


def search_wikipedia_pt(name: str, top_school: str, ctx: ssl.SSLContext) -> dict | None:
    search_name = re.sub(r"^Mestre\s+", "", name, flags=re.I).strip()
    school_norm = norm_person_key(top_school)
    queries = [f'"{search_name}" (carnaval OR "escola de samba" OR samba)']
    if top_school:
        queries.append(f'"{search_name}" "{top_school}"')

    for q in queries:
        params = urllib.parse.urlencode({
            "action": "query",
            "generator": "search",
            "gsrsearch": q,
            "gsrlimit": "5",
            "prop": "pageimages|extracts|info|pageprops",
            "inprop": "url",
            "ppprop": "wikibase_item",
            "piprop": "thumbnail",
            "pithumbsize": "300",
            "exintro": "1",
            "explaintext": "1",
            "exchars": "650",
            "format": "json",
        })
        data = http_get_json(f"https://pt.wikipedia.org/w/api.php?{params}", ctx)
        if not data:
            continue
        pages = list((data.get("query") or {}).get("pages", {}).values())
        pages.sort(key=lambda p: p.get("index", 99))

        for page in pages:
            title = str(page.get("title") or "")
            extract = strip_accents(page.get("extract") or "").lower()
            if not title_matches_person(title, name):
                continue
            has_context = any(kw in extract for kw in CARNAVAL_KEYWORDS) or (school_norm and school_norm in extract)
            if not has_context:
                continue

            page_url = str(page.get("fullurl") or f"https://pt.wikipedia.org/wiki/{urllib.parse.quote(title.replace(' ', '_'))}")
            thumb = (page.get("thumbnail") or {}).get("source") or ""
            w = int((page.get("thumbnail") or {}).get("width") or 0)
            h = int((page.get("thumbnail") or {}).get("height") or 0)
            if thumb and w >= 100 and h >= 100:
                low_thumb = thumb.lower()
                if not low_thumb.endswith(".svg") and not any(b in low_thumb for b in BAD_IMAGE_TERMS):
                    return {
                        "thumb_url": thumb,
                        "source_url": page_url,
                        "source_title": f"Wikipedia PT: {title}",
                        "extract": str(page.get("extract") or "")[:220],
                    }

            qid = str((page.get("pageprops") or {}).get("wikibase_item") or "")
            if qid:
                wd_hit = search_wikidata_p18(qid, ctx)
                if wd_hit:
                    wd_hit["extract"] = str(page.get("extract") or "")[:220]
                    return wd_hit

            emb_hit = search_wikipedia_embedded_image(int(page.get("pageid") or 0), name, ctx)
            if emb_hit:
                emb_hit["extract"] = str(page.get("extract") or "")[:220]
                return emb_hit
    return None


def search_wikimedia_commons_person(name: str, top_school: str, ctx: ssl.SSLContext) -> dict | None:
    search_name = re.sub(r"^Mestre\s+", "", name, flags=re.I).strip()
    school_norm = norm_person_key(top_school)
    is_multi = len(search_name.split()) >= 2

    queries: list[str] = []
    if is_multi:
        if top_school:
            queries.append(f'"{search_name}" (carnaval OR samba OR "{top_school}")')
        else:
            queries.append(f'"{search_name}" (carnaval OR samba)')
        queries.append(f'"{search_name}"')
    elif top_school:
        queries.append(f'"{search_name}" "{top_school}"')
        queries.append(f'"{search_name}" (carnaval OR "escola de samba")')
    else:
        return None

    for q in queries:
        params = urllib.parse.urlencode({
            "action": "query",
            "generator": "search",
            "gsrsearch": q,
            "gsrnamespace": "6",
            "gsrlimit": "6",
            "prop": "imageinfo",
            "iiprop": "url|size|mime|extmetadata",
            "iiurlwidth": "300",
            "format": "json",
        })
        data = http_get_json(f"https://commons.wikimedia.org/w/api.php?{params}", ctx)
        if not data:
            continue
        pages = list((data.get("query") or {}).get("pages", {}).values())
        pages.sort(key=lambda p: p.get("index", 99))
        for page in pages:
            title = str(page.get("title") or "")
            ii_list = page.get("imageinfo") or []
            if not ii_list:
                continue
            ii = ii_list[0]
            mime = str(ii.get("mime") or "").lower()
            if mime not in ("image/jpeg", "image/png", "image/webp"):
                continue
            w = int(ii.get("thumbwidth") or ii.get("width") or 0)
            h = int(ii.get("thumbheight") or ii.get("height") or 0)
            if w < 100 or h < 100:
                continue
            ext = ii.get("extmetadata") or {}
            desc = html_lib.unescape(re.sub(r"<[^>]+>", " ", (ext.get("ImageDescription") or {}).get("value", "")))
            cats = html_lib.unescape(re.sub(r"<[^>]+>", " ", (ext.get("Categories") or {}).get("value", "")))
            hay = strip_accents(f"{title} {desc} {cats}").lower()
            clean_title = re.sub(r"^File:", "", title).rsplit(".", 1)[0].replace("_", " ")
            if not title_matches_person(clean_title, name):
                continue
            has_context = any(kw in hay for kw in CARNAVAL_KEYWORDS) or (school_norm and school_norm in hay)
            if not has_context:
                continue
            if any(b in hay for b in BAD_IMAGE_TERMS):
                continue
            thumb = re.sub(r"\?utm_source=.*$", "", str(ii.get("thumburl") or ii.get("url") or "").strip())
            if not thumb:
                continue
            return {
                "thumb_url": thumb,
                "source_url": str(ii.get("descriptionurl") or "").strip(),
                "source_title": f"Wikimedia Commons: {title}",
                "extract": desc[:200],
            }
    return None


def download_image(url: str, dest_base: Path, ctx: ssl.SSLContext) -> tuple[Path | None, float]:
    for attempt in range(2):
        req = urllib.request.Request(url, headers={"User-Agent": USER_AGENT})
        try:
            with urllib.request.urlopen(req, timeout=20, context=ctx) as resp:
                ctype = (resp.headers.get("Content-Type") or "").lower()
                raw = resp.read()
                if len(raw) < 2000:
                    return None, 0.0
                ext = ".png" if "png" in ctype else ".webp" if "webp" in ctype else ".jpg"
                out = dest_base.with_suffix(ext)
                out.write_bytes(raw)
                return out, round(len(raw) / 1024, 1)
        except urllib.error.HTTPError as exc:
            if exc.code == 429 and attempt == 0:
                time.sleep(2.5)
                continue
            return None, 0.0
        except Exception:
            if attempt == 0:
                time.sleep(0.8)
                continue
            return None, 0.0
    return None, 0.0


def build_priority_queue(wave1: bool, wave2: bool, wave2_limit: int) -> list[dict]:
    sambas = json.loads(SAMBAS_JSON.read_text(encoding="utf-8"))["sambas"]
    fc = json.loads(FORECAST_JSON.read_text(encoding="utf-8"))["schools"]

    people: dict[str, dict] = {}

    def add_person(raw_name: str, role: str, school: str, year: int, is_champ: bool, is_2027: bool) -> None:
        pk = norm_person_key(raw_name)
        if not pk or len(pk) < 3:
            return
        entry = people.get(pk)
        if not entry:
            entry = {
                "key": pk,
                "slug": person_key_to_slug(pk),
                "name": raw_name,
                "is_2027": False,
                "titles": 0,
                "parades": 0,
                "roles": set(),
                "schools": defaultdict(int),
                "top_school": "",
                "last_year": 0,
            }
            people[pk] = entry
        if is_2027:
            entry["is_2027"] = True
            entry["name"] = raw_name
        entry["parades"] += 1
        if is_champ:
            entry["titles"] += 1
        entry["roles"].add(role)
        if school:
            entry["schools"][school] += 1
            entry["top_school"] = max(entry["schools"].items(), key=lambda kv: kv[1])[0]
        if year > entry["last_year"]:
            entry["last_year"] = year

    for s in sambas:
        yr = int(s.get("year") or 0)
        sc = s.get("school", "")
        champ = bool(s.get("is_campea"))
        for rk in ROLE_KEYS:
            for nm in split_person_names(s.get(rk) or ""):
                add_person(nm, rk, sc, yr, champ, False)

    for s in fc:
        sc = s.get("school", "")
        for rk in ROLE_KEYS:
            for nm in split_person_names(s.get(rk) or ""):
                add_person(nm, rk, sc, 2027, False, True)

    queue: list[dict] = []
    seen_keys: set[str] = set()

    if wave1:
        w1 = [p for p in people.values() if p["is_2027"]]
        w1.sort(key=lambda x: (-x["titles"], -x["parades"], x["name"]))
        for p in w1:
            p["wave"] = 1
            queue.append(p)
            seen_keys.add(p["key"])

    if wave2:
        w2 = [p for p in people.values() if p["key"] not in seen_keys]
        w2.sort(key=lambda x: (-(x["titles"] * 3 + x["parades"]), -x["last_year"], x["name"]))
        for p in w2[:wave2_limit]:
            p["wave"] = 2
            queue.append(p)
            seen_keys.add(p["key"])

    return queue


def write_outputs(photos_map: dict[str, dict]) -> None:
    PHOTOS_JSON.write_text(json.dumps(photos_map, ensure_ascii=False, indent=2) + "\n", encoding="utf-8")
    compact = {
        k: {"url": v["url"], "source": v["source_url"], "title": v.get("source_title", "")}
        for k, v in sorted(photos_map.items())
    }
    PHOTOS_JS.write_text(
        "// Arquivo gerado automaticamente por scripts/fetch_person_photos.py\n"
        f"window.PERSON_PHOTOS = {json.dumps(compact, ensure_ascii=False, separators=(',', ':'))};\n",
        encoding="utf-8",
    )

    cards = []
    for k, v in sorted(photos_map.items(), key=lambda x: (x[1].get("wave", 9), x[1].get("name", ""))):
        cards.append(
            f'<div style="border:1px solid #ddd;padding:8px;border-radius:6px;width:170px;font-family:sans-serif;font-size:12px;">'
            f'<img src="../{html_lib.escape(v["url"])}" style="width:150px;height:150px;object-fit:cover;object-position:center 20%;border-radius:4px;"><br>'
            f'<strong>{html_lib.escape(v["name"])}</strong><br>'
            f'<span style="color:#666;">Wave {v.get("wave","?")} · {v.get("size_kb",0)} KB</span><br>'
            f'<a href="{html_lib.escape(v["source_url"])}" target="_blank">fonte</a>'
            f'</div>'
        )
    REVIEW_HTML.parent.mkdir(parents=True, exist_ok=True)
    REVIEW_HTML.write_text(
        "<!doctype html><html><meta charset='utf-8'><body style='padding:20px;'>"
        f"<h2>Revisão de Fotos ({len(photos_map)})</h2>"
        f"<div style='display:flex;flex-wrap:wrap;gap:12px;'>{''.join(cards)}</div></body></html>",
        encoding="utf-8",
    )


def main() -> int:
    parser = argparse.ArgumentParser(description="Coleta fotos de integrantes em acervos abertos")
    parser.add_argument("--wave1", action="store_true", help="Elenco atual GE 2027")
    parser.add_argument("--wave2", action="store_true", help="Top lendas históricas")
    parser.add_argument("--wave2-limit", type=int, default=220, help="Limite da Onda 2 (default: 220)")
    parser.add_argument("--resume", action="store_true", help="Reaproveita cache e fotos já baixadas")
    parser.add_argument("--retry-misses", action="store_true", help="Reaproveita fotos já baixadas mas tenta novamente not_found/download_failed")
    args = parser.parse_args()

    if args.retry_misses:
        args.resume = True

    if not args.wave1 and not args.wave2:
        args.wave1 = True
        args.wave2 = True

    ASSETS_DIR.mkdir(parents=True, exist_ok=True)
    CACHE_PATH.parent.mkdir(parents=True, exist_ok=True)

    cache: dict[str, dict] = {}
    if args.resume and CACHE_PATH.exists():
        try:
            cache = json.loads(CACHE_PATH.read_text(encoding="utf-8"))
        except Exception:
            cache = {}

    photos_map: dict[str, dict] = {}
    if args.resume and PHOTOS_JSON.exists():
        try:
            photos_map = json.loads(PHOTOS_JSON.read_text(encoding="utf-8"))
        except Exception:
            photos_map = {}

    queue = build_priority_queue(args.wave1, args.wave2, args.wave2_limit)
    print(f"Fila de busca: {len(queue)} pessoa(s) (Onda1={sum(1 for p in queue if p['wave']==1)}, Onda2={sum(1 for p in queue if p['wave']==2)})", flush=True)

    ctx = ssl.create_default_context()
    found = 0
    for idx, p in enumerate(queue, start=1):
        pk = p["key"]
        slug = p["slug"]
        if args.resume and pk in photos_map and (BASE_DIR / photos_map[pk]["url"]).exists():
            found += 1
            continue
        if args.resume and pk in cache:
            st = cache[pk].get("status")
            if st == "rejected":
                continue
            if not args.retry_misses and st == "not_found":
                continue

        top_school = p.get("top_school", "")
        hit = search_wikipedia_pt(p["name"], top_school, ctx)
        if not hit:
            hit = search_wikimedia_commons_person(p["name"], top_school, ctx)

        if hit:
            saved_path, size_kb = download_image(hit["thumb_url"], ASSETS_DIR / slug, ctx)
            if saved_path:
                rel = f"assets/pessoas/{saved_path.name}"
                photos_map[pk] = {
                    "key": pk,
                    "slug": slug,
                    "name": p["name"],
                    "wave": p["wave"],
                    "url": rel,
                    "size_kb": size_kb,
                    "source_url": hit["source_url"],
                    "source_title": hit["source_title"],
                }
                cache[pk] = {"status": "ok", "source_url": hit["source_url"]}
                found += 1
            else:
                cache[pk] = {"status": "download_failed"}
        else:
            cache[pk] = {"status": "not_found"}

        if idx % 20 == 0 or idx == len(queue):
            CACHE_PATH.write_text(json.dumps(cache, ensure_ascii=False, indent=2), encoding="utf-8")
            write_outputs(photos_map)
            print(f"  [{idx}/{len(queue)}] fotos obtidas até agora: {len(photos_map)}", flush=True)

        time.sleep(0.3)

    CACHE_PATH.write_text(json.dumps(cache, ensure_ascii=False, indent=2), encoding="utf-8")
    write_outputs(photos_map)
    total_kb = sum(v.get("size_kb", 0) for v in photos_map.values())
    print(f"Concluído! {len(photos_map)} foto(s) salvas ({total_kb/1024:.2f} MB total).", flush=True)
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
