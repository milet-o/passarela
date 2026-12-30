(() => {
  "use strict";

  const CIRCUITS = ["rj", "sp", "parintins"];
  const CIRCUIT_META = {
    rj: {
      brand: "passarela",
      subtitle: "O carnaval carioca em números, palavras e previsão.",
      footer: "passarela. · Acervo histórico e análise estatística do carnaval carioca",
      searchPlaceholder: "Buscar escola, pessoa, enredo, ano ou verso…",
    },
    sp: {
      brand: "passarela",
      subtitle: "O carnaval paulistano em números, letras e apurações.",
      footer: "passarela. · Acervo histórico e análise estatística do carnaval paulistano",
      searchPlaceholder: "Buscar escola de SP, carnavalesco, enredo ou ano…",
    },
    parintins: {
      brand: "bumbódromo",
      subtitle: "O Festival de Parintins em números, toadas e 21 itens.",
      footer: "bumbódromo. · Acervo histórico e análise estatística do Festival de Parintins",
      searchPlaceholder: "Buscar toada, integrante, tema ou ano em Parintins…",
    },
  };

  let activeCircuit = "rj";
  let rjSnapshot = null;
  let spCache = null;
  let spPromise = null;
  let parPromise = null;

  function loadScript(src) {
    return new Promise((resolve, reject) => {
      const s = document.createElement("script");
      s.src = src;
      s.async = true;
      s.onload = () => resolve(true);
      s.onerror = () => reject(new Error(`Falha ao carregar ${src}`));
      document.head.appendChild(s);
    });
  }

  function snapshotRjIfReady() {
    if (rjSnapshot) return;
    if (window.SAMBAS_DB?.sambas) {
      rjSnapshot = {
        db: window.SAMBAS_DB,
        tematica: window.ENREDOS_TEMATICA || null,
        forecast: window.FORECAST_2027 || null,
        logos: window.SCHOOL_LOGOS || {},
        lyricsMap: window.SAMBAS_APP?.getState?.()?.lyricsMap || null,
      };
    }
  }

  function loadSpData() {
    if (spCache) return Promise.resolve(spCache);
    if (spPromise) return spPromise;
    spPromise = Promise.all([
      loadScript("/data/sp/sambas.js?v=20261230c"),
      loadScript("/data/sp/enredos_tematica.js?v=20261230c"),
      fetch("/data/sp/school_logos.json?v=20261230e").then((r) => (r.ok ? r.json() : {})).catch(() => ({})),
    ])
      .then(([, , logos]) => {
        spCache = {
          db: window.PASSARELA_SP_DB || null,
          tematica: window.PASSARELA_SP_TEMATICA || null,
          logos: logos || {},
          lyricsMap: null,
        };
        return spCache;
      })
      .catch((err) => {
        spPromise = null;
        console.warn("Erro ao carregar base de SP:", err);
        return null;
      });
    return spPromise;
  }

  function loadParintinsData() {
    if (window.PASSARELA_PARINTINS_DB && window.PASSARELA_PARINTINS_TOADAS && window.PASSARELA_PARINTINS_ELENCO) {
      return Promise.resolve(true);
    }
    if (parPromise) return parPromise;
    parPromise = Promise.all([
      loadScript("/data/parintins/edicoes.js?v=20261230a"),
      loadScript("/data/parintins/toadas.js?v=20261230a"),
      fetch("/data/parintins/elenco.json?v=20261230a")
        .then((r) => (r.ok ? r.json() : null))
        .then((j) => {
          window.PASSARELA_PARINTINS_ELENCO = j;
          return true;
        }),
    ])
      .then(() => true)
      .catch((err) => {
        parPromise = null;
        console.warn("Erro ao carregar base de Parintins:", err);
        return false;
      });
    return parPromise;
  }

  function updateChrome(target) {
    const meta = CIRCUIT_META[target] || CIRCUIT_META.rj;
    document.documentElement.dataset.circuit = target;

    const brandNameEl = document.getElementById("brandNameText");
    if (brandNameEl) brandNameEl.textContent = meta.brand || "passarela";
    const sub = document.getElementById("siteSubtitle");
    if (sub) sub.textContent = meta.subtitle;
    const foot = document.getElementById("siteFooterCopy");
    if (foot) foot.textContent = meta.footer;
    const search = document.getElementById("globalProfileSearch");
    if (search) search.placeholder = meta.searchPlaceholder;

    const switcher = document.getElementById("circuitSwitcher");
    if (switcher) {
      switcher.dataset.active = target;
      switcher.querySelectorAll(".circuit-opt").forEach((btn) => {
        const isAct = btn.dataset.circuit === target;
        btn.classList.toggle("active", isAct);
        btn.setAttribute("aria-selected", String(isAct));
      });
      positionPill(switcher, false);
    }

    const rjSpNav = document.getElementById("rjSpTabsNav");
    const parNav = document.getElementById("parintinsTabsNav");
    const parRoot = document.getElementById("parintinsRoot");
    const lexBand = document.getElementById("lexicalControlsBand");
    const panels = document.querySelectorAll(".tab-panel");

    if (target === "parintins") {
      if (rjSpNav) rjSpNav.classList.add("hidden");
      if (parNav) parNav.classList.remove("hidden");
      if (parRoot) parRoot.classList.remove("hidden");
      if (lexBand) lexBand.classList.add("hidden");
      panels.forEach((p) => p.classList.add("hidden"));
    } else {
      if (rjSpNav) rjSpNav.classList.remove("hidden");
      if (parNav) parNav.classList.add("hidden");
      if (parRoot) parRoot.classList.add("hidden");
      panels.forEach((p) => p.classList.remove("hidden"));
      // Hide RJ-specific Forecast 2027 & Simulator tabs in SP
      document.querySelectorAll('#rjSpTabsNav .tab-btn[data-tab="forecast2027"], #rjSpTabsNav .tab-btn[data-tab="simulator"]').forEach((b) => {
        b.classList.toggle("hidden", target === "sp");
      });
    }
  }

  function showMainLoading(label) {
    const appTab = window.SAMBAS_APP?.getState?.()?.activeTab || "inicio";
    const el = document.getElementById(`tab-${appTab}`);
    if (el) {
      el.innerHTML = `<div class="data-panel pad-panel db-loading-card" role="status"><span class="db-spinner"></span><div><strong>${label}</strong><p class="panel-desc" style="margin:2px 0 0;">Preparando acervo completo…</p></div></div>`;
    }
  }

  function switchCircuit(target, opts = {}) {
    if (!CIRCUITS.includes(target)) return;
    const prev = activeCircuit;
    if (prev === "rj") snapshotRjIfReady();
    if (prev === "sp" && spCache && window.SAMBAS_APP?.getState) {
      spCache.lyricsMap = window.SAMBAS_APP.getState().lyricsMap || spCache.lyricsMap;
    }

    activeCircuit = target;
    updateChrome(target);
    window.PASSARELA_THEME?.setCircuit?.(target);

    if (target === "parintins") {
      const pTab = opts.parTab || window.PASSARELA_PARINTINS?.getActiveTab?.() || "inicio";
      window.PASSARELA_PARINTINS?.render?.(pTab);
      window.PASSARELA_THEME?.setCircuit?.("parintins");
      if (!opts.skipUrlSync && window.SAMBAS_ROUTER?.syncPath) {
        const path = pTab === "inicio" ? "/parintins" : `/parintins/${pTab}`;
        window.SAMBAS_ROUTER.syncPath(path, {
          title: "bumbódromo. · Parintins",
          desc: "O Festival Folclórico de Parintins em números, toadas e 21 itens.",
        });
      }
      loadParintinsData().then(() => {
        if (activeCircuit === "parintins") {
          window.PASSARELA_PARINTINS?.render?.(window.PASSARELA_PARINTINS.getActiveTab());
          window.PASSARELA_THEME?.setCircuit?.("parintins");
        }
      });
      return;
    }

    if (target === "sp") {
      showMainLoading("Carregando Carnaval de São Paulo (1949–2027)…");
      loadSpData().then((cache) => {
        if (!cache || activeCircuit !== "sp") return;
        window.SAMBAS_DB = cache.db;
        window.ENREDOS_TEMATICA = cache.tematica;
        window.FORECAST_2027 = null;
        window.SCHOOL_LOGOS = cache.logos;
        window.SAMBAS_PROFILES?.resetIndex?.();
        window.SAMBAS_TEMATICA?.resetForCircuit?.();
        window.SAMBAS_RANKINGS?.resetForCircuit?.();
        window.SAMBAS_SEASON?.resetForCircuit?.();
        window.SAMBAS_APP?.renderMethodForCircuit?.("sp");
        window.SAMBAS_APP?.rehydrateForCircuit?.({
          circuit: "sp",
          db: cache.db,
          lyricsUrl: "/data/sp/sambas_letras.json?v=20261230a",
          lyricsMap: cache.lyricsMap,
        });
        const curTab = window.SAMBAS_APP?.getState?.()?.activeTab || "inicio";
        const nextTab = curTab === "forecast2027" || curTab === "simulator" ? "inicio" : curTab;
        if (opts.resolveAfter && window.SAMBAS_ROUTER?.resolveCurrentUrl) {
          window.SAMBAS_ROUTER.resolveCurrentUrl(true);
        } else {
          window.SAMBAS_APP?.switchTab?.(nextTab, { skipUrlSync: Boolean(opts.skipUrlSync) });
        }
        window.SAMBAS_APP?.updateNavInkBar?.(true);
      });
      return;
    }

    // Back to RJ
    const restore = () => {
      if (rjSnapshot && activeCircuit === "rj") {
        window.SAMBAS_DB = rjSnapshot.db;
        window.ENREDOS_TEMATICA = rjSnapshot.tematica;
        window.FORECAST_2027 = rjSnapshot.forecast;
        window.SCHOOL_LOGOS = rjSnapshot.logos;
        window.SAMBAS_PROFILES?.resetIndex?.();
        window.SAMBAS_TEMATICA?.resetForCircuit?.();
        window.SAMBAS_RANKINGS?.resetForCircuit?.();
        window.SAMBAS_SEASON?.resetForCircuit?.();
        window.SAMBAS_APP?.renderMethodForCircuit?.("rj");
        window.SAMBAS_APP?.rehydrateForCircuit?.({
          circuit: "rj",
          db: rjSnapshot.db,
          lyricsUrl: "/data/sambas_letras.json?v=20261217f",
          lyricsMap: rjSnapshot.lyricsMap,
        });
        const curTab = window.SAMBAS_APP?.getState?.()?.activeTab || "inicio";
        if (opts.resolveAfter && window.SAMBAS_ROUTER?.resolveCurrentUrl) {
          window.SAMBAS_ROUTER.resolveCurrentUrl(true);
        } else {
          window.SAMBAS_APP?.switchTab?.(curTab, { skipUrlSync: Boolean(opts.skipUrlSync) });
        }
        window.SAMBAS_APP?.updateNavInkBar?.(true);
      }
    };

    if (rjSnapshot) {
      restore();
    } else if (window.SAMBAS_APP?.ensureMainDbLoaded) {
      window.SAMBAS_APP.ensureMainDbLoaded().then(() => {
        snapshotRjIfReady();
        restore();
      });
    }
  }

  // ---------------- DRAGGABLE / CLICKABLE PILL ----------------
  function positionPill(switcher, immediate) {
    const pill = switcher.querySelector(".circuit-pill");
    const activeBtn = switcher.querySelector(".circuit-opt.active");
    if (!pill || !activeBtn) return;
    if (immediate) pill.style.transition = "none";
    pill.style.width = `${activeBtn.offsetWidth}px`;
    pill.style.transform = `translateX(${activeBtn.offsetLeft}px)`;
    if (immediate) {
      void pill.offsetWidth;
      pill.style.transition = "";
    }
  }

  function initSwitcher() {
    const switcher = document.getElementById("circuitSwitcher");
    if (!switcher) return;
    const btns = Array.from(switcher.querySelectorAll(".circuit-opt"));
    const pill = switcher.querySelector(".circuit-pill");

    positionPill(switcher, true);
    if (document.fonts?.ready) {
      document.fonts.ready.then(() => positionPill(switcher, true));
    }
    window.addEventListener("resize", () => positionPill(switcher, true));

    // Click & Keyboard
    btns.forEach((btn, idx) => {
      btn.addEventListener("click", (e) => {
        if (switcher.dataset.justDragged === "1") {
          switcher.dataset.justDragged = "0";
          e.preventDefault();
          return;
        }
        switchCircuit(btn.dataset.circuit);
      });
      btn.addEventListener("keydown", (e) => {
        if (e.key === "ArrowRight") {
          e.preventDefault();
          const n = btns[(idx + 1) % btns.length];
          n.focus();
          switchCircuit(n.dataset.circuit);
        } else if (e.key === "ArrowLeft") {
          e.preventDefault();
          const p = btns[(idx - 1 + btns.length) % btns.length];
          p.focus();
          switchCircuit(p.dataset.circuit);
        }
      });
    });

    // Pointer drag interaction — ONLY capture pointer after real horizontal drag (>6px)
    // so simple clicks on <button class="circuit-opt"> always fire natively on the first click!
    let dragging = false;
    let moved = false;
    let startX = 0;
    let startLeft = 0;
    let activePointerId = null;

    switcher.addEventListener("pointerdown", (e) => {
      if (e.button !== 0 && e.pointerType === "mouse") return;
      const activeBtn = switcher.querySelector(".circuit-opt.active");
      if (!activeBtn || !pill) return;
      dragging = true;
      moved = false;
      startX = e.clientX;
      startLeft = activeBtn.offsetLeft;
      activePointerId = e.pointerId;
    });

    switcher.addEventListener("pointermove", (e) => {
      if (!dragging || !pill) return;
      const dx = e.clientX - startX;
      if (!moved && Math.abs(dx) > 6) {
        moved = true;
        switcher.classList.add("is-dragging");
        try { switcher.setPointerCapture(activePointerId); } catch (_) {}
      }
      if (!moved) return;
      const minX = btns[0].offsetLeft;
      const last = btns[btns.length - 1];
      const maxX = last.offsetLeft;
      const nextX = Math.max(minX, Math.min(maxX, startLeft + dx));
      pill.style.transform = `translateX(${nextX}px)`;
    });

    const endDrag = (e) => {
      if (!dragging) return;
      dragging = false;
      if (!moved) {
        activePointerId = null;
        return;
      }
      switcher.classList.remove("is-dragging");
      try { switcher.releasePointerCapture(activePointerId); } catch (_) {}
      activePointerId = null;
      switcher.dataset.justDragged = "1";
      setTimeout(() => { switcher.dataset.justDragged = "0"; }, 80);
      const rect = switcher.getBoundingClientRect();
      const relX = e.clientX - rect.left;
      let best = btns[0];
      let bestDist = Infinity;
      for (const b of btns) {
        const cx = b.offsetLeft + b.offsetWidth / 2;
        const d = Math.abs(relX - cx);
        if (d < bestDist) {
          bestDist = d;
          best = b;
        }
      }
      if (best.dataset.circuit !== activeCircuit) {
        switchCircuit(best.dataset.circuit);
      } else {
        positionPill(switcher, false);
      }
    };

    switcher.addEventListener("pointerup", endDrag);
    switcher.addEventListener("pointercancel", endDrag);

    // Parintins tab navigation
    document.querySelectorAll("#parintinsTabsNav .tab-btn").forEach((b) => {
      b.addEventListener("click", () => {
        window.PASSARELA_PARINTINS?.switchTab?.(b.dataset.parTab);
      });
    });

    // Capture-phase search interception for Parintins
    const searchInput = document.getElementById("globalProfileSearch");
    const searchDrop = document.getElementById("globalSearchResults");
    if (searchInput && searchDrop) {
      searchInput.addEventListener("input", (e) => {
        if (activeCircuit !== "parintins") return;
        e.stopImmediatePropagation();
        const q = searchInput.value.trim();
        if (q.length < 2) {
          searchDrop.classList.add("hidden");
          return;
        }
        const items = window.PASSARELA_PARINTINS?.searchGlobal?.(q) || [];
        if (!items.length) {
          searchDrop.innerHTML = '<div class="search-empty">Nenhum resultado em Parintins.</div>';
        } else {
          searchDrop.innerHTML = items.map((it, idx) => `<button type="button" class="search-result-item" data-par-sr="${idx}">
            <span class="search-result-type">${it.type}</span>
            <strong>${it.title}</strong>
            <small>${it.sub || ""}</small>
          </button>`).join("");
          searchDrop.querySelectorAll("[data-par-sr]").forEach((btn) => {
            btn.addEventListener("click", () => {
              items[Number(btn.dataset.parSr)]?.action?.();
              searchDrop.classList.add("hidden");
              searchInput.value = "";
            });
          });
        }
        searchDrop.classList.remove("hidden");
      }, true);
    }

    // Intercept brand logo click when in Parintins
    const brandBtn = document.getElementById("brandHomeBtn");
    if (brandBtn) {
      brandBtn.addEventListener("click", (e) => {
        if (activeCircuit === "parintins") {
          e.stopImmediatePropagation();
          window.PASSARELA_PARINTINS?.switchTab?.("inicio");
        }
      }, true);
    }
  }

  document.addEventListener("DOMContentLoaded", () => {
    snapshotRjIfReady();
    initSwitcher();
    // Pre-sync if initial URL is /sp or /parintins
    const path = window.location.pathname || "/";
    if (path === "/parintins" || path.startsWith("/parintins/")) {
      const sub = path.slice("/parintins".length).replace(/^\/+/, "") || "inicio";
      switchCircuit("parintins", { skipUrlSync: true, parTab: sub });
    } else if (path === "/sp" || path.startsWith("/sp/")) {
      switchCircuit("sp", { skipUrlSync: true, resolveAfter: true });
    }
  });

  window.PASSARELA_CIRCUITS = {
    getActive: () => activeCircuit,
    switchCircuit,
    loadSpData,
    loadParintinsData,
  };
})();
