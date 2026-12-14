#!/usr/bin/env python3
"""
Auditor completo para dossiês históricos enriquecidos do Passarela Dados.

Valida:
  1. Presença e qualidade dos blocos editoriais históricos
     (linha_do_tempo, galeria_historica, imprensa_historica, legado_destaques, anotacoes, fontes)
  2. Existência em disco de ativos locais (`assets/...`)
  3. Status HTTP real de TODAS as URLs externas (com verificação de Content-Type image/*
     para imagens e fallback HEAD -> GET Range: bytes=0-1023)
  4. Ausência de URLs duplicadas e presença de créditos obrigatórios

Uso:
  python scripts/audit_historic_enredo.py beija-flor-de-nilopolis-1989
  python scripts/audit_historic_enredo.py --all-enriched
"""

from __future__ import annotations

import argparse
import json
import re
import ssl
import sys
import time
import urllib.error
import urllib.request
from pathlib import Path

BASE_DIR = Path(__file__).resolve().parent.parent
ENREDOS_DIR = BASE_DIR / "content" / "enredos"

USER_AGENT = "PassarelaDados/1.0 (https://passareladados.vercel.app; contato@passareladados.vercel.app)"


def check_url(url: str, expect_image: bool = False) -> tuple[str, str]:
    ctx = ssl.create_default_context()
    headers = {"User-Agent": USER_AGENT}

    def _try(method: str, extra_headers: dict | None = None):
        hdr = dict(headers)
        if extra_headers:
            hdr.update(extra_headers)
        req = urllib.request.Request(url, headers=hdr, method=method)
        with urllib.request.urlopen(req, timeout=18, context=ctx) as resp:
            return resp.status, (resp.headers.get("Content-Type") or "").lower(), resp.geturl()

    try:
        status, ctype, _ = _try("HEAD")
        if status >= 400 or (expect_image and not ctype.startswith("image/")):
            status, ctype, _ = _try("GET", {"Range": "bytes=0-1023"})
    except urllib.error.HTTPError as exc:
        if exc.code == 429:
            time.sleep(2.5)
            try:
                status, ctype, _ = _try("GET", {"Range": "bytes=0-1023"})
            except urllib.error.HTTPError as exc2:
                return "FAIL", f"HTTP {exc2.code}"
            except Exception as exc2:
                return "FAIL", f"{type(exc2).__name__}: {exc2}"
        elif exc.code in (400, 403, 405, 501):
            try:
                status, ctype, _ = _try("GET", {"Range": "bytes=0-1023"})
            except urllib.error.HTTPError as exc2:
                return "FAIL", f"HTTP {exc2.code}"
            except Exception as exc2:
                return "FAIL", f"{type(exc2).__name__}: {exc2}"
        else:
            return "FAIL", f"HTTP {exc.code}"
    except Exception as exc:
        return "FAIL", f"{type(exc).__name__}: {exc}"

    if not (200 <= status < 300):
        return "FAIL", f"HTTP {status}"
    if expect_image and not ctype.startswith("image/"):
        return "FAIL", f"Content-Type inesperado: {ctype}"
    return "PASS", f"HTTP {status} ({ctype.split(';')[0]})"


def audit_single(path: Path, url_cache: dict[tuple[str, bool], tuple[str, str]], quiet: bool = False) -> tuple[int, int, int, list[str]]:
    doc = json.loads(path.read_text(encoding="utf-8"))
    eid = doc.get("id", path.stem)
    passes = 0
    warns = 0
    fails = 0
    fail_lines: list[str] = []

    def report(level: str, label: str, detail: str) -> None:
        nonlocal passes, warns, fails
        if level == "PASS":
            passes += 1
        elif level == "WARN":
            warns += 1
        else:
            fails += 1
            fail_lines.append(f"  [FAIL] {eid} -> {label}: {detail}")
        if not quiet or level == "FAIL":
            print(f"  [{level:4}] {label:<36} {detail}")

    if not quiet:
        print(f"\n=== Auditoria Histórica: {eid} ===")

    # 1. Presença de blocos
    tl = doc.get("linha_do_tempo") or []
    gal = doc.get("galeria_historica") or []
    imp = doc.get("imprensa_historica") or []
    leg = doc.get("legado_destaques") or []
    anns = doc.get("anotacoes") or []
    fontes = doc.get("fontes") or []

    report("PASS" if tl else "WARN", "linha_do_tempo", f"{len(tl)} marco(s)")
    report("PASS" if gal else "WARN", "galeria_historica", f"{len(gal)} foto(s)")
    report("PASS" if imp else "WARN", "imprensa_historica", f"{len(imp)} registro(s)")
    report("PASS" if leg else "WARN", "legado_destaques", f"{len(leg)} card(s)")
    report("PASS" if len(anns) >= 6 else "WARN", "anotacoes", f"{len(anns)} nota(s)")
    report("PASS" if fontes else "WARN", "fontes", f"{len(fontes)} fonte(s)")

    # 2. Créditos obrigatórios
    missing_credits = 0
    for idx, item in enumerate(gal):
        if not str(item.get("credito") or "").strip():
            missing_credits += 1
            report("FAIL", f"galeria[{idx}].credito", "ausente")
    for idx, item in enumerate(imp):
        if not str(item.get("credito") or "").strip():
            missing_credits += 1
            report("FAIL", f"imprensa[{idx}].credito", "ausente")
    if missing_credits == 0 and (gal or imp):
        report("PASS", "creditos", "todos os itens possuem crédito")

    # 3. URLs e ativos locais
    urls_to_check: list[tuple[str, str, bool]] = []
    seen_img_urls: set[str] = set()
    for idx, item in enumerate(gal):
        img = str(item.get("imagem_url") or "").strip()
        if img:
            if img in seen_img_urls:
                report("WARN", f"galeria[{idx}].imagem_url", "URL duplicada")
            seen_img_urls.add(img)
            urls_to_check.append((f"galeria[{idx}].img", img, True))
        src = str(item.get("fonte_url") or "").strip()
        if src:
            urls_to_check.append((f"galeria[{idx}].fonte", src, False))

    for idx, item in enumerate(imp):
        img = str(item.get("imagem_url") or "").strip()
        if img:
            urls_to_check.append((f"imprensa[{idx}].img", img, True))
        src = str(item.get("fonte_url") or "").strip()
        if src:
            urls_to_check.append((f"imprensa[{idx}].fonte", src, False))

    fh = doc.get("foto_historica")
    if isinstance(fh, dict) and fh.get("url"):
        urls_to_check.append(("foto_historica.url", str(fh["url"]).strip(), True))

    for idx, f in enumerate(fontes):
        furl = str(f.get("url") or "").strip()
        if furl:
            urls_to_check.append((f"fontes[{idx}].url", furl, False))

    for label, target, expect_img in urls_to_check:
        if re.match(r"^https?://", target):
            key = (target, expect_img)
            if key in url_cache:
                lvl, detail = url_cache[key]
            else:
                lvl, detail = check_url(target, expect_image=expect_img)
                url_cache[key] = (lvl, detail)
                time.sleep(0.3)
            report(lvl, label, f"{detail} | {target[:75]}")
        else:
            local_path = BASE_DIR / target.lstrip("/")
            if local_path.exists() and local_path.is_file():
                size_kb = local_path.stat().st_size / 1024
                report("PASS", label, f"local OK ({size_kb:.1f} KB) | {target}")
            else:
                report("FAIL", label, f"arquivo local não encontrado | {target}")

    if not quiet:
        print(f"  Resumo: {passes} PASS · {warns} WARN · {fails} FAIL")
    return passes, warns, fails, fail_lines


def main() -> int:
    parser = argparse.ArgumentParser(description="Audita dossiês históricos enriquecidos")
    parser.add_argument("enredo_id", nargs="?", help="ID do enredo para auditar")
    parser.add_argument("--all-enriched", action="store_true", help="Audita todos os dossiês com blocos históricos")
    parser.add_argument("--quiet", action="store_true", help="Exibe apenas falhas e resumo final")
    args = parser.parse_args()

    targets: list[Path] = []
    if args.all_enriched:
        for p in sorted(ENREDOS_DIR.glob("*.json")):
            doc = json.loads(p.read_text(encoding="utf-8"))
            if doc.get("linha_do_tempo") or doc.get("galeria_historica") or doc.get("imprensa_historica"):
                targets.append(p)
        if not targets:
            print("Nenhum dossiê histórico enriquecido encontrado.")
            return 0
    elif args.enredo_id:
        p = ENREDOS_DIR / f"{args.enredo_id}.json"
        if not p.exists():
            print(f"Arquivo não encontrado: {p}", file=sys.stderr)
            return 1
        targets.append(p)
    else:
        parser.error("Informe um enredo_id ou use --all-enriched.")

    url_cache: dict[tuple[str, bool], tuple[str, str]] = {}
    total_p = total_w = total_f = 0
    all_fails: list[str] = []
    for idx, p in enumerate(targets, start=1):
        pp, ww, ff, fl = audit_single(p, url_cache=url_cache, quiet=args.quiet)
        total_p += pp
        total_w += ww
        total_f += ff
        all_fails.extend(fl)
        if args.quiet and (idx % 15 == 0 or idx == len(targets)):
            print(f"  Progresso auditoria: {idx}/{len(targets)} ({len(url_cache)} URLs únicas verificadas)")

    print(f"\nTOTAL GERAL ({len(targets)} dossiê(s), {len(url_cache)} URLs únicas): {total_p} PASS · {total_w} WARN · {total_f} FAIL")
    if all_fails:
        print("Falhas detalhadas:")
        for line in all_fails:
            print(line)
    return 1 if total_f > 0 else 0


if __name__ == "__main__":
    raise SystemExit(main())
