(() => {
  "use strict";

  const parState = {
    tab: "inicio",
    year: 2026,
    blocoFilter: "ALL",
    elencoBoi: "ALL",
    elencoItem: "ALL",
    elencoQuery: "",
    toadaSub: "acervo", // acervo | lexical
    toadaBoi: "ALL",
    toadaCat: "ALL",
    toadaQuery: "",
    toadaPage: 1,
    toadaPageSize: 30,
    expandedToadaId: null,
    temasQuery: "",
    letrasMap: null,
    letrasLoading: false,
  };

  const ITEM_LABELS = {
    presidente: "Presidência",
    apresentador: "Apresentador",
    levantador: "Levantador de Toadas",
    batucada_marujada: "Batucada / Marujada",
    porta_estandarte: "Porta-Estandarte",
    amo_do_boi: "Amo do Boi",
    sinhazinha: "Sinhazinha da Fazenda",
    rainha_folclore: "Rainha do Folclore",
    cunha_poranga: "Cunhã-Poranga",
    evolucao_boi: "Boi-Bumbá (Evolução)",
    paje: "Pajé",
  };

  const TOADA_CAT_LABELS = {
    toada_geral: "Toada Geral",
    cunha_poranga: "Cunhã-Poranga",
    paje_ritual: "Pajé / Ritual",
    sinhazinha: "Sinhazinha",
    rainha_folclore: "Rainha do Folclore",
    porta_estandarte: "Porta-Estandarte",
    lenda_amazonica: "Lenda Amazônica",
    tribos_tuxauas: "Tribos / Tuxauas",
    galera: "Galera",
    evolucao_boi: "Evolução / Vaqueirada",
    figura_tipica: "Figura Típica",
  };

  const GRAN_LABELS = {
    "21_itens_3_noites": "21 itens × 3 noites",
    apenas_noites: "Placar por noite",
    apenas_total: "Placar total",
    apenas_campeao: "Campeão e tema",
    sem_disputa: "Sem disputa",
  };

  const SEM_LABELS = {
    floresta: "Floresta & Natureza",
    indigena: "Indígena & Ritual",
    encantaria: "Encantaria & Lendas",
    festa: "Festa & Galera",
    orgulho: "Orgulho do Boi",
    resistencia: "Resistência & Luta",
  };

  const esc = (s) =>
    String(s == null ? "" : s)
      .replace(/&/g, "&amp;")
      .replace(/</g, "&lt;")
      .replace(/>/g, "&gt;")
      .replace(/"/g, "&quot;")
      .replace(/'/g, "&#39;");

  const norm = (s) =>
    String(s || "")
      .toLowerCase()
      .normalize("NFD")
      .replace(/[\u0300-\u036f]/g, "");

  const fmtDec = (v, d = 1) =>
    v == null || Number.isNaN(Number(v))
      ? "—"
      : Number(v).toLocaleString("pt-BR", { minimumFractionDigits: d, maximumFractionDigits: d });

  const fmtNum = (n) => Number(n || 0).toLocaleString("pt-BR");

  const getDb = () => window.PASSARELA_PARINTINS_DB || null;
  const getToadasDb = () => window.PASSARELA_PARINTINS_TOADAS || null;
  const getElencoDb = () => window.PASSARELA_PARINTINS_ELENCO || null;

  function boiBadge(boi) {
    if (boi === "garantido") return '<span class="par-badge par-badge-gar">Garantido</span>';
    if (boi === "caprichoso") return '<span class="par-badge par-badge-cap">Caprichoso</span>';
    if (boi === "empate") return '<span class="par-badge">Empate</span>';
    if (boi === "controverso") return '<span class="par-badge">Controverso</span>';
    if (boi === "sem_disputa") return '<span class="par-badge">Sem disputa</span>';
    return '<span class="par-badge">—</span>';
  }

  function ensureLetrasLoaded() {
    if (parState.letrasMap) return Promise.resolve(parState.letrasMap);
    if (parState.letrasLoading) return Promise.resolve(null);
    parState.letrasLoading = true;
    return fetch("/data/parintins/toadas_letras.json?v=20261230a")
      .then((r) => (r.ok ? r.json() : null))
      .then((map) => {
        parState.letrasMap = map || {};
        parState.letrasLoading = false;
        return parState.letrasMap;
      })
      .catch(() => {
        parState.letrasLoading = false;
        return null;
      });
  }

  function renderInicio(root) {
    const db = getDb();
    const toadasDb = getToadasDb();
    const elencoDb = getElencoDb();
    const eds = db?.edicoes || [];
    const placar = db?.meta?.placar_historico || {};
    const gWins = placar.garantido || 29;
    const cWins = placar.caprichoso || 26;
    const ties = placar.empate || 1;
    const totalBar = Math.max(1, gWins + cWins + ties);
    const gPct = (gWins / totalBar) * 100;
    const tPct = (ties / totalBar) * 100;
    const cPct = (cWins / totalBar) * 100;

    const latest = eds.slice().sort((a, b) => b.ano - a.ano)[0];
    const recentRows = eds
      .filter((e) => e.ano >= 2015)
      .sort((a, b) => b.ano - a.ano)
      .map((e) => {
        const gp = e.bois?.garantido?.pontos_total;
        const cp = e.bois?.caprichoso?.pontos_total;
        const margin = e.margem_pontos != null ? `${fmtDec(e.margem_pontos, 1)} pt` : "—";
        return `<tr style="cursor:pointer;" data-par-open-year="${e.ano}">
          <td class="col-rank"><strong>${e.ano}</strong></td>
          <td>${boiBadge(e.campeao)}</td>
          <td class="col-num">${gp != null ? fmtDec(gp, 1) : "—"}</td>
          <td class="col-num">${cp != null ? fmtDec(cp, 1) : "—"}</td>
          <td class="col-num">${margin}</td>
          <td><span class="par-badge">${esc(GRAN_LABELS[e.granularidade_notas] || e.granularidade_notas)}</span></td>
        </tr>`;
      })
      .join("");

    const themesBoth = eds.filter((e) => e.bois?.garantido?.tema && e.bois?.caprichoso?.tema).length;

    root.innerHTML = `
      <section class="front-mast">
        <div>
          <h1 class="front-headline">O duelo do Bumbódromo em números, toadas e 21 itens.</h1>
          <p class="front-deck">De 1966 a 2026: ${eds.length} edições catalogadas entre Boi Garantido e Boi Caprichoso, temas e subtemas, elencos históricos dos itens individuais e ${fmtNum(toadasDb?.meta?.total_toadas || 0)} toadas com letra.</p>
        </div>
      </section>

      <section class="front-lead-grid">
        <article class="front-spotlight">
          <div>
            <div class="front-spotlight-head">
              <span class="front-spotlight-model">Placar Histórico (1966–2026)</span>
              <span class="pct-sub" style="margin-left:0;">Wikipédia / Imprensa</span>
            </div>
            <div class="par-duel-bar-wrap">
              <div class="par-duel-numbers">
                <div class="par-duel-side">
                  <span style="display:inline-flex;align-items:center;gap:6px;font-size:0.82rem;color:var(--ink-muted);font-weight:600;"><img src="assets/logos/parintins/garantido.svg" alt="" width="22" height="22" style="border-radius:50%;flex-shrink:0;">Boi Garantido</span>
                  <span class="par-duel-score is-gar">${gWins}</span>
                </div>
                <div style="text-align:center;font-size:0.78rem;color:var(--ink-faint);font-family:var(--font-mono);">${ties} empate<br>2 controversos</div>
                <div class="par-duel-side is-right">
                  <span style="display:inline-flex;align-items:center;gap:6px;font-size:0.82rem;color:var(--ink-muted);font-weight:600;">Boi Caprichoso<img src="assets/logos/parintins/caprichoso.svg" alt="" width="22" height="22" style="border-radius:50%;flex-shrink:0;"></span>
                  <span class="par-duel-score is-cap">${cWins}</span>
                </div>
              </div>
              <div class="par-duel-track" role="img" aria-label="Garantido ${gWins} vs Caprichoso ${cWins}">
                <div class="par-duel-fill-gar" style="width:${gPct.toFixed(1)}%"></div>
                <div class="par-duel-fill-tie" style="width:${tPct.toFixed(1)}%"></div>
                <div class="par-duel-fill-cap" style="width:${cPct.toFixed(1)}%"></div>
              </div>
            </div>
            <p class="panel-desc" style="margin-top:8px;">Vitórias incontestes na tabela-verdade histórica. 1967 e 1978 têm contagem divergente entre fontes; 2000 teve empate oficial; 1966, 2020 e 2021 não tiveram disputa de título.</p>
          </div>
          ${latest ? `<div class="par-block-card" style="margin-top:12px;">
            <div style="display:flex;justify-content:space-between;align-items:center;gap:8px;flex-wrap:wrap;margin-bottom:6px;">
              <strong style="font-family:var(--font-serif);">${latest.edicao}º Festival (${latest.ano})</strong>
              ${boiBadge(latest.campeao)}
            </div>
            <div class="par-score-pair"><span>Caprichoso · <em>${esc(latest.bois?.caprichoso?.tema || "")}</em></span><strong style="color:var(--cyan);">${fmtDec(latest.bois?.caprichoso?.pontos_total, 1)}</strong></div>
            <div class="par-score-pair"><span>Garantido · <em>${esc(latest.bois?.garantido?.tema || "")}</em></span><strong style="color:var(--crimson);">${fmtDec(latest.bois?.garantido?.pontos_total, 1)}</strong></div>
          </div>` : ""}
          <div class="front-actions" style="margin-top:14px;">
            <button type="button" class="btn-primary" data-par-goto="apuracoes">Ver Apuração 2026 (21 itens) →</button>
            <button type="button" class="btn-secondary" data-par-goto="toadas">Explorar Toadas</button>
            <button type="button" class="btn-secondary" data-par-goto="elenco">Elenco &amp; Itens</button>
            ${latest ? `<button type="button" class="btn-secondary" data-par-share-year="${latest.ano}">Baixar Card PNG</button>` : ""}
          </div>
        </article>

        <article class="data-panel">
          <header class="panel-header">
            <div>
              <h2>Edições Recentes (2015–2026)</h2>
              <p class="panel-desc">Clique em qualquer edição para abrir notas por noite, itens, temas e elenco.</p>
            </div>
            <button type="button" class="btn-link" data-par-goto="apuracoes">Abrir seletor completo →</button>
          </header>
          <div class="table-scroll">
            <table class="freq-table">
              <thead>
                <tr>
                  <th class="col-rank">Ano</th>
                  <th>Campeão</th>
                  <th class="col-num">Gar.</th>
                  <th class="col-num">Cap.</th>
                  <th class="col-num">Margem</th>
                  <th>Granularidade</th>
                </tr>
              </thead>
              <tbody>${recentRows}</tbody>
            </table>
          </div>
        </article>
      </section>

      <section class="par-kpi-strip" aria-label="Resumo do acervo Parintins">
        <div class="par-kpi-card"><span>Edições catalogadas</span><strong>${eds.length}</strong></div>
        <div class="par-kpi-card"><span>Anos com temas dos 2 bois</span><strong>${themesBoth}</strong></div>
        <div class="par-kpi-card"><span>Registros de elenco</span><strong>${fmtNum(elencoDb?.total_registros || 0)}</strong></div>
        <div class="par-kpi-card"><span>Toadas com letra</span><strong>${fmtNum(toadasDb?.meta?.total_toadas || 0)}</strong></div>
      </section>
    `;
  }

  function renderApuracoes(root) {
    const db = getDb();
    const eds = (db?.edicoes || []).slice().sort((a, b) => b.ano - a.ano);
    const catalog = db?.meta?.catalogo_21_itens || [];
    const cur = eds.find((e) => e.ano === parState.year) || eds[0];
    if (!cur) {
      root.innerHTML = '<article class="data-panel pad-panel"><p>Nenhuma edição encontrada.</p></article>';
      return;
    }

    const quickYears = [2026, 2025, 2024, 2023, 2022, 2019, 2018, 2017, 2015, 2000];
    const g = cur.bois?.garantido || {};
    const c = cur.bois?.caprichoso || {};

    let nightsHtml = "";
    if (g.pontos_noites || c.pontos_noites) {
      nightsHtml = `<div class="par-grid-3" style="margin:14px 0;">
        ${[0, 1, 2].map((i) => {
          const gn = g.pontos_noites?.[i];
          const cn = c.pontos_noites?.[i];
          const win = gn != null && cn != null ? (gn > cn ? "gar" : cn > gn ? "cap" : "tie") : "";
          return `<div class="par-block-card">
            <h4>${i + 1}ª Noite</h4>
            <div class="par-score-pair"><span>Garantido</span><strong class="${win === "gar" ? "par-diff-gar" : ""}">${gn != null ? fmtDec(gn, 1) : "—"}</strong></div>
            <div class="par-score-pair"><span>Caprichoso</span><strong class="${win === "cap" ? "par-diff-cap" : ""}">${cn != null ? fmtDec(cn, 1) : "—"}</strong></div>
          </div>`;
        }).join("")}
      </div>`;
    }

    let blocosHtml = "";
    if (g.blocos && c.blocos) {
      const bNames = { A: "Bloco A · Comum / Musical", B: "Bloco B · Cênico / Coreográfico", C: "Bloco C · Artístico" };
      blocosHtml = `<div class="par-grid-3" style="margin:14px 0;">
        ${["A", "B", "C"].map((b) => {
          const gv = g.blocos[b];
          const cv = c.blocos[b];
          const diff = gv != null && cv != null ? gv - cv : 0;
          return `<div class="par-block-card">
            <h4>${bNames[b]}</h4>
            <div class="par-score-pair"><span>Garantido</span><strong>${fmtDec(gv, 1)}</strong></div>
            <div class="par-score-pair"><span>Caprichoso</span><strong>${fmtDec(cv, 1)}</strong></div>
            <div class="par-score-pair" style="border-top:1px solid var(--border);margin-top:4px;padding-top:4px;"><span>Saldo</span><span class="${diff > 0 ? "par-diff-gar" : diff < 0 ? "par-diff-cap" : ""}">${diff > 0 ? "+" : ""}${fmtDec(diff, 1)}</span></div>
          </div>`;
        }).join("")}
      </div>`;
    }

    let itemsTableHtml = "";
    if (g.notas_itens && c.notas_itens && catalog.length) {
      const filteredCat = parState.blocoFilter === "ALL"
        ? catalog
        : catalog.filter((it) => it.bloco === parState.blocoFilter);
      const rows = filteredCat.map((it) => {
        const gi = g.notas_itens[it.key];
        const ci = c.notas_itens[it.key];
        const gs = gi?.soma_valida;
        const cs = ci?.soma_valida;
        const diff = gs != null && cs != null ? gs - cs : null;
        const fmtNight = (obj, n) => {
          const arr = obj?.noites?.[String(n)]?.notas;
          return arr ? arr.map((x) => fmtDec(x, 1).replace(",0", "")).join("/") : "—";
        };
        return `<tr>
          <td class="col-rank">${it.bloco}</td>
          <td><strong>${esc(it.label)}</strong></td>
          <td class="col-num" style="font-size:0.78rem;color:var(--ink-muted);">${fmtNight(gi, 1)} · ${fmtNight(gi, 2)} · ${fmtNight(gi, 3)}</td>
          <td class="col-num"><strong>${gs != null ? fmtDec(gs, 1) : "—"}</strong></td>
          <td class="col-num" style="font-size:0.78rem;color:var(--ink-muted);">${fmtNight(ci, 1)} · ${fmtNight(ci, 2)} · ${fmtNight(ci, 3)}</td>
          <td class="col-num"><strong>${cs != null ? fmtDec(cs, 1) : "—"}</strong></td>
          <td class="col-num ${diff > 0.01 ? "par-diff-gar" : diff < -0.01 ? "par-diff-cap" : ""}">${diff != null ? (diff > 0 ? "+" : "") + fmtDec(diff, 1) : "—"}</td>
        </tr>`;
      }).join("");

      itemsTableHtml = `<article class="data-panel pad-panel" style="margin-top:16px;">
        <header class="panel-header" style="margin-bottom:12px;">
          <div>
            <h2>Matriz dos 21 Itens Oficiais (${cur.ano})</h2>
            <p class="panel-desc">Notas dos 3 jurados por noite (menor descartada). Soma válida calculada: Garantido <strong>${fmtDec(g.soma_itens_calculada, 1)}</strong> (oficial ${fmtDec(g.pontos_total, 1)}) · Caprichoso <strong>${fmtDec(c.soma_itens_calculada, 1)}</strong> (oficial ${fmtDec(c.pontos_total, 1)}).</p>
          </div>
          <div class="par-chip-row" style="margin-bottom:0;">
            ${["ALL", "A", "B", "C"].map((b) => `<button type="button" class="par-chip ${parState.blocoFilter === b ? "active" : ""}" data-par-bloco="${b}">${b === "ALL" ? "Todos (21)" : "Bloco " + b}</button>`).join("")}
          </div>
        </header>
        <div class="table-scroll">
          <table class="data-table">
            <thead>
              <tr>
                <th class="col-rank">Bl.</th>
                <th>Item</th>
                <th class="col-num">Gar. (N1 · N2 · N3)</th>
                <th class="col-num">Σ Gar.</th>
                <th class="col-num">Cap. (N1 · N2 · N3)</th>
                <th class="col-num">Σ Cap.</th>
                <th class="col-num">Saldo (G−C)</th>
              </tr>
            </thead>
            <tbody>${rows}</tbody>
          </table>
        </div>
      </article>`;
    }

    // Elenco side-by-side for this edition
    const elencoKeys = Array.from(new Set([...Object.keys(g.elenco || {}), ...Object.keys(c.elenco || {})]));
    const elencoHtml = elencoKeys.length
      ? `<article class="data-panel pad-panel" style="margin-top:16px;">
          <h2 style="margin-top:0;">Elenco Registrado em ${cur.ano}</h2>
          <div class="table-scroll">
            <table class="data-table">
              <thead><tr><th>Item / Cargo</th><th>Garantido</th><th>Caprichoso</th></tr></thead>
              <tbody>
                ${elencoKeys.map((k) => `<tr>
                  <td><strong>${esc(ITEM_LABELS[k] || k)}</strong></td>
                  <td>${esc((g.elenco?.[k] || []).join(", ") || "—")}</td>
                  <td>${esc((c.elenco?.[k] || []).join(", ") || "—")}</td>
                </tr>`).join("")}
              </tbody>
            </table>
          </div>
        </article>`
      : "";

    root.innerHTML = `
      <article class="data-panel pad-panel">
        <header class="panel-header" style="margin-bottom:12px;">
          <div>
            <h1>Apuração &amp; 21 Itens — Festival de Parintins ${cur.ano}</h1>
            <p class="panel-desc">${cur.edicao ? cur.edicao + "ª edição · " : ""}Granularidade disponível: <span class="par-badge">${esc(GRAN_LABELS[cur.granularidade_notas] || cur.granularidade_notas)}</span></p>
          </div>
          <div class="par-controls-row" style="margin-bottom:0;display:flex;align-items:center;gap:8px;flex-wrap:wrap;">
            <select id="parYearSel" aria-label="Selecionar ano do festival">
              ${eds.map((e) => `<option value="${e.ano}" ${e.ano === cur.ano ? "selected" : ""}>${e.ano}${e.edicao ? ` (${e.edicao}º)` : ""}</option>`).join("")}
            </select>
            <button type="button" class="btn-secondary btn-sm" data-par-share-year="${cur.ano}">Baixar Card PNG</button>
          </div>
        </header>
        <div class="par-chip-row">
          ${quickYears.filter((y) => eds.some((e) => e.ano === y)).map((y) => `<button type="button" class="par-chip ${y === cur.ano ? "active" : ""}" data-par-year="${y}">${y}</button>`).join("")}
        </div>
        <div class="par-grid-2">
          <div class="par-block-card">
            <div style="display:flex;justify-content:space-between;align-items:center;"><span style="display:inline-flex;align-items:center;gap:8px;"><img src="assets/logos/parintins/garantido.svg" alt="Boi Garantido" width="28" height="28" style="border-radius:50%;flex-shrink:0;">${boiBadge("garantido")}</span><strong style="font-family:var(--font-display);font-size:1.4rem;color:var(--crimson);">${g.pontos_total != null ? fmtDec(g.pontos_total, 1) : "—"}</strong></div>
            <h4 style="margin-top:8px;">${esc(g.tema || "Tema não catalogado")}</h4>
            ${g.subtemas?.length ? `<p class="panel-desc" style="margin:0;">${esc(g.subtemas.join(" · "))}</p>` : ""}
          </div>
          <div class="par-block-card">
            <div style="display:flex;justify-content:space-between;align-items:center;"><span style="display:inline-flex;align-items:center;gap:8px;"><img src="assets/logos/parintins/caprichoso.svg" alt="Boi Caprichoso" width="28" height="28" style="border-radius:50%;flex-shrink:0;">${boiBadge("caprichoso")}</span><strong style="font-family:var(--font-display);font-size:1.4rem;color:var(--cyan);">${c.pontos_total != null ? fmtDec(c.pontos_total, 1) : "—"}</strong></div>
            <h4 style="margin-top:8px;">${esc(c.tema || "Tema não catalogado")}</h4>
            ${c.subtemas?.length ? `<p class="panel-desc" style="margin:0;">${esc(c.subtemas.join(" · "))}</p>` : ""}
          </div>
        </div>
        ${cur.observacao ? `<p class="panel-desc" style="margin-top:10px;"><strong>Nota histórica:</strong> ${esc(cur.observacao)}</p>` : ""}
        ${nightsHtml}
        ${blocosHtml}
      </article>
      ${itemsTableHtml}
      ${elencoHtml}
    `;
  }

  function renderElenco(root) {
    const regs = getElencoDb()?.registros || [];
    const q = norm(parState.elencoQuery);
    const filtered = regs
      .filter((r) => {
        if (parState.elencoBoi !== "ALL" && r.boi !== parState.elencoBoi) return false;
        if (parState.elencoItem !== "ALL" && r.item !== parState.elencoItem) return false;
        if (q && !norm(`${r.nome} ${r.item_label} ${r.periodo_raw}`).includes(q)) return false;
        return true;
      })
      .sort((a, b) => (b.anos?.length || 0) - (a.anos?.length || 0) || (b.ano_fim || 0) - (a.ano_fim || 0));

    const itemOpts = Object.keys(ITEM_LABELS)
      .filter((k) => regs.some((r) => r.item === k))
      .map((k) => `<option value="${k}" ${parState.elencoItem === k ? "selected" : ""}>${esc(ITEM_LABELS[k])}</option>`)
      .join("");

    root.innerHTML = `
      <article class="data-panel pad-panel">
        <header class="panel-header" style="margin-bottom:12px;">
          <div>
            <h1>Elenco Histórico &amp; Itens Individuais</h1>
            <p class="panel-desc">${filtered.length} de ${regs.length} registros históricos de Garantido e Caprichoso.</p>
          </div>
        </header>
        <div class="par-controls-row">
          <select id="parElencoBoi" aria-label="Filtrar boi">
            <option value="ALL" ${parState.elencoBoi === "ALL" ? "selected" : ""}>Ambos os bois</option>
            <option value="garantido" ${parState.elencoBoi === "garantido" ? "selected" : ""}>Garantido</option>
            <option value="caprichoso" ${parState.elencoBoi === "caprichoso" ? "selected" : ""}>Caprichoso</option>
          </select>
          <select id="parElencoItem" aria-label="Filtrar item">
            <option value="ALL" ${parState.elencoItem === "ALL" ? "selected" : ""}>Todos os itens</option>
            ${itemOpts}
          </select>
          <input type="search" id="parElencoSearch" placeholder="Buscar integrante…" value="${esc(parState.elencoQuery)}" autocomplete="off">
        </div>
        <div class="table-scroll">
          <table class="data-table">
            <thead>
              <tr>
                <th>Boi</th>
                <th>Item / Função</th>
                <th>Nome</th>
                <th>Período</th>
                <th class="col-num">Anos</th>
              </tr>
            </thead>
            <tbody>
              ${filtered.length ? filtered.map((r) => `<tr>
                <td>${boiBadge(r.boi)}</td>
                <td>${esc(ITEM_LABELS[r.item] || r.item_label)}</td>
                <td><strong>${esc(r.nome)}</strong></td>
                <td style="font-size:0.86rem;color:var(--ink-muted);">${esc(r.periodo_raw)}</td>
                <td class="col-num"><strong>${r.anos?.length || 0}</strong></td>
              </tr>`).join("") : '<tr><td colspan="5" class="empty-cell">Nenhum integrante encontrado.</td></tr>'}
            </tbody>
          </table>
        </div>
      </article>
    `;
  }

  function renderToadas(root) {
    const tdb = getToadasDb();
    const toadas = tdb?.toadas || [];

    const subNav = `<div class="sub-tabs" role="tablist" style="margin-bottom:14px;">
      <button type="button" class="sub-tab ${parState.toadaSub === "acervo" ? "active" : ""}" data-par-toada-sub="acervo">Acervo de Toadas (${fmtNum(toadas.length)})</button>
      <button type="button" class="sub-tab ${parState.toadaSub === "lexical" ? "active" : ""}" data-par-toada-sub="lexical">Análise Lexical &amp; Campos Amazônicos</button>
    </div>`;

    if (parState.toadaSub === "lexical") {
      // Compare average semantic fields Garantido vs Caprichoso
      const avgField = (boi, key) => {
        const sub = toadas.filter((t) => t.boi === boi && t.campos && t.campos[key] != null);
        return sub.length ? sub.reduce((a, t) => a + Number(t.campos[key]), 0) / sub.length : 0;
      };
      const semKeys = Object.keys(SEM_LABELS);
      const maxVal = Math.max(1, ...semKeys.flatMap((k) => [avgField("garantido", k), avgField("caprichoso", k)]));
      const semHtml = semKeys.map((k) => {
        const gv = avgField("garantido", k);
        const cv = avgField("caprichoso", k);
        return `<div class="par-sem-row">
          <strong>${esc(SEM_LABELS[k])}</strong>
          <div class="par-sem-bars">
            <div class="par-sem-bar" style="width:${Math.max(2, (gv / maxVal) * 100).toFixed(1)}%;background:var(--crimson);" title="Garantido: ${fmtDec(gv, 2)}%"></div>
            <div class="par-sem-bar" style="width:${Math.max(2, (cv / maxVal) * 100).toFixed(1)}%;background:var(--cyan);" title="Caprichoso: ${fmtDec(cv, 2)}%"></div>
          </div>
          <div style="font-family:var(--font-mono);font-size:0.78rem;text-align:right;">
            <span style="color:var(--crimson);">${fmtDec(gv, 1)}%</span> / <span style="color:var(--cyan);">${fmtDec(cv, 1)}%</span>
          </div>
        </div>`;
      }).join("");

      const garCount = toadas.filter((t) => t.boi === "garantido").length;
      const capCount = toadas.filter((t) => t.boi === "caprichoso").length;
      const avgWc = (boi) => {
        const sub = toadas.filter((t) => t.boi === boi && t.word_count > 0);
        return sub.length ? sub.reduce((a, t) => a + t.word_count, 0) / sub.length : 0;
      };

      root.innerHTML = `<article class="data-panel pad-panel">
        <header class="panel-header" style="margin-bottom:10px;">
          <div>
            <h1>Análise Lexical das Toadas</h1>
            <p class="panel-desc">Comparativo dos campos semânticos amazônicos entre Boi Garantido (${garCount} toadas · média ${fmtDec(avgWc("garantido"), 0)} palavras) e Boi Caprichoso (${capCount} toadas · média ${fmtDec(avgWc("caprichoso"), 0)} palavras).</p>
          </div>
        </header>
        ${subNav}
        <div style="display:flex;gap:14px;margin-bottom:12px;font-size:0.84rem;">
          <span>${boiBadge("garantido")} Vermelho</span>
          <span>${boiBadge("caprichoso")} Azul</span>
        </div>
        ${semHtml}
      </article>`;
      return;
    }

    const q = norm(parState.toadaQuery);
    const filtered = toadas.filter((t) => {
      if (parState.toadaBoi !== "ALL" && t.boi !== parState.toadaBoi) return false;
      if (parState.toadaCat !== "ALL" && t.categoria_item !== parState.toadaCat) return false;
      if (q && !norm(`${t.titulo} ${t.compositores || ""} ${t.album || ""} ${t.ano || ""}`).includes(q)) return false;
      return true;
    });
    const totalPages = Math.max(1, Math.ceil(filtered.length / parState.toadaPageSize));
    if (parState.toadaPage > totalPages) parState.toadaPage = totalPages;
    const start = (parState.toadaPage - 1) * parState.toadaPageSize;
    const slice = filtered.slice(start, start + parState.toadaPageSize);

    const cards = slice.map((t) => {
      const isExp = parState.expandedToadaId === t.id;
      const lyr = isExp && parState.letrasMap ? (parState.letrasMap[t.id] || "Letra indisponível.") : "";
      return `<article class="par-toada-card">
        <div class="par-toada-head">
          <div>
            <div style="display:flex;align-items:center;gap:8px;flex-wrap:wrap;margin-bottom:4px;">
              ${boiBadge(t.boi)}
              ${t.ano ? `<span class="par-badge">${t.ano}</span>` : ""}
              <span class="par-badge">${esc(TOADA_CAT_LABELS[t.categoria_item] || t.categoria_item)}</span>
            </div>
            <strong style="font-family:var(--font-serif);font-size:1.05rem;">${esc(t.titulo)}</strong>
            <div class="panel-desc" style="margin:2px 0 0;">${t.compositores ? `Comp.: ${esc(t.compositores)} · ` : ""}${t.word_count || 0} palavras · ${esc(t.source)}</div>
          </div>
          <button type="button" class="btn-secondary btn-sm" data-par-toggle-toada="${esc(t.id)}">${isExp ? "Ocultar letra" : "Ver letra"}</button>
        </div>
        ${isExp ? `<div class="par-toada-lyrics">${parState.letrasMap ? esc(lyr) : "Carregando letra…"}</div>` : ""}
      </article>`;
    }).join("");

    root.innerHTML = `<article class="data-panel pad-panel">
      <header class="panel-header" style="margin-bottom:10px;">
        <div>
          <h1>Toadas &amp; Palavras — Parintins</h1>
          <p class="panel-desc">${fmtNum(filtered.length)} de ${fmtNum(toadas.length)} toadas exibidas.</p>
        </div>
      </header>
      ${subNav}
      <div class="par-controls-row">
        <select id="parToadaBoi" aria-label="Filtrar boi">
          <option value="ALL" ${parState.toadaBoi === "ALL" ? "selected" : ""}>Ambos os bois</option>
          <option value="garantido" ${parState.toadaBoi === "garantido" ? "selected" : ""}>Garantido</option>
          <option value="caprichoso" ${parState.toadaBoi === "caprichoso" ? "selected" : ""}>Caprichoso</option>
        </select>
        <select id="parToadaCat" aria-label="Filtrar categoria">
          <option value="ALL" ${parState.toadaCat === "ALL" ? "selected" : ""}>Todas as categorias</option>
          ${Object.entries(TOADA_CAT_LABELS).map(([k, lbl]) => `<option value="${k}" ${parState.toadaCat === k ? "selected" : ""}>${esc(lbl)}</option>`).join("")}
        </select>
        <input type="search" id="parToadaSearch" placeholder="Buscar título, compositor ou álbum…" value="${esc(parState.toadaQuery)}" autocomplete="off">
      </div>
      <div style="display:grid;gap:10px;">${cards || '<p class="empty-cell">Nenhuma toada encontrada.</p>'}</div>
      <div class="pagination" style="margin-top:14px;">
        <span>Página ${parState.toadaPage} de ${totalPages}</span>
        <div class="page-btns">
          <button type="button" data-par-toada-page="${parState.toadaPage - 1}" ${parState.toadaPage <= 1 ? "disabled" : ""}>Anterior</button>
          <button type="button" data-par-toada-page="${parState.toadaPage + 1}" ${parState.toadaPage >= totalPages ? "disabled" : ""}>Próxima</button>
        </div>
      </div>
    </article>`;
  }

  function renderTemas(root) {
    const eds = (getDb()?.edicoes || [])
      .filter((e) => e.bois?.garantido?.tema || e.bois?.caprichoso?.tema)
      .sort((a, b) => b.ano - a.ano);
    const q = norm(parState.temasQuery);
    const filtered = q
      ? eds.filter((e) => norm(`${e.ano} ${e.bois?.garantido?.tema || ""} ${e.bois?.caprichoso?.tema || ""}`).includes(q))
      : eds;

    root.innerHTML = `<article class="data-panel pad-panel">
      <header class="panel-header" style="margin-bottom:12px;">
        <div>
          <h1>Temas Históricos (Garantido × Caprichoso)</h1>
          <p class="panel-desc">${filtered.length} edições com temas registrados.</p>
        </div>
        <div class="par-controls-row" style="margin-bottom:0;">
          <input type="search" id="parTemasSearch" placeholder="Filtrar por tema ou ano…" value="${esc(parState.temasQuery)}" autocomplete="off">
        </div>
      </header>
      <div class="table-scroll">
        <table class="data-table">
          <thead><tr><th class="col-rank">Ano</th><th>Campeão</th><th>Tema Garantido</th><th>Tema Caprichoso</th></tr></thead>
          <tbody>
            ${filtered.map((e) => `<tr style="cursor:pointer;" data-par-open-year="${e.ano}">
              <td class="col-rank"><strong>${e.ano}</strong></td>
              <td>${boiBadge(e.campeao)}</td>
              <td>${esc(e.bois?.garantido?.tema || "—")}</td>
              <td>${esc(e.bois?.caprichoso?.tema || "—")}</td>
            </tr>`).join("")}
          </tbody>
        </table>
      </div>
    </article>`;
  }

  function renderMitos(root) {
    const eds = (getDb()?.edicoes || []).slice().sort((a, b) => a.ano - b.ano);

    // 1. Quem vence a 1ª noite costuma levar o título?
    const withN1 = eds.filter((e) => e.bois?.garantido?.pontos_noites?.[0] != null && e.bois?.caprichoso?.pontos_noites?.[0] != null && (e.campeao === "garantido" || e.campeao === "caprichoso"));
    const n1Won = withN1.filter((e) => {
      const w = e.bois.garantido.pontos_noites[0] > e.bois.caprichoso.pontos_noites[0] ? "garantido" : e.bois.caprichoso.pontos_noites[0] > e.bois.garantido.pontos_noites[0] ? "caprichoso" : "tie";
      return w === e.campeao;
    }).length;
    const n1Pct = withN1.length ? (100 * n1Won) / withN1.length : 0;

    // 2. Margem média nas finais modernas (2015–2026)
    const withMarg = eds.filter((e) => e.margem_pontos != null && e.ano >= 2015);
    const avgMarg = withMarg.length ? withMarg.reduce((a, e) => a + e.margem_pontos, 0) / withMarg.length : 0;
    const closest = withMarg.slice().sort((a, b) => a.margem_pontos - b.margem_pontos)[0];

    // 3. Maiores sequências de títulos
    const streaks = { garantido: 0, caprichoso: 0 };
    let curB = null, curL = 0;
    for (const e of eds) {
      if (e.campeao === "garantido" || e.campeao === "caprichoso") {
        if (e.campeao === curB) curL += 1;
        else { curB = e.campeao; curL = 1; }
        if (curL > streaks[curB]) streaks[curB] = curL;
      } else if (!e.sem_disputa) {
        curB = null;
        curL = 0;
      }
    }

    root.innerHTML = `
      <article class="data-panel pad-panel" style="margin-bottom:16px;">
        <h1 style="margin:0 0 6px;">Mitos do Bumbódromo</h1>
        <p class="panel-desc">Fact-check estatístico construído sobre os dados auditados de 1966 a 2026.</p>
      </article>
      <div class="mitos-grid">
        <article class="data-panel pad-panel mito-card">
          <div class="mito-card-head"><span class="mito-verdict is-true">Amostra moderna</span><span class="mito-headline">${n1Won}/${withN1.length} (${fmtDec(n1Pct, 0)}%)</span></div>
          <h2 class="mito-title">Quem vence a 1ª noite leva o festival?</h2>
          <p class="mito-summary">Entre as ${withN1.length} edições recentes com placar explícito por noite (2015, 2017, 2022–2026), o vencedor da 1ª noite conquistou o título em ${n1Won} delas.</p>
          <small class="mito-note">Em 2026 houve empate na 1ª noite e o Caprichoso levou nas duas seguintes.</small>
        </article>
        <article class="data-panel pad-panel mito-card">
          <div class="mito-card-head"><span class="mito-verdict is-mixed">Disputa nos décimos</span><span class="mito-headline">${fmtDec(avgMarg, 1)} pts média</span></div>
          <h2 class="mito-title">Quão apertadas são as finais?</h2>
          <p class="mito-summary">Entre 2015 e 2026 (${withMarg.length} edições com placar total), a margem média foi de ${fmtDec(avgMarg, 2)} pontos.${closest ? ` A mais apertada foi <strong>${closest.ano}</strong> (${fmtDec(closest.margem_pontos, 1)} pt).` : ""}</p>
        </article>
        <article class="data-panel pad-panel mito-card">
          <div class="mito-card-head"><span class="mito-verdict is-true">Hegemonias</span><span class="mito-headline">G ${streaks.garantido}× · C ${streaks.caprichoso}×</span></div>
          <h2 class="mito-title">Maiores sequências de títulos seguidos</h2>
          <p class="mito-summary">Maior sequência inconteste registrada na base: <strong>Garantido ${streaks.garantido} títulos</strong> consecutivos vs. <strong>Caprichoso ${streaks.caprichoso} títulos</strong> consecutivos.</p>
        </article>
      </div>
    `;
  }

  function renderMetodologia(root) {
    const db = getDb();
    const tdb = getToadasDb();
    root.innerHTML = `<article class="data-panel pad-panel method-prose">
      <h1>Metodologia — Festival Folclórico de Parintins</h1>
      <p>Diferente do Carnaval de Rio e São Paulo (múltiplas escolas e 9 quesitos em uma noite), Parintins é um duelo direto entre <strong>Boi Garantido</strong> e <strong>Boi Caprichoso</strong> em <strong>3 noites</strong> e <strong>21 itens oficiais</strong> divididos em 3 blocos (A, B e C).</p>
      <h3>Sistema de Pontuação</h3>
      <ul class="method-list">
        <li>Cada item é avaliado por 3 jurados por noite; a <strong>menor nota é descartada</strong> e somam-se as 2 restantes (máximo teórico de 420,0 pts por noite / 1.260,0 pts no festival).</li>
        <li>A base <strong>nunca inventa ou interpola notas faltantes</strong>: cada edição informa explicitamente sua granularidade (<code>21 itens × 3 noites</code>, <code>Placar por noite</code>, <code>Placar total</code> ou <code>Campeão e tema</code>).</li>
      </ul>
      <h3>Fontes Consolidadas</h3>
      <ul class="method-list">
        <li><strong>Histórico, temas e elencos:</strong> Wikipédia PT-BR (<em>Festival Folclórico de Parintins</em>, <em>Boi Garantido</em> e <em>Boi Caprichoso</em>) — ${db?.meta?.total_edicoes || 60} edições (1966–2026).</li>
        <li><strong>Notas e placares:</strong> G1 Amazonas, A Crítica e cobertura oficial de apuração.</li>
        <li><strong>Toadas e letras:</strong> ${fmtNum(tdb?.meta?.total_toadas || 0)} toadas (Vagalume, Letras.com.br e LRCLIB).</li>
      </ul>
    </article>`;
  }

  function render(tab) {
    const root = document.getElementById("parintinsRoot");
    if (!root) return;
    if (tab) parState.tab = tab;

    document.querySelectorAll("#parintinsTabsNav .tab-btn").forEach((b) => {
      const act = b.dataset.parTab === parState.tab;
      b.classList.toggle("active", act);
      b.setAttribute("aria-selected", String(act));
    });

    if (!getDb()) {
      root.innerHTML = `<div class="data-panel pad-panel db-loading-card" role="status"><span class="db-spinner"></span><div><strong>Carregando acervo de Parintins (1966–2026)…</strong><p class="panel-desc" style="margin:2px 0 0;">Edições, 21 itens, elencos e 1.274 toadas.</p></div></div>`;
      return;
    }

    if (parState.tab === "inicio") renderInicio(root);
    else if (parState.tab === "apuracoes") renderApuracoes(root);
    else if (parState.tab === "elenco") renderElenco(root);
    else if (parState.tab === "toadas") renderToadas(root);
    else if (parState.tab === "temas") renderTemas(root);
    else if (parState.tab === "mitos") renderMitos(root);
    else if (parState.tab === "metodologia") renderMetodologia(root);

    bindRootEvents(root);
    window.SAMBAS_APP?.updateNavInkBar?.(false);
  }

  function switchTab(tab, opts = {}) {
    parState.tab = tab || "inicio";
    render(parState.tab);
    if (!opts.skipUrlSync && window.SAMBAS_ROUTER?.syncPath) {
      const path = parState.tab === "inicio" ? "/parintins" : `/parintins/${parState.tab}`;
      window.SAMBAS_ROUTER.syncPath(path, {
        title: `Parintins · ${parState.tab} · passarela.`,
        desc: "Dados, apurações, 21 itens, elencos e toadas do Festival Folclórico de Parintins.",
      });
    }
    window.scrollTo({ top: 0, behavior: "smooth" });
  }

  function bindRootEvents(root) {
    if (root.dataset.parBound) return;
    root.dataset.parBound = "1";

    root.addEventListener("click", (e) => {
      const shareYr = e.target.closest("[data-par-share-year]");
      if (shareYr) {
        const y = Number(shareYr.dataset.parShareYear);
        const ed = (getDb()?.edicoes || []).find((x) => x.ano === y);
        if (ed && window.SAMBAS_SHARECARD?.downloadParintinsCard) {
          window.SAMBAS_SHARECARD.downloadParintinsCard(ed);
        }
        return;
      }
      const go = e.target.closest("[data-par-goto]");
      if (go) {
        switchTab(go.dataset.parGoto);
        return;
      }
      const openYr = e.target.closest("[data-par-open-year]");
      if (openYr) {
        parState.year = Number(openYr.dataset.parOpenYear);
        switchTab("apuracoes");
        return;
      }
      const yrChip = e.target.closest("[data-par-year]");
      if (yrChip) {
        parState.year = Number(yrChip.dataset.parYear);
        render("apuracoes");
        return;
      }
      const blChip = e.target.closest("[data-par-bloco]");
      if (blChip) {
        parState.blocoFilter = blChip.dataset.parBloco;
        render("apuracoes");
        return;
      }
      const tSub = e.target.closest("[data-par-toada-sub]");
      if (tSub) {
        parState.toadaSub = tSub.dataset.parToadaSub;
        render("toadas");
        return;
      }
      const tPage = e.target.closest("[data-par-toada-page]");
      if (tPage && !tPage.disabled) {
        parState.toadaPage = Number(tPage.dataset.parToadaPage);
        render("toadas");
        return;
      }
      const tTog = e.target.closest("[data-par-toggle-toada]");
      if (tTog) {
        const id = tTog.dataset.parToggleToada;
        if (parState.expandedToadaId === id) {
          parState.expandedToadaId = null;
          render("toadas");
        } else {
          parState.expandedToadaId = id;
          render("toadas");
          if (!parState.letrasMap) {
            ensureLetrasLoaded().then(() => render("toadas"));
          }
        }
      }
    });

    root.addEventListener("change", (e) => {
      if (e.target.id === "parYearSel") {
        parState.year = Number(e.target.value);
        render("apuracoes");
      } else if (e.target.id === "parElencoBoi") {
        parState.elencoBoi = e.target.value;
        render("elenco");
      } else if (e.target.id === "parElencoItem") {
        parState.elencoItem = e.target.value;
        render("elenco");
      } else if (e.target.id === "parToadaBoi") {
        parState.toadaBoi = e.target.value;
        parState.toadaPage = 1;
        render("toadas");
      } else if (e.target.id === "parToadaCat") {
        parState.toadaCat = e.target.value;
        parState.toadaPage = 1;
        render("toadas");
      }
    });

    root.addEventListener("input", (e) => {
      if (e.target.id === "parElencoSearch") {
        parState.elencoQuery = e.target.value;
        const pos = e.target.selectionStart;
        render("elenco");
        const el = document.getElementById("parElencoSearch");
        if (el) { el.focus(); el.setSelectionRange(pos, pos); }
      } else if (e.target.id === "parToadaSearch") {
        parState.toadaQuery = e.target.value;
        parState.toadaPage = 1;
        const pos = e.target.selectionStart;
        render("toadas");
        const el = document.getElementById("parToadaSearch");
        if (el) { el.focus(); el.setSelectionRange(pos, pos); }
      } else if (e.target.id === "parTemasSearch") {
        parState.temasQuery = e.target.value;
        const pos = e.target.selectionStart;
        render("temas");
        const el = document.getElementById("parTemasSearch");
        if (el) { el.focus(); el.setSelectionRange(pos, pos); }
      }
    });
  }

  function searchGlobal(rawQuery) {
    const q = norm(rawQuery);
    if (!q || q.length < 2) return [];
    const results = [];
    for (const r of getElencoDb()?.registros || []) {
      if (norm(r.nome).includes(q)) {
        results.push({ type: "Elenco", title: r.nome, sub: `${r.boi} · ${ITEM_LABELS[r.item] || r.item}`, action: () => { parState.elencoQuery = r.nome; switchTab("elenco"); } });
        if (results.length >= 4) break;
      }
    }
    for (const t of getToadasDb()?.toadas || []) {
      if (norm(`${t.titulo} ${t.compositores || ""}`).includes(q)) {
        results.push({ type: "Toada", title: t.titulo, sub: `${t.boi}${t.ano ? " · " + t.ano : ""}`, action: () => { parState.toadaQuery = t.titulo; parState.toadaSub = "acervo"; parState.expandedToadaId = t.id; switchTab("toadas"); if (!parState.letrasMap) ensureLetrasLoaded().then(() => render("toadas")); } });
        if (results.length >= 8) break;
      }
    }
    for (const e of getDb()?.edicoes || []) {
      if (norm(`${e.ano} ${e.bois?.garantido?.tema || ""} ${e.bois?.caprichoso?.tema || ""}`).includes(q)) {
        results.push({ type: "Edição", title: `Parintins ${e.ano}`, sub: e.bois?.garantido?.tema || e.bois?.caprichoso?.tema || e.campeao, action: () => { parState.year = e.ano; switchTab("apuracoes"); } });
        if (results.length >= 12) break;
      }
    }
    return results;
  }

  window.PASSARELA_PARINTINS = {
    render,
    switchTab,
    getActiveTab: () => parState.tab,
    searchGlobal,
  };
})();
