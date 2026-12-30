(() => {
  "use strict";

  const getApi = () => window.SAMBAS_APP;
  const getProf = () => window.SAMBAS_PROFILES;
  const isSpCircuit = () => window.PASSARELA_CIRCUITS?.getActive?.() === "sp";

  const MODE_DEFS = [
    { key: "interprete", label: "Intérpretes", short: "Intérpretes", roleKey: "interprete", quesitos: ["samba"], quesitoLabel: "Nota Samba-Enredo" },
    { key: "carnavalesco", label: "Carnavalescos", short: "Carnavalescos", roleKey: "carnavalesco", quesitos: ["enredo", "alegorias", "fantasias"], quesitoLabel: "Nota Plástica/Enredo" },
    { key: "direcao_bateria", label: "Mestres de Bateria", short: "Bateria", roleKey: "direcao_bateria", quesitos: ["bateria"], quesitoLabel: "Nota Bateria" },
    { key: "casal_mspb", label: "1º Casal MS/PB", short: "Casais", roleKey: "casal_mspb", quesitos: ["mspb"], quesitoLabel: "Nota MS/PB" },
    { key: "escolas", label: "Escolas de Samba", short: "Escolas", roleKey: null, quesitos: ["samba", "bateria", "enredo", "harmonia", "evolucao"], quesitoLabel: "Média Quesitos" },
    { key: "outros", label: "Dirigentes & Outros", short: "Outros Cargos", roleKey: "presidente", quesitos: [], quesitoLabel: "Nota Média" },
    { key: "parcerias", label: "Parcerias Lendárias", short: "Parcerias", roleKey: null, quesitos: [], quesitoLabel: "" },
    { key: "comparar", label: "Cara a Cara", short: "Cara a Cara", roleKey: null, quesitos: [], quesitoLabel: "" },
  ];

  const PAIR_TYPES = [
    { key: "car_escola", label: "Carnavalesco + Escola" },
    { key: "int_escola", label: "Intérprete + Escola" },
    { key: "bat_escola", label: "Mestre de Bateria + Escola" },
    { key: "car_int", label: "Carnavalesco + Intérprete" },
  ];

  const EXTRA_ROLES = [
    { key: "presidente", label: "Presidentes" },
    { key: "rainha_bateria", label: "Rainhas de Bateria" },
    { key: "comissao_frente", label: "Comissão de Frente" },
    { key: "direcao_carnaval", label: "Direção de Carnaval" },
    { key: "direcao_harmonia", label: "Direção de Harmonia" },
    { key: "compositores", label: "Compositores" },
  ];

  const PERIOD_PRESETS = [
    { key: "all", label: "História (1932–2026)", yMin: 1932, yMax: 2026 },
    { key: "sambodromo", label: "Era Sambódromo (1984–2026)", yMin: 1984, yMax: 2026 },
    { key: "seculo21", label: "Século XXI (2000–2026)", yMin: 2000, yMax: 2026 },
    { key: "ultima_decada", label: "Última Década (2016–2026)", yMin: 2016, yMax: 2026 },
    { key: "pos_pandemia", label: "Pós-Pandemia (2022–2026)", yMin: 2022, yMax: 2026 },
  ];

  const LINE_COLORS = ["#c8102e", "#1d4ed8", "#0e7c53", "#b45309", "#7c3aed"];

  function getPeriodPresets() {
    if (window.PASSARELA_CIRCUITS?.getActive?.() === "sp") {
      return [
        { key: "all", label: "História (1949–2026)", yMin: 1949, yMax: 2026 },
        { key: "sambodromo", label: "Era Anhembi (1991–2026)", yMin: 1991, yMax: 2026 },
        { key: "seculo21", label: "Século XXI (2000–2026)", yMin: 2000, yMax: 2026 },
        { key: "ultima_decada", label: "Última Década (2016–2026)", yMin: 2016, yMax: 2026 },
        { key: "pos_pandemia", label: "Pós-Pandemia (2022–2026)", yMin: 2022, yMax: 2026 },
      ];
    }
    return PERIOD_PRESETS;
  }

  const rkState = {
    mode: "interprete",
    pairType: "car_escola",
    extraRole: "presidente",
    grupo: "Grupo Especial",
    period: "ultima_decada",
    yearMin: 2016,
    yearMax: 2026,
    sortBy: "titles", // titles | podiums | parades | quesito | delta | score | estandartes
    minParades: 2,
    only2027: false,
    query: "",
  };

  let boundEvents = false;
  let tooltipEl = null;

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

  function fmtDec(v, d = 2) {
    return v == null || Number.isNaN(v) ? "—" : Number(v).toFixed(d).replace(".", ",");
  }

  function fmtPct(num, den) {
    if (!den) return "0,0%";
    return `${((100 * num) / den).toFixed(1).replace(".", ",")}%`;
  }

  function getActiveModeDef() {
    return MODE_DEFS.find((m) => m.key === rkState.mode) || MODE_DEFS[0];
  }

  function getActiveRoleKey() {
    if (rkState.mode === "outros") return rkState.extraRole || "presidente";
    return getActiveModeDef().roleKey;
  }

  function getActive2027Set(roleKey) {
    const fc = window.FORECAST_2027?.schools || [];
    const prof = getProf();
    const out = new Set();
    for (const s of fc) {
      if (!roleKey) {
        out.add(s.school_slug);
      } else if (s[roleKey] && prof?.splitPersonNames && prof?.normPersonKey) {
        for (const nm of prof.splitPersonNames(s[roleKey])) {
          out.add(prof.normPersonKey(nm));
        }
      }
    }
    return out;
  }

  function computeRankings() {
    const db = window.SAMBAS_DB?.sambas || [];
    const prof = getProf();
    const modeDef = getActiveModeDef();
    const roleKey = getActiveRoleKey();
    const yMin = Number(rkState.yearMin) || 1932;
    const yMax = Number(rkState.yearMax) || 2026;
    const active2027 = getActive2027Set(roleKey);
    const schoolMeanMap = new Map();

    // Média histórica de rank_score por escola no grupo filtrado para fallback de Delta
    const scScoreSum = new Map();
    const scScoreCnt = new Map();
    for (const r of db) {
      if (rkState.grupo && r.grupo !== rkState.grupo) continue;
      if (r.rank_score != null) {
        scScoreSum.set(r.school_slug, (scScoreSum.get(r.school_slug) || 0) + Number(r.rank_score));
        scScoreCnt.set(r.school_slug, (scScoreCnt.get(r.school_slug) || 0) + 1);
      }
    }
    for (const [slug, sum] of scScoreSum.entries()) {
      schoolMeanMap.set(slug, sum / scScoreCnt.get(slug));
    }

    const filteredRecords = db.filter((r) => {
      const yr = Number(r.year) || 0;
      if (yr < yMin || yr > yMax) return false;
      if (rkState.grupo && r.grupo !== rkState.grupo) return false;
      return true;
    });

    const entities = new Map();

    for (const r of filteredRecords) {
      const yr = Number(r.year) || 0;
      let keysForRecord = [];

      if (rkState.mode === "escolas") {
        keysForRecord = [{ key: r.school_slug, name: r.school }];
      } else if (roleKey && r[roleKey] && prof?.splitPersonNames && prof?.normPersonKey) {
        const seenInRow = new Set();
        for (const nm of prof.splitPersonNames(r[roleKey])) {
          const pk = prof.normPersonKey(nm);
          if (!pk || seenInRow.has(pk)) continue;
          seenInRow.add(pk);
          keysForRecord.push({ key: pk, name: nm });
        }
      }

      if (!keysForRecord.length) continue;

      let qAvg = null;
      if (modeDef.quesitos.length && r.notas_quesitos) {
        const vals = modeDef.quesitos.map((qk) => r.notas_quesitos[qk]).filter((v) => v != null && !Number.isNaN(Number(v)));
        if (vals.length) {
          qAvg = vals.reduce((a, b) => a + Number(b), 0) / vals.length;
        }
      }

      const deltaVal = r.delta_escola != null
        ? Number(r.delta_escola)
        : (r.rank_score != null && schoolMeanMap.has(r.school_slug) ? Number(r.rank_score) - schoolMeanMap.get(r.school_slug) : null);

      for (const { key, name } of keysForRecord) {
        let ent = entities.get(key);
        if (!ent) {
          ent = {
            key,
            name,
            isSchool: rkState.mode === "escolas",
            isActive2027: active2027.has(key),
            parades: 0,
            titles: 0,
            podiums: 0,
            estandartes: 0,
            scoreSum: 0,
            scoreCnt: 0,
            qSum: 0,
            qCnt: 0,
            deltaSum: 0,
            deltaCnt: 0,
            minYear: yr,
            maxYear: yr,
            schoolCounts: new Map(),
            latestSchoolSlug: r.school_slug,
            latestSchoolName: r.school,
            latestYear: yr,
            byYear: new Map(), // year -> { titles, podiums, parades, scoreSum, scoreCnt, qSum, qCnt, deltaSum, deltaCnt }
          };
          entities.set(key, ent);
        }

        ent.parades += 1;
        if (r.is_campea) ent.titles += 1;
        if (r.is_podio || (r.posicao != null && r.posicao <= 3)) ent.podiums += 1;
        if (r.estandarte_total) ent.estandartes += Number(r.estandarte_total) || 0;
        else if (r.premios_total) ent.estandartes += Number(r.premios_total) || 0;
        if (r.rank_score != null) {
          ent.scoreSum += Number(r.rank_score);
          ent.scoreCnt += 1;
        }
        if (qAvg != null) {
          ent.qSum += qAvg;
          ent.qCnt += 1;
        }
        if (deltaVal != null) {
          ent.deltaSum += deltaVal;
          ent.deltaCnt += 1;
        }
        if (yr < ent.minYear) ent.minYear = yr;
        if (yr > ent.maxYear) ent.maxYear = yr;
        if (yr >= ent.latestYear) {
          ent.latestYear = yr;
          ent.latestSchoolSlug = r.school_slug;
          ent.latestSchoolName = r.school;
          if (!ent.isSchool) ent.name = name;
        }
        ent.schoolCounts.set(r.school_slug, {
          slug: r.school_slug,
          name: r.school,
          count: (ent.schoolCounts.get(r.school_slug)?.count || 0) + 1,
        });

        let yBucket = ent.byYear.get(yr);
        if (!yBucket) {
          yBucket = { titles: 0, podiums: 0, parades: 0, estandartes: 0, scoreSum: 0, scoreCnt: 0, qSum: 0, qCnt: 0, deltaSum: 0, deltaCnt: 0 };
          ent.byYear.set(yr, yBucket);
        }
        yBucket.parades += 1;
        if (r.is_campea) yBucket.titles += 1;
        if (r.is_podio || (r.posicao != null && r.posicao <= 3)) yBucket.podiums += 1;
        if (r.estandarte_total) yBucket.estandartes += Number(r.estandarte_total) || 0;
        else if (r.premios_total) yBucket.estandartes += Number(r.premios_total) || 0;
        if (r.rank_score != null) {
          yBucket.scoreSum += Number(r.rank_score);
          yBucket.scoreCnt += 1;
        }
        if (qAvg != null) {
          yBucket.qSum += qAvg;
          yBucket.qCnt += 1;
        }
        if (deltaVal != null) {
          yBucket.deltaSum += deltaVal;
          yBucket.deltaCnt += 1;
        }
      }
    }

    const qNorm = normSearch(rkState.query.trim());
    const minP = Number(rkState.minParades) || 1;
    const rows = [];

    for (const ent of entities.values()) {
      if (ent.parades < minP) continue;
      if (rkState.only2027 && !ent.isActive2027) continue;

      const schoolsOrdered = Array.from(ent.schoolCounts.values()).sort((a, b) => b.count - a.count);
      ent.mainSchool = schoolsOrdered[0] || { slug: ent.latestSchoolSlug, name: ent.latestSchoolName };
      ent.schoolsList = schoolsOrdered;
      ent.avgScore = ent.scoreCnt ? ent.scoreSum / ent.scoreCnt : null;
      ent.avgQ = ent.qCnt ? ent.qSum / ent.qCnt : null;
      ent.avgDelta = ent.deltaCnt ? ent.deltaSum / ent.deltaCnt : null;
      ent.winRate = ent.parades ? (100 * ent.titles) / ent.parades : 0;

      if (qNorm) {
        const hay = normSearch(`${ent.name} ${schoolsOrdered.map((s) => s.name).join(" ")}`);
        if (!hay.includes(qNorm)) continue;
      }
      rows.push(ent);
    }

    const numOrNeg = (v) => (v == null ? -999999 : v);
    rows.sort((a, b) => {
      switch (rkState.sortBy) {
        case "podiums":
          return b.podiums - a.podiums || b.titles - a.titles || numOrNeg(b.avgScore) - numOrNeg(a.avgScore);
        case "parades":
          return b.parades - a.parades || b.titles - a.titles || b.podiums - a.podiums;
        case "quesito":
          return numOrNeg(b.avgQ) - numOrNeg(a.avgQ) || b.parades - a.parades;
        case "delta":
          return numOrNeg(b.avgDelta) - numOrNeg(a.avgDelta) || b.parades - a.parades;
        case "score":
          return numOrNeg(b.avgScore) - numOrNeg(a.avgScore) || b.parades - a.parades;
        case "estandartes":
          return b.estandartes - a.estandartes || b.titles - a.titles || b.parades - a.parades;
        case "titles":
        default:
          return b.titles - a.titles || b.podiums - a.podiums || numOrNeg(b.avgScore) - numOrNeg(a.avgScore) || b.parades - a.parades;
      }
    });

    return { rows, yMin, yMax, totalParades: filteredRecords.length };
  }

  function getSortMetricMeta() {
    const modeDef = getActiveModeDef();
    switch (rkState.sortBy) {
      case "podiums":
        return { label: "Pódios (Top 3)", short: "Pódios", isCum: true, getVal: (e) => e.podiums, fmt: (v) => String(v) };
      case "parades":
        return { label: "Desfiles", short: "Desfiles", isCum: true, getVal: (e) => e.parades, fmt: (v) => String(v) };
      case "quesito":
        return { label: modeDef.quesitoLabel, short: "Nota Quesito", isCum: false, getVal: (e) => e.avgQ, fmt: (v) => fmtDec(v, 2) };
      case "delta":
        return { label: "Impacto (Delta WAR)", short: "Delta WAR", isCum: false, getVal: (e) => e.avgDelta, fmt: (v) => (v == null ? "—" : `${v >= 0 ? "+" : ""}${fmtDec(v, 1)}`) };
      case "score":
        return { label: "Score Médio", short: "Score Médio", isCum: false, getVal: (e) => e.avgScore, fmt: (v) => fmtDec(v, 1) };
      case "estandartes": {
        const sp = isSpCircuit();
        return { label: sp ? "Prêmios da Crítica SP" : "Estandartes de Ouro", short: sp ? "Prêmios" : "Estandartes", isCum: true, getVal: (e) => e.estandartes, fmt: (v) => String(v) };
      }
      case "titles":
      default:
        return { label: "Títulos", short: "Títulos", isCum: true, getVal: (e) => e.titles, fmt: (v) => String(v) };
    }
  }

  function buildTimeEvolutionSvg(rows, yMin, yMax) {
    const top5 = rows.slice(0, 5);
    if (!top5.length) return '<p class="empty-cell">Sem dados para desenhar a linha do tempo neste recorte.</p>';

    const metric = getSortMetricMeta();
    const span = Math.max(1, yMax - yMin + 1);
    const useDecades = span > 36;

    // Monta eixo X (anos ou décadas)
    const buckets = [];
    if (useDecades) {
      const startDec = Math.floor(yMin / 10) * 10;
      const endDec = Math.floor(yMax / 10) * 10;
      for (let d = startDec; d <= endDec; d += 10) {
        buckets.push({ key: d, label: `${String(d).slice(-2)}s`, min: d, max: d + 9 });
      }
    } else {
      for (let y = yMin; y <= yMax; y += 1) {
        buckets.push({ key: y, label: String(y), min: y, max: y });
      }
    }

    if (!buckets.length) return '<p class="empty-cell">Período inválido.</p>';

    const seriesList = top5.map((ent, idx) => {
      const pts = [];
      let cum = 0;
      for (const b of buckets) {
        let bTitles = 0, bPod = 0, bPar = 0, bEst = 0;
        let bScoreSum = 0, bScoreCnt = 0, bQSum = 0, bQCnt = 0, bDSum = 0, bDCnt = 0;
        for (let yr = b.min; yr <= b.max; yr++) {
          const yb = ent.byYear.get(yr);
          if (!yb) continue;
          bTitles += yb.titles;
          bPod += yb.podiums;
          bPar += yb.parades;
          bEst += yb.estandartes;
          bScoreSum += yb.scoreSum;
          bScoreCnt += yb.scoreCnt;
          bQSum += yb.qSum;
          bQCnt += yb.qCnt;
          bDSum += yb.deltaSum;
          bDCnt += yb.deltaCnt;
        }
        let val = null;
        if (metric.isCum) {
          if (rkState.sortBy === "podiums") cum += bPod;
          else if (rkState.sortBy === "parades") cum += bPar;
          else if (rkState.sortBy === "estandartes") cum += bEst;
          else cum += bTitles;
          val = cum;
        } else {
          if (rkState.sortBy === "quesito" && bQCnt) val = bQSum / bQCnt;
          else if (rkState.sortBy === "delta" && bDCnt) val = bDSum / bDCnt;
          else if (rkState.sortBy === "score" && bScoreCnt) val = bScoreSum / bScoreCnt;
        }
        pts.push({ b, val, bPar, bTitles, bPod });
      }
      return { ent, color: LINE_COLORS[idx % LINE_COLORS.length], pts };
    });

    const allVals = [];
    for (const s of seriesList) {
      for (const p of s.pts) {
        if (p.val != null) allVals.push(p.val);
      }
    }
    if (!allVals.length) return '<p class="empty-cell">Sem notas registradas neste critério para o período.</p>';

    let vMin = metric.isCum ? 0 : Math.min(...allVals);
    let vMax = Math.max(...allVals);
    if (vMin === vMax) {
      vMin = metric.isCum ? 0 : vMin - 1;
      vMax = vMax + 1;
    } else if (!metric.isCum) {
      const pad = (vMax - vMin) * 0.12;
      vMin -= pad;
      vMax += pad;
    } else {
      vMax = Math.max(1, vMax);
    }

    const W = 720;
    const H = 270;
    const m = { top: 18, right: 20, bottom: 38, left: 46 };
    const iw = W - m.left - m.right;
    const ih = H - m.top - m.bottom;

    const xOf = (i) => (buckets.length === 1 ? m.left + iw / 2 : m.left + (i / (buckets.length - 1)) * iw);
    const yOf = (v) => m.top + ih - ((v - vMin) / (vMax - vMin)) * ih;

    const yTicks = 4;
    let gridHtml = "";
    for (let t = 0; t <= yTicks; t++) {
      const val = vMin + ((vMax - vMin) * t) / yTicks;
      const y = yOf(val).toFixed(1);
      const lbl = metric.isCum ? Math.round(val) : fmtDec(val, rkState.sortBy === "quesito" ? 2 : 1);
      gridHtml += `<line x1="${m.left}" y1="${y}" x2="${W - m.right}" y2="${y}" class="tem-grid-line" />
        <text x="${m.left - 8}" y="${Number(y) + 4}" text-anchor="end" class="tem-axis-label">${lbl}</text>`;
    }

    const xStep = buckets.length > 18 ? Math.ceil(buckets.length / 12) : 1;
    const xLabelsHtml = buckets
      .map((b, i) => {
        if (i % xStep !== 0 && i !== buckets.length - 1) return "";
        return `<text x="${xOf(i).toFixed(1)}" y="${H - 12}" text-anchor="middle" class="tem-axis-label">${esc(b.label)}</text>`;
      })
      .join("");

    let pathsHtml = "";
    let dotsHtml = "";

    for (const ser of seriesList) {
      let pathD = "";
      let started = false;
      ser.pts.forEach((p, i) => {
        if (p.val == null) {
          started = false;
          return;
        }
        const cx = xOf(i).toFixed(1);
        const cy = yOf(p.val).toFixed(1);
        pathD += `${started ? " L" : "M"}${cx},${cy}`;
        started = true;

        const formatted = metric.isCum ? Math.round(p.val) : fmtDec(p.val, rkState.sortBy === "quesito" ? 2 : 1);
        const tip = `<strong>${esc(ser.ent.name)}</strong> (${esc(p.b.label)})<br>${esc(metric.label)}: <strong>${formatted}</strong>${p.bPar ? ` · ${p.bPar} desfile(s)` : ""}`;
        dotsHtml += `<circle cx="${cx}" cy="${cy}" r="3.8" fill="${ser.color}" stroke="var(--surface)" stroke-width="1.3" class="rk-chart-hit" data-rk-tip="${esc(tip)}"></circle>`;
      });
      if (pathD) {
        pathsHtml += `<path d="${pathD}" fill="none" stroke="${ser.color}" stroke-width="2.4" stroke-linejoin="round" stroke-linecap="round"></path>`;
      }
    }

    const legendHtml = seriesList
      .map((ser) => {
        const attr = ser.ent.isSchool
          ? `data-rk-open-school="${esc(ser.ent.key)}"`
          : `data-rk-open-person="${esc(ser.ent.key)}"`;
        return `<button type="button" class="rk-legend-item" ${attr}>
          <span class="rk-legend-dot" style="background:${ser.color};"></span>
          <span>${esc(ser.ent.name)}</span>
          <strong>${metric.fmt(metric.getVal(ser.ent))}</strong>
        </button>`;
      })
      .join("");

    return `
      <div class="tem-svg-wrap">
        <svg viewBox="0 0 ${W} ${H}" class="tem-svg" role="img" aria-label="Evolução dos Top 5 ao longo do período">
          ${gridHtml}
          ${pathsHtml}
          ${dotsHtml}
          ${xLabelsHtml}
        </svg>
      </div>
      <div class="rk-legend">${legendHtml}</div>
    `;
  }

  function buildTop10BarsHtml(rows) {
    const top10 = rows.slice(0, 10);
    if (!top10.length) return '<p class="empty-cell">Sem resultados para exibir.</p>';
    const metric = getSortMetricMeta();
    const prof = getProf();

    const vals = top10.map((r) => metric.getVal(r)).filter((v) => v != null);
    const maxV = vals.length ? Math.max(...vals.map((v) => Math.abs(v)), 0.1) : 1;
    const minV = vals.length ? Math.min(...vals, 0) : 0;

    return `<div class="rk-hbar-list">
      ${top10.map((ent, idx) => {
        const rawV = metric.getVal(ent);
        const theme = prof?.getSchoolTheme ? prof.getSchoolTheme(ent.mainSchool.slug, ent.mainSchool.name) : { primary: "#c8102e" };
        let pct = 0;
        if (rawV != null) {
          if (rkState.sortBy === "quesito" && rawV >= 8) {
            pct = Math.max(8, ((rawV - 9) / 1.0) * 100);
          } else if (minV < 0) {
            pct = Math.max(4, (Math.abs(rawV) / maxV) * 100);
          } else {
            pct = maxV > 0 ? Math.max(rawV > 0 ? 4 : 0, (rawV / maxV) * 100) : 0;
          }
        }
        pct = Math.min(100, pct);
        const attr = ent.isSchool
          ? `data-rk-open-school="${esc(ent.key)}"`
          : `data-rk-open-person="${esc(ent.key)}"`;
        return `<button type="button" class="rk-hbar-row" ${attr}>
          <span class="rk-hbar-rank">${idx + 1}º</span>
          <span class="rk-hbar-name">${esc(ent.name)}</span>
          <span class="rk-hbar-track">
            <span class="rk-hbar-fill" style="width:${pct.toFixed(1)}%;background:${theme.primary};"></span>
          </span>
          <span class="rk-hbar-val">${metric.fmt(rawV)}</span>
        </button>`;
      }).join("")}
    </div>`;
  }

  function renderPodiumHtml(rows) {
    const top3 = rows.slice(0, 3);
    if (!top3.length) return "";
    const metric = getSortMetricMeta();
    const prof = getProf();
    const medals = ["1º Lugar", "2º Lugar", "3º Lugar"];

    return `<section class="rk-podium-grid" aria-label="Pódio do ranking">
      ${top3.map((ent, idx) => {
        const theme = prof?.getSchoolTheme ? prof.getSchoolTheme(ent.mainSchool.slug, ent.mainSchool.name) : { primary: "#c8102e", secondary: "#ffffff", textOnPrimary: "#ffffff" };
        const visualHtml = ent.isSchool && prof?.renderClubCrestSvg
          ? prof.renderClubCrestSvg(theme, 52, ent.key, ent.name)
          : prof?.renderPersonAvatarHtml
            ? prof.renderPersonAvatarHtml(ent.key, ent.name, theme, "sm")
            : "";
        const attr = ent.isSchool
          ? `data-rk-open-school="${esc(ent.key)}"`
          : `data-rk-open-person="${esc(ent.key)}"`;
        const schoolsTxt = ent.schoolsList.slice(0, 3).map((s) => s.name).join(" · ");
        return `<button type="button" class="rk-podium-card is-pos-${idx + 1}" ${attr} style="--club-primary:${theme.primary};">
          <div class="rk-podium-head">
            <span class="rk-podium-medal">${medals[idx]}</span>
            <span class="rk-podium-period">${ent.minYear === ent.maxYear ? ent.minYear : `${ent.minYear}–${ent.maxYear}`}</span>
          </div>
          <div class="rk-podium-body">
            ${visualHtml}
            <div class="rk-podium-info">
              <h3>${esc(ent.name)}</h3>
              <small>${esc(schoolsTxt)}</small>
            </div>
          </div>
          <div class="rk-podium-metrics">
            <div class="rk-podium-main">
              <span>${esc(metric.short)}</span>
              <strong>${metric.fmt(metric.getVal(ent))}</strong>
            </div>
            <div class="rk-podium-sub">
              <span>${ent.titles} título(s)</span>
              <span>${ent.podiums} pódio(s)</span>
              <span>${ent.parades} desfile(s)</span>
            </div>
          </div>
        </button>`;
      }).join("")}
    </section>`;
  }

  function renderTableHtml(rows) {
    const modeDef = getActiveModeDef();
    const prof = getProf();
    if (!rows.length) {
      return '<p class="empty-cell">Nenhum registro encontrado com esses filtros. Tente reduzir o mínimo de carnavais.</p>';
    }

    const bodyRows = rows.slice(0, 120).map((ent, idx) => {
      const theme = prof?.getSchoolTheme ? prof.getSchoolTheme(ent.mainSchool.slug, ent.mainSchool.name) : { primary: "#c8102e", secondary: "#ffffff", textOnPrimary: "#ffffff" };
      const visualHtml = ent.isSchool && prof?.renderClubCrestSvg
        ? prof.renderClubCrestSvg(theme, 28, ent.key, ent.name)
        : prof?.renderPersonAvatarHtml
          ? prof.renderPersonAvatarHtml(ent.key, ent.name, theme, "sm")
          : "";
      const attr = ent.isSchool
        ? `data-rk-open-school="${esc(ent.key)}"`
        : `data-rk-open-person="${esc(ent.key)}"`;
      const schoolsTxt = ent.isSchool
        ? ""
        : `<div class="pct-sub" style="margin-left:0;">${esc(ent.schoolsList.slice(0, 3).map((s) => s.name).join(" · "))}${ent.schoolsList.length > 3 ? ` +${ent.schoolsList.length - 3}` : ""}</div>`;
      const deltaStr = ent.avgDelta == null
        ? "—"
        : `<span class="${ent.avgDelta >= 0 ? "delta-pos" : "delta-neg"}">${ent.avgDelta >= 0 ? "+" : ""}${fmtDec(ent.avgDelta, 1)}</span>`;

      return `<tr class="clickable-row" ${attr}>
        <td class="col-rank">${idx + 1}</td>
        <td>
          <div style="display:flex;align-items:center;gap:10px;">
            ${visualHtml}
            <div>
              <strong>${esc(ent.name)}</strong>${ent.isActive2027 ? ' <span class="badge badge-2027">2027</span>' : ""}
              ${schoolsTxt}
            </div>
          </div>
        </td>
        <td class="col-num">${ent.minYear === ent.maxYear ? ent.minYear : `${ent.minYear}–${ent.maxYear}`}</td>
        <td class="col-num">${ent.parades}</td>
        <td class="col-num"><strong>${ent.titles}</strong> <span class="pct-sub">${fmtPct(ent.titles, ent.parades)}</span></td>
        <td class="col-num">${ent.podiums} <span class="pct-sub">${fmtPct(ent.podiums, ent.parades)}</span></td>
        <td class="col-num">${ent.avgQ != null ? fmtDec(ent.avgQ, 2) : "—"}</td>
        <td class="col-num">${deltaStr}</td>
        <td class="col-num"><strong>${fmtDec(ent.avgScore, 1)}</strong></td>
      </tr>`;
    }).join("");

    return `<div class="table-scroll">
      <table class="data-table">
        <thead>
          <tr>
            <th class="col-rank">#</th>
            <th>${entLabelForMode(modeDef)}</th>
            <th class="col-num">Período</th>
            <th class="col-num">Desfiles</th>
            <th class="col-num">Títulos</th>
            <th class="col-num">Pódios</th>
            <th class="col-num">${esc(modeDef.quesitoLabel)}</th>
            <th class="col-num">Delta WAR</th>
            <th class="col-num">Score Médio</th>
          </tr>
        </thead>
        <tbody>${bodyRows}</tbody>
      </table>
    </div>`;
  }

  function entLabelForMode(modeDef) {
    if (modeDef.key === "escolas") return "Escola";
    if (modeDef.key === "outros") {
      return EXTRA_ROLES.find((r) => r.key === rkState.extraRole)?.label || "Integrante";
    }
    return modeDef.label;
  }

  function buildQueryString() {
    const p = new URLSearchParams();
    if (rkState.mode !== "interprete") p.set("tipo", rkState.mode);
    if (rkState.mode === "outros" && rkState.extraRole !== "presidente") p.set("cargo", rkState.extraRole);
    if (rkState.grupo !== "Grupo Especial") p.set("grupo", rkState.grupo || "todos");
    if (rkState.period) p.set("periodo", rkState.period);
    p.set("de", String(rkState.yearMin));
    p.set("ate", String(rkState.yearMax));
    if (rkState.sortBy !== "titles") p.set("ordem", rkState.sortBy);
    if (rkState.minParades !== 2) p.set("min", String(rkState.minParades));
    if (rkState.only2027) p.set("ativos2027", "1");
    if (rkState.query.trim()) p.set("q", rkState.query.trim());
    return `?${p.toString()}`;
  }

  function syncUrl() {
    if (getApi()?.getState()?.activeTab !== "rankings") return;
    if (!window.SAMBAS_ROUTER?.syncPath) return;
    window.SAMBAS_ROUTER.syncPath("/rankings", {
      search: buildQueryString(),
      replace: true,
      title: `Rankings (${getActiveModeDef().label}) · passarela.`,
      desc: "Rankings históricos filtráveis de intérpretes, carnavalescos, mestres de bateria, casais e escolas.",
    });
  }

  function applyQueryParams(params) {
    if (!params) return;
    if (params.get("tipo") && MODE_DEFS.some((m) => m.key === params.get("tipo"))) {
      rkState.mode = params.get("tipo");
    }
    if (params.get("cargo")) rkState.extraRole = params.get("cargo");
    if (params.get("grupo")) rkState.grupo = params.get("grupo") === "todos" ? "" : params.get("grupo");
    if (params.get("periodo")) {
      const pr = PERIOD_PRESETS.find((x) => x.key === params.get("periodo"));
      if (pr) {
        rkState.period = pr.key;
        rkState.yearMin = pr.yMin;
        rkState.yearMax = pr.yMax;
      }
    }
    if (params.get("de")) { rkState.yearMin = Number(params.get("de")) || 1932; rkState.period = ""; }
    if (params.get("ate")) { rkState.yearMax = Number(params.get("ate")) || 2026; rkState.period = ""; }
    if (params.get("ordem")) rkState.sortBy = params.get("ordem");
    if (params.get("min")) rkState.minParades = Number(params.get("min")) || 1;
    if (params.get("ativos2027") === "1") rkState.only2027 = true;
    if (params.get("q") != null) rkState.query = params.get("q");
  }

  function updateDynamic(container) {
    const { rows, yMin, yMax, totalParades } = computeRankings();
    const metric = getSortMetricMeta();

    const summaryEl = container.querySelector("#rkSummaryLine");
    if (summaryEl) {
      summaryEl.innerHTML = `<strong>${rows.length}</strong> classificado(s) em <strong>${totalParades}</strong> desfiles (${yMin}–${yMax}${rkState.grupo ? ` · ${esc(rkState.grupo)}` : " · Todos os grupos"})`;
    }

    const podiumWrap = container.querySelector("#rkPodiumWrap");
    if (podiumWrap) podiumWrap.innerHTML = renderPodiumHtml(rows);

    const lineWrap = container.querySelector("#rkLineChartWrap");
    if (lineWrap) lineWrap.innerHTML = buildTimeEvolutionSvg(rows, yMin, yMax);

    const lineTitle = container.querySelector("#rkLineChartTitle");
    if (lineTitle) lineTitle.textContent = `Evolução ao Longo do Tempo · Top 5 (${metric.label})`;

    const barWrap = container.querySelector("#rkBarChartWrap");
    if (barWrap) barWrap.innerHTML = buildTop10BarsHtml(rows);

    const barTitle = container.querySelector("#rkBarChartTitle");
    if (barTitle) barTitle.textContent = `Comparativo Top 10 · ${metric.label}`;

    const tableWrap = container.querySelector("#rkTableWrap");
    if (tableWrap) tableWrap.innerHTML = renderTableHtml(rows);

    const copyBtn = container.querySelector("#btnRkCopyLink");
    if (copyBtn) copyBtn.dataset.copyLink = `/rankings${buildQueryString()}`;

    syncUrl();
  }

  function renderTab() {
    const container = document.getElementById("tab-rankings");
    if (!container) return;
    if (!window.SAMBAS_DB?.sambas) {
      container.innerHTML = '<div class="data-panel pad-panel"><p class="empty-cell">Base de desfiles ainda carregando…</p></div>';
      return;
    }

    const sp = isSpCircuit();
    const minY = sp ? 1949 : 1932;
    const modeTabs = MODE_DEFS.map((m) => `<button type="button" class="sub-tab ${rkState.mode === m.key ? "active" : ""}" data-rk-mode="${m.key}">${esc(m.label)}</button>`).join("");
    const periodPills = getPeriodPresets().map((pr) => `<button type="button" class="tem-lens-btn ${rkState.period === pr.key ? "active" : ""}" data-rk-period="${pr.key}">${esc(pr.label)}</button>`).join("");
    const grupoOptions = sp
      ? [
          ["", "Todas as divisões"],
          ["Grupo Especial", "Grupo Especial"],
          ["Grupo de Acesso 1", "Grupo de Acesso 1"],
          ["Grupo de Acesso 2", "Grupo de Acesso 2"],
          ["UESP / Bairros", "UESP / Bairros"],
          ["Blocos Especiais / Fantasia", "Blocos Especiais / Fantasia"],
        ]
      : [
          ["", "Todas as divisões"],
          ["Grupo Especial", "Grupo Especial"],
          ["Série Ouro", "Série Ouro (2022–2026)"],
          ["Série A / Acesso", "Série A / Acesso (1952–2020)"],
          ["Série Prata", "Série Prata"],
          ["Série Bronze", "Série Bronze"],
          ["Grupos D / E / Avaliação", "Grupos D / E / Avaliação"],
        ];

    container.innerHTML = `
      <header class="tem-hero rk-hero">
        <div class="tem-hero-text">
          <span class="tem-kicker">Central de Desempenho · ${minY}–2026</span>
          <h2>Rankings Históricos do Carnaval${sp ? " Paulistano" : ""}</h2>
          <p>Compare intérpretes, carnavalescos, mestres de bateria, casais e escolas em qualquer recorte de tempo, com curvas de evolução e notas oficiais por quesito.</p>
        </div>
        <div class="tem-lens-pills" role="group" aria-label="Períodos rápidos">
          ${periodPills}
        </div>
      </header>

      <div class="sub-tabs rk-mode-tabs" role="tablist" aria-label="Categoria do ranking">
        ${modeTabs}
      </div>
      ${rkState.mode === "comparar" ? '<div id="rkCompareWrap"></div>' : rkState.mode === "parcerias" ? '<div id="rkParceriasWrap"></div>' : `
      <article class="data-panel rk-filters-panel">
        <div class="rk-filters-grid">
          ${rkState.mode === "outros" ? `
            <div class="filter-field">
              <label for="rkExtraRole">Cargo</label>
              <select id="rkExtraRole">
                ${EXTRA_ROLES.map((er) => `<option value="${er.key}" ${rkState.extraRole === er.key ? "selected" : ""}>${esc(er.label)}</option>`).join("")}
              </select>
            </div>
          ` : ""}
          <div class="filter-field">
            <label for="rkFilterGrupo">Divisão</label>
            <select id="rkFilterGrupo">
              ${grupoOptions.map(([val, lbl]) => `<option value="${esc(val)}" ${rkState.grupo === val ? "selected" : ""}>${esc(lbl)}</option>`).join("")}
            </select>
          </div>
          <div class="filter-field">
            <label for="rkYearMin">De (ano)</label>
            <input type="number" id="rkYearMin" min="${minY}" max="2026" value="${rkState.yearMin}">
          </div>
          <div class="filter-field">
            <label for="rkYearMax">Até (ano)</label>
            <input type="number" id="rkYearMax" min="${minY}" max="2026" value="${rkState.yearMax}">
          </div>
          <div class="filter-field">
            <label for="rkSortBy">Ordenar ranking por</label>
            <select id="rkSortBy">
              <option value="titles" ${rkState.sortBy === "titles" ? "selected" : ""}>Mais Títulos</option>
              <option value="podiums" ${rkState.sortBy === "podiums" ? "selected" : ""}>Mais Pódios (Top 3)</option>
              <option value="parades" ${rkState.sortBy === "parades" ? "selected" : ""}>Mais Desfiles (Longevidade)</option>
              <option value="quesito" ${rkState.sortBy === "quesito" ? "selected" : ""}>Melhor Nota no Quesito</option>
              <option value="delta" ${rkState.sortBy === "delta" ? "selected" : ""}>Maior Impacto (Delta WAR)</option>
              <option value="score" ${rkState.sortBy === "score" ? "selected" : ""}>Score Médio Geral</option>
              <option value="estandartes" ${rkState.sortBy === "estandartes" ? "selected" : ""}>${sp ? "Mais Prêmios da Crítica SP" : "Mais Estandartes de Ouro"}</option>
            </select>
          </div>
          <div class="filter-field">
            <label for="rkMinParades">Mín. de desfiles</label>
            <select id="rkMinParades">
              <option value="1" ${rkState.minParades === 1 ? "selected" : ""}>1+ desfile</option>
              <option value="2" ${rkState.minParades === 2 ? "selected" : ""}>2+ desfiles</option>
              <option value="3" ${rkState.minParades === 3 ? "selected" : ""}>3+ desfiles</option>
              <option value="5" ${rkState.minParades === 5 ? "selected" : ""}>5+ desfiles</option>
              <option value="10" ${rkState.minParades === 10 ? "selected" : ""}>10+ desfiles</option>
            </select>
          </div>
          <div class="filter-field">
            <label for="rkSearch">Buscar nome ou escola</label>
            <input type="search" id="rkSearch" value="${esc(rkState.query)}" placeholder="${sp ? "Ex.: Mocidade Alegre, Vai-Vai, Gaviões…" : "Ex.: Wander, Paulo Barros, Viradouro…"}" autocomplete="off">
          </div>
        </div>
        <div class="rk-filters-foot">
          <div style="display:flex;align-items:center;gap:14px;flex-wrap:wrap;">
            ${sp ? "" : `<label class="toggle-chip">
              <input type="checkbox" id="rkOnly2027" ${rkState.only2027 ? "checked" : ""}>
              <span>Somente em atividade em 2027</span>
            </label>`}
            <span id="rkSummaryLine" class="pct-sub" style="margin-left:0;"></span>
          </div>
          <div style="display:flex;gap:8px;flex-wrap:wrap;">
            <button type="button" id="btnRkCard" class="btn-secondary btn-sm">Gerar card PNG</button>
            <button type="button" id="btnRkCopyLink" class="btn-secondary btn-sm btn-copy-link" data-copy-link="">Copiar link do ranking</button>
          </div>
        </div>
      </article>

      <div id="rkPodiumWrap"></div>

      <div class="rk-charts-grid">
        <article class="data-panel pad-panel">
          <h2 id="rkLineChartTitle">Evolução ao Longo do Tempo</h2>
          <p class="panel-desc" style="margin-bottom:10px;">Trajetória acumulada (títulos, pódios, desfiles) ou desempenho anual dos Top 5 no período selecionado.</p>
          <div id="rkLineChartWrap"></div>
        </article>
        <article class="data-panel pad-panel">
          <h2 id="rkBarChartTitle">Comparativo Top 10</h2>
          <p class="panel-desc" style="margin-bottom:10px;">Clique em qualquer nome para abrir o perfil completo.</p>
          <div id="rkBarChartWrap"></div>
        </article>
      </div>

      <article class="data-panel">
        <header class="panel-header">
          <div>
            <h2>Classificação Completa</h2>
            <p class="panel-desc">Clique em qualquer linha para abrir o perfil da pessoa ou escola.</p>
          </div>
        </header>
        <div id="rkTableWrap"></div>
      </article>
      `}
    `;

    if (rkState.mode === "comparar") {
      window.SAMBAS_COMPARE?.renderInto?.(container.querySelector("#rkCompareWrap"));
    } else if (rkState.mode === "parcerias") {
      renderParceriasSection(container.querySelector("#rkParceriasWrap"));
    } else {
      updateDynamic(container);
    }
    bindControls(container);
  }

  function renderParceriasSection(wrap) {
    if (!wrap) return;
    const sambas = window.SAMBAS_DB?.sambas || [];
    const prof = getProf();
    const splitNames = prof?.splitPersonNames || ((v) => (v ? [String(v)] : []));
    const normKey = prof?.normPersonKey || ((v) => String(v || "").toLowerCase().trim());
    const yMin = Number(rkState.yearMin) || 1932;
    const yMax = Number(rkState.yearMax) || 2026;
    const grupo = rkState.grupo || "Grupo Especial";

    const pairMap = new Map();
    const addPair = (key, leftName, leftType, leftId, rightName, rightType, rightId, r) => {
      let obj = pairMap.get(key);
      if (!obj) {
        obj = {
          key,
          leftName,
          leftType,
          leftId,
          rightName,
          rightType,
          rightId,
          parades: 0,
          titles: 0,
          podiums: 0,
          scoreSum: 0,
          scoreCnt: 0,
          minYear: r.year,
          maxYear: r.year,
        };
        pairMap.set(key, obj);
      }
      obj.parades += 1;
      if (r.is_campea) obj.titles += 1;
      if (r.is_podio) obj.podiums += 1;
      if (r.rank_score != null) {
        obj.scoreSum += Number(r.rank_score);
        obj.scoreCnt += 1;
      }
      if (r.year < obj.minYear) obj.minYear = r.year;
      if (r.year > obj.maxYear) obj.maxYear = r.year;
    };

    for (const r of sambas) {
      if (grupo && r.grupo !== grupo) continue;
      if (r.year < yMin || r.year > yMax) continue;
      if (rkState.pairType === "car_escola" && r.carnavalesco) {
        for (const nm of splitNames(r.carnavalesco)) {
          const pk = normKey(nm);
          if (pk) addPair(`${pk}::${r.school_slug}`, nm, "person", pk, r.school, "school", r.school_slug, r);
        }
      } else if (rkState.pairType === "int_escola" && r.interprete) {
        for (const nm of splitNames(r.interprete)) {
          const pk = normKey(nm);
          if (pk) addPair(`${pk}::${r.school_slug}`, nm, "person", pk, r.school, "school", r.school_slug, r);
        }
      } else if (rkState.pairType === "bat_escola" && r.direcao_bateria) {
        for (const nm of splitNames(r.direcao_bateria)) {
          const pk = normKey(nm);
          if (pk) addPair(`${pk}::${r.school_slug}`, nm, "person", pk, r.school, "school", r.school_slug, r);
        }
      } else if (rkState.pairType === "car_int" && r.carnavalesco && r.interprete) {
        const cars = splitNames(r.carnavalesco);
        const ints = splitNames(r.interprete);
        for (const cn of cars) {
          const ck = normKey(cn);
          if (!ck) continue;
          for (const iname of ints) {
            const ik = normKey(iname);
            if (!ik) continue;
            addPair(`${ck}::${ik}`, cn, "person", ck, iname, "person", ik, r);
          }
        }
      }
    }

    const rows = Array.from(pairMap.values())
      .filter((p) => p.parades >= 2)
      .sort((a, b) => b.titles - a.titles || b.podiums - a.podiums || b.parades - a.parades || (b.scoreSum / Math.max(1, b.scoreCnt)) - (a.scoreSum / Math.max(1, a.scoreCnt)))
      .slice(0, 60);

    const makeEntityLink = (name, type, id) =>
      type === "school"
        ? (prof?.makeSchoolChip ? prof.makeSchoolChip(id, name) : `<button type="button" class="entity-link" data-open-school="${esc(id)}">${esc(name)}</button>`)
        : `<button type="button" class="entity-link" data-open-person="${esc(id)}"><strong>${esc(name)}</strong></button>`;

    const top3 = rows.slice(0, 3);
    const podiumHtml = top3.length
      ? `<div class="rk-podium-grid">
          ${top3.map((p, idx) => `
            <article class="rk-podium-card ${idx === 0 ? "is-gold" : ""}">
              <div class="rk-podium-top">
                <span class="badge ${idx === 0 ? "badge-champea" : "badge-podio"}">${idx + 1}º lugar</span>
                <small>${p.minYear}–${p.maxYear}</small>
              </div>
              <div class="rk-podium-name" style="margin:6px 0 8px;display:flex;flex-wrap:wrap;align-items:center;gap:6px;">
                ${makeEntityLink(p.leftName, p.leftType, p.leftId)}
                <span class="pct-sub">+</span>
                ${makeEntityLink(p.rightName, p.rightType, p.rightId)}
              </div>
              <div class="rk-podium-stats">
                <span><strong>${p.titles}</strong> título(s)</span>
                <span><strong>${p.podiums}</strong> pódio(s)</span>
                <span><strong>${p.parades}</strong> desfile(s)</span>
              </div>
            </article>
          `).join("")}
        </div>`
      : "";

    const pills = PAIR_TYPES.map(
      (pt) => `<button type="button" class="tem-lens-btn ${rkState.pairType === pt.key ? "active" : ""}" data-pair-type="${pt.key}">${esc(pt.label)}</button>`
    ).join("");

    wrap.innerHTML = `
      <article class="data-panel pad-panel" style="margin-bottom:14px;">
        <div style="display:flex;justify-content:space-between;align-items:center;flex-wrap:wrap;gap:10px;">
          <div class="tem-lens-pills parcerias-pills">${pills}</div>
          <span class="pct-sub">Recorte: ${esc(grupo || "Todas as divisões")} (${yMin}–${yMax}) · mín. 2 desfiles juntos</span>
        </div>
      </article>
      ${podiumHtml}
      <article class="data-panel" style="margin-top:14px;">
        <header class="panel-header">
          <div>
            <h2>Ranking de Parcerias Lendárias</h2>
            <p class="panel-desc">Duplas históricas ordenadas por títulos, pódios e desfiles juntos no recorte ativo.</p>
          </div>
        </header>
        <div class="table-scroll">
          <table class="freq-table">
            <thead>
              <tr>
                <th class="col-rank">#</th>
                <th>Parceria</th>
                <th class="col-num">Período</th>
                <th class="col-num">Desfiles</th>
                <th class="col-num">Títulos</th>
                <th class="col-num">Pódios</th>
                <th class="col-num">Score Médio</th>
              </tr>
            </thead>
            <tbody>
              ${rows.length ? rows.map((p, idx) => `
                <tr>
                  <td class="col-rank">${idx + 1}</td>
                  <td><div style="display:flex;flex-wrap:wrap;align-items:center;gap:6px;">${makeEntityLink(p.leftName, p.leftType, p.leftId)} <span class="pct-sub">+</span> ${makeEntityLink(p.rightName, p.rightType, p.rightId)}</div></td>
                  <td class="col-num">${p.minYear === p.maxYear ? p.minYear : `${p.minYear}–${p.maxYear}`}</td>
                  <td class="col-num">${p.parades}</td>
                  <td class="col-num"><strong>${p.titles}</strong></td>
                  <td class="col-num">${p.podiums}</td>
                  <td class="col-num">${p.scoreCnt ? fmtDec(p.scoreSum / p.scoreCnt, 1) : "—"}</td>
                </tr>
              `).join("") : '<tr><td colspan="7" class="empty-cell">Nenhuma parceria com 2+ desfiles neste recorte.</td></tr>'}
            </tbody>
          </table>
        </div>
      </article>
    `;

    wrap.querySelectorAll("[data-pair-type]").forEach((btn) => {
      btn.addEventListener("click", () => {
        rkState.pairType = btn.dataset.pairType;
        renderParceriasSection(wrap);
      });
    });
  }

  function showTip(html, ev) {
    if (!tooltipEl) {
      tooltipEl = document.createElement("div");
      tooltipEl.className = "tem-tooltip hidden";
      document.body.appendChild(tooltipEl);
    }
    tooltipEl.innerHTML = html;
    tooltipEl.classList.remove("hidden");
    tooltipEl.style.left = `${Math.min(window.innerWidth - 260, ev.clientX + 14)}px`;
    tooltipEl.style.top = `${Math.max(12, ev.clientY - 14)}px`;
  }

  function hideTip() {
    if (tooltipEl) tooltipEl.classList.add("hidden");
  }

  function bindControls(container) {
    container.querySelector("#rkExtraRole")?.addEventListener("change", (e) => {
      rkState.extraRole = e.target.value;
      updateDynamic(container);
    });
    container.querySelector("#rkFilterGrupo")?.addEventListener("change", (e) => {
      rkState.grupo = e.target.value;
      if (rkState.grupo === "Série Ouro" && rkState.minParades > 2) {
        rkState.minParades = 2;
        const minEl = container.querySelector("#rkMinParades");
        if (minEl) minEl.value = "2";
      }
      updateDynamic(container);
    });
    const onYearChange = () => {
      rkState.period = "";
      rkState.yearMin = Number(container.querySelector("#rkYearMin")?.value) || 1932;
      rkState.yearMax = Number(container.querySelector("#rkYearMax")?.value) || 2026;
      container.querySelectorAll("[data-rk-period]").forEach((b) => b.classList.remove("active"));
      updateDynamic(container);
    };
    container.querySelector("#rkYearMin")?.addEventListener("change", onYearChange);
    container.querySelector("#rkYearMax")?.addEventListener("change", onYearChange);

    container.querySelector("#rkSortBy")?.addEventListener("change", (e) => {
      rkState.sortBy = e.target.value;
      updateDynamic(container);
    });
    container.querySelector("#rkMinParades")?.addEventListener("change", (e) => {
      rkState.minParades = Number(e.target.value) || 1;
      updateDynamic(container);
    });
    container.querySelector("#rkOnly2027")?.addEventListener("change", (e) => {
      rkState.only2027 = Boolean(e.target.checked);
      updateDynamic(container);
    });
    let qTimer = null;
    container.querySelector("#rkSearch")?.addEventListener("input", (e) => {
      rkState.query = e.target.value;
      clearTimeout(qTimer);
      qTimer = setTimeout(() => updateDynamic(container), 110);
    });
    container.querySelector("#btnRkCard")?.addEventListener("click", () => {
      if (window.SAMBAS_SHARECARD?.downloadRankingCard) {
        const res = computeRankings();
        const modeDef = getActiveModeDef();
        const sub = `${rkState.yearMin}–${rkState.yearMax} · ${rkState.grupo || "Todas as divisões"}`;
        window.SAMBAS_SHARECARD.downloadRankingCard(`Top 5 · ${modeDef.label}`, sub, res.rows);
      }
    });

    if (boundEvents) return;
    boundEvents = true;

    container.addEventListener("mousemove", (e) => {
      const hit = e.target.closest("[data-rk-tip]");
      if (hit) showTip(hit.dataset.rkTip, e);
      else hideTip();
    });
    container.addEventListener("mouseleave", hideTip);

    container.addEventListener("click", (e) => {
      const modeBtn = e.target.closest("[data-rk-mode]");
      if (modeBtn) {
        rkState.mode = modeBtn.dataset.rkMode;
        if (rkState.mode !== "escolas" && rkState.sortBy === "estandartes") {
          rkState.sortBy = "titles";
        }
        renderTab();
        return;
      }

      const periodBtn = e.target.closest("[data-rk-period]");
      if (periodBtn) {
        const pr = getPeriodPresets().find((x) => x.key === periodBtn.dataset.rkPeriod);
        if (pr) {
          rkState.period = pr.key;
          rkState.yearMin = pr.yMin;
          rkState.yearMax = pr.yMax;
          renderTab();
        }
        return;
      }

      const openSc = e.target.closest("[data-rk-open-school]");
      if (openSc && getProf()?.openSchool) {
        getProf().openSchool(openSc.dataset.rkOpenSchool);
        return;
      }

      const openPp = e.target.closest("[data-rk-open-person]");
      if (openPp && getProf()?.openPerson) {
        getProf().openPerson(openPp.dataset.rkOpenPerson);
      }
    });
  }

  function resetForCircuit() {
    const sp = isSpCircuit();
    Object.assign(rkState, {
      period: "tudo",
      grupo: "Grupo Especial",
      yearMin: sp ? 1949 : 1932,
      yearMax: 2026,
      only2027: false,
      query: "",
    });
  }

  window.SAMBAS_RANKINGS = {
    renderTab,
    applyQueryParams,
    resetForCircuit,
    setMode: (mode) => {
      rkState.mode = mode || "interprete";
    },
  };
})();
