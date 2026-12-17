(() => {
  "use strict";

  const QUESITOS = [
    { key: "bateria", label: "Bateria" },
    { key: "samba", label: "Samba-Enredo" },
    { key: "enredo", label: "Enredo" },
    { key: "harmonia", label: "Harmonia" },
    { key: "evolucao", label: "Evolução" },
    { key: "alegorias", label: "Alegorias" },
    { key: "fantasias", label: "Fantasias" },
    { key: "comissao", label: "Comissão" },
    { key: "mspb", label: "MS / PB" },
  ];

  const PRESETS = [
    { label: "Portela × Mangueira", mode: "school", a: "portela", b: "estacao-primeira-de-mangueira" },
    { label: "Viradouro × Beija-Flor", mode: "school", a: "unidos-do-viradouro", b: "beija-flor-de-nilopolis" },
    { label: "Wander Pires × Neguinho", mode: "person", a: "wander-pires", b: "neguinho-da-beija-flor" },
    { label: "Rosa Magalhães × Joãosinho Trinta", mode: "person", a: "rosa-magalhaes", b: "joaosinho-trinta" },
    { label: "Ciça × Casagrande", mode: "person", a: "cica", b: "casagrande" },
  ];

  const state = {
    mode: "school", // school | person
    a: "portela",
    b: "estacao-primeira-de-mangueira",
  };

  function esc(str) {
    return String(str == null ? "" : str)
      .replace(/&/g, "&amp;")
      .replace(/</g, "&lt;")
      .replace(/>/g, "&gt;")
      .replace(/"/g, "&quot;");
  }

  function fmtDec(v, d = 1) {
    return v == null ? "—" : Number(v).toFixed(d).replace(".", ",");
  }

  function openCompare(mode = "school", a = "", b = "", opts = {}) {
    state.mode = mode === "person" ? "person" : "school";
    if (a) state.a = a;
    if (b) state.b = b;
    window.SAMBAS_RANKINGS?.setMode?.("comparar");
    window.SAMBAS_APP?.switchTab("rankings", { skipUrlSync: true });
    if (!opts.skipUrlSync && window.SAMBAS_ROUTER?.syncPath) {
      const slug = state.a && state.b ? `/${state.mode}/${encodeURIComponent(state.a)}-vs-${encodeURIComponent(state.b)}` : "";
      window.SAMBAS_ROUTER.syncPath(`/comparar${slug}`, {
        replace: Boolean(opts.replace),
        title: "Comparador Cara a Cara · passarela.",
        desc: "Compare escolas de samba e integrantes lado a lado: títulos, quesitos, médias e confronto direto.",
      });
    }
    window.scrollTo({ top: 0, behavior: "smooth" });
  }

  function buildSchoolEntity(sc) {
    if (!sc) return null;
    const hist = sc.records.filter((r) => !r.is2027);
    const qAvg = {};
    for (const q of QUESITOS) {
      let sum = 0, cnt = 0;
      for (const r of hist) {
        const v = r.notas_quesitos?.[q.key];
        if (v != null) { sum += Number(v); cnt += 1; }
      }
      qAvg[q.key] = cnt ? sum / cnt : null;
    }
    return {
      id: sc.slug,
      name: sc.name,
      sub: `${sc.minYear}–${sc.maxYear}`,
      color: sc.theme?.primary || "#c8102e",
      titlesGE: sc.titlesGE,
      titlesAll: sc.titles,
      podiums: sc.podiums,
      parades: sc.histCount,
      avgScore: sc.avgScore,
      avgDelta: sc.avgDelta,
      winRate: sc.histCount ? (100 * sc.titlesGE) / sc.histCount : 0,
      qAvg,
      records: hist,
    };
  }

  function buildPersonEntity(p, prof) {
    if (!p) return null;
    const hist = p.records.map((x) => x.rec).filter((r) => !r.is2027);
    const qAvg = {};
    for (const q of QUESITOS) {
      let sum = 0, cnt = 0;
      for (const r of hist) {
        const v = r.notas_quesitos?.[q.key];
        if (v != null) { sum += Number(v); cnt += 1; }
      }
      qAvg[q.key] = cnt ? sum / cnt : null;
    }
    const theme = prof.getSchoolTheme(p.currentSchoolSlug, p.currentSchoolName);
    return {
      id: prof.personKeyToSlug(p.key),
      key: p.key,
      name: p.name,
      sub: `${p.currentSchoolName} · ${p.latestYear}`,
      color: theme?.primary || "#0f766e",
      titlesGE: p.titlesGE,
      titlesAll: p.titles,
      podiums: p.podiums,
      parades: p.histCount,
      avgScore: p.avgScore,
      avgDelta: p.avgDelta,
      winRate: p.histCount ? (100 * p.titlesGE) / p.histCount : 0,
      qAvg,
      records: hist,
      rawPerson: p,
    };
  }

  function computeHeadToHead(entA, entB) {
    const mapB = new Map();
    for (const r of entB.records) {
      if (r.posicao != null) {
        const k = `${r.year}|${r.grupo}`;
        if (!mapB.has(k)) mapB.set(k, r);
      }
    }
    let winsA = 0, winsB = 0, ties = 0;
    const clashes = [];
    for (const ra of entA.records) {
      if (ra.posicao == null) continue;
      const rb = mapB.get(`${ra.year}|${ra.grupo}`);
      if (!rb) continue;
      if (ra.posicao < rb.posicao) winsA += 1;
      else if (rb.posicao < ra.posicao) winsB += 1;
      else ties += 1;
      clashes.push({
        year: ra.year,
        grupo: ra.grupo,
        posA: ra.posicao,
        posB: rb.posicao,
        scA: ra.school,
        scB: rb.school,
      });
    }
    clashes.sort((a, b) => b.year - a.year);
    return { winsA, winsB, ties, total: clashes.length, clashes };
  }

  function renderInto(targetEl) {
    const container = targetEl || document.getElementById("rkCompareWrap") || document.getElementById("tab-compare");
    if (!container) return;
    const prof = window.SAMBAS_PROFILES;
    if (!prof?.buildIndex) return;
    const idx = prof.buildIndex();

    const schoolsList = Array.from(idx.schoolsMap.values()).sort((a, b) => b.titlesGE - a.titlesGE || b.histCount - a.histCount);
    const peopleList = Array.from(idx.peopleMap.values())
      .filter((p) => p.histCount >= 2)
      .sort((a, b) => b.titlesGE - a.titlesGE || b.podiums - a.podiums || b.histCount - a.histCount)
      .slice(0, 350);

    let entA = null, entB = null;
    if (state.mode === "school") {
      const scA = idx.schoolsMap.get(state.a) || schoolsList[0];
      const scB = idx.schoolsMap.get(state.b) || schoolsList[1];
      if (scA) state.a = scA.slug;
      if (scB) state.b = scB.slug;
      entA = buildSchoolEntity(scA);
      entB = buildSchoolEntity(scB);
    } else {
      const findPerson = (slugOrKey) =>
        idx.peopleMap.get(slugOrKey) ||
        idx.peopleMap.get(slugOrKey.replace(/-/g, " ")) ||
        peopleList.find((p) => prof.personKeyToSlug(p.key) === slugOrKey);
      const pA = findPerson(state.a) || peopleList[0];
      const pB = findPerson(state.b) || peopleList[1];
      if (pA) state.a = prof.personKeyToSlug(pA.key);
      if (pB) state.b = prof.personKeyToSlug(pB.key);
      entA = buildPersonEntity(pA, prof);
      entB = buildPersonEntity(pB, prof);
    }

    const h2h = entA && entB ? computeHeadToHead(entA, entB) : { winsA: 0, winsB: 0, ties: 0, total: 0, clashes: [] };
    const optionsHtml = (selectedId) =>
      state.mode === "school"
        ? schoolsList.map((s) => `<option value="${esc(s.slug)}" ${s.slug === selectedId ? "selected" : ""}>${esc(s.name)} (${s.titlesGE} GE · ${s.histCount}d)</option>`).join("")
        : peopleList.map((p) => {
            const sl = prof.personKeyToSlug(p.key);
            return `<option value="${esc(sl)}" ${sl === selectedId ? "selected" : ""}>${esc(p.name)} (${p.titlesGE} GE · ${p.histCount}d)</option>`;
          }).join("");

    const kpiRows = entA && entB ? [
      { label: "Títulos (Grupo Especial)", va: entA.titlesGE, vb: entB.titlesGE, fmt: (v) => String(v) },
      { label: "Pódios (Top 3)", va: entA.podiums, vb: entB.podiums, fmt: (v) => String(v) },
      { label: "Desfiles Históricos", va: entA.parades, vb: entB.parades, fmt: (v) => String(v) },
      { label: "Taxa de Vitória (GE)", va: entA.winRate, vb: entB.winRate, fmt: (v) => `${fmtDec(v, 1)}%` },
      { label: "Score Médio (0–100)", va: entA.avgScore, vb: entB.avgScore, fmt: (v) => fmtDec(v, 1) },
      { label: "Delta WAR Médio", va: entA.avgDelta, vb: entB.avgDelta, fmt: (v) => v == null ? "—" : `${v >= 0 ? "+" : ""}${fmtDec(v, 1)}` },
    ] : [];

    const sharePath = `/comparar/${state.mode}/${encodeURIComponent(state.a)}-vs-${encodeURIComponent(state.b)}`;

    container.innerHTML = `
      <article class="data-panel pad-panel" style="margin-bottom:16px;">
        <header class="panel-header" style="margin-bottom:12px;">
          <div>
            <h1>Comparador Cara a Cara</h1>
            <p class="panel-desc">Coloque duas escolas ou dois integrantes lado a lado com confronto direto e médias por quesito.</p>
          </div>
          <div style="display:flex;gap:8px;flex-wrap:wrap;">
            <button type="button" class="btn-secondary btn-sm btn-copy-link" data-copy-link="${esc(sharePath)}">Copiar link do duelo</button>
            <button type="button" class="btn-primary btn-sm" id="btnCompareShareCard">Gerar card PNG</button>
          </div>
        </header>

        <div class="rk-mode-bar" style="margin-bottom:12px;">
          <button type="button" class="rk-mode-pill ${state.mode === "school" ? "active" : ""}" data-cmp-mode="school">Escola × Escola</button>
          <button type="button" class="rk-mode-pill ${state.mode === "person" ? "active" : ""}" data-cmp-mode="person">Integrante × Integrante</button>
        </div>

        <div class="rk-period-pills" style="margin-bottom:14px;">
          ${PRESETS.map((pr, idx) => `<button type="button" class="rk-period-pill" data-cmp-preset="${idx}">${esc(pr.label)}</button>`).join("")}
        </div>

        <div style="display:grid;grid-template-columns:1fr auto 1fr;gap:12px;align-items:end;">
          <div class="filter-field">
            <label for="cmpSelectA">Lado A</label>
            <select id="cmpSelectA">${optionsHtml(state.a)}</select>
          </div>
          <div style="font-weight:800;font-size:1.1rem;padding-bottom:8px;color:var(--ink-muted);">×</div>
          <div class="filter-field">
            <label for="cmpSelectB">Lado B</label>
            <select id="cmpSelectB">${optionsHtml(state.b)}</select>
          </div>
        </div>
      </article>

      ${entA && entB ? `
        <div class="cmp-duel-banner">
          <div class="cmp-side" style="border-left:5px solid ${entA.color};">
            <h2>${esc(entA.name)}</h2>
            <p>${esc(entA.sub)}</p>
          </div>
          <div class="cmp-h2h-center">
            <span class="cmp-h2h-kicker">Confronto Direto (${h2h.total} anos juntos)</span>
            <div class="cmp-h2h-score">
              <strong>${h2h.winsA}</strong>
              <span>×</span>
              <strong>${h2h.winsB}</strong>
            </div>
            ${h2h.ties ? `<small>${h2h.ties} empate(s)</small>` : ""}
          </div>
          <div class="cmp-side is-right" style="border-right:5px solid ${entB.color};">
            <h2>${esc(entB.name)}</h2>
            <p>${esc(entB.sub)}</p>
          </div>
        </div>

        <div class="rk-charts-grid" style="margin-top:16px;">
          <article class="data-panel pad-panel">
            <h2>Comparativo Geral</h2>
            <div class="cmp-kpi-list">
              ${kpiRows.map((row) => {
                const aWin = row.va != null && row.vb != null && row.va > row.vb;
                const bWin = row.va != null && row.vb != null && row.vb > row.va;
                return `<div class="cmp-kpi-row">
                  <strong class="${aWin ? "is-winner" : ""}">${row.fmt(row.va)}</strong>
                  <span>${esc(row.label)}</span>
                  <strong class="${bWin ? "is-winner" : ""}">${row.fmt(row.vb)}</strong>
                </div>`;
              }).join("")}
            </div>
          </article>

          <article class="data-panel pad-panel">
            <h2>Média Histórica por Quesito</h2>
            <div class="cmp-quesitos-bars">
              ${QUESITOS.map((q) => {
                const va = entA.qAvg[q.key];
                const vb = entB.qAvg[q.key];
                const pctA = va != null ? Math.max(0, Math.min(100, (va - 9.0) * 100)) : 0;
                const pctB = vb != null ? Math.max(0, Math.min(100, (vb - 9.0) * 100)) : 0;
                return `<div class="cmp-q-row">
                  <span class="cmp-q-val">${va != null ? fmtDec(va, 2) : "—"}</span>
                  <div class="cmp-q-track-left"><div style="width:${pctA.toFixed(1)}%;background:${entA.color};"></div></div>
                  <span class="cmp-q-label">${q.label}</span>
                  <div class="cmp-q-track-right"><div style="width:${pctB.toFixed(1)}%;background:${entB.color};"></div></div>
                  <span class="cmp-q-val">${vb != null ? fmtDec(vb, 2) : "—"}</span>
                </div>`;
              }).join("")}
            </div>
          </article>
        </div>

        <article class="data-panel" style="margin-top:16px;">
          <header class="panel-header">
            <div>
              <h2>Últimos Confrontos Diretos (${h2h.total})</h2>
              <p class="panel-desc">Anos em que ambos competiram na mesma divisão.</p>
            </div>
          </header>
          <div class="table-scroll">
            <table class="freq-table">
              <thead>
                <tr>
                  <th class="col-num">Ano</th>
                  <th>Divisão</th>
                  <th class="col-num">${esc(entA.name)}</th>
                  <th class="col-num">${esc(entB.name)}</th>
                  <th>Vencedor</th>
                </tr>
              </thead>
              <tbody>
                ${h2h.clashes.slice(0, 20).map((c) => {
                  const win = c.posA < c.posB ? entA.name : c.posB < c.posA ? entB.name : "Empate";
                  return `<tr>
                    <td class="col-num"><button type="button" class="btn-link" data-open-season="${c.year}">${c.year}</button></td>
                    <td>${esc(c.grupo)}</td>
                    <td class="col-num"><strong>${c.posA}º</strong></td>
                    <td class="col-num"><strong>${c.posB}º</strong></td>
                    <td>${esc(win)}</td>
                  </tr>`;
                }).join("") || '<tr><td colspan="5" class="empty-cell">Sem confrontos na mesma divisão e ano.</td></tr>'}
              </tbody>
            </table>
          </div>
        </article>
      ` : ""}
    `;

    container.querySelectorAll("[data-cmp-mode]").forEach((btn) => {
      btn.addEventListener("click", () => {
        const m = btn.dataset.cmpMode;
        if (m === "school") openCompare("school", "portela", "estacao-primeira-de-mangueira");
        else openCompare("person", "wander-pires", "neguinho-da-beija-flor");
      });
    });
    container.querySelectorAll("[data-cmp-preset]").forEach((btn) => {
      btn.addEventListener("click", () => {
        const pr = PRESETS[Number(btn.dataset.cmpPreset)];
        if (pr) openCompare(pr.mode, pr.a, pr.b);
      });
    });
    container.querySelector("#cmpSelectA")?.addEventListener("change", (e) => {
      openCompare(state.mode, e.target.value, state.b);
    });
    container.querySelector("#cmpSelectB")?.addEventListener("change", (e) => {
      openCompare(state.mode, state.a, e.target.value);
    });
    container.querySelector("#btnCompareShareCard")?.addEventListener("click", () => {
      if (entA && entB && window.SAMBAS_SHARECARD?.downloadCompareCard) {
        window.SAMBAS_SHARECARD.downloadCompareCard(entA, entB, h2h);
      }
    });
  }

  window.SAMBAS_COMPARE = {
    openCompare,
    renderInto,
    renderTab: () => renderInto(),
  };
})();
