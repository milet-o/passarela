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

  const CATEGORY_DEFS = [
    { key: "school", label: "Escolas", defaultA: "portela", defaultB: "estacao-primeira-de-mangueira" },
    { key: "interprete", label: "Intérpretes", defaultA: "neguinho-da-beija-flor", defaultB: "wander-pires" },
    { key: "carnavalesco", label: "Carnavalescos", defaultA: "joaosinho-trinta", defaultB: "rosa-magalhaes" },
    { key: "direcao_bateria", label: "Mestres de Bateria", defaultA: "cica", defaultB: "casagrande" },
    { key: "casal_mspb", label: "1º Casal MS/PB", defaultA: "selminha-sorriso", defaultB: "squel-jorgea" },
    { key: "presidente", label: "Presidentes", defaultA: "farid-abrahao-david", defaultB: "fernando-horta" },
  ];

  const PRESETS_BY_CAT = {
    school: [
      { label: "Portela × Mangueira", a: "portela", b: "estacao-primeira-de-mangueira" },
      { label: "Viradouro × Beija-Flor", a: "unidos-do-viradouro", b: "beija-flor-de-nilopolis" },
      { label: "Salgueiro × Imperatriz", a: "academicos-do-salgueiro", b: "imperatriz-leopoldinense" },
    ],
    interprete: [
      { label: "Neguinho × Wander Pires", a: "neguinho-da-beija-flor", b: "wander-pires" },
      { label: "Jamelão × Dominguinhos", a: "jamelao", b: "dominguinhos-do-estacio" },
      { label: "Tinga × Ito Melodia", a: "tinga", b: "ito-melodia" },
    ],
    carnavalesco: [
      { label: "Joãosinho Trinta × Rosa Magalhães", a: "joaosinho-trinta", b: "rosa-magalhaes" },
      { label: "Paulo Barros × Renato Lage", a: "paulo-barros", b: "renato-lage" },
      { label: "Leandro Vieira × Tarcísio Zanon", a: "leandro-vieira", b: "tarcisio-zanon" },
    ],
    direcao_bateria: [
      { label: "Ciça × Casagrande", a: "cica", b: "casagrande" },
      { label: "Louro × Paulinho Botelho", a: "louro", b: "paulinho-botelho" },
      { label: "Fafá × Nilo Sérgio", a: "fafa", b: "nilo-sergio" },
    ],
    casal_mspb: [
      { label: "Selminha Sorriso × Squel Jorgea", a: "selminha-sorriso", b: "squel-jorgea" },
      { label: "Claudinho × Sidcley Santos", a: "claudinho", b: "sidcley-santos" },
      { label: "Marcella Alves × Rute Alves", a: "marcella-alves", b: "rute-alves" },
    ],
    presidente: [
      { label: "Farid Abrahão × Fernando Horta", a: "farid-abrahao-david", b: "fernando-horta" },
      { label: "Anísio Abrahão × Nelson Abrahão", a: "anisio-abrahao-david", b: "nelson-abrahao-david" },
    ],
  };

  const state = {
    category: "school", // school | interprete | carnavalesco | direcao_bateria | casal_mspb | presidente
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

  function normSearch(s) {
    return String(s || "")
      .normalize("NFD")
      .replace(/[\u0300-\u036f]/g, "")
      .toLowerCase()
      .trim();
  }

  function fmtDec(v, d = 1) {
    return v == null ? "—" : Number(v).toFixed(d).replace(".", ",");
  }

  function openCompare(modeOrCat = "school", a = "", b = "", opts = {}) {
    const prof = window.SAMBAS_PROFILES;
    let cat = modeOrCat;
    if (cat === "person" || cat === "pessoa") {
      cat = "interprete";
      if (a && prof?.buildIndex) {
        const idx = prof.buildIndex();
        const findP = (sl) =>
          idx.peopleMap.get(sl) ||
          idx.peopleMap.get(sl.replace(/-/g, " ")) ||
          Array.from(idx.peopleMap.values()).find((p) => prof.personKeyToSlug(p.key) === sl);
        const pObj = findP(a);
        if (pObj?.primaryRoleKey && CATEGORY_DEFS.some((c) => c.key === pObj.primaryRoleKey)) {
          cat = pObj.primaryRoleKey;
        }
      }
    } else if (cat === "escola") {
      cat = "school";
    }
    const catDef = CATEGORY_DEFS.find((c) => c.key === cat) || CATEGORY_DEFS[0];
    state.category = catDef.key;
    state.a = a || catDef.defaultA;
    state.b = b || catDef.defaultB;

    window.SAMBAS_RANKINGS?.setMode?.("comparar");
    window.SAMBAS_APP?.switchTab("rankings", { skipUrlSync: true });
    if (!opts.skipUrlSync && window.SAMBAS_ROUTER?.syncPath) {
      const urlMode = state.category === "school" ? "escola" : "pessoa";
      const slug = state.a && state.b ? `/${urlMode}/${encodeURIComponent(state.a)}-vs-${encodeURIComponent(state.b)}` : "";
      window.SAMBAS_ROUTER.syncPath(`/comparar${slug}`, {
        replace: Boolean(opts.replace),
        title: "Comparador Cara a Cara · passarela.",
        desc: "Compare escolas de samba e integrantes da mesma função lado a lado.",
      });
    }
    if (opts.scrollTop) {
      window.scrollTo({ top: 0, behavior: "smooth" });
    }
  }

  function buildSchoolEntity(sc, prof) {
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
      avatarHtml: prof.renderClubCrestSvg(sc.theme, 52, sc.slug, sc.name),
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
      avatarHtml: prof.renderPersonAvatarHtml(p.key, p.name, theme, "md"),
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

    let candidates = [];
    let entA = null, entB = null;

    if (state.category === "school") {
      const schoolsList = Array.from(idx.schoolsMap.values())
        .sort((a, b) => b.titlesGE - a.titlesGE || b.podiums - a.podiums || b.histCount - a.histCount);
      candidates = schoolsList.map((s) => ({
        id: s.slug,
        name: s.name,
        meta: `${s.titlesGE} GE · ${s.histCount} desfiles`,
        color: s.theme?.primary || "#c8102e",
        searchHay: normSearch(s.name),
      }));
      const scA = idx.schoolsMap.get(state.a) || schoolsList[0];
      const scB = idx.schoolsMap.get(state.b) || schoolsList[1];
      if (scA) state.a = scA.slug;
      if (scB) state.b = scB.slug;
      entA = buildSchoolEntity(scA, prof);
      entB = buildSchoolEntity(scB, prof);
    } else {
      const peopleList = Array.from(idx.peopleMap.values())
        .filter((p) => p.histCount >= 1 && (p.rolesCount.has(state.category) || p.primaryRoleKey === state.category))
        .sort((a, b) => b.titlesGE - a.titlesGE || b.podiums - a.podiums || b.histCount - a.histCount);
      candidates = peopleList.map((p) => {
        const th = prof.getSchoolTheme(p.currentSchoolSlug, p.currentSchoolName);
        return {
          id: prof.personKeyToSlug(p.key),
          name: p.name,
          meta: `${p.titlesGE} GE · ${p.histCount}d · ${p.currentSchoolName}`,
          color: th?.primary || "#0f766e",
          searchHay: normSearch(`${p.name} ${p.currentSchoolName}`),
        };
      });
      const findPerson = (slugOrKey) =>
        peopleList.find((p) => prof.personKeyToSlug(p.key) === slugOrKey || p.key === slugOrKey.replace(/-/g, " "));
      const pA = findPerson(state.a) || peopleList[0];
      const pB = findPerson(state.b) || peopleList[1];
      if (pA) state.a = prof.personKeyToSlug(pA.key);
      if (pB) state.b = prof.personKeyToSlug(pB.key);
      entA = buildPersonEntity(pA, prof);
      entB = buildPersonEntity(pB, prof);
    }

    const h2h = entA && entB ? computeHeadToHead(entA, entB) : { winsA: 0, winsB: 0, ties: 0, total: 0, clashes: [] };
    const presets = PRESETS_BY_CAT[state.category] || [];
    const catLabel = CATEGORY_DEFS.find((c) => c.key === state.category)?.label || "Escolas";
    const urlMode = state.category === "school" ? "escola" : "pessoa";
    const sharePath = `/comparar/${urlMode}/${encodeURIComponent(state.a)}-vs-${encodeURIComponent(state.b)}`;

    const kpiRows = entA && entB ? [
      { label: "Títulos (Grupo Especial)", va: entA.titlesGE, vb: entB.titlesGE, fmt: (v) => String(v) },
      { label: "Pódios (Top 3)", va: entA.podiums, vb: entB.podiums, fmt: (v) => String(v) },
      { label: "Desfiles Históricos", va: entA.parades, vb: entB.parades, fmt: (v) => String(v) },
      { label: "Taxa de Vitória (GE)", va: entA.winRate, vb: entB.winRate, fmt: (v) => `${fmtDec(v, 1)}%` },
      { label: "Score Médio (0–100)", va: entA.avgScore, vb: entB.avgScore, fmt: (v) => fmtDec(v, 1) },
      { label: "Delta WAR Médio", va: entA.avgDelta, vb: entB.avgDelta, fmt: (v) => v == null ? "—" : `${v >= 0 ? "+" : ""}${fmtDec(v, 1)}` },
    ] : [];

    container.innerHTML = `
      <article class="data-panel pad-panel cmp-controls-panel" style="margin-bottom:16px;">
        <header class="panel-header" style="margin-bottom:12px;">
          <div>
            <h2>Comparador Cara a Cara · ${esc(catLabel)}</h2>
            <p class="panel-desc">Comparação estrita entre ${esc(catLabel.toLowerCase())} da mesma função, com busca instantânea.</p>
          </div>
          <div style="display:flex;gap:8px;flex-wrap:wrap;">
            <button type="button" class="btn-secondary btn-sm btn-copy-link" data-copy-link="${esc(sharePath)}">Copiar link do duelo</button>
            <button type="button" class="btn-primary btn-sm" id="btnCompareShareCard">Gerar card PNG</button>
          </div>
        </header>

        <div class="sub-tabs" style="margin-bottom:12px;" role="tablist" aria-label="Categoria do comparador">
          ${CATEGORY_DEFS.map((c) => `<button type="button" class="sub-tab ${state.category === c.key ? "active" : ""}" data-cmp-cat="${c.key}">${esc(c.label)}</button>`).join("")}
        </div>

        ${presets.length ? `
          <div class="tem-lens-pills" style="margin-bottom:14px;">
            ${presets.map((pr, idx) => `<button type="button" class="tem-lens-btn ${state.a === pr.a && state.b === pr.b ? "active" : ""}" data-cmp-preset="${idx}">${esc(pr.label)}</button>`).join("")}
          </div>
        ` : ""}

        <div class="cmp-pickers-grid">
          <div class="filter-field cmp-picker-field">
            <label for="cmpSearchA">Lado A (${esc(catLabel)})</label>
            <input type="search" id="cmpSearchA" class="cmp-search-input" value="${esc(entA?.name || "")}" placeholder="Digite para buscar…" autocomplete="off">
            <div id="cmpDropA" class="cmp-search-dropdown hidden"></div>
          </div>
          <div class="cmp-pickers-vs">×</div>
          <div class="filter-field cmp-picker-field">
            <label for="cmpSearchB">Lado B (${esc(catLabel)})</label>
            <input type="search" id="cmpSearchB" class="cmp-search-input" value="${esc(entB?.name || "")}" placeholder="Digite para buscar…" autocomplete="off">
            <div id="cmpDropB" class="cmp-search-dropdown hidden"></div>
          </div>
        </div>
      </article>

      ${entA && entB ? `
        <div class="cmp-duel-banner">
          <div class="cmp-side" style="border-left:4px solid ${entA.color};">
            <div class="cmp-side-inner">
              ${entA.avatarHtml}
              <div>
                <h2>${esc(entA.name)}</h2>
                <p>${esc(entA.sub)}</p>
              </div>
            </div>
          </div>
          <div class="cmp-h2h-center">
            <span class="cmp-h2h-kicker">Confronto direto · ${h2h.total} anos juntos</span>
            <div class="cmp-h2h-score">
              <strong style="color:${entA.color};">${h2h.winsA}</strong>
              <span class="cmp-h2h-sep">×</span>
              <strong style="color:${entB.color};">${h2h.winsB}</strong>
            </div>
            ${h2h.ties ? `<small>${h2h.ties} empate(s)</small>` : "<small>Na mesma divisão e ano</small>"}
          </div>
          <div class="cmp-side is-right" style="border-right:4px solid ${entB.color};">
            <div class="cmp-side-inner is-right">
              <div>
                <h2>${esc(entB.name)}</h2>
                <p>${esc(entB.sub)}</p>
              </div>
              ${entB.avatarHtml}
            </div>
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

    const bindPicker = (inputId, dropId, side) => {
      const inp = container.querySelector(inputId);
      const drop = container.querySelector(dropId);
      if (!inp || !drop) return;

      const renderDrop = (q) => {
        const qn = normSearch(q);
        const list = (qn ? candidates.filter((c) => c.searchHay.includes(qn)) : candidates).slice(0, 6);
        if (!list.length) {
          drop.innerHTML = '<div class="cmp-drop-empty">Nenhum resultado encontrado.</div>';
        } else {
          drop.innerHTML = list.map((c) => `
            <button type="button" class="cmp-drop-item" data-cmp-pick="${esc(c.id)}">
              <span class="cmp-drop-dot" style="background:${c.color};"></span>
              <span class="cmp-drop-name">${esc(c.name)}</span>
              <span class="cmp-drop-meta">${esc(c.meta)}</span>
            </button>
          `).join("");
        }
        drop.classList.remove("hidden");
      };

      inp.addEventListener("focus", () => {
        inp.select();
        renderDrop("");
      });
      inp.addEventListener("input", () => renderDrop(inp.value));
      drop.addEventListener("click", (e) => {
        const item = e.target.closest("[data-cmp-pick]");
        if (!item) return;
        const pickedId = item.dataset.cmpPick;
        drop.classList.add("hidden");
        if (side === "a") openCompare(state.category, pickedId, state.b);
        else openCompare(state.category, state.a, pickedId);
      });
      document.addEventListener("click", (e) => {
        if (!e.target.closest(`#${inp.id}`) && !e.target.closest(`#${drop.id}`)) {
          drop.classList.add("hidden");
        }
      });
    };

    bindPicker("#cmpSearchA", "#cmpDropA", "a");
    bindPicker("#cmpSearchB", "#cmpDropB", "b");

    container.querySelectorAll("[data-cmp-cat]").forEach((btn) => {
      btn.addEventListener("click", () => {
        const cat = CATEGORY_DEFS.find((c) => c.key === btn.dataset.cmpCat);
        if (cat) openCompare(cat.key, cat.defaultA, cat.defaultB);
      });
    });
    container.querySelectorAll("[data-cmp-preset]").forEach((btn) => {
      btn.addEventListener("click", () => {
        const pr = presets[Number(btn.dataset.cmpPreset)];
        if (pr) openCompare(state.category, pr.a, pr.b);
      });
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
