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
  };

  const MOSAIC_SCHOOLS = [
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

  let dailyIdx = Math.floor(Math.random() * MOSAIC_SCHOOLS.length);
  let schoolOverride = null; // { c1, c2 } when viewing a specific school or enredo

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
    const activeBtn = document.querySelector(".tabs-nav .tab-btn.active");
    return activeBtn?.dataset.tab || "inicio";
  }

  function applyThemeForTab(tab) {
    document.body.dataset.activeTab = tab;
    let cfg = TAB_PALETTE[tab] || TAB_PALETTE.inicio;
    const dailySchool = MOSAIC_SCHOOLS[dailyIdx % MOSAIC_SCHOOLS.length];

    if (tab === "inicio") {
      cfg = { c1: dailySchool.c1, c2: dailySchool.c2, ink: "#FFFFFF" };
    } else if (tab === "profiles" && schoolOverride) {
      cfg = { c1: schoolOverride.c1, c2: schoolOverride.c2, ink: "#FFFFFF" };
    }

    const root = document.documentElement;
    root.style.setProperty("--tab-accent", cfg.c1);
    root.style.setProperty("--tab-accent-2", cfg.c2);
    root.style.setProperty("--tab-accent-ink", cfg.ink || "#FFFFFF");

    const homePav = document.getElementById("homePavilhaoCard");
    if (homePav) {
      homePav.querySelector(".home-pavilhao-title").textContent = dailySchool.name;
      homePav.querySelector(".home-pavilhao-meta").textContent =
        `Fundada em ${dailySchool.founded} · ${dailySchool.titlesGE} título(s) no Grupo Especial`;
      const openBtn = homePav.querySelector("[data-hpav-open]");
      if (openBtn) openBtn.dataset.hpavOpen = dailySchool.slug;
      const svgWrap = homePav.querySelector(".home-pavilhao-svg");
      if (svgWrap) {
        svgWrap.innerHTML = buildSunburstSvg(dailySchool.c1, dailySchool.c2, 1200, 220, 1020, 110, 1300, 24, 0);
      }
    }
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
          <button type="button" class="hpav-btn-ghost" id="hpavShuffleBtn">Trocar escola</button>
          <button type="button" class="hpav-btn-solid" data-hpav-open="">Ver perfil</button>
        </div>
      `;
      mainEl.insertBefore(hp, mainEl.firstChild);

      hp.querySelector("#hpavShuffleBtn")?.addEventListener("click", () => {
        dailyIdx = (dailyIdx + 1) % MOSAIC_SCHOOLS.length;
        applyThemeForTab(getActiveTab());
      });
      hp.querySelector("[data-hpav-open]")?.addEventListener("click", (e) => {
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
      mosaic.innerHTML = `
        <div class="footer-mosaic-track">
          ${MOSAIC_SCHOOLS.map(
            (s) =>
              `<button type="button" class="footer-mosaic-flag" title="${s.name} (abrir perfil)" aria-label="${s.name}" data-mosaic-school="${s.slug}">${buildSunburstSvg(s.c1, s.c2, 32, 32, 16, 16, 26, 16, 7)}</button>`
          ).join("")}
        </div>
      `;
      footerEl.parentNode.insertBefore(mosaic, footerEl);
      mosaic.addEventListener("click", (e) => {
        const btn = e.target.closest("[data-mosaic-school]");
        if (btn && window.SAMBAS_PROFILES?.openSchool) {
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

  document.addEventListener("DOMContentLoaded", () => {
    injectChrome();
    applyThemeForTab(getActiveTab());
    applyColorMode(getColorMode(), false);

    document.getElementById("themeToggleBtn")?.addEventListener("click", toggleColorMode);

    const nav = document.querySelector(".tabs-nav");
    if (nav) {
      const obs = new MutationObserver(() => applyThemeForTab(getActiveTab()));
      obs.observe(nav, { attributes: true, subtree: true, attributeFilter: ["class"] });
    }
  });

  window.PASSARELA_THEME = {
    getColorMode,
    setColorMode: (mode) => applyColorMode(mode, true),
    toggleColorMode,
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
