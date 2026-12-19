(() => {
  "use strict";

  const audio = new Audio();
  audio.preload = "none";

  const STATIONS = [
    { key: "all", label: "Todas (1.755)" },
    { key: "champs_ge", label: "Campeãs (GE)" },
    { key: "sambodromo", label: "Era Sambódromo (84–99)" },
    { key: "sec21", label: "Século XXI (00–26)" },
  ];

  const state = {
    current: null,
    playing: false,
    station: "all",
    queue: [],
    queueIndex: -1,
    queueLabel: "",
    history: [],
    lyricsOpen: false,
  };

  function esc(str) {
    return String(str == null ? "" : str)
      .replace(/&/g, "&amp;")
      .replace(/</g, "&lt;")
      .replace(/>/g, "&gt;")
      .replace(/"/g, "&quot;");
  }

  function fmtTime(sec) {
    if (!Number.isFinite(sec) || sec <= 0) return "0:00";
    const m = Math.floor(sec / 60);
    const s = Math.floor(sec % 60);
    return `${m}:${s < 10 ? "0" : ""}${s}`;
  }

  function getStationPool() {
    const sambas = (window.SAMBAS_DB?.sambas || []).filter((s) => s.audio_url);
    if (state.station === "champs_ge") {
      return sambas.filter((s) => s.is_campea && s.grupo === "Grupo Especial");
    }
    if (state.station === "sambodromo") {
      return sambas.filter((s) => s.year >= 1984 && s.year <= 1999);
    }
    if (state.station === "sec21") {
      return sambas.filter((s) => s.year >= 2000);
    }
    return sambas;
  }

  function ensureBar() {
    let bar = document.getElementById("radioPlayerBar");
    if (bar) return bar;
    bar = document.createElement("aside");
    bar.id = "radioPlayerBar";
    bar.className = "radio-player-bar hidden";
    bar.setAttribute("aria-label", "Rádio Passarela");
    bar.innerHTML = `
      <div class="radio-lyrics-panel hidden" id="radioLyricsPanel">
        <div class="radio-lyrics-head">
          <div>
            <strong id="radioLyricsTitle">Letra do Samba</strong>
            <small id="radioLyricsMeta"></small>
          </div>
          <div style="display:flex;gap:8px;align-items:center;">
            <button type="button" class="btn-link" id="radioLyricsOpenPage">Abrir página do enredo →</button>
            <button type="button" class="radio-close" id="radioLyricsCloseBtn" aria-label="Fechar letra">×</button>
          </div>
        </div>
        <pre class="radio-lyrics-body" id="radioLyricsBody">Carregando letra…</pre>
      </div>
      <div class="radio-player-inner">
        <div class="radio-player-meta">
          <span class="radio-dot" id="radioSchoolDot"></span>
          <button type="button" class="radio-title-btn" id="radioOpenEnredo" title="Abrir página deste enredo">
            <strong id="radioTitle">Samba-enredo</strong>
            <small id="radioSub">—</small>
          </button>
        </div>
        <div class="radio-player-controls">
          <select id="radioStationSel" class="radio-station-sel" aria-label="Estação da rádio"></select>
          <button type="button" class="radio-btn radio-btn-sec" id="radioPrevBtn" title="Anterior">⏮</button>
          <button type="button" class="radio-btn" id="radioToggleBtn" aria-label="Tocar ou pausar">▶</button>
          <button type="button" class="radio-btn radio-btn-sec" id="radioNextBtn" title="Próximo">⏭</button>
          <input type="range" id="radioSeek" class="radio-seek" min="0" max="100" value="0" aria-label="Progresso do áudio">
          <span class="radio-time" id="radioTime">0:00</span>
          <button type="button" class="radio-btn-text" id="radioLyricsBtn" title="Ver letra do samba">Letra</button>
          <button type="button" class="radio-close" id="radioCloseBtn" aria-label="Fechar player">×</button>
        </div>
      </div>
    `;
    document.body.appendChild(bar);

    bar.querySelector("#radioToggleBtn").addEventListener("click", togglePlay);
    bar.querySelector("#radioPrevBtn").addEventListener("click", prevTrack);
    bar.querySelector("#radioNextBtn").addEventListener("click", nextTrack);
    bar.querySelector("#radioCloseBtn").addEventListener("click", close);
    bar.querySelector("#radioLyricsBtn").addEventListener("click", toggleLyrics);
    bar.querySelector("#radioLyricsCloseBtn").addEventListener("click", () => {
      state.lyricsOpen = false;
      updateLyricsPanel();
    });
    bar.querySelector("#radioLyricsOpenPage").addEventListener("click", () => {
      if (state.current?.id && window.SAMBAS_PROFILES?.openEnredo) {
        window.SAMBAS_PROFILES.openEnredo(state.current.id);
        window.scrollTo({ top: 0, behavior: "smooth" });
      }
    });
    bar.querySelector("#radioOpenEnredo").addEventListener("click", () => {
      if (state.current?.id && window.SAMBAS_PROFILES?.openEnredo) {
        window.SAMBAS_PROFILES.openEnredo(state.current.id);
        window.scrollTo({ top: 0, behavior: "smooth" });
      }
    });
    bar.querySelector("#radioStationSel").addEventListener("change", (e) => {
      const val = e.target.value;
      if (val !== "queue") {
        state.station = val;
        state.queue = [];
        state.queueIndex = -1;
        state.queueLabel = "";
        nextTrack();
      }
    });
    bar.querySelector("#radioSeek").addEventListener("input", (e) => {
      if (Number.isFinite(audio.duration) && audio.duration > 0) {
        audio.currentTime = (Number(e.target.value) / 100) * audio.duration;
      }
    });

    return bar;
  }

  async function updateLyricsPanel() {
    const bar = ensureBar();
    const panel = bar.querySelector("#radioLyricsPanel");
    const btn = bar.querySelector("#radioLyricsBtn");
    if (!panel) return;
    if (btn) btn.classList.toggle("active", state.lyricsOpen);

    if (!state.lyricsOpen || !state.current) {
      panel.classList.add("hidden");
      return;
    }
    panel.classList.remove("hidden");
    const rec = state.current;
    bar.querySelector("#radioLyricsTitle").textContent = `${rec.school} (${rec.year}) · ${rec.enredo || "Samba-enredo"}`;
    const metaParts = [];
    if (rec.compositores) metaParts.push(`Comp.: ${rec.compositores}`);
    if (rec.interprete) metaParts.push(`Int.: ${rec.interprete}`);
    bar.querySelector("#radioLyricsMeta").textContent = metaParts.join(" · ");

    const body = bar.querySelector("#radioLyricsBody");
    let letra = rec.letra || window.SAMBAS_APP?.getLyricById?.(rec.id) || "";
    if (!letra && window.SAMBAS_APP?.ensureLyricsLoaded) {
      body.textContent = "Carregando letra…";
      await window.SAMBAS_APP.ensureLyricsLoaded();
      letra = rec.letra || window.SAMBAS_APP?.getLyricById?.(rec.id) || "";
    }
    if (state.current?.id === rec.id) {
      body.textContent = letra || "Letra não disponível para este desfile.";
    }
  }

  function updateStationSelect(bar) {
    const sel = bar.querySelector("#radioStationSel");
    if (!sel) return;
    const opts = STATIONS.map(
      (s) => `<option value="${s.key}" ${state.station === s.key ? "selected" : ""}>${esc(s.label)}</option>`
    );
    if (state.station === "queue" && state.queue.length) {
      opts.unshift(`<option value="queue" selected>Fila: ${esc(state.queueLabel || "Seleção")} (${state.queueIndex + 1}/${state.queue.length})</option>`);
    }
    sel.innerHTML = opts.join("");
  }

  function updateUI() {
    const bar = ensureBar();
    if (!state.current) {
      bar.classList.add("hidden");
      return;
    }
    bar.classList.remove("hidden");
    const rec = state.current;
    const theme = window.SAMBAS_PROFILES?.getSchoolTheme?.(rec.school_slug, rec.school);
    const dot = bar.querySelector("#radioSchoolDot");
    if (dot) dot.style.background = theme?.primary || "#c8102e";
    bar.querySelector("#radioTitle").textContent = `${rec.school} · ${rec.year}`;
    const qInfo = state.station === "queue" && state.queue.length ? ` (${state.queueIndex + 1}/${state.queue.length})` : "";
    bar.querySelector("#radioSub").textContent = `${rec.enredo || "Samba-enredo"}${qInfo}`;
    bar.querySelector("#radioToggleBtn").textContent = state.playing ? "❚❚" : "▶";
    updateStationSelect(bar);
    if (state.lyricsOpen) updateLyricsPanel();
  }

  function playSamba(recOrId, opts = {}) {
    const sambas = window.SAMBAS_DB?.sambas || [];
    const rec = typeof recOrId === "string"
      ? sambas.find((s) => s.id === recOrId)
      : recOrId;
    if (!rec || !rec.audio_url) return false;

    if (!opts.keepQueue && state.station === "queue") {
      state.station = "all";
      state.queue = [];
      state.queueIndex = -1;
      state.queueLabel = "";
    }

    if (!opts.fromHistory && state.current && state.current.id !== rec.id) {
      state.history.push(state.current);
      if (state.history.length > 40) state.history.shift();
    }

    if (state.current?.id === rec.id && audio.src && !opts.forceRestart) {
      togglePlay();
      return true;
    }

    state.current = rec;
    audio.src = rec.audio_url;
    audio.currentTime = 0;
    audio.play().then(() => {
      state.playing = true;
      updateUI();
    }).catch(() => {
      state.playing = false;
      updateUI();
    });
    state.playing = true;
    updateUI();
    return true;
  }

  function playQueue(records, label = "Playlist", startIndex = 0) {
    const list = (records || []).filter((r) => r && r.audio_url);
    if (!list.length) return false;
    state.station = "queue";
    state.queue = list;
    state.queueLabel = label;
    state.queueIndex = Math.max(0, Math.min(list.length - 1, startIndex));
    return playSamba(state.queue[state.queueIndex], { keepQueue: true, forceRestart: true });
  }

  function playRandomChampion() {
    state.station = "champs_ge";
    const pool = getStationPool();
    if (!pool.length) return false;
    const pick = pool[Math.floor(Math.random() * pool.length)];
    return playSamba(pick);
  }

  function nextTrack() {
    if (state.station === "queue" && state.queue.length) {
      state.queueIndex = (state.queueIndex + 1) % state.queue.length;
      return playSamba(state.queue[state.queueIndex], { keepQueue: true, forceRestart: true });
    }
    const pool = getStationPool().filter((s) => s.id !== state.current?.id);
    const fallback = pool.length ? pool : getStationPool();
    if (!fallback.length) return false;
    const pick = fallback[Math.floor(Math.random() * fallback.length)];
    return playSamba(pick);
  }

  function prevTrack() {
    if (state.station === "queue" && state.queue.length) {
      state.queueIndex = (state.queueIndex - 1 + state.queue.length) % state.queue.length;
      return playSamba(state.queue[state.queueIndex], { keepQueue: true, forceRestart: true });
    }
    if (state.history.length) {
      const prev = state.history.pop();
      return playSamba(prev, { fromHistory: true, forceRestart: true });
    }
    audio.currentTime = 0;
    return true;
  }

  function toggleLyrics() {
    state.lyricsOpen = !state.lyricsOpen;
    updateLyricsPanel();
  }

  function togglePlay() {
    if (!state.current) return playRandomChampion();
    if (audio.paused) {
      audio.play().then(() => {
        state.playing = true;
        updateUI();
      }).catch(() => {});
    } else {
      audio.pause();
      state.playing = false;
      updateUI();
    }
    return true;
  }

  function close() {
    audio.pause();
    audio.removeAttribute("src");
    state.current = null;
    state.playing = false;
    state.lyricsOpen = false;
    updateLyricsPanel();
    updateUI();
  }

  audio.addEventListener("timeupdate", () => {
    const bar = document.getElementById("radioPlayerBar");
    if (!bar || !Number.isFinite(audio.duration) || audio.duration <= 0) return;
    const pct = (audio.currentTime / audio.duration) * 100;
    const seek = bar.querySelector("#radioSeek");
    const tm = bar.querySelector("#radioTime");
    if (seek) seek.value = String(pct);
    if (tm) tm.textContent = `${fmtTime(audio.currentTime)} / ${fmtTime(audio.duration)}`;
  });

  audio.addEventListener("ended", () => {
    nextTrack();
  });

  document.addEventListener("click", (e) => {
    const btn = e.target.closest("[data-play-samba]");
    if (!btn) return;
    e.preventDefault();
    e.stopPropagation();
    playSamba(btn.dataset.playSamba);
  });

  window.PASSARELA_PLAYER = {
    playSamba,
    playQueue,
    playRandomChampion,
    togglePlay,
    nextRandom: nextTrack,
    prevTrack,
    close,
  };
})();
