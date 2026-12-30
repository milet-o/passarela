(() => {
  "use strict";

  const PAGE_SIZE = 50;

  const LAYER_AFRO_CENTRAL = "Afro-brasileira (central)";
  const LAYER_AFRO_SEC = "Afro-brasileira (elemento secundário / sincretismo)";
  const LAYER_CRISTA_CENTRAL = "Cristã / Católica / Bíblica (central)";
  const LAYER_CRISTA_SEC = "Cristã / Católica / Bíblica (elemento secundário)";
  const LAYER_OUTRAS = "Outras espiritualidades / Mitologias";
  const LAYER_LAICO = "Laico (sem eixo religioso)";

  const CATEGORY_META = {
    "Religiosidade de Matriz Africana": { short: "Matriz Africana", color: "#b45309", soft: "rgba(180, 83, 9, 0.12)" },
    "Religiosidade Cristã, Bíblica & Fé Popular": { short: "Cristã / Fé Popular", color: "#4f46e5", soft: "rgba(79, 70, 229, 0.12)" },
    "Outras Mitologias & Espiritualidades": { short: "Outras Mitologias", color: "#7c3aed", soft: "rgba(124, 58, 237, 0.12)" },
    "História & Cultura Afro-Brasileira (Laica)": { short: "Afro-Brasileira (Laica)", color: "#c8102e", soft: "rgba(200, 16, 46, 0.10)" },
    "História do Brasil & Povos Originários": { short: "História & Originários", color: "#0e7c53", soft: "rgba(14, 124, 83, 0.11)" },
    "Homenagens & Biografias": { short: "Homenagens & Biografias", color: "#1d4ed8", soft: "rgba(29, 78, 216, 0.10)" },
    "Regiões, Cidades & Países": { short: "Regiões & Cidades", color: "#0f766e", soft: "rgba(15, 118, 110, 0.11)" },
    "Arte, Literatura, Folclore & Carnaval": { short: "Arte, Lit. & Folclore", color: "#9a6300", soft: "rgba(154, 99, 0, 0.11)" },
    "Sociedade, Ciência, Cotidiano & Fantasia": { short: "Sociedade & Fantasia", color: "#64748b", soft: "rgba(100, 116, 139, 0.13)" },
  };

  const LAYER_META = {
    [LAYER_AFRO_CENTRAL]: { short: "Afro (central)", color: "#b45309", soft: "rgba(180, 83, 9, 0.13)" },
    [LAYER_AFRO_SEC]: { short: "Afro (secundário)", color: "#d97706", soft: "rgba(217, 119, 6, 0.14)" },
    [LAYER_CRISTA_CENTRAL]: { short: "Cristã (central)", color: "#4f46e5", soft: "rgba(79, 70, 229, 0.13)" },
    [LAYER_CRISTA_SEC]: { short: "Cristã (secundário)", color: "#6366f1", soft: "rgba(99, 102, 241, 0.12)" },
    [LAYER_OUTRAS]: { short: "Outras esp.", color: "#7c3aed", soft: "rgba(124, 58, 237, 0.12)" },
    [LAYER_LAICO]: { short: "Laico", color: "#0e7c53", soft: "rgba(14, 124, 83, 0.11)" },
  };

  const LENS_DEFS_RJ = [
    { key: "geral_1932_2027", label: "Geral 1932–2027", short: "Geral 1932–2027", grupo: "", yearMin: 1932, yearMax: 2027 },
    { key: "grupo_especial_1932_2027", label: "Grupo Especial 1932–2027", short: "GE 1932–2027", grupo: "Grupo Especial", yearMin: 1932, yearMax: 2027 },
    { key: "grupo_especial_1984_2027", label: "Era Sambódromo 1984–2027", short: "Era Sambódromo (84–27)", grupo: "Grupo Especial", yearMin: 1984, yearMax: 2027 },
    { key: "grupo_especial_2015_2027", label: "GE 2015–2027", short: "GE 2015–2027", grupo: "Grupo Especial", yearMin: 2015, yearMax: 2027 },
    { key: "grupo_especial_2020_2027", label: "GE 2020–2027", short: "GE 2020–2027", grupo: "Grupo Especial", yearMin: 2020, yearMax: 2027 },
    { key: "grupo_especial_2027", label: "Carnaval 2027", short: "Carnaval 2027", grupo: "Grupo Especial", yearMin: 2027, yearMax: 2027 },
  ];

  const LENS_DEFS_SP = [
    { key: "geral_1949_2027", label: "Geral 1949–2027", short: "Geral 1949–2027", grupo: "", yearMin: 1949, yearMax: 2027 },
    { key: "grupo_especial_1949_2027", label: "Grupo Especial 1949–2027", short: "GE 1949–2027", grupo: "Grupo Especial", yearMin: 1949, yearMax: 2027 },
    { key: "grupo_especial_1991_2027", label: "Era Anhembi 1991–2027", short: "Era Anhembi (91–27)", grupo: "Grupo Especial", yearMin: 1991, yearMax: 2027 },
    { key: "grupo_especial_2015_2027", label: "GE 2015–2027", short: "GE 2015–2027", grupo: "Grupo Especial", yearMin: 2015, yearMax: 2027 },
    { key: "grupo_especial_2020_2027", label: "GE 2020–2027", short: "GE 2020–2027", grupo: "Grupo Especial", yearMin: 2020, yearMax: 2027 },
    { key: "grupo_especial_2027", label: "Carnaval 2027", short: "Carnaval 2027", grupo: "Grupo Especial", yearMin: 2027, yearMax: 2027 },
  ];

  const isSpCircuit = () => window.PASSARELA_CIRCUITS?.getActive?.() === "sp";
  const getLensDefs = () => (isSpCircuit() ? LENS_DEFS_SP : LENS_DEFS_RJ);
  const getDefaultLensKey = () => (isSpCircuit() ? "geral_1949_2027" : "geral_1932_2027");
  const getMinYear = () => (isSpCircuit() ? 1949 : 1932);

  const temState = {
    presetLens: "geral_1932_2027",
    grupo: "",
    yearMin: "",
    yearMax: "",
    tema: "",
    camada: "",
    decade: "",
    year: "",
    school: "",
    query: "",
    onlyDossier: false,
    onlyChamps: false,
    onlyManual: false,
    onlyHistoric: false,
    histDecade: "",
    histQuery: "",
    histShowAll: false,
    sort: "year_desc",
    page: 1,
    chartMode: "religioso", // religioso | temas
    chartScope: "ge", // ge | geral
    tableTab: "lentes", // lentes | decadas | campeas | ano2027
    expandedRowId: null,
  };

  let boundEvents = false;
  let tooltipEl = null;

  const getData = () => window.ENREDOS_TEMATICA || null;
  const getApi = () => window.SAMBAS_APP || null;
  const getProfiles = () => window.SAMBAS_PROFILES || null;

  function esc(str) {
    return String(str ?? "")
      .replace(/&/g, "&amp;")
      .replace(/</g, "&lt;")
      .replace(/>/g, "&gt;")
      .replace(/"/g, "&quot;")
      .replace(/'/g, "&#39;");
  }

  function normSearch(str) {
    return String(str ?? "")
      .toLowerCase()
      .normalize("NFD")
      .replace(/[\u0300-\u036f]/g, "");
  }

  function fmtInt(n) {
    return Number(n || 0).toLocaleString("pt-BR");
  }

  function fmtPct(v, digits = 1) {
    return `${Number(v || 0).toFixed(digits).replace(".", ",")}%`;
  }

  function summarizeRows(rows, categories) {
    const n = rows.length;
    const temaCounts = Object.create(null);
    const camadaCounts = Object.create(null);
    for (const c of categories) temaCounts[c] = 0;
    for (const k of Object.keys(LAYER_META)) camadaCounts[k] = 0;

    for (const r of rows) {
      temaCounts[r.tema_principal] = (temaCounts[r.tema_principal] || 0) + 1;
      camadaCounts[r.camada_religiosa] = (camadaCounts[r.camada_religiosa] || 0) + 1;
    }

    const afroEst = camadaCounts[LAYER_AFRO_CENTRAL] || 0;
    const afroSec = camadaCounts[LAYER_AFRO_SEC] || 0;
    const crisEst = camadaCounts[LAYER_CRISTA_CENTRAL] || 0;
    const crisSec = camadaCounts[LAYER_CRISTA_SEC] || 0;
    const outras = camadaCounts[LAYER_OUTRAS] || 0;
    const laico = camadaCounts[LAYER_LAICO] || 0;

    const pct = (c) => (n ? (100 * c) / n : 0);

    return {
      n,
      temaCounts,
      camadaCounts,
      afroEst,
      afroSec,
      afroAmplo: afroEst + afroSec,
      crisEst,
      crisSec,
      crisAmplo: crisEst + crisSec,
      outras,
      laico,
      pct,
    };
  }

  function getFilteredRows(data) {
    const all = data.enredos || [];
    const qNorm = normSearch(temState.query.trim());
    const yMin = temState.yearMin !== "" ? Number(temState.yearMin) : null;
    const yMax = temState.yearMax !== "" ? Number(temState.yearMax) : null;
    const yExact = temState.year !== "" ? Number(temState.year) : null;

    const out = all.filter((r) => {
      if (temState.grupo && r.grupo !== temState.grupo) return false;
      if (yMin !== null && r.year < yMin) return false;
      if (yMax !== null && r.year > yMax) return false;
      if (temState.decade && r.decade !== temState.decade) return false;
      if (yExact !== null && r.year !== yExact) return false;
      if (temState.school && r.school_slug !== temState.school) return false;
      if (temState.tema && r.tema_principal !== temState.tema) return false;
      if (temState.camada) {
        if (temState.camada === "__afro_amplo__") {
          if (r.camada_religiosa !== LAYER_AFRO_CENTRAL && r.camada_religiosa !== LAYER_AFRO_SEC) return false;
        } else if (temState.camada === "__crista_amplo__") {
          if (r.camada_religiosa !== LAYER_CRISTA_CENTRAL && r.camada_religiosa !== LAYER_CRISTA_SEC) return false;
        } else if (r.camada_religiosa !== temState.camada) {
          return false;
        }
      }
      if (temState.onlyDossier && !r.has_dossier) return false;
      if (temState.onlyChamps && !r.is_campea) return false;
      if (temState.onlyManual && r.confianca !== "auditado_manual") return false;
      if (temState.onlyHistoric && !window.ENREDOS_EDITORIAL?.index?.[r.id]?.historico_enriquecido) return false;
      if (qNorm) {
        const hay = normSearch(`${r.enredo} ${r.school} ${r.tema_principal} ${r.camada_religiosa} ${r.justificativa || ""}`);
        if (!hay.includes(qNorm)) return false;
      }
      return true;
    });

    out.sort((a, b) => {
      switch (temState.sort) {
        case "year_asc":
          return a.year - b.year || a.school.localeCompare(b.school, "pt-BR");
        case "school_asc":
          return a.school.localeCompare(b.school, "pt-BR") || b.year - a.year;
        case "enredo_asc":
          return a.enredo.localeCompare(b.enredo, "pt-BR");
        case "tema_asc":
          return a.tema_principal.localeCompare(b.tema_principal, "pt-BR") || b.year - a.year;
        case "pos_asc": {
          const pa = a.posicao ?? 999;
          const pb = b.posicao ?? 999;
          return pa - pb || b.year - a.year;
        }
        case "year_desc":
        default:
          return b.year - a.year || (a.grupo === "Grupo Especial" ? -1 : 1) - (b.grupo === "Grupo Especial" ? -1 : 1) || a.school.localeCompare(b.school, "pt-BR");
      }
    });

    return out;
  }

  function ensureTooltip() {
    if (tooltipEl && document.body.contains(tooltipEl)) return tooltipEl;
    tooltipEl = document.createElement("div");
    tooltipEl.className = "tem-tooltip hidden";
    tooltipEl.setAttribute("role", "status");
    document.body.appendChild(tooltipEl);
    return tooltipEl;
  }

  function showTooltip(html, evt) {
    const el = ensureTooltip();
    el.innerHTML = html;
    el.classList.remove("hidden");
    const pad = 14;
    const rect = el.getBoundingClientRect();
    let left = evt.clientX + pad;
    let top = evt.clientY - rect.height - 10;
    if (left + rect.width > window.innerWidth - 10) {
      left = evt.clientX - rect.width - pad;
    }
    if (left < 10) left = 10;
    if (top < 10) top = evt.clientY + 18;
    el.style.left = `${left}px`;
    el.style.top = `${top}px`;
  }

  function hideTooltip() {
    if (tooltipEl) tooltipEl.classList.add("hidden");
  }

  function buildEvolutionLineSvg(decadesObj, scopeLabel) {
    const decKeys = Object.keys(decadesObj).sort();
    if (!decKeys.length) return '<p class="empty-cell">Sem dados de década.</p>';

    const W = 940;
    const H = 310;
    const m = { top: 24, right: 28, bottom: 44, left: 48 };
    const iw = W - m.left - m.right;
    const ih = H - m.top - m.bottom;

    const xOf = (i) => (decKeys.length === 1 ? m.left + iw / 2 : m.left + (i * iw) / (decKeys.length - 1));
    const yOf = (pct) => m.top + ih - (Math.max(0, Math.min(100, pct)) / 100) * ih;

    const series = [
      { key: "laico", label: "Laico (sem eixo religioso)", color: "#0e7c53", dash: "", width: 2.6, get: (s) => s.laico?.pct ?? 0, cnt: (s) => s.laico?.count ?? 0, area: true },
      { key: "afro_amp", label: "Matriz Africana (amplo)", color: "#d97706", dash: "", width: 2.4, get: (s) => s.afro_amplo?.pct ?? 0, cnt: (s) => s.afro_amplo?.count ?? 0 },
      { key: "afro_est", label: "Matriz Africana (estrito)", color: "#92400e", dash: "5 4", width: 2.1, get: (s) => s.afro_estrito?.pct ?? 0, cnt: (s) => s.afro_estrito?.count ?? 0 },
      { key: "crista_amp", label: "Cristã / Católica (amplo)", color: "#4f46e5", dash: "", width: 2.0, get: (s) => s.crista_amplo?.pct ?? 0, cnt: (s) => s.crista_amplo?.count ?? 0 },
      { key: "outras", label: "Outras espiritualidades", color: "#7c3aed", dash: "2 3", width: 1.8, get: (s) => s.outras_esp?.pct ?? 0, cnt: (s) => s.outras_esp?.count ?? 0 },
    ];

    const yTicks = [0, 25, 50, 75, 100];
    let gridHtml = yTicks
      .map((t) => {
        const y = yOf(t).toFixed(1);
        return `<line x1="${m.left}" y1="${y}" x2="${W - m.right}" y2="${y}" class="tem-grid-line" />
                <text x="${m.left - 8}" y="${Number(y) + 4}" text-anchor="end" class="tem-axis-label">${t}%</text>`;
      })
      .join("");

    let xLabelsHtml = decKeys
      .map((dk, i) => {
        const x = xOf(i).toFixed(1);
        const s = decadesObj[dk];
        return `<text x="${x}" y="${H - 22}" text-anchor="middle" class="tem-axis-label tem-axis-x">${esc(dk)}</text>
                <text x="${x}" y="${H - 8}" text-anchor="middle" class="tem-axis-sub">n=${s.n}</text>`;
      })
      .join("");

    let areaHtml = "";
    let linesHtml = "";
    let dotsHtml = "";

    for (const ser of series) {
      const pts = decKeys.map((dk, i) => {
        const s = decadesObj[dk];
        return { x: xOf(i), y: yOf(ser.get(s)), val: ser.get(s), cnt: ser.cnt(s), n: s.n, dk };
      });
      const pathD = pts.map((p, i) => `${i === 0 ? "M" : "L"}${p.x.toFixed(1)},${p.y.toFixed(1)}`).join(" ");
      if (ser.area) {
        const baseY = yOf(0).toFixed(1);
        const areaD = `${pathD} L${pts[pts.length - 1].x.toFixed(1)},${baseY} L${pts[0].x.toFixed(1)},${baseY} Z`;
        areaHtml += `<path d="${areaD}" fill="${ser.color}" opacity="0.08"></path>`;
      }
      linesHtml += `<path d="${pathD}" fill="none" stroke="${ser.color}" stroke-width="${ser.width}" ${ser.dash ? `stroke-dasharray="${ser.dash}"` : ""} stroke-linejoin="round" stroke-linecap="round"></path>`;

      for (const p of pts) {
        if (!p) continue;
        const tip = `<strong>${esc(p.dk)} · ${esc(scopeLabel)}</strong><br>${esc(ser.label)}: <strong>${fmtPct(p.val, 1)}</strong> (${p.cnt} de ${p.n})`;
        dotsHtml += `<circle cx="${p.x.toFixed(1)}" cy="${p.y.toFixed(1)}" r="4.5" fill="${ser.color}" stroke="var(--surface)" stroke-width="1.5" class="tem-chart-hit" data-tip="${esc(tip)}" data-filter-decade="${esc(p.dk)}"></circle>`;
      }
    }

    const legendHtml = series
      .map(
        (ser) => `<span class="tem-legend-item">
          <span class="tem-legend-line" style="background:${ser.color};${ser.dash ? `background:repeating-linear-gradient(90deg,${ser.color} 0 5px,transparent 5px 8px);` : ""}"></span>
          <span>${esc(ser.label)}</span>
        </span>`
      )
      .join("");

    return `
      <div class="tem-svg-wrap">
        <svg viewBox="0 0 ${W} ${H}" class="tem-svg" role="img" aria-label="Evolução percentual do eixo religioso por década">
          ${gridHtml}
          ${areaHtml}
          ${linesHtml}
          ${dotsHtml}
          ${xLabelsHtml}
        </svg>
      </div>
      <div class="tem-legend">${legendHtml}</div>
    `;
  }

  function buildEvolutionStackedSvg(decadesObj, categories, scopeLabel) {
    const decKeys = Object.keys(decadesObj).sort();
    if (!decKeys.length) return '<p class="empty-cell">Sem dados de década.</p>';

    const W = 940;
    const H = 330;
    const m = { top: 20, right: 20, bottom: 44, left: 48 };
    const iw = W - m.left - m.right;
    const ih = H - m.top - m.bottom;

    const slot = iw / decKeys.length;
    const barW = Math.min(58, slot * 0.68);
    const yOf = (pct) => m.top + ih - (pct / 100) * ih;

    const gridHtml = [0, 25, 50, 75, 100]
      .map((t) => {
        const y = yOf(t).toFixed(1);
        return `<line x1="${m.left}" y1="${y}" x2="${W - m.right}" y2="${y}" class="tem-grid-line" />
                <text x="${m.left - 8}" y="${Number(y) + 4}" text-anchor="end" class="tem-axis-label">${t}%</text>`;
      })
      .join("");

    let barsHtml = "";
    let xLabelsHtml = "";

    decKeys.forEach((dk, i) => {
      const s = decadesObj[dk];
      const cx = m.left + i * slot + slot / 2;
      const bx = cx - barW / 2;
      let acc = 0;

      for (const cat of categories) {
        const item = s.temas[cat] || { count: 0, pct: 0 };
        if (item.count <= 0) continue;
        const yTop = yOf(acc + item.pct);
        const yBot = yOf(acc);
        const bh = Math.max(0.8, yBot - yTop);
        const meta = CATEGORY_META[cat] || { color: "#64748b", short: cat };
        const tip = `<strong>${esc(dk)} · ${esc(scopeLabel)}</strong><br>${esc(cat)}: <strong>${fmtPct(item.pct, 1)}</strong> (${item.count} de ${s.n})<br><span class="tem-tip-hint">Clique para filtrar</span>`;
        barsHtml += `<rect x="${bx.toFixed(1)}" y="${yTop.toFixed(1)}" width="${barW.toFixed(1)}" height="${bh.toFixed(1)}" fill="${meta.color}" stroke="#ffffff" stroke-width="0.6" class="tem-chart-hit" data-tip="${esc(tip)}" data-filter-decade="${esc(dk)}" data-filter-tema="${esc(cat)}"></rect>`;
        acc += item.pct;
      }

      xLabelsHtml += `<text x="${cx.toFixed(1)}" y="${H - 22}" text-anchor="middle" class="tem-axis-label tem-axis-x">${esc(dk)}</text>
                      <text x="${cx.toFixed(1)}" y="${H - 8}" text-anchor="middle" class="tem-axis-sub">n=${s.n}</text>`;
    });

    const legendHtml = categories
      .map((cat) => {
        const meta = CATEGORY_META[cat] || { color: "#64748b", short: cat };
        return `<button type="button" class="tem-legend-btn" data-toggle-tema="${esc(cat)}">
          <span class="tem-legend-swatch" style="background:${meta.color};"></span>
          <span>${esc(meta.short)}</span>
        </button>`;
      })
      .join("");

    return `
      <div class="tem-svg-wrap">
        <svg viewBox="0 0 ${W} ${H}" class="tem-svg" role="img" aria-label="Distribuição das 9 categorias temáticas por década">
          ${gridHtml}
          ${barsHtml}
          ${xLabelsHtml}
        </svg>
      </div>
      <div class="tem-legend tem-legend-wrap">${legendHtml}</div>
    `;
  }

  function buildCategoriesBarsHtml(stats, categories) {
    const ordered = categories
      .map((cat) => ({ cat, count: stats.temaCounts[cat] || 0, pct: stats.pct(stats.temaCounts[cat] || 0) }))
      .sort((a, b) => b.count - a.count);
    const maxPct = Math.max(10, ...ordered.map((x) => x.pct));

    return `<div class="tem-hbar-list">
      ${ordered
        .map((item) => {
          const meta = CATEGORY_META[item.cat] || { color: "#64748b" };
          const w = Math.max(item.count > 0 ? 1.5 : 0, (item.pct / maxPct) * 100);
          const isAct = temState.tema === item.cat;
          return `<button type="button" class="tem-hbar-row ${isAct ? "is-active" : ""}" data-toggle-tema="${esc(item.cat)}" title="Filtrar enredos por ${esc(item.cat)}">
            <span class="tem-hbar-label">${esc(item.cat)}</span>
            <span class="tem-hbar-track">
              <span class="tem-hbar-fill" style="width:${w.toFixed(1)}%;background:${meta.color};"></span>
            </span>
            <span class="tem-hbar-val"><strong>${fmtInt(item.count)}</strong> <small>${fmtPct(item.pct, 1)}</small></span>
          </button>`;
        })
        .join("")}
    </div>`;
  }

  const HIST_DECADE_BUCKETS = [
    { key: "", label: "Todos" },
    { key: "2000s", label: "2000s", match: (y) => y >= 2000 && y <= 2009 },
    { key: "1990s", label: "1990s", match: (y) => y >= 1990 && y <= 1999 },
    { key: "1980s", label: "1980s", match: (y) => y >= 1980 && y <= 1989 },
    { key: "1970s", label: "1970s", match: (y) => y >= 1970 && y <= 1979 },
    { key: "1960s", label: "1960s", match: (y) => y >= 1960 && y <= 1969 },
    { key: "1950s", label: "1950s", match: (y) => y >= 1950 && y <= 1959 },
    { key: "1930s_40s", label: "1930s–40s", match: (y) => y >= 1930 && y <= 1949 },
  ];

  function getHistoricEntries(data) {
    const edIdx = window.ENREDOS_EDITORIAL?.index || {};
    const list = (data.enredos || [])
      .filter((r) => Boolean(edIdx[r.id]?.historico_enriquecido))
      .map((r) => ({ rec: r, meta: edIdx[r.id] }));

    list.sort((a, b) => {
      if (a.rec.id === "beija-flor-de-nilopolis-1989") return -1;
      if (b.rec.id === "beija-flor-de-nilopolis-1989") return 1;
      return b.rec.year - a.rec.year || a.rec.school.localeCompare(b.rec.school, "pt-BR");
    });
    return list;
  }

  function renderHistoricGridHtml(entries) {
    const qNorm = normSearch(temState.histQuery.trim());
    const bucket = HIST_DECADE_BUCKETS.find((b) => b.key === temState.histDecade);
    const filtered = entries.filter(({ rec, meta }) => {
      if (bucket && bucket.match && !bucket.match(rec.year)) return false;
      if (qNorm) {
        const hay = normSearch(`${rec.enredo} ${rec.school} ${rec.year} ${meta.subtitulo_editorial || ""}`);
        if (!hay.includes(qNorm)) return false;
      }
      return true;
    });

    const isFiltered = Boolean(temState.histDecade || qNorm);
    const limit = isFiltered || temState.histShowAll ? filtered.length : 12;
    const visible = filtered.slice(0, limit);

    if (!visible.length) {
      return `<p class="empty-cell" style="padding:18px 0;">Nenhum dossiê histórico encontrado para esse filtro.</p>`;
    }

    const cardsHtml = visible
      .map(({ rec, meta }) => {
        const isFlagship = rec.id === "beija-flor-de-nilopolis-1989";
        const badges = [];
        if (isFlagship) badges.push('<span class="tem-hist-chip is-flagship">Modelo-base</span>');
        if (meta.fotos_count > 0) badges.push(`<span class="tem-hist-chip">${meta.fotos_count} foto${meta.fotos_count > 1 ? "s" : ""}</span>`);
        if (meta.imprensa_count > 0) badges.push(`<span class="tem-hist-chip">${meta.imprensa_count} jornal${meta.imprensa_count > 1 ? "is" : ""}</span>`);
        if (meta.ann_count > 0) badges.push(`<span class="tem-hist-chip">${meta.ann_count} notas</span>`);

        const posLabel = rec.is_campea ? "Campeã" : rec.posicao != null ? `${rec.posicao}º lugar` : "";

        return `<button type="button" class="tem-hist-card${isFlagship ? " is-flagship" : ""}" data-open-enredo="${esc(rec.id)}">
          <div class="tem-hist-top">
            <span class="tem-hist-year">${rec.year}</span>
            <span class="tem-hist-school">${esc(rec.school)}</span>
            ${posLabel ? `<span class="tem-hist-pos${rec.is_campea ? " is-champ" : ""}">${esc(posLabel)}</span>` : ""}
          </div>
          <h3 class="tem-hist-title">${esc(rec.enredo)}</h3>
          ${meta.subtitulo_editorial ? `<p class="tem-hist-sub">${esc(meta.subtitulo_editorial)}</p>` : ""}
          <div class="tem-hist-badges">${badges.join("")}</div>
        </button>`;
      })
      .join("");

    const footerHtml =
      !isFiltered && filtered.length > 12
        ? `<div class="tem-hist-foot">
            <button type="button" class="btn-secondary" id="btnTemHistToggleAll">
              ${temState.histShowAll ? "Recolher vitrine (mostrar 12)" : `Ver todos os ${filtered.length} dossiês históricos`}
            </button>
          </div>`
        : isFiltered
          ? `<div class="tem-hist-foot"><span class="pct-sub">Mostrando ${filtered.length} de ${entries.length} dossiês históricos</span></div>`
          : "";

    return `<div class="tem-hist-grid">${cardsHtml}</div>${footerHtml}`;
  }

  function buildHistoricShowcaseHtml(data) {
    const entries = getHistoricEntries(data);
    if (!entries.length) return "";

    const totalFotos = entries.reduce((acc, x) => acc + (x.meta.fotos_count || 0), 0);
    const totalImprensa = entries.reduce((acc, x) => acc + (x.meta.imprensa_count || 0), 0);

    const pillsHtml = HIST_DECADE_BUCKETS.map((b) => {
      const cnt = b.match ? entries.filter((x) => b.match(x.rec.year)).length : entries.length;
      if (b.key && cnt === 0) return "";
      const active = temState.histDecade === b.key ? "active" : "";
      return `<button type="button" class="tem-hist-pill ${active}" data-hist-decade="${esc(b.key)}">${esc(b.label)} <span>${cnt}</span></button>`;
    }).join("");

    return `<article class="data-panel tem-panel-gap tem-historic-showcase" id="temHistoricShowcase">
      <header class="tem-hist-header">
        <div>
          <span class="tem-hist-kicker">Acervo Especial · 1932–2009</span>
          <h2>Enredos Históricos</h2>
          <p class="panel-desc">Explore todos os <strong>${entries.length}</strong> dossiês históricos enriquecidos com linha do tempo, <strong>${fmtInt(totalFotos)}</strong> fotos de licença aberta e <strong>${fmtInt(totalImprensa)}</strong> registros na Hemeroteca Digital.</p>
        </div>
        <div class="tem-hist-search-wrap">
          <input type="search" id="temHistSearch" value="${esc(temState.histQuery)}" placeholder="Buscar nos históricos (ex.: Ratos, Kizomba, Aquarela…)" autocomplete="off">
        </div>
      </header>
      <div class="tem-hist-decade-pills" role="group" aria-label="Filtrar enredos históricos por década">
        ${pillsHtml}
      </div>
      <div id="temHistoricGridWrap">${renderHistoricGridHtml(entries)}</div>
    </article>`;
  }

  function updateHistoricShowcase(container, data) {
    const wrap = container.querySelector("#temHistoricGridWrap");
    if (!wrap) return;
    wrap.innerHTML = renderHistoricGridHtml(getHistoricEntries(data));
    container.querySelectorAll("[data-hist-decade]").forEach((btn) => {
      btn.classList.toggle("active", btn.dataset.histDecade === temState.histDecade);
    });
  }

  function buildLensesComparisonHtml(data) {
    return `<div class="tem-lens-compare">
      ${getLensDefs().map((ld) => {
        const s = data.lentes?.[ld.key];
        if (!s || !s.camadas) return "";
        const afroEst = s.camadas[LAYER_AFRO_CENTRAL]?.pct || 0;
        const afroSec = s.camadas[LAYER_AFRO_SEC]?.pct || 0;
        const crisEst = s.camadas[LAYER_CRISTA_CENTRAL]?.pct || 0;
        const crisSec = s.camadas[LAYER_CRISTA_SEC]?.pct || 0;
        const outras = s.outras_esp?.pct || 0;
        const laico = s.laico?.pct || 0;

        const segs = [
          { label: "Afro (central)", pct: afroEst, count: s.camadas[LAYER_AFRO_CENTRAL]?.count || 0, color: "#92400e" },
          { label: "Afro (secundário/sincretismo)", pct: afroSec, count: s.camadas[LAYER_AFRO_SEC]?.count || 0, color: "#d97706" },
          { label: "Cristã (central)", pct: crisEst, count: s.camadas[LAYER_CRISTA_CENTRAL]?.count || 0, color: "#4338ca" },
          { label: "Cristã (secundário)", pct: crisSec, count: s.camadas[LAYER_CRISTA_SEC]?.count || 0, color: "#818cf8" },
          { label: "Outras espiritualidades", pct: outras, count: s.outras_esp?.count || 0, color: "#7c3aed" },
          { label: "Laico (sem eixo religioso)", pct: laico, count: s.laico?.count || 0, color: "#0e7c53" },
        ];

        const barInner = segs
          .filter((sg) => sg.pct > 0)
          .map((sg) => {
            const tip = `<strong>${esc(ld.label)}</strong><br>${esc(sg.label)}: <strong>${fmtPct(sg.pct, 1)}</strong> (${sg.count} de ${s.n})`;
            return `<span class="tem-stack-seg tem-chart-hit" style="width:${sg.pct.toFixed(2)}%;background:${sg.color};" data-tip="${esc(tip)}"></span>`;
          })
          .join("");

        return `<div class="tem-lens-row ${temState.presetLens === ld.key ? "is-active" : ""}">
          <div class="tem-lens-meta">
            <button type="button" class="tem-lens-link" data-preset-lens="${esc(ld.key)}">${esc(ld.short)}</button>
            <span class="tem-lens-n">n=${fmtInt(s.n)} · <strong>${fmtPct(laico, 1)}</strong> laico</span>
          </div>
          <div class="tem-stack-bar">${barInner}</div>
        </div>`;
      }).join("")}
      <div class="tem-legend tem-legend-wrap" style="margin-top:10px;">
        <span class="tem-legend-item"><span class="tem-legend-swatch" style="background:#92400e;"></span>Afro central</span>
        <span class="tem-legend-item"><span class="tem-legend-swatch" style="background:#d97706;"></span>Afro secund.</span>
        <span class="tem-legend-item"><span class="tem-legend-swatch" style="background:#4338ca;"></span>Cristã central</span>
        <span class="tem-legend-item"><span class="tem-legend-swatch" style="background:#818cf8;"></span>Cristã secund.</span>
        <span class="tem-legend-item"><span class="tem-legend-swatch" style="background:#7c3aed;"></span>Outras esp.</span>
        <span class="tem-legend-item"><span class="tem-legend-swatch" style="background:#0e7c53;"></span>Laico</span>
      </div>
    </div>`;
  }

  function buildAnalyticalTableHtml(data) {
    if (temState.tableTab === "decadas") {
      const decObj = temState.chartScope === "geral" ? data.por_decada_geral : data.por_decada_ge;
      const keys = Object.keys(decObj).sort();
      return `<div class="table-scroll">
        <table class="data-table">
          <thead>
            <tr>
              <th>Década</th>
              <th class="col-num">Desfiles</th>
              <th class="col-num">Afro (estrito)</th>
              <th class="col-num">Afro (amplo)</th>
              <th class="col-num">Cristã (estrito)</th>
              <th class="col-num">Cristã (amplo)</th>
              <th class="col-num">Outras esp.</th>
              <th class="col-num">Laico</th>
            </tr>
          </thead>
          <tbody>
            ${keys
              .map((dk) => {
                const s = decObj[dk];
                if (!s || !s.afro_estrito) return "";
                return `<tr>
                  <td><button type="button" class="btn-link" data-filter-decade-btn="${esc(dk)}"><strong>${esc(dk)}</strong></button></td>
                  <td class="col-num">${fmtInt(s.n)}</td>
                  <td class="col-num">${fmtInt(s.afro_estrito?.count)} <small class="muted-pct">(${fmtPct(s.afro_estrito?.pct, 1)})</small></td>
                  <td class="col-num"><strong>${fmtInt(s.afro_amplo?.count)}</strong> <small class="muted-pct">(${fmtPct(s.afro_amplo?.pct, 1)})</small></td>
                  <td class="col-num">${fmtInt(s.crista_estrito?.count)} <small class="muted-pct">(${fmtPct(s.crista_estrito?.pct, 1)})</small></td>
                  <td class="col-num">${fmtInt(s.crista_amplo?.count)} <small class="muted-pct">(${fmtPct(s.crista_amplo?.pct, 1)})</small></td>
                  <td class="col-num">${fmtInt(s.outras_esp?.count)} <small class="muted-pct">(${fmtPct(s.outras_esp?.pct, 1)})</small></td>
                  <td class="col-num"><strong style="color:var(--forest-ink);">${fmtInt(s.laico?.count)}</strong> <small class="muted-pct">(${fmtPct(s.laico?.pct, 1)})</small></td>
                </tr>`;
              })
              .join("")}
          </tbody>
        </table>
      </div>`;
    }

    if (temState.tableTab === "campeas") {
      const sp = isSpCircuit();
      const perf = data.desempenho_ge_anhembi_1991_2026 || data.desempenho_ge_1984_2026 || {};
      const periodLbl = sp ? "1991–2026" : "1984–2026";
      const rows = Object.entries(perf).sort((a, b) => b[1].taxa_campea_pct - a[1].taxa_campea_pct);
      const maxRate = Math.max(10, ...rows.map((r) => r[1].taxa_campea_pct));
      return `<div class="table-scroll">
        <table class="data-table">
          <thead>
            <tr>
              <th>Categoria (Grupo Especial, ${periodLbl})</th>
              <th class="col-num">Desfiles</th>
              <th class="col-num">Campeãs</th>
              <th class="col-num">Pódios (Top 3)</th>
              <th style="min-width:180px;">Taxa de Título</th>
            </tr>
          </thead>
          <tbody>
            ${rows
              .map(([cat, v]) => {
                const meta = CATEGORY_META[cat] || { color: "#64748b" };
                const w = Math.max(v.taxa_campea_pct > 0 ? 2 : 0, (v.taxa_campea_pct / maxRate) * 100);
                return `<tr>
                  <td><button type="button" class="btn-link" data-toggle-tema="${esc(cat)}">${esc(cat)}</button></td>
                  <td class="col-num">${fmtInt(v.desfiles)}</td>
                  <td class="col-num"><strong>${fmtInt(v.campeas)}</strong></td>
                  <td class="col-num">${fmtInt(v.podios)}</td>
                  <td>
                    <div class="tem-inline-bar">
                      <span class="tem-hbar-track"><span class="tem-hbar-fill" style="width:${w.toFixed(1)}%;background:${meta.color};"></span></span>
                      <strong>${fmtPct(v.taxa_campea_pct, 2)}</strong>
                    </div>
                  </td>
                </tr>`;
              })
              .join("")}
          </tbody>
        </table>
      </div>
      <p class="tem-table-note">Nota: na base de origem, alguns desfiles de escolas que alternaram de divisão no mesmo ano compartilham a marcação <code>Grupo Especial</code>; os valores acima refletem integralmente os registros exportados.</p>`;
    }

    if (temState.tableTab === "ano2027") {
      const rows27 = (data.enredos || []).filter((r) => r.year === 2027).sort((a, b) => a.school.localeCompare(b.school, "pt-BR"));
      return `<div class="table-scroll">
        <table class="data-table">
          <thead>
            <tr>
              <th>Escola</th>
              <th>Enredo 2027</th>
              <th>Tema Principal</th>
              <th>Camada Religiosa</th>
              <th>Justificativa</th>
            </tr>
          </thead>
          <tbody>
            ${rows27
              .map((r) => {
                const tm = CATEGORY_META[r.tema_principal] || { color: "#64748b", soft: "rgba(100,116,139,0.1)", short: r.tema_principal };
                const lm = LAYER_META[r.camada_religiosa] || { color: "#64748b", soft: "rgba(100,116,139,0.1)", short: r.camada_religiosa };
                return `<tr>
                  <td><button type="button" class="btn-link" data-open-school="${esc(r.school_slug)}"><strong>${esc(r.school)}</strong></button></td>
                  <td>
                    <button type="button" class="tem-enredo-link" data-open-enredo="${esc(r.id)}">${esc(r.enredo)}</button>
                    ${r.has_dossier ? '<span class="tem-badge-dossier">Dossiê</span>' : ""}
                  </td>
                  <td><span class="tem-pill" style="--pill-c:${tm.color};color:var(--pill-c);background:${tm.soft};">${esc(tm.short)}</span></td>
                  <td><span class="tem-pill" style="--pill-c:${lm.color};color:var(--pill-c);background:${lm.soft};">${esc(lm.short)}</span></td>
                  <td class="tem-just-cell">${esc(r.justificativa)}</td>
                </tr>`;
              })
              .join("")}
          </tbody>
        </table>
      </div>`;
    }

    // Default: lentes
    return `<div class="table-scroll">
      <table class="data-table">
        <thead>
          <tr>
            <th>Lente</th>
            <th class="col-num">Total</th>
            <th class="col-num">Afro (estrito)</th>
            <th class="col-num">Afro (amplo)</th>
            <th class="col-num">Cristã (estrito)</th>
            <th class="col-num">Cristã (amplo)</th>
            <th class="col-num">Outras esp.</th>
            <th class="col-num">Laico</th>
          </tr>
        </thead>
        <tbody>
          ${getLensDefs().map((ld) => {
            const s = data.lentes?.[ld.key];
            if (!s || !s.afro_estrito) return "";
            const isAct = temState.presetLens === ld.key;
            return `<tr class="${isAct ? "tem-row-active" : ""}">
              <td><button type="button" class="btn-link" data-preset-lens="${esc(ld.key)}"><strong>${esc(ld.label)}</strong></button></td>
              <td class="col-num">${fmtInt(s.n)}</td>
              <td class="col-num">${fmtInt(s.afro_estrito.count)} <small class="muted-pct">(${fmtPct(s.afro_estrito.pct, 2)})</small></td>
              <td class="col-num"><strong>${fmtInt(s.afro_amplo.count)}</strong> <small class="muted-pct">(${fmtPct(s.afro_amplo.pct, 2)})</small></td>
              <td class="col-num">${fmtInt(s.crista_estrito.count)} <small class="muted-pct">(${fmtPct(s.crista_estrito.pct, 2)})</small></td>
              <td class="col-num">${fmtInt(s.crista_amplo.count)} <small class="muted-pct">(${fmtPct(s.crista_amplo.pct, 2)})</small></td>
              <td class="col-num">${fmtInt(s.outras_esp.count)} <small class="muted-pct">(${fmtPct(s.outras_esp.pct, 2)})</small></td>
              <td class="col-num"><strong style="color:var(--forest-ink);">${fmtInt(s.laico.count)}</strong> <small class="muted-pct">(${fmtPct(s.laico.pct, 2)})</small></td>
            </tr>`;
          }).join("")}
        </tbody>
      </table>
    </div>`;
  }

  function buildCatalogRowsHtml(rows) {
    if (!rows.length) {
      return `<tr><td colspan="8" class="empty-cell">Nenhum enredo encontrado com os filtros ativos.</td></tr>`;
    }
    return rows
      .map((r) => {
        const tm = CATEGORY_META[r.tema_principal] || { color: "#64748b", soft: "rgba(100,116,139,0.1)", short: r.tema_principal };
        const lm = LAYER_META[r.camada_religiosa] || { color: "#64748b", soft: "rgba(100,116,139,0.1)", short: r.camada_religiosa };
        const posLabel = r.posicao ? (r.is_campea ? `<span class="rank-badge rank-gold">1º</span>` : `${r.posicao}º`) : "—";
        const isManual = r.confianca === "auditado_manual";
        const isOpen = temState.expandedRowId === r.id;
        return `
          <tr>
            <td class="col-num"><strong>${r.year}</strong></td>
            <td><button type="button" class="btn-link tem-school-link" data-open-school="${esc(r.school_slug)}">${esc(r.school)}</button></td>
            <td>
              <button type="button" class="tem-enredo-link" data-open-enredo="${esc(r.id)}" title="Abrir ficha do enredo">${esc(r.enredo)}</button>
              ${r.has_dossier ? '<span class="tem-badge-dossier">Dossiê</span>' : ""}
              ${isManual ? '<span class="tem-badge-audit" title="Classificação auditada manualmente">Auditado</span>' : ""}
            </td>
            <td><span class="badge badge-grupo">${esc(r.grupo)}</span></td>
            <td class="col-num">${posLabel}</td>
            <td><button type="button" class="tem-pill tem-pill-btn" style="--pill-c:${tm.color};color:var(--pill-c);background:${tm.soft};" data-toggle-tema="${esc(r.tema_principal)}" title="Filtrar por ${esc(r.tema_principal)}">${esc(tm.short)}</button></td>
            <td><span class="tem-pill" style="--pill-c:${lm.color};color:var(--pill-c);background:${lm.soft};">${esc(lm.short)}</span></td>
            <td class="tem-just-cell">
              <button type="button" class="tem-just-toggle" data-expand-row="${esc(r.id)}" title="Ver justificativa completa">
                ${esc((r.justificativa || "").slice(0, 72))}${(r.justificativa || "").length > 72 ? "…" : ""}
              </button>
            </td>
          </tr>
          ${
            isOpen
              ? `<tr class="tem-expand-row"><td colspan="8">
                  <div class="tem-expand-box">
                    <strong>${esc(r.school)} (${r.year}) — ${esc(r.enredo)}</strong>
                    <p><strong>Tema Principal:</strong> ${esc(r.tema_principal)} · <strong>Camada Religiosa:</strong> ${esc(r.camada_religiosa)} · <strong>Confiança:</strong> ${esc(r.confianca)}</p>
                    <p><strong>Justificativa:</strong> ${esc(r.justificativa || "Sem detalhes adicionais.")}</p>
                    <div class="btn-row">
                      <button type="button" class="btn-secondary btn-sm" data-open-enredo="${esc(r.id)}">Abrir página do enredo / letra</button>
                      <button type="button" class="btn-secondary btn-sm" data-open-school="${esc(r.school_slug)}">Ver perfil da escola</button>
                    </div>
                  </div>
                </td></tr>`
              : ""
          }
        `;
      })
      .join("");
  }

  function renderPagination(total, page, totalPages) {
    if (total <= PAGE_SIZE) {
      return `<span class="drawer-count-label">Exibindo todos os ${fmtInt(total)} enredos do recorte.</span>`;
    }
    const start = (page - 1) * PAGE_SIZE + 1;
    const end = Math.min(total, page * PAGE_SIZE);
    return `
      <span class="drawer-count-label">Exibindo ${fmtInt(start)}–${fmtInt(end)} de ${fmtInt(total)} enredos</span>
      <div class="pagination-btns">
        <button type="button" class="btn-secondary btn-sm" data-tem-page="${Math.max(1, page - 1)}" ${page <= 1 ? "disabled" : ""}>← Anterior</button>
        <span class="page-indicator">Página ${page} de ${totalPages}</span>
        <button type="button" class="btn-secondary btn-sm" data-tem-page="${Math.min(totalPages, page + 1)}" ${page >= totalPages ? "disabled" : ""}>Próxima →</button>
      </div>
    `;
  }

  function updateDynamicSections(container, data) {
    const categories = data.meta.categorias || Object.keys(CATEGORY_META);
    const filtered = getFilteredRows(data);
    const stats = summarizeRows(filtered, categories);
    const totalPages = Math.max(1, Math.ceil(filtered.length / PAGE_SIZE));
    if (temState.page > totalPages) temState.page = totalPages;
    if (temState.page < 1) temState.page = 1;
    const pageRows = filtered.slice((temState.page - 1) * PAGE_SIZE, temState.page * PAGE_SIZE);

    const kpiWrap = container.querySelector("#temKpiStrip");
    if (kpiWrap) {
      kpiWrap.innerHTML = `
        <div class="kpi-item">
          <span class="kpi-label">Enredos no recorte</span>
          <strong class="kpi-val">${fmtInt(stats.n)}</strong>
          <small class="tem-kpi-sub">de ${fmtInt(data.meta.total_desfiles)} catalogados</small>
        </div>
        <div class="kpi-item tem-kpi-laico">
          <span class="kpi-label">Laicos (sem eixo religioso)</span>
          <strong class="kpi-val">${fmtPct(stats.pct(stats.laico), 1)}</strong>
          <small class="tem-kpi-sub">${fmtInt(stats.laico)} desfiles</small>
        </div>
        <div class="kpi-item tem-kpi-afro">
          <span class="kpi-label">Matriz Africana</span>
          <strong class="kpi-val">${fmtPct(stats.pct(stats.afroEst), 1)}</strong>
          <small class="tem-kpi-sub">${fmtInt(stats.afroEst)} central · ${fmtPct(stats.pct(stats.afroAmplo), 1)} amplo (${fmtInt(stats.afroAmplo)})</small>
        </div>
        <div class="kpi-item tem-kpi-crista">
          <span class="kpi-label">Cristã / Católica</span>
          <strong class="kpi-val">${fmtPct(stats.pct(stats.crisEst), 1)}</strong>
          <small class="tem-kpi-sub">${fmtInt(stats.crisEst)} central · ${fmtPct(stats.pct(stats.crisAmplo), 1)} amplo (${fmtInt(stats.crisAmplo)})</small>
        </div>
        <div class="kpi-item">
          <span class="kpi-label">Outras espiritualidades</span>
          <strong class="kpi-val">${fmtPct(stats.pct(stats.outras), 1)}</strong>
          <small class="tem-kpi-sub">${fmtInt(stats.outras)} desfiles</small>
        </div>
      `;
    }

    const catBarsWrap = container.querySelector("#temCatBarsWrap");
    if (catBarsWrap) catBarsWrap.innerHTML = buildCategoriesBarsHtml(stats, categories);

    const catalogCount = container.querySelector("#temCatalogCount");
    if (catalogCount) catalogCount.textContent = `${fmtInt(filtered.length)} enredos encontrados`;

    const tbody = container.querySelector("#temCatalogBody");
    if (tbody) tbody.innerHTML = buildCatalogRowsHtml(pageRows);

    const pag = container.querySelector("#temCatalogPagination");
    if (pag) pag.innerHTML = renderPagination(filtered.length, temState.page, totalPages);

    const activeFilterPill = container.querySelector("#temActiveFiltersInfo");
    if (activeFilterPill) {
      const parts = [];
      if (temState.grupo) parts.push(temState.grupo);
      if (temState.yearMin || temState.yearMax) parts.push(`${temState.yearMin || getMinYear()}–${temState.yearMax || 2027}`);
      if (temState.decade) parts.push(temState.decade);
      if (temState.year) parts.push(`Ano ${temState.year}`);
      if (temState.tema) parts.push(CATEGORY_META[temState.tema]?.short || temState.tema);
      if (temState.camada) parts.push(temState.camada === "__afro_amplo__" ? "Afro amplo" : temState.camada === "__crista_amplo__" ? "Cristã amplo" : LAYER_META[temState.camada]?.short || temState.camada);
      if (temState.onlyDossier) parts.push("Com dossiê");
      if (temState.onlyChamps) parts.push("Campeãs");
      if (temState.onlyManual) parts.push("Auditados");
      if (temState.onlyHistoric) parts.push("Dossiês históricos");
      activeFilterPill.textContent = parts.length ? parts.join(" · ") : `Overall (${getMinYear()}–2027)`;
    }

    syncUrlQuery();
  }

  function buildQueryString() {
    const p = new URLSearchParams();
    if (temState.presetLens && temState.presetLens !== getDefaultLensKey()) p.set("lente", temState.presetLens);
    if (temState.grupo && !temState.presetLens) p.set("grupo", temState.grupo);
    if (temState.tema) p.set("tema", temState.tema);
    if (temState.camada) p.set("camada", temState.camada);
    if (temState.decade) p.set("decada", temState.decade);
    if (temState.year && !temState.presetLens) p.set("ano", String(temState.year));
    if (temState.school) p.set("escola", temState.school);
    if (temState.query.trim()) p.set("q", temState.query.trim());
    if (temState.onlyDossier) p.set("dossie", "1");
    if (temState.onlyChamps) p.set("campeas", "1");
    if (temState.onlyManual) p.set("auditados", "1");
    if (temState.onlyHistoric) p.set("historico", "1");
    const s = p.toString();
    return s ? `?${s}` : "";
  }

  function syncUrlQuery() {
    if (getApi()?.getState()?.activeTab !== "enredos") return;
    if (!window.SAMBAS_ROUTER?.syncPath) return;
    const qs = buildQueryString();
    const sp = isSpCircuit();
    const basePath = sp ? "/sp/enredos" : "/enredos";
    window.SAMBAS_ROUTER.syncPath(basePath, {
      search: qs,
      replace: true,
      title: `Enredos (${getMinYear()}–2027) · passarela.`,
      desc: sp
        ? "Classificação temática dos enredos do carnaval paulistano com gráficos por década e filtros."
        : "Classificação temática auditada de 2.845 enredos do carnaval carioca com gráficos por década e filtros.",
    });
  }

  function applyQueryParams(params) {
    if (!params) return;
    const defs = getLensDefs();
    const minY = getMinYear();
    const lens = params.get("lente");
    const ld = lens ? defs.find((x) => x.key === lens) : null;
    temState.presetLens = ld ? ld.key : "";
    temState.grupo = ld ? ld.grupo : (params.get("grupo") || "");
    temState.yearMin = ld ? (ld.yearMin === minY ? "" : String(ld.yearMin)) : "";
    temState.yearMax = ld ? (ld.yearMax === 2027 ? "" : String(ld.yearMax)) : "";
    temState.tema = params.get("tema") || "";
    temState.camada = params.get("camada") || "";
    temState.decade = params.get("decada") || "";
    temState.year = ld && ld.yearMin === ld.yearMax ? String(ld.yearMin) : (params.get("ano") || "");
    temState.school = params.get("escola") || "";
    temState.query = params.get("q") || "";
    temState.onlyDossier = params.get("dossie") === "1";
    temState.onlyChamps = params.get("campeas") === "1";
    temState.onlyManual = params.get("auditados") === "1";
    temState.onlyHistoric = params.get("historico") === "1";
    temState.page = 1;
    if (!lens && !params.get("grupo") && !params.get("decada") && !params.get("ano")) {
      temState.presetLens = getDefaultLensKey();
    }
  }

  function applyFiltersFromExternal(opts = {}) {
    const defs = getLensDefs();
    const minY = getMinYear();
    Object.assign(temState, {
      presetLens: opts.lens || getDefaultLensKey(),
      grupo: "",
      yearMin: "",
      yearMax: "",
      tema: opts.tema || "",
      camada: opts.camada || "",
      decade: opts.decade || "",
      year: "",
      school: opts.school || "",
      query: "",
      onlyDossier: false,
      onlyChamps: false,
      onlyManual: false,
      page: 1,
      expandedRowId: null,
    });
    if (opts.lens) {
      const ld = defs.find((x) => x.key === opts.lens);
      if (ld) {
        temState.grupo = ld.grupo;
        temState.yearMin = ld.yearMin === minY ? "" : String(ld.yearMin);
        temState.yearMax = ld.yearMax === 2027 ? "" : String(ld.yearMax);
      }
    }
  }

  function resetForCircuit() {
    Object.assign(temState, {
      presetLens: getDefaultLensKey(),
      grupo: "",
      yearMin: "",
      yearMax: "",
      tema: "",
      camada: "",
      decade: "",
      year: "",
      school: "",
      query: "",
      onlyDossier: false,
      onlyChamps: false,
      onlyManual: false,
      onlyHistoric: false,
      histDecade: "",
      histQuery: "",
      histShowAll: false,
      sort: "year_desc",
      page: 1,
      expandedRowId: null,
    });
  }

  let tematicaLoadPromise = null;
  function loadTematicaScript() {
    if (window.ENREDOS_TEMATICA) return Promise.resolve(window.ENREDOS_TEMATICA);
    if (tematicaLoadPromise) return tematicaLoadPromise;
    tematicaLoadPromise = new Promise((resolve) => {
      const s = document.createElement("script");
      s.src = "/data/enredos_tematica.js?v=20261217c";
      s.async = true;
      s.onload = () => resolve(window.ENREDOS_TEMATICA || null);
      s.onerror = () => {
        tematicaLoadPromise = null;
        resolve(null);
      };
      document.head.appendChild(s);
    });
    return tematicaLoadPromise;
  }

  function renderTab() {
    const container = document.getElementById("tab-enredos");
    if (!container) return;
    const data = getData();
    if (!data) {
      container.innerHTML = `<div class="data-panel pad-panel"><p class="empty-cell">Carregando classificação temática${isSpCircuit() ? " de São Paulo" : " de 2.845 enredos"}…</p></div>`;
      if (!isSpCircuit()) {
        loadTematicaScript().then((loaded) => {
          if (loaded) renderTab();
          else container.innerHTML = '<div class="data-panel pad-panel"><p class="empty-cell">Erro ao carregar classificação temática.</p></div>';
        });
      }
      return;
    }

    const sp = isSpCircuit();
    const defs = getLensDefs();
    const minY = getMinYear();
    const totalAuditados = Number(data.meta.total_auditados_manual || 0);
    const totalDossies = Number(data.meta.total_dossies_usados || 0);
    const categories = data.meta.categorias || Object.keys(CATEGORY_META);
    const grupos = Array.from(new Set(data.enredos.map((r) => r.grupo))).sort((a, b) => a.localeCompare(b, "pt-BR"));
    const decades = Array.from(new Set(data.enredos.map((r) => r.decade))).sort();
    const years = Array.from(new Set(data.enredos.map((r) => r.year))).sort((a, b) => b - a);
    const schoolsMap = new Map();
    for (const r of data.enredos) {
      if (!schoolsMap.has(r.school_slug)) schoolsMap.set(r.school_slug, r.school);
    }
    const schools = Array.from(schoolsMap.entries()).sort((a, b) => a[1].localeCompare(b[1], "pt-BR"));

    const decObj = temState.chartScope === "geral" ? data.por_decada_geral : data.por_decada_ge;
    const scopeLabel = temState.chartScope === "geral" ? "Todos os Grupos" : "Grupo Especial";
    const histEntriesCount = sp ? 0 : getHistoricEntries(data).length;

    container.innerHTML = `
      <header class="tem-hero">
        <div class="tem-hero-text">
          <span class="tem-kicker">Estudo Temático · ${minY}–2027</span>
          <h2>${sp ? "Todos os Enredos do Carnaval Paulistano" : "Todos os Enredos do Carnaval Carioca"}</h2>
          <p>Classificação de <strong>${fmtInt(data.meta.total_desfiles)}</strong> desfiles em 9 categorias e dupla camada religiosa (critério estrito × amplo), com evolução por década${totalAuditados > 0 ? ` e auditoria manual de <strong>${fmtInt(totalAuditados)}</strong> enredos` : ""}.</p>
        </div>
        <div class="tem-lens-pills" role="group" aria-label="Lentes rápidas">
          ${defs.map((ld) => `<button type="button" class="tem-lens-btn ${temState.presetLens === ld.key ? "active" : ""}" data-preset-lens="${esc(ld.key)}">${esc(ld.short)}</button>`).join("")}
        </div>
      </header>

      <section id="temKpiStrip" class="kpi-strip tem-kpi-strip" aria-label="Resumo do recorte temático"></section>

      ${sp ? "" : buildHistoricShowcaseHtml(data)}

      <article class="data-panel tem-panel-gap">
        <header class="panel-header">
          <div>
            <h2>Evolução e Mudanças por Década (${sp ? "1940s–2020s" : "1930s–2020s"})</h2>
            <p class="panel-desc">Compare o eixo religioso × laico ao longo da história ou veja as ondas das 9 categorias temáticas em barras 100% empilhadas.</p>
          </div>
          <div class="panel-controls tem-controls-wrap">
            <div class="tem-seg-toggle" role="group" aria-label="Modo do gráfico">
              <button type="button" class="tem-seg-btn ${temState.chartMode === "religioso" ? "active" : ""}" data-chart-mode="religioso">Eixo Religioso × Laico</button>
              <button type="button" class="tem-seg-btn ${temState.chartMode === "temas" ? "active" : ""}" data-chart-mode="temas">Ondas das 9 Categorias</button>
            </div>
            <div class="tem-seg-toggle" role="group" aria-label="Escopo do gráfico">
              <button type="button" class="tem-seg-btn ${temState.chartScope === "ge" ? "active" : ""}" data-chart-scope="ge">Grupo Especial</button>
              <button type="button" class="tem-seg-btn ${temState.chartScope === "geral" ? "active" : ""}" data-chart-scope="geral">Todos os Grupos</button>
            </div>
          </div>
        </header>
        <div class="tem-chart-body">
          ${
            temState.chartMode === "religioso"
              ? buildEvolutionLineSvg(decObj, scopeLabel)
              : buildEvolutionStackedSvg(decObj, categories, scopeLabel)
          }
        </div>
      </article>

      <div class="dual-panels tem-panel-gap">
        <article class="data-panel">
          <header class="panel-header">
            <div>
              <h2>9 Categorias no Recorte Ativo</h2>
              <p class="panel-desc">Clique em qualquer categoria para filtrar o catálogo abaixo.</p>
            </div>
          </header>
          <div id="temCatBarsWrap" class="tem-pad-inner"></div>
        </article>

        <article class="data-panel">
          <header class="panel-header">
            <div>
              <h2>Comparativo das Lentes (Estrito × Amplo)</h2>
              <p class="panel-desc">Da história inteira (83% laico) ao recorte recente (2020–2027).</p>
            </div>
          </header>
          <div class="tem-pad-inner">
            ${buildLensesComparisonHtml(data)}
          </div>
        </article>
      </div>

      <article class="data-panel tem-panel-gap">
        <header class="panel-header">
          <div>
            <h2>Tabelas Analíticas</h2>
            <p class="panel-desc">Números auditados prontos para consulta, roteiro e comparação histórica.</p>
          </div>
          <div class="sub-tabs tem-inline-tabs" role="tablist">
            <button type="button" class="sub-tab ${temState.tableTab === "lentes" ? "active" : ""}" data-table-tab="lentes">Lentes</button>
            <button type="button" class="sub-tab ${temState.tableTab === "decadas" ? "active" : ""}" data-table-tab="decadas">Por Década (${scopeLabel})</button>
            <button type="button" class="sub-tab ${temState.tableTab === "campeas" ? "active" : ""}" data-table-tab="campeas">Campeãs &amp; Pódios</button>
            <button type="button" class="sub-tab ${temState.tableTab === "ano2027" ? "active" : ""}" data-table-tab="ano2027">Raio-X 2027</button>
          </div>
        </header>
        ${buildAnalyticalTableHtml(data)}
      </article>

      <article class="data-panel tem-panel-gap">
        <header class="panel-header">
          <div>
            <h2>Catálogo Completo de Enredos</h2>
            <p class="panel-desc">Recorte ativo: <strong id="temActiveFiltersInfo">Overall (${minY}–2027)</strong> · <span id="temCatalogCount">—</span></p>
          </div>
          <div class="panel-controls">
            <button type="button" id="btnTemRandomEnredo" class="btn-secondary btn-sm">Desfile aleatório</button>
            <button type="button" class="btn-secondary btn-sm btn-copy-link" data-copy-link="">Copiar link do recorte</button>
            <button type="button" id="btnTemResetFilters" class="btn-secondary btn-sm">Limpar filtros</button>
          </div>
        </header>

        <div class="tem-filters-panel">
          <div class="tem-filters-grid">
            <div class="filter-field tem-filter-search">
              <label for="temSearchInput">Buscar enredo, escola ou justificativa</label>
              <input type="search" id="temSearchInput" value="${esc(temState.query)}" placeholder="${sp ? "Ex.: Vai-Vai, Mocidade, Samba, África, Amazônia…" : "Ex.: Exu, Torto Arado, Portela, Zumbi, Círio…"}" autocomplete="off">
            </div>
            <div class="filter-field">
              <label for="temFilterTema">Tema Principal</label>
              <select id="temFilterTema">
                <option value="">Todos os temas</option>
                ${categories.map((c) => `<option value="${esc(c)}" ${temState.tema === c ? "selected" : ""}>${esc(c)}</option>`).join("")}
              </select>
            </div>
            <div class="filter-field">
              <label for="temFilterCamada">Camada Religiosa</label>
              <select id="temFilterCamada">
                <option value="">Todas as camadas</option>
                <option value="__afro_amplo__" ${temState.camada === "__afro_amplo__" ? "selected" : ""}>Afro-brasileira (amplo: central + secundário)</option>
                <option value="__crista_amplo__" ${temState.camada === "__crista_amplo__" ? "selected" : ""}>Cristã / Católica (amplo: central + secundário)</option>
                ${Object.keys(LAYER_META)
                  .map((k) => `<option value="${esc(k)}" ${temState.camada === k ? "selected" : ""}>${esc(k)}</option>`)
                  .join("")}
              </select>
            </div>
            <div class="filter-field">
              <label for="temFilterGrupo">Grupo</label>
              <select id="temFilterGrupo">
                <option value="">Todos os grupos</option>
                ${grupos.map((g) => `<option value="${esc(g)}" ${temState.grupo === g ? "selected" : ""}>${esc(g)}</option>`).join("")}
              </select>
            </div>
            <div class="filter-field">
              <label for="temFilterDecade">Década</label>
              <select id="temFilterDecade">
                <option value="">Todas</option>
                ${decades.map((dk) => `<option value="${esc(dk)}" ${temState.decade === dk ? "selected" : ""}>${esc(dk)}</option>`).join("")}
              </select>
            </div>
            <div class="filter-field">
              <label for="temFilterYear">Ano</label>
              <select id="temFilterYear">
                <option value="">Todos</option>
                ${years.map((y) => `<option value="${y}" ${String(temState.year) === String(y) ? "selected" : ""}>${y}</option>`).join("")}
              </select>
            </div>
            <div class="filter-field">
              <label for="temFilterSchool">Escola</label>
              <select id="temFilterSchool">
                <option value="">Todas as escolas</option>
                ${schools.map(([slug, name]) => `<option value="${esc(slug)}" ${temState.school === slug ? "selected" : ""}>${esc(name)}</option>`).join("")}
              </select>
            </div>
            <div class="filter-field">
              <label for="temFilterSort">Ordenar por</label>
              <select id="temFilterSort">
                <option value="year_desc" ${temState.sort === "year_desc" ? "selected" : ""}>Ano (mais recente)</option>
                <option value="year_asc" ${temState.sort === "year_asc" ? "selected" : ""}>Ano (mais antigo)</option>
                <option value="school_asc" ${temState.sort === "school_asc" ? "selected" : ""}>Escola (A–Z)</option>
                <option value="enredo_asc" ${temState.sort === "enredo_asc" ? "selected" : ""}>Enredo (A–Z)</option>
                <option value="tema_asc" ${temState.sort === "tema_asc" ? "selected" : ""}>Tema Principal</option>
                <option value="pos_asc" ${temState.sort === "pos_asc" ? "selected" : ""}>Melhor colocação</option>
              </select>
            </div>
          </div>
          <div class="options-row tem-options-row">
            <div class="toggles-group">
              <label class="toggle-chip">
                <input type="checkbox" id="temOptChamps" ${temState.onlyChamps ? "checked" : ""}>
                <span>Apenas campeãs</span>
              </label>
              ${totalDossies > 0 ? `<label class="toggle-chip">
                <input type="checkbox" id="temOptDossier" ${temState.onlyDossier ? "checked" : ""}>
                <span>Somente com dossiê verso a verso</span>
              </label>` : ""}
              ${totalAuditados > 0 ? `<label class="toggle-chip">
                <input type="checkbox" id="temOptManual" ${temState.onlyManual ? "checked" : ""}>
                <span>Auditados manualmente (${fmtInt(totalAuditados)})</span>
              </label>` : ""}
              ${histEntriesCount > 0 ? `<label class="toggle-chip">
                <input type="checkbox" id="temOptHistoric" ${temState.onlyHistoric ? "checked" : ""}>
                <span>Dossiês históricos (${histEntriesCount})</span>
              </label>` : ""}
            </div>
          </div>
        </div>

        <div class="table-scroll">
          <table class="data-table tem-catalog-table">
            <thead>
              <tr>
                <th class="col-num">Ano</th>
                <th>Escola</th>
                <th>Enredo</th>
                <th>Grupo</th>
                <th class="col-num">Pos.</th>
                <th>Tema Principal</th>
                <th>Camada Religiosa</th>
                <th>Critério / Justificativa</th>
              </tr>
            </thead>
            <tbody id="temCatalogBody"></tbody>
          </table>
        </div>
        <footer id="temCatalogPagination" class="pagination-bar"></footer>
      </article>

      <article class="data-panel pad-panel tem-panel-gap tem-method-box">
        <h3>Metodologia resumida</h3>
        <p>Cada um dos <strong>${fmtInt(data.meta.total_desfiles)}</strong> desfiles (${minY}–2027) recebe exatamente <strong>1 Tema Principal</strong> entre 9 categorias mutuamente exclusivas e <strong>1 Camada Religiosa</strong> independente, permitindo comparar o critério <strong>estrito</strong> (tema central) e o critério <strong>amplo</strong> (tema central + elemento secundário/sincretismo). ${sp ? "A classificação reutiliza o motor lexical do Passarela sobre título do enredo, sinopse SASP e letra do samba-enredo." : `A classificação prioriza título do enredo e os ${fmtInt(totalDossies)} dossiês editoriais (2017–2027), usando a letra apenas como desempate com teto anti-viés e excluindo nomes de escolas/topônimos que geram falsos positivos.`}</p>
      </article>
    `;

    updateDynamicSections(container, data);
    bindContainerEvents(container, data);
  }

  function applyPresetLens(lensKey) {
    const ld = getLensDefs().find((x) => x.key === lensKey);
    if (!ld) return;
    const minY = getMinYear();
    temState.presetLens = ld.key;
    temState.grupo = ld.grupo;
    temState.yearMin = ld.yearMin === minY ? "" : String(ld.yearMin);
    temState.yearMax = ld.yearMax === 2027 ? "" : String(ld.yearMax);
    temState.decade = "";
    temState.year = ld.yearMin === ld.yearMax ? String(ld.yearMin) : "";
    temState.page = 1;
    renderTab();
  }

  function bindContainerEvents(container, data) {
    const searchEl = container.querySelector("#temSearchInput");
    if (searchEl) {
      let timer = null;
      searchEl.addEventListener("input", (e) => {
        temState.query = e.target.value;
        temState.page = 1;
        clearTimeout(timer);
        timer = setTimeout(() => updateDynamicSections(container, data), 120);
      });
    }

    const bindSelect = (id, field, resetPreset = false) => {
      const el = container.querySelector(id);
      if (!el) return;
      el.addEventListener("change", (e) => {
        temState[field] = e.target.value;
        if (resetPreset) temState.presetLens = "";
        if (field === "decade" && e.target.value) {
          temState.year = "";
          temState.yearMin = "";
          temState.yearMax = "";
        }
        if (field === "year" && e.target.value) {
          temState.decade = "";
          temState.yearMin = "";
          temState.yearMax = "";
        }
        temState.page = 1;
        updateDynamicSections(container, data);
      });
    };

    bindSelect("#temFilterTema", "tema");
    bindSelect("#temFilterCamada", "camada");
    bindSelect("#temFilterGrupo", "grupo", true);
    bindSelect("#temFilterDecade", "decade", true);
    bindSelect("#temFilterYear", "year", true);
    bindSelect("#temFilterSchool", "school");
    bindSelect("#temFilterSort", "sort");

    const bindCheck = (id, field) => {
      const el = container.querySelector(id);
      if (!el) return;
      el.addEventListener("change", (e) => {
        temState[field] = Boolean(e.target.checked);
        temState.page = 1;
        updateDynamicSections(container, data);
      });
    };

    bindCheck("#temOptDossier", "onlyDossier");
    bindCheck("#temOptChamps", "onlyChamps");
    bindCheck("#temOptManual", "onlyManual");
    bindCheck("#temOptHistoric", "onlyHistoric");

    const histSearchEl = container.querySelector("#temHistSearch");
    if (histSearchEl) {
      let hTimer = null;
      histSearchEl.addEventListener("input", (e) => {
        temState.histQuery = e.target.value;
        clearTimeout(hTimer);
        hTimer = setTimeout(() => updateHistoricShowcase(container, data), 100);
      });
    }

    const randBtn = container.querySelector("#btnTemRandomEnredo");
    if (randBtn) {
      randBtn.addEventListener("click", () => {
        window.SAMBAS_APP?.openRandomEnredo?.();
      });
    }

    const resetBtn = container.querySelector("#btnTemResetFilters");
    if (resetBtn) {
      resetBtn.addEventListener("click", () => {
        Object.assign(temState, {
          presetLens: getDefaultLensKey(),
          grupo: "",
          yearMin: "",
          yearMax: "",
          tema: "",
          camada: "",
          decade: "",
          year: "",
          school: "",
          query: "",
          onlyDossier: false,
          onlyChamps: false,
          onlyManual: false,
          onlyHistoric: false,
          sort: "year_desc",
          page: 1,
          expandedRowId: null,
        });
        renderTab();
      });
    }

    if (boundEvents) return;
    boundEvents = true;

    container.addEventListener("mousemove", (e) => {
      const hit = e.target.closest(".tem-chart-hit");
      if (hit && hit.dataset.tip) {
        showTooltip(hit.dataset.tip, e);
      } else {
        hideTooltip();
      }
    });

    container.addEventListener("mouseleave", () => hideTooltip());

    container.addEventListener("click", (e) => {
      const presetBtn = e.target.closest("[data-preset-lens]");
      if (presetBtn) {
        applyPresetLens(presetBtn.dataset.presetLens);
        return;
      }

      const histDecBtn = e.target.closest("[data-hist-decade]");
      if (histDecBtn) {
        temState.histDecade = histDecBtn.dataset.histDecade;
        updateHistoricShowcase(container, getData());
        return;
      }

      const histToggleBtn = e.target.closest("#btnTemHistToggleAll");
      if (histToggleBtn) {
        temState.histShowAll = !temState.histShowAll;
        updateHistoricShowcase(container, getData());
        if (!temState.histShowAll) {
          const showcase = container.querySelector("#temHistoricShowcase");
          if (showcase) showcase.scrollIntoView({ behavior: "smooth", block: "start" });
        }
        return;
      }

      const modeBtn = e.target.closest("[data-chart-mode]");
      if (modeBtn) {
        temState.chartMode = modeBtn.dataset.chartMode;
        renderTab();
        return;
      }

      const scopeBtn = e.target.closest("[data-chart-scope]");
      if (scopeBtn) {
        temState.chartScope = scopeBtn.dataset.chartScope;
        renderTab();
        return;
      }

      const tableTabBtn = e.target.closest("[data-table-tab]");
      if (tableTabBtn) {
        temState.tableTab = tableTabBtn.dataset.tableTab;
        renderTab();
        return;
      }

      const pageBtn = e.target.closest("[data-tem-page]");
      if (pageBtn && !pageBtn.disabled) {
        temState.page = Number(pageBtn.dataset.temPage) || 1;
        updateDynamicSections(container, getData());
        const table = container.querySelector(".tem-catalog-table");
        if (table) table.scrollIntoView({ behavior: "smooth", block: "start" });
        return;
      }

      const expandBtn = e.target.closest("[data-expand-row]");
      if (expandBtn) {
        const rid = expandBtn.dataset.expandRow;
        temState.expandedRowId = temState.expandedRowId === rid ? null : rid;
        updateDynamicSections(container, getData());
        return;
      }

      const toggleTemaBtn = e.target.closest("[data-toggle-tema]");
      if (toggleTemaBtn) {
        const cat = toggleTemaBtn.dataset.toggleTema;
        temState.tema = temState.tema === cat ? "" : cat;
        temState.page = 1;
        const sel = container.querySelector("#temFilterTema");
        if (sel) sel.value = temState.tema;
        updateDynamicSections(container, getData());
        return;
      }

      const decBtn = e.target.closest("[data-filter-decade-btn]");
      if (decBtn) {
        temState.decade = decBtn.dataset.filterDecadeBtn;
        temState.year = "";
        temState.yearMin = "";
        temState.yearMax = "";
        temState.presetLens = "";
        temState.page = 1;
        renderTab();
        return;
      }

      const svgHit = e.target.closest(".tem-chart-hit");
      if (svgHit && (svgHit.dataset.filterDecade || svgHit.dataset.filterTema)) {
        if (svgHit.dataset.filterDecade) {
          temState.decade = svgHit.dataset.filterDecade;
          temState.year = "";
          temState.yearMin = "";
          temState.yearMax = "";
          temState.presetLens = "";
        }
        if (svgHit.dataset.filterTema) {
          temState.tema = svgHit.dataset.filterTema;
        }
        temState.page = 1;
        renderTab();
        return;
      }

      const schoolBtn = e.target.closest("[data-open-school]");
      if (schoolBtn) {
        const prof = getProfiles();
        if (prof && prof.openSchool) {
          prof.openSchool(schoolBtn.dataset.openSchool);
        }
        return;
      }

      const enredoBtn = e.target.closest("[data-open-enredo]");
      if (enredoBtn) {
        const rid = enredoBtn.dataset.openEnredo;
        const prof = getProfiles();
        if (prof && prof.openEnredo) {
          const beforeTab = getApi()?.getState()?.activeTab;
          prof.openEnredo(rid);
          // Fallback: se o enredo não existir no índice de profiles.js, expande inline
          if (getApi()?.getState()?.activeTab === beforeTab) {
            temState.expandedRowId = temState.expandedRowId === rid ? null : rid;
            updateDynamicSections(container, getData());
          }
        }
      }
    });
  }

  window.SAMBAS_TEMATICA = {
    renderTab,
    applyQueryParams,
    applyFiltersFromExternal,
    resetForCircuit,
  };
})();
