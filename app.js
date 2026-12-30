(() => {
  "use strict";

  const DEFAULT_STOPWORDS = [
    "a", "à", "ao", "aos", "as", "às", "com", "como", "da", "das", "de", "dela",
    "dele", "deles", "delas", "do", "dos", "e", "é", "em", "entre", "era",
    "essa", "esse", "esta", "este", "eu", "foi", "há", "já", "lá", "lhe", "lhes",
    "mais", "mas", "me", "meu", "meus", "minha", "minhas", "na", "nas", "nem",
    "no", "nos", "nós", "nossa", "nosso", "nossos", "nossas", "num", "numa",
    "o", "os", "ou", "para", "pela", "pelas", "pelo", "pelos", "por", "pra",
    "pro", "que", "quem", "se", "sem", "ser", "seu", "seus", "só", "sob", "sobre",
    "sou", "sua", "suas", "são", "também", "te", "tem", "ter", "teu", "teus",
    "ti", "tua", "tuas", "tudo", "um", "uma", "umas", "uns", "vai", "vem", "você",
    "até", "cá", "dá", "dão", "ele", "eles", "ela", "elas", "essas", "esses",
    "isso", "isto", "aquele", "aquela", "aqueles", "aquelas", "aquilo",
    "muito", "muita", "muitos", "muitas", "onde", "quando", "quanto", "quanta",
    "qual", "quais", "porque", "pois", "então", "assim", "aqui", "ali", "aí",
    "ainda", "sempre", "nunca", "tão", "todo", "toda", "todos", "todas", "outro",
    "outra", "outros", "outras", "mesmo", "mesma", "mesmos", "mesmas", "cada",
    "vos", "vós", "vosso", "vossa", "fui", "fomos", "foram", "eram", "somos",
    "está", "estão", "estava", "estive", "esteve", "havia", "tenho", "temos",
    "têm", "tinha", "tive", "teve", "faz", "fez", "vou", "vamos", "vão", "ia",
    "iam", "pode", "pôde", "podem", "quer", "quero", "querem", "bem", "mal",
    "sim", "não", "seja", "sejam", "fosse", "fossem", "for", "forem", "nuns",
    "numas", "dum", "duma", "co", "pros", "pras"
  ];

  const SCHOOL_IDENTITY_WORDS = new Set([
    "mangueira", "portela", "salgueiro", "beija", "flor", "nilópolis", "viradouro",
    "imperatriz", "leopoldinense", "mocidade", "padre", "miguel", "vila", "isabel",
    "tijuca", "tuiuti", "grande", "rio", "caxias", "estácio", "império", "serrano",
    "madureira", "serrinha", "ilha", "governador", "porto", "pedra", "gonçalo",
    "clemente", "cubango", "niterói", "maricá", "bangu", "jacarezinho", "jacarepaguá",
    "renascer", "arranco", "caprichosos", "pilares", "tradição", "rocinha", "lucas",
    "inocentes", "belford", "roxo", "ponte", "acari", "vigário", "botafogo", "ramos",
    "oswaldo", "cruz", "santa", "tatuapé", "coroado", "vizinha", "faladeira", "lins"
  ]);

  const GENERIC_SCHOOL_WORDS = new Set([
    "unidos", "academicos", "escola", "samba", "gremio", "recreativo", "cultural",
    "associacao", "bloco", "independente", "independentes", "uniao", "imperio",
    "mocidade", "estacao", "primeira", "paraiso", "grande", "alegria", "favorita",
    "novo", "nova", "vila", "parque", "jardim", "morro", "rio", "janeiro",
    "nossa", "senhora", "sao", "santa", "santo", "pai", "filhos", "flor",
    "verde", "rosa", "azul", "branco", "ouro", "prata", "real", "imperial"
  ]);

  const BAYES_M = 15;
  const MARKER_PAREN_RE = /\(\s*(?:bis|2x|3x|4x|refr[aã]o|coro|repete(?:\s+\d+x)?)\s*\)|\[\s*(?:bis|2x|3x|4x|refr[aã]o|coro|repete(?:\s+\d+x)?)\s*\]/gi;
  const MARKER_TAIL_RE = /\)\s*bis\b|\bbis\s*$/gim;
  const WORD_RE = /[a-zà-öø-ÿ]+/gi;

  const state = {
    palavrasSub: "freq",
    sambas: [],
    meta: null,
    filtered: [],
    school: "",
    decade: "",
    year: "",
    grupo: "",
    resultado: "",
    useStopwords: true,
    stripMarkers: true,
    stripAccents: false,
    minLen: 2,
    stopwords: new Set(DEFAULT_STOPWORDS),
    wordsArr: [],
    wordMap: new Map(),
    totalTokens: 0,
    hapaxCount: 0,
    rankMinDocs: 15,
    rankEffectiveMinDocs: 15,
    rankSortCriterion: "bayes_score",
    rankHideSchools: false,
    rankTopLimit: 25,
    rankHotSearch: "",
    rankColdSearch: "",
    rankingEligible: [],
    rankingSummary: null,
    activeTab: "inicio",
    mostLimit: 50,
    mostSort: "count",
    mostSearch: "",
    leastMode: "eq1",
    leastSort: "asc_az",
    leastSearch: "",
    leastPage: 1,
    leastPageSize: 50,
    lyricsSearch: "",
    lyricsSort: "year_desc",
    lyricsPage: 1,
    lyricsPageSize: 30,
    expandedSambaId: null,
    drawerWord: null,
    drawerFilter: "",
    drawerLimit: 30,
    lyricsLoaded: false,
    lyricsPromise: null,
    lyricsMap: null,
    lyricsUrl: "/data/sambas_letras.json?v=20261217f",
    circuit: "rj",
    dbLoaded: false,
    dbPromise: null,
  };

  const $ = (id) => document.getElementById(id);

  function escapeHtml(str) {
    return String(str == null ? "" : str)
      .replace(/&/g, "&amp;")
      .replace(/</g, "&lt;")
      .replace(/>/g, "&gt;")
      .replace(/"/g, "&quot;")
      .replace(/'/g, "&#39;");
  }

  function removeDiacritics(str) {
    return String(str || "").normalize("NFD").replace(/[\u0300-\u036f]/g, "");
  }

  function formatNum(n) {
    return Number(n || 0).toLocaleString("pt-BR");
  }

  function formatDec(n, digits = 1) {
    return Number(n || 0).toFixed(digits).replace(".", ",");
  }

  function normalizeWordKey(raw) {
    let w = String(raw || "").normalize("NFC").toLowerCase();
    if (state.stripAccents) {
      w = removeDiacritics(w);
    }
    return w;
  }

  function getActiveStopwordSet() {
    if (!state.stripAccents) return state.stopwords;
    const s = new Set();
    for (const w of state.stopwords) s.add(removeDiacritics(w));
    return s;
  }

  function getSchoolIdentityTokens(schoolName) {
    const rawTokens = removeDiacritics((schoolName || "").toLowerCase()).match(/[a-z]+/g) || [];
    const tokens = rawTokens.filter((t) => t.length >= 4 && !GENERIC_SCHOOL_WORDS.has(t));
    if (!tokens.length) {
      return rawTokens.filter((t) => t.length >= 4);
    }
    return tokens;
  }

  function tokenizeText(lyric, customUseStopwords = state.useStopwords, customMinLen = state.minLen) {
    let text = lyric || "";
    if (state.stripMarkers) {
      text = text.replace(MARKER_PAREN_RE, " ").replace(MARKER_TAIL_RE, " ");
    }
    text = text.normalize("NFC").toLowerCase();
    const matches = text.match(WORD_RE) || [];
    const activeStops = customUseStopwords ? getActiveStopwordSet() : null;
    const out = [];
    for (let i = 0; i < matches.length; i++) {
      let w = matches[i];
      if (state.stripAccents) w = removeDiacritics(w);
      if (w.length < customMinLen) continue;
      if (activeStops && activeStops.has(w)) continue;
      out.push(w);
    }
    return out;
  }

  function loadScriptAsync(src) {
    return new Promise((resolve, reject) => {
      const s = document.createElement("script");
      s.src = src;
      s.async = true;
      s.onload = () => resolve(true);
      s.onerror = () => reject(new Error(`Falha ao carregar ${src}`));
      document.head.appendChild(s);
    });
  }

  function hydrateMainDb() {
    const db = window.SAMBAS_DB;
    if (!db || !Array.isArray(db.sambas)) return false;
    state.meta = db.meta;
    state.sambas = db.sambas;
    for (const s of state.sambas) {
      if (!s._schoolTokens) s._schoolTokens = getSchoolIdentityTokens(s.school);
    }
    state.uniqueSchoolsCount =
      new Set(state.sambas.map((s) => s.school_slug || s.school)).size || db.meta?.total_schools || 175;
    state.dbLoaded = true;
    populateSelects();
    applyFiltersAndRecompute();
    return true;
  }

  function ensureMainDbLoaded() {
    if (state.dbLoaded) return Promise.resolve(true);
    if (window.SAMBAS_DB?.sambas && window.ENREDOS_EDITORIAL?.index) {
      hydrateMainDb();
      return Promise.resolve(true);
    }
    if (state.dbPromise) return state.dbPromise;
    const tasks = [];
    if (!window.SAMBAS_DB?.sambas) {
      tasks.push(loadScriptAsync("/data/sambas.js?v=20261227a"));
    }
    if (!window.ENREDOS_EDITORIAL?.index) {
      tasks.push(loadScriptAsync("/data/enredos_index.js?v=20261227a"));
    }
    state.dbPromise = Promise.all(tasks)
      .then(() => {
        const ok = hydrateMainDb();
        if (!ok) {
          const banner = $("loadErrorBanner");
          if (banner) {
            banner.textContent = "Erro: não foi possível carregar data/sambas.js.";
            banner.classList.remove("hidden");
          }
        }
        return ok;
      })
      .catch((err) => {
        state.dbPromise = null;
        console.warn("Falha ao carregar acervo principal:", err);
        return false;
      });
    return state.dbPromise;
  }

  function showDbLoading(tabId) {
    const el = $(`tab-${tabId}`);
    if (!el) return;
    const isSp = window.PASSARELA_CIRCUITS?.getActive?.() === "sp";
    el.innerHTML = `<div class="data-panel pad-panel db-loading-card" role="status" aria-live="polite">
      <span class="db-spinner" aria-hidden="true"></span>
      <div>
        <strong>Carregando acervo histórico (${isSp ? "1949–2027" : "1932–2026"})…</strong>
        <p class="panel-desc" style="margin:2px 0 0;">${isSp ? "5.101 desfiles, notas por quesito e letras." : "2.833 sambas, notas por quesito e fichas técnicas."}</p>
      </div>
    </div>`;
  }

  function initData() {
    if (window.SAMBAS_DB?.sambas) {
      hydrateMainDb();
      return true;
    }
    state.meta = {
      total_sambas: 2833,
      total_schools: 175,
      min_year: 1932,
      max_year: 2026,
      ranked_sambas: 2753,
    };
    state.uniqueSchoolsCount = 175;
    return true;
  }

  function populateSelects() {
    const schoolCounts = new Map();
    const decCounts = new Map();
    const grpCounts = new Map();

    for (const s of state.sambas) {
      schoolCounts.set(s.school, (schoolCounts.get(s.school) || 0) + 1);
      decCounts.set(s.decade, (decCounts.get(s.decade) || 0) + 1);
      grpCounts.set(s.grupo, (grpCounts.get(s.grupo) || 0) + 1);
    }

    const schoolSel = $("filterSchool");
    schoolSel.innerHTML = '<option value="">Todas as escolas</option>';
    const schools = Array.from(schoolCounts.keys()).sort((a, b) => a.localeCompare(b, "pt-BR"));
    for (const sc of schools) {
      const opt = document.createElement("option");
      opt.value = sc;
      opt.textContent = `${sc} (${schoolCounts.get(sc)})`;
      schoolSel.appendChild(opt);
    }

    const decSel = $("filterDecade");
    decSel.innerHTML = '<option value="">Todas</option>';
    const decades = Array.from(decCounts.keys()).sort((a, b) => a - b);
    for (const d of decades) {
      const opt = document.createElement("option");
      opt.value = String(d);
      opt.textContent = `${d}s (${decCounts.get(d)})`;
      decSel.appendChild(opt);
    }

    const grpSel = $("filterGrupo");
    grpSel.innerHTML = '<option value="">Todos os grupos</option>';
    const grpOrder = [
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
    const usedGrps = new Set();
    for (const g of grpOrder) {
      if (!grpCounts.has(g)) continue;
      usedGrps.add(g);
      const opt = document.createElement("option");
      opt.value = g;
      opt.textContent = `${g} (${grpCounts.get(g)})`;
      grpSel.appendChild(opt);
    }
    for (const g of Array.from(grpCounts.keys()).sort((a, b) => a.localeCompare(b, "pt-BR"))) {
      if (usedGrps.has(g)) continue;
      const opt = document.createElement("option");
      opt.value = g;
      opt.textContent = `${g} (${grpCounts.get(g)})`;
      grpSel.appendChild(opt);
    }

    refreshYearSelect();
  }

  function ensureLyricsLoaded() {
    if (state.lyricsLoaded) return Promise.resolve(true);
    if (state.lyricsPromise) return state.lyricsPromise;
    const url = state.lyricsUrl || "/data/sambas_letras.json?v=20261217f";
    state.lyricsPromise = fetch(url)
      .then((res) => {
        if (!res.ok) throw new Error(`HTTP ${res.status}`);
        return res.json();
      })
      .then((map) => {
        if (map && typeof map === "object") {
          state.lyricsMap = map;
          for (const s of state.sambas) {
            if (!s.letra && s.id && map[s.id]) {
              s.letra = map[s.id];
            }
          }
        }
        state.lyricsLoaded = true;
        applyFiltersAndRecompute();
        return true;
      })
      .catch((err) => {
        state.lyricsPromise = null;
        console.warn("Falha ao carregar letras:", url, err);
        return false;
      });
    return state.lyricsPromise;
  }

  function rehydrateForCircuit(opts = {}) {
    state.circuit = opts.circuit || "rj";
    state.lyricsUrl = opts.lyricsUrl || "/data/sambas_letras.json?v=20261217f";
    state.school = "";
    state.decade = "";
    state.year = "";
    state.grupo = "";
    state.resultado = "";
    state.expandedSambaId = null;
    state.drawerWord = null;
    if ($("wordDrawer") && !$("wordDrawer").classList.contains("hidden")) {
      closeWordDrawer();
    }
    if (opts.lyricsMap) {
      state.lyricsMap = opts.lyricsMap;
      state.lyricsLoaded = true;
      state.lyricsPromise = null;
    } else {
      state.lyricsMap = null;
      state.lyricsLoaded = false;
      state.lyricsPromise = null;
    }
    if (opts.db && Array.isArray(opts.db.sambas)) {
      state.dbLoaded = true;
      hydrateMainDb();
      if (state.lyricsMap) {
        for (const s of state.sambas) {
          if (!s.letra && s.id && state.lyricsMap[s.id]) {
            s.letra = state.lyricsMap[s.id];
          }
        }
      }
      applyFiltersAndRecompute();
    }
  }

  function refreshYearSelect() {
    const yrSel = $("filterYear");
    const prev = state.year;
    const decFilter = state.decade ? Number(state.decade) : null;
    const yearCounts = new Map();

    for (const s of state.sambas) {
      if (state.school && s.school !== state.school) continue;
      if (decFilter !== null && s.decade !== decFilter) continue;
      yearCounts.set(s.year, (yearCounts.get(s.year) || 0) + 1);
    }

    const years = Array.from(yearCounts.keys()).sort((a, b) => b - a);
    yrSel.innerHTML = '<option value="">Todos</option>';
    for (const y of years) {
      const opt = document.createElement("option");
      opt.value = String(y);
      opt.textContent = `${y} (${yearCounts.get(y)})`;
      yrSel.appendChild(opt);
    }
    if (prev && yearCounts.has(Number(prev))) {
      yrSel.value = prev;
    } else if (prev) {
      state.year = "";
      yrSel.value = "";
    }
  }

  function matchesResultadoFilter(s, mode) {
    if (!mode) return true;
    if (mode === "ranked") return s.rank_score != null;
    if (mode === "campea") return Boolean(s.is_campea);
    if (mode === "podio") return Boolean(s.is_podio);
    if (mode === "tophalf") return s.rank_score != null && s.rank_score >= 50;
    if (mode === "bottom") return Boolean(s.is_bottom);
    return true;
  }

  function applyFiltersAndRecompute() {
    const decFilter = state.decade ? Number(state.decade) : null;
    const yrFilter = state.year ? Number(state.year) : null;

    state.filtered = state.sambas.filter((s) => {
      if (state.school && s.school !== state.school) return false;
      if (decFilter !== null && s.decade !== decFilter) return false;
      if (yrFilter !== null && s.year !== yrFilter) return false;
      if (state.grupo && s.grupo !== state.grupo) return false;
      if (!matchesResultadoFilter(s, state.resultado)) return false;
      return true;
    });

    const isOverall = !state.school && !state.decade && !state.year && !state.grupo && !state.resultado;
    $("btnOverall").classList.toggle("active", isOverall);

    const resLabels = {
      campea: "Campeãs (1º)",
      podio: "Pódio (Top 3)",
      tophalf: "Metade superior",
      bottom: "Parte de baixo",
      ranked: "Com colocação oficial",
    };

    const parts = [];
    if (state.school) parts.push(state.school);
    if (state.decade) parts.push(`Década ${state.decade}s`);
    if (state.year) parts.push(`Ano ${state.year}`);
    if (state.grupo) parts.push(state.grupo);
    if (state.resultado) parts.push(resLabels[state.resultado] || state.resultado);
    const minY = state.meta?.min_year || 1932;
    const maxY = state.meta?.max_year || 2026;
    $("activeSliceBadge").innerHTML = isOverall
      ? `Recorte ativo: <strong>Overall (${minY}–${maxY})</strong>`
      : `Recorte ativo: <strong>${escapeHtml(parts.join(" · "))}</strong>`;

    if (!state.lyricsLoaded) {
      state.wordsArr = [];
      state.wordMap = new Map();
      state.totalTokens = 0;
      state.hapaxCount = 0;
      if (state.activeTab === "palavras") {
        ensureLyricsLoaded();
      }
      renderActiveTab();
      return;
    }

    const map = new Map();
    let totalTokens = 0;
    const schoolsSet = new Set();

    let rankedDocs = 0;
    let totalRankScore = 0;
    let totalWins = 0;
    let totalPods = 0;

    for (let idx = 0; idx < state.filtered.length; idx++) {
      const s = state.filtered[idx];
      schoolsSet.add(s.school);
      const tokens = tokenizeText(s.letra);
      totalTokens += tokens.length;

      const isRanked = s.rank_score != null;
      if (isRanked) {
        rankedDocs += 1;
        totalRankScore += s.rank_score;
        if (s.is_campea) totalWins += 1;
        if (s.is_podio) totalPods += 1;
      }

      const seenInSamba = new Set();
      for (let t = 0; t < tokens.length; t++) {
        const w = tokens[t];
        let entry = map.get(w);
        if (!entry) {
          entry = {
            word: w,
            count: 0,
            docs: 0,
            indices: [],
            firstIdx: idx,
            rankedDocs: 0,
            sumScore: 0,
            sumPos: 0,
            sumDelta: 0,
            deltaDocs: 0,
            sumNotaSamba: 0,
            notaSambaDocs: 0,
            wins: 0,
            pods: 0,
            bottoms: 0,
          };
          map.set(w, entry);
        }
        entry.count += 1;
        if (!seenInSamba.has(w)) {
          seenInSamba.add(w);
          entry.docs += 1;
          entry.indices.push(idx);
          if (isRanked) {
            entry.rankedDocs += 1;
            entry.sumScore += s.rank_score;
            entry.sumPos += s.posicao;
            if (s.delta_escola != null) {
              entry.sumDelta += s.delta_escola;
              entry.deltaDocs += 1;
            }
            if (s.is_campea) entry.wins += 1;
            if (s.is_podio) entry.pods += 1;
            if (s.is_bottom) entry.bottoms += 1;
          }
          if (s.nota_samba != null) {
            entry.sumNotaSamba += s.nota_samba;
            entry.notaSambaDocs += 1;
          }
        }
      }
    }

    const wordsArr = Array.from(map.values());
    let hapax = 0;
    for (let i = 0; i < wordsArr.length; i++) {
      if (wordsArr[i].count === 1) hapax += 1;
    }

    state.wordsArr = wordsArr;
    state.wordMap = map;
    state.totalTokens = totalTokens;
    state.hapaxCount = hapax;
    state.rankingSummary = {
      rankedDocs,
      baseScore: rankedDocs ? totalRankScore / rankedDocs : 0,
      baseWin: rankedDocs ? totalWins / rankedDocs : 0,
      basePod: rankedDocs ? totalPods / rankedDocs : 0,
      totalWins,
      totalPods,
    };

    $("kpiSambas").textContent = formatNum(state.filtered.length);
    $("kpiSchools").textContent = formatNum(schoolsSet.size);
    $("kpiTokens").textContent = formatNum(totalTokens);
    $("kpiVocab").textContent = formatNum(wordsArr.length);
    $("kpiHapax").textContent = formatNum(hapax);

    state.leastPage = 1;
    state.lyricsPage = 1;
    state.expandedSambaId = null;

    computeRankingStats();
    renderActiveTab();
    updateExactWordFeedback();
  }

  function isSchoolIdentityWord(word) {
    const noAcc = removeDiacritics(word);
    for (const sw of SCHOOL_IDENTITY_WORDS) {
      if (removeDiacritics(sw) === noAcc) return true;
    }
    return false;
  }

  function computeRankingStats() {
    const sum = state.rankingSummary;
    if (!sum || sum.rankedDocs === 0) {
      state.rankingEligible = [];
      state.rankEffectiveMinDocs = state.rankMinDocs;
      return;
    }

    let effMin = state.rankMinDocs;
    let adjusted = false;
    if (sum.rankedDocs < 60) {
      const cap = Math.max(2, Math.floor(sum.rankedDocs * 0.15));
      if (effMin > cap) {
        effMin = cap;
        adjusted = true;
      }
    }
    if (sum.rankedDocs >= 2 && effMin < 2) effMin = 2;
    state.rankEffectiveMinDocs = effMin;

    const noteEl = $("rankEffectiveFloorNote");
    if (noteEl) {
      noteEl.textContent = adjusted
        ? `Piso efetivo: ≥ ${effMin} sambas (ajustado ao recorte de ${sum.rankedDocs} desfiles)`
        : `Piso ativo: ≥ ${effMin} sambas distintos`;
    }

    const baseScore = sum.baseScore;
    const baseWin = sum.baseWin;
    const basePod = sum.basePod;
    const eligible = [];

    for (const w of state.wordsArr) {
      if (w.rankedDocs < effMin) continue;
      if (state.rankHideSchools && isSchoolIdentityWord(w.word)) continue;

      const d = w.rankedDocs;
      const rawScore = w.sumScore / d;
      const bayesScore = (w.sumScore + BAYES_M * baseScore) / (d + BAYES_M);
      const rawWin = w.wins / d;
      const bayesWin = (w.wins + BAYES_M * baseWin) / (d + BAYES_M);
      const rawPod = w.pods / d;
      const bayesPod = (w.pods + BAYES_M * basePod) / (d + BAYES_M);
      const posMedia = w.sumPos / d;
      const lift = baseWin > 0 ? rawWin / baseWin : 1;

      eligible.push({
        word: w.word,
        docs: d,
        count: w.count,
        rawScore,
        bayesScore,
        rawWin,
        bayesWin,
        rawPod,
        bayesPod,
        posMedia,
        wins: w.wins,
        pods: w.pods,
        lift,
      });
    }

    state.rankingEligible = eligible;
  }

  function getMetricVal(item, crit) {
    if (crit === "raw_score") return item.rawScore;
    if (crit === "bayes_win") return item.bayesWin * 100;
    if (crit === "bayes_pod") return item.bayesPod * 100;
    if (crit === "lift") return item.lift;
    return item.bayesScore;
  }

  // ---------------- TAB: FREQUÊNCIA DE PALAVRAS ----------------
  function updateExactWordFeedback() {
    const outEl = $("exactWordResult");
    const inpEl = $("exactWordInput");
    if (!outEl || !inpEl) return;
    const raw = inpEl.value.trim().split(/\s+/)[0] || "";
    if (!raw) {
      outEl.innerHTML = "";
      return;
    }
    const key = normalizeWordKey(raw);
    const entry = state.wordMap.get(key);
    if (entry) {
      let rank = 1;
      for (const w of state.wordsArr) {
        if (w.count > entry.count) rank++;
      }
      const pct = formatDec((entry.docs / (state.filtered.length || 1)) * 100, 1);
      const scoreTxt = entry.rankedDocs
        ? ` · Score médio ${formatDec(entry.sumScore / entry.rankedDocs, 1)}`
        : "";
      outEl.innerHTML = `<strong>"${escapeHtml(entry.word)}"</strong>: ${formatNum(entry.count)} repetições em ${formatNum(entry.docs)} sambas (${pct}% · #${formatNum(rank)})${scoreTxt}. <button type="button" class="btn-link" data-open-word="${escapeHtml(entry.word)}">Abrir ocorrências →</button>`;
      return;
    }
    if (state.useStopwords && getActiveStopwordSet().has(key)) {
      outEl.innerHTML = `<code>${escapeHtml(key)}</code> é um termo gramatical comum (artigo/preposição) filtrado automaticamente na análise lexical.`;
      return;
    }
    if (key.length < state.minLen) {
      outEl.innerHTML = `<code>${escapeHtml(key)}</code> tem menos de ${state.minLen} letras (filtro de tamanho mínimo ativo).`;
      return;
    }
    outEl.innerHTML = `Nenhuma ocorrência encontrada para <strong>"${escapeHtml(raw)}"</strong> no recorte ativo.`;
  }

  function renderMostTable() {
    const tbody = $("mostTableBody");
    if (!tbody) return;
    const q = removeDiacritics(state.mostSearch.trim().toLowerCase());
    let list = state.wordsArr.slice();
    if (q) {
      list = list.filter((w) => removeDiacritics(w.word).includes(q));
    }
    list.sort((a, b) => {
      if (state.mostSort === "docs") return b.docs - a.docs || b.count - a.count || a.word.localeCompare(b.word, "pt-BR");
      return b.count - a.count || b.docs - a.docs || a.word.localeCompare(b.word, "pt-BR");
    });

    const slice = list.slice(0, state.mostLimit);
    if (!slice.length) {
      tbody.innerHTML = '<tr><td colspan="5" class="empty-cell">Nenhuma palavra encontrada neste recorte.</td></tr>';
      return;
    }
    const maxVal = state.mostSort === "docs" ? slice[0].docs : slice[0].count;
    const totalDocs = state.filtered.length || 1;
    tbody.innerHTML = slice
      .map((w, i) => {
        const val = state.mostSort === "docs" ? w.docs : w.count;
        const pctWidth = Math.max(2, Math.round((val / Math.max(1, maxVal)) * 100));
        const pctDocs = formatDec((w.docs / totalDocs) * 100, 1);
        return `<tr data-word="${escapeHtml(w.word)}">
          <td class="col-rank">${i + 1}</td>
          <td><span class="word-chip">${escapeHtml(w.word)}</span></td>
          <td class="col-bar"><div class="bar-track"><div class="bar-fill" style="width:${pctWidth}%"></div></div></td>
          <td class="col-num"><strong>${formatNum(w.count)}</strong></td>
          <td class="col-num">${formatNum(w.docs)}<span class="pct-sub">(${pctDocs}%)</span></td>
        </tr>`;
      })
      .join("");
  }

  function renderLeastTable() {
    const tbody = $("leastTableBody");
    const pag = $("leastPagination");
    if (!tbody || !pag) return;

    const q = removeDiacritics(state.leastSearch.trim().toLowerCase());
    let list = state.wordsArr.filter((w) => {
      if (state.leastMode === "eq1") return w.count === 1;
      if (state.leastMode === "lte2") return w.count <= 2;
      if (state.leastMode === "lte5") return w.count <= 5;
      return true;
    });
    if (q) {
      list = list.filter((w) => removeDiacritics(w.word).includes(q));
    }

    list.sort((a, b) => {
      if (state.leastSort === "asc_za") return a.count - b.count || b.word.localeCompare(a.word, "pt-BR");
      if (state.leastSort === "len_desc") return a.count - b.count || b.word.length - a.word.length || a.word.localeCompare(b.word, "pt-BR");
      return a.count - b.count || a.word.localeCompare(b.word, "pt-BR");
    });

    const total = list.length;
    if (!total) {
      tbody.innerHTML = '<tr><td colspan="5" class="empty-cell">Nenhuma palavra encontrada com este critério.</td></tr>';
      pag.innerHTML = "";
      return;
    }

    const totalPages = Math.max(1, Math.ceil(total / state.leastPageSize));
    if (state.leastPage > totalPages) state.leastPage = totalPages;
    const start = (state.leastPage - 1) * state.leastPageSize;
    const slice = list.slice(start, start + state.leastPageSize);

    tbody.innerHTML = slice
      .map((w, i) => {
        let refTxt = `${formatNum(w.docs)} sambas`;
        if (w.docs === 1 && state.filtered[w.firstIdx]) {
          const s = state.filtered[w.firstIdx];
          refTxt = `${s.year} · ${escapeHtml(s.school)}`;
        }
        return `<tr data-word="${escapeHtml(w.word)}">
          <td class="col-rank">${start + i + 1}</td>
          <td><span class="word-chip">${escapeHtml(w.word)}</span></td>
          <td class="col-num"><strong>${formatNum(w.count)}</strong></td>
          <td class="col-num">${formatNum(w.docs)}</td>
          <td class="rare-ref">${refTxt}</td>
        </tr>`;
      })
      .join("");

    pag.innerHTML = `
      <span>Exibindo <strong>${formatNum(start + 1)}–${formatNum(start + slice.length)}</strong> de <strong>${formatNum(total)}</strong> termos (Pág. ${state.leastPage}/${totalPages})</span>
      <div class="page-btns">
        <button type="button" data-least-page="${state.leastPage - 1}" ${state.leastPage <= 1 ? "disabled" : ""}>Anterior</button>
        <button type="button" data-least-page="${state.leastPage + 1}" ${state.leastPage >= totalPages ? "disabled" : ""}>Próxima</button>
      </div>`;
  }

  // ---------------- TAB: RANKING & VITÓRIAS ----------------
  function renderRankingTab() {
    const ranked = state.filtered.filter((s) => s.rank_score != null);
    const champs = ranked.filter((s) => s.is_campea);
    const pods = ranked.filter((s) => s.is_podio);

    const avgAll = ranked.length
      ? ranked.reduce((acc, s) => acc + (s.word_count || 0), 0) / ranked.length
      : 0;
    const avgChamps = champs.length
      ? champs.reduce((acc, s) => acc + (s.word_count || 0), 0) / champs.length
      : 0;

    if ($("rkKpiRanked")) $("rkKpiRanked").textContent = formatNum(ranked.length);
    if ($("rkKpiChamps")) $("rkKpiChamps").textContent = formatNum(champs.length);
    if ($("rkKpiPods")) $("rkKpiPods").textContent = formatNum(pods.length);
    if ($("rkKpiEligible")) $("rkKpiEligible").textContent = formatNum(state.rankingEligible.length);
    if ($("rkKpiAvgWords")) {
      $("rkKpiAvgWords").textContent = ranked.length
        ? `${Math.round(avgChamps)} × ${Math.round(avgAll)}`
        : "—";
    }

    renderRankingTables(state.rankingEligible);
    renderRankingScatter(state.rankingEligible);
    renderRankingDna(ranked);
  }

  function renderRankingTables(eligible) {
    const hotBody = $("rankHotBody");
    const coldBody = $("rankColdBody");
    if (!hotBody || !coldBody) return;

    if (!eligible || !eligible.length) {
      const msg = '<tr><td colspan="9" class="empty-cell">Poucos desfiles ranqueados neste recorte para aplicar o piso mínimo.</td></tr>';
      hotBody.innerHTML = msg;
      coldBody.innerHTML = msg;
      return;
    }

    const crit = state.rankSortCriterion;
    const qHot = removeDiacritics(state.rankHotSearch.trim().toLowerCase());
    const qCold = removeDiacritics(state.rankColdSearch.trim().toLowerCase());

    let hotList = eligible.slice().sort((a, b) => getMetricVal(b, crit) - getMetricVal(a, crit) || b.docs - a.docs);
    if (qHot) hotList = hotList.filter((w) => removeDiacritics(w.word).includes(qHot));
    hotList = hotList.slice(0, state.rankTopLimit);

    let coldList = eligible.slice().sort((a, b) => getMetricVal(a, crit) - getMetricVal(b, crit) || b.docs - a.docs);
    if (qCold) coldList = coldList.filter((w) => removeDiacritics(w.word).includes(qCold));
    coldList = coldList.slice(0, state.rankTopLimit);

    const rowHtml = (it, i, isHot) => {
      const liftCls = it.lift >= 1.1 ? "lift-pos" : it.lift <= 0.85 ? "lift-neg" : "";
      const scCls = isHot ? "score-hot" : "score-cold";
      const podPct = formatDec(it.rawPod * 100, 0);
      return `<tr data-word="${escapeHtml(it.word)}">
        <td class="col-rank">${i + 1}</td>
        <td><span class="word-chip">${escapeHtml(it.word)}</span></td>
        <td class="col-num">${formatNum(it.docs)}</td>
        <td class="col-num"><span class="score-pill ${scCls}">${formatDec(it.bayesScore, 1)}</span></td>
        <td class="col-num">${formatDec(it.rawScore, 1)}</td>
        <td class="col-num">${formatDec(it.posMedia, 1)}ª</td>
        <td class="col-num">${it.wins}</td>
        <td class="col-num">${podPct}%</td>
        <td class="col-num"><span class="${liftCls}">${formatDec(it.lift, 2)}×</span></td>
      </tr>`;
    };

    hotBody.innerHTML = hotList.length
      ? hotList.map((it, i) => rowHtml(it, i, true)).join("")
      : '<tr><td colspan="9" class="empty-cell">Nenhuma palavra encontrada.</td></tr>';
    coldBody.innerHTML = coldList.length
      ? coldList.map((it, i) => rowHtml(it, i, false)).join("")
      : '<tr><td colspan="9" class="empty-cell">Nenhuma palavra encontrada.</td></tr>';
  }

  function renderRankingScatter(eligible) {
    const wrap = $("rankScatterWrap");
    if (!wrap) return;
    if (!eligible || eligible.length < 3) {
      wrap.innerHTML = '<p class="panel-desc">Dados insuficientes para gerar dispersão neste recorte.</p>';
      return;
    }

    const baseScore = state.rankingSummary?.baseScore ?? 50;
    const W = 820;
    const H = 300;
    const padL = 46;
    const padR = 24;
    const padT = 18;
    const padB = 34;

    const minDocs = Math.max(2, Math.min(...eligible.map((d) => d.docs)));
    const maxDocs = Math.max(minDocs + 1, ...eligible.map((d) => d.docs));
    const logMin = Math.log10(minDocs);
    const logMax = Math.log10(maxDocs);

    const xOf = (docs) => padL + ((Math.log10(docs) - logMin) / Math.max(0.01, logMax - logMin)) * (W - padL - padR);
    const yOf = (score) => padT + ((100 - Math.max(0, Math.min(100, score))) / 100) * (H - padT - padB);
    const baseY = yOf(baseScore);

    // Pick top 160 by docs + extremes so SVG stays crisp and fast
    const byDocs = eligible.slice().sort((a, b) => b.docs - a.docs).slice(0, 120);
    const byHot = eligible.slice().sort((a, b) => b.bayesScore - a.bayesScore).slice(0, 35);
    const byCold = eligible.slice().sort((a, b) => a.bayesScore - b.bayesScore).slice(0, 35);
    const seen = new Set();
    const sample = [];
    for (const list of [byHot, byCold, byDocs]) {
      for (const it of list) {
        if (!seen.has(it.word)) {
          seen.add(it.word);
          sample.push(it);
        }
      }
    }

    const circles = sample
      .map((it) => {
        const cx = xOf(it.docs).toFixed(1);
        const cy = yOf(it.rawScore).toFixed(1);
        const col =
          it.rawScore >= baseScore + 4
            ? "var(--forest)"
            : it.rawScore <= baseScore - 4
              ? "var(--crimson)"
              : "var(--ochre)";
        const r = Math.min(8, Math.max(3.6, 2.8 + Math.log10(it.docs) * 1.6)).toFixed(1);
        return `<circle class="scatter-dot" cx="${cx}" cy="${cy}" r="${r}" fill="${col}" fill-opacity="0.78"
          data-open-word="${escapeHtml(it.word)}"
          data-tip-word="${escapeHtml(it.word)}"
          data-tip-docs="${it.docs}"
          data-tip-raw="${formatDec(it.rawScore, 1)}"
          data-tip-bayes="${formatDec(it.bayesScore, 1)}"
          data-tip-wins="${it.wins}"
          data-tip-lift="${formatDec(it.lift, 2)}"></circle>`;
      })
      .join("");

    // Label top 6 extremes
    const labeled = [...byHot.slice(0, 4), ...byCold.slice(0, 4)];
    const labels = labeled
      .map((it) => {
        const cx = xOf(it.docs);
        const cy = yOf(it.rawScore);
        return `<text x="${(cx + 6).toFixed(1)}" y="${(cy + 3).toFixed(1)}" font-family="Source Sans 3, sans-serif" font-size="11" font-weight="600" fill="var(--ink)" pointer-events="none">${escapeHtml(it.word)}</text>`;
      })
      .join("");

    const yTicks = [0, 25, 50, 75, 100]
      .map((v) => {
        const yy = yOf(v).toFixed(1);
        return `<line x1="${padL}" y1="${yy}" x2="${W - padR}" y2="${yy}" stroke="var(--border)" stroke-width="1"/>
          <text x="${padL - 8}" y="${Number(yy) + 4}" text-anchor="end" font-family="JetBrains Mono, monospace" font-size="10" fill="var(--ink-faint)">${v}</text>`;
      })
      .join("");

    wrap.innerHTML = `<svg viewBox="0 0 ${W} ${H}" width="100%" style="min-width:620px;display:block;" role="img" aria-label="Dispersão entre frequência e score médio">
      ${yTicks}
      <line x1="${padL}" y1="${baseY.toFixed(1)}" x2="${W - padR}" y2="${baseY.toFixed(1)}" stroke="var(--ink-muted)" stroke-width="1.2" stroke-dasharray="4 4"/>
      <text x="${W - padR}" y="${(baseY - 5).toFixed(1)}" text-anchor="end" font-family="Source Sans 3, sans-serif" font-size="10" font-weight="600" fill="var(--ink-muted)">Média do recorte (${formatDec(baseScore, 1)})</text>
      ${circles}
      ${labels}
      <text x="${(padL + W - padR) / 2}" y="${H - 6}" text-anchor="middle" font-family="Source Sans 3, sans-serif" font-size="11" fill="var(--ink-muted)">Nº de sambas distintos (escala log: ${minDocs} → ${maxDocs})</text>
    </svg>`;

    let tip = document.getElementById("scatterTooltip");
    if (!tip) {
      tip = document.createElement("div");
      tip.id = "scatterTooltip";
      tip.className = "scatter-tooltip hidden";
      document.body.appendChild(tip);
    }

    wrap.querySelectorAll(".scatter-dot").forEach((dot) => {
      dot.addEventListener("mouseenter", (e) => {
        tip.innerHTML = `<strong>${escapeHtml(dot.dataset.tipWord)}</strong><br>
          Sambas: ${dot.dataset.tipDocs} · Campeãs: ${dot.dataset.tipWins}<br>
          Score Bruto: ${dot.dataset.tipRaw} · Pond.: ${dot.dataset.tipBayes} · Lift: ${dot.dataset.tipLift}×`;
        tip.classList.remove("hidden");
        tip.style.left = `${Math.min(window.innerWidth - 270, e.clientX + 12)}px`;
        tip.style.top = `${Math.max(10, e.clientY - 58)}px`;
      });
      dot.addEventListener("mousemove", (e) => {
        tip.style.left = `${Math.min(window.innerWidth - 270, e.clientX + 12)}px`;
        tip.style.top = `${Math.max(10, e.clientY - 58)}px`;
      });
      dot.addEventListener("mouseleave", () => {
        tip.classList.add("hidden");
      });
    });
  }

  function renderRankingDna(ranked) {
    const tbody = $("rankDnaBody");
    const chipsWrap = $("rankLiftChips");
    if (!tbody || !chipsWrap) return;

    if (!ranked.length) {
      tbody.innerHTML = '<tr><td colspan="6" class="empty-cell">Sem desfiles ranqueados neste recorte.</td></tr>';
      chipsWrap.innerHTML = "";
      return;
    }

    const bands = [
      { label: "Campeãs (1º lugar)", list: ranked.filter((s) => s.is_campea) },
      { label: "Pódio (2º e 3º)", list: ranked.filter((s) => !s.is_campea && s.is_podio) },
      { label: "Meio de tabela", list: ranked.filter((s) => !s.is_podio && !s.is_bottom) },
      { label: "Parte de baixo (últimas 2)", list: ranked.filter((s) => s.is_bottom) },
    ];

    tbody.innerHTML = bands
      .map((b) => {
        if (!b.list.length) {
          return `<tr><td>${b.label}</td><td class="col-num">0</td><td class="col-num">—</td><td class="col-num">—</td><td class="col-num">—</td><td class="col-num">—</td></tr>`;
        }
        const n = b.list.length;
        const avgWords = b.list.reduce((a, s) => a + (s.word_count || 0), 0) / n;
        const avgVocab = b.list.reduce((a, s) => a + (s.vocab_unico || 0), 0) / n;
        const avgRep = b.list.reduce((a, s) => a + (s.indice_repeticao || 1), 0) / n;
        const autoCit = (b.list.filter((s) => s.auto_citacao).length / n) * 100;
        return `<tr>
          <td><strong>${b.label}</strong></td>
          <td class="col-num">${formatNum(n)}</td>
          <td class="col-num">${formatDec(avgWords, 1)}</td>
          <td class="col-num">${formatDec(avgVocab, 1)}</td>
          <td class="col-num">${formatDec(avgRep, 2)}×</td>
          <td class="col-num">${formatDec(autoCit, 1)}%</td>
        </tr>`;
      })
      .join("");

    const topLift = state.rankingEligible
      .filter((w) => w.wins >= 2)
      .sort((a, b) => b.lift - a.lift || b.wins - a.wins)
      .slice(0, 24);
    chipsWrap.innerHTML = topLift.length
      ? topLift
          .map(
            (w) =>
              `<button type="button" class="word-btn" data-open-word="${escapeHtml(w.word)}">${escapeHtml(w.word)} <span>(${formatDec(w.lift, 2)}× · ${w.wins} tít.)</span></button>`
          )
          .join("")
      : '<span class="pct-sub">Sem palavras com ≥ 2 títulos no recorte.</span>';
  }

  // ---------------- TAB: INÍCIO (EDITORIAL FRONT PAGE) ----------------
  function renderInicioTabSp(container, db, meta) {
    const sambas = Array.isArray(db?.sambas) ? db.sambas : [];
    const ge2026 = sambas.filter((s) => s.year === 2026 && s.grupo === "Grupo Especial");
    const champ2026 = ge2026.find((s) => s.is_campea) || ge2026.find((s) => s.posicao === 1) || ge2026[0];
    const champLogo = champ2026 ? (window.SCHOOL_LOGOS?.[champ2026.school_slug] || "") : "";

    const titlesMap = new Map();
    for (const s of sambas) {
      if (s.grupo === "Grupo Especial" && s.is_campea && s.year >= 1968 && s.year <= 2026) {
        const cur = titlesMap.get(s.school_slug) || { slug: s.school_slug, school: s.school, titles: 0, lastYear: 0 };
        cur.titles += 1;
        if (s.year > cur.lastYear) cur.lastYear = s.year;
        titlesMap.set(s.school_slug, cur);
      }
    }
    const topChamps = Array.from(titlesMap.values())
      .sort((a, b) => b.titles - a.titles || b.lastYear - a.lastYear)
      .slice(0, 8);
    const maxTitles = Math.max(1, topChamps[0]?.titles || 15);
    const topRows = topChamps.map((c, idx) => `<tr>
      <td class="col-rank">${idx + 1}</td>
      <td><button type="button" class="entity-link" data-open-school="${escapeHtml(c.slug)}">${escapeHtml(c.school)}</button></td>
      <td>
        <div class="fc-prob-bar-wrap">
          <div class="bar-track"><div class="bar-fill" style="width:${Math.round((c.titles / maxTitles) * 100)}%"></div></div>
          <strong>${c.titles}</strong>
        </div>
      </td>
      <td class="col-num">${c.lastYear}</td>
    </tr>`).join("");

    const withLetra = meta.with_letra || sambas.filter((s) => s.word_count > 0).length;
    const withNotas = meta.with_notas_quesitos || sambas.filter((s) => s.notas_quesitos).length;

    container.innerHTML = `
      <section class="front-mast">
        <div>
          <h1 class="front-headline">O arquivo vivo do Anhembi em dados, letras e apurações.</h1>
          <p class="front-deck">De ${meta.min_year || 1949} a ${meta.max_year || 2027}: ${formatNum(meta.total_sambas || sambas.length)} desfiles paulistanos (${formatNum(meta.total_escolas_samba || 212)} escolas de samba), ${formatNum(withLetra)} letras, ${formatNum(withNotas)} mapas de notas por quesito e fichas técnicas completas.</p>
        </div>
      </section>

      <section class="front-lead-grid">
        <article class="front-spotlight">
          <div>
            <div class="front-spotlight-head">
              <span class="front-spotlight-model">Atual Campeã · Carnaval SP 2026</span>
              <span class="pct-sub" style="margin-left:0;">Grupo Especial · Liga-SP</span>
            </div>
            <div class="front-spotlight-school-row">
              ${champLogo ? `<span class="school-logo-frame" style="width:52px;height:52px;"><img class="school-logo-img" src="${escapeHtml(champLogo)}" alt="Escudo ${escapeHtml(champ2026?.school || "")}" decoding="async"></span>` : ""}
              <div>
                <h2 class="front-spotlight-school">
                  <button type="button" class="entity-link" style="color:inherit;font-size:inherit;font-family:inherit;" data-open-school="${escapeHtml(champ2026?.school_slug || "mocidade-alegre")}">${escapeHtml(champ2026?.school || "Mocidade Alegre")}</button>
                </h2>
                <p class="front-spotlight-enredo">${escapeHtml(champ2026?.enredo || "Enredo campeão do Grupo Especial de São Paulo 2026")}</p>
              </div>
            </div>
          </div>
          <div class="front-spotlight-metrics">
            <div class="front-metric-cell is-primary">
              <span>Desfiles SP</span>
              <strong>${formatNum(meta.total_sambas || sambas.length)}</strong>
            </div>
            <div class="front-metric-cell">
              <span>Com Letra</span>
              <strong>${formatNum(withLetra)}</strong>
            </div>
            <div class="front-metric-cell">
              <span>Mapas de Notas GE</span>
              <strong>${formatNum(withNotas)}</strong>
            </div>
          </div>
          <div class="front-actions">
            <button type="button" class="btn-primary" data-open-season="2026">Ver Apuração 2026 →</button>
            <button type="button" class="btn-secondary" data-goto="enredos">Explorar Enredos</button>
            <button type="button" class="btn-secondary" data-goto="rankings">Rankings SP</button>
            <button type="button" class="btn-secondary" id="btnFrontRandomEnredo">Desfile aleatório</button>
          </div>
        </article>

        <article class="data-panel">
          <header class="panel-header">
            <div>
              <h2>Maiores Campeãs — Grupo Especial SP (1968–2026)</h2>
              <p class="panel-desc">Títulos oficiais auditados na era oficializada pela prefeitura e Liga-SP.</p>
            </div>
            <button type="button" class="btn-link" data-goto="rankings">Rankings completos →</button>
          </header>
          <div class="table-scroll">
            <table class="freq-table">
              <thead>
                <tr>
                  <th class="col-rank">#</th>
                  <th>Escola</th>
                  <th>Títulos</th>
                  <th class="col-num">Último</th>
                </tr>
              </thead>
              <tbody>${topRows}</tbody>
            </table>
          </div>
        </article>
      </section>

      <section class="front-index-grid" aria-label="Editorias de São Paulo">
        <div class="front-index-col">
          <div>
            <h3>Perfis &amp; Escolas</h3>
            <p>Histórico completo das ${formatNum(meta.total_escolas_samba || 212)} escolas de samba paulistanas, fichas técnicas, mestres de bateria e carnavalescos.</p>
          </div>
          <div class="btn-row">
            <button type="button" class="btn-link" data-goto="profiles">Explorar perfis de SP →</button>
          </div>
        </div>
        <div class="front-index-col">
          <div>
            <h3>Apurações, Quesitos &amp; Mitos</h3>
            <p>Leitura dos envelopes do Anhembi (2004–2026), onde se decide o título nos 9 quesitos e fact-check estatístico dos mitos paulistanos.</p>
          </div>
          <div class="btn-row">
            <button type="button" class="btn-link" data-open-season="2026">Apuração 2026 →</button>
            <button type="button" class="btn-link" data-open-quesitos>Raio-X dos Quesitos →</button>
            <button type="button" class="btn-link" data-goto="mitos">Mitos do Anhembi →</button>
          </div>
        </div>
        <div class="front-index-col">
          <div>
            <h3>Enredos, Rankings &amp; Palavras</h3>
            <p>Classificação temática de ${formatNum(meta.total_sambas || sambas.length)} desfiles paulistanos, análise lexical e acervo de letras (1949–2027).</p>
          </div>
          <div class="btn-row">
            <button type="button" class="btn-link" data-goto="enredos">Enredos →</button>
            <button type="button" class="btn-link" data-goto="rankings">Rankings →</button>
            <button type="button" class="btn-link" data-goto="palavras">Palavras &amp; Letras →</button>
          </div>
        </div>
      </section>
    `;

    container.querySelectorAll("[data-goto]").forEach((btn) => {
      btn.addEventListener("click", () => switchTab(btn.dataset.goto));
    });
    container.querySelector("#btnFrontRandomEnredo")?.addEventListener("click", () => {
      openRandomEnredo();
    });
  }

  function renderInicioTab() {
    const container = $("tab-inicio");
    if (!container) return;
    const fc = window.FORECAST_2027;
    const db = window.SAMBAS_DB;
    const meta = db?.meta || {};
    if (state.circuit === "sp" || !fc) {
      renderInicioTabSp(container, db, meta);
      return;
    }
    const schools2027 = fc && Array.isArray(fc.schools)
      ? fc.schools.slice().sort((a, b) => a.rank_projetado - b.rank_projetado)
      : [];
    const leader = schools2027[0];
    const bt = fc?.backtest || {};

    let leadHtml = "";
    if (leader) {
      const top6Rows = schools2027
        .slice(0, 6)
        .map((r) => {
          const pctBar = Math.min(100, Math.round((r.prob_campea / Math.max(20, leader.prob_campea)) * 100));
          return `<tr>
            <td class="col-rank">${r.rank_projetado}</td>
            <td>
              <button type="button" class="entity-link" data-open-school="${escapeHtml(r.school_slug)}">${escapeHtml(r.school)}</button>
              ${r.enredo ? `<div><button type="button" class="enredo-inline-link" data-open-enredo="${escapeHtml(r.id)}">${escapeHtml(r.enredo)}</button></div>` : ""}
            </td>
            <td>
              <div class="fc-prob-bar-wrap">
                <div class="bar-track"><div class="bar-fill" style="width:${pctBar}%"></div></div>
                <strong>${formatDec(r.prob_campea, 1)}%</strong>
              </div>
            </td>
            <td class="col-num">${formatDec(r.prob_top6, 1)}%</td>
            <td class="col-num">${r.ic80_min}º–${r.ic80_max}º</td>
          </tr>`;
        })
        .join("");

      const leaderLogo = window.SCHOOL_LOGOS?.[leader.school_slug] || "";
      const leaderPhoto = leader.school_slug === "unidos-do-viradouro" ? "assets/viradouro-spotlight.jpg" : "";

      leadHtml = `<section class="front-lead-grid">
        <article class="front-spotlight">
          <div>
            ${leaderPhoto ? `<figure class="front-spotlight-photo">
              <img src="${leaderPhoto}" alt="Desfile da ${escapeHtml(leader.school)} na Marquês de Sapucaí" loading="eager" decoding="async">
              <figcaption>Marquês de Sapucaí · ${escapeHtml(leader.school)}</figcaption>
            </figure>` : ""}
            <div class="front-spotlight-head">
              <span class="front-spotlight-model">Weighted Ridge V2 · Favorita 2027</span>
              <span class="pct-sub" style="margin-left:0;">${leader.ordem_desfile}ª de ${escapeHtml(leader.dia_desfile)}</span>
            </div>
            <div class="front-spotlight-school-row">
              ${leaderLogo ? `<span class="school-logo-frame" style="width:52px;height:52px;"><img class="school-logo-img" src="${escapeHtml(leaderLogo)}" alt="Escudo ${escapeHtml(leader.school)}" decoding="async"></span>` : ""}
              <div>
                <h2 class="front-spotlight-school">
                  <button type="button" class="entity-link" style="color:inherit;font-size:inherit;font-family:inherit;" data-open-school="${escapeHtml(leader.school_slug)}">${escapeHtml(leader.school)}</button>
                </h2>
                <p class="front-spotlight-enredo"><button type="button" class="entity-link" style="color:inherit;font-size:inherit;font-family:inherit;font-style:inherit;text-align:left;" data-open-enredo="${escapeHtml(leader.id)}">${escapeHtml(leader.enredo || "Enredo oficial 2027")}</button></p>
              </div>
            </div>
          </div>
          <div class="front-spotlight-metrics">
            <div class="front-metric-cell is-primary">
              <span>Chance de Título</span>
              <strong>${formatDec(leader.prob_campea, 1)}%</strong>
            </div>
            <div class="front-metric-cell">
              <span>Top 6 (Campeãs)</span>
              <strong>${formatDec(leader.prob_top6, 1)}%</strong>
            </div>
            <div class="front-metric-cell">
              <span>IC 80% / Crítica</span>
              <strong>${leader.ic80_min}º–${leader.ic80_max}º</strong>
            </div>
          </div>
          <div class="front-actions">
            <button type="button" class="btn-primary" data-goto="forecast2027">Ver Previsão Completa →</button>
            <button type="button" class="btn-secondary" data-open-enredo="${escapeHtml(leader.id)}">Ver Enredo</button>
            <button type="button" class="btn-secondary" id="btnFrontRandomEnredo">Desfile aleatório</button>
            <button type="button" class="btn-secondary" id="btnFrontPlayRandom">▶ Samba campeão</button>
          </div>
        </article>

        <article class="data-panel">
          <header class="panel-header">
            <div>
              <h2>Corrida pelo Título 2027 — Grupo Especial</h2>
              <p class="panel-desc">Weighted Ridge V2 (${formatNum(fc.meta?.n_simulations || 20000)} simulações Monte Carlo · MAE backtest ±${formatDec(bt.mae_pos_avg, 2)} pos. · Spearman ${formatDec(bt.spearman_avg, 3)})</p>
            </div>
            <button type="button" class="btn-link" data-goto="forecast2027">Tabela completa (12 escolas) →</button>
          </header>
          <div class="table-scroll">
            <table class="freq-table">
              <thead>
                <tr>
                  <th class="col-rank">#</th>
                  <th>Escola</th>
                  <th>Prob. Título</th>
                  <th class="col-num">Top 6</th>
                  <th class="col-num">IC 80%</th>
                </tr>
              </thead>
              <tbody>${top6Rows}</tbody>
            </table>
          </div>
        </article>
      </section>`;
    }

    container.innerHTML = `
      <section class="front-mast">
        <div>
          <h1 class="front-headline">O arquivo vivo da Sapucaí em dados, letras e probabilidade.</h1>
          <p class="front-deck">De 1932 a 2027: ${formatNum(state.meta?.total_sambas || meta.total_sambas || state.sambas.length || 2833)} sambas-enredo, notas oficiais de jurados, fichas técnicas de barracão e previsões causais por quesito.</p>
        </div>
      </section>

      ${leadHtml}

      <section class="front-index-grid" aria-label="Editorias do site">
        <div class="front-index-col">
          <div>
            <h3>Perfis &amp; Mercado</h3>
            <p>Escolas em estilo vestiário com DNA de quesitos, linha do tempo de carreira e dança das cadeiras do barracão.</p>
          </div>
          <div class="btn-row">
            <button type="button" class="btn-link" data-goto="profiles">Explorar ${formatNum(state.uniqueSchoolsCount || meta.total_schools || 175)} escolas e profissionais →</button>
            <button type="button" class="btn-link" data-open-mercado>Mercado de Barracão →</button>
          </div>
        </div>
        <div class="front-index-col">
          <div>
            <h3>Apurações, Quesitos &amp; Mitos</h3>
            <p>Leitura dos envelopes ano a ano, onde se ganha o Carnaval nos 9 quesitos e fact-check estatístico dos dogmas da Sapucaí.</p>
          </div>
          <div class="btn-row">
            <button type="button" class="btn-link" data-open-season="2026">Apuração 2026 →</button>
            <button type="button" class="btn-link" data-open-quesitos>Raio-X dos Quesitos →</button>
            <button type="button" class="btn-link" data-goto="mitos">Mitos da Sapucaí →</button>
          </div>
        </div>
        <div class="front-index-col">
          <div>
            <h3>Simulador, Enredos &amp; Rankings</h3>
            <p>Teste cenários para 2027, explore a classificação temática de 2.845 enredos, compare no Cara a Cara ou audite letras.</p>
          </div>
          <div class="btn-row">
            <button type="button" class="btn-link" data-goto="enredos">Enredos →</button>
            <button type="button" class="btn-link" data-goto="simulator">Simulador 2027 →</button>
            <button type="button" class="btn-link" data-open-guia-2027>Guia 3 Noites →</button>
            <button type="button" class="btn-link" data-open-palpite-2027>Monte seu Palpite →</button>
            <button type="button" class="btn-link" data-goto="rankings">Rankings &amp; Cara a Cara →</button>
            <button type="button" class="btn-link" data-goto="palavras">Palavras &amp; Letras →</button>
          </div>
        </div>
      </section>
    `;

    container.querySelectorAll("[data-goto]").forEach((btn) => {
      btn.addEventListener("click", () => switchTab(btn.dataset.goto));
    });
    container.querySelector("[data-open-guia-2027]")?.addEventListener("click", () => {
      window.SAMBAS_MONEYBALL?.openForecastSub?.("guia");
    });
    container.querySelector("[data-open-palpite-2027]")?.addEventListener("click", () => {
      window.SAMBAS_MONEYBALL?.openForecastSub?.("palpite");
    });
    container.querySelector("#btnFrontRandomEnredo")?.addEventListener("click", () => {
      openRandomEnredo();
    });
    container.querySelector("#btnFrontPlayRandom")?.addEventListener("click", () => {
      window.PASSARELA_PLAYER?.playRandomChampion?.();
    });
  }

  function renderPalavrasTab() {
    const container = $("tab-palavras");
    if (!container) return;

    if (!container.dataset.initialized) {
      container.dataset.initialized = "1";
      container.querySelectorAll("#palavrasSubTabs .sub-tab").forEach((btn) => {
        btn.addEventListener("click", () => {
          state.palavrasSub = btn.dataset.sub;
          if (window.SAMBAS_ROUTER?.syncTab) {
            window.SAMBAS_ROUTER.syncTab("palavras", { sub: state.palavrasSub });
          }
          renderPalavrasTab();
        });
      });
    }

    const sub = state.palavrasSub || "freq";
    container.querySelectorAll("#palavrasSubTabs .sub-tab").forEach((b) => {
      b.classList.toggle("active", b.dataset.sub === sub);
    });

    const panels = {
      freq: $("sub-freq"),
      ranking: $("sub-ranking"),
      lyrics: $("sub-lyrics"),
      decades: $("sub-decades"),
    };
    Object.entries(panels).forEach(([k, el]) => {
      if (el) el.classList.toggle("active", k === sub);
    });

    if (sub === "freq") {
      renderMostTable();
      renderLeastTable();
    } else if (sub === "ranking") {
      renderRankingTab();
    } else if (sub === "lyrics") {
      renderLyricsTable();
    } else if (sub === "decades") {
      renderDecadesAndSchools();
    }
  }

  function renderActiveTab() {
    const lexBand = $("lexicalControlsBand");
    if (lexBand) {
      const showLex = state.activeTab === "palavras";
      lexBand.classList.toggle("hidden", !showLex);
    }

    const dbDependentTabs = new Set(["palavras", "enredos", "profiles", "rankings", "season", "mitos", "compare"]);
    if (dbDependentTabs.has(state.activeTab) && !state.dbLoaded) {
      showDbLoading(state.activeTab);
      ensureMainDbLoaded().then((ok) => {
        if (ok) renderActiveTab();
      });
      return;
    }

    if (state.activeTab === "inicio") {
      renderInicioTab();
    } else if (state.activeTab === "palavras") {
      renderPalavrasTab();
    } else if (state.activeTab === "forecast2027" || state.activeTab === "simulator") {
      if (window.SAMBAS_MONEYBALL) {
        window.SAMBAS_MONEYBALL.renderTab(state.activeTab);
      }
    } else if (state.activeTab === "enredos") {
      if (window.SAMBAS_TEMATICA) {
        window.SAMBAS_TEMATICA.renderTab();
      }
    } else if (state.activeTab === "profiles") {
      if (window.SAMBAS_PROFILES) {
        window.SAMBAS_PROFILES.renderTab();
      }
    } else if (state.activeTab === "method") {
      renderMethodForCircuit(window.PASSARELA_CIRCUITS?.getActive?.() || "rj");
    } else if (state.activeTab === "rankings") {
      if (window.SAMBAS_RANKINGS) {
        window.SAMBAS_RANKINGS.renderTab();
      }
    } else if (state.activeTab === "season") {
      if (window.SAMBAS_SEASON) {
        window.SAMBAS_SEASON.renderTab();
      }
    } else if (state.activeTab === "mitos") {
      if (window.SAMBAS_MITOS) {
        window.SAMBAS_MITOS.renderTab();
      }
    } else if (state.activeTab === "compare") {
      if (window.SAMBAS_COMPARE) {
        window.SAMBAS_COMPARE.renderTab();
      }
    } else if (state.activeTab === "bugs") {
      if (window.SAMBAS_BUGS) {
        window.SAMBAS_BUGS.renderTab();
      }
    } else if (state.activeTab === "method") {
      renderMethodStats();
    }
  }

  function renderDecadesAndSchools() {
    const decMap = new Map();
    const schoolMap = new Map();

    for (const s of state.filtered) {
      let d = decMap.get(s.decade);
      if (!d) {
        d = { decade: s.decade, sambas: 0, schools: new Set(), totalWords: 0, wordCounts: new Map() };
        decMap.set(s.decade, d);
      }
      d.sambas += 1;
      d.schools.add(s.school);
      const tokens = tokenizeText(s.letra);
      d.totalWords += tokens.length;
      for (const w of tokens) {
        d.wordCounts.set(w, (d.wordCounts.get(w) || 0) + 1);
      }

      let sc = schoolMap.get(s.school);
      if (!sc) {
        sc = { school: s.school, slug: s.school_slug || s.school, sambas: 0, minYear: s.year, maxYear: s.year, totalWords: 0 };
        schoolMap.set(s.school, sc);
      }
      sc.sambas += 1;
      if (s.year < sc.minYear) sc.minYear = s.year;
      if (s.year > sc.maxYear) sc.maxYear = s.year;
      sc.totalWords += s.word_count || tokens.length;
    }

    const decades = Array.from(decMap.values()).sort((a, b) => a.decade - b.decade);
    const chartWrap = $("decadesChartWrap");
    if (decades.length) {
      const maxSambas = Math.max(...decades.map((d) => d.sambas));
      const w = Math.max(580, decades.length * 76);
      const h = 165;
      const barW = 42;
      const bars = decades
        .map((d, i) => {
          const bh = Math.max(4, Math.round((d.sambas / maxSambas) * 105));
          const x = 24 + i * 72;
          const y = 128 - bh;
          const isAct = state.decade && Number(state.decade) === d.decade;
          return `<g>
            <rect class="decade-bar-rect ${isAct ? "is-active" : ""}" data-decade-bar="${d.decade}" x="${x}" y="${y}" width="${barW}" height="${bh}" rx="4">
              <title>${d.decade}s: ${d.sambas} sambas</title>
            </rect>
            <text x="${x + barW / 2}" y="${y - 6}" text-anchor="middle" font-family="JetBrains Mono, monospace" font-size="11" fill="var(--ink)">${d.sambas}</text>
            <text x="${x + barW / 2}" y="148" text-anchor="middle" font-family="Source Sans 3, sans-serif" font-size="12" font-weight="600" fill="var(--ink-muted)">${d.decade}s</text>
          </g>`;
        })
        .join("");
      chartWrap.innerHTML = `<svg width="${w}" height="${h}" viewBox="0 0 ${w} ${h}" role="img" aria-label="Gráfico de sambas por década">
        <line x1="16" y1="128" x2="${w - 16}" y2="128" stroke="var(--border)" stroke-width="1"/>
        ${bars}
      </svg>`;
    } else {
      chartWrap.innerHTML = '<p class="panel-desc">Nenhum dado para exibir no gráfico.</p>';
    }

    const decTbody = $("decadesTableBody");
    if (!decades.length) {
      decTbody.innerHTML = '<tr><td colspan="6" class="empty-cell">Sem dados neste recorte.</td></tr>';
    } else {
      decTbody.innerHTML = decades
        .map((d) => {
          const avg = d.sambas ? Math.round(d.totalWords / d.sambas) : 0;
          const top5 = Array.from(d.wordCounts.entries())
            .sort((a, b) => b[1] - a[1])
            .slice(0, 5)
            .map(([w, c]) => `<button type="button" class="word-btn" data-open-word="${escapeHtml(w)}">${escapeHtml(w)} (${c})</button>`)
            .join("");
          return `<tr>
            <td><button type="button" class="btn-link" data-set-decade="${d.decade}"><strong>${d.decade}s</strong></button></td>
            <td class="col-num">${formatNum(d.sambas)}</td>
            <td class="col-num">${formatNum(d.schools.size)}</td>
            <td class="col-num">${formatNum(avg)}</td>
            <td class="col-num">${formatNum(d.wordCounts.size)}</td>
            <td>${top5}</td>
          </tr>`;
        })
        .join("");
    }
  }

  // ---------------- TAB: ACERVO DE LETRAS ----------------
  function formatPosBadge(s) {
    if (s.posicao == null) return '<span class="pct-sub">—</span>';
    const cls = s.is_campea ? "badge-champea" : s.is_podio ? "badge-podio" : "badge-grupo";
    const tot = s.total_grupo ? `/${s.total_grupo}` : "";
    const suf = s.is_campea ? " · Campeã" : "";
    return `<span class="badge ${cls}">${s.posicao}ª${tot}${suf}</span>`;
  }

  function renderLyricsTable() {
    const tbody = $("lyricsTableBody");
    const pag = $("lyricsPagination");
    if (!tbody || !pag) return;

    const qRaw = state.lyricsSearch.trim();
    const q = removeDiacritics(qRaw.toLowerCase());

    let list = state.filtered.slice();
    if (q) {
      list = list.filter((s) => {
        const hay = removeDiacritics(`${s.year} ${s.school} ${s.enredo} ${s.compositores} ${s.letra}`.toLowerCase());
        return hay.includes(q);
      });
    }

    list.sort((a, b) => {
      if (state.lyricsSort === "year_asc") return a.year - b.year || a.school.localeCompare(b.school, "pt-BR");
      if (state.lyricsSort === "best_rank") {
        const sa = a.rank_score ?? -1;
        const sb = b.rank_score ?? -1;
        return sb - sa || (a.posicao ?? 999) - (b.posicao ?? 999) || b.year - a.year;
      }
      if (state.lyricsSort === "worst_rank") {
        const sa = a.rank_score ?? 999;
        const sb = b.rank_score ?? 999;
        return sa - sb || b.year - a.year;
      }
      if (state.lyricsSort === "school_asc") return a.school.localeCompare(b.school, "pt-BR") || b.year - a.year;
      if (state.lyricsSort === "words_desc") return b.word_count - a.word_count;
      if (state.lyricsSort === "words_asc") return a.word_count - b.word_count;
      return b.year - a.year || a.school.localeCompare(b.school, "pt-BR");
    });

    const total = list.length;
    if (!total) {
      tbody.innerHTML = '<tr><td colspan="6" class="empty-cell">Nenhum samba encontrado para esta busca.</td></tr>';
      pag.innerHTML = "";
      return;
    }

    const totalPages = Math.max(1, Math.ceil(total / state.lyricsPageSize));
    if (state.lyricsPage > totalPages) state.lyricsPage = totalPages;
    const start = (state.lyricsPage - 1) * state.lyricsPageSize;
    const slice = list.slice(start, start + state.lyricsPageSize);

    const htmlRows = [];
    for (const s of slice) {
      const isExpanded = state.expandedSambaId === s.id;
      htmlRows.push(`<tr class="samba-row" data-samba-id="${escapeHtml(s.id)}">
        <td class="col-num"><strong>${s.year}</strong></td>
        <td><button type="button" class="entity-link" data-open-school="${escapeHtml(s.school_slug || s.school)}">${escapeHtml(s.school)}</button></td>
        <td><button type="button" class="entity-link enredo-link" data-open-enredo="${escapeHtml(s.id)}">${escapeHtml(s.enredo)}</button></td>
        <td><span class="badge badge-grupo">${escapeHtml(s.grupo)}</span></td>
        <td>${formatPosBadge(s)}</td>
        <td class="col-num">${formatNum(s.word_count)}</td>
      </tr>`);

      if (isExpanded) {
        const tokens = tokenizeText(s.letra);
        const cMap = new Map();
        for (const w of tokens) cMap.set(w, (cMap.get(w) || 0) + 1);
        const sortedWords = Array.from(cMap.entries()).sort((a, b) => b[1] - a[1] || a[0].localeCompare(b[0], "pt-BR"));
        const topWords = sortedWords.slice(0, 12).map(([w, c]) =>
          `<button type="button" class="word-btn" data-open-word="${escapeHtml(w)}">${escapeHtml(w)} (${c})</button>`
        ).join("");
        const rareWords = sortedWords.filter(([, c]) => c === 1).slice(0, 18).map(([w]) =>
          `<button type="button" class="word-btn word-btn-rare" data-open-word="${escapeHtml(w)}">${escapeHtml(w)}</button>`
        ).join("");

        const altLink = s.alt_source_url
          ? ` · <a href="${escapeHtml(s.alt_source_url)}" target="_blank" rel="noopener noreferrer">Referência cruzada</a>`
          : "";
        const resLink = s.resultado_source_url
          ? ` · <a href="${escapeHtml(s.resultado_source_url)}" target="_blank" rel="noopener noreferrer">Tabela de classificação</a>`
          : "";
        const compText = s.compositores ? `<strong>Compositores:</strong> ${escapeHtml(s.compositores)}` : "";
        const intText = s.interprete ? ` · <strong>Intérprete:</strong> ${escapeHtml(s.interprete)}` : "";
        const resText = s.resultado_texto ? ` · <strong>Resultado:</strong> ${escapeHtml(s.resultado_texto)}` : "";
        const notasLink = s.notas_source_url
          ? ` · <a href="${escapeHtml(s.notas_source_url)}" target="_blank" rel="noopener noreferrer">Mapa de notas</a>`
          : "";

        const fichaItems = [];
        if (s.ordem_desfile != null || s.dia_desfile) {
          fichaItems.push(["Desfile", `${s.ordem_desfile ? s.ordem_desfile + "ª escola" : ""}${s.dia_desfile ? " · " + s.dia_desfile : ""}${s.local_desfile ? " (" + s.local_desfile + ")" : ""}`]);
        }
        if (s.carnavalesco) fichaItems.push(["Carnavalesco", s.carnavalesco]);
        if (s.direcao_bateria) fichaItems.push(["Direção de Bateria", s.direcao_bateria]);
        if (s.casal_mspb) fichaItems.push(["1º Casal MS/PB", s.casal_mspb]);
        if (s.comissao_frente) fichaItems.push(["Comissão de Frente", s.comissao_frente]);
        if (s.tema_enredo) fichaItems.push(["Macro-tema", s.tema_enredo]);
        if (s.nota_samba != null) fichaItems.push(["Nota Samba-Enredo", `${formatDec(s.nota_samba, 2)}${s.gabaritou_samba ? " (Gabaritou 10!)" : ""}`]);
        if (s.delta_escola != null) fichaItems.push(["Delta vs. média da escola", `${s.delta_escola >= 0 ? "+" : ""}${formatDec(s.delta_escola, 1)} pts`]);
        if (s.estandarte_escola || s.estandarte_samba) {
          const estParts = [];
          if (s.estandarte_escola) estParts.push("Melhor Escola");
          if (s.estandarte_samba) estParts.push("Melhor Samba");
          fichaItems.push(["Estandarte de Ouro", estParts.join(" + ")]);
        } else if (s.premio_escola || s.premio_samba || s.premios_total) {
          const pParts = [];
          if (s.premio_escola) pParts.push("Melhor Escola");
          if (s.premio_samba) pParts.push("Melhor Samba");
          if (!pParts.length && s.premios_total) pParts.push(`${s.premios_total}× prêmio(s)`);
          fichaItems.push(["Prêmio da Crítica SP", pParts.join(" + ")]);
        }

        const fichaHtml = fichaItems.length
          ? `<div class="ficha-grid">${fichaItems.map(([k, v]) => {
              const linkRoles = new Set(["Carnavalesco", "Direção de Bateria", "1º Casal MS/PB", "Comissão de Frente"]);
              const valRendered = (linkRoles.has(k) && window.SAMBAS_PROFILES)
                ? window.SAMBAS_PROFILES.makePersonChipsFromRaw(v)
                : `<strong>${escapeHtml(v)}</strong>`;
              return `<div class="ficha-item"><span>${escapeHtml(k)}</span><div>${valRendered}</div></div>`;
            }).join("")}</div>`
          : "";
        const audioHtml = s.audio_url
          ? `<div class="audio-box"><span style="font-size:0.8rem;font-weight:600;color:var(--ink-muted)">Áudio do desfile:</span><audio controls preload="none" src="${escapeHtml(s.audio_url)}"></audio></div>`
          : "";

        htmlRows.push(`<tr class="lyric-detail-row">
          <td colspan="6">
            <div class="lyric-meta-header">
              <span>${compText}${intText}${resText}</span>
              <span><a href="${escapeHtml(s.source_url)}" target="_blank" rel="noopener noreferrer">Verificar letra (${escapeHtml(s.source)})</a>${resLink}${notasLink}${altLink}</span>
            </div>
            ${fichaHtml}
            ${audioHtml}
            <div class="lyric-detail-grid">
              <pre class="lyric-full-text">${escapeHtml(s.letra)}</pre>
              <div class="lyric-side-box">
                <h4>Palavras mais repetidas neste samba</h4>
                <div>${topWords || "—"}</div>
                <h4 style="margin-top:14px;">Amostra de palavras únicas neste samba (1×)</h4>
                <div>${rareWords || "—"}</div>
              </div>
            </div>
          </td>
        </tr>`);
      }
    }
    tbody.innerHTML = htmlRows.join("");

    pag.innerHTML = `
      <span>Exibindo <strong>${formatNum(start + 1)}–${formatNum(start + slice.length)}</strong> de <strong>${formatNum(total)}</strong> sambas (Pág. ${state.lyricsPage}/${totalPages})</span>
      <div class="page-btns">
        <button type="button" data-lyrics-page="${state.lyricsPage - 1}" ${state.lyricsPage <= 1 ? "disabled" : ""}>Anterior</button>
        <button type="button" data-lyrics-page="${state.lyricsPage + 1}" ${state.lyricsPage >= totalPages ? "disabled" : ""}>Próxima</button>
      </div>`;
  }

  // ---------------- TAB: METODOLOGIA ----------------
  function renderMethodStats() {
    const m = state.meta;
    if (m && $("methodStats")) {
      const rk = m.ranked_sambas || 0;
      const ch = m.champions_count || 0;
      $("methodStats").innerHTML = `
        <p>Base compilada em <code>${escapeHtml(m.generated_at)}</code> cobrindo <strong>${formatNum(m.total_sambas)}</strong> sambas-enredo de <strong>${formatNum(state.uniqueSchoolsCount || m.total_schools)}</strong> escolas de samba do Rio de Janeiro entre <strong>${m.min_year}</strong> e <strong>${m.max_year}</strong>, com <strong>${formatNum(rk)}</strong> desfiles oficialmente ranqueados e <strong>${formatNum(ch)}</strong> campeãs identificadas.</p>
      `;
    }
    const fc = window.FORECAST_2027;
    if (fc && fc.backtest && $("methodForecastStats")) {
      const bt = fc.backtest;
      $("methodForecastStats").innerHTML = `
        <ul class="method-list">
          <li><strong>MAE (Walk-Forward ${escapeHtml(bt.period || "2015–2026")}):</strong> ±${formatDec(bt.mae_pos_avg, 2)} posições</li>
          <li><strong>Correlação de Spearman:</strong> ${formatDec(bt.spearman_avg, 3)}</li>
          <li><strong>Top-6 (Sábado das Campeãs):</strong> ${formatDec(bt.top6_hits_avg, 2)} de 6 vagas por ano</li>
          <li><strong>Campeã prevista no Top 3:</strong> ${formatDec(bt.champ_in_top3_pct, 1)}% dos carnavais</li>
          <li><strong>Cobertura do IC 80%:</strong> ${formatDec(bt.ic80_coverage_pct, 1)}% (largura média de ${formatDec(bt.avg_ic80_width, 2)} posições)</li>
        </ul>
      `;
    }
  }

  // ---------------- DRAWER DE VERIFICAÇÃO DE PALAVRA ----------------
  function highlightWordInText(text, targetWord) {
    if (!text) return "";
    const parts = text.split(/([a-zA-ZÀ-ÖØ-öø-ÿ]+)/g);
    return parts
      .map((part, idx) => {
        if (idx % 2 === 1) {
          const norm = normalizeWordKey(part);
          if (norm === targetWord) {
            return `<mark>${escapeHtml(part)}</mark>`;
          }
        }
        return escapeHtml(part);
      })
      .join("");
  }

  function extractContextLines(letra, targetWord) {
    const lines = letra.split("\n");
    const matched = [];
    for (const line of lines) {
      if (!line.trim()) continue;
      let cleanLine = line;
      if (state.stripMarkers) {
        cleanLine = cleanLine.replace(MARKER_PAREN_RE, " ").replace(MARKER_TAIL_RE, " ");
      }
      const tokens = cleanLine.normalize("NFC").toLowerCase().match(WORD_RE) || [];
      const hasHit = tokens.some((t) => (state.stripAccents ? removeDiacritics(t) : t) === targetWord);
      if (hasHit) matched.push(line);
    }
    return matched;
  }

  function openWordDrawer(word) {
    if (!state.lyricsLoaded) {
      ensureLyricsLoaded().then(() => {
        if (state.lyricsLoaded) openWordDrawer(word);
      });
      return;
    }
    const key = normalizeWordKey(word);
    const entry = state.wordMap.get(key);
    if (!entry) return;

    state.drawerWord = entry;
    state.drawerFilter = "";
    state.drawerLimit = 30;
    $("drawerOccurrenceSearch").value = "";

    let rank = 1;
    for (const w of state.wordsArr) {
      if (w.count > entry.count) rank++;
    }
    const pct = formatDec((entry.docs / (state.filtered.length || 1)) * 100, 1);
    $("drawerWordTitle").textContent = entry.word;
    $("drawerWordStats").textContent = `${formatNum(entry.count)} repetições em ${formatNum(entry.docs)} sambas (${pct}% do recorte) · #${formatNum(rank)} em frequência`;

    const decHits = new Map();
    const scHits = new Map();
    for (const idx of entry.indices) {
      const s = state.filtered[idx];
      const countInSamba = tokenizeText(s.letra).filter((w) => w === entry.word).length;
      decHits.set(s.decade, (decHits.get(s.decade) || 0) + countInSamba);
      scHits.set(s.school, (scHits.get(s.school) || 0) + countInSamba);
    }

    let rankPanelHtml = "";
    if (entry.rankedDocs > 0) {
      const sum = state.rankingSummary;
      const rawScore = entry.sumScore / entry.rankedDocs;
      const bayesScore = (entry.sumScore + BAYES_M * sum.baseScore) / (entry.rankedDocs + BAYES_M);
      const posMed = entry.sumPos / entry.rankedDocs;
      const winPct = (entry.wins / entry.rankedDocs) * 100;
      const lift = sum.baseWin > 0 ? (entry.wins / entry.rankedDocs) / sum.baseWin : 1;
      const podPct = (entry.pods / entry.rankedDocs) * 100;
      const deltaAvg = entry.deltaDocs ? entry.sumDelta / entry.deltaDocs : null;
      const notaAvg = entry.notaSambaDocs ? entry.sumNotaSamba / entry.notaSambaDocs : null;
      const extraWar = deltaAvg != null ? `${deltaAvg >= 0 ? "+" : ""}${formatDec(deltaAvg, 1)} pts` : "—";
      const extraNota = notaAvg != null ? `${formatDec(notaAvg, 2)} (${entry.notaSambaDocs}×)` : "—";
      rankPanelHtml = `<div class="drawer-rank-grid">
        <div class="drawer-rank-stat"><span>Score Pond. / Bruto</span><strong>${formatDec(bayesScore, 1)} / ${formatDec(rawScore, 1)}</strong></div>
        <div class="drawer-rank-stat"><span>Posição Média</span><strong>${formatDec(posMed, 1)}ª (${entry.rankedDocs}×)</strong></div>
        <div class="drawer-rank-stat"><span>Campeãs (Lift)</span><strong>${entry.wins} (${formatDec(winPct, 1)}% · ${formatDec(lift, 2)}×)</strong></div>
        <div class="drawer-rank-stat"><span>Pódio / Delta / Nota</span><strong>${formatDec(podPct, 0)}% · ${extraWar} · ${extraNota}</strong></div>
      </div>`;
    }

    const decSorted = Array.from(decHits.entries()).sort((a, b) => a[0] - b[0]);
    const maxDec = Math.max(1, ...decSorted.map((x) => x[1]));
    const decBarsSvg = decSorted
      .map(([dec, cnt], i) => {
        const bh = Math.max(3, Math.round((cnt / maxDec) * 52));
        const x = 6 + i * 36;
        const y = 60 - bh;
        return `<g>
          <rect x="${x}" y="${y}" width="24" height="${bh}" rx="3" fill="var(--crimson)"><title>${dec}s: ${cnt}x</title></rect>
          <text x="${x + 12}" y="${y - 3}" text-anchor="middle" font-family="JetBrains Mono, monospace" font-size="9" fill="var(--ink)">${cnt}</text>
          <text x="${x + 12}" y="74" text-anchor="middle" font-family="Source Sans 3, sans-serif" font-size="10" fill="var(--ink-muted)">${String(dec).slice(2)}s</text>
        </g>`;
      })
      .join("");

    const topSchoolsHtml = Array.from(scHits.entries())
      .sort((a, b) => b[1] - a[1])
      .slice(0, 6)
      .map(([sc, cnt]) => `<div style="display:flex;justify-content:space-between;gap:8px;font-size:0.82rem;padding:2px 0;border-bottom:1px solid var(--border);">
        <span>${escapeHtml(sc)}</span><strong style="font-family:var(--font-mono)">${cnt}×</strong>
      </div>`)
      .join("");

    $("drawerAnalytics").innerHTML = `${rankPanelHtml}<div class="drawer-analytics-grid">
      <div>
        <h3 class="drawer-subhead">Ocorrências por década neste recorte</h3>
        <div style="overflow-x:auto;">
          <svg width="${Math.max(240, decSorted.length * 36 + 12)}" height="80">${decBarsSvg}</svg>
        </div>
      </div>
      <div>
        <h3 class="drawer-subhead">Escolas que mais usam "${escapeHtml(entry.word)}"</h3>
        ${topSchoolsHtml}
      </div>
    </div>`;

    renderDrawerOccurrences();
    $("drawerBackdrop").classList.remove("hidden");
    $("wordDrawer").classList.remove("hidden");
    $("drawerBackdrop").setAttribute("aria-hidden", "false");
    $("btnCloseDrawer").focus();
  }

  function renderDrawerOccurrences() {
    const entry = state.drawerWord;
    if (!entry) return;
    const q = removeDiacritics(state.drawerFilter.trim().toLowerCase());

    const matchedSambas = [];
    for (let i = entry.indices.length - 1; i >= 0; i--) {
      const s = state.filtered[entry.indices[i]];
      if (q) {
        const hay = removeDiacritics(`${s.year} ${s.school} ${s.enredo} ${s.resultado_texto || ""} ${s.letra}`.toLowerCase());
        if (!hay.includes(q)) continue;
      }
      matchedSambas.push(s);
    }

    const total = matchedSambas.length;
    const slice = matchedSambas.slice(0, state.drawerLimit);
    $("drawerShowingCount").textContent = `${formatNum(slice.length)} de ${formatNum(total)} sambas`;

    const listEl = $("drawerOccurrencesList");
    if (!slice.length) {
      listEl.innerHTML = '<div class="occurrence-item">Nenhuma ocorrência corresponde ao filtro.</div>';
      $("drawerMoreWrap").innerHTML = "";
      return;
    }

    listEl.innerHTML = slice
      .map((s) => {
        const countInSamba = tokenizeText(s.letra).filter((w) => w === entry.word).length;
        const lines = extractContextLines(s.letra, entry.word);
        const snippetsHtml = lines
          .slice(0, 4)
          .map((l) => `<div class="snippet-text">${highlightWordInText(l, entry.word)}</div>`)
          .join("");
        const moreLinesNote = lines.length > 4 ? `<div style="font-size:0.78rem;color:var(--ink-faint);">+ ${lines.length - 4} verso(s) com esta palavra</div>` : "";
        const resLink = s.resultado_source_url
          ? `<a href="${escapeHtml(s.resultado_source_url)}" target="_blank" rel="noopener noreferrer">Ver classificação</a>`
          : "";
        return `<article class="occurrence-item">
          <div class="occurrence-top">
            <span class="occurrence-title">${s.year} · ${escapeHtml(s.school)}</span>
            <div style="display:flex;gap:6px;align-items:center;">
              ${formatPosBadge(s)}
              <span class="badge badge-grupo">${countInSamba}× na letra</span>
            </div>
          </div>
          <div class="occurrence-meta">Enredo: <button type="button" class="entity-link" data-open-enredo="${escapeHtml(s.id)}"><em>${escapeHtml(s.enredo)}</em></button> · ${escapeHtml(s.grupo)}${s.pontos != null ? ` · ${formatDec(s.pontos, 1)} pts` : ""}</div>
          <div class="snippet-list">${snippetsHtml}${moreLinesNote}</div>
          <div class="occurrence-actions">
            <button type="button" class="btn-link" data-toggle-full="${escapeHtml(s.id)}">Ver letra completa</button>
            <a href="${escapeHtml(s.source_url)}" target="_blank" rel="noopener noreferrer">Abrir letra (${escapeHtml(s.source)})</a>
            ${resLink}
          </div>
          <div class="occurrence-full hidden" id="full-${escapeHtml(s.id)}">
            <pre class="lyric-full-text">${highlightWordInText(s.letra, entry.word)}</pre>
          </div>
        </article>`;
      })
      .join("");

    $("drawerMoreWrap").innerHTML =
      total > slice.length
        ? `<button type="button" id="btnLoadMoreOccurrences" class="btn-secondary">Carregar mais ocorrências (${formatNum(total - slice.length)} restantes)</button>`
        : "";
  }

  function closeWordDrawer() {
    $("drawerBackdrop").classList.add("hidden");
    $("wordDrawer").classList.add("hidden");
    $("drawerBackdrop").setAttribute("aria-hidden", "true");
    state.drawerWord = null;
  }

  function updateNavInkBar(immediate = false) {
    const nav = document.querySelector(".tabs-nav");
    if (!nav) return;
    nav.classList.add("has-ink-bar");
    let bar = nav.querySelector(".nav-ink-bar");
    if (!bar) {
      bar = document.createElement("span");
      bar.className = "nav-ink-bar";
      bar.setAttribute("aria-hidden", "true");
      nav.appendChild(bar);
    }
    const activeBtn = nav.querySelector(".tab-btn.active");
    if (!activeBtn) {
      bar.style.opacity = "0";
      return;
    }
    const left = activeBtn.offsetLeft;
    const width = activeBtn.offsetWidth;
    if (immediate) {
      bar.style.transition = "none";
      bar.style.transform = `translateX(${left}px)`;
      bar.style.width = `${width}px`;
      bar.style.opacity = "1";
      void bar.offsetWidth;
      bar.style.transition = "";
    } else {
      bar.style.transform = `translateX(${left}px)`;
      bar.style.width = `${width}px`;
      bar.style.opacity = "1";
      if (typeof activeBtn.scrollIntoView === "function") {
        activeBtn.scrollIntoView({ behavior: "smooth", inline: "nearest", block: "nearest" });
      }
    }
  }

  function switchTab(tab, opts = {}) {
    if (!tab) return;
    if (tab === "compare" && !opts.skipCompareRedirect && window.SAMBAS_COMPARE?.openCompare) {
      window.SAMBAS_COMPARE.openCompare("school", "", "", opts);
      return;
    }
    if (tab === "freq" || tab === "ranking" || tab === "lyrics" || tab === "decades") {
      state.palavrasSub = tab;
      tab = "palavras";
    }
    state.activeTab = tab;
    document.querySelectorAll(".tab-btn").forEach((b) => {
      const isAct = b.dataset.tab === tab;
      b.classList.toggle("active", isAct);
      b.setAttribute("aria-selected", String(isAct));
    });
    updateNavInkBar(false);
    document.querySelectorAll(".tab-panel").forEach((p) => {
      p.classList.toggle("active", p.id === `tab-${tab}`);
    });
    if (!opts.skipUrlSync && window.SAMBAS_ROUTER?.syncTab) {
      window.SAMBAS_ROUTER.syncTab(tab, {
        sub: tab === "palavras" ? state.palavrasSub : undefined,
        replace: opts.replace,
      });
    }
    if (tab === "palavras" && !state.lyricsLoaded) {
      ensureLyricsLoaded();
    }
    renderActiveTab();
  }

  function bindEvents() {
    const brandBtn = $("brandHomeBtn");
    if (brandBtn) {
      brandBtn.addEventListener("click", () => {
        if (window.PASSARELA_CIRCUITS?.getActive?.() === "parintins") {
          window.PASSARELA_PARINTINS?.switchTab?.("inicio");
          return;
        }
        switchTab("inicio");
      });
    }

    $("btnOverall").addEventListener("click", () => {
      state.school = "";
      state.decade = "";
      state.year = "";
      state.grupo = "";
      state.resultado = "";
      $("filterSchool").value = "";
      $("filterDecade").value = "";
      $("filterGrupo").value = "";
      $("filterResultado").value = "";
      refreshYearSelect();
      applyFiltersAndRecompute();
    });

    $("filterSchool").addEventListener("change", (e) => {
      state.school = e.target.value;
      refreshYearSelect();
      applyFiltersAndRecompute();
    });

    $("filterDecade").addEventListener("change", (e) => {
      state.decade = e.target.value;
      state.year = "";
      refreshYearSelect();
      applyFiltersAndRecompute();
    });

    $("filterYear").addEventListener("change", (e) => {
      state.year = e.target.value;
      applyFiltersAndRecompute();
    });

    $("filterGrupo").addEventListener("change", (e) => {
      state.grupo = e.target.value;
      applyFiltersAndRecompute();
    });

    $("filterResultado").addEventListener("change", (e) => {
      state.resultado = e.target.value;
      applyFiltersAndRecompute();
    });

    document.querySelectorAll(".tab-btn").forEach((btn) => {
      btn.addEventListener("click", () => {
        switchTab(btn.dataset.tab);
      });
    });

    $("mostLimit").addEventListener("change", (e) => {
      state.mostLimit = Number(e.target.value);
      renderMostTable();
    });
    $("mostSort").addEventListener("change", (e) => {
      state.mostSort = e.target.value;
      renderMostTable();
    });
    $("mostSearch").addEventListener("input", (e) => {
      state.mostSearch = e.target.value;
      renderMostTable();
    });

    $("leastMode").addEventListener("change", (e) => {
      state.leastMode = e.target.value;
      state.leastPage = 1;
      renderLeastTable();
    });
    $("leastSort").addEventListener("change", (e) => {
      state.leastSort = e.target.value;
      state.leastPage = 1;
      renderLeastTable();
    });
    $("leastSearch").addEventListener("input", (e) => {
      state.leastSearch = e.target.value;
      state.leastPage = 1;
      renderLeastTable();
    });

    $("leastPagination").addEventListener("click", (e) => {
      const btn = e.target.closest("button[data-least-page]");
      if (!btn || btn.disabled) return;
      state.leastPage = Number(btn.dataset.leastPage);
      renderLeastTable();
    });

    $("rankMinDocs").addEventListener("change", (e) => {
      state.rankMinDocs = Number(e.target.value);
      computeRankingStats();
      renderRankingTab();
    });
    $("rankSortCriterion").addEventListener("change", (e) => {
      state.rankSortCriterion = e.target.value;
      renderRankingTables(state.rankingEligible);
    });
    $("rankHideSchools").addEventListener("change", (e) => {
      state.rankHideSchools = e.target.checked;
      computeRankingStats();
      renderRankingTab();
    });
    $("rankTopLimit").addEventListener("change", (e) => {
      state.rankTopLimit = Number(e.target.value);
      renderRankingTables(state.rankingEligible);
    });
    $("rankHotSearch").addEventListener("input", (e) => {
      state.rankHotSearch = e.target.value;
      renderRankingTables(state.rankingEligible);
    });
    $("rankColdSearch").addEventListener("input", (e) => {
      state.rankColdSearch = e.target.value;
      renderRankingTables(state.rankingEligible);
    });

    $("rankHotBody").addEventListener("click", (e) => {
      const tr = e.target.closest("tr[data-word]");
      if (tr) openWordDrawer(tr.dataset.word);
    });
    $("rankColdBody").addEventListener("click", (e) => {
      const tr = e.target.closest("tr[data-word]");
      if (tr) openWordDrawer(tr.dataset.word);
    });

    $("exactWordInput").addEventListener("input", updateExactWordFeedback);
    $("exactWordInput").addEventListener("keydown", (e) => {
      if (e.key === "Enter") {
        e.preventDefault();
        $("btnAuditExactWord").click();
      }
    });
    $("btnAuditExactWord").addEventListener("click", () => {
      const raw = $("exactWordInput").value.trim().split(/\s+/)[0];
      if (!raw) return;
      const key = normalizeWordKey(raw);
      if (state.wordMap.has(key)) {
        openWordDrawer(key);
      } else {
        updateExactWordFeedback();
      }
    });

    $("mostTableBody").addEventListener("click", (e) => {
      const tr = e.target.closest("tr[data-word]");
      if (tr) openWordDrawer(tr.dataset.word);
    });
    $("leastTableBody").addEventListener("click", (e) => {
      const tr = e.target.closest("tr[data-word]");
      if (tr) openWordDrawer(tr.dataset.word);
    });

    document.body.addEventListener("click", (e) => {
      const wBtn = e.target.closest("[data-open-word]");
      if (wBtn) {
        openWordDrawer(wBtn.dataset.openWord);
        return;
      }
      const decBtn = e.target.closest("[data-set-decade], [data-decade-bar]");
      if (decBtn) {
        const d = decBtn.dataset.setDecade || decBtn.dataset.decadeBar;
        state.decade = state.decade === d ? "" : d;
        state.year = "";
        $("filterDecade").value = state.decade;
        refreshYearSelect();
        applyFiltersAndRecompute();
        return;
      }
      const scRow = e.target.closest("[data-set-school]");
      if (scRow) {
        state.school = scRow.dataset.setSchool;
        $("filterSchool").value = state.school;
        refreshYearSelect();
        applyFiltersAndRecompute();
      }
    });

    $("lyricsSearch").addEventListener("input", (e) => {
      state.lyricsSearch = e.target.value;
      state.lyricsPage = 1;
      renderLyricsTable();
    });
    $("lyricsSort").addEventListener("change", (e) => {
      state.lyricsSort = e.target.value;
      state.lyricsPage = 1;
      renderLyricsTable();
    });
    $("lyricsPagination").addEventListener("click", (e) => {
      const btn = e.target.closest("button[data-lyrics-page]");
      if (!btn || btn.disabled) return;
      state.lyricsPage = Number(btn.dataset.lyricsPage);
      renderLyricsTable();
    });
    $("lyricsTableBody").addEventListener("click", (e) => {
      if (e.target.closest("[data-open-word]") || e.target.closest("a") || e.target.closest("[data-open-school]") || e.target.closest("[data-open-enredo]")) return;
      const tr = e.target.closest("tr.samba-row[data-samba-id]");
      if (!tr) return;
      const id = tr.dataset.sambaId;
      state.expandedSambaId = state.expandedSambaId === id ? null : id;
      renderLyricsTable();
    });

    $("btnCloseDrawer").addEventListener("click", closeWordDrawer);
    $("drawerBackdrop").addEventListener("click", closeWordDrawer);
    document.addEventListener("keydown", (e) => {
      if (e.key === "Escape" && state.drawerWord) {
        closeWordDrawer();
      }
    });
    $("drawerOccurrenceSearch").addEventListener("input", (e) => {
      state.drawerFilter = e.target.value;
      state.drawerLimit = 30;
      renderDrawerOccurrences();
    });
    $("drawerOccurrencesList").addEventListener("click", (e) => {
      const btn = e.target.closest("button[data-toggle-full]");
      if (!btn) return;
      const box = document.getElementById(`full-${btn.dataset.toggleFull}`);
      if (!box) return;
      const isHidden = box.classList.toggle("hidden");
      btn.textContent = isHidden ? "Ver letra completa" : "Ocultar letra completa";
    });
    $("drawerMoreWrap").addEventListener("click", (e) => {
      if (e.target.id === "btnLoadMoreOccurrences") {
        state.drawerLimit += 40;
        renderDrawerOccurrences();
      }
    });
  }

  function openRandomEnredo() {
    if (!state.dbLoaded) {
      ensureMainDbLoaded().then(() => openRandomEnredo());
      return;
    }
    const pool = state.sambas.filter((s) => s.id && s.enredo && String(s.enredo).trim().length > 2);
    if (!pool.length) return;
    const pick = pool[Math.floor(Math.random() * pool.length)];
    if (pick && window.SAMBAS_PROFILES?.openEnredo) {
      window.SAMBAS_PROFILES.openEnredo(pick.id);
      window.scrollTo({ top: 0, behavior: "smooth" });
    }
  }

  let originalRjMethodHtml = null;
  function renderMethodForCircuit(target) {
    const el = $("tab-method");
    if (!el) return;
    if (originalRjMethodHtml === null) {
      originalRjMethodHtml = el.innerHTML;
    }
    if (target === "sp") {
      el.innerHTML = `
        <header class="tem-hero">
          <div class="tem-hero-text">
            <span class="tem-kicker">Metodologia &amp; Fontes · São Paulo</span>
            <h2>Como o acervo de São Paulo foi construído</h2>
            <p>A base paulistana reúne <strong>5.101 desfiles (1949–2027)</strong> de 212 escolas de samba e blocos, cruzando registros históricos da SASP, mapas de notas da Wikipédia/Liga-SP e classificação temática pelo motor lexical do Passarela.</p>
          </div>
        </header>
        <div class="dual-panels" style="margin-top:16px;">
          <article class="data-panel pad-panel">
            <h2>Fontes de Dados (SP)</h2>
            <ul class="method-list">
              <li><strong>Histórico de desfiles (1949–2027):</strong> SASP Carnaval Paulistano (5.101 registros entre Grupo Especial, Acesso 1, Acesso 2, UESP/Bairros e Blocos).</li>
              <li><strong>Notas oficiais por quesito:</strong> 254 mapas completos extraídos de apurações oficiais (2004–2014, 2017–2020 e 2022–2026) no Grupo Especial.</li>
              <li><strong>Letras &amp; sinopses:</strong> 3.003 letras reais e 1.596 sinopses limpas, além de 2.700 áudios MP3 catalogados.</li>
              <li><strong>Identidade visual:</strong> 119 pavilhões oficiais mapeados via Liga-SP / SASP.</li>
              <li><strong>Crítica:</strong> 97 registros de Prêmios da Crítica SP (Melhor Escola e Melhor Samba-Enredo).</li>
            </ul>
          </article>
          <article class="data-panel pad-panel">
            <h2>Auditoria &amp; Classificação Temática</h2>
            <ul class="method-list">
              <li><strong>Auditoria automática:</strong> Validação contra campeãs históricas (1968–2026) com 0 falhas críticas (<code>PASS=15 · FAIL=0</code>).</li>
              <li><strong>Escopo editorial:</strong> Não há previsão estatística 2027 nem simulador de envelopes para SP — apenas dados históricos e temáticos reais.</li>
              <li><strong>Enredos:</strong> Os 5.101 registros são classificados nas mesmas 9 categorias temáticas e dupla camada religiosa (estrito × amplo) utilizadas no acervo do Rio de Janeiro.</li>
            </ul>
          </article>
        </div>
      `;
    } else if (originalRjMethodHtml !== null) {
      el.innerHTML = originalRjMethodHtml;
      renderMethodStats();
    }
  }

  window.SAMBAS_APP = {
    getState: () => state,
    openWordDrawer,
    openRandomEnredo,
    tokenizeText,
    normalizeWordKey,
    removeDiacritics,
    formatNum,
    formatDec,
    escapeHtml,
    isSchoolIdentityWord,
    ensureLyricsLoaded,
    isLyricsLoaded: () => state.lyricsLoaded,
    getLyricById: (id) => (state.lyricsMap && id ? state.lyricsMap[id] : "") || "",
    ensureMainDbLoaded,
    isMainDbLoaded: () => state.dbLoaded,
    showDbLoading,
    BAYES_M,
    setSchoolFilter: (schoolName) => {
      state.school = schoolName;
      $("filterSchool").value = schoolName;
      refreshYearSelect();
      applyFiltersAndRecompute();
    },
    switchTab,
    rehydrateForCircuit,
    renderMethodForCircuit,
    updateNavInkBar,
  };

  document.addEventListener("DOMContentLoaded", () => {
    const methodEl = $("tab-method");
    if (methodEl && originalRjMethodHtml === null) {
      originalRjMethodHtml = methodEl.innerHTML;
    }
    if (!initData()) return;
    bindEvents();
    if (window.SAMBAS_ROUTER?.init) {
      window.SAMBAS_ROUTER.init();
    } else {
      applyFiltersAndRecompute();
    }
    if (!state.dbLoaded) {
      if (typeof window.requestIdleCallback === "function") {
        window.requestIdleCallback(() => ensureMainDbLoaded(), { timeout: 600 });
      } else {
        setTimeout(() => ensureMainDbLoaded(), 80);
      }
    }
    updateNavInkBar(true);
    if (document.fonts?.ready) {
      document.fonts.ready.then(() => updateNavInkBar(true));
    }
    window.addEventListener("resize", () => updateNavInkBar(true));
  });
})();
