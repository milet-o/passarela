#!/usr/bin/env python3
"""
Compila e valida os dossiês e anotações editoriais de enredos (content/glossario.json
e content/enredos/*.json) em:
  - data/enredos_index.js (índice leve + glossário + links cruzados, carregado no início)
  - data/enredos_anos/<ano>.js (dossiês e anotações por temporada, carregados sob demanda)
"""

from __future__ import annotations

import json
import re
import sys
from collections import defaultdict
from datetime import datetime, timezone
from pathlib import Path

BASE_DIR = Path(__file__).resolve().parent.parent
CONTENT_DIR = BASE_DIR / "content"
ENREDOS_DIR = CONTENT_DIR / "enredos"
GLOSSARIO_PATH = CONTENT_DIR / "glossario.json"
SAMBAS_JSON = BASE_DIR / "data" / "sambas.json"
FORECAST_JSON = BASE_DIR / "data" / "forecast_2027.json"
OUT_INDEX_JS = BASE_DIR / "data" / "enredos_index.js"
OUT_YEARS_DIR = BASE_DIR / "data" / "enredos_anos"

VALID_CATEGORIES = {
    "glossario": "Glossário & Etimologia",
    "historia": "História, Literatura & Personagens",
    "religiosidade": "Religiosidade & Encantaria",
    "sinopse": "Da Sinopse à Avenida",
    "escola": "DNA da Escola",
    "poetica": "Poética & Música",
}


def find_nth_occurrence(haystack: str, needle: str, n: int) -> int:
    if not needle or n < 1:
        return -1
    start = 0
    for _ in range(n):
        idx = haystack.find(needle, start)
        if idx == -1:
            return -1
        start = idx + len(needle)
    return start - len(needle)


def load_known_records() -> dict[str, dict]:
    records: dict[str, dict] = {}
    if SAMBAS_JSON.exists():
        data = json.loads(SAMBAS_JSON.read_text(encoding="utf-8"))
        for item in data.get("sambas", []):
            rid = item.get("id")
            if rid:
                records[rid] = {
                    "id": rid,
                    "school": item.get("school", ""),
                    "school_slug": item.get("school_slug", ""),
                    "year": item.get("year"),
                    "enredo": item.get("enredo", ""),
                    "has_lyrics": bool(item.get("letra")),
                }
    if FORECAST_JSON.exists():
        fc = json.loads(FORECAST_JSON.read_text(encoding="utf-8"))
        for item in fc.get("schools", []):
            rid = item.get("id")
            if rid:
                records[rid] = {
                    "id": rid,
                    "school": item.get("school", ""),
                    "school_slug": item.get("school_slug", ""),
                    "year": item.get("year", 2027),
                    "enredo": item.get("enredo", ""),
                    "has_lyrics": bool(item.get("letra")),
                }
    return records


def validate_glossario(glossario: dict) -> list[str]:
    errors: list[str] = []
    if not isinstance(glossario, dict):
        return ["content/glossario.json deve ser um objeto JSON chaveado por slug."]
    for gid, entry in glossario.items():
        if not isinstance(entry, dict):
            errors.append(f"Glossário '{gid}': entrada deve ser objeto.")
            continue
        for req in ("termo", "origem", "categoria", "resumo", "definicao"):
            if not str(entry.get(req, "")).strip():
                errors.append(f"Glossário '{gid}': campo '{req}' obrigatório/vazio.")
        cat = entry.get("categoria")
        if cat not in VALID_CATEGORIES:
            errors.append(f"Glossário '{gid}': categoria inválida '{cat}'.")
    return errors


def validate_enredo(
    path: Path,
    known_records: dict[str, dict],
    glossario: dict,
) -> tuple[dict | None, list[str]]:
    errors: list[str] = []
    try:
        doc = json.loads(path.read_text(encoding="utf-8"))
    except Exception as exc:
        return None, [f"{path.name}: JSON inválido ({exc})"]

    eid = doc.get("id")
    if not eid or eid != path.stem:
        errors.append(f"{path.name}: campo 'id' ('{eid}') deve coincidir com nome do arquivo '{path.stem}'.")
    if eid and eid not in known_records:
        errors.append(f"{path.name}: id '{eid}' não encontrado em sambas.json nem forecast_2027.json.")

    for req in ("status", "subtitulo_editorial", "resumo_curto"):
        if not str(doc.get(req, "")).strip():
            errors.append(f"{path.name}: campo '{req}' obrigatório/vazio.")

    tese = doc.get("tese_ensaio")
    if not isinstance(tese, list) or not tese or not all(isinstance(p, str) and p.strip() for p in tese):
        errors.append(f"{path.name}: 'tese_ensaio' deve ser lista não-vazia de parágrafos.")

    if "na_avenida" in doc and doc["na_avenida"] is not None:
        na_av = doc["na_avenida"]
        if isinstance(na_av, str):
            if not na_av.strip():
                errors.append(f"{path.name}: 'na_avenida' não pode ser string vazia.")
        elif isinstance(na_av, list):
            if not na_av or not all(isinstance(p, str) and p.strip() for p in na_av):
                errors.append(f"{path.name}: 'na_avenida' em lista deve conter strings não-vazias.")
        else:
            errors.append(f"{path.name}: 'na_avenida' deve ser string ou lista de strings.")

    secoes = doc.get("secoes_letra")
    uses_record_lyrics = doc.get("letra_no_acervo") is True
    if uses_record_lyrics:
        if secoes:
            errors.append(f"{path.name}: não combine 'letra_no_acervo' com 'secoes_letra'.")
        if not known_records.get(eid, {}).get("has_lyrics"):
            errors.append(f"{path.name}: 'letra_no_acervo' requer letra no registro do samba.")
        secoes = []
    elif not isinstance(secoes, list) or not secoes:
        errors.append(f"{path.name}: 'secoes_letra' deve ser lista não-vazia.")
        return None, errors

    for s_idx, sec in enumerate(secoes):
        if not isinstance(sec, dict) or not str(sec.get("label", "")).strip():
            errors.append(f"{path.name}: seção {s_idx} sem 'label'.")
        linhas = sec.get("linhas")
        if not isinstance(linhas, list) or not linhas:
            errors.append(f"{path.name}: seção {s_idx} sem 'linhas'.")

    anotacoes = doc.get("anotacoes", [])
    if not isinstance(anotacoes, list):
        errors.append(f"{path.name}: 'anotacoes' deve ser lista.")
        return None, errors
    if uses_record_lyrics and anotacoes:
        errors.append(f"{path.name}: 'anotacoes' exige 'secoes_letra' no próprio dossiê.")

    seen_ids: set[str] = set()
    line_spans: dict[tuple[int, int], list[tuple[int, int, str]]] = defaultdict(list)

    for a_idx, ann in enumerate(anotacoes):
        if not isinstance(ann, dict):
            errors.append(f"{path.name}: anotação #{a_idx} não é objeto.")
            continue
        aid = str(ann.get("id", "")).strip()
        if not aid:
            errors.append(f"{path.name}: anotação #{a_idx} sem 'id'.")
        elif aid in seen_ids:
            errors.append(f"{path.name}: id de anotação duplicado '{aid}'.")
        seen_ids.add(aid)

        cat = ann.get("categoria")
        if cat not in VALID_CATEGORIES:
            errors.append(f"{path.name} [{aid}]: categoria inválida '{cat}'.")

        s_idx = ann.get("secao_idx")
        l_idx = ann.get("linha_idx")
        if not isinstance(s_idx, int) or s_idx < 0 or s_idx >= len(secoes):
            errors.append(f"{path.name} [{aid}]: secao_idx inválido ({s_idx}).")
            continue
        linhas = secoes[s_idx].get("linhas", [])
        if not isinstance(l_idx, int) or l_idx < 0 or l_idx >= len(linhas):
            errors.append(f"{path.name} [{aid}]: linha_idx inválido ({l_idx}) na seção {s_idx}.")
            continue

        line_txt = linhas[l_idx]
        match_str = ann.get("match", "")
        occ = ann.get("occurrence", 1)
        if not isinstance(occ, int) or occ < 1:
            errors.append(f"{path.name} [{aid}]: 'occurrence' inválido ({occ}).")
            continue

        pos = find_nth_occurrence(line_txt, match_str, occ)
        if pos == -1:
            errors.append(
                f"{path.name} [{aid}]: match '{match_str}' (occ={occ}) não encontrado em "
                f"secao={s_idx}, linha={l_idx}: '{line_txt}'"
            )
            continue

        span_start, span_end = pos, pos + len(match_str)
        for prev_start, prev_end, prev_id in line_spans[(s_idx, l_idx)]:
            if not (span_end <= prev_start or span_start >= prev_end):
                errors.append(
                    f"{path.name} [{aid}]: sobreposição na seção {s_idx}, linha {l_idx} com '{prev_id}'."
                )
        line_spans[(s_idx, l_idx)].append((span_start, span_end, aid))

        if not str(ann.get("titulo", "")).strip():
            errors.append(f"{path.name} [{aid}]: 'titulo' obrigatório/vazio.")
        texto = ann.get("texto")
        if not isinstance(texto, list) or not texto or not all(isinstance(t, str) and t.strip() for t in texto):
            errors.append(f"{path.name} [{aid}]: 'texto' deve ser lista não-vazia de strings.")

        gid = ann.get("glossario_id")
        if gid and gid not in glossario:
            errors.append(f"{path.name} [{aid}]: glossario_id '{gid}' não existe em content/glossario.json.")

    if "youtube_id" in doc and doc["youtube_id"] is not None:
        yt_id = str(doc["youtube_id"]).strip()
        if yt_id and not re.fullmatch(r"[A-Za-z0-9_-]{11}", yt_id):
            errors.append(f"{path.name}: 'youtube_id' inválido ('{yt_id}').")

    if "audio_oficial_url" in doc and doc["audio_oficial_url"] is not None:
        aurl = str(doc["audio_oficial_url"]).strip()
        if aurl and not re.match(r"^https?://", aurl):
            errors.append(f"{path.name}: 'audio_oficial_url' deve começar com http:// ou https://.")

    if "foto_historica" in doc and doc["foto_historica"] is not None:
        fh = doc["foto_historica"]
        if not isinstance(fh, dict) or not str(fh.get("url", "")).strip():
            errors.append(f"{path.name}: 'foto_historica' deve ser objeto com campo 'url' não-vazio.")

    if "linha_do_tempo" in doc and doc["linha_do_tempo"] is not None:
        tl = doc["linha_do_tempo"]
        if not isinstance(tl, list):
            errors.append(f"{path.name}: 'linha_do_tempo' deve ser lista de marcos.")
        else:
            for idx, item in enumerate(tl):
                if not isinstance(item, dict):
                    errors.append(f"{path.name}: linha_do_tempo[{idx}] deve ser objeto.")
                    continue
                for req in ("data", "fase", "titulo", "descricao"):
                    if not str(item.get(req, "")).strip():
                        errors.append(f"{path.name}: linha_do_tempo[{idx}] sem '{req}'.")
                if "destaque" in item and not isinstance(item["destaque"], bool):
                    errors.append(f"{path.name}: linha_do_tempo[{idx}].destaque deve ser booleano.")

    if "imprensa_historica" in doc and doc["imprensa_historica"] is not None:
        imp = doc["imprensa_historica"]
        if not isinstance(imp, list):
            errors.append(f"{path.name}: 'imprensa_historica' deve ser lista de registros.")
        else:
            for idx, item in enumerate(imp):
                if not isinstance(item, dict):
                    errors.append(f"{path.name}: imprensa_historica[{idx}] deve ser objeto.")
                    continue
                for req in ("jornal", "data", "manchete", "resumo", "fonte_url", "credito"):
                    if not str(item.get(req, "")).strip():
                        errors.append(f"{path.name}: imprensa_historica[{idx}] sem '{req}'.")
                furl = str(item.get("fonte_url", "")).strip()
                if furl and not re.match(r"^https?://", furl):
                    errors.append(f"{path.name}: imprensa_historica[{idx}].fonte_url deve começar com http:// ou https://.")
                if "ocorrencias_acervo" in item and item["ocorrencias_acervo"] is not None:
                    if not isinstance(item["ocorrencias_acervo"], int) or item["ocorrencias_acervo"] < 0:
                        errors.append(f"{path.name}: imprensa_historica[{idx}].ocorrencias_acervo deve ser inteiro >= 0.")

    if "galeria_historica" in doc and doc["galeria_historica"] is not None:
        gal = doc["galeria_historica"]
        if not isinstance(gal, list):
            errors.append(f"{path.name}: 'galeria_historica' deve ser lista de fotos.")
        else:
            for idx, item in enumerate(gal):
                if not isinstance(item, dict):
                    errors.append(f"{path.name}: galeria_historica[{idx}] deve ser objeto.")
                    continue
                for req in ("titulo", "legenda", "imagem_url", "credito"):
                    if not str(item.get(req, "")).strip():
                        errors.append(f"{path.name}: galeria_historica[{idx}] sem '{req}'.")
                furl = str(item.get("fonte_url", "")).strip()
                if furl and not re.match(r"^https?://", furl):
                    errors.append(f"{path.name}: galeria_historica[{idx}].fonte_url deve começar com http:// ou https://.")

    if "legado_destaques" in doc and doc["legado_destaques"] is not None:
        leg = doc["legado_destaques"]
        if not isinstance(leg, list):
            errors.append(f"{path.name}: 'legado_destaques' deve ser lista de cards.")
        else:
            for idx, item in enumerate(leg):
                if not isinstance(item, dict):
                    errors.append(f"{path.name}: legado_destaques[{idx}] deve ser objeto.")
                    continue
                for req in ("titulo", "texto"):
                    if not str(item.get(req, "")).strip():
                        errors.append(f"{path.name}: legado_destaques[{idx}] sem '{req}'.")

    return doc, errors


def main() -> int:
    CONTENT_DIR.mkdir(parents=True, exist_ok=True)
    ENREDOS_DIR.mkdir(parents=True, exist_ok=True)
    OUT_YEARS_DIR.mkdir(parents=True, exist_ok=True)

    known_records = load_known_records()
    if not known_records:
        print("ERRO: nenhum registro carregado de data/sambas.json ou data/forecast_2027.json.", file=sys.stderr)
        return 1

    if GLOSSARIO_PATH.exists():
        glossario = json.loads(GLOSSARIO_PATH.read_text(encoding="utf-8"))
    else:
        glossario = {}

    all_errors: list[str] = []
    all_errors.extend(validate_glossario(glossario))

    enredo_files = sorted(ENREDOS_DIR.glob("*.json"))
    by_year: dict[int, dict[str, dict]] = defaultdict(dict)
    index: dict[str, dict] = {}
    cross_links: dict[str, list[dict]] = defaultdict(list)

    for path in enredo_files:
        doc, errs = validate_enredo(path, known_records, glossario)
        all_errors.extend(errs)
        if errs or doc is None:
            continue

        eid = doc["id"]
        rec_meta = known_records[eid]
        yr = int(rec_meta["year"])
        total_lines = sum(len(s.get("linhas", [])) for s in doc.get("secoes_letra", []))
        ann_list = doc.get("anotacoes", [])
        annotated_lines = len({(a["secao_idx"], a["linha_idx"]) for a in ann_list})

        seen_gid_in_enredo: set[str] = set()
        for ann in ann_list:
            gid = ann.get("glossario_id")
            if gid and gid not in seen_gid_in_enredo:
                seen_gid_in_enredo.add(gid)
                cross_links[gid].append({
                    "enredo_id": eid,
                    "school": rec_meta["school"],
                    "school_slug": rec_meta["school_slug"],
                    "year": yr,
                    "enredo": rec_meta["enredo"],
                    "ann_id": ann["id"],
                })

        by_year[yr][eid] = doc
        index[eid] = {
            "id": eid,
            "year": yr,
            "status": doc.get("status", "anotado"),
            "subtitulo_editorial": doc.get("subtitulo_editorial", ""),
            "resumo_curto": doc.get("resumo_curto", ""),
            "compositores_full": doc.get("compositores_full", ""),
            "ann_count": len(ann_list),
            "annotated_lines": annotated_lines,
            "total_lines": total_lines,
            "glossario_ids": sorted(seen_gid_in_enredo),
            "historico_enriquecido": bool(
                doc.get("linha_do_tempo") or doc.get("imprensa_historica") or doc.get("galeria_historica")
            ),
            "fotos_count": len(doc.get("galeria_historica") or []),
            "imprensa_count": len(doc.get("imprensa_historica") or []),
            "timeline_count": len(doc.get("linha_do_tempo") or []),
        }

    if all_errors:
        print(f"FALHA NA VALIDAÇÃO ({len(all_errors)} erro(s)):", file=sys.stderr)
        for err in all_errors:
            print(f"  - {err}", file=sys.stderr)
        return 1

    for gid in cross_links:
        cross_links[gid].sort(key=lambda x: (-int(x.get("year") or 0), x.get("school", "")))

    years_available = sorted(by_year.keys(), reverse=True)
    total_enredos = sum(len(m) for m in by_year.values())
    total_annotations = sum(
        len(doc.get("anotacoes", []))
        for year_map in by_year.values()
        for doc in year_map.values()
    )

    index_payload = {
        "generated_at": datetime.now(timezone.utc).isoformat(timespec="seconds"),
        "categories": VALID_CATEGORIES,
        "stats": {
            "total_enredos": total_enredos,
            "total_glossario": len(glossario),
            "total_anotacoes": total_annotations,
        },
        "yearsAvailable": years_available,
        "loadedYears": {},
        "glossario": glossario,
        "cross_links": dict(cross_links),
        "index": index,
        "byId": {},
    }

    register_helper = (
        "// Arquivo gerado automaticamente por scripts/build_enredos.py — não editar manualmente.\n"
        "window.__ENREDOS_PENDING_YEARS = window.__ENREDOS_PENDING_YEARS || {};\n"
        "window.ENREDOS_EDITORIAL = "
        + json.dumps(index_payload, ensure_ascii=False, separators=(",", ":"))
        + ";\n"
        "window.__ENREDOS_REGISTER_YEAR = function (year, map) {\n"
        "  var ed = window.ENREDOS_EDITORIAL;\n"
        "  if (!ed) { window.__ENREDOS_PENDING_YEARS[year] = map; return; }\n"
        "  var keys = Object.keys(map || {});\n"
        "  for (var i = 0; i < keys.length; i++) { ed.byId[keys[i]] = map[keys[i]]; }\n"
        "  ed.loadedYears[year] = true;\n"
        "};\n"
        "(function () {\n"
        "  var pend = window.__ENREDOS_PENDING_YEARS;\n"
        "  var py = Object.keys(pend);\n"
        "  for (var i = 0; i < py.length; i++) { window.__ENREDOS_REGISTER_YEAR(Number(py[i]), pend[py[i]]); }\n"
        "})();\n"
    )
    OUT_INDEX_JS.write_text(register_helper, encoding="utf-8")

    # Bump version query param on index.html so CDN/browsers never serve stale data/enredos_index.js
    index_html_path = BASE_DIR / "index.html"
    if index_html_path.exists():
        ver_tag = datetime.now(timezone.utc).strftime("%Y%m%d%H%M%S")
        html_txt = index_html_path.read_text(encoding="utf-8")
        new_html = re.sub(
            r'(src=["\']data/enredos_index\.js)(?:\?v=[^"\']*)?(["\'])',
            rf"\g<1>?v={ver_tag}\g<2>",
            html_txt,
        )
        if new_html != html_txt:
            index_html_path.write_text(new_html, encoding="utf-8")

    # Remove stale year chunks if any
    expected_files = {f"{yr}.js" for yr in years_available}
    for old_file in OUT_YEARS_DIR.glob("*.js"):
        if old_file.name not in expected_files:
            old_file.unlink()

    for yr in years_available:
        chunk_path = OUT_YEARS_DIR / f"{yr}.js"
        chunk_js = (
            "// Arquivo gerado automaticamente por scripts/build_enredos.py — não editar manualmente.\n"
            "(window.__ENREDOS_REGISTER_YEAR || function (y, m) { "
            "(window.__ENREDOS_PENDING_YEARS = window.__ENREDOS_PENDING_YEARS || {})[y] = m; })("
            + str(yr)
            + ","
            + json.dumps(by_year[yr], ensure_ascii=False, separators=(",", ":"))
            + ");\n"
        )
        chunk_path.write_text(chunk_js, encoding="utf-8")

    print(
        f"OK: {total_enredos} enredo(s) em {len(years_available)} temporada(s), "
        f"{total_annotations} anotações, {len(glossario)} verbete(s) no glossário"
    )
    print(f"  -> {OUT_INDEX_JS.relative_to(BASE_DIR)} ({OUT_INDEX_JS.stat().st_size / 1024:.1f} KB)")
    for yr in years_available:
        p = OUT_YEARS_DIR / f"{yr}.js"
        print(f"  -> {p.relative_to(BASE_DIR)} ({p.stat().st_size / 1024:.1f} KB · {len(by_year[yr])} enredos)")
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
