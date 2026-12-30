(() => {
  "use strict";

  const PERIODS = [
    { key: "sambodromo", label: "Era Sambódromo (1984–2026)", yMin: 1984, yMax: 2026 },
    { key: "seculo21", label: "Século XXI (2000–2026)", yMin: 2000, yMax: 2026 },
    { key: "decada", label: "Última Década (2016–2026)", yMin: 2016, yMax: 2026 },
    { key: "all", label: "História Completa (1932–2026)", yMin: 1932, yMax: 2026 },
  ];

  const state = {
    period: "sambodromo",
  };

  function esc(str) {
    return String(str == null ? "" : str)
      .replace(/&/g, "&amp;")
      .replace(/</g, "&lt;")
      .replace(/>/g, "&gt;")
      .replace(/"/g, "&quot;");
  }

  function fmtPct(num, den) {
    if (!den) return "0,0%";
    return `${((100 * num) / den).toFixed(1).replace(".", ",")}%`;
  }

  function fmtDec(v, d = 1) {
    return v == null || Number.isNaN(v) ? "—" : Number(v).toFixed(d).replace(".", ",");
  }

  function isRelegated(r) {
    if (!r) return false;
    if (r.is_bottom) return true;
    if (r.posicao != null && r.total_grupo != null && Number(r.total_grupo) >= 6 && Number(r.posicao) === Number(r.total_grupo)) {
      return true;
    }
    return false;
  }

  function buildHBarChart(items, maxVal = 100, suffix = "%") {
    const safeMax = Math.max(1, maxVal);
    return `<div class="mito-bars">
      ${items.map((it) => {
        const w = Math.min(100, Math.max(2, Math.round((it.value / safeMax) * 100)));
        return `<div class="mito-bar-row">
          <div class="mito-bar-lbl"><strong>${esc(it.label)}</strong> <small>(n=${it.n})</small></div>
          <div class="mito-bar-track"><div class="mito-bar-fill ${it.cls || ""}" style="width:${w}%"></div></div>
          <div class="mito-bar-num"><strong>${fmtDec(it.value, 1)}${suffix}</strong>${it.sub ? ` <small>${esc(it.sub)}</small>` : ""}</div>
        </div>`;
      }).join("")}
    </div>`;
  }

  function computeMyths(pool, periodDef) {
    const ranked = pool.filter((r) => r.rank_score != null);

    // 1. Abrir a noite (1ª escola) condena ao rebaixamento?
    const orderBuckets = [
      { label: "1ª da noite", match: (r) => Number(r.ordem_desfile) === 1, cls: "is-crimson" },
      { label: "2ª ou 3ª", match: (r) => Number(r.ordem_desfile) >= 2 && Number(r.ordem_desfile) <= 3, cls: "" },
      { label: "4ª ou 5ª", match: (r) => Number(r.ordem_desfile) >= 4 && Number(r.ordem_desfile) <= 5, cls: "" },
      { label: "6ª ou última", match: (r) => Number(r.ordem_desfile) >= 6, cls: "is-emerald" },
    ];
    const orderStats = orderBuckets.map((b) => {
      const sub = ranked.filter((r) => r.ordem_desfile != null && b.match(r));
      const reb = sub.filter(isRelegated).length;
      const top6 = sub.filter((r) => r.posicao != null && r.posicao <= 6).length;
      const wins = sub.filter((r) => r.is_campea).length;
      const rebPct = sub.length ? (100 * reb) / sub.length : 0;
      const top6Pct = sub.length ? (100 * top6) / sub.length : 0;
      return {
        label: b.label,
        n: sub.length,
        value: rebPct,
        sub: `${wins} tít. · ${fmtPct(top6, sub.length)} Top 6`,
        cls: b.cls,
        top6Pct,
        wins,
      };
    });
    const firstNight = orderStats[0];
    const lastNight = orderStats[3];
    const v1 = firstNight.value >= lastNight.value + 12
      ? { type: "true", label: "Confirmado pelos dados" }
      : firstNight.value > lastNight.value + 4
        ? { type: "mixed", label: "Parcialmente verdade" }
        : { type: "false", label: "Mito derrubado" };

    const myth1 = {
      id: "abrir-a-noite",
      title: "Abrir a noite (1ª escola) condena ao rebaixamento?",
      verdictType: v1.type,
      verdictLabel: v1.label,
      periodLabel: periodDef.label,
      headline: `${fmtDec(firstNight.value, 1)}% de queda`,
      summary: `Escolas que abrem a noite caem em ${fmtDec(firstNight.value, 1)}% dos casos contra ${fmtDec(lastNight.value, 1)}% das que fecham (6ª+).`,
      sampleText: `${ranked.filter((r) => r.ordem_desfile != null).length} desfiles do Grupo Especial com ordem registrada`,
      kpis: [
        ["Queda (1ª da noite)", `${fmtDec(firstNight.value, 1)}%`],
        ["Queda (6ª ou última)", `${fmtDec(lastNight.value, 1)}%`],
        ["Top 6 (1ª da noite)", `${fmtDec(firstNight.top6Pct, 1)}%`],
      ],
      chartHtml: buildHBarChart(orderStats, Math.max(35, ...orderStats.map((x) => x.value)), "% queda"),
      note: "Taxa calculada sobre escolas com colocação oficial e posição de rebaixamento/último lugar no Grupo Especial.",
    };

    // 2. Quem ganha o Estandarte de Ouro / Prêmio da Crítica leva o campeonato?
    const isSp = window.PASSARELA_CIRCUITS?.getActive?.() === "sp";
    const awardName = isSp ? "Prêmio da Crítica SP" : "Estandarte de Ouro";
    const estEsc = ranked.filter((r) => Boolean(isSp ? r.premio_escola : r.estandarte_escola));
    const estSmb = ranked.filter((r) => Boolean(isSp ? r.premio_samba : r.estandarte_samba));
    const estEscWin = estEsc.length ? (100 * estEsc.filter((r) => r.is_campea).length) / estEsc.length : 0;
    const estSmbWin = estSmb.length ? (100 * estSmb.filter((r) => r.is_campea).length) / estSmb.length : 0;
    const estEscPod = estEsc.length ? (100 * estEsc.filter((r) => r.is_podio).length) / estEsc.length : 0;
    const baseWin = ranked.length ? (100 * ranked.filter((r) => r.is_campea).length) / ranked.length : 0;

    const v2 = estEscWin >= 45
      ? { type: "true", label: "Forte correlação" }
      : estEscWin >= 25
        ? { type: "mixed", label: "Parcialmente verdade" }
        : { type: "false", label: "Mito derrubado" };

    const myth2 = {
      id: isSp ? "premio-critica-sp" : "estandarte-de-ouro",
      title: isSp ? "Prêmio da Crítica SP garante título no Anhembi?" : "Quem ganha o Estandarte de Ouro leva o campeonato?",
      verdictType: v2.type,
      verdictLabel: v2.label,
      periodLabel: periodDef.label,
      headline: `${fmtDec(estEscWin, 1)}% campeãs`,
      summary: `O ${awardName} de Melhor Escola virou título oficial em ${fmtDec(estEscWin, 1)}% dos anos (mas foi pódio em ${fmtDec(estEscPod, 1)}%).`,
      sampleText: `${estEsc.length} prêmios de Melhor Escola e ${estSmb.length} de Melhor Samba`,
      kpis: [
        ["Melhor Escola -> Título", `${fmtDec(estEscWin, 1)}%`],
        ["Melhor Samba -> Título", `${fmtDec(estSmbWin, 1)}%`],
        ["Melhor Escola -> Top 3", `${fmtDec(estEscPod, 1)}%`],
      ],
      chartHtml: buildHBarChart([
        { label: `${awardName} Escola`, n: estEsc.length, value: estEscWin, cls: "is-emerald", sub: `${fmtDec(estEscPod, 0)}% pódio` },
        { label: `${awardName} Samba`, n: estSmb.length, value: estSmbWin, cls: "is-amber", sub: "título oficial" },
        { label: "Média geral do GE", n: ranked.length, value: baseWin, cls: "", sub: "taxa base" },
      ], Math.max(50, estEscWin, estSmbWin), "% título"),
      note: isSp
        ? "Compara a conversão em título oficial da Liga-SP entre premiados (Nota 10, SRzd SP e Estrela do Carnaval SP) e a média do GE."
        : "Compara a conversão em título oficial da LIESA entre premiados pelo júri do Estandarte e a média do Grupo Especial.",
    };

    // 3. Reedição de enredo dá título ou perde força?
    const allGE = (window.SAMBAS_DB?.sambas || []).filter((r) => r.grupo === "Grupo Especial" && r.rank_score != null);
    const reedPool = ranked.filter((r) => r.is_reedicao || /reedi[cç][aã]o/i.test(r.enredo || ""));
    const useAllNote = reedPool.length < 5;
    const reedSet = useAllNote ? allGE.filter((r) => r.is_reedicao || /reedi[cç][aã]o/i.test(r.enredo || "")) : reedPool;
    const nonReedSet = (useAllNote ? allGE : ranked).filter((r) => !r.is_reedicao && !/reedi[cç][aã]o/i.test(r.enredo || ""));

    const reedAvgScore = reedSet.length ? reedSet.reduce((a, r) => a + r.rank_score, 0) / reedSet.length : 0;
    const nonReedAvgScore = nonReedSet.length ? nonReedSet.reduce((a, r) => a + r.rank_score, 0) / nonReedSet.length : 0;
    const reedDeltas = reedSet.filter((r) => r.delta_escola != null).map((r) => Number(r.delta_escola));
    const reedAvgDelta = reedDeltas.length ? reedDeltas.reduce((a, b) => a + b, 0) / reedDeltas.length : 0;
    const reedWins = reedSet.filter((r) => r.is_campea).length;
    const reedPods = reedSet.filter((r) => r.is_podio).length;

    const v3 = reedAvgDelta >= 3
      ? { type: "true", label: "Confirmado pelos dados" }
      : reedAvgDelta <= -3
        ? { type: "false", label: "Mito derrubado" }
        : { type: "mixed", label: "Parcialmente verdade" };

    const topReeds = reedSet.slice().sort((a, b) => (b.rank_score || 0) - (a.rank_score || 0)).slice(0, 4);
    const reedLinksHtml = topReeds.length
      ? `<div class="mito-examples"><span>Exemplos:</span> ${topReeds.map((r) => `<button type="button" class="btn-link" data-open-enredo="${esc(r.id)}">${esc(r.school)} ${r.year} (${r.posicao || "—"}º)</button>`).join(" · ")}</div>`
      : "";

    const myth3 = {
      id: "reedicao-de-enredo",
      title: "Reedição de enredo dá título ou perde força?",
      verdictType: v3.type,
      verdictLabel: v3.label,
      periodLabel: useAllNote ? "História GE (amostra ampliada)" : periodDef.label,
      headline: `${reedWins} título(s) · ${reedAvgDelta >= 0 ? "+" : ""}${fmtDec(reedAvgDelta, 1)} delta`,
      summary: `Reedições no GE somam ${reedWins} título(s) e ${reedPods} pódio(s), com score médio ${fmtDec(reedAvgScore, 1)} contra ${fmtDec(nonReedAvgScore, 1)} dos inéditos.`,
      sampleText: `${reedSet.length} reedições identificadas no Grupo Especial`,
      kpis: [
        ["Score Reedições", fmtDec(reedAvgScore, 1)],
        ["Score Inéditos", fmtDec(nonReedAvgScore, 1)],
        ["Delta vs. Escola", `${reedAvgDelta >= 0 ? "+" : ""}${fmtDec(reedAvgDelta, 1)} pts`],
      ],
      chartHtml: buildHBarChart([
        { label: "Enredos reeditados", n: reedSet.length, value: reedAvgScore, cls: "is-amber", sub: `${reedPods} pódio(s)` },
        { label: "Enredos inéditos", n: nonReedSet.length, value: nonReedAvgScore, cls: "", sub: "média GE" },
      ], 100, " pts") + reedLinksHtml,
      note: "Delta mede quantos pontos percentuais de ranking a escola fez acima ou abaixo da própria média histórica.",
    };

    // 4. Quem sobe da Série Ouro cai direto no ano seguinte? (Efeito Ioiô)
    const geByYear = new Map();
    for (const r of (window.SAMBAS_DB?.sambas || [])) {
      if (r.grupo !== "Grupo Especial") continue;
      if (!geByYear.has(r.year)) geByYear.set(r.year, new Set());
      geByYear.get(r.year).add(r.school_slug);
    }
    const promoted = [];
    for (const r of ranked) {
      if (r.year <= 1933 || r.year === 2022) continue;
      const prevY = r.year === 2022 ? 2020 : r.year - 1;
      const prevSet = geByYear.get(prevY);
      if (prevSet && prevSet.size >= 6 && !prevSet.has(r.school_slug)) {
        promoted.push(r);
      }
    }
    const promReb = promoted.filter(isRelegated).length;
    const promStay = promoted.length - promReb;
    const promTop6 = promoted.filter((r) => r.posicao != null && r.posicao <= 6).length;
    const promRebPct = promoted.length ? (100 * promReb) / promoted.length : 0;

    const v4 = promRebPct >= 55
      ? { type: "true", label: "Confirmado pelos dados" }
      : promRebPct >= 35
        ? { type: "mixed", label: "Parcialmente verdade" }
        : { type: "false", label: "Mito derrubado" };

    const myth4 = {
      id: "efeito-ioio",
      title: "Quem sobe do Acesso cai direto no ano seguinte?",
      verdictType: v4.type,
      verdictLabel: v4.label,
      periodLabel: periodDef.label,
      headline: `${fmtDec(promRebPct, 1)}% de queda imediata`,
      summary: `Das ${promoted.length} escolas recém-promovidas ao Grupo Especial, ${promReb} voltaram no mesmo ano e ${promStay} permaneceram.`,
      sampleText: `${promoted.length} subidas ao Grupo Especial analisadas`,
      kpis: [
        ["Caíram direto", `${fmtDec(promRebPct, 1)}%`],
        ["Ficaram no GE", `${fmtPct(promStay, promoted.length)}`],
        ["Pegaram Top 6", `${promTop6} escola(s)`],
      ],
      chartHtml: buildHBarChart([
        { label: "Rebaixada no ano seguinte", n: promReb, value: promRebPct, cls: "is-crimson" },
        { label: "Permaneceu no Especial", n: promStay, value: promoted.length ? (100 * promStay) / promoted.length : 0, cls: "is-emerald" },
        { label: "Alcançou o Top 6", n: promTop6, value: promoted.length ? (100 * promTop6) / promoted.length : 0, cls: "is-amber" },
      ], 100, "%"),
      note: "Considera escolas presentes no Grupo Especial no ano Y que não desfilaram no GE em Y-1.",
    };

    // 5. Manter a equipe de barracão dá mais resultado que trocar?
    const roleCont = [
      { key: "manteve_carnavalesco", label: "Carnavalesco" },
      { key: "manteve_interprete", label: "Intérprete" },
      { key: "manteve_bateria", label: "Mestre de Bateria" },
    ];
    const contItems = [];
    let sumKept = 0;
    let sumChanged = 0;
    for (const rc of roleCont) {
      const kept = ranked.filter((r) => r[rc.key] === true || r[rc.key] === 1);
      const chg = ranked.filter((r) => r[rc.key] === false || r[rc.key] === 0);
      const kAvg = kept.length ? kept.reduce((a, r) => a + r.rank_score, 0) / kept.length : 0;
      const cAvg = chg.length ? chg.reduce((a, r) => a + r.rank_score, 0) / chg.length : 0;
      sumKept += kAvg;
      sumChanged += cAvg;
      contItems.push({ label: `${rc.label} (Manteve)`, n: kept.length, value: kAvg, cls: "is-emerald", sub: "score" });
      contItems.push({ label: `${rc.label} (Trocou)`, n: chg.length, value: cAvg, cls: "is-crimson", sub: "score" });
    }
    const diffCont = (sumKept - sumChanged) / 3;
    const v5 = diffCont >= 4
      ? { type: "true", label: "Confirmado pelos dados" }
      : diffCont >= 1
        ? { type: "mixed", label: "Parcialmente verdade" }
        : { type: "false", label: "Mito derrubado" };

    const myth5 = {
      id: "continuidade-equipe",
      title: "Manter a equipe de barracão dá mais resultado que trocar?",
      verdictType: v5.type,
      verdictLabel: v5.label,
      periodLabel: periodDef.label,
      headline: `${diffCont >= 0 ? "+" : ""}${fmtDec(diffCont, 1)} pts de vantagem`,
      summary: `Equipes mantidas têm score médio ${fmtDec(diffCont, 1)} pontos ${diffCont >= 0 ? "maior" : "menor"} do que quando há troca de titular.`,
      sampleText: `Comparação histórica no Grupo Especial (${periodDef.yMin}–${periodDef.yMax})`,
      kpis: [
        ["Vantagem média", `${diffCont >= 0 ? "+" : ""}${fmtDec(diffCont, 1)} pts`],
        ["Carnavalesco (M vs T)", `${fmtDec(contItems[0].value, 0)} × ${fmtDec(contItems[1].value, 0)}`],
        ["Intérprete (M vs T)", `${fmtDec(contItems[2].value, 0)} × ${fmtDec(contItems[3].value, 0)}`],
      ],
      chartHtml: buildHBarChart(contItems, 100, " pts"),
      note: "Score vai de 0 (último lugar) a 100 (campeã). Mede associação histórica entre continuidade e desempenho.",
    };

    return [myth1, myth2, myth3, myth4, myth5];
  }

  function getPeriods() {
    if (window.PASSARELA_CIRCUITS?.getActive?.() === "sp") {
      return [
        { key: "sambodromo", label: "Era Anhembi (1991–2026)", yMin: 1991, yMax: 2026 },
        { key: "seculo21", label: "Século XXI (2000–2026)", yMin: 2000, yMax: 2026 },
        { key: "decada", label: "Última Década (2016–2026)", yMin: 2016, yMax: 2026 },
        { key: "all", label: "História Completa (1949–2026)", yMin: 1949, yMax: 2026 },
      ];
    }
    return PERIODS;
  }

  function renderTab() {
    const container = document.getElementById("tab-mitos");
    if (!container) return;

    const isSp = window.PASSARELA_CIRCUITS?.getActive?.() === "sp";
    const activePeriods = getPeriods();
    const pDef = activePeriods.find((p) => p.key === state.period) || activePeriods[0];
    const sambas = window.SAMBAS_DB?.sambas || [];
    const pool = sambas.filter(
      (s) => s.grupo === "Grupo Especial" && s.year >= pDef.yMin && s.year <= pDef.yMax
    );

    const myths = computeMyths(pool, pDef);

    const cardsHtml = myths.map((m) => `
      <article class="data-panel pad-panel mito-card">
        <div class="mito-card-head">
          <span class="mito-verdict is-${m.verdictType}">${esc(m.verdictLabel)}</span>
          <span class="mito-headline">${esc(m.headline)}</span>
        </div>
        <h2 class="mito-title">${esc(m.title)}</h2>
        <p class="mito-summary">${esc(m.summary)}</p>
        <div class="mito-chart-wrap">${m.chartHtml}</div>
        <div class="mito-card-foot">
          <small class="mito-note">${esc(m.note)} (${esc(m.sampleText)})</small>
          <div style="display:flex;gap:8px;flex-wrap:wrap;">
            <button type="button" class="btn-secondary btn-sm" data-myth-card="${esc(m.id)}">Gerar card PNG</button>
          </div>
        </div>
      </article>
    `).join("");

    container.innerHTML = `
      <article class="data-panel pad-panel" style="margin-bottom:16px;">
        <header class="panel-header" style="margin-bottom:12px;">
          <div>
            <h1>${isSp ? "Laboratório de Mitos do Anhembi" : "Laboratório de Mitos da Sapucaí"}</h1>
            <p class="panel-desc">Fact-check estatístico dos maiores dogmas do ${isSp ? "carnaval paulistano" : "carnaval carioca"} com base em ${pool.length} desfiles do Grupo Especial (${esc(pDef.label)}).</p>
          </div>
          <div style="display:flex;gap:8px;align-items:center;">
            <button type="button" class="btn-secondary btn-sm btn-copy-link" data-copy-link="${isSp ? "/sp/mitos" : "/mitos"}">Copiar link</button>
          </div>
        </header>
        <div class="tem-lens-pills">
          ${activePeriods.map((p) => `<button type="button" class="tem-lens-btn ${p.key === state.period ? "active" : ""}" data-mito-period="${p.key}">${esc(p.label)}</button>`).join("")}
        </div>
      </article>

      <div class="mitos-grid">${cardsHtml}</div>
    `;

    container.querySelectorAll("[data-mito-period]").forEach((btn) => {
      btn.addEventListener("click", () => {
        state.period = btn.dataset.mitoPeriod;
        renderTab();
      });
    });

    container.querySelectorAll("[data-myth-card]").forEach((btn) => {
      btn.addEventListener("click", () => {
        const m = myths.find((x) => x.id === btn.dataset.mythCard);
        if (m && window.SAMBAS_SHARECARD?.downloadMythCard) {
          window.SAMBAS_SHARECARD.downloadMythCard(m);
        }
      });
    });
  }

  window.SAMBAS_MITOS = {
    renderTab,
  };
})();
