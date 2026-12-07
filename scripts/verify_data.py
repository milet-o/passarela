#!/usr/bin/env python3
"""
Auditoria automatizada de integridade, cobertura, limpeza HTML/encoding
e contagem de referência de palavras da base data/sambas.json.
"""

from __future__ import annotations

import json
import re
import unicodedata
from collections import Counter, defaultdict
from pathlib import Path

BASE_DIR = Path(__file__).resolve().parent.parent
JSON_PATH = BASE_DIR / "data" / "sambas.json"
JS_PATH = BASE_DIR / "data" / "sambas.js"

STOPWORDS_PT = {
    "a", "à", "ao", "aos", "as", "às", "com", "como", "da", "das", "de", "dela",
    "dele", "deles", "delas", "do", "dos", "e", "é", "em", "entre", "era",
    "essa", "esse", "esta", "este", "eu", "foi", "há", "já", "lá", "lhe", "lhes",
    "mais", "mas", "me", "meu", "meus", "minha", "minhas", "na", "nas", "nem",
    "no", "nos", "nós", "nossa", "nosso", "nossos", "nossas", "num", "numa",
    "o", "os", "ou", "para", "pela", "pelas", "pelo", "pelos", "por", "pra",
    "pro", "que", "quem", "se", "sem", "ser", "seu", "seus", "só", "sob", "sobre",
    "sou", "sua", "suas", "são", "também", "te", "tem", "ter", "teu", "teus",
    "ti", "tua", "tuas", "tudo", "um", "uma", "umas", "uns", "vai", "vem", "você",
    "aos", "até", "cá", "dá", "dão", "ele", "eles", "ela", "elas", "essa", "essas",
    "esses", "isso", "isto", "aquele", "aquela", "aqueles", "aquelas", "aquilo",
    "muito", "muita", "muitos", "muitas", "onde", "quando", "quanto", "quanta",
    "qual", "quais", "porque", "pois", "então", "assim", "aqui", "ali", "aí",
    "ainda", "sempre", "nunca", "tão", "todo", "toda", "todos", "todas", "outro",
    "outra", "outros", "outras", "mesmo", "mesma", "mesmos", "mesmas", "cada",
    "nos", "vos", "vós", "vosso", "vossa", "fui", "fomos", "foram", "era", "eram",
    "sou", "somos", "está", "estão", "estava", "estive", "esteve", "há", "havia",
    "tenho", "temos", "têm", "tinha", "tive", "teve", "faz", "fez", "vou", "vamos",
    "vão", "ia", "iam", "pode", "pôde", "podem", "quer", "quero", "querem", "bem",
    "mal", "sim", "não", "nem", "seja", "sejam", "fosse", "fossem", "for", "forem",
    "pelo", "pelos", "pela", "pelas", "num", "nuns", "numa", "numas", "dum", "duma",
    "co", "pro", "pros", "pra", "pras", "ao", "aos", "à", "às", "o", "a", "os", "as",
}

DIRTY_PATTERNS = [
    (r"<br\b|</p>|<div\b|<font\b|<span\b", "Tag HTML residual"),
    (r"adsbygoogle|publicidade|OUTRAS PÁGINAS|GALERIA DO SAMBA|DIREITOS RESERVADOS", "Lixo de página/ad"),
    (r"&aacute;|&ccedil;|&atilde;|&eacute;|&oacute;|&nbsp;", "Entidade HTML não decodificada"),
    (r"Ã£|Ã§|Ã©|Ã¡|Ã³|Ãº|Ãª|Ã´|Ã­", "Possível mojibake UTF-8/Latin-1"),
]


def strip_accents(s: str) -> str:
    return "".join(c for c in unicodedata.normalize("NFKD", s) if not unicodedata.combining(c))


def tokenize(lyric: str, use_stopwords: bool = True, min_len: int = 2) -> list[str]:
    clean = re.sub(
        r"\(\s*(?:bis|2x|3x|4x|refr[aã]o|coro|repete(?:\s+\d+x)?)\s*\)|\[\s*(?:bis|2x|3x|refr[aã]o|coro|repete(?:\s+\d+x)?)\s*\]",
        " ",
        lyric,
        flags=re.I,
    )
    clean = re.sub(r"\)\s*bis\b|\bbis\s*$", " ", clean, flags=re.I | re.M)
    clean = unicodedata.normalize("NFC", clean).lower()
    words = re.findall(r"[a-zà-öø-ÿ]+", clean)
    if use_stopwords:
        return [w for w in words if len(w) >= min_len and w not in STOPWORDS_PT]
    return [w for w in words if len(w) >= 1]


def main() -> None:
    assert JSON_PATH.exists(), f"Não encontrado: {JSON_PATH}"
    assert JS_PATH.exists(), f"Não encontrado: {JS_PATH}"

    data = json.loads(JSON_PATH.read_text(encoding="utf-8"))
    meta = data["meta"]
    sambas = data["sambas"]

    print("=== METADADOS ===")
    print(json.dumps(meta, ensure_ascii=False, indent=2))

    # 1. Décadas e Fontes
    by_dec = Counter(s["decade"] for s in sambas)
    by_src = Counter(s["source"] for s in sambas)
    by_grp = Counter(s["grupo"] for s in sambas)
    print("\n=== DISTRIBUIÇÃO POR DÉCADA ===")
    for dec in sorted(by_dec):
        print(f"  {dec}s: {by_dec[dec]}")
    print("\n=== DISTRIBUIÇÃO POR FONTE ===")
    for src, cnt in by_src.items():
        print(f"  {src}: {cnt}")
    print("\n=== DISTRIBUIÇÃO POR GRUPO ===")
    for grp, cnt in by_grp.most_common():
        print(f"  {grp}: {cnt}")

    # 2. Checagem obrigatória 2024, 2025 e 2026
    print("\n=== COBERTURA 2024-2026 (GRUPO ESPECIAL) ===")
    for yr in (2024, 2025, 2026):
        ge = [s for s in sambas if s["year"] == yr and s["grupo"] == "Grupo Especial"]
        all_yr = [s for s in sambas if s["year"] == yr]
        print(f"  {yr}: Grupo Especial = {len(ge)} escolas | Total no ano = {len(all_yr)}")
        for s in sorted(ge, key=lambda x: x["school"]):
            print(f"    - {s['school']} | {s['enredo']} ({s['word_count']} palavras)")

    # 3. Checagem de limpeza e vazamento de cabeçalho
    print("\n=== AUDITORIA DE LIMPEZA ===")
    dirty_hits = 0
    header_leaks = 0
    for s in sambas:
        for pat, desc in DIRTY_PATTERNS:
            if re.search(pat, s["letra"], flags=re.I):
                dirty_hits += 1
                if dirty_hits <= 10:
                    print(f"  [SUJO] {s['id']} ({desc}): {s['letra'][:120]!r}")
        first6 = "\n".join(s["letra"].splitlines()[:6])
        if re.search(r"^(?:compositores?|autor(?:es|\(es\))?|enredo|int[ée]rpretes?)\s*:", first6, flags=re.I | re.M):
            header_leaks += 1
            if header_leaks <= 10:
                print(f"  [HEADER LEAK] {s['id']} ({s['source']}): {first6[:120]!r}")
    print(f"  Total de ocorrências sujas: {dirty_hits}")
    print(f"  Vazamentos de cabeçalho (Enredo/Autores/Intérprete): {header_leaks}")

    # 4. Checagem de duplicatas e nomes de escola parecidos
    seen_ids = Counter(s["id"] for s in sambas)
    dup_ids = [k for k, v in seen_ids.items() if v > 1]
    print(f"  IDs duplicados: {len(dup_ids)}")

    # Checa possíveis grafias duplicadas de escola
    slug_names: dict[str, set[str]] = defaultdict(set)
    norm_schools: dict[str, set[str]] = defaultdict(set)
    for s in sambas:
        slug_names[s["school_slug"]].add(s["school"])
        nk = re.sub(r"[^a-z0-9]+", "", strip_accents(s["school"]).lower())
        norm_schools[nk].add((s["school_slug"], s["school"]))
    multi_names = {k: v for k, v in slug_names.items() if len(v) > 1}
    print(f"  Slugs com múltiplos nomes: {len(multi_names)}")
    if multi_names:
        for k, v in list(multi_names.items())[:10]:
            print(f"    {k}: {v}")

    # 5. Contagem de referência (Overall e Mangueira)
    def report_counts(label: str, subset: list[dict]) -> None:
        c_stop = Counter()
        c_all = Counter()
        for s in subset:
            c_stop.update(tokenize(s["letra"], use_stopwords=True, min_len=2))
            c_all.update(tokenize(s["letra"], use_stopwords=False, min_len=1))
        hapax = [w for w, n in c_stop.items() if n == 1]
        print(f"\n=== CONTAGEM REFERÊNCIA: {label} ({len(subset)} sambas) ===")
        print(f"  Sem stopwords (>=2 letras): total={sum(c_stop.values()):,} | únicas={len(c_stop):,} | hapax(=1)={len(hapax):,}")
        print(f"  Top 20 (sem stopwords): {c_stop.most_common(20)}")
        print(f"  Top 10 (com stopwords): {c_all.most_common(10)}")
        print(f"  Amostra hapax (=1): {sorted(hapax)[:15]}")

    report_counts("OVERALL", sambas)
    mangueira = [s for s in sambas if s["school_slug"] == "estacao-primeira-de-mangueira"]
    report_counts("ESTAÇÃO PRIMEIRA DE MANGUEIRA", mangueira)

    # 6. Auditoria de Ranking & Vitórias
    ranked = [s for s in sambas if s.get("rank_score") is not None]
    champs = [s for s in ranked if s.get("is_campea")]
    print(f"\n=== AUDITORIA DE RANKING (1932-2026) ===")
    print(f"  Ranqueados: {len(ranked)}/{len(sambas)} ({len(ranked)/len(sambas)*100:.1f}%) | Campeãs: {len(champs)}")
    for yr in (2026, 2025, 2024, 1988, 1932):
        ge_yr = sorted(
            [s for s in sambas if s["year"] == yr and (yr == 1932 or s["grupo"] == "Grupo Especial")],
            key=lambda x: (x["posicao"] if x["posicao"] is not None else 999, x["school"]),
        )
        print(f"  {yr} ({len(ge_yr)} escolas):")
        for s in ge_yr[:4]:
            print(f"    {s.get('posicao')}ª/{s.get('total_grupo')} | {s['school']} | score={s.get('rank_score')} | {s.get('resultado_texto')}")

    def report_ranking_stats(label: str, subset: list[dict], min_docs: int = 15, m_smooth: int = 15) -> None:
        r_sub = [s for s in subset if s.get("rank_score") is not None]
        base_score = sum(s["rank_score"] for s in r_sub) / len(r_sub)
        base_win = sum(1 for s in r_sub if s.get("is_campea")) / len(r_sub)
        w_stats: dict[str, dict] = {}
        for s in r_sub:
            seen = set(tokenize(s["letra"], use_stopwords=True, min_len=2))
            for w in seen:
                st = w_stats.setdefault(w, {"docs": 0, "sum_score": 0.0, "wins": 0, "pods": 0, "sum_pos": 0})
                st["docs"] += 1
                st["sum_score"] += s["rank_score"]
                st["sum_pos"] += s["posicao"]
                if s.get("is_campea"):
                    st["wins"] += 1
                if s.get("is_podio"):
                    st["pods"] += 1
        eligible = []
        for w, st in w_stats.items():
            d = st["docs"]
            if d < min_docs:
                continue
            bayes_score = (st["sum_score"] + m_smooth * base_score) / (d + m_smooth)
            raw_score = st["sum_score"] / d
            bayes_win = (st["wins"] + m_smooth * base_win) / (d + m_smooth)
            lift = (st["wins"] / d) / base_win if base_win > 0 else 0.0
            eligible.append({
                "word": w, "docs": d, "bayes_score": round(bayes_score, 2),
                "raw_score": round(raw_score, 2), "wins": st["wins"],
                "bayes_win_pct": round(bayes_win * 100, 2), "lift": round(lift, 2),
            })
        top_hot = sorted(eligible, key=lambda x: (-x["bayes_score"], -x["docs"]))[:10]
        top_cold = sorted(eligible, key=lambda x: (x["bayes_score"], -x["docs"]))[:10]
        print(f"\n=== RANKING PALAVRAS: {label} (ranqueados={len(r_sub)}, base_score={base_score:.2f}, base_win={base_win*100:.2f}%, elegíveis>={min_docs}={len(eligible)}) ===")
        print("  Top 10 Pé-Quente:", [(x["word"], x["docs"], x["bayes_score"], x["wins"]) for x in top_hot])
        print("  Top 10 Zicadas:  ", [(x["word"], x["docs"], x["bayes_score"], x["wins"]) for x in top_cold])

    report_ranking_stats("OVERALL", sambas, min_docs=15)
    report_ranking_stats("GRUPO ESPECIAL", [s for s in sambas if s["grupo"] == "Grupo Especial"], min_docs=15)

    # 7. Auditoria dos Dados Enriquecidos (Moneyball: Desfile, Ficha Técnica, Notas, Estandarte, Delta)
    print("\n=== AUDITORIA MONEYBALL (PACOTES 1 & 2) ===")
    print(f"  Ordem de desfile: {sum(1 for s in sambas if s.get('ordem_desfile') is not None)}/{len(sambas)}")
    print(f"  Dia de desfile:   {sum(1 for s in sambas if s.get('dia_desfile'))}/{len(sambas)}")
    print(f"  Carnavalesco:     {sum(1 for s in sambas if s.get('carnavalesco'))}/{len(sambas)}")
    print(f"  Bateria:          {sum(1 for s in sambas if s.get('direcao_bateria'))}/{len(sambas)}")
    print(f"  1º Casal MS/PB:   {sum(1 for s in sambas if s.get('casal_mspb'))}/{len(sambas)}")
    print(f"  Sinopse overlap:  {sum(1 for s in sambas if s.get('has_sinopse'))}/{len(sambas)}")
    print(f"  Áudio MP3:        {sum(1 for s in sambas if s.get('audio_url'))}/{len(sambas)}")
    print(f"  Nota Samba-Enredo:{sum(1 for s in sambas if s.get('nota_samba') is not None)}/{len(sambas)}")
    print(f"  Estandarte Escola:{sum(1 for s in sambas if s.get('estandarte_escola'))} | Estandarte Samba: {sum(1 for s in sambas if s.get('estandarte_samba'))}")
    print(f"  Delta da Escola:  {sum(1 for s in sambas if s.get('delta_escola') is not None)}/{len(sambas)}")

    ge26 = sorted([s for s in sambas if s["year"] == 2026 and s["grupo"] == "Grupo Especial"], key=lambda x: x.get("posicao") or 99)
    print("\n  Grupo Especial 2026 (amostra notas + ordem + carnavalesco):")
    for s in ge26[:5]:
        print(f"    {s.get('posicao')}ª {s['school']} | ordem={s.get('ordem_desfile')}ª ({s.get('dia_desfile')}) | nota_samba={s.get('nota_samba')} | carnavalesco={s.get('carnavalesco')}")

    # Ordem de desfile no Grupo Especial
    ge_ord = [s for s in sambas if s["grupo"] == "Grupo Especial" and s.get("rank_score") is not None and s.get("ordem_desfile") is not None]
    print("\n  Grupo Especial por Ordem de Desfile:")
    for o_grp, pred in [("1ª", lambda x: x == 1), ("2ª", lambda x: x == 2), ("3ª", lambda x: x == 3), ("4ª", lambda x: x == 4), ("5ª", lambda x: x == 5), ("6ª+", lambda x: x >= 6)]:
        sub = [s for s in ge_ord if pred(s["ordem_desfile"])]
        if sub:
            wins = sum(1 for s in sub if s["is_campea"])
            avg_sc = sum(s["rank_score"] for s in sub) / len(sub)
            print(f"    {o_grp}: n={len(sub)}, campeãs={wins} ({wins/len(sub)*100:.1f}%), score_médio={avg_sc:.1f}")

    # Estandarte de Ouro vs Título Oficial (Grupo Especial)
    est_ge = [s for s in sambas if s["grupo"] == "Grupo Especial" and s.get("rank_score") is not None]
    for label, key in [("Estandarte Melhor Escola", "estandarte_escola"), ("Estandarte Melhor Samba", "estandarte_samba")]:
        sub = [s for s in est_ge if s.get(key)]
        if sub:
            wins = sum(1 for s in sub if s["is_campea"])
            pods = sum(1 for s in sub if s["is_podio"])
            print(f"  {label}: n={len(sub)}, campeã_oficial={wins} ({wins/len(sub)*100:.1f}%), pódio={pods} ({pods/len(sub)*100:.1f}%)")


if __name__ == "__main__":
    main()
