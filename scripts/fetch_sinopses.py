#!/usr/bin/env python3
"""
Baixa sinopses oficiais do Sambario para um dado ano (Grupo Especial) em
scraper_cache/sambario_sinopses/<ano>/<id>.html e extrai textos limpos
(letra oficial, ficha/compositores, sinopse, notas oficiais e críticas)
para redação dos dossiês.
"""

from __future__ import annotations

import argparse
import html
import json
import re
import ssl
import urllib.request
from pathlib import Path

BASE_DIR = Path(__file__).resolve().parent.parent
SAMBAS_JSON = BASE_DIR / "data" / "sambas.json"
SAMBARIO_ANO_DIR = BASE_DIR / "scraper_cache" / "sambario_ano"
SAMBARIO_CRITICS_DIR = BASE_DIR / "scraper_cache" / "sambario_critics"
SINOPSES_CACHE = BASE_DIR / "scraper_cache" / "sambario_sinopses"

SSL_CTX = ssl.create_default_context()
HEADERS = {"User-Agent": "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36"}

SLUG_TO_SAMBARIO_PREFIX = {
    "beija-flor-de-nilopolis": "beija",
    "academicos-do-grande-rio": "granderio",
    "imperatriz-leopoldinense": "imperatriz",
    "unidos-do-viradouro": "viradouro",
    "portela": "portela",
    "estacao-primeira-de-mangueira": "mangueira",
    "academicos-do-salgueiro": "salgueiro",
    "unidos-de-vila-isabel": "vila",
    "unidos-da-tijuca": "tijuca",
    "paraiso-do-tuiuti": "tuiuti",
    "mocidade-independente-de-padre-miguel": "mocidade",
    "unidos-de-padre-miguel": "miguel",
    "unidos-do-porto-da-pedra": "porto",
    "imperio-serrano": "imperio",
    "academicos-de-niteroi": "niteroi",
    "sao-clemente": "saoclemente",
    "estacio-de-sa": "estacio",
    "uniao-da-ilha-do-governador": "ilha",
}


def clean_sambario_html(raw_bytes: bytes) -> str:
    raw = raw_bytes.decode("latin-1", errors="replace")
    raw = re.sub(r"<(script|style)[^>]*>.*?</\1>", " ", raw, flags=re.S | re.I)
    raw = re.sub(r"<br\s*/?>", "\n", raw, flags=re.I)
    raw = re.sub(r"</(p|div|tr|h[1-6]|li)>", "\n", raw, flags=re.I)
    txt = html.unescape(re.sub(r"<[^>]+>", " ", raw))
    lines = [re.sub(r"\s+", " ", ln).strip() for ln in txt.splitlines()]
    noise = (
        "SAMBARIO - O site dos sambas-enredo",
        "PRINCIPAL EQUIPE ARQUIVO DE ATUALIZAÇÕES",
        "Editorial Sambas Comentários dos Sambas",
        "Espaço LIESV",
        "Enredos Escolas de Samba Resultados Carnavalescos",
        "Cláudio Carvalho Denise João Marcos",
    )
    cleaned: list[str] = []
    for ln in lines:
        if not ln:
            continue
        if any(ln.startswith(n) for n in noise):
            continue
        cleaned.append(ln)
    return "\n".join(cleaned)


def fetch_url(url: str, timeout: int = 12) -> bytes | None:
    try:
        req = urllib.request.Request(url, headers=HEADERS)
        with urllib.request.urlopen(req, timeout=timeout, context=SSL_CTX) as resp:
            if resp.status >= 400:
                return None
            return resp.read()
    except Exception:
        return None


def main() -> int:
    parser = argparse.ArgumentParser()
    parser.add_argument("--year", type=int, required=True)
    parser.add_argument("--out-dir", type=Path, required=True)
    args = parser.parse_args()

    year = args.year
    out_dir: Path = args.out_dir
    out_dir.mkdir(parents=True, exist_ok=True)
    cache_year_dir = SINOPSES_CACHE / str(year)
    cache_year_dir.mkdir(parents=True, exist_ok=True)

    db = json.loads(SAMBAS_JSON.read_text(encoding="utf-8"))
    ge = [
        s for s in db["sambas"]
        if s.get("year") == year
        and s.get("grupo") == "Grupo Especial"
        and (s.get("total_grupo") or 12) <= 14
    ]
    ge.sort(key=lambda x: (x.get("posicao") or 99, x.get("school", "")))
    print(f"Grupo Especial {year}: {len(ge)} escola(s)")

    SAMBARIO_ANO_DIR.mkdir(parents=True, exist_ok=True)
    for s in ge:
        sid = s["id"]
        slug = s.get("school_slug") or ""
        src_url = s.get("source_url") or ""
        m = re.search(r"sambando=([a-z0-9_]+)", src_url, re.I)
        key = m.group(1) if m else ""
        if not key and slug in SLUG_TO_SAMBARIO_PREFIX:
            key = f"{SLUG_TO_SAMBARIO_PREFIX[slug]}{year}"

        samba_file = SAMBARIO_ANO_DIR / f"{key}.html" if key else None
        if samba_file and not samba_file.exists():
            b_samba = fetch_url(f"https://www.sambariocarnaval.com/index.php?sambando={key}")
            if b_samba and len(b_samba) > 2500:
                samba_file.write_bytes(b_samba)
        samba_txt = clean_sambario_html(samba_file.read_bytes()) if samba_file and samba_file.exists() else (s.get("letra") or "")

        sin_cache = cache_year_dir / f"{sid}.html"
        sin_candidates = []
        if slug in SLUG_TO_SAMBARIO_PREFIX:
            sin_candidates.append(f"{SLUG_TO_SAMBARIO_PREFIX[slug]}{year}")
        if key and key not in sin_candidates:
            sin_candidates.append(key)

        used_sin_key = sin_candidates[0] if sin_candidates else ""
        sin_url = f"https://www.sambariocarnaval.com/index.php?sambando=sinopse{used_sin_key}" if used_sin_key else ""
        if not sin_cache.exists() or sin_cache.stat().st_size < 3000:
            for cand in sin_candidates:
                cand_url = f"https://www.sambariocarnaval.com/index.php?sambando=sinopse{cand}"
                b = fetch_url(cand_url)
                if b and len(b) > 3000 and b"404" not in b[:500]:
                    sin_cache.write_bytes(b)
                    sin_url = cand_url
                    break

        sin_txt = clean_sambario_html(sin_cache.read_bytes()) if sin_cache.exists() else ""
        sin_ok = len(sin_txt) > 500 and "404" not in sin_txt[:300]

        summary = {
            "id": sid,
            "school": s.get("school"),
            "year": year,
            "posicao": s.get("posicao"),
            "total_grupo": s.get("total_grupo"),
            "pontos": s.get("pontos"),
            "enredo": s.get("enredo"),
            "carnavalesco": s.get("carnavalesco"),
            "interprete": s.get("interprete"),
            "direcao_bateria": s.get("direcao_bateria"),
            "casal_mspb": s.get("casal_mspb"),
            "compositores_db": s.get("compositores"),
            "dia_desfile": s.get("dia_desfile"),
            "estandarte_total": s.get("estandarte_total"),
            "notas_quesitos": s.get("notas_quesitos"),
            "source_url": src_url,
            "sinopse_url": sin_url,
        }

        out_path = out_dir / f"{sid}.txt"
        out_path.write_text(
            "=== METADATA JSON ===\n"
            + json.dumps(summary, ensure_ascii=False, indent=2)
            + "\n\n=== SAMBA PAGE ===\n"
            + samba_txt
            + "\n\n=== SINOPSE PAGE ===\n"
            + sin_txt
            + "\n",
            encoding="utf-8",
        )
        print(
            f"  {str(s.get('posicao') or '-'):>2s}o | {sid:46s} | key={key:16s} | "
            f"samba={len(samba_txt):5d}ch | sinopse={len(sin_txt):5d}ch ({'OK' if sin_ok else 'FALTA'})"
        )

    # Extract critics for this year
    crit_files = sorted(SAMBARIO_CRITICS_DIR.glob(f"{year}*.html"))
    crit_parts: list[str] = []
    for cf in crit_files:
        crit_parts.append(f"=== {cf.name} ===\n" + clean_sambario_html(cf.read_bytes()))
    if crit_parts:
        (out_dir / f"_critics_{year}.txt").write_text("\n\n".join(crit_parts), encoding="utf-8")
        print(f"Críticas extraídas: {[c.name for c in crit_files]}")

    return 0


if __name__ == "__main__":
    raise SystemExit(main())
