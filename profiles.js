(() => {
  "use strict";

  const getApi = () => window.SAMBAS_APP;

  const SCHOOL_THEMES = {
    "portela": { primary: "#0052a5", secondary: "#ffffff", accent: "#38bdf8", textOnPrimary: "#ffffff", colorsLabel: "Azul e Branco", abbr: "POR", bairro: "Madureira / Oswaldo Cruz", founded: 1923 },
    "estacao-primeira-de-mangueira": { primary: "#00843d", secondary: "#e91e79", accent: "#26c485", textOnPrimary: "#ffffff", colorsLabel: "Verde e Rosa", abbr: "MAN", bairro: "Mangueira", founded: 1928 },
    "academicos-do-salgueiro": { primary: "#c8102e", secondary: "#ffffff", accent: "#ff4d6d", textOnPrimary: "#ffffff", colorsLabel: "Vermelho e Branco", abbr: "SAL", bairro: "Tijuca (Andaraí)", founded: 1953 },
    "unidos-do-viradouro": { primary: "#d11a2a", secondary: "#ffffff", accent: "#ff5c6c", textOnPrimary: "#ffffff", colorsLabel: "Vermelho e Branco", abbr: "VIR", bairro: "Barreto (Niterói)", founded: 1946 },
    "beija-flor-de-nilopolis": { primary: "#0057b8", secondary: "#ffffff", accent: "#4da3ff", textOnPrimary: "#ffffff", colorsLabel: "Azul e Branco", abbr: "BEI", bairro: "Nilópolis", founded: 1948 },
    "academicos-do-grande-rio": { primary: "#007a3d", secondary: "#c8102e", accent: "#26c485", textOnPrimary: "#ffffff", colorsLabel: "Verde, Vermelho e Branco", abbr: "GRI", bairro: "Duque de Caxias", founded: 1988 },
    "imperatriz-leopoldinense": { primary: "#006b3f", secondary: "#d4af37", accent: "#e6b32e", textOnPrimary: "#ffffff", colorsLabel: "Verde, Branco e Ouro", abbr: "IMP", bairro: "Ramos", founded: 1959 },
    "unidos-de-vila-isabel": { primary: "#0066b3", secondary: "#ffffff", accent: "#4ea8de", textOnPrimary: "#ffffff", colorsLabel: "Azul e Branco", abbr: "VIL", bairro: "Vila Isabel", founded: 1946 },
    "mocidade-independente-de-padre-miguel": { primary: "#00873e", secondary: "#ffffff", accent: "#34d399", textOnPrimary: "#ffffff", colorsLabel: "Verde e Branco", abbr: "MOC", bairro: "Padre Miguel", founded: 1955 },
    "unidos-da-tijuca": { primary: "#004b87", secondary: "#f2c500", accent: "#f2c500", textOnPrimary: "#ffffff", colorsLabel: "Amarelo Ouro e Azul Pavão", abbr: "TIJ", bairro: "Santo Cristo / Tijuca", founded: 1931 },
    "paraiso-do-tuiuti": { primary: "#0056a3", secondary: "#f5c400", accent: "#f5c400", textOnPrimary: "#ffffff", colorsLabel: "Azul e Amarelo", abbr: "TUI", bairro: "São Cristóvão", founded: 1952 },
    "uniao-de-marica": { primary: "#b71c1c", secondary: "#d4af37", accent: "#e6b32e", textOnPrimary: "#ffffff", colorsLabel: "Vermelho, Branco e Dourado", abbr: "MAR", bairro: "Maricá", founded: 2015 },
    "imperio-serrano": { primary: "#007a3d", secondary: "#ffffff", accent: "#26c485", textOnPrimary: "#ffffff", colorsLabel: "Verde e Branco", abbr: "ISR", bairro: "Madureira (Serrinha)", founded: 1947 },
    "sao-clemente": { primary: "#e0b000", secondary: "#1a1f2b", accent: "#f2c500", textOnPrimary: "#111622", colorsLabel: "Amarelo e Preto", abbr: "SCL", bairro: "Botafogo", founded: 1961 },
    "uniao-da-ilha-do-governador": { primary: "#0057b8", secondary: "#d11a2a", accent: "#4da3ff", textOnPrimary: "#ffffff", colorsLabel: "Azul, Vermelho e Branco", abbr: "UIL", bairro: "Ilha do Governador", founded: 1953 },
    "estacio-de-sa": { primary: "#c8102e", secondary: "#ffffff", accent: "#ff4d6d", textOnPrimary: "#ffffff", colorsLabel: "Vermelho e Branco", abbr: "EST", bairro: "Estácio", founded: 1955 },
    "unidos-do-porto-da-pedra": { primary: "#c8102e", secondary: "#ffffff", accent: "#ff4d6d", textOnPrimary: "#ffffff", colorsLabel: "Vermelho e Branco", abbr: "PPE", bairro: "São Gonçalo", founded: 1978 },
    "caprichosos-de-pilares": { primary: "#0057b8", secondary: "#ffffff", accent: "#4da3ff", textOnPrimary: "#ffffff", colorsLabel: "Azul e Branco", abbr: "CAP", bairro: "Pilares", founded: 1949 },
    "tradicao": { primary: "#0057b8", secondary: "#ffffff", accent: "#38bdf8", textOnPrimary: "#ffffff", colorsLabel: "Azul e Branco", abbr: "TRA", bairro: "Campinho / Jacarepaguá", founded: 1984 },
    "imperio-da-tijuca": { primary: "#007a3d", secondary: "#ffffff", accent: "#26c485", textOnPrimary: "#ffffff", colorsLabel: "Verde e Branco", abbr: "ITJ", bairro: "Tijuca (Formiga)", founded: 1940 },
    "academicos-de-niteroi": { primary: "#0057b8", secondary: "#ffffff", accent: "#4da3ff", textOnPrimary: "#ffffff", colorsLabel: "Azul e Branco", abbr: "NIT", bairro: "Niterói", founded: 2022 },
    "unidos-de-padre-miguel": { primary: "#c8102e", secondary: "#ffffff", accent: "#ff5c6c", textOnPrimary: "#ffffff", colorsLabel: "Vermelho e Branco", abbr: "UPM", bairro: "Padre Miguel", founded: 1957 },
    "academicos-de-santa-cruz": { primary: "#007a3d", secondary: "#ffffff", accent: "#26c485", textOnPrimary: "#ffffff", colorsLabel: "Verde e Branco", abbr: "SCR", bairro: "Santa Cruz", founded: 1959 },
    "academicos-do-cubango": { primary: "#007a3d", secondary: "#ffffff", accent: "#26c485", textOnPrimary: "#ffffff", colorsLabel: "Verde e Branco", abbr: "CUB", bairro: "Cubango (Niterói)", founded: 1959 },
    "academicos-da-rocinha": { primary: "#0057b8", secondary: "#00843d", accent: "#38bdf8", textOnPrimary: "#ffffff", colorsLabel: "Azul, Verde e Branco", abbr: "ROC", bairro: "Rocinha", founded: 1988 },
    "renascer-de-jacarepagua": { primary: "#c8102e", secondary: "#1a1f2b", accent: "#ff5c6c", textOnPrimary: "#ffffff", colorsLabel: "Vermelho, Branco e Preto", abbr: "REN", bairro: "Jacarepaguá", founded: 1992 },
    "arranco": { primary: "#0057b8", secondary: "#ffffff", accent: "#4da3ff", textOnPrimary: "#ffffff", colorsLabel: "Azul e Branco", abbr: "ARR", bairro: "Engenho de Dentro", founded: 1973 },
    "inocentes-de-belford-roxo": { primary: "#0057b8", secondary: "#c8102e", accent: "#4da3ff", textOnPrimary: "#ffffff", colorsLabel: "Azul, Vermelho e Branco", abbr: "INO", bairro: "Belford Roxo", founded: 1993 },
    "unidos-de-bangu": { primary: "#c8102e", secondary: "#ffffff", accent: "#ff4d6d", textOnPrimary: "#ffffff", colorsLabel: "Vermelho e Branco", abbr: "BAN", bairro: "Bangu", founded: 1937 },
    "botafogo-samba-clube": { primary: "#1e2430", secondary: "#ffffff", accent: "#94a3b8", textOnPrimary: "#ffffff", colorsLabel: "Preto e Branco", abbr: "BOT", bairro: "Botafogo", founded: 2018 },
    "em-cima-da-hora": { primary: "#0057b8", secondary: "#ffffff", accent: "#4da3ff", textOnPrimary: "#ffffff", colorsLabel: "Azul e Branco", abbr: "ECH", bairro: "Cavalcanti", founded: 1959 },
    "unidos-da-ponte": { primary: "#0057b8", secondary: "#ffffff", accent: "#4da3ff", textOnPrimary: "#ffffff", colorsLabel: "Azul e Branco", abbr: "PON", bairro: "São João de Meriti", founded: 1952 },
    "unidos-de-lucas": { primary: "#c8102e", secondary: "#d4af37", accent: "#e6b32e", textOnPrimary: "#ffffff", colorsLabel: "Vermelho, Branco e Ouro", abbr: "LUC", bairro: "Parada de Lucas", founded: 1966 },
    "unidos-do-jacarezinho": { primary: "#d81b60", secondary: "#ffffff", accent: "#f472b6", textOnPrimary: "#ffffff", colorsLabel: "Rosa e Branco", abbr: "JAC", bairro: "Jacarezinho", founded: 1966 },
    "lins-imperial": { primary: "#00843d", secondary: "#e91e79", accent: "#26c485", textOnPrimary: "#ffffff", colorsLabel: "Verde e Rosa", abbr: "LIN", bairro: "Lins de Vasconcelos", founded: 1963 },
    "unidos-do-cabucu": { primary: "#0057b8", secondary: "#ffffff", accent: "#4da3ff", textOnPrimary: "#ffffff", colorsLabel: "Azul e Branco", abbr: "CAB", bairro: "Lins (Cabuçu)", founded: 1945 },
    "vigario-geral": { primary: "#0057b8", secondary: "#c8102e", accent: "#4da3ff", textOnPrimary: "#ffffff", colorsLabel: "Azul, Vermelho e Branco", abbr: "VIG", bairro: "Vigário Geral", founded: 1991 },
    "academicos-de-vigario-geral": { primary: "#0057b8", secondary: "#c8102e", accent: "#4da3ff", textOnPrimary: "#ffffff", colorsLabel: "Azul, Vermelho e Branco", abbr: "AVG", bairro: "Vigário Geral", founded: 1991 },
    // --- São Paulo (Grupo Especial / Tradicionais) ---
    "mocidade-alegre": { primary: "#007a3d", secondary: "#c8102e", accent: "#007a3d", textOnPrimary: "#ffffff", colorsLabel: "Verde, Vermelho e Branco", abbr: "MAL", bairro: "Limão", founded: 1967 },
    "gavioes-da-fiel": { primary: "#18181b", secondary: "#ffffff", accent: "#52525b", textOnPrimary: "#ffffff", colorsLabel: "Preto e Branco", abbr: "GAV", bairro: "Bom Retiro", founded: 1969 },
    "dragoes-da-real": { primary: "#b91c1c", secondary: "#18181b", accent: "#b91c1c", textOnPrimary: "#ffffff", colorsLabel: "Vermelho, Preto e Branco", abbr: "DDR", bairro: "Vila Anastácio", founded: 2000 },
    "academicos-do-tatuape": { primary: "#004b87", secondary: "#ffffff", accent: "#004b87", textOnPrimary: "#ffffff", colorsLabel: "Azul e Branco", abbr: "TAT", bairro: "Tatuapé", founded: 1952 },
    "barroca-zona-sul": { primary: "#14532d", secondary: "#db2777", accent: "#14532d", textOnPrimary: "#ffffff", colorsLabel: "Verde e Rosa", abbr: "BZS", bairro: "Vila Guarani", founded: 1974 },
    "tom-maior": { primary: "#c8102e", secondary: "#e0b000", accent: "#c8102e", textOnPrimary: "#ffffff", colorsLabel: "Vermelho, Amarelo e Branco", abbr: "TOM", bairro: "Sumaré", founded: 1973 },
    "estrela-do-terceiro-milenio": { primary: "#1d4ed8", secondary: "#e0b000", accent: "#1d4ed8", textOnPrimary: "#ffffff", colorsLabel: "Azul, Amarelo e Branco", abbr: "ETM", bairro: "Grajaú", founded: 1998 },
    "mocidade-unida-da-mooca": { primary: "#15803d", secondary: "#c8102e", accent: "#15803d", textOnPrimary: "#ffffff", colorsLabel: "Verde, Vermelho e Branco", abbr: "MUM", bairro: "Mooca", founded: 1987 },
    "imperio-de-casa-verde": { primary: "#0057b8", secondary: "#ffffff", accent: "#0057b8", textOnPrimary: "#ffffff", colorsLabel: "Azul e Branco", abbr: "ICV", bairro: "Casa Verde", founded: 1994 },
    "camisa-verde-e-branco": { primary: "#007a3d", secondary: "#ffffff", accent: "#007a3d", textOnPrimary: "#ffffff", colorsLabel: "Verde e Branco", abbr: "CVB", bairro: "Barra Funda", founded: 1953 },
    "colorado-do-bras": { primary: "#c8102e", secondary: "#ffffff", accent: "#c8102e", textOnPrimary: "#ffffff", colorsLabel: "Vermelho e Branco", abbr: "COL", bairro: "Brás", founded: 1975 },
    "vai-vai": { primary: "#18181b", secondary: "#ffffff", accent: "#52525b", textOnPrimary: "#ffffff", colorsLabel: "Preto e Branco", abbr: "VAI", bairro: "Bela Vista / Bixiga", founded: 1930 },
    "rosas-de-ouro": { primary: "#0057b8", secondary: "#db2777", accent: "#0057b8", textOnPrimary: "#ffffff", colorsLabel: "Azul, Rosa e Branco", abbr: "ROS", bairro: "Freguesia do Ó", founded: 1971 },
    "aguia-de-ouro": { primary: "#004b87", secondary: "#d4af37", accent: "#004b87", textOnPrimary: "#ffffff", colorsLabel: "Azul, Branco e Ouro", abbr: "AGO", bairro: "Pompeia", founded: 1976 },
    "academicos-do-tucuruvi": { primary: "#e0b000", secondary: "#004b87", accent: "#004b87", textOnPrimary: "#111622", colorsLabel: "Amarelo, Azul e Branco", abbr: "TUC", bairro: "Tucuruvi", founded: 1976 },
    "perola-negra": { primary: "#b91c1c", secondary: "#004b87", accent: "#b91c1c", textOnPrimary: "#ffffff", colorsLabel: "Vermelho, Azul e Branco", abbr: "PNE", bairro: "Vila Madalena", founded: 1973 },
    "mancha-verde": { primary: "#006b3f", secondary: "#ffffff", accent: "#006b3f", textOnPrimary: "#ffffff", colorsLabel: "Verde e Branco", abbr: "MVE", bairro: "Água Branca", founded: 1995 },
    "nene-de-vila-matilde": { primary: "#0057b8", secondary: "#ffffff", accent: "#0057b8", textOnPrimary: "#ffffff", colorsLabel: "Azul e Branco", abbr: "NVM", bairro: "Vila Matilde", founded: 1949 },
    "x-9-paulistana": { primary: "#007a3d", secondary: "#c8102e", accent: "#007a3d", textOnPrimary: "#ffffff", colorsLabel: "Verde, Vermelho e Branco", abbr: "X9P", bairro: "Parada Inglesa", founded: 1975 },
    "unidos-de-vila-maria": { primary: "#007a3d", secondary: "#0057b8", accent: "#0057b8", textOnPrimary: "#ffffff", colorsLabel: "Verde, Azul e Branco", abbr: "UVM", bairro: "Vila Maria", founded: 1954 },
  };

  const FALLBACK_PALETTES = [
    { primary: "#0057b8", secondary: "#ffffff", accent: "#4da3ff", textOnPrimary: "#ffffff", colorsLabel: "Azul e Branco" },
    { primary: "#c8102e", secondary: "#ffffff", accent: "#ff5c6c", textOnPrimary: "#ffffff", colorsLabel: "Vermelho e Branco" },
    { primary: "#007a3d", secondary: "#ffffff", accent: "#26c485", textOnPrimary: "#ffffff", colorsLabel: "Verde e Branco" },
    { primary: "#006b3f", secondary: "#d4af37", accent: "#e6b32e", textOnPrimary: "#ffffff", colorsLabel: "Verde e Ouro" },
    { primary: "#6d28d9", secondary: "#ffffff", accent: "#a78bfa", textOnPrimary: "#ffffff", colorsLabel: "Roxo e Branco" },
  ];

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
  const QUESITO_KEYS = Object.keys(QUESITO_LABELS);

  const ROLE_DEFS = [
    { key: "carnavalesco", label: "Carnavalescos", shortLabel: "Carnavalesco", quesitos: ["alegorias", "fantasias", "enredo"] },
    { key: "interprete", label: "Intérpretes", shortLabel: "Intérprete", quesitos: ["samba", "harmonia"] },
    { key: "direcao_bateria", label: "Mestres de Bateria", shortLabel: "Mestre de Bateria", quesitos: ["bateria"] },
    { key: "casal_mspb", label: "Mestre-Sala & PB", shortLabel: "1º Casal MS/PB", quesitos: ["mspb"] },
    { key: "comissao_frente", label: "Comissão de Frente", shortLabel: "Comissão de Frente", quesitos: ["comissao"] },
    { key: "direcao_carnaval", label: "Direção de Carnaval", shortLabel: "Dir. de Carnaval", quesitos: ["evolucao", "harmonia"] },
    { key: "direcao_harmonia", label: "Direção de Harmonia", shortLabel: "Dir. de Harmonia", quesitos: ["harmonia", "evolucao"] },
    { key: "rainha_bateria", label: "Rainhas de Bateria", shortLabel: "Rainha de Bateria", quesitos: ["bateria"] },
    { key: "presidente", label: "Presidentes", shortLabel: "Presidente", quesitos: [] },
    { key: "compositores", label: "Compositores", shortLabel: "Compositor", quesitos: ["samba"] },
  ];
  const ROLE_MAP = new Map(ROLE_DEFS.map((r) => [r.key, r]));

  const SCHOOL_SUBTABS = [
    { key: "overview", label: "Visão Geral", roleKey: null },
    { key: "carnavalesco", label: "Carnavalescos", roleKey: "carnavalesco" },
    { key: "interprete", label: "Intérpretes", roleKey: "interprete" },
    { key: "direcao_bateria", label: "Mestres de Bateria", roleKey: "direcao_bateria" },
    { key: "casal_mspb", label: "Mestre-Sala & PB", roleKey: "casal_mspb" },
    { key: "comissao_frente", label: "Comissão de Frente", roleKey: "comissao_frente" },
    { key: "direcao_geral", label: "Direção & Harmonia", roleKey: "direcao_geral" },
    { key: "compositores", label: "Compositores", roleKey: "compositores" },
    { key: "desfiles", label: "Todos os Desfiles", roleKey: null },
  ];

  const profState = {
    built: false,
    schoolsMap: new Map(),
    schoolsList: [],
    schoolByName: new Map(),
    peopleMap: new Map(),
    peopleList: [],
    recordsById: new Map(),
    recordsList: [],
    viewMode: "home", // "home" | "school" | "person" | "enredo"
    selectedSchoolSlug: "portela",
    schoolSubTab: "overview",
    dirSubFilter: "all",
    selectedPersonKey: "",
    selectedEnredoId: "",
    navStack: [],
    dirMode: "schools", // "schools" | "people"
    dirQuery: "",
    dirRoleFilter: "all",
    expandedRecordId: null,
  };

  function hashStr(str) {
    let h = 2166136261;
    for (let i = 0; i < str.length; i++) {
      h ^= str.charCodeAt(i);
      h = Math.imul(h, 16777619);
    }
    return h >>> 0;
  }

  function makeAbbr(name) {
    const api = getApi();
    const skip = new Set(["de", "da", "do", "dos", "das", "e", "em"]);
    const words = api.removeDiacritics(name || "").toUpperCase().split(/[^A-Z0-9]+/).filter((w) => w && !skip.has(w.toLowerCase()));
    if (!words.length) return "RJ";
    if (words.length === 1) return words[0].slice(0, 3);
    const cleaned = words.filter((w) => !["GREMIO", "RECREATIVO", "ESCOLA", "SAMBA", "ACADEMICOS", "UNIDOS", "UNIAO", "ESTACAO", "PRIMEIRA"].includes(w));
    const use = cleaned.length ? cleaned : words;
    if (use.length === 1) return use[0].slice(0, 3);
    return use.slice(0, 3).map((w) => w[0]).join("");
  }

  function getSchoolTheme(slug, name) {
    if (SCHOOL_THEMES[slug]) return SCHOOL_THEMES[slug];
    const pal = FALLBACK_PALETTES[hashStr(slug || name || "rj") % FALLBACK_PALETTES.length];
    const isSp = window.PASSARELA_CIRCUITS?.getActive?.() === "sp";
    return {
      ...pal,
      abbr: makeAbbr(name || slug),
      bairro: isSp ? "São Paulo" : "Rio de Janeiro",
      founded: null,
    };
  }

  function renderClubCrestSvg(theme, size = 58, slug = "", schoolName = "") {
    const api = getApi();
    const logoUrl = slug && window.SCHOOL_LOGOS ? window.SCHOOL_LOGOS[slug] : "";
    if (logoUrl) {
      return `<span class="school-logo-frame" style="width:${size}px;height:${size}px;"><img class="school-logo-img" src="${api.escapeHtml(logoUrl)}" alt="Escudo ${api.escapeHtml(schoolName || slug)}" loading="lazy" decoding="async"></span>`;
    }
    const p = theme.primary;
    const s = theme.secondary;
    const t = theme.textOnPrimary || "#ffffff";
    const strokeCol = s.toLowerCase() === p.toLowerCase() ? theme.accent : s;
    const gid = `cg-${hashStr(theme.abbr + p + s)}`;
    return `<svg class="fm-crest-svg" viewBox="0 0 64 72" width="${size}" height="${Math.round(size * 1.125)}" aria-hidden="true">
      <defs>
        <clipPath id="${gid}">
          <path d="M8 6 H56 V36 C56 54 32 66 32 66 C32 66 8 54 8 36 Z"/>
        </clipPath>
      </defs>
      <path d="M6 4 H58 V36 C58 56 32 69 32 69 C32 69 6 56 6 36 Z" fill="${p}" stroke="${strokeCol}" stroke-width="3.2"/>
      <g clip-path="url(#${gid})">
        <polygon points="32,4 58,4 58,69 32,69" fill="${s}" fill-opacity="0.22"/>
        <path d="M4 46 L60 18 L60 28 L4 56 Z" fill="${s}" fill-opacity="0.28"/>
      </g>
      <text x="32" y="42" text-anchor="middle" font-family="Barlow Condensed, Source Sans 3, sans-serif" font-weight="800" font-size="18" letter-spacing="0.5" fill="${t}" stroke="rgba(11,15,23,0.45)" stroke-width="2" paint-order="stroke">${theme.abbr}</text>
    </svg>`;
  }

  function normPersonKey(name) {
    const api = getApi();
    return api.removeDiacritics(String(name || ""))
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, " ")
      .replace(/\s+/g, " ")
      .trim();
  }

  function splitPersonNames(raw) {
    if (!raw) return [];
    let s = String(raw).trim();
    const low = s.toLowerCase();
    if (!s || low.includes("???") || low.includes("não informado") || low.includes("nao informado")) {
      return [];
    }
    // Extract people listed inside "Comissão de Carnaval (Nome A, Nome B)"
    s = s.replace(/comiss[ãa]o\s+(?:de\s+carnaval|t[ée]cnica)?\s*\(([^)]+)\)/gi, "$1");
    s = s.replace(/\([^)]*\)/g, " ");
    const parts = s.split(/\s*(?:,|\be\b|&|\/|;)\s*/i);
    const out = [];
    for (const part of parts) {
      const clean = part.replace(/^[-–•\s]+|[-–•\s]+$/g, "").trim();
      const clow = normPersonKey(clean);
      if (!clow || clow.length < 3) continue;
      if (
        clow === "comissao" ||
        clow === "comissao de carnaval" ||
        clow === "nao divulgado" ||
        clow === "a definir" ||
        clow === "sem carnavalesco" ||
        clow === "propria escola" ||
        clow === "ninguem" ||
        clow === "mesma" ||
        clow === "idem" ||
        /^\d+$/.test(clow)
      ) {
        continue;
      }
      out.push(clean);
    }
    return out;
  }

  function noteToFm20(note) {
    if (note == null || Number.isNaN(note)) return null;
    // Map official LIESA ~9.30–10.00 scale to FM 1–20
    const raw = Math.round(1 + ((Number(note) - 9.15) / 0.85) * 19);
    return Math.max(1, Math.min(20, raw));
  }

  function fmAttrClass(score) {
    if (score >= 16) return "attr-elite";
    if (score >= 12) return "attr-good";
    if (score >= 8) return "attr-avg";
    return "attr-low";
  }

  function formPillClass(s) {
    if (s.is2027) return "form-2027";
    if (s.is_campea) return "form-win";
    if (s.is_podio) return "form-pod";
    if (s.posicao != null && s.posicao <= 6 && s.grupo === "Grupo Especial") return "form-top6";
    if (s.is_bottom) return "form-low";
    return "form-mid";
  }

  function buildIndex() {
    if (profState.built) return { schoolsMap: profState.schoolsMap, peopleMap: profState.peopleMap };
    const db = window.SAMBAS_DB;
    if (!db?.sambas) return { schoolsMap: profState.schoolsMap, peopleMap: profState.peopleMap };

    const schoolsMap = new Map();
    const schoolByName = new Map();
    const peopleMap = new Map();

    const ensureSchool = (slug, name) => {
      let sc = schoolsMap.get(slug);
      if (!sc) {
        sc = {
          slug,
          name,
          theme: getSchoolTheme(slug, name),
          records: [],
          forecast2027: null,
          titles: 0,
          titlesGE: 0,
          podiums: 0,
          estandartes: 0,
          scoreSum: 0,
          scoreCount: 0,
          recentForm: [],
          quesitosFm: {},
          currentRoles: new Map(),
          roleRecords: new Map(ROLE_DEFS.map((r) => [r.key, []])),
          roleLeaderboard: new Map(ROLE_DEFS.map((r) => [r.key, new Map()])),
        };
        schoolsMap.set(slug, sc);
        schoolByName.set(name, slug);
      }
      return sc;
    };

    const ensurePerson = (key, rawDisplay) => {
      let p = peopleMap.get(key);
      if (!p) {
        p = {
          key,
          nameVotes: new Map(),
          name: rawDisplay,
          records: [], // one per parade where person had >= 1 role
          appearances: [], // one per (parade, roleKey)
          rolesCount: new Map(),
          schoolsMap: new Map(),
          collaboratorsMap: new Map(),
          titles: 0,
          titlesGE: 0,
          podiums: 0,
          scoreSum: 0,
          scoreCount: 0,
          deltaSum: 0,
          deltaCount: 0,
          quesitosFm: {},
          latestYear: 0,
          currentSchoolSlug: "",
          currentSchoolName: "",
          currentRoles: [],
          primaryRoleKey: "carnavalesco",
        };
        peopleMap.set(key, p);
      }
      p.nameVotes.set(rawDisplay, (p.nameVotes.get(rawDisplay) || 0) + 1);
      return p;
    };

    const combined = db.sambas.map((s) => ({ ...s, is2027: false }));
    const fc27 = window.FORECAST_2027?.schools || [];
    for (const s27 of fc27) {
      combined.push({
        id: s27.id,
        year: 2027,
        decade: 2020,
        school_slug: s27.school_slug,
        school: s27.school,
        grupo: s27.grupo || "Grupo Especial",
        enredo: s27.enredo,
        compositores: s27.compositores,
        carnavalesco: s27.carnavalesco,
        interprete: s27.interprete,
        dia_desfile: s27.dia_desfile,
        ordem_desfile: s27.ordem_desfile,
        letra: s27.letra,
        source: s27.source || "Sambario",
        source_url: s27.source_url,
        sinopse_url: s27.sinopse_url,
        sinopse_overlap: s27.sinopse_overlap,
        nota_critica_2027: s27.nota_critica_2027,
        prob_campea: s27.prob_campea,
        prob_top6: s27.prob_top6,
        ic80_min: s27.ic80_min,
        ic80_max: s27.ic80_max,
        rank_projetado: s27.rank_projetado,
        quesitos_proj: s27.quesitos_proj,
        minidesfile_2027: s27.minidesfile_2027,
        word_count: s27.word_count,
        vocab_unico: s27.vocab_unico,
        is2027: true,
      });
    }

    const edIndex = window.ENREDOS_EDITORIAL?.index || {};
    const edById = window.ENREDOS_EDITORIAL?.byId || {};
    profState.recordsById = new Map();
    profState.recordsList = combined;
    for (const rec of combined) {
      const compFull = edById[rec.id]?.compositores_full || edIndex[rec.id]?.compositores_full;
      if (compFull) {
        rec.compositores = compFull;
      }
      if (rec.id) profState.recordsById.set(rec.id, rec);
    }

    // Group appearances per (person, paradeId) to avoid double counting multiple roles in same year
    const personParadeRoles = new Map();

    for (const rec of combined) {
      const sc = ensureSchool(rec.school_slug, rec.school);
      if (rec.is2027) sc.forecast2027 = rec;
      sc.records.push(rec);

      if (!rec.is2027) {
        if (rec.is_campea) {
          sc.titles += 1;
          if (rec.grupo === "Grupo Especial") sc.titlesGE += 1;
        }
        if (rec.is_podio) sc.podiums += 1;
        sc.estandartes += (rec.estandarte_total || rec.premios_total || 0);
        if (rec.rank_score != null) {
          sc.scoreSum += rec.rank_score;
          sc.scoreCount += 1;
        }
      }

      const peopleInThisParade = [];
      for (const rDef of ROLE_DEFS) {
        const rawVal = rec[rDef.key];
        if (!rawVal) continue;
        const names = splitPersonNames(rawVal);
        if (!names.length) continue;

        const parsedEntries = [];
        for (const nm of names) {
          const pk = normPersonKey(nm);
          const person = ensurePerson(pk, nm);
          parsedEntries.push({ key: pk, name: nm, person });

          person.rolesCount.set(rDef.key, (person.rolesCount.get(rDef.key) || 0) + 1);
          person.appearances.push({ rec, roleKey: rDef.key, rawRole: rawVal });

          const mapKey = `${pk}::${rec.id}`;
          if (!personParadeRoles.has(mapKey)) {
            personParadeRoles.set(mapKey, { person, rec, roleKeys: [] });
          }
          personParadeRoles.get(mapKey).roleKeys.push(rDef.key);

          // School leaderboard per role (using historical parades; include 2027 count lightly or track latestYear)
          const lb = sc.roleLeaderboard.get(rDef.key);
          let agg = lb.get(pk);
          if (!agg) {
            agg = { key: pk, person, years: [], minYear: rec.year, maxYear: rec.year, nHist: 0, wins: 0, pods: 0, scoreSum: 0, scoreN: 0, qSum: 0, qN: 0, has2027: false };
            lb.set(pk, agg);
          }
          agg.years.push(rec.year);
          if (rec.year < agg.minYear) agg.minYear = rec.year;
          if (rec.year > agg.maxYear) agg.maxYear = rec.year;
          if (rec.is2027) {
            agg.has2027 = true;
          } else {
            agg.nHist += 1;
            if (rec.is_campea) agg.wins += 1;
            if (rec.is_podio) agg.pods += 1;
            if (rec.rank_score != null) {
              agg.scoreSum += rec.rank_score;
              agg.scoreN += 1;
            }
            if (rec.notas_quesitos && rDef.quesitos.length) {
              const qVals = rDef.quesitos.map((qk) => rec.notas_quesitos[qk]).filter((v) => v != null);
              if (qVals.length) {
                agg.qSum += qVals.reduce((a, b) => a + b, 0) / qVals.length;
                agg.qN += 1;
              }
            }
          }
          peopleInThisParade.push({ pk, roleKey: rDef.key, person });
        }

        sc.roleRecords.get(rDef.key).push({
          rec,
          raw: rawVal,
          people: parsedEntries,
        });
      }

      // Collaborators graph (exclude large composer teams from polluting main staff co-workers unless same composer)
      for (const a of peopleInThisParade) {
        if (a.roleKey === "compositores" && peopleInThisParade.filter((x) => x.roleKey === "compositores").length > 8) continue;
        for (const b of peopleInThisParade) {
          if (a.pk === b.pk) continue;
          if (b.roleKey === "compositores" && a.roleKey !== "compositores") continue;
          let entry = a.person.collaboratorsMap.get(b.pk);
          if (!entry) {
            entry = { key: b.pk, person: b.person, count: 0, wins: 0, lastYear: rec.year, roles: new Set() };
            a.person.collaboratorsMap.set(b.pk, entry);
          }
          entry.count += 1;
          if (rec.is_campea) entry.wins += 1;
          if (rec.year > entry.lastYear) entry.lastYear = rec.year;
          entry.roles.add(b.roleKey);
        }
      }
    }

    // Finalize person parade records & stats
    for (const { person, rec, roleKeys } of personParadeRoles.values()) {
      person.records.push({ rec, roleKeys });
      if (!rec.is2027) {
        if (rec.is_campea) {
          person.titles += 1;
          if (rec.grupo === "Grupo Especial") person.titlesGE += 1;
        }
        if (rec.is_podio) person.podiums += 1;
        if (rec.rank_score != null) {
          person.scoreSum += rec.rank_score;
          person.scoreCount += 1;
        }
        if (rec.delta_escola != null) {
          person.deltaSum += rec.delta_escola;
          person.deltaCount += 1;
        }
      }
      let stint = person.schoolsMap.get(rec.school_slug);
      if (!stint) {
        stint = { slug: rec.school_slug, school: rec.school, minYear: rec.year, maxYear: rec.year, count: 0, wins: 0, pods: 0, scoreSum: 0, scoreN: 0, roles: new Set() };
        person.schoolsMap.set(rec.school_slug, stint);
      }
      if (rec.year < stint.minYear) stint.minYear = rec.year;
      if (rec.year > stint.maxYear) stint.maxYear = rec.year;
      if (!rec.is2027) {
        stint.count += 1;
        if (rec.is_campea) stint.wins += 1;
        if (rec.is_podio) stint.pods += 1;
        if (rec.rank_score != null) {
          stint.scoreSum += rec.rank_score;
          stint.scoreN += 1;
        }
      } else {
        stint.has2027 = true;
      }
      for (const rk of roleKeys) stint.roles.add(rk);
    }

    // Helper for FM 1-20 attributes across quesitos from a set of parades
    const computeQuesitosFm = (parades) => {
      const qOut = {};
      for (const qk of QUESITO_KEYS) {
        let wSum = 0;
        let wTot = 0;
        let cnt = 0;
        for (const r of parades) {
          const val = r.notas_quesitos?.[qk];
          if (val == null) continue;
          const age = Math.max(0, 2026 - r.year);
          const w = Math.exp(-age / 7.5);
          wSum += val * w;
          wTot += w;
          cnt += 1;
        }
        if (cnt > 0) {
          const avg = wSum / wTot;
          qOut[qk] = { label: QUESITO_LABELS[qk], avg, count: cnt, fm: noteToFm20(avg) };
        }
      }
      return qOut;
    };

    // Finalize schools
    for (const sc of schoolsMap.values()) {
      sc.records.sort((a, b) => b.year - a.year);
      sc.avgScore = sc.scoreCount ? sc.scoreSum / sc.scoreCount : null;
      sc.recentForm = sc.records.filter((r) => !r.is2027 && r.posicao != null).slice(0, 6);
      sc.quesitosFm = computeQuesitosFm(sc.records.filter((r) => !r.is2027));
      for (const rDef of ROLE_DEFS) {
        const list = sc.roleRecords.get(rDef.key);
        list.sort((a, b) => b.rec.year - a.rec.year);
        if (list.length) {
          sc.currentRoles.set(rDef.key, list[0]);
        }
      }
      sc.histCount = sc.records.filter((r) => !r.is2027).length;
      sc.minYear = sc.records.length ? sc.records[sc.records.length - 1].year : 2027;
      sc.maxYear = sc.records.length ? sc.records[0].year : 2027;
    }

    // Finalize people
    for (const p of peopleMap.values()) {
      // Pick most frequent (accented preferred) spelling
      let bestName = p.name;
      let bestVotes = -1;
      for (const [nm, v] of p.nameVotes.entries()) {
        if (v > bestVotes || (v === bestVotes && nm.length >= bestName.length)) {
          bestVotes = v;
          bestName = nm;
        }
      }
      p.name = bestName;
      p.records.sort((a, b) => b.rec.year - a.rec.year || a.rec.school.localeCompare(b.rec.school, "pt-BR"));
      p.latestYear = p.records.length ? p.records[0].rec.year : 0;
      if (p.records.length) {
        p.currentSchoolSlug = p.records[0].rec.school_slug;
        p.currentSchoolName = p.records[0].rec.school;
        p.currentRoles = p.records[0].roleKeys;
      }
      const roleSorted = Array.from(p.rolesCount.entries()).sort((a, b) => b[1] - a[1]);
      p.primaryRoleKey = roleSorted.length ? roleSorted[0][0] : "carnavalesco";
      p.avgScore = p.scoreCount ? p.scoreSum / p.scoreCount : null;
      p.avgDelta = p.deltaCount ? p.deltaSum / p.deltaCount : null;
      p.histCount = p.records.filter((x) => !x.rec.is2027).length;
      p.minYear = p.records.length ? p.records[p.records.length - 1].rec.year : 2027;
      p.maxYear = p.records.length ? p.records[0].rec.year : 2027;
      p.stints = Array.from(p.schoolsMap.values()).sort((a, b) => b.maxYear - a.maxYear || b.count - a.count);
      p.collaborators = Array.from(p.collaboratorsMap.values()).sort((a, b) => b.count - a.count || b.wins - a.wins).slice(0, 12);
      p.quesitosFm = computeQuesitosFm(p.records.map((x) => x.rec).filter((r) => !r.is2027));
    }

    profState.schoolsMap = schoolsMap;
    profState.schoolByName = schoolByName;
    profState.schoolsList = Array.from(schoolsMap.values()).sort((a, b) => {
      const a27 = a.forecast2027 ? 1 : 0;
      const b27 = b.forecast2027 ? 1 : 0;
      return b27 - a27 || b.titlesGE - a.titlesGE || b.titles - a.titles || b.histCount - a.histCount;
    });
    profState.peopleMap = peopleMap;
    profState.peopleList = Array.from(peopleMap.values()).sort((a, b) => {
      const aRecent = a.latestYear >= 2026 ? 1 : 0;
      const bRecent = b.latestYear >= 2026 ? 1 : 0;
      return (b.histCount + (b.has2027 ? 1 : 0)) - (a.histCount + (a.has2027 ? 1 : 0)) || bRecent - aRecent || b.titles - a.titles;
    });
    profState.built = true;
    return { schoolsMap: profState.schoolsMap, peopleMap: profState.peopleMap };
  }

  function makeEnredoLink(rec) {
    const api = getApi();
    if (!rec) return "";
    return `<button type="button" class="entity-link enredo-link" data-open-enredo="${api.escapeHtml(rec.id)}" title="Abrir página do enredo">${api.escapeHtml(rec.enredo)}</button>`;
  }

  function makeSchoolChip(slug, name, compact = false) {
    const api = getApi();
    const sc = profState.schoolsMap.get(slug);
    const theme = sc ? sc.theme : getSchoolTheme(slug, name);
    return `<button type="button" class="school-chip ${compact ? "school-chip-compact" : ""}" data-open-school="${api.escapeHtml(slug)}" style="--chip-col:${theme.primary};--chip-sec:${theme.secondary};" title="Abrir perfil FM de ${api.escapeHtml(name)}">
      <span class="school-dot" style="background:${theme.primary};border-color:${theme.secondary};"></span>
      <span>${api.escapeHtml(name)}</span>
    </button>`;
  }

  function getPersonPhoto(key) {
    return window.PERSON_PHOTOS?.[key] || null;
  }

  function getInitials(name) {
    return String(name || "")
      .split(/\s+/)
      .filter(Boolean)
      .slice(0, 2)
      .map((w) => w[0])
      .join("")
      .toUpperCase() || "?";
  }

  function renderPersonAvatarHtml(key, displayName, theme, size = "lg") {
    const api = getApi();
    const photo = getPersonPhoto(key);
    const initials = getInitials(displayName);
    const clsSize = size === "sm" ? " is-sm" : "";
    const style = `background:${theme.primary};border-color:${theme.secondary};color:${theme.textOnPrimary};`;
    if (photo?.url) {
      return `<div class="fm-person-avatar${clsSize} has-photo" style="${style}" data-initials="${api.escapeHtml(initials)}">
        <img class="fm-person-photo" src="${api.escapeHtml(photo.url)}" alt="${api.escapeHtml(displayName)}" loading="lazy" decoding="async" onerror="this.parentElement.classList.remove('has-photo');this.parentElement.textContent=this.parentElement.dataset.initials;">
      </div>`;
    }
    return `<div class="fm-person-avatar${clsSize}" style="${style}">${api.escapeHtml(initials)}</div>`;
  }

  function makePersonChip(key, displayName, showMiniPhoto = false) {
    const api = getApi();
    const p = profState.peopleMap.get(key);
    const label = p ? p.name : displayName;
    const photo = showMiniPhoto ? getPersonPhoto(key) : null;
    const miniImg = photo?.url
      ? `<img class="fm-mini-avatar" src="${api.escapeHtml(photo.url)}" alt="" loading="lazy" decoding="async">`
      : "";
    return `<button type="button" class="person-chip${miniImg ? " has-avatar" : ""}" data-open-person="${api.escapeHtml(key)}" title="Abrir perfil FM de ${api.escapeHtml(label)}">${miniImg}${api.escapeHtml(label)}</button>`;
  }

  function makePersonChipsFromRaw(rawVal, opts = {}) {
    const api = getApi();
    if (!rawVal) return '<span class="pct-sub">—</span>';
    const names = splitPersonNames(rawVal);
    if (!names.length) return api.escapeHtml(rawVal);
    const showMini = Boolean(opts && opts.showMiniPhoto);
    return names.map((nm) => makePersonChip(normPersonKey(nm), nm, showMini)).join(" ");
  }

  function renderFormPills(records) {
    const valid = (records || []).filter((r) => !r.is2027 && r.posicao != null);
    if (!valid.length) return '<span class="pct-sub">Sem forma recente</span>';
    return `<div class="fm-form-strip">${valid.map((r) => {
      const cls = formPillClass(r);
      const lbl = `${r.posicao}º`;
      const title = `${r.year} · ${r.school}: ${r.posicao}º (${r.grupo})`;
      return `<span class="fm-form-pill ${cls}" title="${getApi().escapeHtml(title)}"><em>${String(r.year).slice(-2)}</em><strong>${lbl}</strong></span>`;
    }).join("")}</div>`;
  }

  function renderQuesitosFmPanel(qMap, title) {
    const api = getApi();
    const entries = QUESITO_KEYS.map((k) => qMap[k]).filter(Boolean);
    if (!entries.length) {
      return `<article class="data-panel pad-panel">
        <h2>${title}</h2>
        <p class="panel-desc">Notas oficiais por quesito indisponíveis para este recorte.</p>
      </article>`;
    }
    const itemsHtml = entries.map((q) => {
      const pct = Math.round((q.fm / 20) * 100);
      const cls = fmAttrClass(q.fm);
      return `<div class="fm-attr-row">
        <div class="fm-attr-info">
          <span class="fm-attr-name">${api.escapeHtml(q.label)}</span>
          <span class="pct-sub">média ${api.formatDec(q.avg, 2)} (${q.count}×)</span>
        </div>
        <div class="fm-attr-meter">
          <div class="bar-track"><div class="bar-fill fm-fill-${cls}" style="width:${pct}%"></div></div>
        </div>
        <span class="fm-attr-score ${cls}">${q.fm}</span>
      </div>`;
    }).join("");
    return `<article class="data-panel pad-panel">
      <h2>${title}</h2>
      <p class="panel-desc" style="margin-bottom:12px;">Escala editorial (1–20) ponderada por notas oficiais dos jurados nos desfiles recentes.</p>
      <div class="fm-attr-grid">${itemsHtml}</div>
    </article>`;
  }

  function renderParadeLogTable(items, showSchoolCol = false, showRolesList = null) {
    const api = getApi();
    if (!items.length) {
      return '<p class="empty-cell">Nenhum desfile encontrado.</p>';
    }
    const rows = [];
    for (let idx = 0; idx < items.length; idx++) {
      const item = items[idx];
      const rec = item.rec || item;
      const roleTags = showRolesList && showRolesList[idx]
        ? showRolesList[idx].map((rk) => `<span class="badge badge-role">${api.escapeHtml(ROLE_MAP.get(rk)?.shortLabel || rk)}</span>`).join(" ")
        : "";
      const rowKey = `${rec.id}-${idx}`;
      const isExp = profState.expandedRecordId === rowKey;

      let posCell = '<span class="pct-sub">—</span>';
      if (rec.is2027) {
        posCell = `<span class="badge badge-2027">Proj. #${rec.rank_projetado || "?"} (${api.formatDec(rec.prob_campea || 0, 1)}%)</span>`;
      } else if (rec.posicao != null) {
        const cls = rec.is_campea ? "badge-champea" : rec.is_podio ? "badge-podio" : "badge-grupo";
        const tot = rec.total_grupo ? `/${rec.total_grupo}` : "";
        posCell = `<span class="badge ${cls}">${rec.posicao}º${tot}${rec.is_campea ? " ★" : ""}</span>`;
      }

      const ptsCell = rec.pontos != null ? api.formatDec(rec.pontos, 1) : (rec.is2027 && rec.nota_critica_2027 != null ? `Crít. ${api.formatDec(rec.nota_critica_2027, 2)}` : "—");

      rows.push(`<tr class="clickable-row" data-prof-expand="${api.escapeHtml(rowKey)}">
        <td class="col-num"><strong>${rec.year}</strong></td>
        ${showSchoolCol ? `<td>${makeSchoolChip(rec.school_slug, rec.school, true)}</td>` : ""}
        ${showRolesList ? `<td>${roleTags}</td>` : ""}
        <td>${makeEnredoLink(rec, true)}${rec.carnavalesco && !showRolesList ? `<div class="pct-sub" style="margin-left:0;">Carnavalesco: ${makePersonChipsFromRaw(rec.carnavalesco)}</div>` : ""}</td>
        <td><span class="badge badge-grupo">${api.escapeHtml(rec.grupo || "—")}</span></td>
        <td>${posCell}</td>
        <td class="col-num">${ptsCell}</td>
      </tr>`);

      if (isExp) {
        const colSpan = 5 + (showSchoolCol ? 1 : 0) + (showRolesList ? 1 : 0);
        const fichaParts = [];
        for (const rDef of ROLE_DEFS) {
          if (rec[rDef.key]) {
            fichaParts.push(`<div class="ficha-item"><span>${api.escapeHtml(rDef.shortLabel)}</span><div>${makePersonChipsFromRaw(rec[rDef.key])}</div></div>`);
          }
        }
        if (rec.ordem_desfile || rec.dia_desfile) {
          fichaParts.push(`<div class="ficha-item"><span>Ordem</span><strong>${rec.ordem_desfile ? rec.ordem_desfile + "ª " : ""}${api.escapeHtml(rec.dia_desfile || "")}</strong></div>`);
        }
        const audioHtml = rec.audio_url
          ? `<div class="audio-box"><span class="pct-sub" style="margin-left:0;">Áudio:</span><audio controls preload="none" src="${api.escapeHtml(rec.audio_url)}"></audio></div>`
          : "";
        rows.push(`<tr class="lyric-detail-row">
          <td colspan="${colSpan}">
            <div class="ficha-grid">${fichaParts.join("")}</div>
            ${audioHtml}
            <pre class="lyric-full-text">${api.escapeHtml(rec.letra || "Letra indisponível.")}</pre>
          </td>
        </tr>`);
      }
    }
    return `<div class="table-scroll">
      <table class="data-table parade-log-table">
        <thead>
          <tr>
            <th class="col-num">Ano</th>
            ${showSchoolCol ? "<th>Escola</th>" : ""}
            ${showRolesList ? "<th>Função</th>" : ""}
            <th>Enredo</th>
            <th>Grupo</th>
            <th>Posição</th>
            <th class="col-num">Pontos</th>
          </tr>
        </thead>
        <tbody>${rows.join("")}</tbody>
      </table>
    </div>`;
  }

  // ---------------- VIEW 1: DIRECTORY (ESCOLAS + PESSOAS) ----------------
  function renderDirectoryView() {
    const api = getApi();
    const isSp = window.PASSARELA_CIRCUITS?.getActive?.() === "sp";
    const qNorm = normPersonKey(profState.dirQuery);
    const ge2027 = profState.schoolsList.filter((s) => s.forecast2027);

    let featuredSchools = ge2027;
    if (!featuredSchools.length && isSp) {
      featuredSchools = profState.schoolsList
        .filter((s) => s.records?.some((r) => (r.year === 2026 || r.year === 2027) && r.grupo === "Grupo Especial"))
        .sort((a, b) => {
          const r26a = a.records.find((r) => r.year === 2026 && r.grupo === "Grupo Especial");
          const r26b = b.records.find((r) => r.year === 2026 && r.grupo === "Grupo Especial");
          const pa = r26a?.posicao ?? 99;
          const pb = r26b?.posicao ?? 99;
          return pa - pb || a.name.localeCompare(b.name, "pt-BR");
        })
        .slice(0, 14);
    }

    const geCards = featuredSchools.map((sc) => {
      const f27 = sc.forecast2027;
      const r27 = sc.records?.find((r) => r.year === 2027);
      const r26 = sc.records?.find((r) => r.year === 2026 && r.grupo === "Grupo Especial") || sc.records?.find((r) => r.year === 2026);
      const latestRec = f27 || r27 || r26 || sc.records?.[0];
      const badgeHtml = f27
        ? `<span class="badge badge-2027">2027 #${f27.rank_projetado} · ${api.formatDec(f27.prob_campea, 1)}% título</span>`
        : r26?.posicao != null
          ? `<span class="badge badge-2027">2026: ${r26.posicao}º lugar${r26.pontos != null ? ` · ${api.formatDec(r26.pontos, 1)} pts` : ""}</span>`
          : `<span class="badge badge-2027">${sc.titlesGE}× Grupo Especial</span>`;
      const subMeta = f27
        ? (f27.carnavalesco || "—")
        : (latestRec?.carnavalesco || (sc.theme.bairro ? sc.theme.bairro : "Grupo Especial SP"));
      const enredoLinkHtml = latestRec?.id && latestRec?.enredo
        ? `<div style="padding:8px 14px 10px;border-top:1px solid var(--border);margin-top:-2px;">
            <button type="button" class="enredo-inline-link" data-open-enredo="${api.escapeHtml(latestRec.id)}">
              <span>${latestRec.year}: ${api.escapeHtml(latestRec.enredo)}</span>
            </button>
          </div>`
        : "";
      return `<article class="fm-club-card" style="--club-primary:${sc.theme.primary};--club-secondary:${sc.theme.secondary};--club-accent:${sc.theme.accent};">
        <button type="button" class="fm-club-card-btn" data-open-school="${api.escapeHtml(sc.slug)}">
          <div class="fm-club-top">
            ${renderClubCrestSvg(sc.theme, 44, sc.slug, sc.name)}
            <div>
              <h3>${api.escapeHtml(sc.name)}</h3>
              <span class="pct-sub" style="margin-left:0;">${api.escapeHtml(sc.theme.colorsLabel)} · ${sc.titlesGE}× GE (${sc.titles} total)</span>
            </div>
          </div>
          <div class="fm-club-meta">
            ${badgeHtml}
            <span class="pct-sub" style="margin-left:0;">${api.escapeHtml(subMeta)}</span>
          </div>
          ${renderFormPills(sc.recentForm.slice(0, 5))}
        </button>
        ${enredoLinkHtml}
      </article>`;
    }).join("");

    let bodyListHtml = "";
    if (profState.dirMode === "schools") {
      let scFiltered = profState.schoolsList;
      if (qNorm) {
        scFiltered = scFiltered.filter((s) => normPersonKey(s.name).includes(qNorm) || normPersonKey(s.theme.bairro || "").includes(qNorm));
      }
      const rows = scFiltered.slice(0, 100).map((sc) => `
        <tr class="clickable-row" data-open-school="${api.escapeHtml(sc.slug)}">
          <td>
            <div style="display:flex;align-items:center;gap:10px;">
              ${renderClubCrestSvg(sc.theme, 34, sc.slug, sc.name)}
              <div>
                <strong>${api.escapeHtml(sc.name)}</strong>
                <div class="pct-sub" style="margin-left:0;">${api.escapeHtml(sc.theme.colorsLabel)}${sc.theme.bairro ? ` · ${api.escapeHtml(sc.theme.bairro)}` : ""}</div>
              </div>
            </div>
          </td>
          <td class="col-num">${sc.minYear}–${sc.maxYear}</td>
          <td class="col-num">${api.formatNum(sc.histCount)}</td>
          <td class="col-num"><strong>${sc.titlesGE}</strong>${sc.titles > sc.titlesGE ? ` <span class="pct-sub">+${sc.titles - sc.titlesGE} Acesso</span>` : ""}</td>
          <td class="col-num">${sc.podiums}</td>
          <td class="col-num"><strong>${sc.avgScore != null ? api.formatDec(sc.avgScore, 1) : "—"}</strong></td>
        </tr>
      `).join("");
      bodyListHtml = `<article class="data-panel">
        <header class="panel-header">
          <div>
            <h2>Catálogo Completo de Escolas (${api.formatNum(scFiltered.length)})</h2>
            <p class="panel-desc">Clique em qualquer escola para abrir seu perfil completo com cores, ficha técnica e histórico por ano.</p>
          </div>
        </header>
        <div class="table-scroll">
          <table class="data-table">
            <thead><tr><th>Escola</th><th class="col-num">Período</th><th class="col-num">Desfiles</th><th class="col-num">Títulos</th><th class="col-num">Pódios</th><th class="col-num">Score Médio</th></tr></thead>
            <tbody>${rows || '<tr><td colspan="6" class="empty-cell">Nenhuma escola encontrada.</td></tr>'}</tbody>
          </table>
        </div>
      </article>`;
    } else {
      let pplFiltered = profState.peopleList;
      if (profState.dirRoleFilter !== "all") {
        pplFiltered = pplFiltered.filter((p) => p.rolesCount.has(profState.dirRoleFilter));
      }
      if (qNorm) {
        pplFiltered = pplFiltered.filter((p) => normPersonKey(p.name).includes(qNorm) || normPersonKey(p.currentSchoolName).includes(qNorm));
      }
      const rows = pplFiltered.slice(0, 100).map((p) => {
        const curSc = profState.schoolsMap.get(p.currentSchoolSlug);
        const curTheme = curSc ? curSc.theme : getSchoolTheme(p.currentSchoolSlug, p.currentSchoolName);
        const rName = ROLE_MAP.get(profState.dirRoleFilter !== "all" ? profState.dirRoleFilter : p.primaryRoleKey)?.shortLabel || "Integrante";
        return `<tr class="clickable-row" data-open-person="${api.escapeHtml(p.key)}">
          <td>
            <div style="display:flex;align-items:center;gap:10px;">
              ${renderPersonAvatarHtml(p.key, p.name, curTheme, "sm")}
              <div>
                <strong>${api.escapeHtml(p.name)}</strong>
                <div class="pct-sub" style="margin-left:0;">${api.escapeHtml(rName)} · ${p.minYear}–${p.maxYear}</div>
              </div>
            </div>
          </td>
          <td>
            <span class="school-dot" style="background:${curTheme.primary};border-color:${curTheme.secondary};"></span>
            ${api.escapeHtml(p.currentSchoolName || "—")} <span class="pct-sub">(${p.latestYear})</span>
          </td>
          <td class="col-num">${api.formatNum(p.histCount)}</td>
          <td class="col-num"><strong>${p.titles}</strong></td>
          <td class="col-num">${p.podiums}</td>
          <td class="col-num"><strong>${p.avgScore != null ? api.formatDec(p.avgScore, 1) : "—"}</strong></td>
          <td class="col-num">${p.avgDelta != null ? `<span class="${p.avgDelta >= 0 ? "delta-pos" : "delta-neg"}">${p.avgDelta >= 0 ? "+" : ""}${api.formatDec(p.avgDelta, 1)}</span>` : "—"}</td>
        </tr>`;
      }).join("");
      bodyListHtml = `<article class="data-panel">
        <header class="panel-header">
          <div>
            <h2>Banco de Profissionais &amp; Integrantes (${api.formatNum(pplFiltered.length)})</h2>
            <p class="panel-desc">Todo carnavalesco, intérprete, mestre de bateria, casal de MS/PB, coreógrafo, diretor e compositor da base (${isSp ? "1949–2027" : "1932–2027"}).</p>
          </div>
          <div class="panel-controls">
            <select id="profDirRoleSelect" aria-label="Filtrar função">
              <option value="all" ${profState.dirRoleFilter === "all" ? "selected" : ""}>Todas as funções</option>
              ${ROLE_DEFS.map((r) => `<option value="${r.key}" ${profState.dirRoleFilter === r.key ? "selected" : ""}>${api.escapeHtml(r.label)}</option>`).join("")}
            </select>
          </div>
        </header>
        <div class="table-scroll">
          <table class="data-table">
            <thead><tr><th>Profissional</th><th>Última Escola</th><th class="col-num">Desfiles</th><th class="col-num">Títulos</th><th class="col-num">Pódios</th><th class="col-num">Score</th><th class="col-num">Delta</th></tr></thead>
            <tbody>${rows || '<tr><td colspan="7" class="empty-cell">Nenhuma pessoa encontrada.</td></tr>'}</tbody>
          </table>
        </div>
      </article>`;
    }

    return `
      <div class="ranking-controls-bar">
        <div class="ranking-controls-row" style="justify-content:space-between;">
          <div style="display:flex;flex-wrap:wrap;gap:8px;align-items:center;">
            <button type="button" class="btn-secondary ${profState.dirMode === "schools" ? "btn-primary" : ""}" id="btnDirSchools">Escolas (${api.formatNum(profState.schoolsList.length)})</button>
            <button type="button" class="btn-secondary ${profState.dirMode === "people" ? "btn-primary" : ""}" id="btnDirPeople">Pessoas &amp; Elencos (${api.formatNum(profState.peopleList.length)})</button>
          </div>
          <input type="search" id="profDirSearch" class="wide-search" value="${api.escapeHtml(profState.dirQuery)}" placeholder="${isSp ? "Buscar escola ou pessoa (ex.: Mocidade Alegre, Vai-Vai, Gaviões)…" : "Buscar escola ou pessoa (ex.: Portela, Antônio Gonzaga, Mestre Ciça)…"}" autocomplete="off">
        </div>
      </div>

      <section class="mb-section">
        <div style="display:flex;justify-content:space-between;align-items:baseline;margin-bottom:10px;gap:12px;flex-wrap:wrap;">
          <h2 style="margin:0;font-family:var(--font-display);font-size:1.35rem;letter-spacing:0.02em;text-transform:uppercase;">${isSp ? "Escolas do Grupo Especial — São Paulo" : "Escolas do Grupo Especial — Temporada 2027"}</h2>
          <span class="pct-sub">Clique em qualquer card para abrir o perfil e histórico completo da escola</span>
        </div>
        <div class="fm-clubs-grid">${geCards}</div>
      </section>

      ${bodyListHtml}
    `;
  }

  // ---------------- VIEW 2: SCHOOL FM PROFILE ----------------
  function renderSchoolProfile() {
    const api = getApi();
    const sc = profState.schoolsMap.get(profState.selectedSchoolSlug) || profState.schoolsList[0];
    if (!sc) return '<p class="empty-cell">Escola não encontrada.</p>';
    const theme = sc.theme;
    const f27 = sc.forecast2027;

    const currentRoleKeys = ["carnavalesco", "interprete", "direcao_bateria", "casal_mspb", "comissao_frente", "direcao_carnaval", "direcao_harmonia", "rainha_bateria", "presidente"];
    const staffCardsHtml = currentRoleKeys.map((rk) => {
      const rDef = ROLE_MAP.get(rk);
      const latest = sc.currentRoles.get(rk);
      const yrTag = latest ? (latest.rec.is2027 ? "2027 (Atual)" : String(latest.rec.year)) : "—";
      const valHtml = latest ? makePersonChipsFromRaw(latest.raw, { showMiniPhoto: true }) : '<span class="pct-sub">Sem registro</span>';
      return `<div class="fm-staff-card">
        <div class="fm-staff-head">
          <span>${api.escapeHtml(rDef.shortLabel)}</span>
          <span class="pct-sub">${yrTag}</span>
        </div>
        <div class="fm-staff-names">${valHtml}</div>
      </div>`;
    }).join("");

    // Count items per subtab
    const subTabCounts = {
      overview: null,
      carnavalesco: sc.roleRecords.get("carnavalesco")?.length || 0,
      interprete: sc.roleRecords.get("interprete")?.length || 0,
      direcao_bateria: sc.roleRecords.get("direcao_bateria")?.length || 0,
      casal_mspb: sc.roleRecords.get("casal_mspb")?.length || 0,
      comissao_frente: sc.roleRecords.get("comissao_frente")?.length || 0,
      direcao_geral: ["direcao_carnaval", "direcao_harmonia", "rainha_bateria", "presidente"].reduce((acc, k) => acc + (sc.roleRecords.get(k)?.length || 0), 0),
      compositores: sc.roleRecords.get("compositores")?.length || 0,
      desfiles: sc.records.length,
    };

    const subTabsHtml = SCHOOL_SUBTABS.map((tb) => {
      const isAct = profState.schoolSubTab === tb.key;
      const cnt = subTabCounts[tb.key];
      return `<button type="button" class="fm-subtab-btn ${isAct ? "active" : ""}" data-school-subtab="${tb.key}">
        <span>${api.escapeHtml(tb.label)}</span>
        ${cnt != null ? `<span class="fm-subtab-count">${cnt}</span>` : ""}
      </button>`;
    }).join("");

    let bodyHtml = "";
    const activeTab = profState.schoolSubTab;

    if (activeTab === "overview") {
      const f27Doc = f27 && window.SAMBAS_ENREDOS ? (window.SAMBAS_ENREDOS.getDoc(f27.id) || window.SAMBAS_ENREDOS.getMeta(f27.id)) : null;
      const f27CardHtml = f27
        ? `<div class="enredo-school-2027-card" style="--club-primary:${theme.primary};">
            <div>
              <div class="enredo-school-2027-meta">Enredo 2027 · ${f27.ordem_desfile}ª de ${api.escapeHtml(f27.dia_desfile)}</div>
              <h3>${api.escapeHtml(f27.enredo)}</h3>
              <p>${api.escapeHtml(f27Doc?.resumo_curto || `Carnavalesco: ${f27.carnavalesco || "—"} · Intérprete: ${f27.interprete || "—"}`)}</p>
            </div>
            <button type="button" class="btn-primary" data-open-enredo="${api.escapeHtml(f27.id)}">Ver Enredo →</button>
          </div>`
        : "";

      bodyHtml = `
        ${f27CardHtml}
        <article class="data-panel pad-panel mb-section">
          <div style="display:flex;justify-content:space-between;align-items:baseline;flex-wrap:wrap;gap:8px;margin-bottom:12px;">
            <h2 style="margin:0;">Comissão Técnica &amp; Segmentos Atuais</h2>
            <span class="pct-sub">Clique em qualquer integrante para abrir o perfil individual</span>
          </div>
          <div class="fm-staff-grid">${staffCardsHtml}</div>
        </article>

        <div class="mb-grid-2 mb-section">
          ${renderQuesitosFmPanel(sc.quesitosFm, `DNA de Notas por Quesito — ${sc.name}`)}
          <article class="data-panel pad-panel">
            <h2>Últimos 10 Desfiles</h2>
            <p class="panel-desc" style="margin-bottom:10px;">Clique em qualquer linha para abrir a ficha completa e a letra do samba.</p>
            ${renderParadeLogTable(sc.records.slice(0, 10), false, null)}
          </article>
        </div>
        ${renderSchoolErasHtml(sc)}
      `;
    } else if (activeTab === "desfiles") {
      bodyHtml = `<article class="data-panel pad-panel">
        <h2>Todos os Desfiles de ${api.escapeHtml(sc.name)} (${sc.minYear}–${sc.maxYear})</h2>
        <p class="panel-desc" style="margin-bottom:12px;">${sc.records.length} registros completos na base (incluindo 2027 se aplicável). Clique em qualquer ano para expandir letra e ficha.</p>
        ${renderParadeLogTable(sc.records, false, null)}
      </article>`;
    } else if (activeTab === "direcao_geral") {
      const subRoles = ["direcao_carnaval", "direcao_harmonia", "rainha_bateria", "presidente"];
      const activeSubRoles = profState.dirSubFilter === "all" ? subRoles : [profState.dirSubFilter];
      const filterPills = [
        ["all", "Todos"],
        ["direcao_carnaval", "Dir. Carnaval"],
        ["direcao_harmonia", "Dir. Harmonia"],
        ["rainha_bateria", "Rainha de Bateria"],
        ["presidente", "Presidentes"],
      ].map(([k, lbl]) => `<button type="button" class="btn-secondary ${profState.dirSubFilter === k ? "btn-primary" : ""}" data-dir-subfilter="${k}">${lbl}</button>`).join("");

      const combinedRows = [];
      for (const rk of activeSubRoles) {
        const rShort = ROLE_MAP.get(rk).shortLabel;
        for (const item of sc.roleRecords.get(rk) || []) {
          combinedRows.push({ ...item, roleKey: rk, roleShort: rShort });
        }
      }
      combinedRows.sort((a, b) => b.rec.year - a.rec.year || a.roleShort.localeCompare(b.roleShort, "pt-BR"));

      const trs = combinedRows.map((it) => {
        const r = it.rec;
        const pos = r.is2027 ? `2027 #${r.rank_projetado}` : (r.posicao != null ? `${r.posicao}º/${r.total_grupo || "?"}${r.is_campea ? " ★" : ""}` : "—");
        return `<tr>
          <td class="col-num"><strong>${r.year}</strong></td>
          <td><span class="badge badge-role">${api.escapeHtml(it.roleShort)}</span></td>
          <td>${makePersonChipsFromRaw(it.raw)}</td>
          <td>${makeEnredoLink(r, true)}</td>
          <td>${pos}</td>
        </tr>`;
      }).join("");

      bodyHtml = `<article class="data-panel pad-panel">
        <header class="panel-header-plain" style="display:flex;flex-wrap:wrap;justify-content:space-between;align-items:center;gap:10px;margin-bottom:14px;">
          <div>
            <h2>Direção de Carnaval, Harmonia, Rainhas &amp; Presidentes</h2>
            <p class="panel-desc">Todos os dirigentes e destaques registrados na história da escola.</p>
          </div>
          <div style="display:flex;flex-wrap:wrap;gap:6px;">${filterPills}</div>
        </header>
        <div class="table-scroll">
          <table class="data-table">
            <thead><tr><th class="col-num">Ano</th><th>Cargo</th><th>Integrante(s)</th><th>Enredo</th><th>Resultado</th></tr></thead>
            <tbody>${trs || '<tr><td colspan="5" class="empty-cell">Nenhum registro encontrado nesta categoria.</td></tr>'}</tbody>
          </table>
        </div>
      </article>`;
    } else {
      // Specific role tab (carnavalesco, interprete, direcao_bateria, casal_mspb, comissao_frente, compositores)
      const rDef = ROLE_MAP.get(activeTab);
      const timeline = sc.roleRecords.get(activeTab) || [];
      const lbEntries = Array.from((sc.roleLeaderboard.get(activeTab) || new Map()).values())
        .sort((a, b) => (b.nHist + (b.has2027 ? 0.5 : 0)) - (a.nHist + (a.has2027 ? 0.5 : 0)) || b.wins - a.wins || b.maxYear - a.maxYear);

      const recentSpot = timeline.slice(0, 3);
      const spotHtml = recentSpot.length
        ? `<div class="fm-spotlight-row">${recentSpot.map((it) => `
            <div class="fm-staff-card">
              <div class="fm-staff-head"><span>${it.rec.year}${it.rec.is2027 ? " · Atual 2027" : ""}</span><span class="pct-sub">${it.rec.posicao ? it.rec.posicao + "º" : "—"}</span></div>
              <div class="fm-staff-names">${makePersonChipsFromRaw(it.raw)}</div>
            </div>
          `).join("")}</div>`
        : "";

      const lbRows = lbEntries.map((ag, i) => {
        const avgSc = ag.scoreN ? api.formatDec(ag.scoreSum / ag.scoreN, 1) : "—";
        const avgQ = ag.qN ? api.formatDec(ag.qSum / ag.qN, 2) : "—";
        const span = ag.minYear === ag.maxYear ? String(ag.minYear) : `${ag.minYear}–${ag.maxYear}`;
        return `<tr>
          <td class="col-rank">${i + 1}</td>
          <td>${makePersonChip(ag.key, ag.person.name)}${ag.has2027 ? ' <span class="badge badge-2027">2027</span>' : ""}</td>
          <td class="col-num">${span}</td>
          <td class="col-num"><strong>${ag.years.length}</strong></td>
          <td class="col-num"><strong>${ag.wins}</strong></td>
          <td class="col-num">${ag.pods}</td>
          <td class="col-num">${avgSc}</td>
          ${rDef.quesitos.length ? `<td class="col-num">${avgQ}</td>` : ""}
        </tr>`;
      }).join("");

      const tlRows = timeline.map((it) => {
        const r = it.rec;
        let qAvgTxt = "—";
        if (r.notas_quesitos && rDef.quesitos.length) {
          const vals = rDef.quesitos.map((qk) => r.notas_quesitos[qk]).filter((v) => v != null);
          if (vals.length) qAvgTxt = api.formatDec(vals.reduce((a, b) => a + b, 0) / vals.length, 2);
        }
        const pos = r.is2027 ? `<span class="badge badge-2027">2027 #${r.rank_projetado}</span>` : (r.posicao != null ? `<span class="badge ${r.is_campea ? "badge-champea" : r.is_podio ? "badge-podio" : "badge-grupo"}">${r.posicao}º/${r.total_grupo || "?"}</span>` : "—");
        return `<tr>
          <td class="col-num"><strong>${r.year}</strong></td>
          <td>${makePersonChipsFromRaw(it.raw)}</td>
          <td>${makeEnredoLink(r, true)}</td>
          <td>${pos}</td>
          ${rDef.quesitos.length ? `<td class="col-num">${qAvgTxt}</td>` : ""}
        </tr>`;
      }).join("");

      bodyHtml = `
        <article class="data-panel pad-panel mb-section">
          <h2>Mais Recentes — ${api.escapeHtml(rDef.label)} (${api.escapeHtml(sc.name)})</h2>
          ${spotHtml || '<p class="empty-cell">Sem registros recentes nesta função.</p>'}
        </article>

        <div class="mb-grid-2">
          <article class="data-panel">
            <header class="panel-header">
              <div>
                <h2>Todos na História da Escola (${lbEntries.length})</h2>
                <p class="panel-desc">Ranking acumulado por carnavais, títulos e nota média no(s) quesito(s) ligado(s).</p>
              </div>
            </header>
            <div class="table-scroll">
              <table class="data-table">
                <thead>
                  <tr>
                    <th class="col-rank">#</th>
                    <th>Integrante</th>
                    <th class="col-num">Período</th>
                    <th class="col-num">Anos</th>
                    <th class="col-num">Títulos</th>
                    <th class="col-num">Pódios</th>
                    <th class="col-num">Score</th>
                    ${rDef.quesitos.length ? `<th class="col-num">${api.escapeHtml(QUESITO_LABELS[rDef.quesitos[0]])}</th>` : ""}
                  </tr>
                </thead>
                <tbody>${lbRows || `<tr><td colspan="${rDef.quesitos.length ? 8 : 7}" class="empty-cell">Sem dados.</td></tr>`}</tbody>
              </table>
            </div>
          </article>

          <article class="data-panel">
            <header class="panel-header">
              <div>
                <h2>Ano a Ano — ${api.escapeHtml(rDef.label)} (${timeline.length} carnavais)</h2>
                <p class="panel-desc">Ordem cronológica reversa. Clique em qualquer nome para abrir o perfil.</p>
              </div>
            </header>
            <div class="table-scroll">
              <table class="data-table">
                <thead>
                  <tr>
                    <th class="col-num">Ano</th>
                    <th>Integrante(s)</th>
                    <th>Enredo</th>
                    <th>Resultado</th>
                    ${rDef.quesitos.length ? `<th class="col-num">Nota</th>` : ""}
                  </tr>
                </thead>
                <tbody>${tlRows || `<tr><td colspan="${rDef.quesitos.length ? 5 : 4}" class="empty-cell">Sem dados.</td></tr>`}</tbody>
              </table>
            </div>
          </article>
        </div>
      `;
    }

    return `
      <div class="fm-breadcrumb-bar enredo-breadcrumb-bar">
        <div class="enredo-breadcrumb-trail">
          ${profState.navStack.length ? '<button type="button" class="btn-secondary btn-sm" id="btnProfileBack">← Voltar</button>' : ""}
          <nav class="enredo-crumb-nav" aria-label="Caminho de navegação">
            <button type="button" class="enredo-crumb-link" id="btnProfileHome">Escolas</button>
            <span class="enredo-crumb-sep" aria-hidden="true">/</span>
            <span class="enredo-crumb-current">${api.escapeHtml(sc.name)}</span>
          </nav>
        </div>
        <div style="display:flex;gap:8px;flex-wrap:wrap;align-items:center;">
          ${(() => {
            const audioCnt = sc.records.filter((r) => r.audio_url).length;
            return audioCnt ? `<button type="button" class="btn-secondary btn-sm" data-play-school-queue="${api.escapeHtml(sc.slug)}">▶ Ouvir sambas (${audioCnt})</button>` : "";
          })()}
          <button type="button" class="btn-secondary btn-sm" data-compare-school="${api.escapeHtml(sc.slug)}">Comparar</button>
          <button type="button" class="btn-secondary btn-sm" data-card-school="${api.escapeHtml(sc.slug)}">Gerar card PNG</button>
          <button type="button" class="btn-secondary btn-sm btn-copy-link" data-copy-link="/escola/${encodeURIComponent(sc.slug)}">Copiar link</button>
          <button type="button" class="btn-secondary btn-sm" data-report-error data-report-type="Escola" data-report-title="${api.escapeHtml(sc.name)}" data-report-path="/escola/${encodeURIComponent(sc.slug)}">Reportar erro</button>
          <button type="button" class="btn-secondary btn-sm" data-filter-this-school="${api.escapeHtml(sc.name)}">Aplicar nos filtros globais</button>
        </div>
      </div>

      <section class="fm-hero fm-hero-school" style="--club-primary:${theme.primary};--club-secondary:${theme.secondary};--club-accent:${theme.accent};">
        <div class="fm-hero-stripe"></div>
        <div class="fm-hero-top">
          <div class="fm-hero-identity">
            <div class="fm-hero-crest">${renderClubCrestSvg(theme, 78, sc.slug, sc.name)}</div>
            <div>
              <div class="hero-meta-line">
                <span class="fm-color-inline">
                  <span class="swatch-pair"><i style="background:${theme.primary}"></i><i style="background:${theme.secondary}"></i></span>
                  ${api.escapeHtml(theme.colorsLabel)}
                </span>
                ${theme.bairro ? `<span>· ${api.escapeHtml(theme.bairro)}</span>` : ""}
                ${theme.founded ? `<span>· Fundação ${theme.founded}</span>` : ""}
                ${f27 ? `<span>· 2027 #${f27.rank_projetado} (${api.formatDec(f27.prob_campea, 1)}% título)</span>` : ""}
              </div>
              <h2 class="fm-hero-title">${api.escapeHtml(sc.name)}</h2>
              <div class="fm-hero-sub">
                <span>Forma recente:</span>
                ${renderFormPills(sc.recentForm)}
              </div>
            </div>
          </div>

          <div class="fm-hero-kpis">
            <div class="fm-kpi-box"><span>Títulos (GE)</span><strong>${sc.titlesGE}${sc.titles > sc.titlesGE ? ` <small>+${sc.titles - sc.titlesGE} Acesso</small>` : ""}</strong></div>
            <div class="fm-kpi-box"><span>Pódios (Top 3)</span><strong>${sc.podiums}</strong></div>
            <div class="fm-kpi-box"><span>${window.PASSARELA_CIRCUITS?.getActive?.() === "sp" ? "Prêmios" : "Estandartes"}</span><strong>${sc.estandartes}</strong></div>
            <div class="fm-kpi-box"><span>Score Médio</span><strong>${sc.avgScore != null ? api.formatDec(sc.avgScore, 1) : "—"}</strong></div>
            <div class="fm-kpi-box"><span>Carnavais</span><strong>${sc.histCount} <small>(${sc.minYear}–${sc.maxYear})</small></strong></div>
          </div>
        </div>

        <nav class="fm-subtabs" aria-label="Departamentos da escola">
          ${subTabsHtml}
        </nav>
      </section>

      <div class="fm-profile-body">${bodyHtml}</div>
    `;
  }

  function renderSchoolErasHtml(sc) {
    const api = getApi();
    const recs = sc.records.filter((r) => !r.is2027 && r.carnavalesco).slice().sort((a, b) => a.year - b.year);
    if (recs.length < 3) return "";
    const eras = [];
    for (const r of recs) {
      const firstCar = splitPersonNames(r.carnavalesco)[0] || r.carnavalesco;
      const pk = normPersonKey(firstCar);
      const prev = eras[eras.length - 1];
      if (prev && prev.key === pk && r.year - prev.endYear <= 2) {
        prev.endYear = r.year;
        prev.count += 1;
        if (r.is_campea && r.grupo === "Grupo Especial") prev.titles += 1;
      } else {
        eras.push({
          key: pk,
          name: firstCar,
          startYear: r.year,
          endYear: r.year,
          count: 1,
          titles: (r.is_campea && r.grupo === "Grupo Especial") ? 1 : 0,
        });
      }
    }
    const bigEras = eras.filter((e) => e.count >= 3 || e.titles > 0).slice(-10);
    if (!bigEras.length) return "";
    const totalSpan = Math.max(1, bigEras.reduce((acc, e) => acc + e.count, 0));
    return `
      <article class="data-panel pad-panel mb-section">
        <header class="panel-header" style="margin-bottom:10px;">
          <div>
            <h2>Principais Ciclos de Carnavalescos</h2>
            <p class="panel-desc">Passagens marcantes (≥ 3 desfiles ou título no Especial). Clique para abrir o perfil.</p>
          </div>
        </header>
        <div class="school-eras-bar">
          ${bigEras.map((e) => {
            const pct = Math.max(8, Math.round((e.count / totalSpan) * 100));
            const spanLbl = e.startYear === e.endYear ? String(e.startYear) : `${e.startYear}–${String(e.endYear).slice(-2)}`;
            return `<button type="button" class="school-era-seg" style="flex:${pct} 1 0;border-top-color:${sc.theme.primary};" data-open-person="${api.escapeHtml(e.key)}" title="${api.escapeHtml(e.name)} (${spanLbl} · ${e.count} desfiles)">
              <strong>${api.escapeHtml(e.name)}</strong>
              <small>${spanLbl} (${e.count}×${e.titles ? ` · ${e.titles}★` : ""})</small>
            </button>`;
          }).join("")}
        </div>
      </article>
    `;
  }

  function renderPersonCareerTimelineHtml(p) {
    const api = getApi();
    const asc = p.records.slice().sort((a, b) => a.rec.year - b.rec.year);
    if (asc.length < 2) return "";

    const bySchool = new Map();
    const segs = asc.map((item) => {
      const r = item.rec;
      const scObj = profState.schoolsMap.get(r.school_slug);
      const th = scObj ? scObj.theme : getSchoolTheme(r.school_slug, r.school);
      if (!bySchool.has(r.school_slug)) {
        bySchool.set(r.school_slug, { slug: r.school_slug, school: r.school, theme: th, count: 0 });
      }
      bySchool.get(r.school_slug).count += 1;
      const isChampGE = r.is_campea && r.grupo === "Grupo Especial";
      const titleTxt = `${r.year} · ${r.school}${r.enredo ? ` (${r.enredo})` : ""}${r.posicao ? ` · ${r.posicao}º` : ""}`;
      return `<button type="button" class="career-seg ${isChampGE ? "is-champ" : ""}" style="background:${th.primary};" data-open-enredo="${api.escapeHtml(r.id)}" title="${api.escapeHtml(titleTxt)}">
        ${isChampGE ? '<span class="career-star" aria-label="Campeã">★</span>' : ""}
        <span class="career-yr">${String(r.year).slice(-2)}</span>
      </button>`;
    }).join("");

    const legend = Array.from(bySchool.values()).map((s) => `
      <button type="button" class="career-legend-item" data-open-school="${api.escapeHtml(s.slug)}">
        <i style="background:${s.theme.primary};border-color:${s.theme.secondary};"></i>
        <span>${api.escapeHtml(s.school)}</span>
        <small>(${s.count}×)</small>
      </button>
    `).join("");

    return `
      <article class="data-panel pad-panel fm-profile-body">
        <header class="panel-header" style="margin-bottom:10px;">
          <div>
            <h2>Linha do Tempo de Carreira (${p.minYear}–${p.maxYear})</h2>
            <p class="panel-desc">Cada bloco representa um carnaval nas cores da escola (★ = título no Grupo Especial). Clique para abrir o enredo.</p>
          </div>
        </header>
        <div class="career-timeline-bar">${segs}</div>
        <div class="career-legend">${legend}</div>
      </article>
    `;
  }

  // ---------------- VIEW 3: PERSON FM PROFILE ----------------
  function renderPersonProfile() {
    const api = getApi();
    const p = profState.peopleMap.get(profState.selectedPersonKey);
    if (!p) return '<p class="empty-cell">Profissional não encontrado.</p>';

    const curSc = profState.schoolsMap.get(p.currentSchoolSlug);
    const theme = curSc ? curSc.theme : getSchoolTheme(p.currentSchoolSlug, p.currentSchoolName);
    const primaryRole = ROLE_MAP.get(p.primaryRoleKey);
    const allRoleLabels = Array.from(p.rolesCount.entries())
      .sort((a, b) => b[1] - a[1])
      .map(([rk, cnt]) => `${api.escapeHtml(ROLE_MAP.get(rk)?.shortLabel || rk)} (${cnt}×)`)
      .join(" · ");

    const initials = p.name.split(/\s+/).filter(Boolean).slice(0, 2).map((w) => w[0].toUpperCase()).join("");

    // Main quesito average for this person's primary role
    let mainQLabel = "Nota Quesito Princ.";
    let mainQAvg = "—";
    if (primaryRole && primaryRole.quesitos.length) {
      const qk = primaryRole.quesitos[0];
      mainQLabel = `Média ${QUESITO_LABELS[qk]}`;
      const vals = p.records.map((x) => x.rec.notas_quesitos?.[qk]).filter((v) => v != null);
      if (vals.length) {
        mainQAvg = api.formatDec(vals.reduce((a, b) => a + b, 0) / vals.length, 2);
      }
    }

    const stintsHtml = p.stints.map((st) => {
      const scObj = profState.schoolsMap.get(st.slug);
      const th = scObj ? scObj.theme : getSchoolTheme(st.slug, st.school);
      const span = st.minYear === st.maxYear ? String(st.minYear) : `${st.minYear}–${st.maxYear}`;
      const rolesTxt = Array.from(st.roles).map((rk) => ROLE_MAP.get(rk)?.shortLabel || rk).join(", ");
      const avgSc = st.scoreN ? api.formatDec(st.scoreSum / st.scoreN, 1) : "—";
      return `<button type="button" class="fm-stint-card" data-open-school="${api.escapeHtml(st.slug)}" style="--club-primary:${th.primary};--club-secondary:${th.secondary};">
        <div class="fm-stint-top">
          <div style="display:flex;align-items:center;gap:8px;">
            <span class="school-dot" style="background:${th.primary};border-color:${th.secondary};"></span>
            <strong>${api.escapeHtml(st.school)}</strong>
          </div>
          <span class="badge badge-grupo">${span}</span>
        </div>
        <div class="fm-stint-sub">
          <span>${api.escapeHtml(rolesTxt)}</span>
          <span>${st.count} desv. · ${st.wins} tít. · Score ${avgSc}</span>
        </div>
      </button>`;
    }).join("");

    const collabHtml = p.collaborators.length
      ? p.collaborators.map((c) => {
          const rLbl = Array.from(c.roles).map((rk) => ROLE_MAP.get(rk)?.shortLabel || rk).slice(0, 2).join("/");
          return `<button type="button" class="person-chip" data-open-person="${api.escapeHtml(c.key)}">
            ${api.escapeHtml(c.person.name)} <span class="pct-sub">(${c.count}× · ${api.escapeHtml(rLbl)})</span>
          </button>`;
        }).join(" ")
      : '<span class="pct-sub">Sem parceiros recorrentes na ficha.</span>';

    const timelineItems = p.records.map((x) => x.rec);
    const timelineRoles = p.records.map((x) => x.roleKeys);

    return `
      <div class="fm-breadcrumb-bar">
        <div style="display:flex;gap:8px;flex-wrap:wrap;align-items:center;">
          ${profState.navStack.length ? '<button type="button" class="btn-secondary" id="btnProfileBack">← Voltar</button>' : ""}
          <button type="button" class="btn-secondary" id="btnProfileHome">Catálogo de Escolas &amp; Pessoas</button>
        </div>
        <div style="display:flex;gap:8px;flex-wrap:wrap;align-items:center;">
          ${(() => {
            const audioCnt = p.records.filter((x) => x.rec.audio_url).length;
            return audioCnt ? `<button type="button" class="btn-secondary btn-sm" data-play-person-queue="${api.escapeHtml(p.key)}">▶ Ouvir sambas (${audioCnt})</button>` : "";
          })()}
          <button type="button" class="btn-secondary btn-sm" data-compare-person="${api.escapeHtml(personKeyToSlug(p.key))}">Comparar</button>
          <button type="button" class="btn-secondary btn-sm" data-card-person="${api.escapeHtml(p.key)}">Gerar card PNG</button>
          <button type="button" class="btn-secondary btn-sm btn-copy-link" data-copy-link="/integrante/${encodeURIComponent(personKeyToSlug(p.key))}">Copiar link</button>
          <button type="button" class="btn-secondary btn-sm" data-report-error data-report-type="Integrante" data-report-title="${api.escapeHtml(p.name)}" data-report-path="/integrante/${encodeURIComponent(personKeyToSlug(p.key))}">Reportar erro</button>
        </div>
      </div>

      <section class="fm-hero" style="--club-primary:${theme.primary};--club-secondary:${theme.secondary};--club-accent:${theme.accent};">
        <div class="fm-hero-stripe"></div>
        <div class="fm-hero-top">
          <div class="fm-hero-identity">
            ${renderPersonAvatarHtml(p.key, p.name, theme, "lg")}
            <div>
              <div class="hero-meta-line">
                ${allRoleLabels}
                <span>· ${p.minYear}–${p.maxYear}</span>
              </div>
              <h2 class="fm-hero-title">${api.escapeHtml(p.name)}</h2>
              <div class="fm-hero-sub">
                <span>Clube atual/recente:</span>
                ${makeSchoolChip(p.currentSchoolSlug, `${p.currentSchoolName} (${p.latestYear})`)}
                ${renderFormPills(p.records.filter((x) => !x.rec.is2027 && x.rec.posicao != null).slice(0, 6).map((x) => x.rec))}
              </div>
            </div>
          </div>

          <div class="fm-hero-kpis">
            <div class="fm-kpi-box"><span>Desfiles</span><strong>${p.histCount}${p.latestYear === 2027 ? " <small>+2027</small>" : ""}</strong></div>
            <div class="fm-kpi-box"><span>Títulos (GE)</span><strong>${p.titlesGE}${p.titles > p.titlesGE ? ` <small>+${p.titles - p.titlesGE} Acesso</small>` : ""}</strong></div>
            <div class="fm-kpi-box"><span>Pódios</span><strong>${p.podiums}</strong></div>
            <div class="fm-kpi-box"><span>Score Médio</span><strong>${p.avgScore != null ? api.formatDec(p.avgScore, 1) : "—"}</strong></div>
            <div class="fm-kpi-box"><span>Delta WAR Médio</span><strong>${p.avgDelta != null ? `${p.avgDelta >= 0 ? "+" : ""}${api.formatDec(p.avgDelta, 1)}` : "—"}</strong></div>
            <div class="fm-kpi-box"><span>${api.escapeHtml(mainQLabel)}</span><strong>${mainQAvg}</strong></div>
          </div>
        </div>
      </section>

      ${renderPersonCareerTimelineHtml(p)}

      <div class="mb-grid-2 fm-profile-body">
        <div class="stack-panels">
          <article class="data-panel pad-panel">
            <h2>Passagens por Escolas (${p.stints.length})</h2>
            <p class="panel-desc" style="margin-bottom:10px;">Clique em qualquer escola para abrir o perfil do clube.</p>
            <div class="fm-stints-list">${stintsHtml}</div>
          </article>

          ${renderQuesitosFmPanel(p.quesitosFm, "Atributos FM por Quesito nos Desfiles que Participou")}

          <article class="data-panel pad-panel">
            <h2>Parceiros &amp; Equipes Frequentes</h2>
            <p class="panel-desc" style="margin-bottom:10px;">Profissionais que trabalharam nos mesmos carnavais.</p>
            <div style="display:flex;flex-wrap:wrap;gap:6px;">${collabHtml}</div>
          </article>
        </div>

        <article class="data-panel pad-panel">
          <h2>Carreira Completa — Todos os Desfiles (${p.records.length})</h2>
          <p class="panel-desc" style="margin-bottom:10px;">Linha do tempo reversa (2027 → início). Clique em qualquer linha para abrir ficha técnica e letra.</p>
          ${renderParadeLogTable(timelineItems, true, timelineRoles)}
        </article>
      </div>
    `;
  }

  const TAB_LABELS = {
    inicio: "Início",
    forecast2027: "Previsão 2027",
    simulator: "Simulador",
    enredos: "Enredos",
    profiles: "Perfis",
    palavras: "Palavras",
    decades: "Décadas",
    method: "Metodologia",
  };

  function personKeyToSlug(pk) {
    return String(pk || "")
      .trim()
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, "-")
      .replace(/^-+|-+$/g, "");
  }

  // ---------------- RENDER & NAVIGATION ----------------
  function renderTab() {
    buildIndex();
    const container = document.getElementById("tab-profiles");
    if (!container) return;

    if (profState.viewMode === "enredo") {
      const rec = profState.recordsById.get(profState.selectedEnredoId);
      const scObj = rec ? profState.schoolsMap.get(rec.school_slug) : null;
      const eTheme = scObj?.theme || (rec ? getSchoolTheme(rec.school_slug, rec.school) : null);
      if (eTheme) window.PASSARELA_THEME?.setSchoolOverride?.(eTheme.primary, eTheme.secondary);
      const topHist = profState.navStack[profState.navStack.length - 1];
      const returnTabLabel = topHist && topHist.returnTab && topHist.returnTab !== "profiles"
        ? (TAB_LABELS[topHist.returnTab] || topHist.returnTab)
        : "";
      const navInfo = {
        canGoBack: profState.navStack.length > 0,
        returnTabLabel,
      };
      if (window.SAMBAS_ENREDOS) {
        container.innerHTML = window.SAMBAS_ENREDOS.renderEnredoView(rec, scObj, navInfo, {
          getSchoolTheme,
          renderClubCrestSvg,
          makeSchoolChip,
          makePersonChipsFromRaw,
        });
        window.SAMBAS_ENREDOS.bindEnredoEvents(container);
      } else {
        container.innerHTML = '<p class="empty-cell">Módulo de enredos indisponível.</p>';
      }
    } else if (profState.viewMode === "school") {
      const scObj = profState.schoolsMap.get(profState.selectedSchoolSlug);
      if (scObj?.theme) window.PASSARELA_THEME?.setSchoolOverride?.(scObj.theme.primary, scObj.theme.secondary);
      container.innerHTML = renderSchoolProfile();
    } else if (profState.viewMode === "person") {
      window.PASSARELA_THEME?.clearSchoolOverride?.();
      container.innerHTML = renderPersonProfile();
    } else {
      window.PASSARELA_THEME?.clearSchoolOverride?.();
      container.innerHTML = renderDirectoryView();
    }
    bindContainerControls();
  }

  function pushNavHistory(overrideReturnTab = null) {
    const activeTab = overrideReturnTab || getApi().getState().activeTab;
    profState.navStack.push({
      viewMode: profState.viewMode,
      selectedSchoolSlug: profState.selectedSchoolSlug,
      schoolSubTab: profState.schoolSubTab,
      selectedPersonKey: profState.selectedPersonKey,
      selectedEnredoId: profState.selectedEnredoId,
      returnTab: activeTab,
    });
    if (profState.navStack.length > 20) profState.navStack.shift();
  }

  function openSchool(slugOrName, subTab = "overview", skipPush = false, opts = {}) {
    buildIndex();
    const slug = profState.schoolsMap.has(slugOrName)
      ? slugOrName
      : profState.schoolByName.get(slugOrName);
    if (!slug) return false;
    const sc = profState.schoolsMap.get(slug);
    const curTab = getApi().getState().activeTab;
    if (!skipPush && (profState.viewMode !== "home" || curTab !== "profiles")) {
      pushNavHistory(curTab);
    }
    profState.viewMode = "school";
    profState.selectedSchoolSlug = slug;
    profState.schoolSubTab = subTab || "overview";
    profState.expandedRecordId = null;
    getApi().switchTab("profiles", { skipUrlSync: true });
    if (!opts.skipUrlSync && window.SAMBAS_ROUTER?.syncPath) {
      const p = profState.schoolSubTab && profState.schoolSubTab !== "overview"
        ? `/escola/${encodeURIComponent(slug)}/${encodeURIComponent(profState.schoolSubTab)}`
        : `/escola/${encodeURIComponent(slug)}`;
      window.SAMBAS_ROUTER.syncPath(p, {
        title: `${sc.name} · passarela.`,
        desc: `Histórico, notas por quesito, títulos e ficha técnica de ${sc.name}.`,
      });
    } else if (window.SAMBAS_ROUTER?.setMeta) {
      const p = `/escola/${encodeURIComponent(slug)}`;
      window.SAMBAS_ROUTER.setMeta(`${sc.name} · passarela.`, `Histórico e ficha técnica de ${sc.name}.`, p);
    }
    window.scrollTo({ top: 0, behavior: "smooth" });
    return true;
  }

  function openPerson(personKeyOrName, skipPush = false, opts = {}) {
    buildIndex();
    const pk = profState.peopleMap.has(personKeyOrName)
      ? personKeyOrName
      : normPersonKey(personKeyOrName);
    const person = profState.peopleMap.get(pk);
    if (!person) return false;
    const curTab = getApi().getState().activeTab;
    if (!skipPush && (profState.viewMode !== "home" || curTab !== "profiles")) {
      pushNavHistory(curTab);
    }
    profState.viewMode = "person";
    profState.selectedPersonKey = pk;
    profState.expandedRecordId = null;
    getApi().switchTab("profiles", { skipUrlSync: true });
    const pSlug = personKeyToSlug(pk);
    if (!opts.skipUrlSync && window.SAMBAS_ROUTER?.syncPath) {
      window.SAMBAS_ROUTER.syncPath(`/integrante/${encodeURIComponent(pSlug)}`, {
        title: `${person.name} · passarela.`,
        desc: `Trajetória, escolas e desfiles de ${person.name} no carnaval carioca.`,
      });
    } else if (window.SAMBAS_ROUTER?.setMeta) {
      window.SAMBAS_ROUTER.setMeta(`${person.name} · passarela.`, `Trajetória e desfiles de ${person.name}.`, `/integrante/${encodeURIComponent(pSlug)}`);
    }
    window.scrollTo({ top: 0, behavior: "smooth" });
    return true;
  }

  function openPersonBySlug(slug, skipPush = false, opts = {}) {
    buildIndex();
    const clean = String(slug || "").toLowerCase().trim();
    const targetKey = clean.replace(/-/g, " ").replace(/\s+/g, " ").trim();
    if (profState.peopleMap.has(targetKey)) {
      return openPerson(targetKey, skipPush, opts);
    }
    for (const pk of profState.peopleMap.keys()) {
      if (personKeyToSlug(pk) === clean) {
        return openPerson(pk, skipPush, opts);
      }
    }
    return false;
  }

  function openDirectoryHome(opts = {}) {
    profState.navStack = [];
    profState.viewMode = "home";
    profState.expandedRecordId = null;
    getApi().switchTab("profiles", { skipUrlSync: Boolean(opts.skipUrlSync) });
  }

  function openEnredo(enredoId, skipPush = false, opts = {}) {
    buildIndex();
    const rec = profState.recordsById.get(enredoId);
    if (!rec) return false;
    const curTab = getApi().getState().activeTab;
    if (!skipPush) {
      pushNavHistory(curTab);
    }
    profState.viewMode = "enredo";
    profState.selectedEnredoId = enredoId;
    profState.expandedRecordId = null;
    getApi().switchTab("profiles", { skipUrlSync: true });
    const title = `${rec.enredo} (${rec.school}, ${rec.year}) · passarela.`;
    const desc = `Letra, glossário, ficha técnica e classificação temática de "${rec.enredo}", desfile de ${rec.school} em ${rec.year}.`;
    const path = `/enredo/${encodeURIComponent(enredoId)}`;
    if (!opts.skipUrlSync && window.SAMBAS_ROUTER?.syncPath) {
      window.SAMBAS_ROUTER.syncPath(path, { title, desc });
    } else if (window.SAMBAS_ROUTER?.setMeta) {
      window.SAMBAS_ROUTER.setMeta(title, desc, path);
    }
    window.scrollTo({ top: 0, behavior: "smooth" });
    if (window.SAMBAS_ENREDOS?.needsYearLoad?.(enredoId)) {
      window.SAMBAS_ENREDOS.ensureYearLoaded(rec.year).then((ok) => {
        if (ok && profState.viewMode === "enredo" && profState.selectedEnredoId === enredoId) {
          renderTab();
        }
      });
    }
    return true;
  }

  function bindContainerControls() {
    const btnBack = document.getElementById("btnProfileBack");
    if (btnBack) {
      btnBack.addEventListener("click", () => {
        const prev = profState.navStack.pop();
        if (!prev) {
          profState.viewMode = "home";
          profState.expandedRecordId = null;
          renderTab();
          return;
        }
        profState.viewMode = prev.viewMode;
        profState.selectedSchoolSlug = prev.selectedSchoolSlug;
        profState.schoolSubTab = prev.schoolSubTab;
        profState.selectedPersonKey = prev.selectedPersonKey;
        profState.selectedEnredoId = prev.selectedEnredoId || "";
        profState.expandedRecordId = null;
        if (prev.returnTab && prev.returnTab !== "profiles") {
          getApi().switchTab(prev.returnTab);
          window.scrollTo({ top: 0, behavior: "smooth" });
        } else {
          renderTab();
        }
      });
    }

    const btnHome = document.getElementById("btnProfileHome");
    if (btnHome) {
      btnHome.addEventListener("click", () => {
        openDirectoryHome();
        renderTab();
      });
    }

    const btnDirSc = document.getElementById("btnDirSchools");
    const btnDirPp = document.getElementById("btnDirPeople");
    if (btnDirSc) btnDirSc.addEventListener("click", () => { profState.dirMode = "schools"; renderTab(); });
    if (btnDirPp) btnDirPp.addEventListener("click", () => { profState.dirMode = "people"; renderTab(); });

    const dirSearch = document.getElementById("profDirSearch");
    if (dirSearch) {
      let timer = null;
      dirSearch.addEventListener("input", (e) => {
        profState.dirQuery = e.target.value;
        clearTimeout(timer);
        timer = setTimeout(() => {
          const pos = dirSearch.selectionStart;
          renderTab();
          const newEl = document.getElementById("profDirSearch");
          if (newEl) {
            newEl.focus();
            newEl.setSelectionRange(pos, pos);
          }
        }, 160);
      });
    }

    const dirRoleSel = document.getElementById("profDirRoleSelect");
    if (dirRoleSel) {
      dirRoleSel.addEventListener("change", (e) => {
        profState.dirRoleFilter = e.target.value;
        renderTab();
      });
    }
  }

  // ---------------- GLOBAL SEARCH & UNIVERSAL DELEGATION ----------------
  function initGlobalEvents() {
    const input = document.getElementById("globalProfileSearch");
    const drop = document.getElementById("globalSearchResults");
    if (input && drop) {
      let lastQuery = "";
      let lyricsRequestStarted = false;

      const renderDropdown = (raw) => {
        const api = getApi();
        const trimmed = String(raw || "").trim();
        lastQuery = trimmed;
        const q = normPersonKey(trimmed);
        if (!q || q.length < 2) {
          drop.classList.add("hidden");
          drop.innerHTML = "";
          return;
        }
        if (api?.isMainDbLoaded && !api.isMainDbLoaded()) {
          drop.innerHTML = '<div class="gs-empty">Carregando acervo completo…</div>';
          drop.classList.remove("hidden");
          api.ensureMainDbLoaded?.().then((ok) => {
            if (ok && input.value.trim() === lastQuery) {
              renderDropdown(input.value);
            }
          });
          return;
        }
        buildIndex();

        // 1. Apurações / Anos (ex: 1989, 2024, 198, ano 1989)
        const yrMatches = [];
        const yrDigits = trimmed.replace(/\D/g, "");
        if (yrDigits.length >= 3 && yrDigits.length <= 4) {
          const allYears = Array.from(new Set(profState.recordsList.map((r) => Number(r.year)).filter((y) => y >= 1932 && y <= 2026))).sort((a, b) => b - a);
          for (const y of allYears) {
            if (String(y).startsWith(yrDigits)) {
              const cnt = profState.recordsList.filter((r) => Number(r.year) === y).length;
              const champ = profState.recordsList.find((r) => Number(r.year) === y && r.is_campea && r.grupo === "Grupo Especial");
              yrMatches.push({ year: y, count: cnt, champ: champ?.school || "" });
              if (yrMatches.length >= 4) break;
            }
          }
        }

        const matchedSchools = profState.schoolsList
          .filter((s) => normPersonKey(s.name).includes(q))
          .slice(0, 4);
        const matchedPeople = profState.peopleList
          .filter((p) => normPersonKey(p.name).includes(q))
          .slice(0, 5);
        const enrApi = window.SAMBAS_ENREDOS;
        const matchedEnredos = profState.recordsList
          .filter((r) => normPersonKey(`${r.enredo} ${r.school} ${r.year}`).includes(q))
          .sort((a, b) => {
            const aAnn = enrApi?.isAnnotated(a.id) ? 1 : 0;
            const bAnn = enrApi?.isAnnotated(b.id) ? 1 : 0;
            return bAnn - aAnn || (b.year || 0) - (a.year || 0);
          })
          .slice(0, 5);

        // 5. Trechos de letras (quando >= 3 caracteres)
        const matchedLyrics = [];
        if (trimmed.length >= 3) {
          if (api?.isLyricsLoaded?.()) {
            const lCandidates = profState.recordsList
              .filter((r) => {
                const lyr = r.letra || api?.getLyricById?.(r.id) || "";
                return lyr && normPersonKey(lyr).includes(q);
              })
              .sort((a, b) => (a.grupo === "Grupo Especial" ? -1 : 1) - (b.grupo === "Grupo Especial" ? -1 : 1) || (b.year || 0) - (a.year || 0))
              .slice(0, 4);
            for (const r of lCandidates) {
              const lyr = r.letra || api?.getLyricById?.(r.id) || "";
              const lines = String(lyr).split(/\r?\n/).map((l) => l.trim()).filter(Boolean);
              const hitLine = lines.find((l) => normPersonKey(l).includes(q)) || lines[0] || "";
              matchedLyrics.push({ rec: r, line: hitLine });
            }
          } else if (!lyricsRequestStarted && api?.ensureLyricsLoaded) {
            lyricsRequestStarted = true;
            api.ensureLyricsLoaded().then(() => {
              if (input.value.trim() === lastQuery && lastQuery.length >= 3) {
                renderDropdown(input.value);
              }
            });
          }
        }

        if (!yrMatches.length && !matchedSchools.length && !matchedPeople.length && !matchedEnredos.length && !matchedLyrics.length) {
          drop.innerHTML = '<div class="gs-empty">Nenhum resultado para esta busca.</div>';
          drop.classList.remove("hidden");
          return;
        }

        let html = "";
        if (yrMatches.length) {
          html += `<div class="gs-group-label">Apurações &amp; Temporadas (${yrMatches.length})</div>`;
          html += yrMatches.map((ym) => `<button type="button" class="gs-item" data-open-season="${ym.year}">
              <span class="gs-main"><strong>Carnaval ${ym.year} · Apuração</strong> <small>${ym.champ ? `Campeã GE: ${api.escapeHtml(ym.champ)} · ` : ""}${ym.count} desfiles</small></span>
              <span class="badge badge-champea">${ym.year}</span>
            </button>`).join("");
        }
        if (matchedEnredos.length) {
          html += `<div class="gs-group-label">Enredos (${matchedEnredos.length})</div>`;
          html += matchedEnredos.map((r) => `<button type="button" class="gs-item" data-open-enredo="${api.escapeHtml(r.id)}">
              <span class="gs-main"><strong>${api.escapeHtml(r.enredo)}</strong> <small>${api.escapeHtml(r.school)} · ${r.year}</small></span>
              <span class="badge badge-grupo">${r.year}</span>
            </button>`).join("");
        }
        if (matchedSchools.length) {
          html += `<div class="gs-group-label">Escolas (${matchedSchools.length})</div>`;
          html += matchedSchools.map((sc) => `
            <button type="button" class="gs-item" data-open-school="${api.escapeHtml(sc.slug)}">
              <span class="school-dot" style="background:${sc.theme.primary};border-color:${sc.theme.secondary};"></span>
              <span class="gs-main"><strong>${api.escapeHtml(sc.name)}</strong> <small>${sc.titlesGE}× GE · ${sc.minYear}–${sc.maxYear}</small></span>
              <span class="badge badge-grupo">Escola</span>
            </button>
          `).join("");
        }
        if (matchedPeople.length) {
          html += `<div class="gs-group-label">Pessoas &amp; Profissionais (${matchedPeople.length})</div>`;
          html += matchedPeople.map((p) => {
            const roleLbl = ROLE_MAP.get(p.primaryRoleKey)?.shortLabel || "Integrante";
            return `<button type="button" class="gs-item" data-open-person="${api.escapeHtml(p.key)}">
              <span class="gs-main"><strong>${api.escapeHtml(p.name)}</strong> <small>${api.escapeHtml(roleLbl)} · ${api.escapeHtml(p.currentSchoolName)} (${p.latestYear})</small></span>
              <span class="badge badge-role">${p.histCount}×</span>
            </button>`;
          }).join("");
        }
        if (matchedLyrics.length) {
          html += `<div class="gs-group-label">Trechos de Letras (${matchedLyrics.length})</div>`;
          html += matchedLyrics.map(({ rec, line }) => `<button type="button" class="gs-item" data-open-enredo="${api.escapeHtml(rec.id)}">
              <span class="gs-main"><strong>"${api.escapeHtml(line.slice(0, 72))}${line.length > 72 ? "…" : ""}"</strong> <small>${api.escapeHtml(rec.school)} · ${rec.year}</small></span>
              <span class="badge badge-sambario">Letra</span>
            </button>`).join("");
        }
        drop.innerHTML = html;
        drop.classList.remove("hidden");
      };

      input.addEventListener("input", (e) => renderDropdown(e.target.value));
      input.addEventListener("focus", (e) => {
        if (e.target.value.trim().length >= 2) renderDropdown(e.target.value);
      });
      input.addEventListener("keydown", (e) => {
        if (e.key === "Escape") {
          drop.classList.add("hidden");
          input.blur();
        } else if (e.key === "Enter") {
          const first = drop.querySelector("[data-open-season], [data-open-enredo], [data-open-school], [data-open-person]");
          if (first) {
            e.preventDefault();
            first.click();
          }
        }
      });
      document.addEventListener("keydown", (e) => {
        if (e.key !== "/" || e.ctrlKey || e.metaKey || e.altKey) return;
        const tag = document.activeElement?.tagName;
        if (tag === "INPUT" || tag === "TEXTAREA" || tag === "SELECT" || document.activeElement?.isContentEditable) return;
        e.preventDefault();
        input.focus();
        input.select();
      });
      document.addEventListener("click", (e) => {
        if (!e.target.closest(".global-search-wrap")) {
          drop.classList.add("hidden");
        }
      });
    }

    document.body.addEventListener("click", (e) => {
      const enredoBtn = e.target.closest("[data-open-enredo]");
      if (enredoBtn) {
        e.stopPropagation();
        if (drop) drop.classList.add("hidden");
        const drawer = document.getElementById("wordDrawer");
        if (drawer && !drawer.classList.contains("hidden")) {
          document.getElementById("btnCloseDrawer")?.click();
        }
        openEnredo(enredoBtn.dataset.openEnredo);
        return;
      }

      const personBtn = e.target.closest("[data-open-person]");
      if (personBtn) {
        e.stopPropagation();
        if (drop) drop.classList.add("hidden");
        openPerson(personBtn.dataset.openPerson);
        return;
      }

      const schoolBtn = e.target.closest("[data-open-school]");
      if (schoolBtn) {
        e.stopPropagation();
        if (drop) drop.classList.add("hidden");
        openSchool(schoolBtn.dataset.openSchool);
        return;
      }

      const subTabBtn = e.target.closest("[data-school-subtab]");
      if (subTabBtn) {
        profState.schoolSubTab = subTabBtn.dataset.schoolSubtab;
        profState.expandedRecordId = null;
        if (profState.selectedSchoolSlug && window.SAMBAS_ROUTER?.syncPath) {
          const p = profState.schoolSubTab && profState.schoolSubTab !== "overview"
            ? `/escola/${encodeURIComponent(profState.selectedSchoolSlug)}/${encodeURIComponent(profState.schoolSubTab)}`
            : `/escola/${encodeURIComponent(profState.selectedSchoolSlug)}`;
          window.SAMBAS_ROUTER.syncPath(p, { replace: true });
        }
        renderTab();
        return;
      }

      const dirSubBtn = e.target.closest("[data-dir-subfilter]");
      if (dirSubBtn) {
        profState.dirSubFilter = dirSubBtn.dataset.dirSubfilter;
        renderTab();
        return;
      }

      const expRow = e.target.closest("[data-prof-expand]");
      if (expRow && !e.target.closest("a, button")) {
        const k = expRow.dataset.profExpand;
        profState.expandedRecordId = profState.expandedRecordId === k ? null : k;
        if (profState.expandedRecordId && !window.SAMBAS_APP?.isLyricsLoaded?.()) {
          window.SAMBAS_APP?.ensureLyricsLoaded?.().then(() => renderTab());
        }
        renderTab();
        return;
      }

      const reportBtn = e.target.closest("[data-report-error]");
      if (reportBtn) {
        openReportErrorModal({
          type: reportBtn.dataset.reportType || "Registro",
          title: reportBtn.dataset.reportTitle || document.title,
          path: reportBtn.dataset.reportPath || window.location.pathname,
        });
        return;
      }

      const playScQueue = e.target.closest("[data-play-school-queue]");
      if (playScQueue && window.PASSARELA_PLAYER?.playQueue) {
        const scObj = profState.schoolsMap.get(playScQueue.dataset.playSchoolQueue);
        if (scObj) window.PASSARELA_PLAYER.playQueue(scObj.records, scObj.name);
        return;
      }

      const playPpQueue = e.target.closest("[data-play-person-queue]");
      if (playPpQueue && window.PASSARELA_PLAYER?.playQueue) {
        const pObj = profState.peopleMap.get(playPpQueue.dataset.playPersonQueue);
        if (pObj) window.PASSARELA_PLAYER.playQueue(pObj.records.map((x) => x.rec), pObj.name);
        return;
      }

      const cmpSc = e.target.closest("[data-compare-school]");
      if (cmpSc && window.SAMBAS_COMPARE?.openCompare) {
        const sSlug = cmpSc.dataset.compareSchool;
        const other = sSlug === "portela" ? "estacao-primeira-de-mangueira" : "portela";
        window.SAMBAS_COMPARE.openCompare("school", sSlug, other);
        return;
      }

      const cmpPp = e.target.closest("[data-compare-person]");
      if (cmpPp && window.SAMBAS_COMPARE?.openCompare) {
        const pSlug = cmpPp.dataset.comparePerson;
        const other = pSlug === "neguinho-da-beija-flor" ? "wander-pires" : "neguinho-da-beija-flor";
        window.SAMBAS_COMPARE.openCompare("person", pSlug, other);
        return;
      }

      const cardSc = e.target.closest("[data-card-school]");
      if (cardSc && window.SAMBAS_SHARECARD?.downloadSchoolCard) {
        const scObj = profState.schoolsMap.get(cardSc.dataset.cardSchool);
        if (scObj) window.SAMBAS_SHARECARD.downloadSchoolCard(scObj);
        return;
      }

      const cardPp = e.target.closest("[data-card-person]");
      if (cardPp && window.SAMBAS_SHARECARD?.downloadPersonCard) {
        const pObj = profState.peopleMap.get(cardPp.dataset.cardPerson);
        if (pObj) {
          const th = getSchoolTheme(pObj.currentSchoolSlug, pObj.currentSchoolName);
          window.SAMBAS_SHARECARD.downloadPersonCard(pObj, th);
        }
        return;
      }

      const filterSchoolBtn = e.target.closest("[data-filter-this-school]");
      if (filterSchoolBtn) {
        const api = getApi();
        api.setSchoolFilter(filterSchoolBtn.dataset.filterThisSchool);
        api.switchTab("freq");
      }
    });
  }

  function openReportErrorModal(info = {}) {
    const api = getApi();
    let modal = document.getElementById("reportErrorModal");
    if (!modal) {
      modal = document.createElement("div");
      modal.id = "reportErrorModal";
      modal.className = "report-modal hidden";
      modal.setAttribute("role", "dialog");
      modal.setAttribute("aria-modal", "true");
      modal.setAttribute("aria-label", "Reportar erro ou sugerir correção");
      document.body.appendChild(modal);
    }

    const type = String(info.type || "Registro");
    const title = String(info.title || "");
    const path = String(info.path || window.location.pathname);
    const fullUrl = `${window.location.origin}${path}`;

    modal.innerHTML = `
      <div class="report-modal-backdrop" data-report-close></div>
      <div class="report-modal-card">
        <div class="report-modal-head">
          <div>
            <span class="report-modal-kicker">Auditoria Colaborativa</span>
            <h3>Reportar erro ou sugerir melhoria</h3>
          </div>
          <button type="button" class="btn-icon-sm" data-report-close aria-label="Fechar">×</button>
        </div>
        <div class="report-modal-context">
          <strong>${api.escapeHtml(type)}:</strong> ${api.escapeHtml(title)}<br>
          <small>${api.escapeHtml(path)}</small>
        </div>
        <div class="report-modal-form">
          <div style="display:grid;grid-template-columns:1fr 1fr;gap:10px;">
            <label>
              <span>Tipo</span>
              <select id="reportKind">
                <option value="Erro de dados">Erro de dados</option>
                <option value="Bug no site">Bug no site</option>
                <option value="Sugestão">Sugestão</option>
              </select>
            </label>
            <label>
              <span>Categoria</span>
              <select id="reportCategory">
                <option value="Título ou colocação">Título ou colocação oficial</option>
                <option value="Presidente ou integrante">Presidente, carnavalesco ou integrante</option>
                <option value="Letra ou dados do enredo">Letra, sinopse ou dados do enredo</option>
                <option value="Foto ou fonte">Foto, crédito ou fonte histórica</option>
                <option value="Layout / Funcionalidade">Layout ou funcionalidade</option>
                <option value="Outro">Outro</option>
              </select>
            </label>
          </div>
          <label>
            <span>Descreva o erro ou sugestão</span>
            <textarea id="reportDetails" rows="4" placeholder="Ex.: Em 1960 a Vila Isabel foi campeã do 2º Grupo, não do Especial. / Seria legal ter..."></textarea>
          </label>
          <div style="display:grid;grid-template-columns:1fr 1fr;gap:10px;">
            <label>
              <span>Fonte ou link (opcional)</span>
              <input type="url" id="reportSource" placeholder="https://...">
            </label>
            <label>
              <span>Seu @ ou contato (opcional)</span>
              <input type="text" id="reportContact" placeholder="@usuario ou WhatsApp">
            </label>
          </div>
          <input type="text" id="reportWebsite" style="display:none;" tabindex="-1" autocomplete="off">
        </div>
        <div id="reportFeedback" class="report-modal-feedback"></div>
        <div class="report-modal-actions">
          <button type="button" class="btn-secondary" id="btnReportCopy">Copiar relato</button>
          <button type="button" class="btn-primary" id="btnReportSend">Enviar relato</button>
        </div>
      </div>
    `;

    const buildBody = () => {
      const kind = modal.querySelector("#reportKind")?.value || "Erro de dados";
      const cat = modal.querySelector("#reportCategory")?.value || "Outro";
      const det = (modal.querySelector("#reportDetails")?.value || "").trim();
      const src = (modal.querySelector("#reportSource")?.value || "").trim();
      return [
        `[${kind} · ${cat}] ${type}: ${title}`,
        `URL: ${fullUrl}`,
        "",
        "Descrição:",
        det || "(não informada)",
        src ? `\nFonte: ${src}` : "",
      ].filter(Boolean).join("\n");
    };

    modal.querySelectorAll("[data-report-close]").forEach((el) => {
      el.addEventListener("click", () => modal.classList.add("hidden"));
    });

    modal.querySelector("#btnReportCopy")?.addEventListener("click", async () => {
      const fb = modal.querySelector("#reportFeedback");
      const txt = buildBody();
      try {
        await navigator.clipboard.writeText(txt);
        if (fb) fb.textContent = "Relato copiado! Agora é só colar no WhatsApp ou enviar para a equipe.";
      } catch {
        if (fb) fb.textContent = "Não foi possível copiar automaticamente. Use o botão Enviar relato.";
      }
    });

    modal.querySelector("#btnReportSend")?.addEventListener("click", async () => {
      const btn = modal.querySelector("#btnReportSend");
      const fb = modal.querySelector("#reportFeedback");
      const details = (modal.querySelector("#reportDetails")?.value || "").trim();
      if (details.length < 3) {
        if (fb) fb.textContent = "Escreva pelo menos 3 caracteres antes de enviar.";
        return;
      }
      if (btn) {
        btn.disabled = true;
        btn.textContent = "Enviando…";
      }
      try {
        const res = await fetch("/api/reports", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            kind: modal.querySelector("#reportKind")?.value || "Erro de dados",
            category: modal.querySelector("#reportCategory")?.value || "Outro",
            page: path,
            subject: `${type}: ${title}`,
            details,
            source: (modal.querySelector("#reportSource")?.value || "").trim(),
            contact: (modal.querySelector("#reportContact")?.value || "").trim(),
            website: (modal.querySelector("#reportWebsite")?.value || "").trim(),
          }),
        });
        const data = await res.json();
        if (!res.ok) throw new Error(data.error || "Erro ao enviar.");
        if (fb) fb.textContent = "Enviado! Obrigado por ajudar a melhorar o Passarela Dados.";
        if (modal.querySelector("#reportDetails")) modal.querySelector("#reportDetails").value = "";
        setTimeout(() => modal.classList.add("hidden"), 1300);
      } catch (err) {
        if (fb) fb.textContent = err.message || "Falha ao enviar relato. Tente novamente.";
      } finally {
        if (btn) {
          btn.disabled = false;
          btn.textContent = "Enviar relato";
        }
      }
    });

    modal.classList.remove("hidden");
  }

  document.addEventListener("DOMContentLoaded", () => {
    initGlobalEvents();
  });

  function searchEntities(raw) {
    buildIndex();
    const q = normPersonKey(raw);
    if (!q || q.length < 2) return { schools: [], people: [], enredos: [] };
    const schools = profState.schoolsList
      .filter((s) => normPersonKey(s.name).includes(q))
      .slice(0, 5);
    const people = profState.peopleList
      .filter((p) => normPersonKey(p.name).includes(q))
      .slice(0, 6)
      .map((p) => ({
        ...p,
        roleLabel: ROLE_MAP.get(p.primaryRoleKey)?.shortLabel || "Integrante",
      }));
    const enrApi = window.SAMBAS_ENREDOS;
    const enredos = profState.recordsList
      .filter((r) => normPersonKey(`${r.enredo} ${r.school} ${r.year}`).includes(q))
      .sort((a, b) => {
        const aAnn = enrApi?.isAnnotated(a.id) ? 1 : 0;
        const bAnn = enrApi?.isAnnotated(b.id) ? 1 : 0;
        return bAnn - aAnn || (b.year || 0) - (a.year || 0);
      })
      .slice(0, 6);
    return { schools, people, enredos };
  }

  function resetIndex() {
    profState.built = false;
    profState.schoolsMap = new Map();
    profState.schoolsList = [];
    profState.schoolByName = new Map();
    profState.peopleMap = new Map();
    profState.peopleList = [];
    profState.recordsById = new Map();
    profState.recordsList = [];
    profState.viewMode = "home";
    profState.selectedSchoolSlug = window.PASSARELA_CIRCUITS?.getActive?.() === "sp" ? "vai-vai" : "portela";
    profState.selectedPersonKey = "";
    profState.selectedEnredoId = "";
  }

  window.SAMBAS_PROFILES = {
    renderTab,
    buildIndex,
    resetIndex,
    openSchool,
    openPerson,
    openPersonBySlug,
    openDirectoryHome,
    openEnredo,
    personKeyToSlug,
    searchEntities,
    getSchoolTheme,
    renderClubCrestSvg,
    renderPersonAvatarHtml,
    getPersonPhoto,
    makeSchoolChip,
    makePersonChip,
    makePersonChipsFromRaw,
    splitPersonNames,
    normPersonKey,
    openReportErrorModal,
  };
})();
