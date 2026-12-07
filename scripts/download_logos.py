#!/usr/bin/env python3
"""
Extrai e baixa as logos oficiais de todas as escolas da base (Galeria do Samba + Sambario)
para assets/logos/<school_slug>.<ext>, baixa a foto da Viradouro para a landing page
e gera data/school_logos.js.
"""

from __future__ import annotations

import json
import re
import ssl
import unicodedata
import urllib.request
from concurrent.futures import ThreadPoolExecutor, as_completed
from pathlib import Path

BASE_DIR = Path(__file__).resolve().parent.parent
SAMBAS_JSON = BASE_DIR / "data" / "sambas.json"
FORECAST_JSON = BASE_DIR / "data" / "forecast_2027.json"
GALERIA_CACHE = BASE_DIR / "scraper_cache" / "galeria_anos"
SAMBARIO_ESCOLAS = BASE_DIR / "scraper_cache" / "sambario_escolas"
LOGOS_DIR = BASE_DIR / "assets" / "logos"
OUT_JS = BASE_DIR / "data" / "school_logos.js"
VIRADOURO_PHOTO = BASE_DIR / "assets" / "viradouro-spotlight.jpg"

VIRADOURO_PHOTO_URL = (
    "https://thumb.wikimedia.org/wikipedia/commons/thumb/1/18/"
    "Desfile_da_Unidos_do_Viradouro_no_Carnaval_de_2025%2C_Rio_de_Janeiro%2C_Brasil_03.jpg/"
    "960px-Desfile_da_Unidos_do_Viradouro_no_Carnaval_de_2025%2C_Rio_de_Janeiro%2C_Brasil_03.jpg"
)

HEADERS = {
    "User-Agent": (
        "Mozilla/5.0 (Windows NT 10.0; Win64; x64) "
        "AppleWebKit/537.36 (KHTML, like Gecko) Chrome/126.0.0.0 Safari/537.36"
    ),
    "Accept": "image/avif,image/webp,image/apng,image/*,*/*;q=0.8",
}

SSL_CTX = ssl.create_default_context()


def norm(text: str) -> str:
    nfkd = unicodedata.normalize("NFKD", text or "")
    ascii_txt = "".join(c for c in nfkd if not unicodedata.combining(c))
    return re.sub(r"[^a-z0-9]+", " ", ascii_txt.lower()).strip()


def detect_image_ext(data: bytes) -> str | None:
    if len(data) < 200:
        return None
    if data[:3] == b"\xff\xd8\xff":
        return "jpg"
    if data[:8] == b"\x89PNG\r\n\x1a\n":
        return "png"
    if data[:4] == b"GIF8":
        return "gif"
    if data[:4] == b"RIFF" and data[8:12] == b"WEBP":
        return "webp"
    return None


def fetch_bytes(url: str, timeout: int = 12) -> bytes | None:
    try:
        req = urllib.request.Request(url, headers=HEADERS)
        with urllib.request.urlopen(req, timeout=timeout, context=SSL_CTX) as resp:
            if resp.status >= 400:
                return None
            return resp.read()
    except Exception:
        return None


def collect_galeria_urls(all_slugs: set[str]) -> dict[str, str]:
    latest_by_slug: dict[str, list[Path]] = {}
    for p in GALERIA_CACHE.glob("*.html"):
        slug = p.stem.rsplit("_", 1)[0]
        if slug in all_slugs:
            latest_by_slug.setdefault(slug, []).append(p)

    urls: dict[str, str] = {}
    for slug, files in latest_by_slug.items():
        # Prefer newest years first
        for p in sorted(files, reverse=True)[:4]:
            raw = p.read_bytes().decode("utf-8", errors="replace")
            m = re.search(r"images/logos/(logo\d+_T160\.\w+)", raw, flags=re.I)
            if not m:
                m = re.search(r"images/logos/(logo\d+_T\d+\.\w+)", raw, flags=re.I)
            if m:
                urls[slug] = f"https://www.galeriadosamba.com.br/images/logos/{m.group(1)}"
                break
    return urls


def collect_sambario_urls(all_schools: dict[str, str]) -> dict[str, str]:
    # Build candidate tokens per slug for matching sambario_escolas filenames and page text
    slug_tokens = {sl: set(norm(name).split()) for sl, name in all_schools.items()}
    urls: dict[str, str] = {}

    for p in sorted(SAMBARIO_ESCOLAS.glob("*.html")):
        raw = p.read_bytes().decode("latin-1", errors="replace")
        imgs = re.findall(r'src=["\']([^"\']+\.(?:gif|png|jpg|jpeg|webp))', raw, flags=re.I)
        school_imgs = [
            u
            for u in imgs
            if not any(
                noise in u.lower()
                for noise in (
                    "spacer", "bar_top", "index_r", "logo202", "banner",
                    "facebook", "twitter", "insta", "youtube", "topo", "photobuck",
                )
            )
        ]
        if not school_imgs:
            continue
        img_url = school_imgs[0]
        if not img_url.startswith("http"):
            img_url = f"https://www.sambariocarnaval.com/{img_url.lstrip('./')}"
        else:
            img_url = img_url.replace("http://", "https://")

        key = norm(p.stem)
        # Match against school_slug / normalized name
        best_slug = None
        best_score = 0
        # Also extract clean text around the image or first bold header
        clean = re.sub(r"<(script|style)[^>]*>.*?</\1>", " ", raw, flags=re.S | re.I)
        clean = re.sub(r"<[^>]+>", " ", clean)
        clean_norm = norm(clean[:4000])

        for sl, name in all_schools.items():
            sl_norm = norm(sl)
            name_norm = norm(name)
            if name_norm in clean_norm:
                score = len(name_norm) + 50
            elif key in sl_norm.replace(" ", ""):
                score = len(key) + 10
            elif all(tok in sl_norm for tok in key.split()) and len(key) >= 4:
                score = len(key)
            else:
                continue
            if score > best_score:
                best_score = score
                best_slug = sl

        if best_slug and best_slug not in urls:
            urls[best_slug] = img_url

    return urls


def main() -> int:
    LOGOS_DIR.mkdir(parents=True, exist_ok=True)
    db = json.loads(SAMBAS_JSON.read_text(encoding="utf-8"))
    fc = json.loads(FORECAST_JSON.read_text(encoding="utf-8"))
    all_schools: dict[str, str] = {}
    for s in db["sambas"] + fc["schools"]:
        all_schools[s["school_slug"]] = s["school"]

    print(f"Total de escolas únicas na base: {len(all_schools)}")

    galeria_urls = collect_galeria_urls(set(all_schools))
    sambario_urls = collect_sambario_urls(all_schools)

    candidate_urls: dict[str, list[str]] = {}
    for slug in sorted(all_schools):
        cands: list[str] = []
        if slug in galeria_urls:
            cands.append(galeria_urls[slug])
        if slug in sambario_urls:
            cands.append(sambario_urls[slug])
        if cands:
            candidate_urls[slug] = cands

    print(f"Escolas com URL candidata de logo: {len(candidate_urls)}/{len(all_schools)}")

    saved_logos: dict[str, str] = {}

    def download_one(slug: str, urls: list[str]) -> tuple[str, str | None]:
        # Skip download if already present locally
        for ext in ("jpg", "png", "gif", "webp"):
            existing = LOGOS_DIR / f"{slug}.{ext}"
            if existing.exists() and existing.stat().st_size > 400:
                return slug, f"assets/logos/{slug}.{ext}"

        for u in urls:
            data = fetch_bytes(u)
            if not data:
                continue
            ext = detect_image_ext(data)
            if not ext:
                continue
            out_path = LOGOS_DIR / f"{slug}.{ext}"
            out_path.write_bytes(data)
            return slug, f"assets/logos/{slug}.{ext}"
        return slug, None

    with ThreadPoolExecutor(max_workers=12) as pool:
        futs = [pool.submit(download_one, sl, ulist) for sl, ulist in candidate_urls.items()]
        for fut in as_completed(futs):
            slug, rel = fut.result()
            if rel:
                saved_logos[slug] = rel

    # Try fetching Galeria do Samba main page for remaining missing schools
    still_missing = [sl for sl in sorted(all_schools) if sl not in saved_logos]
    print(f"Após cache: {len(saved_logos)} logos baixadas, {len(still_missing)} faltantes. Tentando índice web da Galeria do Samba...")

    def fetch_missing_from_galeria(slug: str) -> tuple[str, str | None]:
        page = fetch_bytes(f"https://www.galeriadosamba.com.br/escolas-de-samba/{slug}/", timeout=10)
        if not page:
            return slug, None
        txt = page.decode("utf-8", errors="replace")
        m = re.search(r"images/logos/(logo\d+_T160\.\w+)", txt, flags=re.I) or re.search(
            r"images/logos/(logo\d+_T\d+\.\w+)", txt, flags=re.I
        )
        if not m:
            return slug, None
        img_data = fetch_bytes(f"https://www.galeriadosamba.com.br/images/logos/{m.group(1)}", timeout=10)
        if not img_data:
            return slug, None
        ext = detect_image_ext(img_data)
        if not ext:
            return slug, None
        out_path = LOGOS_DIR / f"{slug}.{ext}"
        out_path.write_bytes(img_data)
        return slug, f"assets/logos/{slug}.{ext}"

    if still_missing:
        with ThreadPoolExecutor(max_workers=8) as pool:
            futs = [pool.submit(fetch_missing_from_galeria, sl) for sl in still_missing]
            for fut in as_completed(futs):
                slug, rel = fut.result()
                if rel:
                    saved_logos[slug] = rel

    # Download Viradouro spotlight photo
    if not VIRADOURO_PHOTO.exists() or VIRADOURO_PHOTO.stat().st_size < 5000:
        photo_bytes = fetch_bytes(VIRADOURO_PHOTO_URL, timeout=15)
        if photo_bytes and detect_image_ext(photo_bytes):
            VIRADOURO_PHOTO.write_bytes(photo_bytes)
            print(f"Foto da Viradouro salva em {VIRADOURO_PHOTO.relative_to(BASE_DIR)} ({len(photo_bytes) / 1024:.1f} KB)")
        else:
            print("AVISO: não foi possível baixar a foto da Viradouro do Wikimedia Commons.")

    sorted_logos = {k: saved_logos[k] for k in sorted(saved_logos)}
    OUT_JS.write_text(
        "// Arquivo gerado automaticamente por scripts/download_logos.py\n"
        f"window.SCHOOL_LOGOS = {json.dumps(sorted_logos, ensure_ascii=False, indent=2)};\n",
        encoding="utf-8",
    )

    ge27 = [s["school_slug"] for s in fc["schools"]]
    ge_ok = sum(1 for sl in ge27 if sl in sorted_logos)
    final_missing = sorted(set(all_schools) - set(sorted_logos))
    print(f"CONCLUÍDO: {len(sorted_logos)}/{len(all_schools)} logos baixadas (GE 2027: {ge_ok}/12). Faltantes sem logo disponível: {len(final_missing)}")
    if final_missing:
        print("  Sem logo:", final_missing[:20])
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
