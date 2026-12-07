(() => {
  "use strict";

  const getApi = () => window.SAMBAS_APP;
  const getEditorial = () => window.ENREDOS_EDITORIAL || null;

  const CATEGORY_META = {
    glossario: { label: "Glossário & Etimologia", cls: "cat-glossario" },
    historia: { label: "História, Literatura & Personagens", cls: "cat-historia" },
    religiosidade: { label: "Religiosidade & Encantaria", cls: "cat-religiosidade" },
    sinopse: { label: "Da Sinopse à Avenida", cls: "cat-sinopse" },
    escola: { label: "DNA da Escola", cls: "cat-escola" },
    poetica: { label: "Poética & Música", cls: "cat-poetica" },
  };

  const QUESITO_LABELS = {
    samba: "Samba-Enredo",
    bateria: "Bateria",
    enredo: "Enredo",
    harmonia: "Harmonia",
    evolucao: "Evolução",
    alegorias: "Alegorias",
    fantasias: "Fantasias",
    comissao: "Comissão de Frente",
    mspb: "Mestre-Sala e PB",
  };

  const enrState = {
    activeEnredoId: "",
    activeAnnId: null,
    showHighlights: true,
    mobileSheetOpen: false,
    orderedAnnIds: [],
    annById: new Map(),
    activeRec: null,
    activeDoc: null,
    activeTheme: null,
  };

  function findNthOccurrence(haystack, needle, n = 1) {
    if (!needle || n < 1) return -1;
    let start = 0;
    for (let i = 0; i < n; i++) {
      const idx = haystack.indexOf(needle, start);
      if (idx === -1) return -1;
      start = idx + needle.length;
    }
    return start - needle.length;
  }

  const loadingPromises = new Map();

  function isYearLoaded(year) {
    const ed = getEditorial();
    return Boolean(ed?.loadedYears?.[Number(year)]);
  }

  function hasEditorialForYear(year) {
    const ed = getEditorial();
    return Boolean(Array.isArray(ed?.yearsAvailable) && ed.yearsAvailable.includes(Number(year)));
  }

  function needsYearLoad(id) {
    const meta = getMeta(id);
    if (!meta || meta.status !== "anotado") return false;
    if (getDoc(id)) return false;
    return hasEditorialForYear(meta.year) && !isYearLoaded(meta.year);
  }

  function ensureYearLoaded(year) {
    const yr = Number(year);
    const ed = getEditorial();
    if (!ed || !yr || !hasEditorialForYear(yr)) return Promise.resolve(false);
    if (isYearLoaded(yr)) return Promise.resolve(true);
    if (loadingPromises.has(yr)) return loadingPromises.get(yr);

    const ver = ed.generated_at ? `?v=${encodeURIComponent(ed.generated_at)}` : "";
    const p = new Promise((resolve) => {
      const script = document.createElement("script");
      script.src = `data/enredos_anos/${yr}.js${ver}`;
      script.async = true;
      script.onload = () => {
        const ok = Boolean(isYearLoaded(yr));
        if (!ok) loadingPromises.delete(yr);
        resolve(ok);
      };
      script.onerror = () => {
        loadingPromises.delete(yr);
        resolve(false);
      };
      document.head.appendChild(script);
    });
    loadingPromises.set(yr, p);
    return p;
  }

  function isAnnotated(id) {
    const ed = getEditorial();
    return Boolean(ed?.index?.[id]?.status === "anotado");
  }

  function getMeta(id) {
    return getEditorial()?.index?.[id] || null;
  }

  function getDoc(id) {
    return getEditorial()?.byId?.[id] || null;
  }

  function getDisplayCompositores(rec) {
    if (!rec) return "";
    const doc = getDoc(rec.id);
    const meta = getMeta(rec.id);
    return doc?.compositores_full || meta?.compositores_full || rec.compositores || "";
  }

  function renderAnnotatedBadge() {
    return "";
  }

  function renderLyricSections(doc, rec) {
    const api = getApi();
    if (!doc || !Array.isArray(doc.secoes_letra) || !doc.secoes_letra.length) {
      const raw = rec?.letra || "Letra indisponível para este desfile.";
      return `<div class="enredo-lyrics-plain"><pre class="lyric-full-text">${api.escapeHtml(raw)}</pre></div>`;
    }

    const byLine = new Map();
    const ordered = [];
    for (const ann of doc.anotacoes || []) {
      const key = `${ann.secao_idx}:${ann.linha_idx}`;
      if (!byLine.has(key)) byLine.set(key, []);
      byLine.get(key).push(ann);
    }

    const sectionsHtml = doc.secoes_letra.map((sec, sIdx) => {
      const linesHtml = (sec.linhas || []).map((lineTxt, lIdx) => {
        const anns = byLine.get(`${sIdx}:${lIdx}`) || [];
        if (!anns.length) {
          return `<div class="enredo-lyric-line" data-sec="${sIdx}" data-line="${lIdx}">${api.escapeHtml(lineTxt)}</div>`;
        }
        const spans = [];
        for (const ann of anns) {
          const start = findNthOccurrence(lineTxt, ann.match, ann.occurrence || 1);
          if (start !== -1) {
            spans.push({ start, end: start + ann.match.length, ann });
          }
        }
        spans.sort((a, b) => a.start - b.start);
        for (const sp of spans) ordered.push(sp.ann.id);

        let cursor = 0;
        const parts = [];
        for (const sp of spans) {
          if (sp.start > cursor) {
            parts.push(api.escapeHtml(lineTxt.slice(cursor, sp.start)));
          }
          const isAct = enrState.activeAnnId === sp.ann.id;
          const catMeta = CATEGORY_META[sp.ann.categoria] || CATEGORY_META.glossario;
          parts.push(
            `<button type="button" class="lyric-ann-mark ${catMeta.cls}${isAct ? " is-active" : ""}" data-ann-id="${api.escapeHtml(sp.ann.id)}" title="${api.escapeHtml(sp.ann.titulo)}">${api.escapeHtml(lineTxt.slice(sp.start, sp.end))}</button>`
          );
          cursor = sp.end;
        }
        if (cursor < lineTxt.length) {
          parts.push(api.escapeHtml(lineTxt.slice(cursor)));
        }
        return `<div class="enredo-lyric-line has-ann" data-sec="${sIdx}" data-line="${lIdx}">${parts.join("")}</div>`;
      }).join("");

      return `<div class="enredo-lyric-section">
        <div class="enredo-sec-label">[${api.escapeHtml(sec.label)}]</div>
        <div class="enredo-sec-lines">${linesHtml}</div>
      </div>`;
    }).join("");

    enrState.orderedAnnIds = ordered;
    return sectionsHtml;
  }

  function renderAnnotationCardInner(annId, doc, rec) {
    const api = getApi();
    const ed = getEditorial();

    if (!annId || !enrState.annById.has(annId)) {
      const catChips = Object.entries(CATEGORY_META).map(([k, m]) => {
        const count = (doc.anotacoes || []).filter((a) => a.categoria === k).length;
        if (!count) return "";
        return `<span class="ann-cat-pill ${m.cls}">${api.escapeHtml(m.label)} (${count})</span>`;
      }).filter(Boolean).join("");

      const quickList = enrState.orderedAnnIds.map((aid, idx) => {
        const a = enrState.annById.get(aid);
        if (!a) return "";
        const m = CATEGORY_META[a.categoria] || CATEGORY_META.glossario;
        return `<button type="button" class="ann-quick-item" data-ann-jump="${api.escapeHtml(aid)}">
          <span class="ann-quick-num">${idx + 1}</span>
          <span class="ann-quick-body">
            <strong>${api.escapeHtml(a.match)}</strong>
            <small>${api.escapeHtml(m.label)} · ${api.escapeHtml(a.titulo)}</small>
          </span>
        </button>`;
      }).join("");

      return `<div class="ann-overview-card">
        <h3>Sobre a Letra</h3>
        <p class="ann-lead">${api.escapeHtml(doc.resumo_curto)}</p>
        ${doc.narrador ? `<div class="ann-narrator-box"><span>Voz / Narrador:</span> <strong>${api.escapeHtml(doc.narrador)}</strong></div>` : ""}
        <div class="ann-cat-legend">${catChips}</div>
        <p class="panel-desc" style="margin:12px 0 8px;">Clique em qualquer trecho destacado na letra ao lado — ou escolha uma nota abaixo para iniciar o percurso:</p>
        <div class="ann-quick-list">${quickList}</div>
      </div>`;
    }

    const ann = enrState.annById.get(annId);
    const catMeta = CATEGORY_META[ann.categoria] || CATEGORY_META.glossario;
    const idx = enrState.orderedAnnIds.indexOf(annId);
    const total = enrState.orderedAnnIds.length;
    const prevId = idx > 0 ? enrState.orderedAnnIds[idx - 1] : null;
    const nextId = idx >= 0 && idx < total - 1 ? enrState.orderedAnnIds[idx + 1] : null;

    const lineTxt = doc.secoes_letra?.[ann.secao_idx]?.linhas?.[ann.linha_idx] || ann.match;
    const bodyParas = (ann.texto || []).map((p) => `<p>${api.escapeHtml(p)}</p>`).join("");

    const sinopseQuoteHtml = ann.citacao_sinopse
      ? `<blockquote class="ann-sinopse-quote">
          <span>Na sinopse oficial:</span>
          <p>“${api.escapeHtml(ann.citacao_sinopse)}”</p>
        </blockquote>`
      : "";

    let glossaryHtml = "";
    if (ann.glossario_id && ed?.glossario?.[ann.glossario_id]) {
      const g = ed.glossario[ann.glossario_id];
      const links = (ed.cross_links?.[ann.glossario_id] || []).filter((x) => x.enredo_id !== rec.id);
      const linksHtml = links.length
        ? `<div class="ann-cross-links">
            <span>Também aparece em:</span>
            <div class="ann-cross-chips">
              ${links.map((lk) => `<button type="button" class="ann-cross-btn" data-open-enredo="${api.escapeHtml(lk.enredo_id)}" title="${api.escapeHtml(lk.enredo)}">${api.escapeHtml(lk.school)} (${lk.year})</button>`).join("")}
            </div>
          </div>`
        : "";
      glossaryHtml = `<div class="ann-glossary-box">
        <div class="ann-glossary-head">
          <strong>Glossário: ${api.escapeHtml(g.termo)}</strong>
          <span>${api.escapeHtml(g.origem)}</span>
        </div>
        <p>${api.escapeHtml(g.definicao)}</p>
        ${linksHtml}
      </div>`;
    }

    return `<div class="ann-active-card">
      <div class="ann-card-topbar">
        <span class="ann-cat-pill ${catMeta.cls}">${api.escapeHtml(catMeta.label)}</span>
        <div class="ann-nav-controls">
          <span class="ann-counter">${idx + 1} / ${total}</span>
          <button type="button" class="btn-icon-sm" data-ann-step="${api.escapeHtml(prevId || "")}" ${prevId ? "" : "disabled"} title="Anotação anterior">←</button>
          <button type="button" class="btn-icon-sm" data-ann-step="${api.escapeHtml(nextId || "")}" ${nextId ? "" : "disabled"} title="Próxima anotação">→</button>
          <button type="button" class="btn-icon-sm" data-ann-close title="Voltar ao guia da obra">×</button>
        </div>
      </div>

      <div class="ann-verse-context">
        <span class="ann-verse-mark">“${api.escapeHtml(ann.match)}”</span>
        ${lineTxt !== ann.match ? `<small class="ann-verse-full">Verso: ${api.escapeHtml(lineTxt)}</small>` : ""}
      </div>

      <h3 class="ann-title">${api.escapeHtml(ann.titulo)}</h3>
      <div class="ann-prose">${bodyParas}</div>
      ${sinopseQuoteHtml}
      ${glossaryHtml}
    </div>`;
  }

  function renderDossierSections(doc, rec, helpers) {
    const api = getApi();
    const ed = getEditorial();

    // 1. Sobre o Enredo
    const teseHtml = (doc.tese_ensaio || []).map((p) => `<p>${api.escapeHtml(p)}</p>`).join("");
    const sobreSection = `<section id="sec-sobre" class="data-panel pad-panel mb-section enredo-section">
      <h2>Sobre o Enredo</h2>
      <div class="enredo-essay">${teseHtml}</div>
      ${doc.bastidores ? `<div class="enredo-bastidores-box">
        <h3>Bastidores, Sinopse &amp; Momento em 2027</h3>
        <p>${api.escapeHtml(doc.bastidores)}</p>
      </div>` : ""}
    </section>`;

    // 2. Setores / Atos da Sinopse
    const setoresList = Array.isArray(doc.setores) ? doc.setores : [];
    const setoresSection = setoresList.length
      ? `<section id="sec-setores" class="data-panel pad-panel mb-section enredo-section">
          <h2>Setores &amp; Movimentos do Enredo</h2>
          <p class="panel-desc" style="margin-bottom:14px;">Roteiro estruturado fielmente a partir dos atos e movimentos da sinopse oficial da escola.</p>
          <div class="enredo-setores-grid">
            ${setoresList.map((st) => `<article class="enredo-setor-card">
              <div class="enredo-setor-num">Setor ${api.escapeHtml(String(st.numero).padStart(2, "0"))}</div>
              <h3>${api.escapeHtml(st.titulo)}</h3>
              <p>${api.escapeHtml(st.resumo)}</p>
            </article>`).join("")}
          </div>
        </section>`
      : "";

    // 3. Na Avenida (para desfiles já realizados com crônica/resultado real)
    let avenidaSection = "";
    const hasAvenida = Boolean(doc.na_avenida && (typeof doc.na_avenida === "string" ? doc.na_avenida.trim() : Array.isArray(doc.na_avenida) && doc.na_avenida.length));
    if (hasAvenida) {
      const avParas = Array.isArray(doc.na_avenida) ? doc.na_avenida : [doc.na_avenida];
      const avBodyHtml = avParas.map((p) => `<p>${api.escapeHtml(p)}</p>`).join("");
      const avStats = [];
      if (rec.posicao != null) {
        avStats.push(`<div class="enredo-metric-pill"><span>Colocação oficial</span><strong>${rec.posicao}º${rec.total_grupo ? ` / ${rec.total_grupo}` : ""}${rec.is_campea ? " · Campeã" : ""}</strong></div>`);
      }
      if (rec.pontos != null) {
        avStats.push(`<div class="enredo-metric-pill"><span>Pontuação final</span><strong>${api.formatDec(rec.pontos, 1)} pts</strong></div>`);
      }
      if (rec.estandarte_total) {
        avStats.push(`<div class="enredo-metric-pill"><span>Estandarte de Ouro</span><strong>${rec.estandarte_total} prêmio(s)</strong></div>`);
      }
      avenidaSection = `<section id="sec-avenida" class="data-panel pad-panel mb-section enredo-section">
        <h2>Na Avenida</h2>
        ${avStats.length ? `<div class="enredo-metrics-strip" style="margin-bottom:14px;">${avStats.join("")}</div>` : ""}
        <div class="enredo-essay">${avBodyHtml}</div>
      </section>`;
    }

    // 4. Raio-X Poético, Crítica e Minidesfile
    const critBox = rec.is2027 && rec.nota_critica_2027 != null
      ? `<div class="enredo-metric-pill"><span>Nota Crítica Sambario</span><strong>${api.formatDec(rec.nota_critica_2027, 2)}</strong></div>`
      : "";
    const miniBox = rec.is2027 && rec.minidesfile_2027
      ? `<div class="fc-mini-box" style="margin-top:12px;">
          <div class="fc-mini-box-head">
            <strong>Minidesfile Cidade do Samba · ${rec.minidesfile_2027.noite}ª Noite (${api.escapeHtml(rec.minidesfile_2027.data)})</strong>
            <span class="fc-mini-note">${rec.minidesfile_2027.rank_noite}º na noite · Consenso ${api.formatDec(rec.minidesfile_2027.nota_consenso, 1)}</span>
          </div>
          <p class="fc-mini-resumo">${api.escapeHtml(rec.minidesfile_2027.resumo)}</p>
        </div>`
      : "";

    const overlapPct = rec.sinopse_overlap != null
      ? (rec.sinopse_overlap <= 1 ? rec.sinopse_overlap * 100 : rec.sinopse_overlap)
      : null;
    const raioxSection = `<section id="sec-raiox" class="data-panel pad-panel mb-section enredo-section">
      <h2>Raio-X do Samba</h2>
      ${doc.analise_samba ? `<p class="enredo-essay-lead">${api.escapeHtml(doc.analise_samba)}</p>` : ""}
      <div class="enredo-metrics-strip">
        ${rec.word_count ? `<div class="enredo-metric-pill"><span>Palavras na letra</span><strong>${api.formatNum(rec.word_count)}</strong></div>` : ""}
        ${rec.vocab_unico ? `<div class="enredo-metric-pill"><span>Vocabulário único</span><strong>${api.formatNum(rec.vocab_unico)}</strong></div>` : ""}
        ${overlapPct != null ? `<div class="enredo-metric-pill"><span>Aderência à sinopse</span><strong>${api.formatDec(overlapPct, 1)}%</strong></div>` : ""}
        ${critBox}
      </div>
      ${miniBox}
    </section>`;

    // 4. Glossário deste Enredo
    const usedGlossary = [];
    const seenGids = new Set();
    for (const aid of enrState.orderedAnnIds) {
      const ann = enrState.annById.get(aid);
      if (ann?.glossario_id && !seenGids.has(ann.glossario_id) && ed?.glossario?.[ann.glossario_id]) {
        seenGids.add(ann.glossario_id);
        usedGlossary.push({ gid: ann.glossario_id, entry: ed.glossario[ann.glossario_id], annId: aid });
      }
    }

    const glossSection = usedGlossary.length
      ? `<section id="sec-glossario" class="data-panel pad-panel mb-section enredo-section">
          <h2>Glossário deste Enredo (${usedGlossary.length})</h2>
          <p class="panel-desc" style="margin-bottom:14px;">Clique em qualquer verbete para saltar diretamente para o verso correspondente na letra.</p>
          <div class="enredo-gloss-grid">
            ${usedGlossary.map(({ gid, entry, annId }) => {
              const others = (ed.cross_links?.[gid] || []).filter((x) => x.enredo_id !== rec.id);
              return `<article class="enredo-gloss-card">
                <div class="enredo-gloss-top">
                  <h3>${api.escapeHtml(entry.termo)}</h3>
                  <span class="badge badge-grupo">${api.escapeHtml(entry.origem)}</span>
                </div>
                <p>${api.escapeHtml(entry.definicao)}</p>
                <div class="enredo-gloss-foot">
                  <button type="button" class="btn-link" data-ann-jump="${api.escapeHtml(annId)}">Ver no verso →</button>
                  ${others.length ? `<span class="pct-sub">Também em ${others.length} outro(s) enredo(s)</span>` : ""}
                </div>
              </article>`;
            }).join("")}
          </div>
        </section>`
      : "";

    // 5. Ficha Completa & Desempenho
    const fichaSection = renderFichaSection(doc, rec, helpers);

    return sobreSection + setoresSection + avenidaSection + raioxSection + glossSection + fichaSection;
  }

  function renderFichaSection(doc, rec, helpers) {
    const api = getApi();
    const { makePersonChipsFromRaw, makeSchoolChip } = helpers;
    const compRaw = doc?.compositores_full || rec.compositores;

    const roles = [
      ["Escola", makeSchoolChip(rec.school_slug, rec.school)],
      ["Carnavalesco(s)", makePersonChipsFromRaw(rec.carnavalesco)],
      ["Compositores", makePersonChipsFromRaw(compRaw)],
      ["Intérprete", makePersonChipsFromRaw(rec.interprete)],
      ["Mestre(s) de Bateria", makePersonChipsFromRaw(rec.direcao_bateria)],
      ["1º Casal MS/PB", makePersonChipsFromRaw(rec.casal_mspb)],
      ["Comissão de Frente", makePersonChipsFromRaw(rec.comissao_frente)],
      ["Presidente", makePersonChipsFromRaw(rec.presidente)],
    ];

    const rolesHtml = roles.map(([lbl, val]) => `<div class="ficha-item"><span>${api.escapeHtml(lbl)}</span><div>${val}</div></div>`).join("");

    let quesitosHtml = "";
    if (rec.is2027 && rec.quesitos_proj) {
      const qCards = Object.keys(rec.quesitos_proj).map((qk) => {
        const q = rec.quesitos_proj[qk];
        return `<div class="enredo-q-pill"><span>${api.escapeHtml(q.label || QUESITO_LABELS[qk] || qk)}</span><strong>${api.formatDec(q.nota_est, 2)}</strong></div>`;
      }).join("");
      quesitosHtml = `<div class="enredo-quesitos-block">
        <h3>Projeção Estatística 2027 por Quesito</h3>
        <div class="enredo-quesitos-grid">${qCards}</div>
      </div>`;
    } else if (rec.notas_quesitos) {
      const qCards = Object.keys(QUESITO_LABELS)
        .filter((qk) => rec.notas_quesitos[qk] != null)
        .map((qk) => `<div class="enredo-q-pill"><span>${api.escapeHtml(QUESITO_LABELS[qk])}</span><strong>${api.formatDec(rec.notas_quesitos[qk], 2)}</strong></div>`)
        .join("");
      if (qCards) {
        quesitosHtml = `<div class="enredo-quesitos-block">
          <h3>Notas Oficiais por Quesito</h3>
          <div class="enredo-quesitos-grid">${qCards}</div>
        </div>`;
      }
    }

    const sources = [];
    if (doc?.fontes?.length) {
      for (const f of doc.fontes) {
        sources.push(`<a href="${api.escapeHtml(f.url)}" target="_blank" rel="noopener noreferrer">${api.escapeHtml(f.label)}</a>`);
      }
    } else {
      if (rec.sinopse_url) sources.push(`<a href="${api.escapeHtml(rec.sinopse_url)}" target="_blank" rel="noopener noreferrer">Sinopse oficial</a>`);
      if (rec.source_url) sources.push(`<a href="${api.escapeHtml(rec.source_url)}" target="_blank" rel="noopener noreferrer">${api.escapeHtml(rec.source || "Fonte")}</a>`);
    }

    return `<section id="sec-ficha" class="data-panel pad-panel mb-section enredo-section">
      <h2>Ficha Técnica &amp; Dados do Desfile</h2>
      <div class="ficha-grid">${rolesHtml}</div>
      ${quesitosHtml}
      ${sources.length ? `<div class="enredo-sources-row"><strong>Fontes consultadas:</strong> ${sources.join(" · ")}</div>` : ""}
    </section>`;
  }

  function renderEnredoView(rec, schoolObj, navInfo, helpers) {
    const api = getApi();
    if (!rec) {
      return `<div class="fm-breadcrumb-bar">
        <button type="button" class="btn-secondary" id="btnProfileHome">Catálogo de Escolas &amp; Pessoas</button>
      </div>
      <p class="empty-cell">Enredo não encontrado na base.</p>`;
    }

    const doc = getDoc(rec.id);
    const meta = getMeta(rec.id);
    const isLoadingChunk = !doc && needsYearLoad(rec.id);
    const theme = schoolObj?.theme || helpers.getSchoolTheme(rec.school_slug, rec.school);

    if (enrState.activeEnredoId !== rec.id) {
      enrState.activeEnredoId = rec.id;
      enrState.activeAnnId = null;
      enrState.mobileSheetOpen = false;
    }
    enrState.activeRec = rec;
    enrState.activeDoc = doc;
    enrState.activeTheme = theme;
    enrState.annById = new Map((doc?.anotacoes || []).map((a) => [a.id, a]));
    enrState.orderedAnnIds = [];

    const compRaw = getDisplayCompositores(rec);
    const metaParts = [`${api.escapeHtml(rec.grupo || "Grupo Especial")} · ${rec.year}`];
    if (rec.dia_desfile) {
      metaParts.push(`${rec.ordem_desfile ? `${rec.ordem_desfile}ª de ` : ""}${api.escapeHtml(rec.dia_desfile)}`);
    }
    if (rec.is2027) {
      metaParts.push(`Projeção Weighted Ridge V2: #${rec.rank_projetado || "?"} (${api.formatDec(rec.prob_campea || 0, 1)}% título)`);
    } else if (rec.posicao != null) {
      metaParts.push(`${rec.posicao}º lugar${rec.total_grupo ? ` / ${rec.total_grupo}` : ""}${rec.is_campea ? " · Campeã" : ""}`);
    }

    const audioHtml = rec.audio_url
      ? `<div class="enredo-hero-audio"><audio controls preload="none" src="${api.escapeHtml(rec.audio_url)}"></audio></div>`
      : "";

    const hasAvenidaTab = Boolean(doc?.na_avenida && (typeof doc.na_avenida === "string" ? doc.na_avenida.trim() : Array.isArray(doc.na_avenida) && doc.na_avenida.length));
    const subTabsHtml = doc
      ? `<nav class="fm-subtabs" aria-label="Seções do enredo">
          <button type="button" class="fm-subtab-btn active" data-enredo-scroll="sec-letra">Letra <span class="fm-subtab-count">${doc.anotacoes?.length || 0}</span></button>
          <button type="button" class="fm-subtab-btn" data-enredo-scroll="sec-sobre">Sobre o Enredo</button>
          ${doc.setores?.length ? `<button type="button" class="fm-subtab-btn" data-enredo-scroll="sec-setores">Setores <span class="fm-subtab-count">${doc.setores.length}</span></button>` : ""}
          ${hasAvenidaTab ? `<button type="button" class="fm-subtab-btn" data-enredo-scroll="sec-avenida">Na Avenida</button>` : ""}
          <button type="button" class="fm-subtab-btn" data-enredo-scroll="sec-raiox">Raio-X do Samba</button>
          <button type="button" class="fm-subtab-btn" data-enredo-scroll="sec-glossario">Glossário</button>
          <button type="button" class="fm-subtab-btn" data-enredo-scroll="sec-ficha">Ficha &amp; Dados</button>
        </nav>`
      : `<nav class="fm-subtabs" aria-label="Seções do enredo">
          <button type="button" class="fm-subtab-btn active" data-enredo-scroll="sec-letra">Letra do Samba</button>
          <button type="button" class="fm-subtab-btn" data-enredo-scroll="sec-ficha">Ficha &amp; Dados</button>
        </nav>`;

    const lyricsHtml = renderLyricSections(doc, rec);

    let mainWorkspaceHtml = "";
    if (isLoadingChunk) {
      mainWorkspaceHtml = `
        <section id="sec-letra" class="data-panel pad-panel mb-section enredo-loading-panel">
          <p class="enredo-loading-msg">Carregando dossiê completo, letra e notas de contexto (${rec.year})…</p>
        </section>
        ${renderFichaSection(null, rec, helpers)}
      `;
    } else if (doc) {
      const cardInner = renderAnnotationCardInner(enrState.activeAnnId, doc, rec);
      mainWorkspaceHtml = `
        <section id="sec-letra" class="enredo-lyrics-shell mb-section${enrState.showHighlights ? "" : " hide-highlights"}" style="--club-primary:${theme.primary};--club-secondary:${theme.secondary};--club-accent:${theme.accent};--club-text-on:${theme.textOnPrimary || "#ffffff"};">
          <div class="enredo-lyrics-toolbar">
            <div class="enredo-toolbar-title">
              <h2>Letra Oficial</h2>
              <span class="pct-sub" style="margin-left:0;">Clique nos trechos destacados para ler o contexto (${doc.anotacoes.length} notas)</span>
            </div>
            <div class="enredo-toolbar-actions">
              <button type="button" class="btn-secondary" id="btnToggleHighlights" aria-pressed="${enrState.showHighlights}">${enrState.showHighlights ? "Ocultar destaques" : "Exibir destaques"}</button>
              <button type="button" class="btn-secondary" id="btnTourPrev">← Nota anterior</button>
              <button type="button" class="btn-primary" id="btnTourNext">Próxima nota →</button>
            </div>
          </div>

          <div class="enredo-split-grid">
            <div class="enredo-lyrics-col" id="enredoLyricsCol">
              ${lyricsHtml}
            </div>
            <aside class="enredo-ann-col" id="enredoAnnCol" aria-live="polite">
              <div class="enredo-ann-card" id="enredoAnnCard">
                <span class="enredo-ann-caret hidden" id="enredoAnnCaret" aria-hidden="true"></span>
                <div id="enredoAnnCardBody">${cardInner}</div>
              </div>
            </aside>
          </div>
        </section>
        ${renderDossierSections(doc, rec, helpers)}
      `;
    } else {
      mainWorkspaceHtml = `
        <section id="sec-letra" class="data-panel pad-panel mb-section">
          <div class="enredo-base-banner">
            <strong>Acervo Histórico (${rec.year})</strong>
            <p>Registro oficial da letra e ficha técnica deste desfile no acervo completo do <em>passarela.</em></p>
          </div>
          <h2 style="margin-top:16px;">Letra Oficial</h2>
          ${lyricsHtml}
        </section>
        ${renderFichaSection(null, rec, helpers)}
      `;
    }

    const backLabel = navInfo?.returnTabLabel ? `← Voltar para ${navInfo.returnTabLabel}` : "← Voltar";

    return `
      <div class="fm-breadcrumb-bar">
        <div style="display:flex;gap:8px;flex-wrap:wrap;align-items:center;">
          ${navInfo?.canGoBack ? `<button type="button" class="btn-secondary" id="btnProfileBack">${api.escapeHtml(backLabel)}</button>` : ""}
          <button type="button" class="btn-secondary" data-open-school="${api.escapeHtml(rec.school_slug)}">Perfil da Escola: ${api.escapeHtml(rec.school)}</button>
          <button type="button" class="btn-secondary" id="btnProfileHome">Catálogo de Escolas &amp; Pessoas</button>
        </div>
        ${rec.sinopse_url ? `<a class="btn-secondary" style="text-decoration:none;" href="${api.escapeHtml(rec.sinopse_url)}" target="_blank" rel="noopener noreferrer">Sinopse Oficial ↗</a>` : ""}
      </div>

      <section class="fm-hero enredo-hero" style="--club-primary:${theme.primary};--club-secondary:${theme.secondary};--club-accent:${theme.accent};">
        <div class="fm-hero-stripe"></div>
        <div class="enredo-hero-inner">
          <div class="enredo-cover-card">
            <div class="enredo-cover-crest">${helpers.renderClubCrestSvg(theme, 114, rec.school_slug, rec.school)}</div>
            <div class="enredo-cover-meta">
              <span class="enredo-cover-school">${api.escapeHtml(theme.abbr || "")}</span>
              <span class="enredo-cover-year">${rec.year}</span>
            </div>
          </div>

          <div class="enredo-hero-meta">
            <div class="hero-meta-line">${metaParts.join(' <span aria-hidden="true">·</span> ')}</div>
            <h2 class="enredo-hero-title">${api.escapeHtml(rec.enredo)}</h2>
            ${(doc?.subtitulo_editorial || meta?.subtitulo_editorial) ? `<p class="enredo-hero-subtitle">${api.escapeHtml(doc?.subtitulo_editorial || meta?.subtitulo_editorial)}</p>` : ""}

            <div class="enredo-credits-grid">
              <div class="enredo-credit-item">
                <span>Escola</span>
                <div>${helpers.makeSchoolChip(rec.school_slug, rec.school)}</div>
              </div>
              ${rec.carnavalesco ? `<div class="enredo-credit-item"><span>Carnavalesco</span><div>${helpers.makePersonChipsFromRaw(rec.carnavalesco)}</div></div>` : ""}
              ${compRaw ? `<div class="enredo-credit-item"><span>Compositores</span><div>${helpers.makePersonChipsFromRaw(compRaw)}</div></div>` : ""}
              ${rec.interprete ? `<div class="enredo-credit-item"><span>Intérprete</span><div>${helpers.makePersonChipsFromRaw(rec.interprete)}</div></div>` : ""}
            </div>
            ${audioHtml}
          </div>
        </div>
        ${subTabsHtml}
      </section>

      ${mainWorkspaceHtml}

      <div id="enredoMobileBackdrop" class="enredo-mobile-backdrop hidden" aria-hidden="true"></div>
      <div id="enredoMobileSheet" class="enredo-mobile-sheet hidden" role="dialog" aria-modal="true" aria-label="Anotação do verso">
        <div id="enredoMobileSheetBody"></div>
      </div>
    `;
  }

  function positionDesktopAnnotationCard(annId) {
    const col = document.getElementById("enredoAnnCol");
    const card = document.getElementById("enredoAnnCard");
    const caret = document.getElementById("enredoAnnCaret");
    const lyricsCol = document.getElementById("enredoLyricsCol");
    if (!col || !card || !caret || !lyricsCol) return;

    if (!annId || window.innerWidth <= 960) {
      card.style.marginTop = "0px";
      caret.classList.add("hidden");
      return;
    }

    const activeBtn = lyricsCol.querySelector(`.lyric-ann-mark[data-ann-id="${CSS.escape(annId)}"]`);
    if (!activeBtn) {
      card.style.marginTop = "0px";
      caret.classList.add("hidden");
      return;
    }

    const colRect = col.getBoundingClientRect();
    const btnRect = activeBtn.getBoundingClientRect();
    const rawOffset = btnRect.top - colRect.top - 18;
    const maxOffset = Math.max(0, lyricsCol.offsetHeight - card.offsetHeight);
    const offset = Math.max(0, Math.min(rawOffset, maxOffset));
    card.style.marginTop = `${Math.round(offset)}px`;

    const caretTop = Math.max(18, Math.min(card.offsetHeight - 28, (btnRect.top - colRect.top) - offset + 4));
    caret.style.top = `${Math.round(caretTop)}px`;
    caret.classList.remove("hidden");
  }

  function closeMobileSheet() {
    enrState.mobileSheetOpen = false;
    const sheet = document.getElementById("enredoMobileSheet");
    const backdrop = document.getElementById("enredoMobileBackdrop");
    if (sheet) sheet.classList.add("hidden");
    if (backdrop) backdrop.classList.add("hidden");
  }

  function selectAnnotation(annId, scrollToMark = false) {
    const doc = enrState.activeDoc;
    const rec = enrState.activeRec;
    if (!doc || !rec) return;

    enrState.activeAnnId = annId && enrState.annById.has(annId) ? annId : null;

    const lyricsCol = document.getElementById("enredoLyricsCol");
    if (lyricsCol) {
      lyricsCol.querySelectorAll(".lyric-ann-mark").forEach((el) => {
        el.classList.toggle("is-active", el.dataset.annId === enrState.activeAnnId);
      });
    }

    const html = renderAnnotationCardInner(enrState.activeAnnId, doc, rec);
    const desktopBody = document.getElementById("enredoAnnCardBody");
    if (desktopBody) desktopBody.innerHTML = html;

    if (window.innerWidth <= 960 && enrState.activeAnnId) {
      const sheet = document.getElementById("enredoMobileSheet");
      const backdrop = document.getElementById("enredoMobileBackdrop");
      const sheetBody = document.getElementById("enredoMobileSheetBody");
      if (sheet && backdrop && sheetBody) {
        sheetBody.innerHTML = html;
        sheet.classList.remove("hidden");
        backdrop.classList.remove("hidden");
        enrState.mobileSheetOpen = true;
      }
    } else {
      closeMobileSheet();
    }

    if (scrollToMark && enrState.activeAnnId && lyricsCol) {
      const target = lyricsCol.querySelector(`.lyric-ann-mark[data-ann-id="${CSS.escape(enrState.activeAnnId)}"]`);
      if (target) {
        target.scrollIntoView({ behavior: "smooth", block: "center" });
      }
    }

    requestAnimationFrame(() => positionDesktopAnnotationCard(enrState.activeAnnId));
  }

  function stepAnnotation(delta) {
    const list = enrState.orderedAnnIds;
    if (!list.length) return;
    if (!enrState.activeAnnId) {
      selectAnnotation(delta > 0 ? list[0] : list[list.length - 1], true);
      return;
    }
    const idx = list.indexOf(enrState.activeAnnId);
    const nextIdx = (idx + delta + list.length) % list.length;
    selectAnnotation(list[nextIdx], true);
  }

  function bindEnredoEvents(container) {
    if (!container) return;

    const toggleBtn = document.getElementById("btnToggleHighlights");
    if (toggleBtn) {
      toggleBtn.addEventListener("click", () => {
        enrState.showHighlights = !enrState.showHighlights;
        const shell = document.getElementById("sec-letra");
        if (shell) shell.classList.toggle("hide-highlights", !enrState.showHighlights);
        toggleBtn.textContent = enrState.showHighlights ? "Ocultar destaques" : "Exibir destaques";
        toggleBtn.setAttribute("aria-pressed", String(enrState.showHighlights));
      });
    }

    const prevBtn = document.getElementById("btnTourPrev");
    const nextBtn = document.getElementById("btnTourNext");
    if (prevBtn) prevBtn.addEventListener("click", () => stepAnnotation(-1));
    if (nextBtn) nextBtn.addEventListener("click", () => stepAnnotation(1));

    const backdrop = document.getElementById("enredoMobileBackdrop");
    if (backdrop) {
      backdrop.addEventListener("click", () => {
        closeMobileSheet();
        selectAnnotation(null, false);
      });
    }

    container.querySelectorAll("[data-enredo-scroll]").forEach((btn) => {
      btn.addEventListener("click", () => {
        container.querySelectorAll("[data-enredo-scroll]").forEach((b) => b.classList.remove("active"));
        btn.classList.add("active");
        const target = document.getElementById(btn.dataset.enredoScroll);
        if (target) target.scrollIntoView({ behavior: "smooth", block: "start" });
      });
    });

    // Delegate inside #tab-profiles for lyric marks, jump buttons, card step & close
    if (!container.dataset.enredoBound) {
      container.dataset.enredoBound = "1";
      container.addEventListener("click", (e) => {
        const markBtn = e.target.closest(".lyric-ann-mark");
        if (markBtn) {
          const aid = markBtn.dataset.annId;
          if (enrState.activeAnnId === aid && window.innerWidth > 960) {
            selectAnnotation(null, false);
          } else {
            selectAnnotation(aid, false);
          }
          return;
        }

        const jumpBtn = e.target.closest("[data-ann-jump]");
        if (jumpBtn) {
          selectAnnotation(jumpBtn.dataset.annJump, true);
          return;
        }

        const stepBtn = e.target.closest("[data-ann-step]");
        if (stepBtn) {
          const targetId = stepBtn.dataset.annStep;
          if (targetId) selectAnnotation(targetId, true);
          return;
        }

        const closeBtn = e.target.closest("[data-ann-close]");
        if (closeBtn) {
          closeMobileSheet();
          selectAnnotation(null, false);
        }
      });

      document.addEventListener("keydown", (e) => {
        if (e.key === "Escape" && enrState.mobileSheetOpen) {
          closeMobileSheet();
        }
      });
    }
  }

  window.SAMBAS_ENREDOS = {
    isAnnotated,
    getMeta,
    getDoc,
    isYearLoaded,
    needsYearLoad,
    ensureYearLoaded,
    getDisplayCompositores,
    renderAnnotatedBadge,
    renderEnredoView,
    bindEnredoEvents,
    selectAnnotation,
  };
})();
