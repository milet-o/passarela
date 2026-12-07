# Relatório da Bateria de Validação do Modelo Preditivo V2

**Executado em:** `2026-12-03T00:00:53-03:00`  
**Modelo auditado:** `scripts/train_forecast_2027.py` (previsão gerada em `2026-12-02T23:50:38-03:00`)  
**Tempo de execução da bateria:** `302.4s` · **Veredito Geral:** **`PASS COM RESSALVAS (Ranking válido; calibração probabilística precisa de ajustes)`**

---

## 1. Placar dos 8 Pilares

| Pilar | Status | Síntese |
|:---|:---:|:---|
| **Pilar 1 — Integridade de Dados & Paridade** | ⚠️ WARN | Dados 2027 válidos (12 escolas, sem NaN); sincronizado |
| **Pilar 2 — Zero-Leakage & Causalidade** | ⚠️ WARN | Zero vazamento futuro no pipeline cego (diff <= 1e-12); backtest interno usa LOYO/q_weights globais |
| **Pilar 3 — Blind Test 10 Anos Atualizado (2016–2026)** | ✅ PASS | MAE ±1.95 | Spearman 0.691 | Top-6 4.6/6 | BSS Título 13.1% |
| **Pilar 4 — Significância Estatística (Bootstrap & Permutação)** | ✅ PASS | V2 > Inércia (p=0.0002) e V2 > Só Crítica (p=0.006) nos 124 desfiles |
| **Pilar 5 — Calibração Probabilística & Sensibilidade floor_lambda** | ⚠️ WARN | floor_lambda=0.05: BSS Título +13.4%, Top-6 +38.4%, Rebaix +77.3% |
| **Pilar 6 — Invariantes Monte Carlo, Coerência & Estabilidade de Seed (2027)** | ✅ PASS | Somas 100% OK; 0 incoerências IC80; 0 inversões; swaps=0 |
| **Pilar 7 — Diagnóstico de Features, Multicolinearidade & Ablação** | ✅ PASS | 17 features, cond=9.64; Crítica e Histórico dominam ablação |
| **Pilar 8 — Estresse, Contrafactuais & Sub-Períodos** | ✅ PASS | 3/3 contrafactuais monotônicos OK; estável na era 2 noites e era 3 noites |

---

## 2. Blind Test 10 Anos Atualizado (2016–2026, 124 desfiles, Zero-Leakage)

> **Nota:** o `data/blind_test_10y.json` anterior era de `2026-12-02T23:54:31-03:00` (antes dos ajustes de `2026-11-29`). Abaixo está o blind test atualizado com o código atual do modelo V2 + correções de dados de 2011/empates.

| Estratégia | MAE (Anos) | Spearman | Kendall Tau | Top 6 (/6) | Campeã `#1` | Campeã Top 3 | Rebaix. Bottom 3 | IC 80% Real |
|:---|---:|---:|---:|---:|---:|---:|---:|---:|
| **V2 Blind Completo** | **±1.95** | **0.691** | **0.568** | **4.60** (76.7%) | **2/10** | **7/10** | **10/10** | **86.3%** (larg. 6.4) |
| **V2 Blind Estrutural** | ±2.22 | 0.604 | 0.475 | 4.20 (70.0%) | 3/10 | 6/10 | 10/10 | 83.9% (larg. 6.5) |
| Só Crítica (Sambario) | ±2.57 | 0.571 | — | 4.30 (71.7%) | 2/10 | 4/10 | 5/10 | — |
| Inércia (Ano anterior) | ±2.60 | 0.515 | — | 4.20 (70.0%) | 0/10 | 4/10 | 9/10 | — |
| Acaso (Uniforme) | ±4.11 | -0.000 | — | 2.91 | 8.1% | 24.1% | 24.3% | — |

**Comparação vs Dossiê de 27/11:** MAE `1.95 -> 1.95` · Spearman `0.691 -> 0.691` · BSS Título **`13.1% -> 13.1%`** · BSS Top 6 `38.3% -> 38.3%` · BSS Rebaix. `76.9% -> 76.9%`.

---

## 3. Significância Estatística (Bootstrap 10.000x)

| Comparação | Métrica | Delta Médio | IC 95% | p-valor (1-cauda) |
|:---|:---|---:|:---:|---:|
| V2 vs Inércia (124 desfiles) | Redução de Erro (pos.) | `+0.661` | `[0.290, 1.024]` | **`0.0002`** |
| V2 vs Só Crítica (124 desfiles) | Redução de Erro (pos.) | `+0.597` | `[0.137, 1.048]` | **`0.0060`** |
| V2 Completo vs Estrutural (124 desfiles) | Redução de Erro (pos.) | `+0.274` | `[0.032, 0.532]` | **`0.0153`** |
| V2 vs Acaso (10 anos) | Redução MAE | `+2.164` | `[1.750, 2.546]` | `0.0000` (perm `0.0009`) |
| V2 vs Inércia (10 anos) | Redução MAE | `+0.659` | `[0.352, 0.954]` | `0.0000` (perm `0.0044`) |
| V2 vs Só Crítica (10 anos) | Redução MAE | `+0.629` | `[0.067, 1.172]` | `0.0149` (perm `0.0421`) |
| V2 vs Inércia (10 anos) | Ganho Spearman | `+0.176` | `[0.105, 0.253]` | `0.0000` (perm `0.0014`) |
| V2 vs Só Crítica (10 anos) | Ganho Spearman | `+0.120` | `[-0.028, 0.270]` | `0.0595` (perm `0.0849`) |

---

## 4. Calibração Probabilística & Sensibilidade `floor_lambda` (Pilar 5)

- **Configuração ativa (`floor_lambda = 0.05`, `t_df = 4`):** BSS Título **`+13.4%`** (Log-Loss `0.2449`), BSS Top-6 **`+38.4%`**, BSS Rebaixamento **`+77.3%`** (vs `floor_lambda=0.40`: Título `+13.0%`, Top-6 `+34.6%`, Rebaix. `+60.1%`).
- **Fronteira de `cal_scale` (grid `0.35–1.35`):** boundary hits = `[2026, 2027]` (em 2027: `cal_scale = 0.35`).

| `floor_lambda` | `t_df` | MAE | Spearman | BSS Título | BSS Top 6 | BSS Rebaix. | Log-Loss Título | IC 80% |
|---:|---:|---:|---:|---:|---:|---:|---:|---:|
| 0.00 | 4 | ±1.95 | 0.691 | **+13.7%** | +38.0% | +78.6% | 0.2499 | 84.7% |
| 0.05 | 4 | ±1.95 | 0.691 | **+14.0%** | +38.4% | +77.2% | 0.2436 | 86.3% |
| 0.10 | 4 | ±1.95 | 0.691 | **+14.1%** | +38.6% | +75.6% | 0.2396 | 88.7% |
| 0.15 | 4 | ±1.95 | 0.691 | **+14.2%** | +38.6% | +73.7% | 0.2371 | 88.7% |
| 0.25 | 4 | ±1.95 | 0.691 | **+14.0%** | +37.7% | +69.1% | 0.2348 | 89.5% |
| 0.40 | 4 | ±1.95 | 0.691 | **+13.0%** | +34.6% | +60.1% | 0.2356 | 91.9% |
| 0.05 | 8 | ±1.95 | 0.691 | **+13.4%** | +38.1% | +78.4% | 0.2509 | 84.7% |
| 0.05 | 30 | ±1.95 | 0.691 | **+14.0%** | +37.5% | +79.1% | 0.2531 | 83.9% |
| 0.40 | 8 | ±1.95 | 0.691 | **+12.9%** | +35.2% | +61.8% | 0.2365 | 91.9% |
| 0.40 | 30 | ±1.95 | 0.691 | **+13.4%** | +35.4% | +63.1% | 0.2355 | 91.9% |

---

## 5. Coerência & Estabilidade de Seed em 2027 (Pilar 6)

- **Conservação das somas:** Título `100.01%`, Pódio `299.99%`, Top 6 `599.99%`, Rebaixamento `100.01%`.
- **Incoerência IC 80% vs `pos_distribution`:** `0` escola(s) com divergência ≥ 2 posições.
- **Inversões no ranking 2027 (`rank_projetado` vs `score_projetado`):** `0` inversão(ões).
- **Estabilidade entre 5 seeds (20.000 sims):** deriva máxima de `0.81 pp` no título e `0.89 pp` no Top 6; trocas de posição entre seeds: `{}`.

---

## 6. Diagnóstico de Features, Multicolinearidade & Ablação (Pilar 7)

- **Matriz de treino:** `487` desfiles × `17` features · menor autovalor da matriz de correlação = `0.04106446` · nº de condição = `9.64`.
- **Correlações altas (`|r| >= 0.70`):** 1 pares (Força recente da escola (3 anos) × Tradição da escola (10 anos) (0.954)).

| Variante de Ablação (Blind 10 Anos Determinístico) | MAE | Δ MAE | Spearman | Δ Spearman | Top 6 |
|:---|---:|---:|---:|---:|---:|
| **Baseline Completo (blended_z)** | **±2.027** | 0.000 | **0.664** | 0.000 | **4.50** |
| Sem Crítica Pré-Desfile | ±2.289 | `+0.262` | 0.578 | `-0.086` | 4.30 |
| Sem Histórico da Escola (3a/10a/q_hist) | ±2.201 | `+0.174` | 0.692 | `+0.028` | 4.60 |
| Sem Carnavalesco | ±2.127 | `+0.100` | 0.651 | `-0.013` | 4.60 |
| Sem Intérprete + Compositores | ±2.027 | `+0.000` | 0.667 | `+0.003` | 4.50 |
| Sem Ordem/Noite de Desfile | ±2.138 | `+0.111` | 0.645 | `-0.019` | 4.50 |
| Sem Flag Recém-Promovida (subiu) | ±2.027 | `+0.000` | 0.665 | `+0.001` | 4.50 |
| Sem Letra/Afro/Sinopse | ±2.043 | `+0.016` | 0.664 | `+0.000` | 4.50 |
| Sem Blend por Quesito (blend_q=0) | ±1.978 | `-0.049` | 0.681 | `+0.017` | 4.60 |

---

## 7. Estresse, Contrafactuais & Sub-Períodos (Pilar 8)

- ✅ **Queda de -0.30 na crítica da Beija-Flor:** score `69.37 -> 59.19`, título `24.57% -> 1.56%`
- ✅ **Mover Beija-Flor para 1ª de Domingo (abertura):** 69.37 -> 62.08
- ✅ **Remoção de crítica da Beija-Flor (fallback gracioso):** critic_z=0.0 e nenhum NaN na predição
- **Sub-períodos:** Era 2 noites (`2016–2024`, 8 anos): MAE `±2.14`, Spearman `0.644`, Top-6 `4.5/6` · Era 3 noites (`2025–2026`, 2 anos): MAE `±1.17`, Spearman `0.878`, Top-6 `5.0/6`.

---

## 8. Recomendações Prioritárias para Próximos Passos

1. **[Alta] Reduzir `floor_lambda` de `0.40` para `0.05–0.10`:** com `floor_lambda = 0.05` (`t_df = 4`), o BSS de Título sobe de `+13.0%` para **`+14.0%`**, Top-6 sobe de `+34.6%` para **`+38.4%`** e Rebaixamento sobe de `+60.1%` para **`+77.2%`** (reduzindo o Log-Loss de Rebaixamento em 31%).
2. **[Alta] Calcular `ic80_min`, `ic80_max` e `pos_mediana` a partir de `dist` (após qualquer suavização),** eliminando a contradição entre `IC 80% = 11º–12º` e `Top 6 = 20.5%`.
3. **[Média] Ordenar o ranking por `(-score_projetado, -prob_campea)` (ou `pos_media`)** em vez de `(-prob_campea, -score_projetado)`, evitando que ruído de ±0.02% no piso da fila inverta #11 e #12.
4. **[Média] Expandir o grid de `cal_scale` abaixo de `0.65`** (ex.: `0.40` a `1.35`), já que `0.65` saturou o piso em 2027 e em todos os 10 anos cegos com `t_df = 4.0`.
5. **[Baixa] Sincronizar `run_blind_test.py` com as correções de 2011 / `clean_ge_positions`** e regenerar `DOSSIE_BLIND_TEST_10_ANOS.md` após os ajustes.
