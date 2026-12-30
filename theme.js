(() => {
  "use strict";

  const TAB_PALETTE = {
    inicio: { c1: "#C8102E", c2: "#FFFFFF", ink: "#FFFFFF" },
    forecast2027: { c1: "#1D4ED8", c2: "#FFFFFF", ink: "#FFFFFF" },
    simulator: { c1: "#6D28D9", c2: "#FFFFFF", ink: "#FFFFFF" },
    enredos: { c1: "#B45309", c2: "#F6E7C1", ink: "#FFFFFF" },
    season: { c1: "#0369A1", c2: "#F0F9FF", ink: "#FFFFFF" },
    mitos: { c1: "#9F1239", c2: "#FFF1F2", ink: "#FFFFFF" },
    profiles: { c1: "#0F766E", c2: "#FFFFFF", ink: "#FFFFFF" },
    palavras: { c1: "#C2410C", c2: "#FFFFFF", ink: "#FFFFFF" },
    rankings: { c1: "#A16207", c2: "#18181B", ink: "#FFFFFF" },
    compare: { c1: "#A16207", c2: "#18181B", ink: "#FFFFFF" },
    method: { c1: "#334155", c2: "#FFFFFF", ink: "#FFFFFF" },
    apuracoes: { c1: "#0369A1", c2: "#F0F9FF", ink: "#FFFFFF" },
    elenco: { c1: "#0F766E", c2: "#FFFFFF", ink: "#FFFFFF" },
    toadas: { c1: "#C2410C", c2: "#FFFFFF", ink: "#FFFFFF" },
    temas: { c1: "#B45309", c2: "#F6E7C1", ink: "#FFFFFF" },
    metodologia: { c1: "#334155", c2: "#FFFFFF", ink: "#FFFFFF" },
  };

  const MOSAIC_SCHOOLS_RJ = [
    { name: "Portela", slug: "portela", founded: 1923, titlesGE: 22, c1: "#0B4EA2", c2: "#FFFFFF" },
    { name: "Estação Primeira de Mangueira", slug: "estacao-primeira-de-mangueira", founded: 1928, titlesGE: 20, c1: "#007A3D", c2: "#D81B60" },
    { name: "Beija-Flor de Nilópolis", slug: "beija-flor-de-nilopolis", founded: 1948, titlesGE: 15, c1: "#0B4EA2", c2: "#FFFFFF" },
    { name: "Acadêmicos do Salgueiro", slug: "academicos-do-salgueiro", founded: 1953, titlesGE: 9, c1: "#C8102E", c2: "#FFFFFF" },
    { name: "Imperatriz Leopoldinense", slug: "imperatriz-leopoldinense", founded: 1959, titlesGE: 9, c1: "#007A3D", c2: "#D4AF37" },
    { name: "Império Serrano", slug: "imperio-serrano", founded: 1947, titlesGE: 9, c1: "#007A3D", c2: "#FFFFFF" },
    { name: "Mocidade Independente de Padre Miguel", slug: "mocidade-independente-de-padre-miguel", founded: 1955, titlesGE: 6, c1: "#007A3D", c2: "#FFFFFF" },
    { name: "Unidos da Tijuca", slug: "unidos-da-tijuca", founded: 1931, titlesGE: 4, c1: "#0B4EA2", c2: "#F2B705" },
    { name: "Unidos do Viradouro", slug: "unidos-do-viradouro", founded: 1946, titlesGE: 4, c1: "#C8102E", c2: "#FFFFFF" },
    { name: "Unidos de Vila Isabel", slug: "unidos-de-vila-isabel", founded: 1946, titlesGE: 3, c1: "#1D4ED8", c2: "#FFFFFF" },
    { name: "Acadêmicos do Grande Rio", slug: "academicos-do-grande-rio", founded: 1988, titlesGE: 1, c1: "#C8102E", c2: "#007A3D" },
    { name: "Estácio de Sá", slug: "estacio-de-sa", founded: 1955, titlesGE: 1, c1: "#C8102E", c2: "#FFFFFF" },
    { name: "Paraíso do Tuiuti", slug: "paraiso-do-tuiuti", founded: 1952, titlesGE: 0, c1: "#1D4ED8", c2: "#F2B705" },
    { name: "União da Ilha do Governador", slug: "uniao-da-ilha-do-governador", founded: 1953, titlesGE: 0, c1: "#1D4ED8", c2: "#C8102E" },
    { name: "São Clemente", slug: "sao-clemente", founded: 1961, titlesGE: 0, c1: "#F2B705", c2: "#18181B" },
    { name: "Unidos do Porto da Pedra", slug: "unidos-do-porto-da-pedra", founded: 1978, titlesGE: 0, c1: "#C8102E", c2: "#FFFFFF" },
  ];

  const MOSAIC_SCHOOLS_SP = [
    { name: "Vai-Vai", slug: "vai-vai", founded: 1930, titlesGE: 15, c1: "#18181B", c2: "#FFFFFF" },
    { name: "Mocidade Alegre", slug: "mocidade-alegre", founded: 1967, titlesGE: 13, c1: "#960000", c2: "#007A3D" },
    { name: "Camisa Verde e Branco", slug: "camisa-verde-e-branco", founded: 1953, titlesGE: 9, c1: "#007A3D", c2: "#FFFFFF" },
    { name: "Rosas de Ouro", slug: "rosas-de-ouro", founded: 1971, titlesGE: 8, c1: "#2F75B5", c2: "#FF99CC" },
    { name: "Nenê de Vila Matilde", slug: "nene-de-vila-matilde", founded: 1949, titlesGE: 5, c1: "#00589A", c2: "#FFFFFF" },
    { name: "Gaviões da Fiel", slug: "gavioes-da-fiel", founded: 1969, titlesGE: 4, c1: "#18181B", c2: "#FFFFFF" },
    { name: "Império de Casa Verde", slug: "imperio-de-casa-verde", founded: 1994, titlesGE: 3, c1: "#0077B6", c2: "#FFFFFF" },
    { name: "Acadêmicos do Tatuapé", slug: "academicos-do-tatuape", founded: 1952, titlesGE: 2, c1: "#002774", c2: "#FFFFFF" },
    { name: "Mancha Verde", slug: "mancha-verde", founded: 1995, titlesGE: 2, c1: "#1B5E20", c2: "#FFFFFF" },
    { name: "X-9 Paulistana", slug: "x-9-paulistana", founded: 1975, titlesGE: 2, c1: "#C8102E", c2: "#15803D" },
    { name: "Águia de Ouro", slug: "aguia-de-ouro", founded: 1976, titlesGE: 1, c1: "#0077B6", c2: "#F2B705" },
    { name: "Dragões da Real", slug: "dragoes-da-real", founded: 2000, titlesGE: 0, c1: "#C8102E", c2: "#18181B" },
    { name: "Tom Maior", slug: "tom-maior", founded: 1973, titlesGE: 0, c1: "#C8102E", c2: "#F2B705" },
    { name: "Unidos de Vila Maria", slug: "unidos-de-vila-maria", founded: 1954, titlesGE: 0, c1: "#0B4EA2", c2: "#007A3D" },
    { name: "Barroca Zona Sul", slug: "barroca-zona-sul", founded: 1974, titlesGE: 0, c1: "#15803D", c2: "#E11D48" },
    { name: "Acadêmicos do Tucuruvi", slug: "academicos-do-tucuruvi", founded: 1976, titlesGE: 0, c1: "#0B4EA2", c2: "#F2B705" },
  ];

  const MOSAIC_PARINTINS = [
    {
      name: "Ilha Tupinambarana · Bumbódromo",
      slug: "neutro",
      badge: "Festival de Parintins · Modo Neutro (Verde da Mata)",
      meta: "Em Parintins, azul e vermelho nunca se misturam — comece no verde da floresta e escolha seu boi.",
      c1: "#15803D",
      c2: "#F2B705",
    },
    {
      name: "Boi Garantido",
      slug: "garantido",
      founded: 1913,
      badge: "Boi Garantido · Coração da Baixa do São José",
      meta: "Fundado em 1913 · 29 vitórias incontestes + 1 empate (2000)",
      c1: "#C8102E",
      c2: "#FFFFFF",
    },
    {
      name: "Boi Caprichoso",
      slug: "caprichoso",
      founded: 1913,
      badge: "Boi Caprichoso · Estrela da Palmares",
      meta: "Fundado em 1913 · 26 vitórias incontestes + 1 empate (2000)",
      c1: "#0B4EA2",
      c2: "#18181B",
    },
  ];

  function readSavedParintinsIdx() {
    try {
      const v = localStorage.getItem("passarela-parintins-boi");
      if (v === "garantido") return 1;
      if (v === "caprichoso") return 2;
    } catch (e) {}
    return 0; // Verde da Mata (neutro) por padrão
  }

  let currentCircuit = "rj";
  const dailyIdxByCircuit = {
    rj: Math.floor(Math.random() * MOSAIC_SCHOOLS_RJ.length),
    sp: Math.floor(Math.random() * MOSAIC_SCHOOLS_SP.length),
    parintins: readSavedParintinsIdx(),
  };
  let schoolOverride = null; // { c1, c2 } when viewing a specific school or enredo

  function getActivePool() {
    if (currentCircuit === "sp") return MOSAIC_SCHOOLS_SP;
    if (currentCircuit === "parintins") return MOSAIC_PARINTINS;
    return MOSAIC_SCHOOLS_RJ;
  }

  function getDailyEntity() {
    const pool = getActivePool();
    const idx = (dailyIdxByCircuit[currentCircuit] || 0) % pool.length;
    return pool[idx];
  }

  function buildSunburstSvg(c1, c2, width, height, cx, cy, radius, wedges, centerCircleR) {
    const step = (Math.PI * 2) / wedges;
    const polys = [];
    for (let i = 0; i < wedges; i++) {
      const a1 = i * step;
      const a2 = (i + 1) * step;
      const x1 = (cx + Math.cos(a1) * radius).toFixed(1);
      const y1 = (cy + Math.sin(a1) * radius).toFixed(1);
      const x2 = (cx + Math.cos(a2) * radius).toFixed(1);
      const y2 = (cy + Math.sin(a2) * radius).toFixed(1);
      const fill = i % 2 === 0 ? c1 : c2;
      polys.push(`<polygon points="${cx},${cy} ${x1},${y1} ${x2},${y2}" fill="${fill}"/>`);
    }
    const center = centerCircleR
      ? `<circle cx="${cx}" cy="${cy}" r="${centerCircleR}" fill="${c1}" stroke="#ffffff" stroke-width="1.5"/>`
      : "";
    return `<svg viewBox="0 0 ${width} ${height}" preserveAspectRatio="xMaxYMid slice" shape-rendering="geometricPrecision" aria-hidden="true">${polys.join("")}${center}</svg>`;
  }

  function getActiveTab() {
    if (currentCircuit === "parintins") {
      const actPar = document.querySelector("#parintinsTabsNav .tab-btn.active");
      return actPar?.dataset.parTab || "inicio";
    }
    const actRjSp = document.querySelector("#rjSpTabsNav .tab-btn.active");
    return actRjSp?.dataset.tab || "inicio";
  }

  function applyThemeForTab(tab) {
    const activeTab = tab || getActiveTab();
    document.body.dataset.activeTab = activeTab;
    const daily = getDailyEntity();
    let cfg = TAB_PALETTE[activeTab] || TAB_PALETTE.inicio;

    if (currentCircuit === "parintins") {
      // Whole Parintins experience wears the active Boi colors (Garantido red or Caprichoso blue)
      cfg = { c1: daily.c1, c2: daily.c2, ink: "#FFFFFF" };
    } else if (activeTab === "inicio") {
      cfg = { c1: daily.c1, c2: daily.c2, ink: "#FFFFFF" };
    } else if (activeTab === "profiles" && schoolOverride) {
      cfg = { c1: schoolOverride.c1, c2: schoolOverride.c2, ink: "#FFFFFF" };
    } else if (currentCircuit === "sp" && activeTab !== "profiles") {
      // Keep top ribbon & accent tinted with SP daily school colors on SP views
      cfg = { c1: daily.c1, c2: daily.c2, ink: "#FFFFFF" };
    }

    const root = document.documentElement;
    root.style.setProperty("--tab-accent", cfg.c1);
    root.style.setProperty("--tab-accent-2", cfg.c2);
    root.style.setProperty("--tab-accent-ink", cfg.ink || "#FFFFFF");

    const homePav = document.getElementById("homePavilhaoCard");
    if (homePav) {
      const badge = homePav.querySelector(".home-pavilhao-badge");
      const title = homePav.querySelector(".home-pavilhao-title");
      const meta = homePav.querySelector(".home-pavilhao-meta");
      const shuffleBtn = homePav.querySelector("#hpavShuffleBtn");
      const parSwitcher = homePav.querySelector(".hpav-par-switcher");
      const openBtn = homePav.querySelector("[data-hpav-open]");
      const svgWrap = homePav.querySelector(".home-pavilhao-svg");

      if (currentCircuit === "parintins") {
        document.documentElement.dataset.parBoi = daily.slug;
        if (badge) badge.textContent = daily.badge;
        if (title) title.textContent = daily.name;
        if (meta) meta.textContent = daily.meta;
        if (shuffleBtn) shuffleBtn.classList.add("hidden");
        if (parSwitcher) {
          parSwitcher.classList.remove("hidden");
          parSwitcher.querySelectorAll("[data-par-boi]").forEach((b) => {
            const isAct = b.dataset.parBoi === daily.slug;
            b.classList.toggle("active", isAct);
            b.setAttribute("aria-pressed", String(isAct));
          });
        }
        if (openBtn) {
          openBtn.textContent = "Ver apuração 2026";
          openBtn.dataset.hpavOpen = daily.slug;
        }
      } else if (currentCircuit === "sp") {
        delete document.documentElement.dataset.parBoi;
        if (badge) badge.textContent = "Pavilhão do Dia · Carnaval de São Paulo";
        if (title) title.textContent = daily.name;
        if (meta) meta.textContent = `Fundada em ${daily.founded} · ${daily.titlesGE} título(s) no Grupo Especial SP`;
        if (shuffleBtn) {
          shuffleBtn.classList.remove("hidden");
          shuffleBtn.textContent = "Trocar escola";
        }
        if (parSwitcher) parSwitcher.classList.add("hidden");
        if (openBtn) {
          openBtn.textContent = "Ver perfil";
          openBtn.dataset.hpavOpen = daily.slug;
        }
      } else {
        delete document.documentElement.dataset.parBoi;
        if (badge) badge.textContent = "Pavilhão do Dia · muda a cada visita";
        if (title) title.textContent = daily.name;
        if (meta) meta.textContent = `Fundada em ${daily.founded} · ${daily.titlesGE} título(s) no Grupo Especial`;
        if (shuffleBtn) {
          shuffleBtn.classList.remove("hidden");
          shuffleBtn.textContent = "Trocar escola";
        }
        if (parSwitcher) parSwitcher.classList.add("hidden");
        if (openBtn) {
          openBtn.textContent = "Ver perfil";
          openBtn.dataset.hpavOpen = daily.slug;
        }
      }

      if (svgWrap) {
        svgWrap.innerHTML = buildSunburstSvg(daily.c1, daily.c2, 1200, 220, 1020, 110, 1300, 24, 0);
      }
    }
  }

  function rebuildFooterMosaic() {
    const mosaic = document.getElementById("footerPavilhoesMosaic");
    if (!mosaic) return;
    const pool = getActivePool();
    mosaic.innerHTML = `
      <div class="footer-mosaic-track">
        ${pool
          .map(
            (s, i) =>
              `<button type="button" class="footer-mosaic-flag" title="${s.name}" aria-label="${s.name}" data-mosaic-idx="${i}" data-mosaic-school="${s.slug}">${buildSunburstSvg(s.c1, s.c2, 32, 32, 16, 16, 26, 16, 7)}</button>`
          )
          .join("")}
      </div>
    `;
  }

  function injectChrome() {
    if (!document.getElementById("siteTopRibbon")) {
      const ribbon = document.createElement("div");
      ribbon.id = "siteTopRibbon";
      ribbon.className = "site-top-ribbon";
      document.body.insertBefore(ribbon, document.body.firstChild);
    }

    const mainEl = document.querySelector("main.main-content");
    if (mainEl && !document.getElementById("homePavilhaoCard")) {
      const hp = document.createElement("div");
      hp.id = "homePavilhaoCard";
      hp.className = "home-pavilhao-card";
      hp.innerHTML = `
        <div class="home-pavilhao-svg"></div>
        <div class="home-pavilhao-left">
          <span class="home-pavilhao-badge">Pavilhão do Dia · muda a cada visita</span>
          <h2 class="home-pavilhao-title"></h2>
          <p class="home-pavilhao-meta"></p>
        </div>
        <div class="home-pavilhao-actions">
          <div class="hpav-par-switcher hidden" role="group" aria-label="Escolher cor do Festival de Parintins">
            <button type="button" class="hpav-par-btn" data-par-boi="neutro" aria-pressed="true">Neutro</button>
            <button type="button" class="hpav-par-btn" data-par-boi="garantido" aria-pressed="false">Garantido</button>
            <button type="button" class="hpav-par-btn" data-par-boi="caprichoso" aria-pressed="false">Caprichoso</button>
          </div>
          <button type="button" class="hpav-btn-ghost" id="hpavShuffleBtn">Trocar escola</button>
          <button type="button" class="hpav-btn-solid" data-hpav-open="">Ver perfil</button>
        </div>
      `;
      mainEl.insertBefore(hp, mainEl.firstChild);

      hp.querySelectorAll("[data-par-boi]").forEach((btn) => {
        btn.addEventListener("click", () => {
          setParintinsBoi(btn.dataset.parBoi);
        });
      });

      hp.querySelector("#hpavShuffleBtn")?.addEventListener("click", () => {
        const pool = getActivePool();
        dailyIdxByCircuit[currentCircuit] = ((dailyIdxByCircuit[currentCircuit] || 0) + 1) % pool.length;
        applyThemeForTab(getActiveTab());
      });
      hp.querySelector("[data-hpav-open]")?.addEventListener("click", (e) => {
        if (currentCircuit === "parintins") {
          window.PASSARELA_PARINTINS?.switchTab?.("apuracoes");
          window.scrollTo({ top: 0, behavior: "smooth" });
          return;
        }
        const slug = e.currentTarget.dataset.hpavOpen;
        if (slug && window.SAMBAS_PROFILES?.openSchool) {
          window.SAMBAS_PROFILES.openSchool(slug);
        }
      });
    }

    const footerEl = document.querySelector("footer");
    if (footerEl && !document.getElementById("footerPavilhoesMosaic")) {
      const mosaic = document.createElement("div");
      mosaic.id = "footerPavilhoesMosaic";
      mosaic.className = "footer-pavilhoes-mosaic";
      footerEl.parentNode.insertBefore(mosaic, footerEl);
      rebuildFooterMosaic();
      mosaic.addEventListener("click", (e) => {
        const btn = e.target.closest("[data-mosaic-school]");
        if (!btn) return;
        if (currentCircuit === "parintins") {
          dailyIdxByCircuit.parintins = Number(btn.dataset.mosaicIdx) || 0;
          applyThemeForTab(getActiveTab());
          return;
        }
        if (window.SAMBAS_PROFILES?.openSchool) {
          window.SAMBAS_PROFILES.openSchool(btn.dataset.mosaicSchool);
          window.scrollTo({ top: 0, behavior: "smooth" });
        }
      });
    }
  }

  function getColorMode() {
    return document.documentElement.dataset.theme === "dark" ? "dark" : "light";
  }

  function applyColorMode(mode, persist) {
    const isDark = mode === "dark";
    if (isDark) {
      document.documentElement.dataset.theme = "dark";
    } else {
      delete document.documentElement.dataset.theme;
    }

    if (persist) {
      try {
        localStorage.setItem("passarela-theme", isDark ? "dark" : "light");
      } catch (e) {}
    }

    const btn = document.getElementById("themeToggleBtn");
    if (btn) {
      btn.setAttribute("aria-pressed", isDark ? "true" : "false");
      btn.setAttribute("aria-label", isDark ? "Ativar modo claro" : "Ativar modo noturno");
      btn.setAttribute("title", isDark ? "Modo claro" : "Modo noturno");
    }

    const metaTheme = document.querySelector('meta[name="theme-color"]');
    if (metaTheme) {
      metaTheme.setAttribute("content", isDark ? "#111113" : "#c8102e");
    }
  }

  function toggleColorMode() {
    applyColorMode(getColorMode() === "dark" ? "light" : "dark", true);
  }

  function setParintinsBoi(slug) {
    const idx = slug === "garantido" ? 1 : slug === "caprichoso" ? 2 : 0;
    const normSlug = idx === 1 ? "garantido" : idx === 2 ? "caprichoso" : "neutro";
    dailyIdxByCircuit.parintins = idx;
    try {
      localStorage.setItem("passarela-parintins-boi", normSlug);
    } catch (e) {}
    if (currentCircuit === "parintins") {
      applyThemeForTab(getActiveTab());
    }
  }

  function setCircuit(circuit) {
    if (!circuit || !dailyIdxByCircuit.hasOwnProperty(circuit)) return;
    currentCircuit = circuit;
    schoolOverride = null;
    if (circuit === "parintins") {
      dailyIdxByCircuit.parintins = readSavedParintinsIdx();
    }
    rebuildFooterMosaic();
    applyThemeForTab(getActiveTab());
  }

  document.addEventListener("DOMContentLoaded", () => {
    injectChrome();
    applyThemeForTab(getActiveTab());
    applyColorMode(getColorMode(), false);

    document.getElementById("themeToggleBtn")?.addEventListener("click", toggleColorMode);

    const obs = new MutationObserver(() => applyThemeForTab(getActiveTab()));
    const nav1 = document.getElementById("rjSpTabsNav");
    const nav2 = document.getElementById("parintinsTabsNav");
    if (nav1) obs.observe(nav1, { attributes: true, subtree: true, attributeFilter: ["class"] });
    if (nav2) obs.observe(nav2, { attributes: true, subtree: true, attributeFilter: ["class"] });
  });

  window.PASSARELA_THEME = {
    getColorMode,
    setColorMode: (mode) => applyColorMode(mode, true),
    toggleColorMode,
    setCircuit,
    setParintinsBoi,
    setSchoolOverride: (c1, c2) => {
      if (!c1) {
        schoolOverride = null;
      } else {
        schoolOverride = { c1, c2: c2 || "#FFFFFF" };
      }
      applyThemeForTab(getActiveTab());
    },
    clearSchoolOverride: () => {
      if (!schoolOverride) return;
      schoolOverride = null;
      applyThemeForTab(getActiveTab());
    },
  };
})();
