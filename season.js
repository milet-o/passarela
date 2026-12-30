(() => {
  "use strict";

  const QUESITOS = [
    { key: "bateria", label: "Bat.", name: "Bateria" },
    { key: "samba", label: "Samba", name: "Samba-Enredo" },
    { key: "enredo", label: "Enredo", name: "Enredo" },
    { key: "harmonia", label: "Harm.", name: "Harmonia" },
    { key: "evolucao", label: "Evol.", name: "Evolução" },
    { key: "alegorias", label: "Aleg.", name: "Alegorias e Adereços" },
    { key: "fantasias", label: "Fant.", name: "Fantasias" },
    { key: "comissao", label: "Com.", name: "Comissão de Frente" },
    { key: "mspb", label: "MS/PB", name: "Mestre-Sala e Porta-Bandeira" },
  ];

  const ICONIC_YEARS = [2026, 2025, 2024, 2020, 2019, 2017, 2010, 2009, 1998, 1989, 1984];
  const ICONIC_YEARS_SP = [2026, 2025, 2024, 2023, 2022, 2020, 2019, 2017, 2014, 2010, 2005];

  const GROUP_ORDER = [
    "Grupo Especial",
    "Série Ouro",
    "Série A / Acesso",
    "Acesso 1",
    "Acesso 2",
    "Série Prata",
    "Série Bronze",
    "Especial de Bairros",
    "Grupos D / E / Avaliação",
    "Acesso de Bairros / Outros",
    "Blocos",
  ];

  const Q_PERIODS = [
    { key: "sambodromo", label: "Era Sambódromo (1984–2026)", yMin: 1984, yMax: 2026 },
    { key: "seculo21", label: "Século XXI (2000–2026)", yMin: 2000, yMax: 2026 },
    { key: "decada", label: "Última Década (2016–2026)", yMin: 2016, yMax: 2026 },
    { key: "pos_pandemia", label: "Pós-Pandemia (2022–2026)", yMin: 2022, yMax: 2026 },
  ];

  const Q_PERIODS_SP = [
    { key: "sambodromo", label: "Era Anhembi (1991–2026)", yMin: 1991, yMax: 2026 },
    { key: "seculo21", label: "Século XXI (2000–2026)", yMin: 2000, yMax: 2026 },
    { key: "decada", label: "Última Década (2016–2026)", yMin: 2016, yMax: 2026 },
    { key: "pos_pandemia", label: "Pós-Pandemia (2022–2026)", yMin: 2022, yMax: 2026 },
  ];

  const getIconicYears = () => (window.PASSARELA_CIRCUITS?.getActive?.() === "sp" ? ICONIC_YEARS_SP : ICONIC_YEARS);
  const getQPeriods = () => (window.PASSARELA_CIRCUITS?.getActive?.() === "sp" ? Q_PERIODS_SP : Q_PERIODS);

  const MERCADO_ROLES = [
    { key: "carnavalesco", label: "Carnavalesco" },
    { key: "interprete", label: "Intérprete" },
    { key: "direcao_bateria", label: "Mestre de Bateria" },
    { key: "casal_mspb", label: "1º Casal MS/PB" },
  ];

  const LINE_COLORS = ["#c8102e", "#1d4ed8", "#0e7c53", "#b45309", "#7c3aed"];

  const state = {
    sub: "temporada", // temporada | quesitos | mercado
    year: 2026,
    grupo: "Grupo Especial",
    envelopeReverse: false,
    qPeriod: "sambodromo",
    qGrupo: "Grupo Especial",
    qTrendKey: "all",
    mercadoYear: 2027,
    mercadoRole: "all",
  };

  function esc(str) {
    return String(str == null ? "" : str)
      .replace(/&/g, "&amp;")
      .replace(/</g, "&lt;")
      .replace(/>/g, "&gt;")
      .replace(/"/g, "&quot;");
  }

  function fmtDec(v, d = 2) {
    return v == null || Number.isNaN(v) ? "—" : Number(v).toFixed(d).replace(".", ",");
  }

  function openSeason(year, grupo = "", opts = {}) {
    const sp = window.PASSARELA_CIRCUITS?.getActive?.() === "sp";
    const y = Number(year) || 2026;
    state.sub = opts.sub || "temporada";
    state.year = Math.max(sp ? 1949 : 1932, Math.min(2026, y));
    state.grupo = grupo || "";
    window.SAMBAS_APP?.switchTab("season", { skipUrlSync: true });
    if (!opts.skipUrlSync && window.SAMBAS_ROUTER?.syncPath) {
      window.SAMBAS_ROUTER.syncPath(sp ? `/sp/ano/${state.year}` : `/ano/${state.year}`, {
        replace: Boolean(opts.replace),
        title: `Carnaval ${state.year} · Apuração & Enredos · passarela.`,
        desc: `Classificação completa, leitura dos envelopes, notas por quesito e enredos do Carnaval ${sp ? "Paulistano" : "Carioca"} de ${state.year}.`,
      });
    }
    window.scrollTo({ top: 0, behavior: "smooth" });
  }

  function openSubTab(sub, opts = {}) {
    state.sub = sub || "temporada";
    window.SAMBAS_APP?.switchTab("season", { skipUrlSync: true });
    if (!opts.skipUrlSync && window.SAMBAS_ROUTER?.syncPath) {
      const pathMap = {
        temporada: `/ano/${state.year}`,
        quesitos: "/quesitos",
        mercado: "/mercado",
      };
      const titleMap = {
        temporada: `Carnaval ${state.year} · Apuração & Enredos · passarela.`,
        quesitos: "Raio-X dos Quesitos · passarela.",
        mercado: "Mercado de Barracão · passarela.",
      };
      window.SAMBAS_ROUTER.syncPath(pathMap[state.sub] || "/apuracoes", {
        replace: Boolean(opts.replace),
        title: titleMap[state.sub] || "Apuração & Temporadas · passarela.",
      });
    }
    window.scrollTo({ top: 0, behavior: "smooth" });
  }

  function renderSubNav() {
    return `
      <div class="sub-tabs" role="tablist" aria-label="Visões de Apuração e Temporadas" style="margin-bottom:16px;">
        <button type="button" class="sub-tab ${state.sub === "temporada" ? "active" : ""}" data-season-sub="temporada">Temporada &amp; Envelopes</button>
        <button type="button" class="sub-tab ${state.sub === "quesitos" ? "active" : ""}" data-season-sub="quesitos">Raio-X dos Quesitos</button>
        <button type="button" class="sub-tab ${state.sub === "mercado" ? "active" : ""}" data-season-sub="mercado">Mercado de Barracão</button>
      </div>
    `;
  }

  function buildEnvelopesSvg(rows, activeQs) {
    const withNotes = rows.filter((r) => r.notas_quesitos && activeQs.some((q) => r.notas_quesitos[q.key] != null));
    if (withNotes.length < 2 || activeQs.length < 2) return "";

    const topSchools = withNotes.slice(0, 5);
    const orderedQs = state.envelopeReverse ? activeQs.slice().reverse() : activeQs.slice();
    const prof = window.SAMBAS_PROFILES;

    // Acumula soma das notas por escola ao longo dos quesitos
    const cumBySchool = topSchools.map((r, idx) => {
      const th = prof?.getSchoolTheme ? prof.getSchoolTheme(r.school_slug, r.school) : null;
      const color = (th?.primary && th.primary !== "#FFFFFF") ? th.primary : LINE_COLORS[idx % LINE_COLORS.length];
      let acc = 0;
      const pts = orderedQs.map((q) => {
        const v = Number(r.notas_quesitos?.[q.key]);
        if (Number.isFinite(v)) acc += v;
        return acc;
      });
      return { rec: r, color, pts };
    });

    // Desvio acumulado em relação ao líder de cada rodada (em décimos/pontos: 0.0 = líder naquele quesito)
    const diffsBySchool = cumBySchool.map((sc) => ({
      ...sc,
      diffs: sc.pts.map((val, qi) => {
        const maxAtQ = Math.max(...cumBySchool.map((x) => x.pts[qi]));
        return val - maxAtQ; // <= 0
      }),
    }));

    const minDiff = Math.min(-0.5, ...diffsBySchool.flatMap((s) => s.diffs));
    const W = 760;
    const H = 225;
    const padL = 46;
    const padR = 20;
    const padT = 18;
    const padB = 34;
    const innerW = W - padL - padR;
    const innerH = H - padT - padB;
    const nQ = orderedQs.length;

    const xAt = (i) => (nQ <= 1 ? padL + innerW / 2 : padL + (i / (nQ - 1)) * innerW);
    const yAt = (d) => padT + ((0 - d) / Math.max(0.5, Math.abs(minDiff))) * innerH;

    const gridLines = [0, minDiff / 2, minDiff].map((val) => {
      const y = yAt(val).toFixed(1);
      const lbl = Math.abs(val) < 0.01 ? "Líder" : val.toFixed(1).replace(".", ",");
      return `<line x1="${padL}" y1="${y}" x2="${W - padR}" y2="${y}" stroke="rgba(120,113,108,0.18)" stroke-dasharray="3 3"/>
              <text x="${padL - 8}" y="${Number(y) + 4}" text-anchor="end" font-size="10.5" fill="var(--ink-faint)">${lbl}</text>`;
    }).join("");

    const xLabels = orderedQs.map((q, i) => {
      const x = xAt(i).toFixed(1);
      return `<text x="${x}" y="${H - 10}" text-anchor="middle" font-size="10.5" font-weight="600" fill="var(--ink-muted)">${esc(q.label)}</text>`;
    }).join("");

    const paths = diffsBySchool.map((sc) => {
      const dStr = sc.diffs.map((v, i) => `${i === 0 ? "M" : "L"}${xAt(i).toFixed(1)},${yAt(v).toFixed(1)}`).join(" ");
      const dots = sc.diffs.map((v, i) => {
        const title = `${sc.rec.school} · ${orderedQs[i].name}: ${v === 0 ? "Líder" : v.toFixed(2).replace(".", ",") + " pts"}`;
        return `<circle cx="${xAt(i).toFixed(1)}" cy="${yAt(v).toFixed(1)}" r="3.8" fill="${sc.color}" stroke="var(--surface)" stroke-width="1.3"><title>${esc(title)}</title></circle>`;
      }).join("");
      return `<path d="${dStr}" fill="none" stroke="${sc.color}" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round"/>${dots}`;
    }).join("");

    const legend = diffsBySchool.map((sc) => {
      const last = sc.diffs[sc.diffs.length - 1];
      const lbl = Math.abs(last) < 0.01 ? "0,0" : last.toFixed(1).replace(".", ",");
      return `<span class="env-legend-item"><i style="background:${sc.color}"></i><strong>${esc(sc.rec.school)}</strong> <small>(${sc.rec.posicao || "—"}º · ${lbl})</small></span>`;
    }).join("");

    return `
      <article class="data-panel pad-panel" style="margin-top:18px;">
        <header class="panel-header" style="margin-bottom:10px;">
          <div>
            <h2>Leitura dos Envelopes · Evolução Quesito a Quesito</h2>
            <p class="panel-desc">Diferença acumulada das Top 5 escolas em relação à líder de cada quesito (0,0 = liderança naquela rodada).</p>
          </div>
          <div class="panel-controls">
            <button type="button" class="btn-secondary btn-sm" id="btnToggleEnvelopeOrder">${state.envelopeReverse ? "Ordem padrão" : "Inverter ordem dos quesitos"}</button>
          </div>
        </header>
        <div class="season-envelopes-svg">
          <svg viewBox="0 0 ${W} ${H}" preserveAspectRatio="xMidYMid meet" role="img" aria-label="Evolução quesito a quesito">
            ${gridLines}
            ${xLabels}
            ${paths}
          </svg>
        </div>
        <div class="env-legend-row">${legend}</div>
      </article>
    `;
  }

  function renderTemporadaSub(container) {
    const sambas = window.SAMBAS_DB?.sambas || [];
    const prof = window.SAMBAS_PROFILES;
    const allYears = Array.from(new Set(sambas.map((s) => Number(s.year)).filter((y) => y >= 1932 && y <= 2026))).sort((a, b) => b - a);
    if (!allYears.includes(state.year) && allYears.length) {
      state.year = allYears[0];
    }

    const yearRows = sambas.filter((s) => Number(s.year) === state.year);
    const gruposPresent = Array.from(new Set(yearRows.map((s) => s.grupo).filter(Boolean))).sort((a, b) => {
      const ia = GROUP_ORDER.indexOf(a);
      const ib = GROUP_ORDER.indexOf(b);
      return (ia === -1 ? 99 : ia) - (ib === -1 ? 99 : ib);
    });

    if (!state.grupo || !gruposPresent.includes(state.grupo)) {
      state.grupo = gruposPresent[0] || "Grupo Especial";
    }

    const rows = yearRows
      .filter((s) => s.grupo === state.grupo)
      .slice()
      .sort((a, b) => {
        if (a.is_campea !== b.is_campea) return a.is_campea ? -1 : 1;
        const pa = a.posicao != null ? Number(a.posicao) : 999;
        const pb = b.posicao != null ? Number(b.posicao) : 999;
        return pa - pb || a.school.localeCompare(b.school, "pt-BR");
      });

    const hasNotas = rows.some((r) => r.notas_quesitos && Object.keys(r.notas_quesitos).length > 0);
    const champs = rows.filter((r) => r.is_campea);
    const champPts = champs[0]?.pontos != null ? Number(champs[0].pontos) : null;
    const audioCount = rows.filter((r) => r.audio_url).length;
    const activeQs = QUESITOS.filter((q) => rows.some((r) => r.notas_quesitos && r.notas_quesitos[q.key] != null));

    const standingsHtml = !rows.length
      ? '<p class="empty-cell">Sem desfiles registrados para esta divisão neste ano.</p>'
      : `<div class="table-scroll">
          <table class="freq-table">
            <thead>
              <tr>
                <th class="col-rank">Pos.</th>
                <th>Escola</th>
                <th>Enredo</th>
                <th class="col-num">Pontos</th>
                <th class="col-num">Dif.</th>
                <th>${window.PASSARELA_CIRCUITS?.getActive?.() === "sp" ? "Crítica SP" : "Estandarte"}</th>
                <th>Carnavalesco</th>
                <th>Intérprete</th>
                <th class="col-num">Áudio</th>
              </tr>
            </thead>
            <tbody>
              ${rows.map((r) => {
                const posLbl = r.is_campea
                  ? `<span class="badge badge-champea">${r.posicao || 1}º ★</span>`
                  : (r.posicao != null ? `<span class="badge ${r.is_podio ? "badge-podio" : "badge-grupo"}">${r.posicao}º</span>` : "—");
                const pts = r.pontos != null ? Number(r.pontos).toFixed(1).replace(".", ",") : "—";
                let diffHtml = "—";
                if (r.is_campea && champPts != null) {
                  diffHtml = '<span class="season-diff-pill is-champ">Líder</span>';
                } else if (champPts != null && r.pontos != null) {
                  const d = Number(r.pontos) - champPts;
                  diffHtml = `<span class="season-diff-pill">${d.toFixed(1).replace(".", ",")}</span>`;
                }
                const estBadges = [];
                if (r.estandarte_escola || r.premio_escola) estBadges.push('<span class="badge badge-champea">Escola</span>');
                if (r.estandarte_samba || r.premio_samba) estBadges.push('<span class="badge badge-podio">Samba</span>');
                if (!estBadges.length && (r.estandarte_total || r.premios_total)) {
                  estBadges.push(`<span class="badge badge-grupo">${r.estandarte_total || r.premios_total}×</span>`);
                }
                return `<tr>
                  <td class="col-rank">${posLbl}</td>
                  <td>${prof?.makeSchoolChip ? prof.makeSchoolChip(r.school_slug, r.school) : esc(r.school)}</td>
                  <td>${r.enredo ? `<button type="button" class="btn-link" data-open-enredo="${esc(r.id)}">${esc(r.enredo)}</button>` : "—"}</td>
                  <td class="col-num"><strong>${pts}</strong></td>
                  <td class="col-num">${diffHtml}</td>
                  <td>${estBadges.length ? estBadges.join(" ") : '<span class="pct-sub">—</span>'}</td>
                  <td>${r.carnavalesco ? (prof?.makePersonChipsFromRaw ? prof.makePersonChipsFromRaw(r.carnavalesco) : esc(r.carnavalesco)) : "—"}</td>
                  <td>${r.interprete ? (prof?.makePersonChipsFromRaw ? prof.makePersonChipsFromRaw(r.interprete) : esc(r.interprete)) : "—"}</td>
                  <td class="col-num">${r.audio_url ? `<button type="button" class="btn-secondary btn-sm" data-play-samba="${esc(r.id)}" title="Ouvir samba">▶</button>` : "—"}</td>
                </tr>`;
              }).join("")}
            </tbody>
          </table>
        </div>`;

    const envelopesHtml = hasNotas ? buildEnvelopesSvg(rows, activeQs) : "";

    let quesitosHtml = "";
    if (hasNotas && activeQs.length) {
      const qRows = rows.map((r) => {
        const nq = r.notas_quesitos || {};
        const cells = activeQs.map((q) => {
          const v = nq[q.key];
          if (v == null) return '<td class="col-num">—</td>';
          const num = Number(v);
          const cls = num >= 9.99 ? "q-max" : num < 9.7 ? "q-low" : "";
          return `<td class="col-num ${cls}">${num.toFixed(2).replace(".", ",")}</td>`;
        }).join("");
        return `<tr>
          <td class="col-rank">${r.posicao != null ? `${r.posicao}º` : "—"}</td>
          <td><strong>${esc(r.school)}</strong></td>
          ${cells}
        </tr>`;
      }).join("");
      quesitosHtml = `
        <article class="data-panel" style="margin-top:18px;">
          <header class="panel-header">
            <div>
              <h2>Mapa de Notas por Quesito · ${esc(state.grupo)} (${state.year})</h2>
              <p class="panel-desc">Notas oficiais apuradas por quesito (verde = nota máxima / 10,0).</p>
            </div>
          </header>
          <div class="table-scroll">
            <table class="freq-table season-quesitos-table">
              <thead>
                <tr>
                  <th class="col-rank">#</th>
                  <th>Escola</th>
                  ${activeQs.map((q) => `<th class="col-num">${q.label}</th>`).join("")}
                </tr>
              </thead>
              <tbody>${qRows}</tbody>
            </table>
          </div>
        </article>
      `;
    }

    container.innerHTML = `
      ${renderSubNav()}
      <article class="data-panel pad-panel" style="margin-bottom:16px;">
        <header class="panel-header" style="margin-bottom:12px;">
          <div>
            <h1>Carnaval ${state.year} · Apuração &amp; Enredos</h1>
            <p class="panel-desc">${champs.length ? `Campeã (${esc(state.grupo)}): <strong>${champs.map((c) => esc(c.school)).join(" &amp; ")}</strong> · ` : ""}${rows.length} desfile(s) nesta divisão (${yearRows.length} no ano).</p>
          </div>
          <div style="display:flex;gap:8px;align-items:center;flex-wrap:wrap;">
            <select id="seasonYearSelect" class="compact-search" aria-label="Selecionar ano">
              ${allYears.map((y) => `<option value="${y}" ${y === state.year ? "selected" : ""}>Carnaval ${y}</option>`).join("")}
            </select>
            ${audioCount ? `<button type="button" class="btn-secondary btn-sm" id="btnPlaySeasonQueue">▶ Ouvir sambas (${audioCount})</button>` : ""}
            <button type="button" class="btn-secondary btn-sm btn-copy-link" data-copy-link="/ano/${state.year}">Copiar link</button>
          </div>
        </header>

        <div class="tem-lens-pills" style="margin-bottom:12px;">
          ${getIconicYears().map((y) => `<button type="button" class="tem-lens-btn ${y === state.year ? "active" : ""}" data-season-yr="${y}">${y}</button>`).join("")}
        </div>

        <div class="sub-tabs" role="tablist">
          ${gruposPresent.map((g) => `<button type="button" class="sub-tab ${g === state.grupo ? "active" : ""}" data-season-grupo="${esc(g)}">${esc(g)}</button>`).join("")}
        </div>
      </article>

      <article class="data-panel">
        <header class="panel-header">
          <div>
            <h2>Classificação Oficial · ${esc(state.grupo)} (${state.year})</h2>
            <p class="panel-desc">Clique em qualquer escola, enredo ou integrante para abrir o dossiê completo.</p>
          </div>
        </header>
        ${standingsHtml}
      </article>

      ${envelopesHtml}
      ${quesitosHtml}
    `;

    container.querySelector("#seasonYearSelect")?.addEventListener("change", (e) => {
      openSeason(Number(e.target.value), state.grupo);
    });
    container.querySelectorAll("[data-season-yr]").forEach((b) => {
      b.addEventListener("click", () => openSeason(Number(b.dataset.seasonYr), state.grupo));
    });
    container.querySelectorAll("[data-season-grupo]").forEach((b) => {
      b.addEventListener("click", () => {
        state.grupo = b.dataset.seasonGrupo;
        renderTab();
      });
    });
    container.querySelector("#btnPlaySeasonQueue")?.addEventListener("click", () => {
      window.PASSARELA_PLAYER?.playQueue?.(rows, `${state.grupo} ${state.year}`);
    });
    container.querySelector("#btnToggleEnvelopeOrder")?.addEventListener("click", () => {
      state.envelopeReverse = !state.envelopeReverse;
      renderTab();
    });
  }

  // ---------------- SUB-ABA 2: RAIO-X DOS QUESITOS ----------------
  function renderQuesitosSub(container) {
    const sambas = window.SAMBAS_DB?.sambas || [];
    const prof = window.SAMBAS_PROFILES;
    const qPeriods = getQPeriods();
    const pDef = qPeriods.find((p) => p.key === state.qPeriod) || qPeriods[0];

    const pool = sambas.filter((s) =>
      s.year >= pDef.yMin &&
      s.year <= pDef.yMax &&
      (!state.qGrupo || s.grupo === state.qGrupo) &&
      s.notas_quesitos &&
      Object.keys(s.notas_quesitos).length > 0
    );

    const qStats = QUESITOS.map((q) => {
      let sum = 0;
      let n = 0;
      let max10 = 0;
      let topSum = 0;
      let topN = 0;
      let botSum = 0;
      let botN = 0;

      for (const s of pool) {
        const v = Number(s.notas_quesitos?.[q.key]);
        if (!Number.isFinite(v)) continue;
        sum += v;
        n += 1;
        if (v >= 9.99) max10 += 1;
        if (s.is_podio) {
          topSum += v;
          topN += 1;
        } else if (s.is_bottom || (s.rank_score != null && s.rank_score < 35)) {
          botSum += v;
          botN += 1;
        }
      }

      const avg = n ? sum / n : null;
      const pct10 = n ? (100 * max10) / n : 0;
      const loss = avg != null ? Math.max(0, 10 - avg) : 0;
      const sep = (topN && botN) ? (topSum / topN) - (botSum / botN) : 0;
      return { ...q, n, avg, pct10, loss, sep };
    }).filter((x) => x.n > 0).sort((a, b) => b.sep - a.sep);

    const maxSep = Math.max(0.15, ...qStats.map((q) => q.sep));
    const barsHtml = qStats.map((q) => {
      const pct = Math.min(100, Math.round((q.sep / maxSep) * 100));
      return `
        <div class="quesito-bar-row">
          <div class="quesito-bar-label"><strong>${esc(q.name)}</strong> <small>${q.n} notas</small></div>
          <div class="quesito-bar-track"><div class="quesito-bar-fill" style="width:${pct}%"></div></div>
          <div class="quesito-bar-val"><strong>+${fmtDec(q.sep, 2)}</strong> <small>pts (Top 3 vs. Base)</small></div>
        </div>
      `;
    }).join("");

    // Evolução ano a ano
    const byYear = new Map();
    for (const s of pool) {
      let vals = [];
      if (state.qTrendKey === "all") {
        vals = QUESITOS.map((q) => Number(s.notas_quesitos?.[q.key])).filter(Number.isFinite);
      } else {
        const v = Number(s.notas_quesitos?.[state.qTrendKey]);
        if (Number.isFinite(v)) vals = [v];
      }
      if (!vals.length) continue;
      const cur = byYear.get(s.year) || { sum: 0, n: 0 };
      cur.sum += vals.reduce((a, b) => a + b, 0);
      cur.n += vals.length;
      byYear.set(s.year, cur);
    }

    const trendYears = Array.from(byYear.entries())
      .map(([yr, obj]) => ({ yr, avg: obj.sum / obj.n }))
      .sort((a, b) => a.yr - b.yr);

    let trendSvg = '<p class="empty-cell">Dados insuficientes para a linha temporal neste recorte.</p>';
    if (trendYears.length >= 2) {
      const minV = Math.min(9.0, ...trendYears.map((t) => t.avg));
      const maxV = 10.0;
      const W = 740;
      const H = 190;
      const padL = 42;
      const padR = 16;
      const padT = 16;
      const padB = 28;
      const iW = W - padL - padR;
      const iH = H - padT - padB;
      const xAt = (i) => padL + (i / (trendYears.length - 1)) * iW;
      const yAt = (v) => padT + ((maxV - v) / Math.max(0.2, maxV - minV)) * iH;

      const yTicks = [10, (10 + minV) / 2, minV].map((v) => {
        const y = yAt(v).toFixed(1);
        return `<line x1="${padL}" y1="${y}" x2="${W - padR}" y2="${y}" stroke="rgba(120,113,108,0.18)" stroke-dasharray="3 3"/>
                <text x="${padL - 7}" y="${Number(y) + 4}" text-anchor="end" font-size="10" fill="var(--ink-faint)">${v.toFixed(1).replace(".", ",")}</text>`;
      }).join("");

      const path = trendYears.map((t, i) => `${i === 0 ? "M" : "L"}${xAt(i).toFixed(1)},${yAt(t.avg).toFixed(1)}`).join(" ");
      const dots = trendYears.map((t, i) => {
        const showLbl = i === 0 || i === trendYears.length - 1 || i % Math.max(1, Math.floor(trendYears.length / 6)) === 0;
        return `<circle cx="${xAt(i).toFixed(1)}" cy="${yAt(t.avg).toFixed(1)}" r="3.2" fill="var(--cyan)" stroke="var(--surface)" stroke-width="1.1"><title>${t.yr}: ${t.avg.toFixed(2).replace(".", ",")}</title></circle>
                ${showLbl ? `<text x="${xAt(i).toFixed(1)}" y="${H - 8}" text-anchor="middle" font-size="10" fill="var(--ink-muted)">${t.yr}</text>` : ""}`;
      }).join("");

      trendSvg = `<div class="season-envelopes-svg"><svg viewBox="0 0 ${W} ${H}" preserveAspectRatio="xMidYMid meet">${yTicks}<path d="${path}" fill="none" stroke="var(--cyan)" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round"/>${dots}</svg></div>`;
    }

    // Mural de gabaritos históricos
    const gabaritos = pool.map((s) => {
      const vals = QUESITOS.map((q) => Number(s.notas_quesitos?.[q.key])).filter(Number.isFinite);
      if (vals.length < 5) return null;
      const tens = vals.filter((v) => v >= 9.99).length;
      const avg = vals.reduce((a, b) => a + b, 0) / vals.length;
      return { s, totalQ: vals.length, tens, pct: tens / vals.length, avg };
    }).filter(Boolean).sort((a, b) => b.pct - a.pct || b.avg - a.avg || b.s.year - a.s.year).slice(0, 15);

    container.innerHTML = `
      ${renderSubNav()}
      <article class="data-panel pad-panel" style="margin-bottom:16px;">
        <header class="panel-header" style="margin-bottom:10px;">
          <div>
            <h1>Raio-X dos Quesitos · Onde se ganha o Carnaval</h1>
            <p class="panel-desc">Análise de ${pool.length} desfiles com notas oficiais (${esc(pDef.label)} · ${esc(state.qGrupo || "Todas as divisões")}).</p>
          </div>
          <div style="display:flex;gap:8px;align-items:center;flex-wrap:wrap;">
            <select id="qGrupoSel" class="compact-search" aria-label="Filtrar divisão">
              ${GROUP_ORDER.map((g) => `<option value="${esc(g)}" ${g === state.qGrupo ? "selected" : ""}>${esc(g)}</option>`).join("")}
              <option value="" ${state.qGrupo === "" ? "selected" : ""}>Todas as divisões</option>
            </select>
            <button type="button" class="btn-secondary btn-sm btn-copy-link" data-copy-link="/quesitos">Copiar link</button>
          </div>
        </header>
        <div class="tem-lens-pills">
          ${getQPeriods().map((p) => `<button type="button" class="tem-lens-btn ${p.key === state.qPeriod ? "active" : ""}" data-q-period="${p.key}">${esc(p.label)}</button>`).join("")}
        </div>
      </article>

      <div class="mb-grid-2">
        <article class="data-panel pad-panel">
          <h2>Poder de Separação por Quesito</h2>
          <p class="panel-desc" style="margin-bottom:12px;">Diferença média de nota entre o pódio (Top 3) e a parte de baixo da tabela.</p>
          <div class="quesitos-bars">${barsHtml || '<p class="empty-cell">Sem notas neste recorte.</p>'}</div>
        </article>

        <article class="data-panel pad-panel">
          <header class="panel-header" style="margin-bottom:10px;">
            <div>
              <h2>Evolução das Notas (Inflação Histórica)</h2>
              <p class="panel-desc">Média anual das notas apuradas no recorte.</p>
            </div>
            <select id="qTrendSel" class="compact-search" aria-label="Escolher quesito">
              <option value="all" ${state.qTrendKey === "all" ? "selected" : ""}>Média dos 9 quesitos</option>
              ${QUESITOS.map((q) => `<option value="${q.key}" ${state.qTrendKey === q.key ? "selected" : ""}>${esc(q.name)}</option>`).join("")}
            </select>
          </header>
          ${trendSvg}
        </article>
      </div>

      <article class="data-panel" style="margin-top:18px;">
        <header class="panel-header">
          <div>
            <h2>Média, % de Notas 10 e Perda em Décimos</h2>
            <p class="panel-desc">Quanto cada quesito costuma tirar das escolas em média.</p>
          </div>
        </header>
        <div class="table-scroll">
          <table class="freq-table">
            <thead>
              <tr>
                <th>Quesito</th>
                <th class="col-num">Amostra</th>
                <th class="col-num">Nota Média</th>
                <th class="col-num">Perda Média</th>
                <th class="col-num">% Nota Máxima</th>
                <th class="col-num">Dif. Top 3 × Base</th>
              </tr>
            </thead>
            <tbody>
              ${qStats.map((q) => `<tr>
                <td><strong>${esc(q.name)}</strong></td>
                <td class="col-num">${q.n}</td>
                <td class="col-num">${fmtDec(q.avg, 2)}</td>
                <td class="col-num">-${fmtDec(q.loss, 2)}</td>
                <td class="col-num">${fmtDec(q.pct10, 1)}%</td>
                <td class="col-num"><strong>+${fmtDec(q.sep, 2)}</strong></td>
              </tr>`).join("")}
            </tbody>
          </table>
        </div>
      </article>

      <article class="data-panel" style="margin-top:18px;">
        <header class="panel-header">
          <div>
            <h2>Mural de Gabaritos Históricos</h2>
            <p class="panel-desc">Desfiles com maior proporção de notas máximas (10,0) e maior média geral no recorte.</p>
          </div>
        </header>
        <div class="table-scroll">
          <table class="freq-table">
            <thead>
              <tr>
                <th class="col-rank">#</th>
                <th class="col-num">Ano</th>
                <th>Escola</th>
                <th>Enredo</th>
                <th class="col-num">Gabaritou</th>
                <th class="col-num">Média</th>
                <th class="col-rank">Pos.</th>
              </tr>
            </thead>
            <tbody>
              ${gabaritos.map((g, idx) => `<tr>
                <td class="col-rank">${idx + 1}</td>
                <td class="col-num"><button type="button" class="btn-link" data-open-season="${g.s.year}"><strong>${g.s.year}</strong></button></td>
                <td>${prof?.makeSchoolChip ? prof.makeSchoolChip(g.s.school_slug, g.s.school) : esc(g.s.school)}</td>
                <td><button type="button" class="btn-link" data-open-enredo="${esc(g.s.id)}">${esc(g.s.enredo || "—")}</button></td>
                <td class="col-num"><span class="badge badge-champea">${g.tens}/${g.totalQ}</span></td>
                <td class="col-num"><strong>${fmtDec(g.avg, 3)}</strong></td>
                <td class="col-rank">${g.s.posicao != null ? `${g.s.posicao}º` : "—"}</td>
              </tr>`).join("")}
            </tbody>
          </table>
        </div>
      </article>
    `;

    container.querySelector("#qGrupoSel")?.addEventListener("change", (e) => {
      state.qGrupo = e.target.value;
      renderTab();
    });
    container.querySelectorAll("[data-q-period]").forEach((b) => {
      b.addEventListener("click", () => {
        state.qPeriod = b.dataset.qPeriod;
        renderTab();
      });
    });
    container.querySelector("#qTrendSel")?.addEventListener("change", (e) => {
      state.qTrendKey = e.target.value;
      renderTab();
    });
  }

  // ---------------- SUB-ABA 3: MERCADO DE BARRACÃO ----------------
  function getSeasonRosterForMercado(year) {
    if (year === 2027) {
      return (window.FORECAST_2027?.schools || []).map((s) => ({
        school_slug: s.school_slug,
        school: s.school,
        enredo: s.enredo,
        carnavalesco: s.carnavalesco,
        interprete: s.interprete,
        direcao_bateria: s.direcao_bateria,
        casal_mspb: s.casal_mspb,
      }));
    }
    return (window.SAMBAS_DB?.sambas || []).filter(
      (s) => Number(s.year) === year && s.grupo === "Grupo Especial"
    );
  }

  function renderMercadoSub(container) {
    const prof = window.SAMBAS_PROFILES;
    const splitNames = prof?.splitPersonNames || ((v) => (v ? [String(v)] : []));
    const normKey = prof?.normPersonKey || ((v) => String(v || "").toLowerCase().trim());

    const yearsAvailable = [];
    for (let y = 2027; y >= 1985; y--) {
      if (y === 2021) continue;
      yearsAvailable.push(y);
    }
    const yCur = (!window.FORECAST_2027 && state.mercadoYear === 2027) ? 2026 : state.mercadoYear;
    const yPrev = yCur === 2022 ? 2020 : yCur - 1;

    const curList = getSeasonRosterForMercado(yCur);
    const prevList = getSeasonRosterForMercado(yPrev);

    const prevBySchool = new Map(prevList.map((s) => [s.school_slug, s]));
    const activeRoles = state.mercadoRole === "all"
      ? MERCADO_ROLES
      : MERCADO_ROLES.filter((r) => r.key === state.mercadoRole);

    // Mapeia onde cada pessoa estava no ano anterior
    const prevWhere = new Map(); // personKey -> [{ school, slug, roleLabel }]
    for (const s of prevList) {
      for (const rl of MERCADO_ROLES) {
        for (const nm of splitNames(s[rl.key])) {
          const pk = normKey(nm);
          if (!pk) continue;
          if (!prevWhere.has(pk)) prevWhere.set(pk, []);
          prevWhere.get(pk).push({ school: s.school, slug: s.school_slug, roleLabel: rl.label, name: nm });
        }
      }
    }

    const directTransfers = [];
    let totalChanges = 0;
    let intactSchools = 0;
    let novidadesCount = 0;

    const schoolCards = curList.slice().sort((a, b) => a.school.localeCompare(b.school, "pt-BR")).map((cur) => {
      const prev = prevBySchool.get(cur.school_slug);
      let changedAny = false;
      const roleCells = activeRoles.map((rl) => {
        const curNames = splitNames(cur[rl.key]);
        const prevNames = prev ? splitNames(prev[rl.key]) : [];
        const curKeys = new Set(curNames.map(normKey));
        const prevKeys = new Set(prevNames.map(normKey));

        const stayed = curNames.filter((n) => prevKeys.has(normKey(n)));
        const arrived = curNames.filter((n) => !prevKeys.has(normKey(n)));
        const left = prevNames.filter((n) => !curKeys.has(normKey(n)));

        if (!prev) {
          return { label: rl.label, status: "new_school", curNames, left: [], arrived: curNames };
        }
        if (arrived.length === 0 && left.length === 0) {
          return { label: rl.label, status: "kept", curNames };
        }
        changedAny = true;
        totalChanges += 1;

        for (const nm of arrived) {
          const pk = normKey(nm);
          const origins = (prevWhere.get(pk) || []).filter((o) => o.slug !== cur.school_slug);
          if (origins.length) {
            directTransfers.push({
              name: nm,
              key: pk,
              roleLabel: rl.label,
              fromSchool: origins[0].school,
              fromSlug: origins[0].slug,
              toSchool: cur.school,
              toSlug: cur.school_slug,
            });
          } else {
            novidadesCount += 1;
          }
        }
        return { label: rl.label, status: "changed", curNames, stayed, arrived, left };
      });

      if (prev && !changedAny) intactSchools += 1;
      return { cur, prev, roleCells };
    });

    const transfersHtml = directTransfers.length
      ? `<div class="mercado-transfers-grid">
          ${directTransfers.map((t) => `
            <div class="mercado-transfer-card">
              <div class="mercado-transfer-top">
                <button type="button" class="entity-link" data-open-person="${esc(t.key)}"><strong>${esc(t.name)}</strong></button>
                <span class="badge badge-role">${esc(t.roleLabel)}</span>
              </div>
              <div class="mercado-transfer-move">
                ${prof?.makeSchoolChip ? prof.makeSchoolChip(t.fromSlug, t.fromSchool) : esc(t.fromSchool)}
                <span class="mercado-arrow">→</span>
                ${prof?.makeSchoolChip ? prof.makeSchoolChip(t.toSlug, t.toSchool) : esc(t.toSchool)}
              </div>
            </div>
          `).join("")}
        </div>`
      : '<p class="empty-cell">Nenhuma transferência direta registrada entre escolas do Grupo Especial neste filtro.</p>';

    const schoolsRowsHtml = schoolCards.map(({ cur, prev, roleCells }) => {
      const th = prof?.getSchoolTheme ? prof.getSchoolTheme(cur.school_slug, cur.school) : { primary: "#334155", secondary: "#fff" };
      return `
        <article class="mercado-school-card" style="--club-primary:${th.primary};--club-secondary:${th.secondary};">
          <div class="mercado-school-head">
            <div style="display:flex;align-items:center;gap:8px;">
              <span class="school-dot" style="background:${th.primary};border-color:${th.secondary};"></span>
              <button type="button" class="entity-link" data-open-school="${esc(cur.school_slug)}"><strong>${esc(cur.school)}</strong></button>
            </div>
            ${!prev ? '<span class="badge badge-podio">Subiu / Retornou</span>' : ""}
          </div>
          <div class="mercado-roles-list">
            ${roleCells.map((rc) => {
              if (rc.status === "kept") {
                const chip = prof?.makePersonChipsFromRaw ? prof.makePersonChipsFromRaw(rc.curNames.join(" e ")) : esc(rc.curNames.join(", "));
                return `<div class="mercado-role-row">
                  <span class="mercado-role-name">${esc(rc.label)}</span>
                  <div class="mercado-role-val">${chip || "—"} <span class="mercado-status-pill is-kept">Manteve</span></div>
                </div>`;
              }
              if (rc.status === "new_school") {
                const chip = prof?.makePersonChipsFromRaw ? prof.makePersonChipsFromRaw(rc.curNames.join(" e ")) : esc(rc.curNames.join(", "));
                return `<div class="mercado-role-row">
                  <span class="mercado-role-name">${esc(rc.label)}</span>
                  <div class="mercado-role-val">${chip || "—"} <span class="mercado-status-pill is-new">Acesso</span></div>
                </div>`;
              }
              const arrHtml = rc.arrived.length ? (prof?.makePersonChipsFromRaw ? prof.makePersonChipsFromRaw(rc.arrived.join(" e ")) : esc(rc.arrived.join(", "))) : "—";
              const leftTxt = rc.left.length ? `<small class="mercado-left">Saiu: ${esc(rc.left.join(", "))}</small>` : "";
              return `<div class="mercado-role-row">
                <span class="mercado-role-name">${esc(rc.label)}</span>
                <div class="mercado-role-val">
                  <div>${arrHtml} <span class="mercado-status-pill is-changed">Troca</span></div>
                  ${leftTxt}
                </div>
              </div>`;
            }).join("")}
          </div>
        </article>
      `;
    }).join("");

    container.innerHTML = `
      ${renderSubNav()}
      <article class="data-panel pad-panel" style="margin-bottom:16px;">
        <header class="panel-header" style="margin-bottom:12px;">
          <div>
            <h1>Mercado de Barracão · ${yPrev} → ${yCur}</h1>
            <p class="panel-desc">Dança das cadeiras do Grupo Especial entre duas temporadas consecutivas.</p>
          </div>
          <div style="display:flex;gap:8px;align-items:center;flex-wrap:wrap;">
            <select id="mercadoYearSel" class="compact-search" aria-label="Janela de temporada">
              ${yearsAvailable.map((y) => {
                const yp = y === 2022 ? 2020 : y - 1;
                return `<option value="${y}" ${y === yCur ? "selected" : ""}>${yp} → ${y}</option>`;
              }).join("")}
            </select>
            <select id="mercadoRoleSel" class="compact-search" aria-label="Filtrar cargo">
              <option value="all" ${state.mercadoRole === "all" ? "selected" : ""}>Todos os 4 cargos</option>
              ${MERCADO_ROLES.map((r) => `<option value="${r.key}" ${state.mercadoRole === r.key ? "selected" : ""}>${esc(r.label)}</option>`).join("")}
            </select>
            <button type="button" class="btn-secondary btn-sm btn-copy-link" data-copy-link="/mercado">Copiar link</button>
          </div>
        </header>

        <div class="kpi-strip">
          <div class="kpi-item"><span class="kpi-label">Trocas no recorte</span><strong class="kpi-val">${totalChanges}</strong></div>
          <div class="kpi-item"><span class="kpi-label">Transferências diretas (GE)</span><strong class="kpi-val">${directTransfers.length}</strong></div>
          <div class="kpi-item"><span class="kpi-label">Escolas 100% mantidas</span><strong class="kpi-val">${intactSchools}</strong></div>
          <div class="kpi-item"><span class="kpi-label">Estreias / retornos</span><strong class="kpi-val">${novidadesCount}</strong></div>
        </div>
      </article>

      <article class="data-panel pad-panel" style="margin-bottom:18px;">
        <header class="panel-header" style="margin-bottom:12px;">
          <div>
            <h2>Transferências Diretas entre Escolas do Especial</h2>
            <p class="panel-desc">Profissionais que estavam em uma escola do Grupo Especial em ${yPrev} e assinaram com outra para ${yCur}.</p>
          </div>
        </header>
        ${transfersHtml}
      </article>

      <article class="data-panel pad-panel">
        <header class="panel-header" style="margin-bottom:12px;">
          <div>
            <h2>Quadro Completo por Escola (${yCur})</h2>
            <p class="panel-desc">Comparação cargo a cargo com a ficha técnica de ${yPrev}.</p>
          </div>
        </header>
        <div class="mercado-grid">${schoolsRowsHtml}</div>
      </article>
    `;

    container.querySelector("#mercadoYearSel")?.addEventListener("change", (e) => {
      state.mercadoYear = Number(e.target.value);
      renderTab();
    });
    container.querySelector("#mercadoRoleSel")?.addEventListener("change", (e) => {
      state.mercadoRole = e.target.value;
      renderTab();
    });
  }

  function renderTab() {
    const container = document.getElementById("tab-season");
    if (!container) return;

    if (state.sub === "quesitos") {
      renderQuesitosSub(container);
    } else if (state.sub === "mercado") {
      renderMercadoSub(container);
    } else {
      renderTemporadaSub(container);
    }

    container.querySelectorAll("[data-season-sub]").forEach((btn) => {
      btn.addEventListener("click", () => openSubTab(btn.dataset.seasonSub));
    });
  }

  document.addEventListener("click", (e) => {
    const btn = e.target.closest("[data-open-season]");
    if (btn) {
      e.preventDefault();
      e.stopPropagation();
      openSeason(Number(btn.dataset.openSeason), btn.dataset.openSeasonGrupo || "");
      return;
    }
    const qBtn = e.target.closest("[data-open-quesitos]");
    if (qBtn) {
      e.preventDefault();
      e.stopPropagation();
      openSubTab("quesitos");
      return;
    }
    const mBtn = e.target.closest("[data-open-mercado]");
    if (mBtn) {
      e.preventDefault();
      e.stopPropagation();
      openSubTab("mercado");
    }
  });

  function resetForCircuit() {
    state.year = 2026;
    state.grupo = "Grupo Especial";
    state.sub = "temporada";
  }

  window.SAMBAS_SEASON = {
    openSeason,
    openSubTab,
    renderTab,
    resetForCircuit,
  };
})();
