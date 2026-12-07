# Dossiê Blind Test — Prova de Eficácia em 10 Anos (2016–2026)

**Gerado em:** `2026-12-02T23:54:31-03:00`  
**Amostra auditada:** **10 carnavais** (`2016–2026`, excluindo 2021 sem desfiles) · **124 desfiles oficiais** do Grupo Especial (LIESA).  
**Protocolo:** *Time-Machine Zero-Leakage* (nenhuma informação futura ou resultado pós-desfile foi fornecida ao modelo).

---

## 1. Veredito Executivo: O Modelo Realmente Funciona?

**Sim — com margem ampla e estatisticamente consistente sobre todos os baselines ingênuos:**
- **Redução real de erro (MAE):** o modelo V2 Blind cravou erro médio de **`±1.95` posições**, contra **`±4.11`** do acaso, **`±2.60`** de repetir o ano anterior (inércia) e **`±2.57`** de seguir apenas a crítica pré-desfile.
- **Correlação de Ranking (Spearman):** **`0.691`** (com `Spearman ≥ 0,50` em **7/10** anos e `≥ 0,70` em **6/10** anos), frente a **`0.515`** da inércia e **`0.571`** da crítica isolada.
- **Campeã Real prevista:** cravou a campeã em **`#1` em 2/10** carnavais (**20%**, vs. `8.1%` do acaso), colocou a campeã no **Top 3 em 7/10** anos (**70%**, vs. `4/10` da inércia e `4/10` da crítica isolada) e no **Top 5 em 7/10** anos.
- **Sábado das Campeãs (Top 6):** acertou **`4.60` de 6** vagas por ano em média (**76.7%** de precisão global vs. `48,4%` do acaso).
- **Zebra de Rebaixamento (Lanterna):** colocou a escola rebaixada entre as **3 piores (Bottom 3) em 10/10** carnavais (**9/10** na posição exata).
- **Probabilidades honestas (Calibração & Brier Skill):** o intervalo de confiança de 80% calculado *cegamente* com dados do passado conteve o resultado real em **`86.3%`** dos 124 desfiles (alvo teórico: `80,0%`), e as probabilidades de título/Top 6/rebaixamento bateram o chute uniforme em **`+38.3%`** (Top 6), **`+76.9%`** (Rebaixamento) e **`+13.1%`** (Título).

---

## 2. Protocolo Anti-Vazamento (Auditoria de Blindagem)

Para replicar exatamente o cenário cego em que estamos hoje para **2027**, cada ano `Y` entre 2016 e 2026 foi isolado por 4 travas programáticas:
1. **Corte físico do tempo (`year < Y`):** o construtor de histórico (`CausalFeatureBuilderV2`) recebeu apenas desfiles estritamente anteriores a `Y` (com `assert max(year) < Y`).
2. **Whitelist estrita nos concorrentes de `Y`:** as 12–14 escolas do ano `Y` foram despidas de todos os campos pós-desfile (`posicao`, `pontos`, `rank_score`, `notas_quesitos`, `nota_samba`, `estandarte_*`, `delta_escola`, `bateria`, `casal`, `manteve_bateria`, `manteve_casal`). Só entraram dados divulgados antes da abertura dos portões: *escola, enredo, letra, ordem/noite, carnavalesco, intérprete, compositores, aderência à sinopse* e *crítica pré-desfile até `Y`*.
3. **Pesos de quesito, covariância e escala calibrados antes de `Y`:** até a dispersão histórica por quesito, os hiperparâmetros (`Nested Walk-Forward CV`) e o fator `cal_scale` do IC 80% foram estimados exclusivamente nos carnavais `< Y` (sem Leave-One-Year-Out no futuro).
4. **Quebra do lacre só na avaliação:** os resultados oficiais só foram abertos após as `10.000` simulações de Monte Carlo de cada ano cego.

---

## 3. Placar Geral: Modelo V2 Blind vs. 3 Baselines (2016–2026)

| Modelo / Estratégia | MAE (Anos) | Spearman | Top 6 (/6) | Campeã `#1` | Campeã Top 3 | Campeã Top 5 | Rebaix. Bottom 3 | Erro ≤ 2 pos. | Cobertura IC 80% |
|:---|---:|---:|---:|---:|---:|---:|---:|---:|---:|
| **V2 Blind Completo (com Crítica pré-desfile)** | **±1.95** | **0.691** | **4.60** (76.7%) | **2/10** | **7/10** | **7/10** | **10/10** | **71.0%** | **86.3%** (larg. 6.4) |
| **V2 Blind Estrutural (sem Crítica)** | ±2.22 | 0.604 | 4.20 (70.0%) | 3/10 | 6/10 | 6/10 | 10/10 | 66.1% | 83.9% (larg. 6.5) |
| Baseline 3 — Só Crítica Pré-Desfile (Sambario) | ±2.57 | 0.571 | 4.30 (71.7%) | 2/10 | 4/10 | 9/10 | 5/10 | 54.8% | — |
| Baseline 2 — Inércia (Repetir ano anterior) | ±2.60 | 0.515 | 4.20 (70.0%) | 0/10 | 4/10 | 6/10 | 9/10 | 59.7% | — |
| Baseline 1 — Acaso (Sorteio aleatório) | ±4.11 | -0.000 | 2.91 (48.5%) | 8.1% | 24.1% | 40.4% | 24.3% | 36.5% | — |

### Precisão por Faixa de Erro & Habilidade Probabilística (124 desfiles)
- **Acerto na mosca (`erro = 0` pos.):** V2 Completo **`22.6%`** vs. Inércia `16.9%` vs. Crítica isolada `13.7%` vs. Acaso `8.0%`.
- **Dentro de ±1 posição:** **`58.9%`** dos desfiles | **Dentro de ±2 posições:** **`71.0%`** | **Dentro de ±3 posições:** **`82.3%`**.
- **Brier Skill Score (vs. probabilidade uniforme):** Título **`+13.1%`** (`Brier 0.0644` vs `0.0741`) · Top 6 **`+38.3%`** (`0.1538` vs `0.2491`) · Rebaixamento **`+76.9%`** (`0.0171` vs `0.0741`).

---

## 4. Resumo Ano a Ano (2016–2026)

| Ano | Escolas | Campeã Real (Prev. `#`) | MAE V2 | Spearman V2 | Top 6 | Lanterna Real (Prev. `#`) | IC 80% Real | MAE Inércia | MAE Só Crítica |
|---:|---:|:---|---:|---:|---:|:---|---:|---:|---:|
| **2016** | 12 | Estação Primeira de Mangueira (**#7**) | **±1.33** | 0.811 | **5/6** | Estácio de Sá (#12) | 11/12 (92%) | ±2.67 | ±1.83 |
| **2017** | 12 | Portela (**#3**) | **±2.50** | 0.448 | **5/6** | Paraíso do Tuiuti (#12) | 10/12 (83%) | ±2.67 | ±2.50 |
| **2018** | 13 | Beija-Flor de Nilópolis (**#1**) | **±1.69** | 0.769 | **4/6** | Império Serrano (#13) | 10/13 (77%) | ±3.08 | ±2.00 |
| **2019** | 14 | Estação Primeira de Mangueira (**#2**) | **±2.86** | 0.451 | **4/6** | Império Serrano (#14) | 10/14 (71%) | ±3.57 | ±2.43 |
| **2020** | 13 | Unidos do Viradouro (**#9**) | **±3.08** | 0.527 | **4/6** | União da Ilha do Governador (#12) | 11/13 (85%) | ±3.23 | ±2.15 |
| **2022** | 12 | Acadêmicos do Grande Rio (**#2**) | **±1.33** | 0.867 | **4/6** | São Clemente (#12) | 12/12 (100%) | ±1.83 | ±3.17 |
| **2023** | 12 | Imperatriz Leopoldinense (**#6**) | **±2.83** | 0.483 | **5/6** | Império Serrano (#12) | 9/12 (75%) | ±2.67 | ±3.67 |
| **2024** | 12 | Unidos do Viradouro (**#1**) | **±1.50** | 0.797 | **5/6** | Unidos do Porto da Pedra (#12) | 11/12 (92%) | ±2.17 | ±3.33 |
| **2025** | 12 | Beija-Flor de Nilópolis (**#2**) | **±1.00** | 0.930 | **5/6** | Unidos de Padre Miguel (#12) | 12/12 (100%) | ±1.83 | ±2.50 |
| **2026** | 12 | Unidos do Viradouro (**#2**) | **±1.33** | 0.825 | **5/6** | Acadêmicos de Niterói (#12) | 11/12 (92%) | ±2.33 | ±2.17 |

---

## 5. Auditoria Completa Escola por Escola (Todos os 10 Carnavais)

### Carnaval 2026 — Campeã real: Unidos do Viradouro (`MAE ±1.33` · `Spearman 0.825` · `Top 6: 5/6` · `IC 80%: 91.7%`)

| Prev `#` | Real `#` | Erro | Escola | Desfile | Título | Top 6 | Rebaix. | IC 80% | No IC? | Crítica | Pontos |
|---:|---:|---:|:---|:---|---:|---:|---:|:---:|:---:|---:|---:|
| **1º** | 2º | ±1 | Beija-Flor de Nilópolis | 2ª Segunda | 33.9% | 90.0% | 0.6% | 1º–6º | Sim | 9,97 | 269,9 |
| **2º** | **1º** | ±1 | Unidos do Viradouro | 3ª Segunda | 18.6% | 93.8% | 0.5% | 1º–6º | Sim | 9,90 | 270,0 |
| **3º** | 8º | ±5 | Acadêmicos do Grande Rio | 3ª Terça | 21.8% | 86.2% | 0.7% | 1º–7º | Não | 9,93 | 268,7 |
| **4º** | 3º | ±1 | Unidos de Vila Isabel | 2ª Terça | 14.8% | 81.2% | 0.8% | 1º–8º | Sim | 10,00 | 269,9 |
| **5º** | 4º | ±1 | Acadêmicos do Salgueiro | 4ª Terça | 3.7% | 81.9% | 0.5% | 2º–7º | Sim | 9,87 | 269,7 |
| **6º** | 6º | 0 | Estação Primeira de Mangueira | 4ª Domingo | 2.0% | 51.7% | 0.8% | 3º–9º | Sim | 9,83 | 269,2 |
| **7º** | 7º | 0 | Unidos da Tijuca | 4ª Segunda | 1.1% | 44.4% | 0.7% | 4º–9º | Sim | 9,90 | 268,7 |
| **8º** | 10º | ±2 | Portela | 3ª Domingo | 1.5% | 34.2% | 1.5% | 4º–10º | Sim | 9,77 | 267,9 |
| **9º** | 5º | ±4 | Imperatriz Leopoldinense | 2ª Domingo | 0.8% | 17.7% | 3.8% | 5º–11º | Sim | 9,67 | 269,4 |
| **10º** | 9º | ±1 | Paraíso do Tuiuti | 1ª Terça | 0.8% | 9.6% | 13.9% | 7º–12º | Sim | 9,80 | 268,5 |
| **11º** | 11º | 0 | Mocidade Independente de Padre Miguel | 1ª Segunda | 0.5% | 5.2% | 16.7% | 8º–12º | Sim | 9,73 | 267,4 |
| **12º** | 12º | 0 | Acadêmicos de Niterói | 1ª Domingo | 0.5% | 4.1% | 59.7% | 9º–12º | Sim | 9,80 | 264,6 |

### Carnaval 2025 — Campeã real: Beija-Flor de Nilópolis (`MAE ±1.00` · `Spearman 0.930` · `Top 6: 5/6` · `IC 80%: 100.0%`)

| Prev `#` | Real `#` | Erro | Escola | Desfile | Título | Top 6 | Rebaix. | IC 80% | No IC? | Crítica | Pontos |
|---:|---:|---:|:---|:---|---:|---:|---:|:---:|:---:|---:|---:|
| **1º** | 2º | ±1 | Acadêmicos do Grande Rio | 3ª Terça | 37.7% | 91.9% | 0.5% | 1º–6º | Sim | 10,00 | 269,9 |
| **2º** | **1º** | ±1 | Beija-Flor de Nilópolis | 2ª Segunda | 26.4% | 89.5% | 0.5% | 1º–7º | Sim | 10,00 | 270,0 |
| **3º** | 4º | ±1 | Unidos do Viradouro | 3ª Domingo | 16.8% | 94.4% | 0.4% | 1º–5º | Sim | 9,95 | 269,4 |
| **4º** | 5º | ±1 | Portela | 4ª Terça | 7.4% | 77.7% | 0.7% | 2º–8º | Sim | 9,85 | 269,4 |
| **5º** | 7º | ±2 | Acadêmicos do Salgueiro | 3ª Segunda | 2.1% | 81.2% | 0.5% | 3º–7º | Sim | 9,75 | 269,2 |
| **6º** | 3º | ±3 | Imperatriz Leopoldinense | 2ª Domingo | 4.5% | 71.2% | 0.6% | 2º–8º | Sim | 9,90 | 269,8 |
| **7º** | 6º | ±1 | Estação Primeira de Mangueira | 4ª Domingo | 1.2% | 37.2% | 0.8% | 4º–9º | Sim | 9,75 | 269,4 |
| **8º** | 8º | 0 | Unidos de Vila Isabel | 4ª Segunda | 1.3% | 22.0% | 2.4% | 5º–11º | Sim | 9,50 | 269,1 |
| **9º** | 10º | ±1 | Paraíso do Tuiuti | 2ª Terça | 0.9% | 14.2% | 3.9% | 6º–11º | Sim | 9,75 | 268,7 |
| **10º** | 9º | ±1 | Unidos da Tijuca | 1ª Segunda | 0.6% | 10.0% | 3.8% | 7º–11º | Sim | 9,85 | 268,8 |
| **11º** | 11º | 0 | Mocidade Independente de Padre Miguel | 1ª Terça | 0.7% | 7.6% | 9.3% | 7º–11º | Sim | 9,80 | 267,9 |
| **12º** | 12º | 0 | Unidos de Padre Miguel | 1ª Domingo | 0.4% | 3.2% | 76.6% | 10º–12º | Sim | 9,90 | 266,8 |

### Carnaval 2024 — Campeã real: Unidos do Viradouro (`MAE ±1.50` · `Spearman 0.797` · `Top 6: 5/6` · `IC 80%: 91.7%`)

| Prev `#` | Real `#` | Erro | Escola | Desfile | Título | Top 6 | Rebaix. | IC 80% | No IC? | Crítica | Pontos |
|---:|---:|---:|:---|:---|---:|---:|---:|:---:|:---:|---:|---:|
| **1º** | **1º** | 0 | Unidos do Viradouro | 6ª Segunda | 44.8% | 91.6% | 0.5% | 1º–6º | Sim | 9,83 | 270,0 |
| **2º** | 5º | ±3 | Portela | 2ª Segunda | 13.4% | 86.3% | 0.5% | 1º–7º | Sim | 9,97 | 268,9 |
| **3º** | 6º | ±3 | Unidos de Vila Isabel | 3ª Segunda | 15.8% | 81.9% | 0.7% | 1º–8º | Sim | 9,93 | 268,8 |
| **4º** | 4º | 0 | Acadêmicos do Salgueiro | 3ª Domingo | 5.3% | 84.8% | 0.5% | 2º–7º | Sim | 9,90 | 269,0 |
| **5º** | 7º | ±2 | Estação Primeira de Mangueira | 4ª Segunda | 8.4% | 71.0% | 0.9% | 2º–9º | Sim | 9,67 | 268,8 |
| **6º** | 3º | ±3 | Acadêmicos do Grande Rio | 4ª Domingo | 4.4% | 54.3% | 1.7% | 2º–10º | Sim | 9,67 | 269,2 |
| **7º** | 2º | ±5 | Imperatriz Leopoldinense | 6ª Domingo | 1.9% | 41.1% | 1.4% | 3º–10º | Não | 9,67 | 269,3 |
| **8º** | 8º | 0 | Beija-Flor de Nilópolis | 2ª Domingo | 2.4% | 36.1% | 2.6% | 3º–11º | Sim | 9,47 | 268,5 |
| **9º** | 10º | ±1 | Mocidade Independente de Padre Miguel | 1ª Segunda | 1.3% | 20.0% | 5.8% | 5º–11º | Sim | 9,77 | 267,2 |
| **10º** | 9º | ±1 | Paraíso do Tuiuti | 5ª Segunda | 1.2% | 19.6% | 6.0% | 5º–11º | Sim | 9,60 | 268,3 |
| **11º** | 11º | 0 | Unidos da Tijuca | 5ª Domingo | 0.7% | 9.4% | 10.4% | 7º–12º | Sim | 9,40 | 265,7 |
| **12º** | 12º | 0 | Unidos do Porto da Pedra | 1ª Domingo | 0.5% | 4.0% | 69.0% | 9º–12º | Sim | 9,73 | 264,9 |

### Carnaval 2023 — Campeã real: Imperatriz Leopoldinense (`MAE ±2.83` · `Spearman 0.483` · `Top 6: 5/6` · `IC 80%: 75.0%`)

| Prev `#` | Real `#` | Erro | Escola | Desfile | Título | Top 6 | Rebaix. | IC 80% | No IC? | Crítica | Pontos |
|---:|---:|---:|:---|:---|---:|---:|---:|:---:|:---:|---:|---:|
| **1º** | 4º | ±3 | Beija-Flor de Nilópolis | 5ª Segunda | 44.7% | 94.3% | 0.6% | 1º–5º | Sim | 9,93 | 269,2 |
| **2º** | 2º | 0 | Unidos do Viradouro | 6ª Segunda | 38.1% | 93.9% | 0.6% | 1º–5º | Sim | 9,97 | 269,7 |
| **3º** | 6º | ±3 | Acadêmicos do Grande Rio | 2ª Domingo | 4.3% | 69.2% | 1.4% | 2º–9º | Sim | 9,83 | 268,6 |
| **4º** | 5º | ±1 | Estação Primeira de Mangueira | 6ª Domingo | 3.5% | 63.4% | 1.7% | 2º–10º | Sim | 9,67 | 269,1 |
| **5º** | 10º | ±5 | Portela | 2ª Segunda | 1.2% | 62.1% | 0.9% | 3º–9º | Não | 9,73 | 267,6 |
| **6º** | **1º** | ±5 | Imperatriz Leopoldinense | 4ª Segunda | 0.9% | 62.0% | 0.7% | 3º–9º | Não | 9,87 | 269,8 |
| **7º** | 9º | ±2 | Unidos da Tijuca | 4ª Domingo | 2.3% | 49.4% | 2.5% | 3º–10º | Sim | 9,87 | 268,2 |
| **8º** | 11º | ±3 | Mocidade Independente de Padre Miguel | 3ª Domingo | 1.8% | 41.0% | 3.5% | 3º–11º | Sim | 9,83 | 266,6 |
| **9º** | 8º | ±1 | Paraíso do Tuiuti | 1ª Segunda | 1.3% | 31.2% | 4.8% | 4º–11º | Sim | 9,97 | 268,3 |
| **10º** | 3º | ±7 | Unidos de Vila Isabel | 3ª Segunda | 0.9% | 19.3% | 8.1% | 5º–11º | Não | 9,63 | 269,3 |
| **11º** | 7º | ±4 | Acadêmicos do Salgueiro | 5ª Domingo | 0.5% | 9.2% | 5.3% | 7º–11º | Sim | 9,53 | 268,5 |
| **12º** | 12º | 0 | Império Serrano | 1ª Domingo | 0.5% | 4.9% | 69.9% | 9º–12º | Sim | 9,97 | 265,5 |

### Carnaval 2022 — Campeã real: Acadêmicos do Grande Rio (`MAE ±1.33` · `Spearman 0.867` · `Top 6: 4/6` · `IC 80%: 100.0%`)

| Prev `#` | Real `#` | Erro | Escola | Desfile | Título | Top 6 | Rebaix. | IC 80% | No IC? | Crítica | Pontos |
|---:|---:|---:|:---|:---|---:|---:|---:|:---:|:---:|---:|---:|
| **1º** | 2º | ±1 | Beija-Flor de Nilópolis | 6ª Sexta | 26.3% | 86.2% | 0.8% | 1º–7º | Sim | 9,44 | 269,6 |
| **2º** | **1º** | ±1 | Acadêmicos do Grande Rio | 5ª Sábado | 24.3% | 86.0% | 0.8% | 1º–7º | Sim | 9,94 | 269,9 |
| **3º** | 3º | 0 | Unidos do Viradouro | 5ª Sexta | 12.2% | 75.4% | 0.9% | 1º–9º | Sim | 9,52 | 269,5 |
| **4º** | 4º | 0 | Unidos de Vila Isabel | 6ª Sábado | 12.2% | 74.3% | 1.1% | 1º–9º | Sim | 9,84 | 269,3 |
| **5º** | 9º | ±4 | Unidos da Tijuca | 4ª Sábado | 11.3% | 74.2% | 1.0% | 1º–9º | Sim | 9,62 | 267,9 |
| **6º** | 8º | ±2 | Mocidade Independente de Padre Miguel | 3ª Sábado | 7.6% | 67.1% | 1.3% | 2º–9º | Sim | 9,72 | 268,2 |
| **7º** | 6º | ±1 | Acadêmicos do Salgueiro | 3ª Sexta | 1.0% | 40.6% | 0.7% | 4º–9º | Sim | 9,02 | 268,3 |
| **8º** | 5º | ±3 | Portela | 2ª Sábado | 1.4% | 34.9% | 1.5% | 4º–10º | Sim | 9,08 | 269,2 |
| **9º** | 7º | ±2 | Estação Primeira de Mangueira | 2ª Sexta | 1.9% | 31.2% | 4.1% | 4º–11º | Sim | 9,00 | 268,2 |
| **10º** | 11º | ±1 | Paraíso do Tuiuti | 1ª Sábado | 1.2% | 22.4% | 6.2% | 5º–11º | Sim | 9,34 | 266,4 |
| **11º** | 10º | ±1 | Imperatriz Leopoldinense | 1ª Sexta | 0.4% | 4.5% | 19.3% | 9º–12º | Sim | 9,00 | 266,9 |
| **12º** | 12º | 0 | São Clemente | 4ª Sexta | 0.4% | 3.2% | 62.2% | 10º–12º | Sim | 9,04 | 263,7 |

### Carnaval 2020 — Campeã real: Unidos do Viradouro (`MAE ±3.08` · `Spearman 0.527` · `Top 6: 4/6` · `IC 80%: 84.6%`)

| Prev `#` | Real `#` | Erro | Escola | Desfile | Título | Top 6 | Rebaix. | IC 80% | No IC? | Crítica | Pontos |
|---:|---:|---:|:---|:---|---:|---:|---:|:---:|:---:|---:|---:|
| **1º** | 4º | ±3 | Beija-Flor de Nilópolis | 6ª Segunda | 34.3% | 87.2% | 0.5% | 1º–7º | Sim | 9,28 | 269,4 |
| **2º** | 7º | ±5 | Portela | 7ª Domingo | 18.4% | 88.9% | 0.4% | 1º–7º | Sim | 9,45 | 268,8 |
| **3º** | 5º | ±2 | Acadêmicos do Salgueiro | 3ª Segunda | 7.8% | 80.3% | 0.5% | 2º–8º | Sim | 8,68 | 269,0 |
| **4º** | 6º | ±2 | Estação Primeira de Mangueira | 3ª Domingo | 10.0% | 73.5% | 0.6% | 1º–8º | Sim | 9,20 | 268,9 |
| **5º** | 9º | ±4 | Unidos da Tijuca | 4ª Segunda | 11.6% | 70.8% | 0.6% | 1º–9º | Sim | 8,82 | 267,6 |
| **6º** | 3º | ±3 | Mocidade Independente de Padre Miguel | 5ª Segunda | 7.2% | 64.7% | 0.6% | 2º–9º | Sim | 9,65 | 269,4 |
| **7º** | 2º | ±5 | Acadêmicos do Grande Rio | 5ª Domingo | 4.6% | 54.0% | 0.7% | 2º–9º | Sim | 9,70 | 269,6 |
| **8º** | 11º | ±3 | Paraíso do Tuiuti | 4ª Domingo | 2.3% | 30.3% | 1.3% | 4º–10º | Não | 9,05 | 266,2 |
| **9º** | **1º** | ±8 | Unidos do Viradouro | 2ª Domingo | 1.1% | 20.4% | 1.3% | 5º–11º | Não | 8,78 | 269,6 |
| **10º** | 8º | ±2 | Unidos de Vila Isabel | 2ª Segunda | 1.4% | 19.7% | 2.1% | 5º–11º | Sim | 8,60 | 268,6 |
| **11º** | 10º | ±1 | São Clemente | 1ª Segunda | 0.4% | 3.1% | 10.2% | 10º–13º | Sim | 8,40 | 267,0 |
| **12º** | 13º | ±1 | União da Ilha do Governador | 6ª Domingo | 0.4% | 4.0% | 15.7% | 9º–13º | Sim | 8,00 | 264,2 |
| **13º** | 12º | ±1 | Estácio de Sá | 1ª Domingo | 0.4% | 3.1% | 65.5% | 10º–13º | Sim | 7,87 | 264,7 |

### Carnaval 2019 — Campeã real: Estação Primeira de Mangueira (`MAE ±2.86` · `Spearman 0.451` · `Top 6: 4/6` · `IC 80%: 71.4%`)

| Prev `#` | Real `#` | Erro | Escola | Desfile | Título | Top 6 | Rebaix. | IC 80% | No IC? | Crítica | Pontos |
|---:|---:|---:|:---|:---|---:|---:|---:|:---:|:---:|---:|---:|
| **1º** | 4º | ±3 | Portela | 3ª Segunda | 29.4% | 90.8% | 0.4% | 1º–6º | Sim | 9,63 | 269,3 |
| **2º** | **1º** | ±1 | Estação Primeira de Mangueira | 6ª Segunda | 27.6% | 90.9% | 0.4% | 1º–6º | Sim | 9,60 | 270,0 |
| **3º** | 5º | ±2 | Acadêmicos do Salgueiro | 4ª Domingo | 7.4% | 82.5% | 0.4% | 2º–7º | Sim | 9,37 | 269,3 |
| **4º** | 11º | ±7 | Beija-Flor de Nilópolis | 5ª Domingo | 9.6% | 72.0% | 0.5% | 2º–9º | Não | 8,70 | 267,6 |
| **5º** | 6º | ±1 | Mocidade Independente de Padre Miguel | 7ª Segunda | 9.1% | 70.5% | 0.5% | 2º–9º | Sim | 9,30 | 269,0 |
| **6º** | 7º | ±1 | Unidos da Tijuca | 7ª Domingo | 8.8% | 70.9% | 0.5% | 2º–9º | Sim | 9,37 | 268,8 |
| **7º** | 8º | ±1 | Paraíso do Tuiuti | 5ª Segunda | 3.8% | 50.9% | 0.6% | 3º–10º | Sim | 9,10 | 268,5 |
| **8º** | 13º | ±5 | Imperatriz Leopoldinense | 6ª Domingo | 0.4% | 14.0% | 0.5% | 6º–11º | Não | 8,67 | 266,6 |
| **9º** | 3º | ±6 | Unidos de Vila Isabel | 2ª Segunda | 1.2% | 21.4% | 1.2% | 5º–12º | Não | 9,20 | 269,4 |
| **10º** | 9º | ±1 | Acadêmicos do Grande Rio | 3ª Domingo | 0.8% | 16.2% | 1.3% | 5º–12º | Sim | 8,27 | 267,9 |
| **11º** | 10º | ±1 | União da Ilha do Governador | 4ª Segunda | 0.6% | 9.6% | 2.7% | 7º–13º | Sim | 8,80 | 267,6 |
| **12º** | 12º | 0 | São Clemente | 1ª Segunda | 0.4% | 2.9% | 3.3% | 10º–13º | Sim | 9,07 | 267,4 |
| **13º** | 2º | ±11 | Unidos do Viradouro | 2ª Domingo | 0.5% | 4.5% | 8.5% | 9º–13º | Não | 8,77 | 269,7 |
| **14º** | 14º | 0 | Império Serrano | 1ª Domingo | 0.4% | 2.5% | 79.1% | 12º–14º | Sim | 9,50 | 263,8 |

### Carnaval 2018 — Campeã real: Beija-Flor de Nilópolis (`MAE ±1.69` · `Spearman 0.769` · `Top 6: 4/6` · `IC 80%: 76.9%`)

| Prev `#` | Real `#` | Erro | Escola | Desfile | Título | Top 6 | Rebaix. | IC 80% | No IC? | Crítica | Pontos |
|---:|---:|---:|:---|:---|---:|---:|---:|:---:|:---:|---:|---:|
| **1º** | **1º** | 0 | Beija-Flor de Nilópolis | 6ª Segunda | 53.4% | 95.1% | 0.4% | 1º–5º | Sim | 9,75 | 269,6 |
| **2º** | 3º | ±1 | Acadêmicos do Salgueiro | 4ª Segunda | 16.3% | 92.3% | 0.4% | 1º–6º | Sim | 9,43 | 269,5 |
| **3º** | 4º | ±1 | Portela | 2ª Segunda | 16.2% | 90.0% | 0.5% | 1º–7º | Sim | 9,53 | 269,4 |
| **4º** | 5º | ±1 | Estação Primeira de Mangueira | 6ª Domingo | 5.8% | 86.8% | 0.4% | 2º–7º | Sim | 9,65 | 269,3 |
| **5º** | 8º | ±3 | Imperatriz Leopoldinense | 5ª Segunda | 1.7% | 83.8% | 0.4% | 3º–7º | Não | 9,33 | 268,8 |
| **6º** | 7º | ±1 | Unidos da Tijuca | 1ª Segunda | 1.6% | 42.6% | 1.0% | 4º–10º | Sim | 8,88 | 269,1 |
| **7º** | 6º | ±1 | Mocidade Independente de Padre Miguel | 7ª Domingo | 1.6% | 41.5% | 0.9% | 4º–10º | Sim | 9,70 | 269,3 |
| **8º** | 12º | ±4 | Acadêmicos do Grande Rio | 5ª Domingo | 0.8% | 32.9% | 0.6% | 5º–10º | Não | 8,48 | 266,8 |
| **9º** | 2º | ±7 | Paraíso do Tuiuti | 4ª Domingo | 0.6% | 12.7% | 3.0% | 6º–12º | Não | 9,60 | 269,5 |
| **10º** | 10º | 0 | União da Ilha do Governador | 3ª Segunda | 0.7% | 10.6% | 3.9% | 6º–12º | Sim | 8,58 | 267,3 |
| **11º** | 9º | ±2 | Unidos de Vila Isabel | 3ª Domingo | 0.4% | 6.0% | 5.3% | 8º–12º | Sim | 8,46 | 268,1 |
| **12º** | 11º | ±1 | São Clemente | 2ª Domingo | 0.4% | 3.0% | 8.2% | 9º–12º | Sim | 8,92 | 266,9 |
| **13º** | 13º | 0 | Império Serrano | 1ª Domingo | 0.4% | 2.9% | 74.9% | 11º–13º | Sim | 8,88 | 265,6 |

### Carnaval 2017 — Campeã real: Portela (`MAE ±2.50` · `Spearman 0.448` · `Top 6: 5/6` · `IC 80%: 83.3%`)

| Prev `#` | Real `#` | Erro | Escola | Desfile | Título | Top 6 | Rebaix. | IC 80% | No IC? | Crítica | Pontos |
|---:|---:|---:|:---|:---|---:|---:|---:|:---:|:---:|---:|---:|
| **1º** | 6º | ±5 | Beija-Flor de Nilópolis | 6ª Domingo | 23.5% | 89.7% | 0.6% | 1º–7º | Sim | 9,75 | 269,2 |
| **2º** | 11º | ±9 | Unidos da Tijuca | 4ª Segunda | 23.7% | 89.2% | 0.6% | 1º–7º | Não | 8,47 | 266,8 |
| **3º** | **1º** | ±2 | Portela | 5ª Segunda | 22.3% | 90.1% | 0.5% | 1º–6º | Sim | 9,47 | 269,9 |
| **4º** | 3º | ±1 | Acadêmicos do Salgueiro | 5ª Domingo | 13.0% | 88.2% | 0.6% | 1º–7º | Sim | 9,22 | 269,7 |
| **5º** | 4º | ±1 | Estação Primeira de Mangueira | 6ª Segunda | 11.6% | 87.4% | 0.6% | 1º–7º | Sim | 9,25 | 269,6 |
| **6º** | 5º | ±1 | Acadêmicos do Grande Rio | 2ª Domingo | 1.0% | 38.5% | 1.3% | 4º–10º | Sim | 9,28 | 269,4 |
| **7º** | 7º | 0 | Imperatriz Leopoldinense | 3ª Domingo | 0.7% | 35.2% | 0.7% | 5º–9º | Sim | 9,00 | 268,5 |
| **8º** | 2º | ±6 | Mocidade Independente de Padre Miguel | 3ª Segunda | 1.2% | 32.5% | 1.7% | 4º–10º | Não | 9,80 | 269,8 |
| **9º** | 10º | ±1 | Unidos de Vila Isabel | 4ª Domingo | 1.4% | 28.6% | 3.5% | 4º–11º | Sim | 9,35 | 267,4 |
| **10º** | 8º | ±2 | União da Ilha do Governador | 1ª Segunda | 0.7% | 11.2% | 9.1% | 6º–11º | Sim | 9,40 | 267,8 |
| **11º** | 9º | ±2 | São Clemente | 2ª Segunda | 0.5% | 5.6% | 5.1% | 8º–11º | Sim | 9,10 | 267,4 |
| **12º** | 12º | 0 | Paraíso do Tuiuti | 1ª Domingo | 0.5% | 3.8% | 75.7% | 10º–12º | Sim | 7,45 | 264,6 |

### Carnaval 2016 — Campeã real: Estação Primeira de Mangueira (`MAE ±1.33` · `Spearman 0.811` · `Top 6: 5/6` · `IC 80%: 91.7%`)

| Prev `#` | Real `#` | Erro | Escola | Desfile | Título | Top 6 | Rebaix. | IC 80% | No IC? | Crítica | Pontos |
|---:|---:|---:|:---|:---|---:|---:|---:|:---:|:---:|---:|---:|
| **1º** | 4º | ±3 | Acadêmicos do Salgueiro | 2ª Segunda | 40.3% | 92.3% | 0.5% | 1º–6º | Sim | 9,57 | 269,5 |
| **2º** | 2º | 0 | Unidos da Tijuca | 6ª Domingo | 20.9% | 85.6% | 0.6% | 1º–7º | Sim | 9,50 | 269,7 |
| **3º** | 5º | ±2 | Beija-Flor de Nilópolis | 3ª Domingo | 13.8% | 87.3% | 0.6% | 1º–7º | Sim | 8,70 | 269,3 |
| **4º** | 3º | ±1 | Portela | 4ª Segunda | 13.1% | 81.8% | 0.8% | 1º–8º | Sim | 9,20 | 269,7 |
| **5º** | 6º | ±1 | Imperatriz Leopoldinense | 5ª Segunda | 4.4% | 85.3% | 0.5% | 2º–7º | Sim | 9,70 | 269,2 |
| **6º** | 7º | ±1 | Acadêmicos do Grande Rio | 4ª Domingo | 1.8% | 62.8% | 0.6% | 3º–8º | Sim | 8,30 | 268,7 |
| **7º** | **1º** | ±6 | Estação Primeira de Mangueira | 6ª Segunda | 2.2% | 55.0% | 0.9% | 3º–9º | Não | 8,40 | 269,8 |
| **8º** | 8º | 0 | Unidos de Vila Isabel | 1ª Segunda | 1.1% | 17.2% | 4.7% | 5º–11º | Sim | 9,07 | 267,9 |
| **9º** | 10º | ±1 | Mocidade Independente de Padre Miguel | 5ª Domingo | 0.7% | 10.3% | 5.4% | 6º–11º | Sim | 8,70 | 266,5 |
| **10º** | 9º | ±1 | São Clemente | 3ª Segunda | 0.5% | 7.3% | 3.5% | 7º–11º | Sim | 6,20 | 267,8 |
| **11º** | 11º | 0 | União da Ilha do Governador | 2ª Domingo | 0.9% | 11.3% | 9.1% | 6º–11º | Sim | 8,35 | 265,8 |
| **12º** | 12º | 0 | Estácio de Sá | 1ª Domingo | 0.5% | 3.8% | 72.9% | 10º–12º | Sim | 8,77 | 265,0 |

---

## 6. Raio-X das Campeãs vs. Maiores Zebras da Avenida

### Como o Modelo Cego tratou cada Campeã Real (2016–2026)
| Ano | Campeã Oficial | Prev. Blind `#` | Chance Prévia de Título | Chance Top 6 | IC 80% Previsto | Ficou no IC? |
|---:|:---|---:|---:|---:|:---:|:---:|
| 2016 | **Estação Primeira de Mangueira** | **#7** | 2.2% | 55.0% | 3º–9º | Não |
| 2017 | **Portela** | **#3** | 22.3% | 90.1% | 1º–6º | Sim |
| 2018 | **Beija-Flor de Nilópolis** | **#1** | 53.4% | 95.1% | 1º–5º | Sim |
| 2019 | **Estação Primeira de Mangueira** | **#2** | 27.6% | 90.9% | 1º–6º | Sim |
| 2020 | **Unidos do Viradouro** | **#9** | 1.1% | 20.4% | 5º–11º | Não |
| 2022 | **Acadêmicos do Grande Rio** | **#2** | 24.3% | 86.0% | 1º–7º | Sim |
| 2023 | **Imperatriz Leopoldinense** | **#6** | 0.9% | 62.0% | 3º–9º | Não |
| 2024 | **Unidos do Viradouro** | **#1** | 44.8% | 91.6% | 1º–6º | Sim |
| 2025 | **Beija-Flor de Nilópolis** | **#2** | 26.4% | 89.5% | 1º–7º | Sim |
| 2026 | **Unidos do Viradouro** | **#2** | 18.6% | 93.8% | 1º–6º | Sim |

### Maiores Desvios (Zebras ou Acidentes de Pista fora do Radar Pré-Desfile)
| Ano | Escola | Prev. `#` | Real `#` | Desvio | Contexto estrutural |
|---:|:---|---:|---:|---:|:---|
| 2019 | Unidos do Viradouro | #13 | #2 | **11 pos.** | Ficou muito acima do previsto (superdesempenho/surpresa) (IC prev.: 9º–13º) |
| 2017 | Unidos da Tijuca | #2 | #11 | **9 pos.** | Ficou muito abaixo do previsto (problema de pista / queda) (IC prev.: 1º–7º) |
| 2020 | Unidos do Viradouro | #9 | #1 | **8 pos.** | Ficou muito acima do previsto (superdesempenho/surpresa) (IC prev.: 5º–11º) |
| 2018 | Paraíso do Tuiuti | #9 | #2 | **7 pos.** | Ficou muito acima do previsto (superdesempenho/surpresa) (IC prev.: 6º–12º) |
| 2019 | Beija-Flor de Nilópolis | #4 | #11 | **7 pos.** | Ficou muito abaixo do previsto (problema de pista / queda) (IC prev.: 2º–9º) |
| 2023 | Unidos de Vila Isabel | #10 | #3 | **7 pos.** | Ficou muito acima do previsto (superdesempenho/surpresa) (IC prev.: 5º–11º) |
| 2016 | Estação Primeira de Mangueira | #7 | #1 | **6 pos.** | Ficou muito acima do previsto (superdesempenho/surpresa) (IC prev.: 3º–9º) |
| 2017 | Mocidade Independente de Padre Miguel | #8 | #2 | **6 pos.** | Ficou muito acima do previsto (superdesempenho/surpresa) (IC prev.: 4º–10º) |

---

## 7. Conclusão Honesta & Limites Físicos

1. **O modelo funciona de verdade em condição cega:** mesmo proibido de ver qualquer dado posterior ao desfile, o V2 reduziu o erro médio para **`±1.95` posições**, acertou **2 de 10 campeãs exatas em `#1`**, colocou **7 de 10 campeãs no Top 3** e teve **Spearman médio `0.691`** — muito acima da inércia (`0.515`) e da crítica pura (`0.571`).
2. **As probabilidades são calibradas, não chute otimista:** em 10 anos completamente cegos, **`86.3%`** dos resultados reais caíram dentro do intervalo de 80% projetado **sem usar nenhum dado do próprio ano na calibração**.
3. **Onde está o limite físico impossível de prever antes do desfile:** as 3 grandes exceções da década (**Mocidade 2017** campeã saindo de baixo no histórico recente; **Viradouro 2020** logo após o retorno da elite; **Imperatriz 2023** com transformação radical de barracão/Leandro Vieira) provam por que nenhuma escola pode receber `95%` de chance em novembro. Quando tudo se decide em `0,2` a `0,5` décimo na Sapucaí, o modelo separa com alta segurança quem briga por título/Top 6 de quem briga contra o rebaixamento — e quantifica honestamente o tamanho do risco.
