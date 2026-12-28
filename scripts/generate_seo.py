#!/usr/bin/env python3
"""
Gera robots.txt e sitemap.xml na raiz do projeto com todas as URLs limpas:
  - Rotas principais (/, /previsao-2027, /simulador, /enredos, /perfis, /palavras, /decadas, /metodologia)
  - Todas as escolas (/escola/<slug>)
  - Todos os 2.845 enredos (/enredo/<id>)
"""

from __future__ import annotations

import json
import re
import unicodedata
from datetime import date
from pathlib import Path
from urllib.parse import quote
from xml.sax.saxutils import escape

BASE_DIR = Path(__file__).resolve().parent.parent
ORIGIN = "https://passareladados.vercel.app"
TEMATICA_JSON = BASE_DIR / "data" / "enredos_tematica.json"
PERSON_PHOTOS_JSON = BASE_DIR / "data" / "person_photos.json"
SITEMAP_PATH = BASE_DIR / "sitemap.xml"
ROBOTS_PATH = BASE_DIR / "robots.txt"

STATIC_ROUTES = [
    ("/", "1.0", "weekly"),
    ("/previsao-2027", "0.9", "weekly"),
    ("/guia-2027", "0.9", "weekly"),
    ("/palpite-2027", "0.8", "weekly"),
    ("/simulador", "0.8", "weekly"),
    ("/enredos", "0.9", "weekly"),
    ("/apuracoes", "0.9", "weekly"),
    ("/quesitos", "0.8", "monthly"),
    ("/mercado", "0.8", "monthly"),
    ("/mitos", "0.8", "monthly"),
    ("/perfis", "0.8", "weekly"),
    ("/rankings", "0.9", "weekly"),
    ("/comparar", "0.7", "monthly"),
    ("/palavras", "0.8", "monthly"),
    ("/palavras/frequencia", "0.7", "monthly"),
    ("/palavras/ranking", "0.7", "monthly"),
    ("/palavras/letras", "0.7", "monthly"),
    ("/palavras/decadas", "0.7", "monthly"),
    ("/metodologia", "0.6", "monthly"),
]


def slugify_person(name: str) -> str:
    txt = unicodedata.normalize("NFKD", str(name or "")).encode("ascii", "ignore").decode("ascii").lower()
    return re.sub(r"[^a-z0-9]+", "-", txt).strip("-")


def main() -> None:
    today = date.today().isoformat()
    data = json.loads(TEMATICA_JSON.read_text(encoding="utf-8"))
    enredos = data.get("enredos", [])

    school_slugs = sorted({r["school_slug"] for r in enredos if r.get("school_slug")})
    years = sorted({int(r["year"]) for r in enredos if r.get("year") and 1932 <= int(r["year"]) <= 2026}, reverse=True)
    enredo_ids = [r["id"] for r in enredos if r.get("id")]
    # Deduplica preservando ordem
    seen = set()
    uniq_enredos = []
    for eid in enredo_ids:
        if eid not in seen:
            seen.add(eid)
            uniq_enredos.append(eid)

    person_slugs = []
    if PERSON_PHOTOS_JSON.exists():
        photos = json.loads(PERSON_PHOTOS_JSON.read_text(encoding="utf-8"))
        seen_p = set()
        for k in sorted(photos.keys()):
            sl = slugify_person(k)
            if sl and sl not in seen_p:
                seen_p.add(sl)
                person_slugs.append(sl)

    lines = [
        '<?xml version="1.0" encoding="UTF-8"?>',
        '<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">',
    ]

    for path, prio, freq in STATIC_ROUTES:
        loc = escape(f"{ORIGIN}{path}")
        lines.append(f"  <url><loc>{loc}</loc><lastmod>{today}</lastmod><changefreq>{freq}</changefreq><priority>{prio}</priority></url>")

    for yr in years:
        loc = escape(f"{ORIGIN}/ano/{yr}")
        prio = "0.8" if yr >= 2015 else "0.6"
        lines.append(f"  <url><loc>{loc}</loc><lastmod>{today}</lastmod><changefreq>monthly</changefreq><priority>{prio}</priority></url>")

    for slug in school_slugs:
        loc = escape(f"{ORIGIN}/escola/{quote(slug, safe='')}")
        lines.append(f"  <url><loc>{loc}</loc><lastmod>{today}</lastmod><changefreq>monthly</changefreq><priority>0.7</priority></url>")

    for sl in person_slugs:
        loc = escape(f"{ORIGIN}/integrante/{quote(sl, safe='')}")
        lines.append(f"  <url><loc>{loc}</loc><lastmod>{today}</lastmod><changefreq>monthly</changefreq><priority>0.7</priority></url>")

    for eid in uniq_enredos:
        loc = escape(f"{ORIGIN}/enredo/{quote(eid, safe='')}")
        prio = "0.8" if eid.endswith("-2027") else "0.6"
        lines.append(f"  <url><loc>{loc}</loc><lastmod>{today}</lastmod><changefreq>monthly</changefreq><priority>{prio}</priority></url>")

    lines.append("</urlset>")
    SITEMAP_PATH.write_text("\n".join(lines) + "\n", encoding="utf-8")

    robots = "\n".join([
        "User-agent: *",
        "Allow: /",
        f"Sitemap: {ORIGIN}/sitemap.xml",
        "",
    ])
    ROBOTS_PATH.write_text(robots, encoding="utf-8")

    total_urls = len(STATIC_ROUTES) + len(years) + len(school_slugs) + len(person_slugs) + len(uniq_enredos)
    print(
        f"Gerados: sitemap.xml ({total_urls} URLs: {len(STATIC_ROUTES)} fixas, "
        f"{len(years)} anos, {len(school_slugs)} escolas, {len(person_slugs)} integrantes, {len(uniq_enredos)} enredos) e robots.txt"
    )


if __name__ == "__main__":
    main()
