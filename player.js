(() => {
  "use strict";

  const audio = new Audio();
  audio.preload = "none";

  const state = {
    current: null, // samba record
    playing: false,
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

  function ensureBar() {
    let bar = document.getElementById("radioPlayerBar");
    if (bar) return bar;
    bar = document.createElement("aside");
    bar.id = "radioPlayerBar";
    bar.className = "radio-player-bar hidden";
    bar.setAttribute("aria-label", "Rádio Passarela");
    bar.innerHTML = `
      <div class="radio-player-inner">
        <div class="radio-player-meta">
          <span class="radio-dot" id="radioSchoolDot"></span>
          <button type="button" class="radio-title-btn" id="radioOpenEnredo" title="Abrir página deste enredo">
            <strong id="radioTitle">Samba-enredo</strong>
            <small id="radioSub">—</small>
          </button>
        </div>
        <div class="radio-player-controls">
          <button type="button" class="radio-btn" id="radioToggleBtn" aria-label="Tocar ou pausar">▶</button>
          <button type="button" class="radio-btn radio-btn-sec" id="radioNextBtn" title="Próximo samba aleatório">↻</button>
          <input type="range" id="radioSeek" class="radio-seek" min="0" max="100" value="0" aria-label="Progresso do áudio">
          <span class="radio-time" id="radioTime">0:00</span>
          <button type="button" class="radio-close" id="radioCloseBtn" aria-label="Fechar player">×</button>
        </div>
      </div>
    `;
    document.body.appendChild(bar);

    bar.querySelector("#radioToggleBtn").addEventListener("click", togglePlay);
    bar.querySelector("#radioNextBtn").addEventListener("click", nextRandom);
    bar.querySelector("#radioCloseBtn").addEventListener("click", close);
    bar.querySelector("#radioOpenEnredo").addEventListener("click", () => {
      if (state.current?.id && window.SAMBAS_PROFILES?.openEnredo) {
        window.SAMBAS_PROFILES.openEnredo(state.current.id);
        window.scrollTo({ top: 0, behavior: "smooth" });
      }
    });
    bar.querySelector("#radioSeek").addEventListener("input", (e) => {
      if (Number.isFinite(audio.duration) && audio.duration > 0) {
        audio.currentTime = (Number(e.target.value) / 100) * audio.duration;
      }
    });

    return bar;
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
    bar.querySelector("#radioSub").textContent = rec.enredo || "Samba-enredo";
    bar.querySelector("#radioToggleBtn").textContent = state.playing ? "❚❚" : "▶";
  }

  function playSamba(recOrId) {
    const sambas = window.SAMBAS_DB?.sambas || [];
    const rec = typeof recOrId === "string"
      ? sambas.find((s) => s.id === recOrId)
      : recOrId;
    if (!rec || !rec.audio_url) return false;

    if (state.current?.id === rec.id && audio.src) {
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

  function playRandomChampion() {
    const sambas = window.SAMBAS_DB?.sambas || [];
    const champs = sambas.filter((s) => s.audio_url && s.is_campea && s.grupo === "Grupo Especial");
    const pool = champs.length ? champs : sambas.filter((s) => s.audio_url);
    if (!pool.length) return false;
    const pick = pool[Math.floor(Math.random() * pool.length)];
    return playSamba(pick);
  }

  function nextRandom() {
    const sambas = window.SAMBAS_DB?.sambas || [];
    const pool = sambas.filter((s) => s.audio_url && s.id !== state.current?.id);
    if (!pool.length) return false;
    const pick = pool[Math.floor(Math.random() * pool.length)];
    return playSamba(pick);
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
    nextRandom();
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
    playRandomChampion,
    togglePlay,
    nextRandom,
    close,
  };
})();
