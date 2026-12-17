#!/usr/bin/env python3
"""
Saneamento completo da base de dados do Passarela Dados:
  1. Reconstroi o `grupo` histórico real de cada desfile usando o cache HTML local
     (`scraper_cache/galeria_anos/*.html`) e a tabela-verdade `data/audit_champions_ge.json`.
  2. Corrige campeãs falsas no Grupo Especial (ex: títulos de Série A/Grupo 3 que estavam
     rotulados como Grupo Especial) e garante is_campea + Grupo Especial nas campeãs oficiais.
  3. Aplica `data/audit_staff_2026_2027.json` nos registros de 2026 (`sambas.json`) e
     2027 (`forecast_2027.json`).
  4. Normaliza nomes de pessoas via `data/person_aliases.json`.
  5. Salva `data/sambas.json`, `data/sambas.js`, `data/sambas.csv`,
     `data/forecast_2027.json` e `data/forecast_2027.js`.
"""

from __future__ import annotations

import csv
import html as html_lib
import json
import re
import unicodedata
from collections import Counter
from concurrent.futures import ThreadPoolExecutor
from pathlib import Path

BASE_DIR = Path(__file__).resolve().parent.parent
DATA_DIR = BASE_DIR / "data"
CACHE_GALERIA = BASE_DIR / "scraper_cache" / "galeria_anos"

SAMBAS_JSON = DATA_DIR / "sambas.json"
SAMBAS_JS = DATA_DIR / "sambas.js"
SAMBAS_CSV = DATA_DIR / "sambas.csv"
FORECAST_JSON = DATA_DIR / "forecast_2027.json"
FORECAST_JS = DATA_DIR / "forecast_2027.js"

CHAMPIONS_PATH = DATA_DIR / "audit_champions_ge.json"
STAFF_PATH = DATA_DIR / "audit_staff_2026_2027.json"
STAFF_BACKFILL_PATH = DATA_DIR / "audit_staff_2022_2026_ge.json"
ALIASES_PATH = DATA_DIR / "person_aliases.json"

STAFF_FIELDS = [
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


def strip_accents(s: str) -> str:
    return unicodedata.normalize("NFKD", str(s or "")).encode("ascii", "ignore").decode("ascii")


def extract_raw_division_from_html(html_text: str) -> str:
    # A Galeria do Samba coloca a divisão no <title> ou no primeiro cabeçalho (primeiros ~12KB do HTML)
    head = html_text[:15000]
    clean = re.sub(r"<[^>]+>", " ", head)
    clean = html_lib.unescape(clean)
    clean = re.sub(r"\s+", " ", clean)
    m = re.search(
        r"(?:Grupo\s+Especial|S[ée]rie\s+Ouro|S[ée]rie\s+Prata|S[ée]rie\s+Bronze|"
        r"Grupo\s+de\s+Acesso\s+[A-E]|Acesso\s+[A-E]|S[ée]rie\s+[A-E]|"
        r"Grupo\s+1\s*-?\s*[AB]?|Grupo\s+2\s*-?\s*[AB]?|Grupo\s+[A-F0-9]+|"
        r"1[º°o]\s*Grupo|2[º°o]\s*Grupo|3[º°o]\s*Grupo|4[º°o]\s*Grupo|"
        r"Desfile\s+Oficial|Supercampeonato|Grupo\s+de\s+Avalia[çc][ãa]o|Intendente)",
        clean,
        re.I,
    )
    return m.group(0).strip() if m else ""


def classify_historical_grupo(raw_div: str, year: int, current_grupo: str) -> str:
    src = strip_accents(raw_div).lower().strip()
    if not src:
        return current_grupo

    if year >= 1990:
        if "grupo especial" in src or "liesa" in src:
            return "Grupo Especial"
        if any(k in src for k in ("serie ouro", "serie a", "grupo a", "acesso a", "grupo 1", "2o grupo", "2º grupo", "grupo 2")):
            return "Série Ouro / Acesso"
        if any(k in src for k in ("serie prata", "serie b", "grupo b", "acesso b", "grupo c", "grupo d", "3o grupo", "3º grupo")):
            return "Série Prata"
        if any(k in src for k in ("serie bronze", "grupo e", "4o grupo", "4º grupo")):
            return "Série Bronze"
        if any(k in src for k in ("avaliacao", "grupo f", "intendente")):
            return "Grupo de Avaliação / Outros"
    elif 1979 <= year <= 1989:
        if any(k in src for k in ("grupo 1a", "grupo 1-a", "grupo especial", "supercampeonato")):
            return "Grupo Especial"
        # Entre 1986 e 1989, Grupo 1 era a 1a divisao (Grupo 2 era acesso)
        if year >= 1986 and re.search(r"\bgrupo\s*1\b", src):
            return "Grupo Especial"
        if any(k in src for k in ("grupo 1b", "grupo 1-b", "grupo a", "grupo 2", "2o grupo", "2º grupo")):
            return "Série Ouro / Acesso"
        if any(k in src for k in ("grupo 3", "grupo 2a", "grupo 2b", "grupo b", "grupo c", "grupo d")):
            return "Série Prata"
        if "grupo 4" in src or "grupo e" in src:
            return "Série Bronze"
    elif 1952 <= year <= 1978:
        if any(k in src for k in ("1o grupo", "1º grupo", "grupo 1", "supercampeonato", "grupo especial")):
            return "Grupo Especial"
        if any(k in src for k in ("2o grupo", "2º grupo", "grupo 2", "grupo a")):
            return "Série Ouro / Acesso"
        if any(k in src for k in ("3o grupo", "3º grupo", "grupo 3", "grupo b", "grupo c")):
            return "Série Prata"
    else:
        # 1932-1951
        if any(k in src for k in ("desfile oficial", "1o grupo", "1º grupo", "grupo 1", "grupo especial", "ugesb", "fbes")):
            return "Grupo Especial"
        if any(k in src for k in ("2o grupo", "2º grupo", "grupo 2")):
            return "Série Ouro / Acesso"

    return current_grupo


NON_ALIAS_PAREN_WORDS = (
    "interino", "interina", "comiss", "rj", "sp", "falecido", "falecida",
    "in memoriam", "exercicio", "exercício", "honra", "coorden", "apoio",
    "substit", "afastado", "licenciado", "diretor", "mestre", "jr", "filho",
)


def extract_paren_nickname(token: str) -> str:
    # Ex: "Moacyr da Silva Pinto (Ciça)" -> "Ciça"
    m = re.match(r"^([^()]{3,}?)\s*\(([^()]{2,40})\)\s*$", token.strip())
    if not m:
        return token.strip()
    prefix = m.group(1).strip()
    nick = m.group(2).strip()
    low_pref = strip_accents(prefix).lower()
    low_nick = strip_accents(nick).lower()
    if "comissao" in low_pref or "comissao" in low_nick:
        return token.strip()
    if any(bad in low_nick for bad in NON_ALIAS_PAREN_WORDS):
        return prefix
    if "," in nick:
        return token.strip()
    return nick


def normalize_person_field(raw_val: str, aliases: dict[str, str], field: str = "") -> str:
    if not raw_val:
        return raw_val
    val = re.sub(r"\s+", " ", html_lib.unescape(str(raw_val))).strip()
    if val in aliases:
        return aliases[val]
    # Extrai apelido se o campo inteiro estiver no formato "Nome Civil (Apelido)"
    extracted_whole = extract_paren_nickname(val)
    if extracted_whole != val:
        val = extracted_whole
        if val in aliases:
            return aliases[val]

    parts = re.split(r"(\s*,\s*|\s+e\s+|\s*/\s*)", val)
    changed = False
    out: list[str] = []
    for part in parts:
        p_strip = part.strip()
        if not p_strip or re.fullmatch(r"(?:,|e|/)", p_strip, re.I):
            out.append(part)
            continue
        cand = extract_paren_nickname(p_strip)
        if field == "direcao_bateria":
            cand = re.sub(r"^Mestres?\s+", "", cand, flags=re.I).strip()
        if cand in aliases:
            cand = aliases[cand]
        if cand != p_strip:
            changed = True
        out.append(cand)
    return "".join(out) if changed else val


def canon_norm_key(token: str) -> str:
    return re.sub(r"\s+", " ", re.sub(r"[^a-z0-9]+", " ", strip_accents(token).lower())).strip()


def pick_canonical_spelling(variants: Counter) -> str:
    total = sum(variants.values())

    def score(item: tuple[str, int]) -> tuple[int, int, int, int]:
        v, cnt = item
        has_acc = 1 if (v != strip_accents(v) and (cnt >= 2 or cnt * 4 >= total)) else 0
        clean_hyph = 0 if re.search(r"-\s+|\s+-", v) else 1
        title_ok = 1 if (v and v[0].isupper()) else 0
        return (has_acc, clean_hyph, cnt, title_ok)

    return max(variants.items(), key=score)[0]


def unify_accent_case_in_records(sambas: list[dict], fc_schools: list[dict]) -> int:
    by_norm: dict[str, Counter] = {}
    all_records = list(sambas) + list(fc_schools)
    sep_re = re.compile(r"(\s*,\s*|\s+e\s+|\s*/\s*)", re.I)

    for rec in all_records:
        for field in STAFF_FIELDS:
            val = rec.get(field)
            if not val:
                continue
            for part in sep_re.split(str(val)):
                p_strip = part.strip()
                if not p_strip or sep_re.fullmatch(part):
                    continue
                nk = canon_norm_key(p_strip)
                if not nk:
                    continue
                if nk not in by_norm:
                    by_norm[nk] = Counter()
                by_norm[nk][p_strip] += 1

    canon_map: dict[str, str] = {}
    for nk, variants in by_norm.items():
        if len(variants) > 1:
            best = pick_canonical_spelling(variants)
            for v in variants:
                if v != best:
                    canon_map[v] = best

    if not canon_map:
        return 0

    changed_fields = 0
    for rec in all_records:
        for field in STAFF_FIELDS:
            val = rec.get(field)
            if not val:
                continue
            parts = sep_re.split(str(val))
            changed = False
            out: list[str] = []
            for part in parts:
                p_strip = part.strip()
                if not p_strip or sep_re.fullmatch(part):
                    out.append(part)
                    continue
                rep = canon_map.get(p_strip, p_strip)
                if rep != p_strip:
                    changed = True
                out.append(rep)
            if changed:
                rec[field] = "".join(out)
                changed_fields += 1
    return changed_fields


def main() -> int:
    sambas_payload = json.loads(SAMBAS_JSON.read_text(encoding="utf-8"))
    sambas = sambas_payload["sambas"]
    fc_payload = json.loads(FORECAST_JSON.read_text(encoding="utf-8"))
    fc_schools = fc_payload["schools"]

    champs_cfg = json.loads(CHAMPIONS_PATH.read_text(encoding="utf-8"))
    champions_by_year: dict[str, list[str]] = champs_cfg["champions_by_year"]

    staff_cfg = json.loads(STAFF_PATH.read_text(encoding="utf-8"))["schools"]
    backfill_cfg = json.loads(STAFF_BACKFILL_PATH.read_text(encoding="utf-8"))["records"] if STAFF_BACKFILL_PATH.exists() else []
    aliases: dict[str, str] = json.loads(ALIASES_PATH.read_text(encoding="utf-8"))["aliases"]

    stats = Counter()

    # 1. Reconstrução de grupo histórico + ajuste de campeãs GE (leitura paralela dos primeiros 15KB)
    def _read_div(item):
        slug = item.get("school_slug", "")
        yr = int(item["year"])
        cache_file = CACHE_GALERIA / f"{slug}_{yr}.html"
        if not cache_file.exists():
            return ""
        with cache_file.open("r", encoding="utf-8", errors="replace") as fp:
            return extract_raw_division_from_html(fp.read(15000))

    with ThreadPoolExecutor(max_workers=12) as pool:
        raw_divs = list(pool.map(_read_div, sambas))

    for s, raw_div in zip(sambas, raw_divs):
        yr = int(s["year"])
        yr_str = str(yr)
        slug = s.get("school_slug", "")
        old_grupo = s.get("grupo", "")

        new_grupo = classify_historical_grupo(raw_div, yr, old_grupo) if raw_div else old_grupo

        official_champs = champions_by_year.get(yr_str, [])
        is_official_ge_champ = slug in official_champs

        if is_official_ge_champ:
            new_grupo = "Grupo Especial"
            if not s.get("is_campea"):
                s["is_campea"] = True
                stats["forced_campea_true"] += 1
        else:
            # Regra de ouro: se é campeã (pos 1 / is_campea) e NÃO está na tabela de campeãs GE,
            # não pode permanecer marcada como Grupo Especial!
            if (s.get("is_campea") or s.get("posicao") == 1) and new_grupo == "Grupo Especial":
                new_grupo = "Série Ouro / Acesso"
                stats["demoted_false_ge_champ"] += 1

        if new_grupo != old_grupo:
            s["grupo"] = new_grupo
            stats["grupo_changed"] += 1

    # 1b. Preencher fichas técnicas faltantes do Grupo Especial (2022-2026)
    backfill_map = {(int(r["year"]), r["school"]): r["fields"] for r in backfill_cfg}
    for s in sambas:
        key = (int(s["year"]), s.get("school", ""))
        if key in backfill_map:
            for field, val in backfill_map[key].items():
                if val and not str(s.get(field) or "").strip():
                    s[field] = val
                    stats["staff_backfilled_2022_2026"] += 1

    # 2. Aplicar ficha técnica 2026 em sambas.json
    for s in sambas:
        if int(s["year"]) == 2026 and s.get("school_slug") in staff_cfg:
            st26 = staff_cfg[s["school_slug"]].get("2026", {})
            for field, val in st26.items():
                if val and s.get(field) != val:
                    s[field] = val
                    stats["staff_2026_updated"] += 1

    # 3. Aplicar ficha técnica 2027 em forecast_2027.json
    for sc in fc_schools:
        slug = sc.get("school_slug", "")
        if slug in staff_cfg:
            st27 = staff_cfg[slug].get("2027", {})
            for field, val in st27.items():
                if val and sc.get(field) != val:
                    sc[field] = val
                    stats["staff_2027_updated"] += 1

    # 4. Normalizar nomes de pessoas em toda a base
    for s in sambas:
        for field in STAFF_FIELDS:
            old_v = s.get(field)
            if old_v:
                new_v = normalize_person_field(old_v, aliases, field)
                if new_v != old_v:
                    s[field] = new_v
                    stats["aliases_sambas"] += 1

    for sc in fc_schools:
        for field in STAFF_FIELDS:
            old_v = sc.get(field)
            if old_v:
                new_v = normalize_person_field(old_v, aliases, field)
                if new_v != old_v:
                    sc[field] = new_v
                    stats["aliases_2027"] += 1

    # 4b. Unificação automática de acentuação, caixa e pontuação em toda a base
    stats["auto_accent_case_unified"] = unify_accent_case_in_records(sambas, fc_schools)

    # 5. Salvar todos os arquivos mestres (JSON, JS e CSV)
    with SAMBAS_CSV.open("r", encoding="utf-8-sig", newline="") as f:
        csv_fields = next(csv.reader(f))

    SAMBAS_JSON.write_text(json.dumps(sambas_payload, ensure_ascii=False, indent=2), encoding="utf-8")
    SAMBAS_JS.write_text(
        f"window.SAMBAS_DB = {json.dumps(sambas_payload, ensure_ascii=False, separators=(',', ':'))};\n",
        encoding="utf-8",
    )
    with SAMBAS_CSV.open("w", encoding="utf-8-sig", newline="") as f:
        writer = csv.DictWriter(f, fieldnames=csv_fields, extrasaction="ignore")
        writer.writeheader()
        for s in sambas:
            writer.writerow({k: s.get(k, "") for k in csv_fields})

    FORECAST_JSON.write_text(json.dumps(fc_payload, ensure_ascii=False, indent=2), encoding="utf-8")
    FORECAST_JS.write_text(
        f"window.FORECAST_2027 = {json.dumps(fc_payload, ensure_ascii=False, separators=(',', ':'))};\n",
        encoding="utf-8",
    )

    print("Saneamento concluído:")
    for k, v in sorted(stats.items()):
        print(f"  {k}: {v}")
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
