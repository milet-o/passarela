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
    lightboxItems: [],
    lightboxIdx: -1,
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

  // ---------------- NÍVEL 1: AUTO-GLOSSÁRIO + TEMÁTICA + RELACIONADOS ----------------
  const AUTO_GLOSS_STOP = new Set([
    "samba", "rio", "sol", "mar", "luz", "fe", "cor", "dia", "vida", "amor",
    "voz", "ouro", "paz", "mae", "pai", "rei", "rua", "ceu", "terra", "festa",
    "agua", "casa", "alma", "arte", "povo", "tempo", "nome", "nota", "roda",
    "lado", "hora", "canto", "noite", "lua", "flor", "rosa", "verde", "azul",
    "branco", "negro", "preto", "fogo", "vento", "mata", "rio", "sul", "norte",
    "era", "vez", "ser", "vai", "vem", "meu", "sua", "dos", "das", "com",
    "para", "por", "uma", "uns", "mais", "sem", "ate", "sim", "nao", "som",
    "bem", "mal", "dor", "fim", "tudo", "todo", "toda", "aqui", "ali", "onde",
    "como", "quando", "qual", "quem", "esse", "essa", "este", "esta", "isso",
    "sobre", "entre", "ainda", "sempre", "nunca", "mesmo", "grande", "novo",
    "nova", "lindo", "linda", "bela", "belo", "forte", "livre", "doce", "puro",
    "pura", "cheio", "cheia", "santo", "santa", "dono", "dona", "senhor", "senhora",
    "escola", "avenida", "brasil", "mundo", "historia", "sonho", "alegria",
    "saudade", "coracao", "paixao", "destino", "caminho", "olhar", "olhos",
  ]);

  let cachedGlossMatcher = null;
  let cachedTemMap = null;
  let cachedDecadeWordAvg = null;
  let cachedDocFreq = null;

  function normPlain(str) {
    return String(str || "")
      .toLowerCase()
      .normalize("NFD")
      .replace(/[\u0300-\u036f]/g, "");
  }

  function getTematicaById(id) {
    const tem = window.ENREDOS_TEMATICA;
    if (!tem || !Array.isArray(tem.enredos)) return null;
    if (!cachedTemMap) {
      cachedTemMap = new Map();
      for (const item of tem.enredos) {
        cachedTemMap.set(item.id, item);
      }
    }
    return cachedTemMap.get(id) || null;
  }

  function getGlossaryMatcher() {
    if (cachedGlossMatcher) return cachedGlossMatcher;
    const ed = getEditorial();
    const gloss = ed?.glossario;
    if (!gloss || typeof gloss !== "object") return [];

    const items = [];
    for (const [gid, entry] of Object.entries(gloss)) {
      if (!entry || !entry.termo) continue;
      // Usa apenas a forma principal antes de "/" ou "("
      const baseTerm = String(entry.termo)
        .split(/[/(]/)[0]
        .trim();
      const termNorm = normPlain(baseTerm).replace(/[^a-z0-9\s]+/g, " ").replace(/\s+/g, " ").trim();
      if (termNorm.length < 4) continue;
      if (AUTO_GLOSS_STOP.has(termNorm)) continue;
      // Ignora frases muito longas que nunca aparecem literais em letra
      if (termNorm.split(" ").length > 4) continue;
      items.push({
        gid,
        entry,
        baseTerm,
        termNorm,
        len: termNorm.length,
        isSingle: !termNorm.includes(" "),
      });
    }
    // Termos mais longos primeiro para evitar substring match menor
    items.sort((a, b) => b.len - a.len);
    cachedGlossMatcher = items;
    return items;
  }

  function findNormSpanInLine(lineTxt, termNorm) {
    // Cria mapa de índice normalizado -> índice original
    const normChars = [];
    const origIdx = [];
    for (let i = 0; i < lineTxt.length; i++) {
      const ch = lineTxt[i].toLowerCase().normalize("NFD").replace(/[\u0300-\u036f]/g, "");
      for (let k = 0; k < ch.length; k++) {
        normChars.push(ch[k]);
        origIdx.push(i);
      }
    }
    const hay = normChars.join("");
    let pos = 0;
    while (pos <= hay.length - termNorm.length) {
      const idx = hay.indexOf(termNorm, pos);
      if (idx === -1) return null;
      const before = idx === 0 ? " " : hay[idx - 1];
      const after = idx + termNorm.length >= hay.length ? " " : hay[idx + termNorm.length];
      const okBefore = !/[a-z0-9]/.test(before);
      const okAfter = !/[a-z0-9]/.test(after);
      if (okBefore && okAfter) {
        const start = origIdx[idx];
        const lastOrig = origIdx[idx + termNorm.length - 1];
        const end = lastOrig + 1;
        return { start, end, match: lineTxt.slice(start, end) };
      }
      pos = idx + 1;
    }
    return null;
  }

  function buildAutoEnredoDoc(rec) {
    if (!rec || !rec.letra || !rec.letra.trim()) return null;
    const rawBlocks = String(rec.letra)
      .replace(/\r\n/g, "\n")
      .split(/\n{2,}/)
      .map((b) => b.split("\n").map((l) => l.trim()).filter(Boolean))
      .filter((lines) => lines.length > 0);

    const secoes = rawBlocks.map((linhas, idx) => ({
      label: rawBlocks.length > 1 ? `Estrofe ${idx + 1}` : "Letra",
      linhas,
    }));

    const matcher = getGlossaryMatcher();
    const anotacoes = [];
    const usedGids = new Set();
    let annSeq = 0;

    for (let sIdx = 0; sIdx < secoes.length; sIdx++) {
      const linhas = secoes[sIdx].linhas;
      for (let lIdx = 0; lIdx < linhas.length; lIdx++) {
        const lineTxt = linhas[lIdx];
        const lineNorm = normPlain(lineTxt);
        const lineToks = new Set(lineNorm.split(/[^a-z0-9]+/).filter(Boolean));
        const usedSpans = [];

        for (const item of matcher) {
          if (usedGids.has(item.gid)) continue;
          if (item.isSingle) {
            if (!lineToks.has(item.termNorm)) continue;
          } else {
            if (!lineNorm.includes(item.termNorm)) continue;
          }
          const span = findNormSpanInLine(lineTxt, item.termNorm);
          if (!span) continue;
          const overlaps = usedSpans.some((u) => !(span.end <= u.start || span.start >= u.end));
          if (overlaps) continue;
          // Conta qual ocorrência exata é na linha (geralmente 1)
          const occIdx = findNthOccurrence(lineTxt, span.match, 1);
          if (occIdx !== span.start) continue;

          usedSpans.push(span);
          usedGids.add(item.gid);
          annSeq += 1;
          anotacoes.push({
            id: `auto-ann-${annSeq}`,
            secao_idx: sIdx,
            linha_idx: lIdx,
            match: span.match,
            occurrence: 1,
            categoria: item.entry.categoria || "glossario",
            titulo: item.entry.termo,
            texto: item.entry.definicao || item.entry.resumo || "",
            glossario_id: item.gid,
            origem: item.entry.origem || "",
            auto: true,
          });
          if (anotacoes.length >= 45) break;
        }
        if (anotacoes.length >= 45) break;
      }
      if (anotacoes.length >= 45) break;
    }

    return {
      id: rec.id,
      status: "auto_glossario",
      isAuto: true,
      secoes_letra: secoes,
      anotacoes,
    };
  }

  function ensureCorpusStats() {
    if (cachedDecadeWordAvg && cachedDocFreq) return;
    cachedDecadeWordAvg = new Map();
    cachedDocFreq = new Map();
    const sambas = window.SAMBAS_DATA?.sambas || [];
    const api = getApi();
    const decSums = new Map();
    const decCnts = new Map();

    for (const s of sambas) {
      const dec = Math.floor((Number(s.year) || 0) / 10) * 10;
      if (s.word_count) {
        decSums.set(dec, (decSums.get(dec) || 0) + Number(s.word_count));
        decCnts.set(dec, (decCnts.get(dec) || 0) + 1);
      }
      if (s.letra && api?.tokenizeText) {
        const toks = new Set(api.tokenizeText(s.letra, { ignoreStopwords: true, ignoreMarkers: true, stripAccents: false, minLen: 4 }));
        for (const t of toks) {
          cachedDocFreq.set(t, (cachedDocFreq.get(t) || 0) + 1);
        }
      }
    }
    for (const [dec, sum] of decSums.entries()) {
      cachedDecadeWordAvg.set(dec, sum / (decCnts.get(dec) || 1));
    }
  }

  function getDistinctiveWords(rec, limit = 8) {
    const api = getApi();
    if (!rec?.letra || !api?.tokenizeText) return [];
    ensureCorpusStats();
    const toks = api.tokenizeText(rec.letra, { ignoreStopwords: true, ignoreMarkers: true, stripAccents: false, minLen: 4 });
    const seen = new Set();
    const cands = [];
    for (const t of toks) {
      if (seen.has(t)) continue;
      seen.add(t);
      const df = cachedDocFreq.get(t) || 1;
      cands.push({ word: t, df });
    }
    cands.sort((a, b) => a.df - b.df || b.word.length - a.word.length);
    return cands.slice(0, limit);
  }

  function renderAutoRaioXHtml(rec, doc, helpers) {
    const api = getApi();
    ensureCorpusStats();
    const dec = Math.floor((Number(rec.year) || 0) / 10) * 10;
    const decAvg = cachedDecadeWordAvg.get(dec) || null;
    const wc = rec.word_count || (rec.letra ? rec.letra.split(/\s+/).filter(Boolean).length : 0);
    const diffDecPct = decAvg && wc ? ((wc - decAvg) / decAvg) * 100 : null;
    const distinctive = getDistinctiveWords(rec, 8);
    const tem = getTematicaById(rec.id);

    const pills = [];
    if (wc) pills.push(`<div class="enredo-metric-pill"><span>Palavras na letra</span><strong>${api.formatNum(wc)}</strong></div>`);
    if (rec.vocab_unico) pills.push(`<div class="enredo-metric-pill"><span>Vocabulário único</span><strong>${api.formatNum(rec.vocab_unico)}</strong></div>`);
    if (diffDecPct !== null) {
      const sign = diffDecPct >= 0 ? "+" : "";
      pills.push(`<div class="enredo-metric-pill"><span>Vs. média dos anos ${dec}</span><strong>${sign}${api.formatDec(diffDecPct, 0)}%</strong></div>`);
    }
    if (rec.delta_escola != null && Number.isFinite(Number(rec.delta_escola))) {
      const d = Number(rec.delta_escola);
      pills.push(`<div class="enredo-metric-pill"><span>Delta vs. média da escola</span><strong>${d >= 0 ? "+" : ""}${api.formatDec(d, 1)} pts</strong></div>`);
    }
    if (rec.posicao != null) {
      pills.push(`<div class="enredo-metric-pill"><span>Colocação oficial</span><strong>${rec.posicao}º${rec.total_grupo ? ` / ${rec.total_grupo}` : ""}${rec.is_campea ? " · Campeã" : ""}</strong></div>`);
    }
    if (rec.pontos != null) {
      pills.push(`<div class="enredo-metric-pill"><span>Pontuação</span><strong>${api.formatDec(rec.pontos, 1)} pts</strong></div>`);
    }
    if (rec.estandarte_total) {
      pills.push(`<div class="enredo-metric-pill"><span>Estandarte de Ouro</span><strong>${rec.estandarte_total} prêmio(s)</strong></div>`);
    }

    const temBox = tem
      ? `<div class="enredo-auto-tem-box">
          <strong>Classificação temática:</strong> ${api.escapeHtml(tem.tema_principal)} · <span>${api.escapeHtml(tem.camada_religiosa)}</span>
          ${tem.justificativa ? `<p class="enredo-auto-just">${api.escapeHtml(tem.justificativa)}</p>` : ""}
        </div>`
      : "";

    const distinctHtml = distinctive.length
      ? `<div class="enredo-distinct-block">
          <h3>Palavras mais raras / distintivas desta letra</h3>
          <p class="panel-desc" style="margin-bottom:8px;">Termos que aparecem em menos sambas de todo o acervo. Clique para auditar no histórico.</p>
          <div class="enredo-distinct-chips">
            ${distinctive.map((d) => `<button type="button" class="enredo-word-chip" data-open-word="${api.escapeHtml(d.word)}" title="Aparece em ${d.df} samba(s) no acervo">
              <span>${api.escapeHtml(d.word)}</span>
              <small>${d.df}×</small>
            </button>`).join("")}
          </div>
        </div>`
      : "";

    return `<section id="sec-raiox" class="data-panel pad-panel mb-section enredo-section">
      <h2>Raio-X do Samba</h2>
      ${temBox}
      ${pills.length ? `<div class="enredo-metrics-strip">${pills.join("")}</div>` : ""}
      ${distinctHtml}
    </section>`;
  }

  function renderContinuousNavHtml(rec, schoolObj) {
    const api = getApi();
    const allBySchool = (schoolObj?.records || []).slice().sort((a, b) => a.year - b.year);
    const idx = allBySchool.findIndex((r) => r.id === rec.id);
    const prevRec = idx > 0 ? allBySchool[idx - 1] : null;
    const nextRec = idx >= 0 && idx < allBySchool.length - 1 ? allBySchool[idx + 1] : null;

    // Desfiles relacionados (mesmo tema na mesma escola ou mesmo ano no Grupo Especial)
    const tem = getTematicaById(rec.id);
    const related = [];
    const seen = new Set([rec.id]);
    const pushRel = (item, reason) => {
      if (!item || seen.has(item.id) || related.length >= 4) return;
      seen.add(item.id);
      related.push({ ...item, reason });
    };

    if (tem && window.ENREDOS_TEMATICA?.enredos) {
      for (const x of window.ENREDOS_TEMATICA.enredos) {
        if (x.school_slug === rec.school_slug && x.tema_principal === tem.tema_principal && x.id !== rec.id) {
          pushRel(x, "Mesmo tema na escola");
        }
        if (related.length >= 2) break;
      }
      for (const x of window.ENREDOS_TEMATICA.enredos) {
        if (x.year === rec.year && x.grupo === rec.grupo && x.id !== rec.id) {
          pushRel(x, `Mesmo ano (${x.year})`);
        }
        if (related.length >= 4) break;
      }
    }

    const prevNextHtml = prevRec || nextRec
      ? `<div class="enredo-prevnext-grid">
          ${prevRec
            ? `<button type="button" class="enredo-pn-card" data-open-enredo="${api.escapeHtml(prevRec.id)}">
                <span class="enredo-pn-dir">← Desfile anterior da escola</span>
                <strong>${prevRec.year} · ${api.escapeHtml(prevRec.enredo)}</strong>
              </button>`
            : `<div class="enredo-pn-empty"></div>`}
          ${nextRec
            ? `<button type="button" class="enredo-pn-card is-right" data-open-enredo="${api.escapeHtml(nextRec.id)}">
                <span class="enredo-pn-dir">Próximo desfile da escola →</span>
                <strong>${nextRec.year} · ${api.escapeHtml(nextRec.enredo)}</strong>
              </button>`
            : `<div class="enredo-pn-empty"></div>`}
        </div>`
      : "";

    const relHtml = related.length
      ? `<div class="enredo-related-wrap">
          <h3>Desfiles da mesma linhagem</h3>
          <div class="enredo-related-grid">
            ${related.map((x) => `<button type="button" class="enredo-rel-card" data-open-enredo="${api.escapeHtml(x.id)}">
              <span class="enredo-rel-meta">${x.year} · ${api.escapeHtml(x.school)} · <em>${api.escapeHtml(x.reason)}</em></span>
              <strong>${api.escapeHtml(x.enredo)}</strong>
            </button>`).join("")}
          </div>
        </div>`
      : "";

    if (!prevNextHtml && !relHtml) return "";
    return `<section id="sec-continuar" class="data-panel pad-panel mb-section enredo-section">
      <h2>Continuar explorando</h2>
      ${prevNextHtml}
      ${relHtml}
    </section>`;
  }

  // ---------------- FRENTES 3 & 4: ERA DO DESFILE + MÍDIA ----------------
  function getCarnivalEra(year) {
    const y = Number(year) || 0;
    if (y <= 1941) {
      return {
        label: "Praça Onze",
        periodo: "1932–1941",
        palco: "Praça Onze (Centro / Cidade Nova)",
        resumo: "Fase inaugural dos concursos oficiais das escolas de samba. Letras curtas, fortes raízes nos ranchos e cordões e consolidação da UGES como entidade organizadora.",
      };
    }
    if (y <= 1945) {
      return {
        label: "Estado Novo & Presidente Vargas",
        periodo: "1942–1945",
        palco: "Av. Presidente Vargas / Praça Onze",
        resumo: "Durante o Estado Novo e a Segunda Guerra Mundial, os desfiles passam a receber maior enquadramento oficial, com estímulo a enredos cívicos e históricos.",
      };
    }
    if (y <= 1961) {
      return {
        label: "Consolidação & Escolas de Ouro",
        periodo: "1946–1961",
        palco: "Av. Presidente Vargas / Av. Rio Branco",
        resumo: "Reorganização institucional (FBES/AESCRJ), afirmação do samba-enredo narrativo e ascensão de baluartes como Silas de Oliveira, Mano Décio e Zé Kéti.",
      };
    }
    if (y <= 1975) {
      return {
        label: "Revolução Salgueirense",
        periodo: "1962–1975",
        palco: "Av. Presidente Vargas / Av. Antônio Carlos",
        resumo: "A chegada de Fernando Pamplona, Arlindo Rodrigues e Joãosinho Trinta abre espaço para protagonistas negros, cultura regional e modernização plástica. Em 1972 nasce o Estandarte de Ouro.",
      };
    }
    if (y <= 1983) {
      return {
        label: "Superalegorias & Pré-Sambódromo",
        periodo: "1976–1983",
        palco: "Marquês de Sapucaí (arquibancadas tubulares)",
        resumo: "Crescimento monumental das alegorias, profissionalização dos carnavalescos e consolidação da Marquês de Sapucaí antes da construção da passarela definitiva.",
      };
    }
    if (y <= 1999) {
      return {
        label: "Era Sambódromo Clássica",
        periodo: "1984–1999",
        palco: "Sambódromo (Marquês de Sapucaí)",
        resumo: "Inauguração da Passarela do Samba de Oscar Niemeyer e criação da LIESA em 1984. Era dos desfiles icônicos na TV aberta e da consagração de escolas e sambas clássicos.",
      };
    }
    if (y <= 2014) {
      return {
        label: "Espetáculo Cênico Contemporâneo",
        periodo: "2000–2014",
        palco: "Sambódromo / Cidade do Samba (2006)",
        resumo: "Fortalecimento do espetáculo teatral e das comissões de frente coreografadas, construção da Cidade do Samba e profissionalização crescente dos quesitos.",
      };
    }
    return {
      label: "Nova Curadoria & Afro-Narrativas",
      periodo: "2015–2027",
      palco: "Sambódromo (Marquês de Sapucaí)",
      resumo: "Retomada forte de enredos críticos, históricos, literários e de ancestralidade afro-indígena, combinada à sofisticação plástica contemporânea e novo formato de 3 noites.",
    };
  }

  function renderEraContextHtml(rec) {
    const api = getApi();
    const era = getCarnivalEra(rec.year);
    return `<section id="sec-era" class="enredo-era-card mb-section">
      <div class="enredo-era-head">
        <span class="enredo-era-tag">Era do Desfile · ${api.escapeHtml(era.periodo)}</span>
        <strong>${api.escapeHtml(era.label)}</strong>
        <span class="enredo-era-palco">${api.escapeHtml(era.palco)}</span>
      </div>
      <p>${api.escapeHtml(era.resumo)}</p>
    </section>`;
  }

  function renderMediaSectionHtml(doc, rec) {
    const api = getApi();
    const ytId = doc?.youtube_id ? String(doc.youtube_id).trim() : "";
    const audioUrl = (doc?.audio_oficial_url ? String(doc.audio_oficial_url).trim() : "") || (rec?.audio_url ? String(rec.audio_url).trim() : "");
    const photo = doc?.foto_historica && doc.foto_historica.url ? doc.foto_historica : null;

    if (!ytId && !photo && !audioUrl) return "";

    const ytHtml = ytId
      ? `<div class="enredo-yt-wrap" data-yt-id="${api.escapeHtml(ytId)}">
          <button type="button" class="enredo-yt-facade" data-yt-play="${api.escapeHtml(ytId)}" aria-label="Reproduzir vídeo de ${api.escapeHtml(rec.enredo)}">
            <img src="https://img.youtube.com/vi/${encodeURIComponent(ytId)}/hqdefault.jpg" alt="${api.escapeHtml(doc.youtube_titulo || rec.enredo)}" loading="lazy">
            <span class="enredo-yt-play" aria-hidden="true">▶</span>
            <span class="enredo-yt-meta">
              <strong>${api.escapeHtml(doc.youtube_titulo || `${rec.school} (${rec.year}) — ${rec.enredo}`)}</strong>
              ${doc.youtube_canal ? `<small>${api.escapeHtml(doc.youtube_canal)}</small>` : `<small>Clique para carregar o vídeo</small>`}
            </span>
          </button>
        </div>`
      : "";

    const photoHtml = photo
      ? `<figure class="enredo-photo-figure">
          <img src="${api.escapeHtml(photo.url)}" alt="${api.escapeHtml(photo.legenda || rec.enredo)}" loading="lazy">
          ${(photo.legenda || photo.credito) ? `<figcaption>
            ${photo.legenda ? `<span>${api.escapeHtml(photo.legenda)}</span>` : ""}
            ${photo.credito ? `<small>Crédito: ${photo.fonte_url ? `<a href="${api.escapeHtml(photo.fonte_url)}" target="_blank" rel="noopener noreferrer">${api.escapeHtml(photo.credito)}</a>` : api.escapeHtml(photo.credito)}</small>` : ""}
          </figcaption>` : ""}
        </figure>`
      : "";

    const audioHtml = audioUrl
      ? `<div class="enredo-audio-card">
          <span>Gravação / áudio de referência</span>
          <audio controls preload="none" src="${api.escapeHtml(audioUrl)}"></audio>
        </div>`
      : "";

    return `<section id="sec-midia" class="data-panel pad-panel mb-section enredo-section">
      <h2>Mídia &amp; Memória</h2>
      <div class="enredo-media-grid${photoHtml && ytHtml ? " has-two" : ""}">
        ${ytHtml}
        ${photoHtml}
      </div>
      ${audioHtml}
    </section>`;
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
    const annotations = Array.isArray(doc.anotacoes) ? doc.anotacoes : [];

    if (!annId || !enrState.annById.has(annId)) {
      const catChips = Object.entries(CATEGORY_META).map(([k, m]) => {
        const count = annotations.filter((a) => a.categoria === k).length;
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
        <p class="panel-desc" style="margin:12px 0 8px;">${annotations.length
          ? "Clique em qualquer trecho destacado na letra ao lado — ou escolha uma nota abaixo para iniciar o percurso:"
          : "A letra é exibida a partir do acervo; este dossiê apresenta análises sem anotações verso a verso."}</p>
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
        <h3>Bastidores, Sinopse &amp; Contexto</h3>
        <p>${api.escapeHtml(doc.bastidores)}</p>
      </div>` : ""}
    </section>`;

    // 2. Setores / Atos da Sinopse
    const setoresList = Array.isArray(doc.setores) ? doc.setores : [];
    const setoresDescription = doc.setores_nota || "Roteiro estruturado fielmente a partir dos atos e movimentos da sinopse oficial da escola.";
    const setoresSection = setoresList.length
      ? `<section id="sec-setores" class="data-panel pad-panel mb-section enredo-section">
          <h2>Setores &amp; Movimentos do Enredo</h2>
          <p class="panel-desc" style="margin-bottom:14px;">${api.escapeHtml(setoresDescription)}</p>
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

    // 6. Seções Históricas Enriquecidas (opcionais)
    const timelineSection = renderTimelineSectionHtml(doc);
    const galeriaSection = renderGaleriaSectionHtml(doc);
    const imprensaSection = renderImprensaSectionHtml(doc);
    const legadoSection = renderLegadoSectionHtml(doc);

    return (
      sobreSection +
      timelineSection +
      galeriaSection +
      imprensaSection +
      setoresSection +
      avenidaSection +
      legadoSection +
      raioxSection +
      glossSection +
      fichaSection
    );
  }

  function renderTimelineSectionHtml(doc) {
    const api = getApi();
    const list = Array.isArray(doc?.linha_do_tempo) ? doc.linha_do_tempo : [];
    if (!list.length) return "";

    return `<section id="sec-cronologia" class="data-panel pad-panel mb-section enredo-section">
      <div class="enredo-historic-head">
        <h2>Linha do Tempo do Desfile</h2>
        <span class="pct-sub">${list.length} marcos documentados</span>
      </div>
      <p class="panel-desc" style="margin-bottom:16px;">Principais acontecimentos da concepção no barracão até a apuração e o impacto cultural.</p>
      <ol class="enredo-timeline">
        ${list.map((item) => `<li class="enredo-tl-item${item.destaque ? " is-highlight" : ""}">
          <span class="enredo-tl-dot" aria-hidden="true"></span>
          <div class="enredo-tl-card">
            <div class="enredo-tl-head">
              <span class="enredo-tl-date">${api.escapeHtml(item.data || "")}</span>
              <span class="enredo-tl-phase">${api.escapeHtml(item.fase || "")}</span>
            </div>
            <h3>${api.escapeHtml(item.titulo || "")}</h3>
            <p>${api.escapeHtml(item.descricao || "")}</p>
          </div>
        </li>`).join("")}
      </ol>
    </section>`;
  }

  function renderGaleriaSectionHtml(doc) {
    const api = getApi();
    const list = Array.isArray(doc?.galeria_historica) ? doc.galeria_historica : [];
    if (!list.length) return "";

    const baseIdx = enrState.lightboxItems.length;
    const cardsHtml = list.map((item, idx) => {
      const lbIdx = baseIdx + idx;
      enrState.lightboxItems.push({
        url: item.imagem_url,
        titulo: item.titulo || "",
        legenda: item.legenda || "",
        credito: item.credito || "",
        licenca: item.licenca || "",
        fonte_url: item.fonte_url || "",
      });
      return `<figure class="enredo-gal-card">
        <button type="button" class="enredo-gal-img-btn" data-lightbox-open="${lbIdx}" aria-label="Ampliar imagem: ${api.escapeHtml(item.titulo || "")}">
          <img src="${api.escapeHtml(item.imagem_url)}" alt="${api.escapeHtml(item.titulo || "")}" loading="lazy">
          <span class="enredo-gal-zoom" aria-hidden="true">Ampliar</span>
        </button>
        <figcaption class="enredo-gal-meta">
          <div class="enredo-gal-top">
            <strong>${api.escapeHtml(item.titulo || "")}</strong>
            ${item.ano ? `<span class="badge badge-grupo">${api.escapeHtml(String(item.ano))}</span>` : ""}
          </div>
          <p>${api.escapeHtml(item.legenda || "")}</p>
          <div class="enredo-gal-foot">
            <span class="enredo-gal-credit">${api.escapeHtml(item.credito || "")}${item.licenca ? ` · <span class="enredo-gal-license">${api.escapeHtml(item.licenca)}</span>` : ""}</span>
            ${item.fonte_url ? `<a href="${api.escapeHtml(item.fonte_url)}" target="_blank" rel="noopener noreferrer">Fonte ↗</a>` : ""}
          </div>
        </figcaption>
      </figure>`;
    }).join("");

    return `<section id="sec-galeria" class="data-panel pad-panel mb-section enredo-section">
      <div class="enredo-historic-head">
        <h2>Galeria Histórica</h2>
        <span class="pct-sub">${list.length} registro(s) com licença aberta</span>
      </div>
      <p class="panel-desc" style="margin-bottom:14px;">Clique em qualquer fotografia para abrir em tela cheia. Todos os créditos e licenças originais são preservados.</p>
      <div class="enredo-galeria-grid">${cardsHtml}</div>
    </section>`;
  }

  function renderImprensaSectionHtml(doc) {
    const api = getApi();
    const list = Array.isArray(doc?.imprensa_historica) ? doc.imprensa_historica : [];
    if (!list.length) return "";

    const cardsHtml = list.map((item) => {
      let thumbHtml = "";
      if (item.imagem_url) {
        const lbIdx = enrState.lightboxItems.length;
        enrState.lightboxItems.push({
          url: item.imagem_url,
          titulo: `${item.jornal} (${item.data}) · ${item.manchete}`,
          legenda: item.resumo || "",
          credito: item.credito || "",
          licenca: "",
          fonte_url: item.fonte_url || "",
        });
        thumbHtml = `<button type="button" class="enredo-clipping-thumb-btn" data-lightbox-open="${lbIdx}" aria-label="Ampliar recorte: ${api.escapeHtml(item.manchete)}">
          <img src="${api.escapeHtml(item.imagem_url)}" alt="${api.escapeHtml(item.manchete)}" loading="lazy">
        </button>`;
      }

      const metaBits = [item.data];
      if (item.edicao) metaBits.push(`Ed. ${item.edicao}`);
      if (item.pagina) metaBits.push(`Pág. ${item.pagina}`);
      if (item.bib) metaBits.push(`bib ${item.bib}`);

      const ocBadge = typeof item.ocorrencias_acervo === "number" && item.ocorrencias_acervo > 0
        ? `<span class="enredo-clipping-badge">${item.ocorrencias_acervo} ocorrências no acervo</span>`
        : "";

      return `<article class="enredo-clipping-card">
        <div class="enredo-clipping-masthead">
          <div>
            <span class="enredo-clipping-paper">${api.escapeHtml(item.jornal)}</span>
            <small class="enredo-clipping-date">${api.escapeHtml(metaBits.filter(Boolean).join(" · "))}</small>
          </div>
          ${ocBadge}
        </div>
        ${thumbHtml}
        <h3 class="enredo-clipping-headline">${api.escapeHtml(item.manchete)}</h3>
        <p class="enredo-clipping-summary">${api.escapeHtml(item.resumo)}</p>
        ${item.trecho ? `<blockquote class="enredo-clipping-quote">“${api.escapeHtml(item.trecho)}”</blockquote>` : ""}
        <div class="enredo-clipping-foot">
          <span class="enredo-clipping-credit">${api.escapeHtml(item.credito)}</span>
          <a href="${api.escapeHtml(item.fonte_url)}" target="_blank" rel="noopener noreferrer" class="enredo-clipping-link">${item.imagem_url ? "Ver original ↗" : "Consultar na Hemeroteca ↗"}</a>
        </div>
      </article>`;
    }).join("");

    return `<section id="sec-imprensa" class="data-panel pad-panel mb-section enredo-section">
      <div class="enredo-historic-head">
        <h2>Nos Jornais da Época</h2>
        <span class="pct-sub">Índice verificado em acervos públicos</span>
      </div>
      <p class="panel-desc" style="margin-bottom:14px;">Registros localizados via busca pública na Hemeroteca Digital da Fundação Biblioteca Nacional e acervos abertos. As páginas digitalizadas da Biblioteca Nacional exigem verificação humana no site oficial, por isso os links abrem diretamente a edição ou busca correspondente.</p>
      <div class="enredo-imprensa-grid">${cardsHtml}</div>
    </section>`;
  }

  function renderLegadoSectionHtml(doc) {
    const api = getApi();
    const list = Array.isArray(doc?.legado_destaques) ? doc.legado_destaques : [];
    if (!list.length) return "";

    return `<section id="sec-legado" class="data-panel pad-panel mb-section enredo-section">
      <h2>Curiosidades &amp; Legado</h2>
      <div class="enredo-legado-grid">
        ${list.map((item) => `<article class="enredo-legado-card">
          ${item.tag ? `<span class="enredo-legado-tag">${api.escapeHtml(item.tag)}</span>` : ""}
          <h3>${api.escapeHtml(item.titulo)}</h3>
          <p>${api.escapeHtml(item.texto)}</p>
        </article>`).join("")}
      </div>
    </section>`;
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

  function renderRelatedEnredosHtml(rec, helpers) {
    const api = getApi();
    const sambas = window.SAMBAS_DB?.sambas || [];
    if (!rec || !sambas.length) return "";
    const temList = window.ENREDOS_TEMATICA?.enredos || [];
    const temMap = new Map(temList.map((t) => [t.id, t]));
    const curTem = temMap.get(rec.id);
    const curCat = curTem?.categoria_principal || rec.tema_enredo || "";
    const stopSet = new Set(["para", "como", "mais", "entre", "sobre", "tudo", "todo", "toda", "todos", "todas", "pelo", "pela", "seus", "suas", "nosso", "nossa", "onde", "quando", "muito", "sempre", "vida", "terra", "brasil", "carnaval", "samba", "festa", "grande", "escola", "noite", "amor", "povo", "reino", "historia"]);
    const norm = (s) => String(s || "").normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase();
    const curWords = new Set(norm(rec.enredo).match(/[a-z]{4,}/g)?.filter((w) => !stopSet.has(w)) || []);

    const scored = [];
    for (const s of sambas) {
      if (!s || !s.id || s.id === rec.id || !s.enredo) continue;
      let score = 0;
      let reason = "";
      const sTem = temMap.get(s.id);
      const sCat = sTem?.categoria_principal || s.tema_enredo || "";
      if (curCat && sCat && curCat === sCat) {
        score += 5;
        reason = "Mesmo tema";
      }
      let shared = 0;
      if (curWords.size) {
        const sWords = norm(s.enredo).match(/[a-z]{4,}/g) || [];
        for (const w of sWords) {
          if (curWords.has(w)) shared += 1;
        }
        if (shared > 0) {
          score += Math.min(6, shared * 3);
          if (!reason) reason = "Enredo afim";
        }
      }
      if (s.school_slug === rec.school_slug && Math.abs((s.year || 0) - (rec.year || 0)) <= 12) {
        score += 3;
        if (!reason) reason = "Mesma escola";
      }
      if (score <= 0) continue;
      if (isAnnotated(s.id)) score += 2;
      if (s.grupo === "Grupo Especial") score += 1;
      if (s.is_campea) score += 0.5;
      scored.push({ s, score, reason: reason || "Universo afim" });
    }

    scored.sort((a, b) => b.score - a.score || (b.s.year || 0) - (a.s.year || 0));
    const picks = scored.slice(0, 6);
    if (!picks.length) return "";

    const cards = picks.map(({ s, reason }) => {
      const th = helpers.getSchoolTheme ? helpers.getSchoolTheme(s.school_slug, s.school) : { primary: "#c8102e", secondary: "#fff" };
      const posLbl = s.is_campea ? "Campeã ★" : (s.posicao != null ? `${s.posicao}º lugar` : s.grupo || "");
      return `
        <button type="button" class="related-enredo-card" style="border-top-color:${th.primary};" data-open-enredo="${api.escapeHtml(s.id)}">
          <div class="related-enredo-top">
            <span class="badge badge-grupo">${s.year} · ${api.escapeHtml(reason)}</span>
            <small>${api.escapeHtml(posLbl)}</small>
          </div>
          <strong class="related-enredo-title">${api.escapeHtml(s.enredo)}</strong>
          <span class="related-enredo-school"><i style="background:${th.primary};border-color:${th.secondary};"></i>${api.escapeHtml(s.school)}</span>
        </button>
      `;
    }).join("");

    return `
      <section class="data-panel pad-panel related-enredos-section">
        <header class="panel-header" style="margin-bottom:12px;">
          <div>
            <h2>Outros desfiles do mesmo universo</h2>
            <p class="panel-desc">Enredos conectados por tema, vocabulário ou era histórica.</p>
          </div>
        </header>
        <div class="related-enredos-grid">${cards}</div>
      </section>
    `;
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
    if (!api?.isLyricsLoaded?.() && api?.ensureLyricsLoaded) {
      api.ensureLyricsLoaded().then(() => {
        if (enrState.activeEnredoId === rec.id && window.SAMBAS_PROFILES?.renderTab) {
          window.SAMBAS_PROFILES.renderTab();
        }
      });
    }
    const isLoadingChunk = !doc && needsYearLoad(rec.id);
    const autoDoc = !doc && !isLoadingChunk ? buildAutoEnredoDoc(rec) : null;
    const activeDoc = doc || autoDoc;
    const isEditorial = Boolean(doc);
    const theme = schoolObj?.theme || helpers.getSchoolTheme(rec.school_slug, rec.school);
    const temInfo = getTematicaById(rec.id);

    if (enrState.activeEnredoId !== rec.id) {
      enrState.activeEnredoId = rec.id;
      enrState.activeAnnId = null;
      enrState.mobileSheetOpen = false;
    }
    enrState.activeRec = rec;
    enrState.activeDoc = activeDoc;
    enrState.activeTheme = theme;
    enrState.annById = new Map((activeDoc?.anotacoes || []).map((a) => [a.id, a]));
    enrState.orderedAnnIds = [];
    enrState.lightboxItems = [];
    enrState.lightboxIdx = -1;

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
    const hasHistoric = Boolean(doc?.linha_do_tempo?.length || doc?.galeria_historica?.length || doc?.imprensa_historica?.length);
    const autoAnnCount = activeDoc?.anotacoes?.length || 0;
    const subTabsHtml = doc
      ? `<nav class="fm-subtabs enredo-subtabs" aria-label="Seções do enredo">
          <button type="button" class="fm-subtab-btn active" data-enredo-scroll="sec-letra">Letra <span class="fm-subtab-count">${doc.anotacoes?.length || 0}</span></button>
          <button type="button" class="fm-subtab-btn" data-enredo-scroll="sec-sobre">Enredo</button>
          ${doc.linha_do_tempo?.length ? `<button type="button" class="fm-subtab-btn" data-enredo-scroll="sec-cronologia">Cronologia <span class="fm-subtab-count">${doc.linha_do_tempo.length}</span></button>` : ""}
          ${doc.galeria_historica?.length ? `<button type="button" class="fm-subtab-btn" data-enredo-scroll="sec-galeria">Galeria <span class="fm-subtab-count">${doc.galeria_historica.length}</span></button>` : ""}
          ${doc.imprensa_historica?.length ? `<button type="button" class="fm-subtab-btn" data-enredo-scroll="sec-imprensa">Imprensa <span class="fm-subtab-count">${doc.imprensa_historica.length}</span></button>` : ""}
          ${doc.setores?.length ? `<button type="button" class="fm-subtab-btn" data-enredo-scroll="sec-setores">Setores <span class="fm-subtab-count">${doc.setores.length}</span></button>` : ""}
          ${hasAvenidaTab ? `<button type="button" class="fm-subtab-btn" data-enredo-scroll="sec-avenida">Avenida</button>` : ""}
          ${doc.legado_destaques?.length ? `<button type="button" class="fm-subtab-btn" data-enredo-scroll="sec-legado">Legado</button>` : ""}
          <button type="button" class="fm-subtab-btn" data-enredo-scroll="sec-raiox">Raio-X</button>
          <button type="button" class="fm-subtab-btn" data-enredo-scroll="sec-glossario">Glossário</button>
          <button type="button" class="fm-subtab-btn" data-enredo-scroll="sec-ficha">Ficha</button>
        </nav>`
      : `<nav class="fm-subtabs enredo-subtabs" aria-label="Seções do enredo">
          <button type="button" class="fm-subtab-btn active" data-enredo-scroll="sec-letra">Letra${autoAnnCount ? ` <span class="fm-subtab-count">${autoAnnCount}</span>` : ""}</button>
          <button type="button" class="fm-subtab-btn" data-enredo-scroll="sec-raiox">Raio-X</button>
          ${autoAnnCount ? `<button type="button" class="fm-subtab-btn" data-enredo-scroll="sec-glossario">Glossário <span class="fm-subtab-count">${autoAnnCount}</span></button>` : ""}
          <button type="button" class="fm-subtab-btn" data-enredo-scroll="sec-ficha">Ficha</button>
        </nav>`;

    const lyricsHtml = renderLyricSections(activeDoc, rec);

    let mainWorkspaceHtml = "";
    if (isLoadingChunk) {
      mainWorkspaceHtml = `
        <section id="sec-letra" class="data-panel pad-panel mb-section enredo-loading-panel">
          <p class="enredo-loading-msg">Carregando dossiê completo, letra e notas de contexto (${rec.year})…</p>
        </section>
        ${renderAutoRaioXHtml(rec, null, helpers)}
        ${renderMediaSectionHtml(null, rec)}
        ${renderEraContextHtml(rec)}
        ${renderFichaSection(null, rec, helpers)}
        ${renderContinuousNavHtml(rec, schoolObj)}
      `;
    } else if (doc) {
      const annotationCount = Array.isArray(doc.anotacoes) ? doc.anotacoes.length : 0;
      const cardInner = renderAnnotationCardInner(enrState.activeAnnId, doc, rec);
      mainWorkspaceHtml = `
        <section id="sec-letra" class="enredo-lyrics-shell mb-section${enrState.showHighlights ? "" : " hide-highlights"}" style="--club-primary:${theme.primary};--club-secondary:${theme.secondary};--club-accent:${theme.accent};--club-text-on:${theme.textOnPrimary || "#ffffff"};">
          <div class="enredo-lyrics-toolbar">
            <div class="enredo-toolbar-title">
              <h2>Letra Oficial</h2>
              <span class="pct-sub" style="margin-left:0;">${annotationCount
                ? `Clique nos trechos destacados para ler o contexto (${annotationCount} notas)`
                : "Letra do acervo · sem notas por verso"}</span>
            </div>
            <div class="enredo-toolbar-actions">
              ${annotationCount ? `
                <button type="button" class="btn-secondary" id="btnToggleHighlights" aria-pressed="${enrState.showHighlights}">${enrState.showHighlights ? "Ocultar destaques" : "Exibir destaques"}</button>
                <button type="button" class="btn-secondary" id="btnTourPrev">← Nota anterior</button>
                <button type="button" class="btn-primary" id="btnTourNext">Próxima nota →</button>
              ` : ""}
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
        ${renderMediaSectionHtml(doc, rec)}
        ${renderEraContextHtml(rec)}
        ${renderContinuousNavHtml(rec, schoolObj)}
      `;
    } else if (autoDoc && autoDoc.anotacoes.length > 0) {
      const ed = getEditorial();
      const autoGlossItems = [];
      const seenG = new Set();
      for (const a of autoDoc.anotacoes) {
        if (a.glossario_id && !seenG.has(a.glossario_id) && ed?.glossario?.[a.glossario_id]) {
          seenG.add(a.glossario_id);
          autoGlossItems.push({ gid: a.glossario_id, entry: ed.glossario[a.glossario_id], annId: a.id });
        }
      }
      const autoGlossSection = autoGlossItems.length
        ? `<section id="sec-glossario" class="data-panel pad-panel mb-section enredo-section">
            <h2>Glossário deste Enredo (${autoGlossItems.length})</h2>
            <p class="panel-desc" style="margin-bottom:14px;">Termos identificados automaticamente no glossário do <em>passarela.</em> — clique para saltar ao verso.</p>
            <div class="enredo-gloss-grid">
              ${autoGlossItems.map(({ entry, annId }) => `<article class="enredo-gloss-card">
                <div class="enredo-gloss-top">
                  <h3>${api.escapeHtml(entry.termo)}</h3>
                  <span class="badge badge-grupo">${api.escapeHtml(entry.origem)}</span>
                </div>
                <p>${api.escapeHtml(entry.definicao || entry.resumo)}</p>
                <div class="enredo-gloss-foot">
                  <button type="button" class="btn-link" data-ann-jump="${api.escapeHtml(annId)}">Ver no verso →</button>
                </div>
              </article>`).join("")}
            </div>
          </section>`
        : "";
      const cardInner = renderAnnotationCardInner(enrState.activeAnnId, autoDoc, rec);
      mainWorkspaceHtml = `
        <section id="sec-letra" class="enredo-lyrics-shell mb-section${enrState.showHighlights ? "" : " hide-highlights"}" style="--club-primary:${theme.primary};--club-secondary:${theme.secondary};--club-accent:${theme.accent};--club-text-on:${theme.textOnPrimary || "#ffffff"};">
          <div class="enredo-lyrics-toolbar">
            <div class="enredo-toolbar-title">
              <h2>Letra Oficial</h2>
              <span class="pct-sub" style="margin-left:0;">Auto-glossário ativo: ${autoDoc.anotacoes.length} termo(s) destacado(s) — clique para ver o significado</span>
            </div>
            <div class="enredo-toolbar-actions">
              <button type="button" class="btn-secondary" id="btnToggleHighlights" aria-pressed="${enrState.showHighlights}">${enrState.showHighlights ? "Ocultar destaques" : "Exibir destaques"}</button>
              <button type="button" class="btn-secondary" id="btnTourPrev">← Termo anterior</button>
              <button type="button" class="btn-primary" id="btnTourNext">Próximo termo →</button>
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
        ${renderAutoRaioXHtml(rec, autoDoc, helpers)}
        ${autoGlossSection}
        ${renderMediaSectionHtml(null, rec)}
        ${renderEraContextHtml(rec)}
        ${renderFichaSection(null, rec, helpers)}
        ${renderContinuousNavHtml(rec, schoolObj)}
      `;
    } else {
      mainWorkspaceHtml = `
        <section id="sec-letra" class="data-panel pad-panel mb-section">
          <div class="enredo-base-banner">
            <strong>Ficha do Acervo (${rec.year})</strong>
            <p>Letra oficial, classificação temática e dados técnicos deste desfile no acervo completo do <em>passarela.</em></p>
          </div>
          <h2 style="margin-top:16px;">Letra Oficial</h2>
          ${lyricsHtml}
        </section>
        ${renderAutoRaioXHtml(rec, null, helpers)}
        ${renderMediaSectionHtml(null, rec)}
        ${renderEraContextHtml(rec)}
        ${renderFichaSection(null, rec, helpers)}
        ${renderContinuousNavHtml(rec, schoolObj)}
      `;
    }

    const backLabel = navInfo?.returnTabLabel ? `← Voltar para ${navInfo.returnTabLabel}` : "← Voltar";
    const enredoPath = `/enredo/${encodeURIComponent(rec.id)}`;
    const eraInfo = getCarnivalEra(rec.year);
    const temPillsHtml = temInfo
      ? `<div class="enredo-hero-badges">
          <span class="enredo-era-pill" title="${api.escapeHtml(eraInfo.palco)}">${api.escapeHtml(eraInfo.label)} (${api.escapeHtml(eraInfo.periodo)})</span>
          <button type="button" class="enredo-tem-pill" data-goto-tematica-tema="${api.escapeHtml(temInfo.tema_principal)}" title="Ver todos os enredos deste tema">${api.escapeHtml(temInfo.tema_principal)}</button>
          <button type="button" class="enredo-tem-pill is-layer" data-goto-tematica-camada="${api.escapeHtml(temInfo.camada_religiosa)}" title="Ver enredos nesta camada religiosa">${api.escapeHtml(temInfo.camada_religiosa)}</button>
        </div>`
      : `<div class="enredo-hero-badges">
          <span class="enredo-era-pill" title="${api.escapeHtml(eraInfo.palco)}">${api.escapeHtml(eraInfo.label)} (${api.escapeHtml(eraInfo.periodo)})</span>
        </div>`;

    return `
      <div class="fm-breadcrumb-bar enredo-breadcrumb-bar">
        <div class="enredo-breadcrumb-trail">
          ${navInfo?.canGoBack ? `<button type="button" class="btn-secondary btn-sm" id="btnProfileBack">${api.escapeHtml(backLabel)}</button>` : ""}
          <nav class="enredo-crumb-nav" aria-label="Caminho de navegação">
            <button type="button" class="enredo-crumb-link" id="btnProfileHome">Escolas</button>
            <span class="enredo-crumb-sep" aria-hidden="true">/</span>
            <button type="button" class="enredo-crumb-link" data-open-school="${api.escapeHtml(rec.school_slug)}">${api.escapeHtml(rec.school)}</button>
            <span class="enredo-crumb-sep" aria-hidden="true">/</span>
            <button type="button" class="enredo-crumb-link" data-open-season="${rec.year}">Carnaval ${rec.year}</button>
          </nav>
        </div>
        <div style="display:flex;gap:8px;flex-wrap:wrap;align-items:center;">
          ${rec.audio_url ? `<button type="button" class="btn-primary btn-sm" data-play-samba="${api.escapeHtml(rec.id)}">▶ Ouvir samba</button>` : ""}
          <button type="button" class="btn-secondary btn-sm" data-card-enredo="${api.escapeHtml(rec.id)}">Gerar card PNG</button>
          <button type="button" class="btn-secondary btn-sm btn-copy-link" data-copy-link="${api.escapeHtml(enredoPath)}">Copiar link</button>
          <button type="button" class="btn-secondary btn-sm" data-report-error data-report-type="Enredo" data-report-title="${api.escapeHtml(`${rec.enredo} (${rec.school}, ${rec.year})`)}" data-report-path="${api.escapeHtml(enredoPath)}">Reportar erro</button>
          ${rec.sinopse_url ? `<a class="btn-secondary btn-sm" style="text-decoration:none;" href="${api.escapeHtml(rec.sinopse_url)}" target="_blank" rel="noopener noreferrer">Sinopse Oficial ↗</a>` : ""}
        </div>
      </div>

      <section class="fm-hero enredo-hero${hasHistoric ? " is-historic" : ""}" style="--club-primary:${theme.primary};--club-secondary:${theme.secondary};--club-accent:${theme.accent};">
        <div class="fm-hero-stripe"></div>

        <div class="enredo-school-parent-bar">
          <div class="enredo-school-parent-left">
            <button type="button" class="enredo-school-parent-crest" data-open-school="${api.escapeHtml(rec.school_slug)}" aria-label="Abrir perfil de ${api.escapeHtml(rec.school)}">
              ${helpers.renderClubCrestSvg(theme, 44, rec.school_slug, rec.school)}
            </button>
            <div class="enredo-school-parent-info">
              <button type="button" class="enredo-school-parent-name" data-open-school="${api.escapeHtml(rec.school_slug)}">${api.escapeHtml(rec.school)}</button>
              <div class="hero-meta-line enredo-school-parent-meta">${metaParts.join(' <span aria-hidden="true">·</span> ')}</div>
            </div>
          </div>
          <button type="button" class="enredo-school-parent-link" data-open-school="${api.escapeHtml(rec.school_slug)}">Ver perfil da escola →</button>
        </div>

        <div class="enredo-subarea-body">
          <div class="enredo-subarea-kicker">Enredo do Carnaval ${rec.year}</div>
          <h2 class="enredo-hero-title">${api.escapeHtml(rec.enredo)}</h2>
          ${(doc?.subtitulo_editorial || meta?.subtitulo_editorial) ? `<p class="enredo-hero-subtitle">${api.escapeHtml(doc?.subtitulo_editorial || meta?.subtitulo_editorial)}</p>` : ""}
          ${temPillsHtml}

          <dl class="enredo-credits-list">
            ${rec.carnavalesco ? `<div class="enredo-credit-row"><dt>Carnavalesco</dt><dd>${helpers.makePersonChipsFromRaw(rec.carnavalesco)}</dd></div>` : ""}
            ${compRaw ? `<div class="enredo-credit-row"><dt>Compositores</dt><dd>${helpers.makePersonChipsFromRaw(compRaw)}</dd></div>` : ""}
            ${rec.interprete ? `<div class="enredo-credit-row"><dt>Intérprete</dt><dd>${helpers.makePersonChipsFromRaw(rec.interprete)}</dd></div>` : ""}
          </dl>
          ${audioHtml}
        </div>
        ${subTabsHtml}
      </section>

      ${mainWorkspaceHtml}

      ${renderRelatedEnredosHtml(rec, helpers)}

      <div id="enredoMobileBackdrop" class="enredo-mobile-backdrop hidden" aria-hidden="true"></div>
      <div id="enredoMobileSheet" class="enredo-mobile-sheet hidden" role="dialog" aria-modal="true" aria-label="Anotação do verso">
        <div id="enredoMobileSheetBody"></div>
      </div>

      <div id="enredoLightbox" class="enredo-lightbox hidden" role="dialog" aria-modal="true" aria-label="Visualização ampliada">
        <div class="enredo-lightbox-backdrop" data-lightbox-close></div>
        <div class="enredo-lightbox-dialog">
          <button type="button" class="enredo-lightbox-close" data-lightbox-close aria-label="Fechar imagem">×</button>
          <button type="button" class="enredo-lightbox-nav is-prev" data-lightbox-step="-1" aria-label="Imagem anterior">‹</button>
          <button type="button" class="enredo-lightbox-nav is-next" data-lightbox-step="1" aria-label="Próxima imagem">›</button>
          <figure class="enredo-lightbox-figure">
            <img id="enredoLightboxImg" class="enredo-lightbox-img" src="" alt="">
            <figcaption id="enredoLightboxCaption" class="enredo-lightbox-caption"></figcaption>
          </figure>
        </div>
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

  function renderLightboxItem(idx) {
    const api = getApi();
    const items = enrState.lightboxItems || [];
    if (!items.length) return;
    const normIdx = ((idx % items.length) + items.length) % items.length;
    enrState.lightboxIdx = normIdx;
    const item = items[normIdx];

    const modal = document.getElementById("enredoLightbox");
    const img = document.getElementById("enredoLightboxImg");
    const cap = document.getElementById("enredoLightboxCaption");
    if (!modal || !img || !cap) return;

    img.src = item.url;
    img.alt = item.titulo || "";
    const meta = [item.credito, item.licenca].filter(Boolean).join(" · ");
    cap.innerHTML = `
      <div class="enredo-lb-top">
        <strong>${api.escapeHtml(item.titulo || "")}</strong>
        <span class="enredo-lb-counter">${normIdx + 1} / ${items.length}</span>
      </div>
      ${item.legenda ? `<p>${api.escapeHtml(item.legenda)}</p>` : ""}
      <div class="enredo-lb-foot">
        <span>${api.escapeHtml(meta)}</span>
        ${item.fonte_url ? `<a href="${api.escapeHtml(item.fonte_url)}" target="_blank" rel="noopener noreferrer">Abrir fonte original ↗</a>` : ""}
      </div>
    `;
    modal.classList.remove("hidden");
  }

  function closeLightbox() {
    enrState.lightboxIdx = -1;
    const modal = document.getElementById("enredoLightbox");
    if (modal) modal.classList.add("hidden");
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
          return;
        }

        const temTemaBtn = e.target.closest("[data-goto-tematica-tema]");
        if (temTemaBtn) {
          const tema = temTemaBtn.dataset.gotoTematicaTema;
          if (window.SAMBAS_TEMATICA?.applyFiltersFromExternal) {
            window.SAMBAS_TEMATICA.applyFiltersFromExternal({ tema });
          }
          getApi()?.switchTab("enredos");
          window.scrollTo({ top: 0, behavior: "smooth" });
          return;
        }

        const cardEnrBtn = e.target.closest("[data-card-enredo]");
        if (cardEnrBtn && window.SAMBAS_SHARECARD?.downloadEnredoCard) {
          const eid = cardEnrBtn.dataset.cardEnredo;
          const rec = (window.SAMBAS_DB?.sambas || []).find((x) => x.id === eid)
            || (window.FORECAST_2027?.schools || []).find((x) => x.id === eid);
          if (rec) {
            const doc = enrState.cache.get(eid) || getIndexMeta(eid) || null;
            const th = window.SAMBAS_PROFILES?.getSchoolTheme?.(rec.school_slug, rec.school);
            window.SAMBAS_SHARECARD.downloadEnredoCard(rec, doc, th);
          }
          return;
        }

        const temCamadaBtn = e.target.closest("[data-goto-tematica-camada]");
        if (temCamadaBtn) {
          const camada = temCamadaBtn.dataset.gotoTematicaCamada;
          if (window.SAMBAS_TEMATICA?.applyFiltersFromExternal) {
            window.SAMBAS_TEMATICA.applyFiltersFromExternal({ camada });
          }
          getApi()?.switchTab("enredos");
          window.scrollTo({ top: 0, behavior: "smooth" });
          return;
        }

        const ytBtn = e.target.closest("[data-yt-play]");
        if (ytBtn) {
          const ytId = ytBtn.dataset.ytPlay;
          const wrap = ytBtn.closest(".enredo-yt-wrap");
          if (ytId && wrap) {
            wrap.innerHTML = `<iframe class="enredo-yt-iframe" src="https://www.youtube-nocookie.com/embed/${encodeURIComponent(ytId)}?autoplay=1&rel=0" title="Vídeo do enredo" frameborder="0" allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture" allowfullscreen></iframe>`;
          }
          return;
        }

        const lbOpen = e.target.closest("[data-lightbox-open]");
        if (lbOpen) {
          const idx = Number(lbOpen.dataset.lightboxOpen);
          if (!Number.isNaN(idx)) renderLightboxItem(idx);
          return;
        }

        const lbStep = e.target.closest("[data-lightbox-step]");
        if (lbStep) {
          const delta = Number(lbStep.dataset.lightboxStep || 1);
          if (enrState.lightboxIdx >= 0) renderLightboxItem(enrState.lightboxIdx + delta);
          return;
        }

        const lbClose = e.target.closest("[data-lightbox-close]");
        if (lbClose) {
          closeLightbox();
          return;
        }
      });

      document.addEventListener("keydown", (e) => {
        if (enrState.lightboxIdx >= 0) {
          if (e.key === "Escape") {
            closeLightbox();
            return;
          }
          if (e.key === "ArrowLeft") {
            renderLightboxItem(enrState.lightboxIdx - 1);
            return;
          }
          if (e.key === "ArrowRight") {
            renderLightboxItem(enrState.lightboxIdx + 1);
            return;
          }
        }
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
