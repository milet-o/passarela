#!/usr/bin/env python3
"""
Baixa, valida, recorta margens transparentes e otimiza os escudos locais de SP
para assets/logos/sp/<slug>.<ext>, eliminando URLs externas lentas, mixed content
http:// e slugs lixo. Atualiza data/sp/school_logos.json apenas com caminhos locais.
"""

from __future__ import annotations

import io
import json
import sys
from concurrent.futures import ThreadPoolExecutor, as_completed
from pathlib import Path
from typing import Any

import requests
from PIL import Image

BASE_DIR = Path(__file__).resolve().parent.parent.parent
SAMBAS_JSON = BASE_DIR / "data" / "sp" / "sambas.json"
SASP_RAW_JSON = BASE_DIR / "scraper_cache" / "sp" / "sasp_raw.json"
LOGOS_JSON = BASE_DIR / "data" / "sp" / "school_logos.json"
OUT_DIR = BASE_DIR / "assets" / "logos" / "sp"

HEADERS = {
    "User-Agent": (
        "Mozilla/5.0 (Windows NT 10.0; Win64; x64) "
        "AppleWebKit/537.36 (KHTML, like Gecko) Chrome/126.0.0.0 Safari/537.36"
    ),
    "Accept": "image/avif,image/webp,image/apng,image/*,*/*;q=0.8",
    "Referer": "https://ligasp.com.br/",
}

MAX_DIM = 200
PAD = 6


def trim_and_optimize_png(img: Image.Image) -> tuple[Image.Image, bool]:
    """Recorta margens transparentes/vazias e redimensiona mantendo proporção."""
    rgba = img.convert("RGBA")
    alpha = rgba.getchannel("A")
    bbox = alpha.getbbox()
    if bbox is None:
        return rgba, False

    bw = bbox[2] - bbox[0]
    bh = bbox[3] - bbox[1]
    if bw < 16 or bh < 16:
        return rgba, False

    cropped = rgba.crop(bbox)
    w, h = cropped.size
    inner = MAX_DIM - PAD * 2
    scale = min(1.0, inner / max(w, h))
    if scale < 1.0:
        nw = max(1, int(round(w * scale)))
        nh = max(1, int(round(h * scale)))
        cropped = cropped.resize((nw, nh), Image.Resampling.LANCZOS)

    # Verifica se há pixels visíveis não-brancos suficientes
    px = cropped.getdata()
    opaque = 0
    non_white = 0
    for r, g, b, a in px:
        if a > 30:
            opaque += 1
            if r < 245 or g < 245 or b < 245:
                non_white += 1
    if opaque < 40 or (opaque > 0 and non_white / opaque < 0.01):
        return cropped, False

    # Centraliza com pequena margem transparente
    canvas = Image.new("RGBA", (cropped.width + PAD * 2, cropped.height + PAD * 2), (0, 0, 0, 0))
    canvas.paste(cropped, (PAD, PAD), cropped)
    return canvas, True


def optimize_opaque(img: Image.Image) -> tuple[Image.Image, bool]:
    rgb = img.convert("RGB")
    w, h = rgb.size
    if w < 16 or h < 16:
        return rgb, False
    scale = min(1.0, MAX_DIM / max(w, h))
    if scale < 1.0:
        rgb = rgb.resize((max(1, int(round(w * scale))), max(1, int(round(h * scale)))), Image.Resampling.LANCZOS)
    return rgb, True


def download_bytes(url: str, timeout: int = 12) -> bytes | None:
    try:
        headers = dict(HEADERS)
        if "carnavalpaulistano" in url:
            headers["Referer"] = "http://www.carnavalpaulistano.com.br/"
        r = requests.get(url, headers=headers, timeout=timeout, allow_redirects=True)
        if r.status_code != 200 or len(r.content) < 250:
            return None
        return r.content
    except Exception:
        return None


def wiki_fallback_url(school_name: str) -> str | None:
    try:
        params = {
            "action": "query",
            "format": "json",
            "prop": "pageimages",
            "piprop": "thumbnail",
            "pithumbsize": "300",
            "generator": "search",
            "gsrsearch": f"{school_name} escola de samba",
            "gsrlimit": "3",
        }
        r = requests.get("https://pt.wikipedia.org/w/api.php", params=params, headers={"User-Agent": "PassarelaDados/1.0"}, timeout=10)
        if r.status_code != 200:
            return None
        pages = r.json().get("query", {}).get("pages", {})
        for p in sorted(pages.values(), key=lambda x: x.get("index", 99)):
            thumb = p.get("thumbnail", {}).get("source")
            if thumb:
                return thumb
    except Exception:
        return None
    return None


def process_one(
    slug: str,
    primary_url: str,
    sasp_fallback: str | None,
    school_name: str,
    is_ge: bool,
) -> tuple[str, str | None, str]:
    candidates: list[str] = []
    if primary_url:
        candidates.append(primary_url)
    if sasp_fallback and sasp_fallback != primary_url:
        candidates.append(sasp_fallback)

    for url in candidates:
        raw = download_bytes(url)
        if not raw:
            continue
        try:
            img = Image.open(io.BytesIO(raw))
            img.load()
        except Exception:
            continue

        has_alpha = img.mode in ("RGBA", "LA", "PA") or (img.mode == "P" and "transparency" in img.info)
        if has_alpha:
            out_img, ok = trim_and_optimize_png(img)
            if not ok:
                continue
            out_path = OUT_DIR / f"{slug}.png"
            out_img.save(out_path, format="PNG", optimize=True)
            return slug, f"assets/logos/sp/{slug}.png", f"OK ({out_img.size[0]}x{out_img.size[1]} PNG)"
        else:
            out_img, ok = optimize_opaque(img)
            if not ok:
                continue
            out_path = OUT_DIR / f"{slug}.jpg"
            out_img.save(out_path, format="JPEG", quality=85, optimize=True)
            return slug, f"assets/logos/sp/{slug}.jpg", f"OK ({out_img.size[0]}x{out_img.size[1]} JPG)"

    if is_ge:
        wurl = wiki_fallback_url(school_name)
        if wurl:
            raw = download_bytes(wurl)
            if raw:
                try:
                    img = Image.open(io.BytesIO(raw))
                    img.load()
                    has_alpha = img.mode in ("RGBA", "LA", "PA") or (img.mode == "P" and "transparency" in img.info)
                    if has_alpha:
                        out_img, ok = trim_and_optimize_png(img)
                        if ok:
                            out_path = OUT_DIR / f"{slug}.png"
                            out_img.save(out_path, format="PNG", optimize=True)
                            return slug, f"assets/logos/sp/{slug}.png", f"WIKI ({out_img.size[0]}x{out_img.size[1]} PNG)"
                    else:
                        out_img, ok = optimize_opaque(img)
                        if ok:
                            out_path = OUT_DIR / f"{slug}.jpg"
                            out_img.save(out_path, format="JPEG", quality=85, optimize=True)
                            return slug, f"assets/logos/sp/{slug}.jpg", f"WIKI ({out_img.size[0]}x{out_img.size[1]} JPG)"
                except Exception:
                    pass

    return slug, None, "FAIL"


def main() -> None:
    OUT_DIR.mkdir(parents=True, exist_ok=True)
    db = json.loads(SAMBAS_JSON.read_text(encoding="utf-8"))
    sambas: list[dict[str, Any]] = db["sambas"]
    existing_logos: dict[str, str] = json.loads(LOGOS_JSON.read_text(encoding="utf-8"))

    valid_slugs: dict[str, str] = {}
    ge_slugs: set[str] = set()
    for r in sambas:
        sl = r.get("school_slug")
        if sl:
            valid_slugs[sl] = r.get("school", sl)
            if r.get("year") in (2026, 2027) and r.get("grupo") == "Grupo Especial":
                ge_slugs.add(sl)

    # SASP fallback map (slug -> most recent logo.jpg)
    sasp_fallbacks: dict[str, str] = {}
    for sl, url in existing_logos.items():
        if sl in valid_slugs and "carnavalpaulistano.com.br" in url:
            sasp_fallbacks[sl] = url

    # Also inspect sasp_raw if available for missing GE schools
    if SASP_RAW_JSON.exists():
        try:
            raw_data = json.loads(SASP_RAW_JSON.read_text(encoding="utf-8"))
            if isinstance(raw_data, list):
                for row in raw_data:
                    sid = row.get("school_id") or row.get("id_escola")
                    yr = row.get("year") or row.get("ano")
                    if sid and yr:
                        pass
        except Exception:
            pass

    tasks = []
    skipped_junk = 0
    for sl, url in existing_logos.items():
        if sl not in valid_slugs:
            skipped_junk += 1
            continue
        tasks.append((sl, url, sasp_fallbacks.get(sl), valid_slugs[sl], sl in ge_slugs))

    print(f"Escudos válidos na fila: {len(tasks)} (descartados {skipped_junk} slugs inválidos)")
    print(f"Escolas GE 2026/2027 SP monitoradas: {len(ge_slugs)}")

    new_logos: dict[str, str] = {}
    ge_status: dict[str, str] = {}

    with ThreadPoolExecutor(max_workers=10) as ex:
        futs = [ex.submit(process_one, *t) for t in tasks]
        for fut in as_completed(futs):
            sl, local_path, status = fut.result()
            if local_path:
                new_logos[sl] = local_path
            if sl in ge_slugs:
                ge_status[sl] = f"{status} -> {local_path or 'MISSING'}"

    # Check if any GE school wasn't in existing_logos at all
    for sl in sorted(ge_slugs):
        if sl not in ge_status:
            ge_status[sl] = "NOT IN school_logos.json"

    sorted_logos = dict(sorted(new_logos.items()))
    LOGOS_JSON.write_text(json.dumps(sorted_logos, ensure_ascii=False, indent=2) + "\n", encoding="utf-8")

    print("\n--- STATUS GRUPO ESPECIAL SP (2026/2027) ---")
    ok_ge = 0
    for sl in sorted(ge_slugs):
        st = ge_status.get(sl, "UNKNOWN")
        if "->" in st and "MISSING" not in st:
            ok_ge += 1
        print(f"  {sl:34s} {st}")

    print(f"\nTotal salvo em data/sp/school_logos.json: {len(sorted_logos)} escudos locais")
    print(f"GE SP OK: {ok_ge}/{len(ge_slugs)}")
    if ok_ge < len(ge_slugs):
        sys.exit(0)  # permite fallback manual se algum falhar


if __name__ == "__main__":
    main()
