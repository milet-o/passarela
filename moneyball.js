(function () {
  "use strict";

  function getApi() {
    return window.SAMBAS_APP;
  }

  function esc(s) {
    return String(s == null ? "" : s)
      .replace(/&/g, "&amp;")
      .replace(/</g, "&lt;")
      .replace(/>/g, "&gt;")
      .replace(/"/g, "&quot;")
      .replace(/'/g, "&#39;");
  }

  function fmtDec(n, digits = 1) {
    return Number(n || 0).toFixed(digits).replace(".", ",");
  }

  function fmtNum(n) {
    return Number(n || 0).toLocaleString("pt-BR");
  }

  const mbState = {
    method: "ridge", // "ridge" | "plackett"
    forecastSub: "projecao", // "projecao" | "guia" | "palpite"
    palpiteOrder: null,
    useCritic: true,
    selectedSlug: null,
    timelineMode: "rank", // "rank" | "prob"
    timelineFocusSlug: null,
    sim: {
      slug: null,
      dia: "Segunda",
      ordem: 2,
      critic: 9.85,
      teamDelta: 0,
      sinopseDelta: 0,
      volMult: 1.0,
    },
  };

  function getActiveModel(fc) {
    if (!fc) return null;
    if (mbState.method === "plackett" && fc.plackett_luce && Array.isArray(fc.plackett_luce.schools)) {
      return fc.plackett_luce;
    }
    return fc;
  }

  function getMethodLabel(method) {
    return method === "plackett" ? "Plackett-Luce" : "Weighted Ridge V2";
  }

  const TIMELINE_COLORS = {
    "unidos-do-viradouro": "#C8102E",
    "beija-flor-de-nilopolis": "#0057B8",
    "academicos-do-grande-rio": "#15803D",
    "imperatriz-leopoldinense": "#B45309",
    "academicos-do-salgueiro": "#881337",
    "estacao-primeira-de-mangueira": "#DB2777",
    "unidos-de-vila-isabel": "#0284C7",
    "unidos-da-tijuca": "#CA8A04",
    "portela": "#1E3A8A",
    "paraiso-do-tuiuti": "#0F766E",
    "mocidade-independente-de-padre-miguel": "#16A34A",
    "uniao-de-marica": "#7C2D12",
  };

  const SHORT_NAMES = {
    "unidos-do-viradouro": "Viradouro",
    "beija-flor-de-nilopolis": "Beija-Flor",
    "academicos-do-grande-rio": "Grande Rio",
    "imperatriz-leopoldinense": "Imperatriz",
    "academicos-do-salgueiro": "Salgueiro",
    "estacao-primeira-de-mangueira": "Mangueira",
    "unidos-de-vila-isabel": "Vila Isabel",
    "unidos-da-tijuca": "U. da Tijuca",
    "portela": "Portela",
    "paraiso-do-tuiuti": "Tuiuti",
    "mocidade-independente-de-padre-miguel": "Mocidade",
    "uniao-de-marica": "Maricá",
  };

  function getChartColor(slug) {
    if (TIMELINE_COLORS[slug]) return TIMELINE_COLORS[slug];
    const th = window.SAMBAS_PROFILES?.getSchoolTheme?.(slug, slug);
    return th?.primary || "#475569";
  }

  function getShortName(slug, fallback) {
    return SHORT_NAMES[slug] || fallback || slug;
  }

  function getWeight(modelObj, featureName, fallback) {
    const w = (modelObj?.model_weights || []).find((x) => x.feature === featureName);
    return w ? Number(w.coef) : fallback;
  }

  function schoolDotHtml(slug, name) {
    const prof = window.SAMBAS_PROFILES;
    if (!prof || !prof.getSchoolTheme) return "";
    const th = prof.getSchoolTheme(slug, name);
    return `<span class="school-dot" style="background:${th.primary};border-color:${th.secondary};"></span>`;
  }

  function buildTimelineInspectorHtml(seriesObj, milestones) {
    if (!seriesObj) return "";
    const delta = Number(seriesObj.delta_rank_mai_dez || 0);
    const deltaLabel = delta > 0 ? `+${delta} pos.` : delta < 0 ? `${delta} pos.` : "estável";
    const stepsHtml = (seriesObj.points || [])
      .map((pt, idx) => {
        const ms = milestones[idx] || {};
        return `<div class="fc-tl-step">
          <span>${esc(ms.label || pt.milestone_id)}</span>
          <strong>#${pt.rank} · ${fmtDec(pt.prob_campea, 1)}%</strong>
          <small>Score ${fmtDec(pt.score, 1)} · Top 6 ${fmtDec(pt.prob_top6, 0)}%</small>
        </div>`;
      })
      .join("");
    return `
      <div style="display:flex;align-items:center;gap:8px;min-width:190px;">
        ${schoolDotHtml(seriesObj.school_slug, seriesObj.school)}
        <div>
          <strong>${esc(seriesObj.school)}</strong>
          <div class="pct-sub" style="margin-left:0;">Mai → Dez: ${esc(deltaLabel)}</div>
        </div>
      </div>
      <div class="fc-tl-steps">${stepsHtml}</div>
      <button type="button" class="btn-secondary" data-fc-focus-raiox="${esc(seriesObj.school_slug)}">Ver no Raio-X</button>
    `;
  }

  function buildTimelineSectionHtml(fc, activeSlug, fallbackSlug) {
    const tl = fc.timeline_2027;
    if (!tl || !Array.isArray(tl.milestones) || !Array.isArray(tl.series) || !tl.series.length) {
      return "";
    }
    const milestones = tl.milestones;
    const series = tl.series;
    const mode = mbState.timelineMode; // "rank" | "prob"
    const focusSlug = activeSlug && series.some((s) => s.school_slug === activeSlug) ? activeSlug : null;
    const inspectSlug = focusSlug || (series.some((s) => s.school_slug === fallbackSlug) ? fallbackSlug : series[0].school_slug);
    const inspectObj = series.find((s) => s.school_slug === inspectSlug) || series[0];

    const W = 960;
    const H = 438;
    const padL = 56;
    const padR = 188;
    const padT = 26;
    const padB = 58;
    const plotW = W - padL - padR;
    const plotH = H - padT - padB;
    const nMs = milestones.length;
    const xAt = (i) => (nMs <= 1 ? padL + plotW / 2 : padL + (i / (nMs - 1)) * plotW);

    const maxProb = Math.max(25, ...series.flatMap((s) => (s.points || []).map((p) => Number(p.prob_campea || 0))));
    const probCeil = Math.ceil(maxProb / 5) * 5;
    const yAtRank = (rk) => padT + ((rk - 1) / 11) * plotH;
    const yAtProb = (pr) => padT + (1 - Math.min(probCeil, Math.max(0, pr)) / probCeil) * plotH;
    const yVal = (pt) => (mode === "prob" ? yAtProb(pt.prob_campea) : yAtRank(pt.rank));

    // Background zones and gridlines
    let gridSvg = "";
    if (mode === "rank") {
      const top6H = yAtRank(6.42) - (padT - 12);
      const rebY = yAtRank(11.58);
      const rebH = padT + plotH + 10 - rebY;
      gridSvg += `<rect x="${padL - 8}" y="${padT - 12}" width="${plotW + 16}" height="${top6H}" fill="var(--forest)" fill-opacity="0.06" rx="4"/>`;
      gridSvg += `<rect x="${padL - 8}" y="${rebY}" width="${plotW + 16}" height="${rebH}" fill="var(--crimson)" fill-opacity="0.06" rx="4"/>`;
      gridSvg += `<text x="${padL}" y="${padT - 2}" fill="var(--forest-ink)" font-size="10" font-weight="700">ZONA DAS CAMPEÃS (1º–6º)</text>`;
      for (let rk = 1; rk <= 12; rk++) {
        const y = yAtRank(rk);
        gridSvg += `<line x1="${padL}" y1="${y.toFixed(1)}" x2="${padL + plotW}" y2="${y.toFixed(1)}" stroke="var(--border)" stroke-width="1" stroke-dasharray="${rk === 6 || rk === 12 ? "4,3" : "none"}" opacity="${rk === 6 || rk === 12 ? "0.95" : "0.6"}"/>`;
        gridSvg += `<text x="${padL - 14}" y="${(y + 4).toFixed(1)}" text-anchor="end" fill="var(--ink-muted)" font-family="var(--font-mono)" font-size="11" font-weight="600">${rk}º</text>`;
      }
    } else {
      const step = probCeil > 40 ? 10 : 5;
      for (let p = 0; p <= probCeil; p += step) {
        const y = yAtProb(p);
        gridSvg += `<line x1="${padL}" y1="${y.toFixed(1)}" x2="${padL + plotW}" y2="${y.toFixed(1)}" stroke="var(--border)" stroke-width="1" opacity="0.7"/>`;
        gridSvg += `<text x="${padL - 12}" y="${(y + 4).toFixed(1)}" text-anchor="end" fill="var(--ink-muted)" font-family="var(--font-mono)" font-size="11" font-weight="600">${p}%</text>`;
      }
    }

    // Milestone vertical axes + labels
    const shortSub = {
      "2026-05": "Base",
      "2026-06": "Ordem",
      "2026-08": "Equipes",
      "2026-10": "Sambas",
      "2026-11": "Crítica",
      "2026-12": "Minidesfile",
    };
    milestones.forEach((ms, i) => {
      const x = xAt(i);
      gridSvg += `<line x1="${x.toFixed(1)}" y1="${padT - 8}" x2="${x.toFixed(1)}" y2="${padT + plotH + 6}" stroke="var(--border-strong)" stroke-width="1"/>`;
      gridSvg += `<text x="${x.toFixed(1)}" y="${H - 28}" text-anchor="middle" fill="var(--ink)" font-size="11.5" font-weight="700">${esc(ms.label)}</text>`;
      gridSvg += `<text x="${x.toFixed(1)}" y="${H - 13}" text-anchor="middle" fill="var(--ink-faint)" font-size="10">${esc(shortSub[ms.id] || "")}</text>`;
    });

    // De-conflict right labels when in prob mode
    const endPositions = series
      .map((s) => {
        const lastPt = s.points[s.points.length - 1];
        return {
          slug: s.school_slug,
          rawY: yVal(lastPt),
          rank: lastPt.rank,
          prob: lastPt.prob_campea,
        };
      })
      .sort((a, b) => a.rawY - b.rawY || a.rank - b.rank);

    const minGap = mode === "prob" ? 16.5 : 14;
    const minY = padT - 4;
    const maxY = padT + plotH + 4;
    for (let i = 1; i < endPositions.length; i++) {
      if (endPositions[i].rawY - endPositions[i - 1].rawY < minGap) {
        endPositions[i].rawY = endPositions[i - 1].rawY + minGap;
      }
    }
    if (endPositions.length && endPositions[endPositions.length - 1].rawY > maxY) {
      const overflow = endPositions[endPositions.length - 1].rawY - maxY;
      endPositions[endPositions.length - 1].rawY -= overflow;
      for (let i = endPositions.length - 2; i >= 0; i--) {
        if (endPositions[i + 1].rawY - endPositions[i].rawY < minGap) {
          endPositions[i].rawY = Math.max(minY, endPositions[i + 1].rawY - minGap);
        }
      }
    }
    const labelYMap = new Map(endPositions.map((e) => [e.slug, e.rawY]));

    // Draw non-focused first, focused last so active line sits on top
    const drawOrder = [...series].sort((a, b) => {
      const aAct = a.school_slug === focusSlug ? 1 : 0;
      const bAct = b.school_slug === focusSlug ? 1 : 0;
      return aAct - bAct;
    });

    const linesSvg = drawOrder
      .map((s) => {
        const pts = s.points || [];
        if (!pts.length) return "";
        const color = getChartColor(s.school_slug);
        const isActive = focusSlug === s.school_slug;
        const isDim = focusSlug != null && !isActive;
        const opacity = isDim ? 0.16 : 0.94;
        const sw = isActive ? 3.6 : 2.3;

        const coords = pts.map((pt, i) => ({ x: xAt(i), y: yVal(pt), pt }));
        let d = `M ${coords[0].x.toFixed(1)} ${coords[0].y.toFixed(1)}`;
        for (let i = 0; i < coords.length - 1; i++) {
          const p0 = coords[i];
          const p1 = coords[i + 1];
          const mx = ((p0.x + p1.x) / 2).toFixed(1);
          d += ` C ${mx} ${p0.y.toFixed(1)}, ${mx} ${p1.y.toFixed(1)}, ${p1.x.toFixed(1)} ${p1.y.toFixed(1)}`;
        }

        const dots = coords
          .map((c, idx) => `<circle cx="${c.x.toFixed(1)}" cy="${c.y.toFixed(1)}" r="${isActive ? 4.8 : idx === coords.length - 1 ? 3.8 : 3.0}" fill="${color}" stroke="var(--surface)" stroke-width="1.3"><title>${esc(s.school)} · ${esc(milestones[idx]?.label || "")}: #${c.pt.rank} (${fmtDec(c.pt.prob_campea, 1)}%)</title></circle>`)
          .join("");

        const lastC = coords[coords.length - 1];
        const lblY = labelYMap.get(s.school_slug) ?? lastC.y;
        const delta = Number(s.delta_rank_mai_dez || 0);
        const dTxt = delta > 0 ? `▲${delta}` : delta < 0 ? `▼${Math.abs(delta)}` : "=";
        const dColor = delta > 0 ? "var(--forest-ink)" : delta < 0 ? "var(--crimson)" : "var(--ink-faint)";
        const leader =
          Math.abs(lblY - lastC.y) > 2
            ? `<line x1="${(lastC.x + 4).toFixed(1)}" y1="${lastC.y.toFixed(1)}" x2="${(lastC.x + 13).toFixed(1)}" y2="${lblY.toFixed(1)}" stroke="${color}" stroke-width="1" stroke-dasharray="2,2" opacity="0.7"/>`
            : "";

        const endValTxt = mode === "prob" ? `${fmtDec(lastC.pt.prob_campea, 1)}%` : `${lastC.pt.rank}º`;

        return `<g class="tl-series" data-tl-school="${esc(s.school_slug)}" style="opacity:${opacity};cursor:pointer;">
          <path d="${d}" fill="none" stroke="transparent" stroke-width="14"/>
          <path d="${d}" fill="none" stroke="${color}" stroke-width="${sw}" stroke-linecap="round" stroke-linejoin="round"/>
          ${dots}
          ${leader}
          <text x="${(lastC.x + 16).toFixed(1)}" y="${(lblY + 4).toFixed(1)}" fill="${isActive ? "var(--ink)" : "var(--ink-muted)"}" font-size="11.5" font-weight="${isActive ? "700" : "600"}">
            <tspan font-family="var(--font-mono)" fill="${color}">${esc(endValTxt)}</tspan> ${esc(getShortName(s.school_slug, s.school))} <tspan font-family="var(--font-mono)" font-size="10" fill="${dColor}">${esc(dTxt)}</tspan>
          </text>
        </g>`;
      })
      .join("");

    const legendPills = series
      .map((s) => {
        const isAct = focusSlug === s.school_slug;
        const isDim = focusSlug != null && !isAct;
        const color = getChartColor(s.school_slug);
        const lastPt = s.points[s.points.length - 1];
        return `<button type="button" class="fc-tl-pill ${isAct ? "is-active" : isDim ? "is-dimmed" : ""}" data-tl-pill="${esc(s.school_slug)}">
          <span class="fc-tl-swatch" style="background:${color};"></span>
          <span>#${lastPt.rank} ${esc(getShortName(s.school_slug, s.school))}</span>
        </button>`;
      })
      .join("");

    return `
      <article id="fc-timeline" class="data-panel mb-section">
        <header class="panel-header">
          <div>
            <h2>Posição × Tempo — Evolução da Previsão 2027 (Mai → Dez/2026)</h2>
            <p class="panel-desc">Seis rodadas reais do Weighted Ridge V2 acompanhando Sorteio da Ordem (Jun), Equipes (Ago), Sambas (Out), Crítica (Nov) e Minidesfiles (Dez). Clique em uma escola para fixar a trajetória.</p>
          </div>
          <div class="fc-mode-toggle" role="group" aria-label="Métrica da linha do tempo">
            <button type="button" class="fc-mode-btn ${mode === "rank" ? "active" : ""}" data-tl-mode="rank">Posição (1º–12º)</button>
            <button type="button" class="fc-mode-btn ${mode === "prob" ? "active" : ""}" data-tl-mode="prob">Prob. Título (%)</button>
          </div>
        </header>
        <div class="fc-timeline-wrap">
          <svg class="fc-timeline-svg" viewBox="0 0 ${W} ${H}" role="img" aria-label="Gráfico de evolução da previsão 2027 de maio a dezembro de 2026">
            ${gridSvg}
            ${linesSvg}
          </svg>
        </div>
        <div class="fc-tl-legend">
          <button type="button" class="fc-tl-pill ${focusSlug == null ? "is-active" : ""}" data-tl-pill="all">Todas (12)</button>
          ${legendPills}
        </div>
        <div class="fc-tl-inspector" id="fcTlInspector">
          ${buildTimelineInspectorHtml(inspectObj, milestones)}
        </div>
      </article>
    `;
  }

  function buildMinidesfilesSectionHtml(fc) {
    const miniMeta = fc.minidesfiles_2027;
    const schools = fc.schools || [];
    if (!miniMeta || !Array.isArray(miniMeta.noites) || !schools.some((s) => s.minidesfile_2027)) {
      return "";
    }

    const nightsHtml = miniMeta.noites
      .map((nt) => {
        const items = schools
          .filter((s) => s.minidesfile_2027 && s.minidesfile_2027.noite === nt.noite)
          .sort((a, b) => a.minidesfile_2027.rank_noite - b.minidesfile_2027.rank_noite);

        const listHtml = items
          .map((s) => {
            const md = s.minidesfile_2027;
            const imp = Number(md.impact_pts || 0);
            const impCls = imp >= 0.25 ? "delta-pos" : imp <= -0.25 ? "delta-neg" : "";
            const tierCls = md.rank_noite <= 2 ? "is-strong" : md.rank_noite === 4 ? "is-warn" : "";
            return `<div class="mini-school-item">
              <div class="mini-school-top">
                <div class="mini-school-name">
                  <span class="col-rank" style="width:auto;">${md.rank_noite}º</span>
                  ${schoolDotHtml(s.school_slug, s.school)}
                  <button type="button" class="entity-link" data-open-school="${esc(s.school_slug)}">${esc(getShortName(s.school_slug, s.school))}</button>
                </div>
                <span class="fc-mini-note">${fmtDec(md.nota_consenso, 1)}</span>
              </div>
              <div class="mini-school-meta">
                <span class="fc-mini-tier ${tierCls}">${esc(md.tier)}</span>
                <span class="pct-sub ${impCls}" style="margin-left:0;font-family:var(--font-mono);">${imp >= 0 ? "+" : ""}${fmtDec(imp, 2)} pts no índice</span>
              </div>
              <p class="fc-mini-resumo">${esc(md.resumo)}</p>
            </div>`;
          })
          .join("");

        const sourcesHtml = (nt.fontes || [])
          .map((f) => `<a href="${esc(f.url)}" target="_blank" rel="noopener noreferrer">${esc(f.nome)}</a>`)
          .join(" · ");

        return `<section class="mini-night-card">
          <div>
            <div class="mini-night-head">
              <h3>${esc(nt.titulo)} · ${esc(nt.data)}</h3>
              <p>${esc(nt.contexto)}</p>
            </div>
            <div class="mini-school-list">${listHtml}</div>
          </div>
          <div class="mini-night-sources">
            <strong>Fontes (${(nt.fontes || []).length}):</strong>
            <span>${sourcesHtml}</span>
          </div>
        </section>`;
      })
      .join("");

    return `
      <article id="fc-minidesfiles" class="data-panel mb-section">
        <header class="panel-header">
          <div>
            <h2>Termômetro dos Minidesfiles — ${esc(miniMeta.local || "Cidade do Samba")} (${esc(miniMeta.periodo || "27–29/11/2026")})</h2>
            <p class="panel-desc">Consenso editorial com peso modesto calibrado (<code>±${fmtDec(miniMeta.peso_pts_por_sd || 1.44, 2)} pts/DP</code>, ~20% do peso da crítica Sambario) a partir de 3+ veículos por noite.</p>
          </div>
        </header>
        <div class="mini-nights-grid">${nightsHtml}</div>
      </article>
    `;
  }

  function buildCompareSectionHtml(fc, useCritic, selectedSlug) {
    const pl = fc?.plackett_luce;
    if (!pl || !Array.isArray(pl.schools) || !Array.isArray(fc.schools)) return "";

    const btR = useCritic ? (fc.backtest || {}) : (fc.backtest_sem_critica || fc.backtest || {});
    const btP = useCritic ? (pl.backtest || {}) : (pl.backtest_sem_critica || pl.backtest || {});

    const rankList = (list) => {
      const items = list.map((r) => ({
        raw: r,
        slug: r.school_slug,
        school: r.school,
        score: useCritic ? r.score_projetado : r.score_sem_critica,
        probWin: useCritic ? r.prob_campea : r.prob_campea_sem_critica,
        probTop6: useCritic ? r.prob_top6 : r.prob_top6_sem_critica,
      }));
      items.sort((a, b) => b.score - a.score || b.probWin - a.probWin);
      const map = new Map();
      items.forEach((it, idx) => {
        it.rank = idx + 1;
        map.set(it.slug, it);
      });
      return map;
    };

    const rMap = rankList(fc.schools);
    const pMap = rankList(pl.schools);

    const paired = fc.schools.map((sc) => {
      const r = rMap.get(sc.school_slug);
      const p = pMap.get(sc.school_slug);
      const consWin = 0.5 * (r.probWin + p.probWin);
      const diffWin = p.probWin - r.probWin;
      const diffRank = r.rank - p.rank;
      return { slug: sc.school_slug, school: sc.school, r, p, consWin, diffWin, diffRank };
    });
    paired.sort((a, b) => b.consWin - a.consWin || a.r.rank + a.p.rank - (b.r.rank + b.p.rank));

    const rowsHtml = paired
      .map((item, idx) => {
        const isSel = item.slug === selectedSlug;
        const dCls = item.diffWin >= 0.5 ? "delta-pos" : item.diffWin <= -0.5 ? "delta-neg" : "";
        const rkBadge =
          item.diffRank > 0
            ? `<span class="delta-pos">▲${item.diffRank} pos.</span>`
            : item.diffRank < 0
              ? `<span class="delta-neg">▼${Math.abs(item.diffRank)} pos.</span>`
              : '<span class="pct-sub" style="margin-left:0;">igual</span>';
        return `<tr class="${isSel ? "fc-row-selected" : ""}" data-fc-select="${esc(item.slug)}">
          <td class="col-rank">${idx + 1}</td>
          <td>
            <div style="display:flex;align-items:center;gap:8px;">
              ${schoolDotHtml(item.slug, item.school)}
              <button type="button" class="entity-link" data-open-school="${esc(item.slug)}">${esc(item.school)}</button>
            </div>
          </td>
          <td class="col-num">#${item.r.rank} · <strong>${fmtDec(item.r.probWin, 1)}%</strong> <span class="pct-sub">(${fmtDec(item.r.probTop6, 0)}% T6)</span></td>
          <td class="col-num">#${item.p.rank} · <strong>${fmtDec(item.p.probWin, 1)}%</strong> <span class="pct-sub">(${fmtDec(item.p.probTop6, 0)}% T6)</span></td>
          <td class="col-num"><strong>${fmtDec(item.consWin, 1)}%</strong></td>
          <td class="col-num"><span class="${dCls}">${item.diffWin >= 0 ? "+" : ""}${fmtDec(item.diffWin, 1)} pp</span> · ${rkBadge}</td>
        </tr>`;
      })
      .join("");

    return `
      <article id="fc-compare" class="data-panel mb-section">
        <header class="panel-header">
          <div>
            <h2>Comparativo Direto: Weighted Ridge V2 vs. Plackett-Luce</h2>
            <p class="panel-desc">Lado a lado dos dois modelos em ${useCritic ? "Com Crítica + Minidesfiles" : "Sem Crítica (Estrutural)"}. Clique em uma escola para selecioná-la no Raio-X.</p>
          </div>
        </header>
        <div class="fc-compare-summary">
          <div class="fc-compare-card">
            <strong>Weighted Ridge (V2 · regressão em nota/rank)</strong>
            <span>Backtest: MAE <b>±${fmtDec(btR.mae_pos_avg, 2)}</b> · Spearman <b>${fmtDec(btR.spearman_avg, 3)}</b> · Top-6 <b>${fmtDec(btR.top6_hits_avg, 2)}/6</b> · IC 80% <b>${fmtDec(btR.ic80_coverage_pct, 1)}%</b></span>
          </div>
          <div class="fc-compare-card">
            <strong>Plackett-Luce (Ranking listwise · ordem 1º–12º)</strong>
            <span>Backtest: MAE <b>±${fmtDec(btP.mae_pos_avg, 2)}</b> · Spearman <b>${fmtDec(btP.spearman_avg, 3)}</b> · Top-6 <b>${fmtDec(btP.top6_hits_avg, 2)}/6</b> · IC 80% <b>${fmtDec(btP.ic80_coverage_pct, 1)}%</b></span>
          </div>
        </div>
        <div class="table-scroll">
          <table class="freq-table">
            <thead>
              <tr>
                <th class="col-rank">#</th>
                <th>Escola</th>
                <th class="col-num">Weighted Ridge V2</th>
                <th class="col-num">Plackett-Luce</th>
                <th class="col-num">Consenso 50/50</th>
                <th class="col-num">Diferença (PL − Ridge)</th>
              </tr>
            </thead>
            <tbody>${rowsHtml}</tbody>
          </table>
        </div>
      </article>
    `;
  }

  const PALPITE_KEY = "passarela_palpite_2027";

  function renderForecastSubNav() {
    return `
      <div class="sub-tabs" role="tablist" aria-label="Visões de 2027" style="margin-bottom:14px;">
        <button type="button" class="sub-tab ${mbState.forecastSub === "projecao" ? "active" : ""}" data-fc-sub="projecao">Projeção 2027</button>
        <button type="button" class="sub-tab ${mbState.forecastSub === "guia" ? "active" : ""}" data-fc-sub="guia">Guia das 3 Noites</button>
        <button type="button" class="sub-tab ${mbState.forecastSub === "palpite" ? "active" : ""}" data-fc-sub="palpite">Monte seu Palpite</button>
      </div>
    `;
  }

  function bindForecastSubNav(container) {
    container.querySelectorAll("[data-fc-sub]").forEach((btn) => {
      btn.addEventListener("click", () => {
        openForecastSub(btn.dataset.fcSub);
      });
    });
  }

  function openForecastSub(sub, opts = {}) {
    mbState.forecastSub = sub === "guia" || sub === "palpite" ? sub : "projecao";
    window.SAMBAS_APP?.switchTab("forecast2027", { skipUrlSync: true });
    if (!opts.skipUrlSync && window.SAMBAS_ROUTER?.syncPath) {
      const pathMap = { projecao: "/previsao-2027", guia: "/guia-2027", palpite: "/palpite-2027" };
      const titleMap = {
        projecao: "Previsão 2027 · passarela.",
        guia: "Guia das 3 Noites 2027 · passarela.",
        palpite: "Monte seu Palpite 2027 · passarela.",
      };
      window.SAMBAS_ROUTER.syncPath(pathMap[mbState.forecastSub], {
        replace: Boolean(opts.replace),
        title: titleMap[mbState.forecastSub],
      });
    }
    renderForecast2027Tab();
  }

  function getPalpiteOrder(schools) {
    const validSlugs = schools.map((s) => s.school_slug);
    if (!mbState.palpiteOrder) {
      try {
        const saved = JSON.parse(localStorage.getItem(PALPITE_KEY) || "null");
        if (Array.isArray(saved) && saved.length === validSlugs.length && saved.every((x) => validSlugs.includes(x))) {
          mbState.palpiteOrder = saved;
        }
      } catch (_) {}
    }
    if (!mbState.palpiteOrder || mbState.palpiteOrder.length !== validSlugs.length) {
      mbState.palpiteOrder = schools.slice().sort((a, b) => a.rank_projetado - b.rank_projetado).map((s) => s.school_slug);
    }
    return mbState.palpiteOrder;
  }

  function savePalpiteOrder(arr) {
    mbState.palpiteOrder = arr;
    try {
      localStorage.setItem(PALPITE_KEY, JSON.stringify(arr));
    } catch (_) {}
  }

  function computePalpiteStats(ordered) {
    const n = ordered.length || 12;
    let d2Sum = 0;
    let mostOpt = null;
    let mostPess = null;
    ordered.forEach((s, idx) => {
      const userRank = idx + 1;
      const modelRank = s.rank_projetado || userRank;
      const diff = modelRank - userRank; // positivo = usuário mais otimista que o modelo
      d2Sum += diff * diff;
      if (!mostOpt || diff > mostOpt.diff) mostOpt = { school: s.school, slug: s.school_slug, diff };
      if (!mostPess || diff < mostPess.diff) mostPess = { school: s.school, slug: s.school_slug, diff };
    });
    const rho = 1 - (6 * d2Sum) / (n * (n * n - 1));
    const affinityPct = Math.max(0, Math.min(100, Math.round(((rho + 1) / 2) * 100)));
    return { affinityPct, rho, mostOpt, mostPess };
  }

  function renderGuia2027Tab(container, fc) {
    const prof = window.SAMBAS_PROFILES;
    const days = ["Domingo", "Segunda", "Terça"];
    const colsHtml = days.map((day) => {
      const list = fc.schools
        .filter((s) => s.dia_desfile === day)
        .sort((a, b) => (a.ordem_desfile || 99) - (b.ordem_desfile || 99));
      const cardsHtml = list.map((s) => {
        const th = prof?.getSchoolTheme ? prof.getSchoolTheme(s.school_slug, s.school) : { primary: "#1d4ed8", secondary: "#fff" };
        const logo = window.SCHOOL_LOGOS?.[s.school_slug] || "";
        return `
          <article class="guia-school-card" style="--club-primary:${th.primary};--club-secondary:${th.secondary};">
            <div class="guia-school-head">
              <span class="guia-order-badge">${s.ordem_desfile || "?"}ª da noite</span>
              <span class="badge badge-grupo">#${s.rank_projetado} modelo · ${fmtDec(s.prob_campea, 1)}%</span>
            </div>
            <div class="guia-school-id">
              ${logo ? `<span class="school-logo-frame" style="width:44px;height:44px;flex-shrink:0;"><img class="school-logo-img" src="${esc(logo)}" alt="${esc(s.school)}" loading="lazy"></span>` : ""}
              <div>
                <h3><button type="button" class="entity-link" data-open-school="${esc(s.school_slug)}">${esc(s.school)}</button></h3>
                <p class="guia-enredo-link"><button type="button" class="entity-link enredo-link" data-open-enredo="${esc(s.id)}">${esc(s.enredo || "Enredo 2027")}</button></p>
              </div>
            </div>
            <div class="guia-staff-mini">
              ${s.carnavalesco ? `<div><span>Carnavalesco:</span> ${prof?.makePersonChipsFromRaw ? prof.makePersonChipsFromRaw(s.carnavalesco) : esc(s.carnavalesco)}</div>` : ""}
              ${s.interprete ? `<div><span>Intérprete:</span> ${prof?.makePersonChipsFromRaw ? prof.makePersonChipsFromRaw(s.interprete) : esc(s.interprete)}</div>` : ""}
              ${s.direcao_bateria ? `<div><span>Bateria:</span> ${prof?.makePersonChipsFromRaw ? prof.makePersonChipsFromRaw(s.direcao_bateria) : esc(s.direcao_bateria)}</div>` : ""}
              ${s.casal_mspb ? `<div><span>1º Casal:</span> ${prof?.makePersonChipsFromRaw ? prof.makePersonChipsFromRaw(s.casal_mspb) : esc(s.casal_mspb)}</div>` : ""}
            </div>
            <div class="guia-card-foot">
              <span class="pct-sub">IC 80%: ${s.ic80_min}º–${s.ic80_max}º</span>
              <div style="display:flex;gap:6px;">
                <button type="button" class="btn-secondary btn-sm" data-open-enredo="${esc(s.id)}">Dossiê</button>
                <button type="button" class="btn-secondary btn-sm" data-guia-card="${esc(s.school_slug)}">Card PNG</button>
              </div>
            </div>
          </article>
        `;
      }).join("");
      return `
        <section class="guia-night-col">
          <div class="guia-night-head">
            <h2>${day} de Carnaval</h2>
            <small>${list.length} escolas na Sapucaí</small>
          </div>
          <div class="guia-night-cards">${cardsHtml}</div>
        </section>
      `;
    }).join("");

    container.innerHTML = `
      ${renderForecastSubNav()}
      <article class="data-panel pad-panel" style="margin-bottom:16px;">
        <header class="panel-header" style="margin-bottom:10px;">
          <div>
            <h1>Guia das 3 Noites · Carnaval 2027 (Grupo Especial)</h1>
            <p class="panel-desc">Ordem oficial de desfile com enredos, fichas técnicas, projeção estatística e cards prontos para compartilhar.</p>
          </div>
          <button type="button" class="btn-secondary btn-sm btn-copy-link" data-copy-link="/guia-2027">Copiar link</button>
        </header>
        <div class="guia-agenda-strip">
          <span class="guia-agenda-item is-done">✓ Minidesfiles (Nov/2026)</span>
          <span class="guia-agenda-item">⏳ Ensaios Técnicos (Jan/2027)</span>
          <span class="guia-agenda-item">⏳ Abre-Alas Oficial (Fev/2027)</span>
          <span class="guia-agenda-item">⏳ Livro dos Jurados (Pós-Carnaval)</span>
        </div>
      </article>
      <div class="guia-nights-grid">${colsHtml}</div>
    `;

    bindForecastSubNav(container);
    container.querySelectorAll("[data-guia-card]").forEach((btn) => {
      btn.addEventListener("click", () => {
        const sc = fc.schools.find((x) => x.school_slug === btn.dataset.guiaCard);
        if (sc && window.SAMBAS_SHARECARD?.downloadEnredoCard) {
          const th = prof?.getSchoolTheme?.(sc.school_slug, sc.school);
          window.SAMBAS_SHARECARD.downloadEnredoCard(sc, { subtitulo_editorial: `${sc.ordem_desfile || "?"}ª escola de ${sc.dia_desfile} · Previsão #${sc.rank_projetado} (${fmtDec(sc.prob_campea, 1)}% título)` }, th);
        }
      });
    });
  }

  function renderPalpite2027Tab(container, fc) {
    const schools = fc.schools || [];
    const bySlug = new Map(schools.map((s) => [s.school_slug, s]));
    const order = getPalpiteOrder(schools);
    const ordered = order.map((sl) => bySlug.get(sl)).filter(Boolean);
    const stats = computePalpiteStats(ordered);

    const listHtml = ordered.map((s, idx) => {
      const logo = window.SCHOOL_LOGOS?.[s.school_slug] || "";
      const diff = (s.rank_projetado || (idx + 1)) - (idx + 1);
      const diffLbl = diff === 0 ? "igual" : diff > 0 ? `+${diff} vs. modelo` : `${diff} vs. modelo`;
      const diffCls = diff > 0 ? "delta-pos" : diff < 0 ? "delta-neg" : "pct-sub";
      const zoneCls = idx === 0 ? "is-champ" : idx < 6 ? "is-top6" : idx === 11 ? "is-reb" : "";
      return `
        <div class="palpite-row ${zoneCls}" draggable="true" data-palpite-slug="${esc(s.school_slug)}" data-palpite-idx="${idx}">
          <div class="palpite-pos">${idx + 1}º</div>
          ${logo ? `<span class="school-logo-frame" style="width:34px;height:34px;flex-shrink:0;"><img class="school-logo-img" src="${esc(logo)}" alt="${esc(s.school)}"></span>` : ""}
          <div class="palpite-info">
            <strong>${esc(s.school)}</strong>
            <small>${esc(s.dia_desfile || "")} (${s.ordem_desfile || "?"}ª) · Modelo: #${s.rank_projetado} · <span class="${diffCls}">${diffLbl}</span></small>
          </div>
          <div class="palpite-actions">
            <button type="button" class="btn-secondary btn-sm" data-move-up="${idx}" ${idx === 0 ? "disabled" : ""} aria-label="Subir posição">↑</button>
            <button type="button" class="btn-secondary btn-sm" data-move-down="${idx}" ${idx === ordered.length - 1 ? "disabled" : ""} aria-label="Descer posição">↓</button>
          </div>
        </div>
      `;
    }).join("");

    container.innerHTML = `
      ${renderForecastSubNav()}
      <article class="data-panel pad-panel" style="margin-bottom:16px;">
        <header class="panel-header" style="margin-bottom:6px;">
          <div>
            <h1>Monte seu Palpite · Carnaval 2027</h1>
            <p class="panel-desc">Arraste as escolas ou use as setas para montar sua classificação do 1º ao 12º e gerar seu card PNG pronto para compartilhar.</p>
          </div>
          <div style="display:flex;gap:8px;flex-wrap:wrap;">
            <button type="button" class="btn-secondary btn-sm" id="btnResetPalpite">Restaurar modelo</button>
            <button type="button" class="btn-primary btn-sm" id="btnDownloadPalpiteCard">Baixar card PNG do meu palpite</button>
          </div>
        </header>
      </article>

      <div class="palpite-layout">
        <div class="palpite-list" id="palpiteList">${listHtml}</div>
        <aside class="data-panel pad-panel palpite-compare-card">
          <h2>Seu Palpite vs. Modelo Passarela</h2>
          <p class="panel-desc" style="margin-bottom:12px;">Atualiza automaticamente enquanto você ordena as 12 escolas.</p>
          <div class="kpi-strip" style="grid-template-columns:repeat(2,minmax(0,1fr));margin-bottom:14px;">
            <div class="kpi-item"><span class="kpi-label">Afinidade</span><strong class="kpi-val">${stats.affinityPct}%</strong></div>
            <div class="kpi-item"><span class="kpi-label">Campeã</span><strong class="kpi-val" style="font-size:1rem;">${esc(ordered[0]?.school || "—")}</strong></div>
            <div class="kpi-item"><span class="kpi-label">Mais otimista</span><strong class="kpi-val" style="font-size:0.95rem;">${esc(stats.mostOpt?.school || "—")}${stats.mostOpt?.diff > 0 ? ` (+${stats.mostOpt.diff})` : ""}</strong></div>
            <div class="kpi-item"><span class="kpi-label">Mais cético</span><strong class="kpi-val" style="font-size:0.95rem;">${esc(stats.mostPess?.school || "—")}${stats.mostPess?.diff < 0 ? ` (${stats.mostPess.diff})` : ""}</strong></div>
          </div>
          <p class="panel-desc" style="margin-bottom:14px;"><strong>Rebaixada no seu palpite:</strong> ${esc(ordered[11]?.school || "—")} (12ª posição).</p>
          <button type="button" class="btn-primary" style="width:100%;" id="btnDownloadPalpiteCard2">Gerar card PNG (1200×675)</button>
          <button type="button" class="btn-secondary btn-sm btn-copy-link" style="width:100%;margin-top:8px;" data-copy-link="/palpite-2027">Copiar link do Palpite</button>
        </aside>
      </div>
    `;

    bindForecastSubNav(container);

    const move = (from, to) => {
      if (to < 0 || to >= order.length || from === to) return;
      const next = order.slice();
      const [item] = next.splice(from, 1);
      next.splice(to, 0, item);
      savePalpiteOrder(next);
      renderPalpite2027Tab(container, fc);
    };

    container.querySelectorAll("[data-move-up]").forEach((b) => {
      b.addEventListener("click", () => move(Number(b.dataset.moveUp), Number(b.dataset.moveUp) - 1));
    });
    container.querySelectorAll("[data-move-down]").forEach((b) => {
      b.addEventListener("click", () => move(Number(b.dataset.moveDown), Number(b.dataset.moveDown) + 1));
    });

    let dragFrom = -1;
    container.querySelectorAll(".palpite-row[draggable]").forEach((row) => {
      row.addEventListener("dragstart", () => {
        dragFrom = Number(row.dataset.palpiteIdx);
        row.classList.add("is-dragging");
      });
      row.addEventListener("dragend", () => {
        row.classList.remove("is-dragging");
        dragFrom = -1;
      });
      row.addEventListener("dragover", (e) => e.preventDefault());
      row.addEventListener("drop", (e) => {
        e.preventDefault();
        const to = Number(row.dataset.palpiteIdx);
        if (dragFrom >= 0 && to >= 0 && dragFrom !== to) {
          move(dragFrom, to);
        }
      });
    });

    container.querySelector("#btnResetPalpite")?.addEventListener("click", () => {
      const def = schools.slice().sort((a, b) => a.rank_projetado - b.rank_projetado).map((s) => s.school_slug);
      savePalpiteOrder(def);
      renderPalpite2027Tab(container, fc);
    });

    const dl = () => window.SAMBAS_SHARECARD?.downloadPalpiteCard?.(ordered, stats);
    container.querySelector("#btnDownloadPalpiteCard")?.addEventListener("click", dl);
    container.querySelector("#btnDownloadPalpiteCard2")?.addEventListener("click", dl);
  }

  // ---------------- PREVISÃO 2027 ----------------
  function renderForecast2027Tab() {
    const container = document.getElementById("tab-forecast2027");
    if (!container) return;
    const fc = window.FORECAST_2027;
    if (!fc || !Array.isArray(fc.schools)) {
      container.innerHTML = '<div class="data-panel pad-panel"><p class="empty-cell">Dados de previsão 2027 não encontrados. Execute scripts/train_forecast_2027.py.</p></div>';
      return;
    }

    if (mbState.forecastSub === "guia") {
      renderGuia2027Tab(container, fc);
      return;
    }
    if (mbState.forecastSub === "palpite") {
      renderPalpite2027Tab(container, fc);
      return;
    }

    const activeModel = getActiveModel(fc);
    const hasPl = Boolean(fc.plackett_luce && Array.isArray(fc.plackett_luce.schools));
    const methodLbl = getMethodLabel(mbState.method);
    const useCritic = mbState.useCritic;
    const meta = { ...(fc.meta || {}), ...(activeModel.meta || {}) };
    const bt = useCritic ? (activeModel.backtest || {}) : (activeModel.backtest_sem_critica || activeModel.backtest || {});

    const mapped = activeModel.schools.map((r) => {
      const probWin = useCritic ? r.prob_campea : r.prob_campea_sem_critica;
      const probPod = useCritic ? r.prob_podio : r.prob_podio_sem_critica;
      const probTop6 = useCritic ? r.prob_top6 : r.prob_top6_sem_critica;
      const probReb = useCritic ? r.prob_rebaixamento : r.prob_rebaix_sem_critica;
      const icMin = useCritic ? r.ic80_min : r.ic80_min_sem_critica;
      const icMax = useCritic ? r.ic80_max : r.ic80_max_sem_critica;
      const score = useCritic ? r.score_projetado : r.score_sem_critica;
      const dist = useCritic ? r.pos_distribution : r.pos_distribution_sem_critica;
      const quesitos = useCritic ? r.quesitos_proj : r.quesitos_proj_sem_critica;
      return {
        raw: r,
        slug: r.school_slug,
        school: r.school,
        probWin,
        probPod,
        probTop6,
        probReb,
        icMin,
        icMax,
        score,
        dist,
        quesitos,
      };
    });

    mapped.sort((a, b) => b.score - a.score || b.probWin - a.probWin);
    mapped.forEach((m, idx) => {
      m.rank = idx + 1;
    });

    if (!mbState.selectedSlug || !mapped.some((m) => m.slug === mbState.selectedSlug)) {
      mbState.selectedSlug = mapped[0]?.slug || null;
    }
    const selected = mapped.find((m) => m.slug === mbState.selectedSlug) || mapped[0];
    const maxWin = Math.max(15, ...mapped.map((m) => m.probWin));

    const tableRows = mapped
      .map((m) => {
        const r = m.raw;
        const isSel = m.slug === selected.slug;
        const pctBar = Math.max(2, Math.round((m.probWin / maxWin) * 100));
        const volCls = r.vol_label === "Baixa" ? "vol-low" : r.vol_label === "Alta" ? "vol-high" : "vol-mid";
        const md = r.minidesfile_2027;
        const mdCell = md
          ? `${fmtDec(md.nota_consenso, 1)} <span class="pct-sub ${md.impact_pts >= 0.25 ? "delta-pos" : md.impact_pts <= -0.25 ? "delta-neg" : ""}">(${md.impact_pts >= 0 ? "+" : ""}${fmtDec(md.impact_pts, 1)})</span>`
          : "—";
        return `<tr class="${isSel ? "fc-row-selected" : ""}" data-fc-select="${esc(m.slug)}">
          <td class="col-rank">${m.rank}</td>
          <td>
            <div style="display:flex;align-items:center;gap:8px;">
              ${schoolDotHtml(m.slug, m.school)}
              <button type="button" class="entity-link" data-open-school="${esc(m.slug)}">${esc(m.school)}</button>
            </div>
            ${r.enredo ? `<div><button type="button" class="enredo-inline-link" data-open-enredo="${esc(r.id)}" title="Abrir página do enredo">${esc(r.enredo)}</button></div>` : ""}
          </td>
          <td>
            <div class="fc-prob-bar-wrap">
              <div class="bar-track"><div class="bar-fill" style="width:${pctBar}%"></div></div>
              <strong>${fmtDec(m.probWin, 1)}%</strong>
            </div>
          </td>
          <td class="col-num">${fmtDec(m.probTop6, 1)}%</td>
          <td class="col-num">${fmtDec(m.probReb, 1)}%</td>
          <td class="col-num">${m.icMin}º–${m.icMax}º</td>
          <td class="col-num">${fmtDec(m.score, 1)}</td>
          <td>${r.ordem_desfile}ª ${esc(r.dia_desfile)}</td>
          <td class="col-num">${mdCell}</td>
          <td class="col-num">${r.nota_critica_2027 != null ? fmtDec(r.nota_critica_2027, 2) : "—"} <span class="vol-pill ${volCls}">${esc(r.vol_label)}</span></td>
        </tr>`;
      })
      .join("");

    // Raio-X da escola selecionada
    const sr = selected.raw;
    const drivers = Array.isArray(sr.drivers) ? sr.drivers : [];
    const maxImpact = Math.max(1, ...drivers.map((d) => Math.abs(d.impact)));
    const driversHtml = drivers.length
      ? drivers
          .map((d) => {
            const pct = Math.min(100, Math.round((Math.abs(d.impact) / maxImpact) * 100));
            const pos = d.impact >= 0;
            return `<div class="fc-driver-row">
              <span>${esc(d.feature)}</span>
              <div class="fc-driver-bar-track"><div class="fc-driver-bar-fill ${pos ? "is-pos" : "is-neg"}" style="width:${pct}%"></div></div>
              <strong class="col-num ${pos ? "delta-pos" : "delta-neg"}">${pos ? "+" : ""}${fmtDec(d.impact, 2)}</strong>
            </div>`;
          })
          .join("")
      : '<p class="panel-desc">Sem drivers de impacto registrados.</p>';

    const qObj = selected.quesitos || {};
    const qHtml = Object.keys(qObj)
      .map((qk) => {
        const q = qObj[qk];
        const fillPct = Math.max(5, Math.min(100, Math.round(((q.nota_est - 9.5) / 0.5) * 100)));
        return `<div class="fc-q-item">
          <div class="fc-q-top">
            <span>${esc(q.label || qk)}</span>
            <strong>${fmtDec(q.nota_est, 2)}</strong>
          </div>
          <div class="bar-track"><div class="bar-fill bar-fill-forest" style="width:${fillPct}%"></div></div>
        </div>`;
      })
      .join("");

    const dist = Array.isArray(selected.dist) ? selected.dist : [];
    const maxDist = Math.max(5, ...dist);
    const distHtml = dist
      .map((pct, i) => {
        const pos = i + 1;
        const h = Math.max(2, Math.round((pct / maxDist) * 62));
        const cls = pos <= 6 ? "is-top6" : pos === 12 ? "is-reb" : "";
        return `<div class="dist-col" title="${pos}º lugar: ${fmtDec(pct, 1)}%">
          <span class="dist-pct">${pct >= 2 ? Math.round(pct) : ""}</span>
          <div class="dist-bar ${cls}" style="height:${h}px"></div>
          <span class="dist-lbl">${pos}º</span>
        </div>`;
      })
      .join("");

    const srMini = sr.minidesfile_2027;
    const srMiniHtml = srMini
      ? `<div class="fc-mini-box">
          <div class="fc-mini-box-head">
            <strong>Minidesfile Cidade do Samba · ${srMini.noite}ª Noite (${esc(srMini.data)})</strong>
            <span class="fc-mini-note">${srMini.rank_noite}º na noite · Nota ${fmtDec(srMini.nota_consenso, 1)} (${srMini.impact_pts >= 0 ? "+" : ""}${fmtDec(srMini.impact_pts, 2)} pts)</span>
          </div>
          <p class="fc-mini-resumo">${esc(srMini.resumo)}</p>
          <div class="fc-mini-sources">Fontes: ${esc((srMini.fontes_citadas || []).join(" · "))}</div>
        </div>`
      : "";

    const weightsRows = (useCritic ? activeModel.model_weights : activeModel.model_weights_sem_critica || activeModel.model_weights || [])
      .slice(0, 12)
      .map((w) => {
        const pos = w.coef >= 0;
        return `<tr>
          <td>${esc(w.feature)}</td>
          <td class="col-num ${pos ? "delta-pos" : "delta-neg"}">${pos ? "+" : ""}${fmtDec(w.coef, 2)}</td>
        </tr>`;
      })
      .join("");

    const btYears = Array.isArray(bt.by_year) ? bt.by_year : [];
    const btRows = btYears
      .map((y) => `<tr>
        <td class="col-num"><strong>${y.year}</strong></td>
        <td>${esc(y.champ_real)}</td>
        <td class="col-num">#${y.champ_pred_rank}</td>
        <td class="col-num">±${fmtDec(y.mae_pos, 2)}</td>
        <td class="col-num">${fmtDec(y.spearman, 3)}</td>
        <td class="col-num">${y.top6_hits}/6</td>
        <td class="col-num">${fmtDec(y.ic80_cov_yr, 0)}%</td>
      </tr>`)
      .join("");

    const methodSwitchHtml = hasPl
      ? `<div class="fc-mode-toggle" role="group" aria-label="Método estatístico">
          <button type="button" class="fc-mode-btn ${mbState.method === "ridge" ? "active" : ""}" data-fc-method="ridge">Weighted Ridge (V2)</button>
          <button type="button" class="fc-mode-btn ${mbState.method === "plackett" ? "active" : ""}" data-fc-method="plackett">Plackett-Luce (Ranking)</button>
        </div>`
      : "";

    let html = `
      ${renderForecastSubNav()}
      <div class="fc-toolbar">
        <div>
          <h2 style="margin:0;font-family:var(--font-display);font-size:1.65rem;">Previsão Carnaval 2027 — Grupo Especial (LIESA)</h2>
          <p class="panel-desc">Método ativo: <strong>${esc(methodLbl)}</strong> · Treino causal ${esc(meta.train_period || "1990–2026")} · ${fmtNum(meta.n_simulations || 20000)} simulações Monte Carlo.</p>
        </div>
        <div class="fc-toolbar-controls">
          ${methodSwitchHtml}
          <div class="fc-mode-toggle" role="group" aria-label="Modo do modelo">
            <button type="button" class="fc-mode-btn ${useCritic ? "active" : ""}" data-fc-mode="critic">Com Crítica + Minidesfiles</button>
            <button type="button" class="fc-mode-btn ${!useCritic ? "active" : ""}" data-fc-mode="pure">Sem Crítica (Estrutural)</button>
          </div>
        </div>
      </div>

      <div class="mb-jump-nav">
        <a class="mb-jump-btn" href="#fc-ranking">Projeção 2027</a>
        ${hasPl ? '<a class="mb-jump-btn" href="#fc-compare">Ridge vs. Plackett-Luce</a>' : ""}
        <a class="mb-jump-btn" href="#fc-timeline">Evolução (Mai–Dez)</a>
        <a class="mb-jump-btn" href="#fc-minidesfiles">Minidesfiles</a>
        <a class="mb-jump-btn" href="#fc-model">Pesos &amp; Backtest</a>
        <a class="mb-jump-btn" href="#mb-order">Moneyball: Ordem</a>
        <a class="mb-jump-btn" href="#mb-continuity">Continuidade de Equipe</a>
        <a class="mb-jump-btn" href="#mb-themes">Temas &amp; Estandarte</a>
      </div>

      <div class="kpi-strip">
        <div class="kpi-item"><span class="kpi-label">Simulações (${esc(methodLbl)})</span><strong class="kpi-val">${fmtNum(meta.n_simulations || 20000)}</strong></div>
        <div class="kpi-item"><span class="kpi-label">MAE (Backtest)</span><strong class="kpi-val">±${fmtDec(bt.mae_pos_avg, 2)}</strong></div>
        <div class="kpi-item"><span class="kpi-label">Spearman Médio</span><strong class="kpi-val">${fmtDec(bt.spearman_avg, 3)}</strong></div>
        <div class="kpi-item"><span class="kpi-label">Campeã no Top 3</span><strong class="kpi-val">${fmtDec(bt.champ_in_top3_pct, 1)}%</strong></div>
        <div class="kpi-item kpi-rare"><span class="kpi-label">Cobertura IC 80%</span><strong class="kpi-val">${fmtDec(bt.ic80_coverage_pct, 1)}%</strong></div>
      </div>

      <div id="fc-ranking" class="fc-main-grid mb-section">
        <article class="data-panel">
          <header class="panel-header">
            <div>
              <h2>Classificação Projetada — ${esc(methodLbl)} (${useCritic ? "Com Crítica + Minidesfiles" : "Estrutural"})</h2>
              <p class="panel-desc">Clique em qualquer linha para abrir o Raio-X da escola abaixo; clique no nome para abrir o Perfil completo.</p>
            </div>
            <div class="panel-controls">
              <button type="button" class="btn-secondary btn-sm" id="btnForecastCardPng">Gerar card PNG (Top 6)</button>
            </div>
          </header>
          <div class="table-scroll">
            <table class="freq-table">
              <thead>
                <tr>
                  <th class="col-rank">#</th>
                  <th>Escola</th>
                  <th>Título</th>
                  <th class="col-num">Top 6</th>
                  <th class="col-num">Rebaix.</th>
                  <th class="col-num">IC 80%</th>
                  <th class="col-num">Score</th>
                  <th>Desfile</th>
                  <th class="col-num">Minidesfile</th>
                  <th class="col-num">Crítica / Risco</th>
                </tr>
              </thead>
              <tbody>${tableRows}</tbody>
            </table>
          </div>
        </article>

        <article class="data-panel pad-panel" id="fcRaioxPanel">
          <div style="display:flex;justify-content:space-between;align-items:flex-start;gap:10px;flex-wrap:wrap;margin-bottom:10px;">
            <div>
              <span class="badge badge-2027">Raio-X 2027 · ${esc(methodLbl)} · #${selected.rank}</span>
              <h2 style="margin:6px 0 2px;">${esc(selected.school)}</h2>
              <p class="panel-desc" style="font-family:var(--font-serif);font-style:italic;"><button type="button" class="entity-link enredo-link" data-open-enredo="${esc(sr.id)}" style="font-style:italic;font-family:var(--font-serif);">${esc(sr.enredo || "")}</button></p>
            </div>
            <div style="display:flex;gap:8px;flex-wrap:wrap;">
              <button type="button" class="btn-primary" data-open-enredo="${esc(sr.id)}">Ver Enredo</button>
              <button type="button" class="btn-secondary" data-sim-school="${esc(selected.slug)}">Simular no "E se?"</button>
            </div>
          </div>

          <div class="sim-prob-row" style="grid-template-columns:repeat(3,minmax(0,1fr));margin-bottom:8px;">
            <div class="sim-prob-cell is-main"><span>Título</span><strong>${fmtDec(selected.probWin, 1)}%</strong></div>
            <div class="sim-prob-cell"><span>Top 6</span><strong>${fmtDec(selected.probTop6, 1)}%</strong></div>
            <div class="sim-prob-cell"><span>Rebaixamento</span><strong>${fmtDec(selected.probReb, 1)}%</strong></div>
          </div>

          <div class="fc-raiox-grid">
            <div>
              <h3 style="margin-top:4px;">Distribuição de Posição (1º–12º)</h3>
              <div class="dist-bars">${distHtml}</div>

              <h3>Principais Fatores (Drivers · ${esc(methodLbl)})</h3>
              <div>${driversHtml}</div>
            </div>
            <div>
              <h3 style="margin-top:4px;">Projeção nos 9 Quesitos</h3>
              <div class="fc-quesitos-grid">${qHtml}</div>
              ${srMiniHtml}
            </div>
          </div>
        </article>
      </div>
    `;

    html += buildCompareSectionHtml(fc, useCritic, selected.slug);
    html += buildTimelineSectionHtml(activeModel, mbState.timelineFocusSlug, selected.slug);
    html += buildMinidesfilesSectionHtml(fc);

    html += `
      <div id="fc-model" class="mb-grid-2 mb-section">
        <article class="data-panel">
          <header class="panel-header">
            <div>
              <h2>Pesos Aprendidos — ${esc(methodLbl)}</h2>
              <p class="panel-desc">Coeficientes padronizados (escala em pontos de índice) treinados em 1990–2026.</p>
            </div>
          </header>
          <div class="table-scroll">
            <table class="data-table">
              <thead><tr><th>Variável</th><th class="col-num">Peso (pts)</th></tr></thead>
              <tbody>${weightsRows}</tbody>
            </table>
          </div>
        </article>

        <article class="data-panel">
          <header class="panel-header">
            <div>
              <h2>Backtest Walk-Forward — ${esc(methodLbl)} (${esc(bt.period || "2015–2026")})</h2>
              <p class="panel-desc">Validação histórica ano a ano com hiperparâmetros causais.</p>
            </div>
          </header>
          <div class="table-scroll">
            <table class="data-table">
              <thead>
                <tr>
                  <th class="col-num">Ano</th>
                  <th>Campeã Real</th>
                  <th class="col-num">Prev.</th>
                  <th class="col-num">MAE</th>
                  <th class="col-num">Spearman</th>
                  <th class="col-num">Top 6</th>
                  <th class="col-num">IC 80%</th>
                </tr>
              </thead>
              <tbody>${btRows}</tbody>
            </table>
          </div>
        </article>
      </div>
    `;

    html += buildMoneyballSectionHtml();
    container.innerHTML = html;

    container.querySelectorAll("[data-fc-method]").forEach((btn) => {
      btn.addEventListener("click", () => {
        mbState.method = btn.dataset.fcMethod === "plackett" ? "plackett" : "ridge";
        renderForecast2027Tab();
      });
    });

    bindForecastSubNav(container);
    container.querySelector("#btnForecastCardPng")?.addEventListener("click", () => {
      window.SAMBAS_SHARECARD?.downloadForecastCard?.(mapped, methodLbl);
    });

    container.querySelectorAll("[data-fc-mode]").forEach((btn) => {
      btn.addEventListener("click", () => {
        mbState.useCritic = btn.dataset.fcMode === "critic";
        renderForecast2027Tab();
      });
    });

    container.querySelectorAll("tr[data-fc-select]").forEach((tr) => {
      tr.addEventListener("click", (e) => {
        if (e.target.closest("[data-open-school], [data-open-enredo]")) return;
        mbState.selectedSlug = tr.dataset.fcSelect;
        renderForecast2027Tab();
      });
    });

    container.querySelectorAll("[data-tl-mode]").forEach((btn) => {
      btn.addEventListener("click", () => {
        mbState.timelineMode = btn.dataset.tlMode === "prob" ? "prob" : "rank";
        renderForecast2027Tab();
      });
    });

    container.querySelectorAll("[data-tl-pill]").forEach((btn) => {
      btn.addEventListener("click", () => {
        const val = btn.dataset.tlPill;
        if (val === "all") {
          mbState.timelineFocusSlug = null;
        } else {
          mbState.timelineFocusSlug = mbState.timelineFocusSlug === val ? null : val;
        }
        renderForecast2027Tab();
      });
    });

    container.querySelectorAll(".tl-series").forEach((g) => {
      g.addEventListener("click", () => {
        const sl = g.dataset.tlSchool;
        mbState.timelineFocusSlug = mbState.timelineFocusSlug === sl ? null : sl;
        renderForecast2027Tab();
      });
      g.addEventListener("mouseenter", () => {
        const sl = g.dataset.tlSchool;
        const tl = activeModel.timeline_2027;
        const insp = document.getElementById("fcTlInspector");
        if (tl && insp) {
          const obj = (tl.series || []).find((x) => x.school_slug === sl);
          if (obj) {
            insp.innerHTML = buildTimelineInspectorHtml(obj, tl.milestones || []);
            const rBtn = insp.querySelector("[data-fc-focus-raiox]");
            if (rBtn) {
              rBtn.addEventListener("click", () => {
                mbState.selectedSlug = rBtn.dataset.fcFocusRaiox;
                renderForecast2027Tab();
                document.getElementById("fcRaioxPanel")?.scrollIntoView({ behavior: "smooth", block: "nearest" });
              });
            }
          }
        }
      });
    });

    container.querySelectorAll("[data-fc-focus-raiox]").forEach((btn) => {
      btn.addEventListener("click", () => {
        mbState.selectedSlug = btn.dataset.fcFocusRaiox;
        renderForecast2027Tab();
        document.getElementById("fcRaioxPanel")?.scrollIntoView({ behavior: "smooth", block: "nearest" });
      });
    });

    container.querySelectorAll("[data-sim-school]").forEach((btn) => {
      btn.addEventListener("click", () => {
        mbState.sim.slug = btn.dataset.simSchool;
        loadSimSchoolDefaults(btn.dataset.simSchool);
        getApi().switchTab("simulator");
      });
    });
  }

  function buildMoneyballSectionHtml() {
    const db = window.SAMBAS_DB;
    if (!db || !Array.isArray(db.sambas)) return "";
    const ge = db.sambas.filter((s) => s.grupo === "Grupo Especial" && s.year >= 1990 && s.rank_score != null);
    if (!ge.length) return "";

    // 1. Ordem de desfile
    const orderGroups = [
      { key: 1, label: "1ª escola (Abrir a noite)" },
      { key: 2, label: "2ª escola" },
      { key: 3, label: "3ª escola" },
      { key: 4, label: "4ª escola" },
      { key: 5, label: "5ª escola" },
      { key: 6, label: "6ª+ escola (Fechar a noite)" },
    ];
    const orderRows = orderGroups
      .map((g) => {
        const items = ge.filter((s) => (g.key === 6 ? (s.ordem_desfile || 0) >= 6 : s.ordem_desfile === g.key));
        const n = items.length;
        if (!n) return "";
        const wins = items.filter((s) => s.is_campea).length;
        const avgSc = items.reduce((a, s) => a + s.rank_score, 0) / n;
        const winPct = (wins / n) * 100;
        return `<tr>
          <td><strong>${g.label}</strong></td>
          <td class="col-num">${n}</td>
          <td class="col-num">${wins} (${fmtDec(winPct, 1)}%)</td>
          <td class="col-bar"><div class="bar-track"><div class="bar-fill" style="width:${Math.round(avgSc)}%"></div></div></td>
          <td class="col-num"><strong>${fmtDec(avgSc, 1)}</strong></td>
        </tr>`;
      })
      .join("");

    // 2. Continuidade de equipe
    const contFields = [
      { key: "manteve_carnavalesco", label: "Carnavalesco" },
      { key: "manteve_interprete", label: "Intérprete" },
      { key: "manteve_bateria", label: "Mestre de Bateria" },
      { key: "manteve_casal", label: "1º Casal MS/PB" },
    ];
    const contRows = contFields
      .map((cf) => {
        const kept = ge.filter((s) => s[cf.key] === true);
        const changed = ge.filter((s) => s[cf.key] === false);
        if (!kept.length || !changed.length) return "";
        const scKept = kept.reduce((a, s) => a + s.rank_score, 0) / kept.length;
        const scChg = changed.reduce((a, s) => a + s.rank_score, 0) / changed.length;
        const wKept = (kept.filter((s) => s.is_campea).length / kept.length) * 100;
        const wChg = (changed.filter((s) => s.is_campea).length / changed.length) * 100;
        const delta = scKept - scChg;
        return `<tr>
          <td><strong>${cf.label}</strong></td>
          <td class="col-num">${fmtDec(scKept, 1)} <span class="pct-sub">(${fmtDec(wKept, 1)}% tít.)</span></td>
          <td class="col-num">${fmtDec(scChg, 1)} <span class="pct-sub">(${fmtDec(wChg, 1)}% tít.)</span></td>
          <td class="col-num ${delta >= 0 ? "delta-pos" : "delta-neg"}">${delta >= 0 ? "+" : ""}${fmtDec(delta, 1)} pts</td>
        </tr>`;
      })
      .join("");

    // 3. Macro-temas
    const themeMap = new Map();
    for (const s of ge) {
      const tm = s.tema_enredo || "Outros";
      let e = themeMap.get(tm);
      if (!e) {
        e = { theme: tm, n: 0, wins: 0, sumSc: 0 };
        themeMap.set(tm, e);
      }
      e.n += 1;
      if (s.is_campea) e.wins += 1;
      e.sumSc += s.rank_score;
    }
    const themeRows = Array.from(themeMap.values())
      .filter((t) => t.n >= 5)
      .sort((a, b) => b.sumSc / b.n - a.sumSc / a.n)
      .map((t) => `<tr>
        <td>${esc(t.theme)}</td>
        <td class="col-num">${t.n}</td>
        <td class="col-num">${t.wins}</td>
        <td class="col-num"><strong>${fmtDec(t.sumSc / t.n, 1)}</strong></td>
      </tr>`)
      .join("");

    // 4. Estandarte de Ouro
    const estEscola = ge.filter((s) => s.estandarte_escola);
    const estSamba = ge.filter((s) => s.estandarte_samba);
    const estRow = (lbl, list) => {
      if (!list.length) return "";
      const wins = list.filter((s) => s.is_campea).length;
      const pods = list.filter((s) => s.is_podio).length;
      return `<tr>
        <td><strong>${lbl}</strong></td>
        <td class="col-num">${list.length}</td>
        <td class="col-num">${wins} (${fmtDec((wins / list.length) * 100, 1)}%)</td>
        <td class="col-num">${pods} (${fmtDec((pods / list.length) * 100, 1)}%)</td>
      </tr>`;
    };

    return `
      <div class="mb-grid-2 mb-section">
        <article id="mb-order" class="data-panel">
          <header class="panel-header">
            <div>
              <h2>Moneyball: Ordem de Desfile (1990–2026)</h2>
              <p class="panel-desc">Grupo Especial LIESA (${fmtNum(ge.length)} desfiles). Abrir a noite reduz drasticamente o score médio.</p>
            </div>
          </header>
          <div class="table-scroll">
            <table class="data-table">
              <thead><tr><th>Posição na Noite</th><th class="col-num">Desfiles</th><th class="col-num">Campeãs</th><th class="col-bar">Score</th><th class="col-num">Média</th></tr></thead>
              <tbody>${orderRows}</tbody>
            </table>
          </div>
        </article>

        <article id="mb-continuity" class="data-panel">
          <header class="panel-header">
            <div>
              <h2>Continuidade de Equipe vs. Troca</h2>
              <p class="panel-desc">Score médio e taxa de título quando a escola mantém o profissional vs. quando troca.</p>
            </div>
          </header>
          <div class="table-scroll">
            <table class="data-table">
              <thead><tr><th>Segmento</th><th class="col-num">Manteve</th><th class="col-num">Trocou</th><th class="col-num">Diferença</th></tr></thead>
              <tbody>${contRows}</tbody>
            </table>
          </div>
        </article>
      </div>

      <div id="mb-themes" class="mb-grid-2">
        <article class="data-panel">
          <header class="panel-header">
            <div>
              <h2>Desempenho por Macro-Tema de Enredo</h2>
              <p class="panel-desc">Média de ranking (0–100) no Grupo Especial desde 1990.</p>
            </div>
          </header>
          <div class="table-scroll">
            <table class="data-table">
              <thead><tr><th>Tema</th><th class="col-num">Desfiles</th><th class="col-num">Campeãs</th><th class="col-num">Score Médio</th></tr></thead>
              <tbody>${themeRows}</tbody>
            </table>
          </div>
        </article>

        <article class="data-panel">
          <header class="panel-header">
            <div>
              <h2>Termômetro Estandarte de Ouro</h2>
              <p class="panel-desc">Quantas vezes o prêmio da crítica se converteu em título ou pódio oficial da LIESA.</p>
            </div>
          </header>
          <div class="table-scroll">
            <table class="data-table">
              <thead><tr><th>Prêmio Estandarte</th><th class="col-num">Anos</th><th class="col-num">Campeã Oficial</th><th class="col-num">Pódio (Top 3)</th></tr></thead>
              <tbody>
                ${estRow("Melhor Escola", estEscola)}
                ${estRow("Melhor Samba-Enredo", estSamba)}
              </tbody>
            </table>
          </div>
        </article>
      </div>
    `;
  }

  // ---------------- SIMULADOR INTERATIVO 2027 ----------------
  function loadSimSchoolDefaults(slug) {
    const fc = window.FORECAST_2027;
    const am = getActiveModel(fc);
    if (!am?.schools) return;
    const sc = am.schools.find((s) => s.school_slug === slug) || am.schools[0];
    if (!sc) return;
    mbState.sim.slug = sc.school_slug;
    mbState.sim.dia = sc.dia_desfile || "Segunda";
    mbState.sim.ordem = Number(sc.ordem_desfile || 2);
    mbState.sim.critic = sc.nota_critica_2027 != null ? Number(sc.nota_critica_2027) : 9.85;
    mbState.sim.teamDelta = 0;
    mbState.sim.sinopseDelta = 0;
    mbState.sim.volMult = Number(sc.vol_mult || 1.0);
  }

  // Determinístico LCG + Box-Muller + Chi-square(4) para simulação rápida no cliente
  function createRng(seed) {
    let s = seed >>> 0;
    const next = () => {
      s = (Math.imul(1664525, s) + 1013904223) >>> 0;
      return (s + 0.5) / 4294967296;
    };
    const norm = () => {
      const u1 = Math.max(1e-7, next());
      const u2 = next();
      return Math.sqrt(-2.0 * Math.log(u1)) * Math.cos(2.0 * Math.PI * u2);
    };
    return { next, norm };
  }

  function computeSimulation() {
    const fc = window.FORECAST_2027;
    const am = getActiveModel(fc);
    if (!am?.schools) return null;
    const schools = am.schools;
    const target = schools.find((s) => s.school_slug === mbState.sim.slug) || schools[0];
    if (!target) return null;

    // Estima deslocamento em pontos (escala 0-100) usando coeficientes aprendidos do método ativo
    const wFirst = getWeight(am, "Abrir a noite (1ª escola)", -5.08);
    const wOrdem = getWeight(am, "Posição na ordem da noite", 3.20);
    const wDom = getWeight(am, "Noite de Domingo", -4.88);
    const wDom3 = getWeight(am, "Domingo × 3 noites", -1.50);
    const wTerca = getWeight(am, "Noite de Terça (3ª noite)", 1.20);
    const wCrit = getWeight(am, "Crítica pré-desfile (Sambario)", 4.72);

    const ordemFeature = (ord) => (ord - 1) / 3.0 - 0.5;
    const dayScore = (dia, ord) => {
      const isFirst = ord === 1 ? 1 : 0;
      const isDom = dia === "Domingo" ? 1 : 0;
      const isTer = dia === "Terça" ? 1 : 0;
      return isFirst * wFirst + ordemFeature(ord) * wOrdem + isDom * (wDom + wDom3) + isTer * wTerca;
    };

    const origDayPts = dayScore(target.dia_desfile, Number(target.ordem_desfile || 2));
    const newDayPts = dayScore(mbState.sim.dia, Number(mbState.sim.ordem));
    const deltaDay = newDayPts - origDayPts;

    // Padroniza desvio de nota crítica (std típico 2027 ~ 0.088)
    const origCrit = target.nota_critica_2027 != null ? Number(target.nota_critica_2027) : 9.85;
    const deltaCrit = ((mbState.sim.critic - origCrit) / 0.09) * (wCrit * 0.65);

    const totalDeltaPts = deltaDay + deltaCrit + Number(mbState.sim.teamDelta) + Number(mbState.sim.sinopseDelta);

    const k = schools.length;
    const zBase = schools.map((s) => {
      const pts = s.school_slug === target.school_slug ? s.score_projetado + totalDeltaPts : s.score_projetado;
      return (pts - 55.0) / 18.0;
    });
    const vols = schools.map((s) => (s.school_slug === target.school_slug ? mbState.sim.volMult : s.vol_mult));
    const metaActive = am.meta || fc.meta || {};
    const btActive = am.backtest || fc.backtest || {};
    const sigmaZ = (metaActive.sigma_pista ? metaActive.sigma_pista / 18.0 : 0.65) * (btActive.cal_scale || 0.55);

    const nSims = 3000;
    const floorLambda = metaActive.floor_lambda ?? fc.meta?.floor_lambda ?? 0.05;
    const rng = createRng(2027);
    const counts = Array.from({ length: k }, () => new Array(k).fill(0));
    const scoresOut = new Array(k);

    for (let sim = 0; sim < nSims; sim++) {
      // Student-t df=4 scale via sum of 4 squared normals
      let chi2 = 0;
      for (let d = 0; d < 4; d++) {
        const g = rng.norm();
        chi2 += g * g;
      }
      const tScale = Math.sqrt(4.0 / Math.max(0.05, chi2));
      const yearShock = rng.norm() * 0.12 * tScale;

      for (let i = 0; i < k; i++) {
        let acc = 0;
        if (rng.next() < 0.055) acc = -0.85 * tScale;
        scoresOut[i] = zBase[i] + rng.norm() * sigmaZ * vols[i] * tScale + yearShock + acc;
      }

      const order = Array.from({ length: k }, (_, i) => i).sort((a, b) => scoresOut[b] - scoresOut[a]);
      for (let pos = 0; pos < k; pos++) {
        counts[order[pos]][pos] += 1;
      }
    }

    const simResults = schools.map((s, i) => {
      const dist = counts[i].map((c) => ((1 - floorLambda) * (c / nSims) + floorLambda * (1 / k)) * 100);
      const pWin = dist[0];
      const pTop6 = dist.slice(0, 6).reduce((a, b) => a + b, 0);
      const pReb = dist[k - 1];
      let cdf = 0;
      let p10 = 1;
      let p90 = k;
      let set10 = false;
      for (let pos = 0; pos < k; pos++) {
        cdf += dist[pos];
        if (!set10 && cdf >= 10) {
          p10 = pos + 1;
          set10 = true;
        }
        if (cdf >= 90) {
          p90 = pos + 1;
          break;
        }
      }
      const simPts = s.school_slug === target.school_slug
        ? Math.max(0, Math.min(100, s.score_projetado + totalDeltaPts))
        : s.score_projetado;
      return {
        raw: s,
        slug: s.school_slug,
        school: s.school,
        simScore: simPts,
        probWin: pWin,
        probTop6: pTop6,
        probReb: pReb,
        icMin: p10,
        icMax: p90,
        dist,
      };
    });

    simResults.sort((a, b) => b.simScore - a.simScore || b.probWin - a.probWin);
    simResults.forEach((r, idx) => {
      r.simRank = idx + 1;
    });

    const targetRes = simResults.find((r) => r.slug === target.school_slug);
    return { target, targetRes, simResults, totalDeltaPts };
  }

  function renderSimulatorTab() {
    const container = document.getElementById("tab-simulator");
    if (!container) return;
    const fc = window.FORECAST_2027;
    const am = getActiveModel(fc);
    if (!am || !Array.isArray(am.schools)) {
      container.innerHTML = '<div class="data-panel pad-panel"><p class="empty-cell">Simulador indisponível: previsão 2027 não carregada.</p></div>';
      return;
    }
    const hasPl = Boolean(fc?.plackett_luce && Array.isArray(fc.plackett_luce.schools));
    const methodLbl = getMethodLabel(mbState.method);

    if (!mbState.sim.slug) {
      loadSimSchoolDefaults(am.schools[0].school_slug);
    }

    const sim = computeSimulation();
    if (!sim) return;
    const { target, targetRes, simResults, totalDeltaPts } = sim;

    const dWin = targetRes.probWin - target.prob_campea;
    const dTop6 = targetRes.probTop6 - target.prob_top6;
    const dReb = targetRes.probReb - target.prob_rebaixamento;
    const fmtDelta = (v, invertGood = false) => {
      const cls = invertGood ? (v <= 0 ? "delta-pos" : "delta-neg") : (v >= 0 ? "delta-pos" : "delta-neg");
      return `<span class="sim-delta ${cls}">${v >= 0 ? "+" : ""}${fmtDec(v, 1)} pp vs. real</span>`;
    };

    const schoolOpts = am.schools
      .slice()
      .sort((a, b) => a.rank_projetado - b.rank_projetado)
      .map((s) => `<option value="${esc(s.school_slug)}" ${s.school_slug === target.school_slug ? "selected" : ""}>#${s.rank_projetado} ${esc(s.school)} (${fmtDec(s.prob_campea, 1)}%)</option>`)
      .join("");

    const maxDist = Math.max(8, ...targetRes.dist);
    const distBars = targetRes.dist
      .map((pct, i) => {
        const pos = i + 1;
        const h = Math.max(2, Math.round((pct / maxDist) * 64));
        const cls = pos <= 6 ? "is-top6" : pos === 12 ? "is-reb" : "";
        return `<div class="dist-col" title="${pos}º lugar: ${fmtDec(pct, 1)}%">
          <span class="dist-pct">${pct >= 2 ? Math.round(pct) : ""}</span>
          <div class="dist-bar ${cls}" style="height:${h}px"></div>
          <span class="dist-lbl">${pos}º</span>
        </div>`;
      })
      .join("");

    const boardRows = simResults
      .map((r) => {
        const isTarget = r.slug === target.school_slug;
        return `<tr class="${isTarget ? "fc-row-selected" : ""}">
          <td class="col-rank">${r.simRank}</td>
          <td>${schoolDotHtml(r.slug, r.school)} <strong>${esc(r.school)}</strong>${isTarget ? ' <span class="badge badge-2027">Simulada</span>' : ""}</td>
          <td class="col-num"><strong>${fmtDec(r.probWin, 1)}%</strong></td>
          <td class="col-num">${fmtDec(r.probTop6, 1)}%</td>
          <td class="col-num">${fmtDec(r.probReb, 1)}%</td>
          <td class="col-num">${r.icMin}º–${r.icMax}º</td>
        </tr>`;
      })
      .join("");

    const simMethodSwitch = hasPl
      ? `<div class="fc-mode-toggle" role="group" aria-label="Método base do simulador">
          <button type="button" class="fc-mode-btn ${mbState.method === "ridge" ? "active" : ""}" data-sim-method="ridge">Weighted Ridge (V2)</button>
          <button type="button" class="fc-mode-btn ${mbState.method === "plackett" ? "active" : ""}" data-sim-method="plackett">Plackett-Luce</button>
        </div>`
      : "";

    container.innerHTML = `
      <div class="fc-toolbar">
        <div>
          <h2 style="margin:0;font-family:var(--font-display);font-size:1.65rem;">Simulador Interativo "E se?" — Carnaval 2027</h2>
          <p class="panel-desc">Base ativa: <strong>${esc(methodLbl)}</strong> · Altere ordem de desfile, crítica, barracão ou volatilidade e recalcule 3.000 apurações Monte Carlo.</p>
        </div>
        ${simMethodSwitch}
      </div>

      <div class="sim-layout">
        <article class="data-panel pad-panel">
          <h2 style="margin-bottom:12px;">Parâmetros do Cenário</h2>
          <div class="sim-form-grid">
            <div class="sim-field is-full">
              <label for="simSchoolSelect">Escola simulada</label>
              <select id="simSchoolSelect">${schoolOpts}</select>
            </div>

            <div class="sim-field">
              <label for="simDiaSelect">Dia de Desfile</label>
              <select id="simDiaSelect">
                <option value="Domingo" ${mbState.sim.dia === "Domingo" ? "selected" : ""}>Domingo</option>
                <option value="Segunda" ${mbState.sim.dia === "Segunda" ? "selected" : ""}>Segunda</option>
                <option value="Terça" ${mbState.sim.dia === "Terça" ? "selected" : ""}>Terça</option>
              </select>
            </div>

            <div class="sim-field">
              <label for="simOrdemSelect">Posição na Noite</label>
              <select id="simOrdemSelect">
                <option value="1" ${mbState.sim.ordem === 1 ? "selected" : ""}>1ª (Abrir a noite)</option>
                <option value="2" ${mbState.sim.ordem === 2 ? "selected" : ""}>2ª escola</option>
                <option value="3" ${mbState.sim.ordem === 3 ? "selected" : ""}>3ª escola</option>
                <option value="4" ${mbState.sim.ordem === 4 ? "selected" : ""}>4ª (Fechar a noite)</option>
              </select>
            </div>

            <div class="sim-field is-full">
              <label for="simCriticRange">Nota da Crítica Pré-Desfile <strong id="simCriticVal">${fmtDec(mbState.sim.critic, 2)}</strong></label>
              <input type="range" id="simCriticRange" min="9.30" max="10.00" step="0.05" value="${mbState.sim.critic}">
            </div>

            <div class="sim-field is-full">
              <label for="simTeamRange">Ajuste de Equipe / Barracão <strong id="simTeamVal">${mbState.sim.teamDelta >= 0 ? "+" : ""}${fmtDec(mbState.sim.teamDelta, 1)} pts</strong></label>
              <input type="range" id="simTeamRange" min="-12" max="12" step="0.5" value="${mbState.sim.teamDelta}">
            </div>

            <div class="sim-field is-full">
              <label for="simSinopseRange">Aderência à Sinopse &amp; Enredo <strong id="simSinopseVal">${mbState.sim.sinopseDelta >= 0 ? "+" : ""}${fmtDec(mbState.sim.sinopseDelta, 1)} pts</strong></label>
              <input type="range" id="simSinopseRange" min="-4" max="4" step="0.5" value="${mbState.sim.sinopseDelta}">
            </div>

            <div class="sim-field is-full">
              <label for="simVolSelect">Volatilidade / Risco de Pista</label>
              <select id="simVolSelect">
                <option value="0.82" ${mbState.sim.volMult < 0.92 ? "selected" : ""}>Baixa (0.82× — escola regular)</option>
                <option value="1.00" ${mbState.sim.volMult >= 0.92 && mbState.sim.volMult <= 1.12 ? "selected" : ""}>Média (1.00× — padrão)</option>
                <option value="1.28" ${mbState.sim.volMult > 1.12 ? "selected" : ""}>Alta (1.28× — tudo ou nada)</option>
              </select>
            </div>
          </div>

          <div class="sim-presets">
            <button type="button" class="btn-secondary" data-preset="real">Cenário Real 2027</button>
            <button type="button" class="btn-secondary" data-preset="open">Abrir 1ª Domingo</button>
            <button type="button" class="btn-secondary" data-preset="perfect">Nota 10 + Fechar Terça</button>
            <button type="button" class="btn-secondary" data-preset="crisis">Crise de Barracão</button>
          </div>
        </article>

        <div class="stack-panels">
          <article class="data-panel pad-panel">
            <div style="display:flex;justify-content:space-between;align-items:baseline;flex-wrap:wrap;gap:8px;margin-bottom:10px;">
              <h2 style="margin:0;">Resultado Simulado: ${esc(target.school)}</h2>
              <span class="badge badge-grupo">Impacto no índice: ${totalDeltaPts >= 0 ? "+" : ""}${fmtDec(totalDeltaPts, 1)} pts</span>
            </div>

            <div class="sim-prob-row">
              <div class="sim-prob-cell is-main">
                <span>Título</span>
                <strong>${fmtDec(targetRes.probWin, 1)}%</strong>
                ${fmtDelta(dWin, false)}
              </div>
              <div class="sim-prob-cell">
                <span>Top 6</span>
                <strong>${fmtDec(targetRes.probTop6, 1)}%</strong>
                ${fmtDelta(dTop6, false)}
              </div>
              <div class="sim-prob-cell">
                <span>Rebaixamento</span>
                <strong>${fmtDec(targetRes.probReb, 1)}%</strong>
                ${fmtDelta(dReb, true)}
              </div>
              <div class="sim-prob-cell">
                <span>Posição / IC 80%</span>
                <strong>#${targetRes.simRank}</strong>
                <span class="sim-delta">${targetRes.icMin}º–${targetRes.icMax}º (real #${target.rank_projetado})</span>
              </div>
            </div>

            <h3>Distribuição Simulada (1º–12º)</h3>
            <div class="dist-bars">${distBars}</div>
          </article>

          <article class="data-panel">
            <header class="panel-header">
              <div>
                <h2>Tabela Atualizada da Simulação (12 escolas)</h2>
                <p class="panel-desc">Ranking recalculado em tempo real após a alteração dos parâmetros.</p>
              </div>
            </header>
            <div class="table-scroll">
              <table class="freq-table">
                <thead>
                  <tr>
                    <th class="col-rank">#</th>
                    <th>Escola</th>
                    <th class="col-num">Título</th>
                    <th class="col-num">Top 6</th>
                    <th class="col-num">Rebaix.</th>
                    <th class="col-num">IC 80%</th>
                  </tr>
                </thead>
                <tbody>${boardRows}</tbody>
              </table>
            </div>
          </article>
        </div>
      </div>
    `;

    // Bind simulator events
    container.querySelectorAll("[data-sim-method]").forEach((btn) => {
      btn.addEventListener("click", () => {
        mbState.method = btn.dataset.simMethod === "plackett" ? "plackett" : "ridge";
        renderSimulatorTab();
      });
    });
    const selSchool = document.getElementById("simSchoolSelect");
    if (selSchool) {
      selSchool.addEventListener("change", (e) => {
        loadSimSchoolDefaults(e.target.value);
        renderSimulatorTab();
      });
    }
    const selDia = document.getElementById("simDiaSelect");
    if (selDia) {
      selDia.addEventListener("change", (e) => {
        mbState.sim.dia = e.target.value;
        renderSimulatorTab();
      });
    }
    const selOrdem = document.getElementById("simOrdemSelect");
    if (selOrdem) {
      selOrdem.addEventListener("change", (e) => {
        mbState.sim.ordem = Number(e.target.value);
        renderSimulatorTab();
      });
    }
    const selVol = document.getElementById("simVolSelect");
    if (selVol) {
      selVol.addEventListener("change", (e) => {
        mbState.sim.volMult = Number(e.target.value);
        renderSimulatorTab();
      });
    }

    const bindRange = (id, key, valId, suffix = "", digits = 1) => {
      const el = document.getElementById(id);
      if (!el) return;
      el.addEventListener("input", (e) => {
        mbState.sim[key] = Number(e.target.value);
        const lbl = document.getElementById(valId);
        if (lbl) {
          const v = mbState.sim[key];
          lbl.textContent = (key === "critic" ? fmtDec(v, digits) : `${v >= 0 ? "+" : ""}${fmtDec(v, digits)}`) + suffix;
        }
      });
      el.addEventListener("change", () => renderSimulatorTab());
    };
    bindRange("simCriticRange", "critic", "simCriticVal", "", 2);
    bindRange("simTeamRange", "teamDelta", "simTeamVal", " pts", 1);
    bindRange("simSinopseRange", "sinopseDelta", "simSinopseVal", " pts", 1);

    container.querySelectorAll("[data-preset]").forEach((btn) => {
      btn.addEventListener("click", () => {
        const p = btn.dataset.preset;
        if (p === "real") {
          loadSimSchoolDefaults(mbState.sim.slug);
        } else if (p === "open") {
          mbState.sim.dia = "Domingo";
          mbState.sim.ordem = 1;
        } else if (p === "perfect") {
          mbState.sim.dia = "Terça";
          mbState.sim.ordem = 4;
          mbState.sim.critic = 10.0;
          mbState.sim.teamDelta = 4.0;
          mbState.sim.sinopseDelta = 1.5;
        } else if (p === "crisis") {
          mbState.sim.critic = 9.5;
          mbState.sim.teamDelta = -8.0;
          mbState.sim.volMult = 1.28;
        }
        renderSimulatorTab();
      });
    });
  }

  window.SAMBAS_MONEYBALL = {
    renderTab(tabName) {
      if (tabName === "forecast2027" || tabName === "moneyball") {
        renderForecast2027Tab();
      } else if (tabName === "simulator") {
        renderSimulatorTab();
      }
    },
    openForecastSub,
    computeSimulation,
  };
})();
