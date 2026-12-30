#!/usr/bin/env python3
"""
Auditoria completa da base de dados do Festival Folclórico de Parintins
(data/parintins/edicoes.json, elenco.json, toadas.json).

Gera RELATORIO_AUDITORIA_PARINTINS.md na raiz do projeto.
"""

from __future__ import annotations

import datetime as dt
import json
import re
import unicodedata
from collections import Counter
from pathlib import Path
from typing import Any

BASE_DIR = Path(__file__).resolve().parent.parent.parent
EDICOES_PATH = BASE_DIR / "data" / "parintins" / "edicoes.json"
ELENCO_PATH = BASE_DIR / "data" / "parintins" / "elenco.json"
TOADAS_PATH = BASE_DIR / "data" / "parintins" / "toadas.json"
OUT_MD = BASE_DIR / "RELATORIO_AUDITORIA_PARINTINS.md"

STOPWORDS = {
    "a", "à", "ao", "aos", "as", "às", "com", "como", "da", "das", "de", "do", "dos",
    "e", "é", "em", "eu", "foi", "já", "lá", "mais", "mas", "me", "meu", "minha",
    "na", "nas", "no", "nos", "nossa", "nosso", "o", "os", "ou", "para", "pela",
    "pelo", "por", "pra", "que", "se", "sem", "ser", "seu", "sua", "são", "só",
    "te", "tem", "teu", "tua", "um", "uma", "vai", "vem", "você", "ô", "ê", "oh", "ai",
    "não", "sim", "aqui", "ali", "quando", "onde", "todo", "toda", "tudo", "por",
}


def strip_accents(s: str) -> str:
    return "".join(c for c in unicodedata.normalize("NFKD", str(s or "")) if not unicodedata.combining(c))


def main() -> None:
    ed_db = json.loads(EDICOES_PATH.read_text(encoding="utf-8"))
    edicoes: list[dict[str, Any]] = ed_db["edicoes"]
    el_db = json.loads(ELENCO_PATH.read_text(encoding="utf-8"))
    el_regs: list[dict[str, Any]] = el_db["registros"]
    to_db = json.loads(TOADAS_PATH.read_text(encoding="utf-8"))
    toadas: list[dict[str, Any]] = to_db["toadas"]

    passes: list[str] = []
    warns: list[str] = []
    fails: list[str] = []

    # 1. Editions count
    n_ed = len(edicoes)
    if n_ed >= 59:
        passes.append(f"Histórico completo de edições extraído: {n_ed} registros ({ed_db['meta']['min_year']}–{ed_db['meta']['max_year']})")
    else:
        fails.append(f"Edições insuficientes: {n_ed}")

    # 2. Champions summary
    champ_c = Counter(e["campeao"] for e in edicoes)
    passes.append(
        f"Placar histórico auditado (Wikipédia): Garantido={champ_c.get('garantido',0)}, "
        f"Caprichoso={champ_c.get('caprichoso',0)}, Empate={champ_c.get('empate',0)}, "
        f"Controverso={champ_c.get('controverso',0)}, Sem disputa={champ_c.get('sem_disputa',0)}"
    )

    # 3. Themes coverage
    both_themes = sum(1 for e in edicoes if e["bois"]["garantido"]["tema"] and e["bois"]["caprichoso"]["tema"])
    if both_themes >= 35:
        passes.append(f"Cobertura forte de temas oficiais para os dois bois: {both_themes} edições")
    else:
        warns.append(f"Cobertura parcial de temas: {both_themes} edições")

    # 4. Scores granularity & math validation
    gran_c = Counter(e["granularidade_notas"] for e in edicoes)
    math_errors = 0
    for e in edicoes:
        if e["granularidade_notas"] == "21_itens_3_noites":
            for boi in ("garantido", "caprichoso"):
                bd = e["bois"][boi]
                if bd["pontos_total"] is not None and bd["soma_itens_calculada"] is not None:
                    diff = abs(bd["pontos_total"] - bd["soma_itens_calculada"])
                    if diff > 1.5:
                        math_errors += 1
                        warns.append(f"Diferença matemática em {e['ano']} ({boi}): total_oficial={bd['pontos_total']} vs soma_itens={bd['soma_itens_calculada']} (diff={diff:.2f})")
    if math_errors == 0 and gran_c.get("21_itens_3_noites", 0) > 0:
        passes.append("Validação matemática dos 21 itens × 3 noites concluída sem divergências")

    if gran_c.get("21_itens_3_noites", 0) < 5:
        warns.append(
            f"Apenas {gran_c.get('21_itens_3_noites', 0)} edição(ões) com mapa HTML aberto dos 21 itens × 3 noites; "
            f"edições anteriores exigem ingestão/OCR de PDFs oficiais (G1/Marcos Santos/BNC/Scribd)."
        )

    # 5. Cast coverage
    el_counts = Counter((r["boi"], r["item"]) for r in el_regs)
    if len(el_regs) >= 120:
        passes.append(f"Histórico de elencos/itens individuais robusto: {len(el_regs)} registros")
    else:
        warns.append(f"Elencos abaixo do esperado: {len(el_regs)} registros")

    # 6. Toadas lexical summary
    to_boi = Counter(t["boi"] for t in toadas)
    to_src = Counter(t["source"] for t in toadas)
    with_yr = sum(1 for t in toadas if t.get("ano") is not None)
    if len(toadas) >= 400:
        passes.append(f"Acervo de toadas coletado com letras: {len(toadas)} ({dict(to_boi)})")
    else:
        warns.append(f"Acervo de toadas pequeno: {len(toadas)} ({dict(to_boi)})")

    word_counts: dict[str, Counter[str]] = {"garantido": Counter(), "caprichoso": Counter()}
    for t in toadas:
        toks = re.findall(r"[a-zà-öø-ÿ]+", t.get("letra", "").lower())
        for tok in toks:
            if len(tok) >= 4 and tok not in STOPWORDS:
                word_counts[t["boi"]][tok] += 1

    # 7. Build report
    now_iso = dt.datetime.now(dt.timezone.utc).isoformat(timespec="seconds")
    lines = [
        "# Relatório de Auditoria da Base — Festival Folclórico de Parintins (passarela.)",
        "",
        f"Gerado em: `{now_iso}`",
        "",
        f"- **Edições (`data/parintins/edicoes.json`):** {n_ed} ({ed_db['meta']['min_year']}–{ed_db['meta']['max_year']})",
        f"- **Registros de elenco (`data/parintins/elenco.json`):** {len(el_regs)}",
        f"- **Toadas com letra (`data/parintins/toadas.json`):** {len(toadas)} (Garantido: {to_boi.get('garantido',0)} | Caprichoso: {to_boi.get('caprichoso',0)})",
        f"- **Checks PASS:** {len(passes)} | **WARN:** {len(warns)} | **FAIL:** {len(fails)}",
        "",
        "## Placar Histórico Auditado (1966–2026)",
        "",
        "| Resultado | Edições | Observação |",
        "|---|---:|---|",
        f"| Boi Garantido | {champ_c.get('garantido',0)} | Vitórias incontestes registradas na tabela-verdade Wikipédia |",
        f"| Boi Caprichoso | {champ_c.get('caprichoso',0)} | Vitórias incontestes registradas na tabela-verdade Wikipédia |",
        f"| Empate oficial | {champ_c.get('empate',0)} | Edição de 2000 (Garantido e Caprichoso) |",
        f"| Controverso | {champ_c.get('controverso',0)} | 1967 e 1978 (fontes divergem entre Garantido e Caprichoso) |",
        f"| Sem disputa | {champ_c.get('sem_disputa',0)} | 1966 (não houve disputa) e 2020 (pandemia; 2021 também sem disputa) |",
        "",
        "## Granularidade das Notas",
        "",
        "| Nível de Granularidade | Edições |",
        "|---|---:|",
    ]
    for g, c in gran_c.most_common():
        lines.append(f"| `{g}` | {c} |")

    lines += [
        "",
        "## Edições Recentes (2012–2026)",
        "",
        "| Ano | Campeão | Garantido (pts) | Caprichoso (pts) | Granularidade | Tema Garantido | Tema Caprichoso |",
        "|---:|---|---:|---:|---|---|---|",
    ]
    for e in sorted([x for x in edicoes if x["ano"] >= 2012], key=lambda x: x["ano"], reverse=True):
        gp = f"{e['bois']['garantido']['pontos_total']:.1f}".replace(".", ",") if e["bois"]["garantido"]["pontos_total"] is not None else "—"
        cp = f"{e['bois']['caprichoso']['pontos_total']:.1f}".replace(".", ",") if e["bois"]["caprichoso"]["pontos_total"] is not None else "—"
        lines.append(
            f"| {e['ano']} | {e['campeao']} | {gp} | {cp} | `{e['granularidade_notas']}` | "
            f"{e['bois']['garantido']['tema'] or '—'} | {e['bois']['caprichoso']['tema'] or '—'} |"
        )

    lines += [
        "",
        "## Cobertura de Elencos / Itens Individuais",
        "",
        "| Item | Garantido (registros) | Caprichoso (registros) |",
        "|---|---:|---:|",
    ]
    all_items = sorted(set(it for _, it in el_counts.keys()))
    for it in all_items:
        lines.append(f"| `{it}` | {el_counts.get(('garantido', it), 0)} | {el_counts.get(('caprichoso', it), 0)} |")

    lines += [
        "",
        "## Acervo de Toadas",
        "",
        f"- **Fontes:** {dict(to_src)}",
        f"- **Com ano identificado:** {with_yr}/{len(toadas)}",
        f"- **Top 12 palavras Garantido:** {', '.join(f'{w} ({c})' for w, c in word_counts['garantido'].most_common(12))}",
        f"- **Top 12 palavras Caprichoso:** {', '.join(f'{w} ({c})' for w, c in word_counts['caprichoso'].most_common(12))}",
    ]

    if fails:
        lines += ["", "## Falhas (FAIL)", ""]
        for f in fails:
            lines.append(f"- {f}")

    if warns:
        lines += ["", "## Alertas (WARN)", ""]
        for w in warns:
            lines.append(f"- {w}")

    OUT_MD.write_text("\n".join(lines) + "\n", encoding="utf-8")
    print(f"Auditoria Parintins concluída! PASS={len(passes)} | WARN={len(warns)} | FAIL={len(fails)}")
    print(f"Relatório salvo em: {OUT_MD}")


if __name__ == "__main__":
    main()
