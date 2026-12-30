(() => {
  "use strict";

  const SITE_ORIGIN = "https://passareladados.vercel.app";
  const DEFAULT_TITLE = "passarela. — O carnaval carioca em números, palavras e previsão";
  const DEFAULT_DESC = "Acervo de 2.845 desfiles (1932–2027), dossiês e glossário interativo de enredos, perfis de escolas e projeções estatísticas para 2027.";

  const TAB_TO_PATH = {
    inicio: "/",
    forecast2027: "/previsao-2027",
    simulator: "/simulador",
    enredos: "/enredos",
    profiles: "/perfis",
    palavras: "/palavras",
    rankings: "/rankings",
    season: "/ano/2026",
    mitos: "/mitos",
    compare: "/comparar",
    method: "/metodologia",
  };

  const PALAVRAS_SUB_TO_PATH = {
    freq: "/palavras/frequencia",
    ranking: "/palavras/ranking",
    lyrics: "/palavras/letras",
    decades: "/palavras/decadas",
  };

  const TAB_META = {
    inicio: { title: DEFAULT_TITLE, desc: DEFAULT_DESC },
    forecast2027: { title: "Previsão 2027 · passarela.", desc: "Projeções estatísticas de Monte Carlo (Weighted Ridge V2 e Plackett-Luce) para o Grupo Especial de 2027." },
    simulator: { title: "Simulador 2027 · passarela.", desc: "Simule cenários de crítica, ordem de desfile e barracão para o Carnaval de 2027." },
    enredos: { title: "Enredos (1932–2027) · passarela.", desc: "Classificação temática auditada de 2.845 enredos do carnaval carioca com gráficos por década e filtros." },
    profiles: { title: "Perfis de Escolas & Integrantes · passarela.", desc: "Histórico, notas por quesito, fichas técnicas e elencos de escolas de samba e profissionais do carnaval carioca." },
    palavras: { title: "Palavras & Letras · passarela.", desc: "Frequência lexical, ranking Bayesiano de palavras pé-quente, décadas e acervo completo de letras (1932–2026)." },
    rankings: { title: "Rankings Históricos · passarela.", desc: "Rankings filtráveis de intérpretes, carnavalescos, mestres de bateria, casais e escolas com evolução temporal (1932–2026)." },
    season: { title: "Apuração & Temporadas · passarela.", desc: "Classificação oficial, leitura dos envelopes, raio-X dos quesitos e mercado de barracão." },
    mitos: { title: "Mitos da Sapucaí · passarela.", desc: "Fact-check estatístico dos maiores dogmas do carnaval carioca com base em dados históricos (1932–2026)." },
    compare: { title: "Comparador Cara a Cara · passarela.", desc: "Compare escolas de samba e integrantes lado a lado com confronto direto e quesitos." },
    method: { title: "Metodologia · passarela.", desc: "Regras de coleta, classificação temática, suavização Bayesiana e validação do modelo de previsão." },
  };

  let initialized = false;
  let resolvingPop = false;

  function setMeta(title, desc, pathname) {
    const finalTitle = title || DEFAULT_TITLE;
    const finalDesc = desc || DEFAULT_DESC;
    const cleanPath = pathname && pathname.startsWith("/") ? pathname : `/${pathname || ""}`;
    const fullUrl = `${SITE_ORIGIN}${cleanPath}`;

    document.title = finalTitle;

    const descEl = document.querySelector('meta[name="description"]');
    if (descEl) descEl.setAttribute("content", finalDesc);

    const ogTitle = document.querySelector('meta[property="og:title"]');
    if (ogTitle) ogTitle.setAttribute("content", finalTitle);

    const ogDesc = document.querySelector('meta[property="og:description"]');
    if (ogDesc) ogDesc.setAttribute("content", finalDesc);

    const ogUrl = document.querySelector('meta[property="og:url"]');
    if (ogUrl) ogUrl.setAttribute("content", fullUrl);

    let canon = document.querySelector('link[rel="canonical"]');
    if (!canon) {
      canon = document.createElement("link");
      canon.setAttribute("rel", "canonical");
      document.head.appendChild(canon);
    }
    canon.setAttribute("href", fullUrl);
  }

  function pushOrReplace(targetUrl, mode = "push") {
    if (resolvingPop) return;
    if (typeof window.history?.pushState !== "function") return;
    const current = window.location.pathname + window.location.search;
    if (current === targetUrl) return;
    try {
      if (mode === "replace") {
        window.history.replaceState({ url: targetUrl }, "", targetUrl);
      } else {
        window.history.pushState({ url: targetUrl }, "", targetUrl);
      }
    } catch (_) {
      // Ignore history errors on file:// origins
    }
  }

  function buildAbsoluteUrl(pathOrUrl) {
    if (!pathOrUrl) return window.location.href;
    if (/^https?:\/\//i.test(pathOrUrl)) return pathOrUrl;
    const path = pathOrUrl.startsWith("/") ? pathOrUrl : `/${pathOrUrl}`;
    return `${window.location.origin}${path}`;
  }

  function getCircuitPrefix() {
    const c = window.PASSARELA_CIRCUITS?.getActive?.() || "rj";
    if (c === "sp") return "/sp";
    if (c === "parintins") return "/parintins";
    return "";
  }

  function applyCircuitPrefix(path) {
    const pref = getCircuitPrefix();
    if (!pref) return path;
    if (path === pref || path.startsWith(`${pref}/`)) return path;
    if (path === "/") return pref;
    return `${pref}${path.startsWith("/") ? path : `/${path}`}`;
  }

  function syncTab(tab, opts = {}) {
    const mode = opts.replace ? "replace" : "push";
    let path = TAB_TO_PATH[tab] || "/";
    if (tab === "palavras" && opts.sub && PALAVRAS_SUB_TO_PATH[opts.sub]) {
      path = PALAVRAS_SUB_TO_PATH[opts.sub];
    }
    path = applyCircuitPrefix(path);
    const qs = opts.search || "";
    const targetUrl = path + qs;
    if (!opts.skipHistory) pushOrReplace(targetUrl, mode);
    const meta = TAB_META[tab] || TAB_META.inicio;
    setMeta(opts.title || meta.title, opts.desc || meta.desc, path);
  }

  function syncPath(path, opts = {}) {
    const mode = opts.replace ? "replace" : "push";
    const qs = opts.search || "";
    const cleanPath = applyCircuitPrefix(path.startsWith("/") ? path : `/${path}`);
    const targetUrl = cleanPath + qs;
    if (!opts.skipHistory) pushOrReplace(targetUrl, mode);
    setMeta(opts.title, opts.desc, cleanPath);
  }

  function copyLink(pathOrUrl, btnEl) {
    const url = buildAbsoluteUrl(pathOrUrl || (window.location.pathname + window.location.search));
    const done = () => {
      if (!btnEl) return;
      const orig = btnEl.dataset.origLabel || btnEl.textContent;
      btnEl.dataset.origLabel = orig;
      btnEl.textContent = "Link copiado!";
      btnEl.classList.add("is-copied");
      setTimeout(() => {
        btnEl.textContent = orig;
        btnEl.classList.remove("is-copied");
      }, 1800);
    };

    if (navigator.clipboard?.writeText) {
      navigator.clipboard.writeText(url).then(done).catch(() => fallbackCopy(url, done));
    } else {
      fallbackCopy(url, done);
    }
  }

  function fallbackCopy(text, cb) {
    try {
      const ta = document.createElement("textarea");
      ta.value = text;
      ta.style.position = "fixed";
      ta.style.opacity = "0";
      document.body.appendChild(ta);
      ta.select();
      document.execCommand("copy");
      ta.remove();
      cb();
    } catch (_) {
      cb();
    }
  }

  function resolveCurrentUrl(isPop = false) {
    const api = window.SAMBAS_APP;
    const prof = window.SAMBAS_PROFILES;
    const tem = window.SAMBAS_TEMATICA;
    if (!api) return false;

    let rawPath = (window.location.pathname || "/").replace(/\/+$/, "") || "/";
    const params = new URLSearchParams(window.location.search || "");

    // Multi-circuit prefix handling (/parintins/... and /sp/...)
    if (rawPath === "/parintins" || rawPath.startsWith("/parintins/")) {
      const subPath = rawPath.slice("/parintins".length).replace(/^\/+/, "") || "inicio";
      const validPar = new Set(["inicio", "apuracoes", "elenco", "toadas", "temas", "mitos", "metodologia"]);
      const parTab = validPar.has(subPath.split("/")[0]) ? subPath.split("/")[0] : "inicio";
      if (window.PASSARELA_CIRCUITS?.switchCircuit) {
        window.PASSARELA_CIRCUITS.switchCircuit("parintins", { skipUrlSync: true, parTab });
      }
      return true;
    }

    if (rawPath === "/sp" || rawPath.startsWith("/sp/")) {
      rawPath = rawPath.slice("/sp".length) || "/";
      if (window.PASSARELA_CIRCUITS?.getActive?.() !== "sp" && window.PASSARELA_CIRCUITS?.switchCircuit) {
        window.PASSARELA_CIRCUITS.switchCircuit("sp", { skipUrlSync: true, resolveAfter: true });
        return true;
      }
    } else if (window.PASSARELA_CIRCUITS?.getActive?.() && window.PASSARELA_CIRCUITS.getActive() !== "rj") {
      if (window.PASSARELA_CIRCUITS?.switchCircuit) {
        window.PASSARELA_CIRCUITS.switchCircuit("rj", { skipUrlSync: true, resolveAfter: true });
        return true;
      }
    }

    const needsDbTab = (() => {
      if (/^\/(?:enredo|escola|integrante)\//i.test(rawPath)) return rawPath.startsWith("/enredo/") ? "profiles" : "profiles";
      if (/^\/(?:ano|carnaval)\/\d{4}$/i.test(rawPath) || rawPath === "/apuracoes" || rawPath === "/quesitos" || rawPath === "/mercado") return "season";
      if (rawPath === "/mitos") return "mitos";
      if (rawPath.startsWith("/comparar")) return "rankings";
      if (rawPath === "/rankings") return "rankings";
      if (rawPath === "/enredos") return "enredos";
      if (rawPath === "/perfis") return "profiles";
      if (rawPath.startsWith("/palavras") || rawPath === "/decadas") return "palavras";
      return null;
    })();

    if (needsDbTab && api.isMainDbLoaded && !api.isMainDbLoaded()) {
      resolvingPop = true;
      try {
        api.switchTab(needsDbTab, { skipUrlSync: true });
        if (api.showDbLoading) api.showDbLoading(needsDbTab);
        api.ensureMainDbLoaded().then((ok) => {
          if (ok) resolveCurrentUrl(true);
        });
      } finally {
        resolvingPop = false;
      }
      return true;
    }

    resolvingPop = true;
    try {
      // 1. /enredo/<id>
      const mEnredo = rawPath.match(/^\/enredo\/([^/]+)$/i);
      if (mEnredo && prof?.openEnredo) {
        const eid = decodeURIComponent(mEnredo[1]);
        const ok = prof.openEnredo(eid, true, { skipUrlSync: true });
        if (ok !== false) return true;
      }

      // 2. /escola/<slug>[/<subtab>]
      const mSchool = rawPath.match(/^\/escola\/([^/]+)(?:\/([^/]+))?$/i);
      if (mSchool && prof?.openSchool) {
        const slug = decodeURIComponent(mSchool[1]);
        const sub = mSchool[2] ? decodeURIComponent(mSchool[2]) : "overview";
        const ok = prof.openSchool(slug, sub, true, { skipUrlSync: true });
        if (ok !== false) return true;
      }

      // 3. /integrante/<slug>
      const mPerson = rawPath.match(/^\/integrante\/([^/]+)$/i);
      if (mPerson && prof?.openPersonBySlug) {
        const pSlug = decodeURIComponent(mPerson[1]);
        const ok = prof.openPersonBySlug(pSlug, true, { skipUrlSync: true });
        if (ok !== false) return true;
      }

      // 4. /enredos (+ query params)
      if (rawPath === "/enredos") {
        if (tem?.applyQueryParams) tem.applyQueryParams(params);
        api.switchTab("enredos", { skipUrlSync: true });
        setMeta(TAB_META.enredos.title, TAB_META.enredos.desc, "/enredos");
        return true;
      }

      // 4b. /apuracoes, /ano/<YYYY>, /carnaval/<YYYY>, /quesitos, /mercado
      if (rawPath === "/apuracoes") {
        if (window.SAMBAS_SEASON?.openSeason) {
          window.SAMBAS_SEASON.openSeason(2026, params.get("grupo") || "", { skipUrlSync: true, sub: "temporada" });
          return true;
        }
      }
      if (rawPath === "/quesitos" && window.SAMBAS_SEASON?.openSubTab) {
        window.SAMBAS_SEASON.openSubTab("quesitos", { skipUrlSync: true });
        return true;
      }
      if (rawPath === "/mercado" && window.SAMBAS_SEASON?.openSubTab) {
        window.SAMBAS_SEASON.openSubTab("mercado", { skipUrlSync: true });
        return true;
      }
      const mSeason = rawPath.match(/^\/(?:ano|carnaval)\/(\d{4})$/i);
      if (mSeason && window.SAMBAS_SEASON?.openSeason) {
        window.SAMBAS_SEASON.openSeason(Number(mSeason[1]), params.get("grupo") || "", { skipUrlSync: true, sub: "temporada" });
        return true;
      }
      if (rawPath === "/mitos") {
        api.switchTab("mitos", { skipUrlSync: true });
        setMeta(TAB_META.mitos.title, TAB_META.mitos.desc, "/mitos");
        return true;
      }
      if (rawPath === "/guia-2027" && window.SAMBAS_MONEYBALL?.openForecastSub) {
        window.SAMBAS_MONEYBALL.openForecastSub("guia", { skipUrlSync: true });
        setMeta("Guia das 3 Noites 2027 · passarela.", "Ordem oficial, enredos, fichas técnicas e previsão das 12 escolas do Grupo Especial 2027.", "/guia-2027");
        return true;
      }
      if (rawPath === "/palpite-2027" && window.SAMBAS_MONEYBALL?.openForecastSub) {
        window.SAMBAS_MONEYBALL.openForecastSub("palpite", { skipUrlSync: true });
        setMeta("Monte seu Palpite 2027 · passarela.", "Ordene as 12 escolas do Grupo Especial 2027, compare com o modelo e baixe seu card PNG.", "/palpite-2027");
        return true;
      }

      // 4c. /comparar[/<mode>/<a-vs-b>]
      const mCmp = rawPath.match(/^\/comparar(?:\/(school|escola|person|pessoa)\/([^/]+))?$/i);
      if (mCmp && window.SAMBAS_COMPARE?.openCompare) {
        const rawM = (mCmp[1] || "school").toLowerCase();
        const mode = (rawM === "person" || rawM === "pessoa") ? "person" : "school";
        let a = "", b = "";
        if (mCmp[2] && mCmp[2].includes("-vs-")) {
          const parts = mCmp[2].split("-vs-");
          a = decodeURIComponent(parts[0] || "");
          b = decodeURIComponent(parts.slice(1).join("-vs-") || "");
        }
        window.SAMBAS_COMPARE.openCompare(mode, a, b, { skipUrlSync: true });
        return true;
      }

      // 5. /palavras[/(frequencia|ranking|letras)]
      if (rawPath === "/palavras" || rawPath === "/palavras/frequencia") {
        api.switchTab("freq", { skipUrlSync: true });
        setMeta(TAB_META.palavras.title, TAB_META.palavras.desc, rawPath);
        const w = params.get("palavra");
        if (w && api.openWordDrawer) api.openWordDrawer(w);
        return true;
      }
      if (rawPath === "/palavras/ranking") {
        api.switchTab("ranking", { skipUrlSync: true });
        setMeta(TAB_META.palavras.title, TAB_META.palavras.desc, rawPath);
        return true;
      }
      if (rawPath === "/palavras/letras") {
        api.switchTab("lyrics", { skipUrlSync: true });
        setMeta(TAB_META.palavras.title, TAB_META.palavras.desc, rawPath);
        return true;
      }
      if (rawPath === "/palavras/decadas" || rawPath === "/decadas") {
        api.switchTab("decades", { skipUrlSync: true });
        setMeta(TAB_META.palavras.title, TAB_META.palavras.desc, "/palavras/decadas");
        return true;
      }
      if (rawPath === "/rankings") {
        if (window.SAMBAS_RANKINGS?.applyQueryParams) {
          window.SAMBAS_RANKINGS.applyQueryParams(params);
        }
        api.switchTab("rankings", { skipUrlSync: true });
        setMeta(TAB_META.rankings.title, TAB_META.rankings.desc, "/rankings");
        return true;
      }

      if (rawPath === "/bugs" || rawPath === "/sugestoes") {
        let robotsMeta = document.querySelector('meta[name="robots"]');
        if (!robotsMeta) {
          robotsMeta = document.createElement("meta");
          robotsMeta.setAttribute("name", "robots");
          document.head.appendChild(robotsMeta);
        }
        robotsMeta.setAttribute("content", "noindex, nofollow");
        api.switchTab("bugs", { skipUrlSync: true });
        setMeta("Caixa Privada · passarela.", "Triagem interna de bugs e sugestões.", rawPath);
        return true;
      }

      // 6. Rotas diretas de abas
      const simpleMap = {
        "/": "inicio",
        "/previsao-2027": "forecast2027",
        "/simulador": "simulator",
        "/perfis": "profiles",
        "/metodologia": "method",
      };
      if (simpleMap[rawPath]) {
        const tab = simpleMap[rawPath];
        if (tab === "profiles" && prof?.openDirectoryHome) {
          prof.openDirectoryHome({ skipUrlSync: true });
        } else {
          api.switchTab(tab, { skipUrlSync: true });
        }
        const meta = TAB_META[tab] || TAB_META.inicio;
        setMeta(meta.title, meta.desc, rawPath);
        return true;
      }

      // Fallback -> início
      api.switchTab("inicio", { skipUrlSync: true });
      setMeta(DEFAULT_TITLE, DEFAULT_DESC, "/");
      if (!isPop && rawPath !== "/") pushOrReplace("/", "replace");
      return false;
    } finally {
      resolvingPop = false;
    }
  }

  function init() {
    if (initialized) return;
    initialized = true;

    window.addEventListener("popstate", () => {
      resolveCurrentUrl(true);
    });

    document.addEventListener("click", (e) => {
      const hashLink = e.target.closest('a[href^="#"]');
      if (hashLink) {
        const targetId = (hashLink.getAttribute("href") || "").slice(1);
        if (targetId) {
          e.preventDefault();
          const targetEl = document.getElementById(targetId);
          if (targetEl) {
            targetEl.scrollIntoView({ behavior: "smooth", block: "start" });
          }
        }
        return;
      }

      const copyBtn = e.target.closest("[data-copy-link]");
      if (copyBtn) {
        e.preventDefault();
        e.stopPropagation();
        copyLink(copyBtn.dataset.copyLink || "", copyBtn);
      }
    });

    resolveCurrentUrl(false);
  }

  window.SAMBAS_ROUTER = {
    SITE_ORIGIN,
    init,
    syncTab,
    syncPath,
    setMeta,
    copyLink,
    resolveCurrentUrl,
  };
})();
