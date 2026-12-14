#!/usr/bin/env python3
"""
Gera robots.txt e sitemap.xml na raiz do projeto com todas as URLs limpas:
  - Rotas principais (/, /previsao-2027, /simulador, /enredos, /perfis, /palavras, /decadas, /metodologia)
  - Todas as escolas (/escola/<slug>)
  - Todos os 2.845 enredos (/enredo/<id>)
"""

from __future__ import annotations

import json
from datetime import date
from pathlib import Path
from urllib.parse import quote
from xml.sax.saxutils import escape

BASE_DIR = Path(__file__).resolve().parent.parent
ORIGIN = "https://passareladados.vercel.app"
TEMATICA_JSON = BASE_DIR / "data" / "enredos_tematica.json"
SITEMAP_PATH = BASE_DIR / "sitemap.xml"
ROBOTS_PATH = BASE_DIR / "robots.txt"

STATIC_ROUTES = [
    ("/", "1.0", "weekly"),
    ("/previsao-2027", "0.9", "weekly"),
    ("/simulador", "0.8", "weekly"),
    ("/enredos", "0.9", "weekly"),
    ("/perfis", "0.8", "weekly"),
    ("/palavras", "0.8", "monthly"),
    ("/palavras/frequencia", "0.7", "monthly"),
    ("/palavras/ranking", "0.7", "monthly"),
    ("/palavras/letras", "0.7", "monthly"),
    ("/decadas", "0.7", "monthly"),
    ("/metodologia", "0.6", "monthly"),
]


def main() -> None:
    today = date.today().isoformat()
    data = json.loads(TEMATICA_JSON.read_text(encoding="utf-8"))
    enredos = data.get("enredos", [])

    school_slugs = sorted({r["school_slug"] for r in enredos if r.get("school_slug")})
    enredo_ids = [r["id"] for r in enredos if r.get("id")]
    # Deduplica preservando ordem
    seen = set()
    uniq_enredos = []
    for eid in enredo_ids:
        if eid not in seen:
            seen.add(eid)
            uniq_enredos.append(eid)

    lines = [
        '<?xml version="1.0" encoding="UTF-8"?>',
        '<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">',
    ]

    for path, prio, freq in STATIC_ROUTES:
        loc = escape(f"{ORIGIN}{path}")
        lines.append(f"  <url><loc>{loc}</loc><lastmod>{today}</lastmod><changefreq>{freq}</changefreq><priority>{prio}</priority></url>")

    for slug in school_slugs:
        loc = escape(f"{ORIGIN}/escola/{quote(slug, safe='')}")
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

    total_urls = len(STATIC_ROUTES) + len(school_slugs) + len(uniq_enredos)
    print(
        f"Gerados: sitemap.xml ({total_urls} URLs: {len(STATIC_ROUTES)} fixas, "
        f"{len(school_slugs)} escolas, {len(uniq_enredos)} enredos) e robots.txt"
    )


if __name__ == "__main__":
    main()
