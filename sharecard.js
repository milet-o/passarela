(() => {
  "use strict";

  const INK = "#141414";
  const PAPER_OUTER = "#F4EFE4";
  const PAPER_CARD = "#FFFFFF";
  const PAPER_CREAM = "#FAF7F0";
  const PAPER_TRACK = "#EFECE2";
  const MUTED = "#52504B";
  const FAINT = "#6F6C65";

  const imgCache = new Map();

  function loadImg(src) {
    if (!src) return Promise.resolve(null);
    if (imgCache.has(src)) return imgCache.get(src);
    const p = new Promise((resolve) => {
      const img = new Image();
      img.decoding = "async";
      img.crossOrigin = "anonymous";
      img.onload = () => resolve(img);
      img.onerror = () => resolve(null);
      img.src = src;
    });
    imgCache.set(src, p);
    return p;
  }

  async function ensureFonts() {
    try {
      if (document.fonts?.ready) {
        await document.fonts.ready;
      }
    } catch (_) {}
  }

  function hexToRgb(hex) {
    const h = String(hex || "#c8102e").replace("#", "");
    const full = h.length === 3 ? h.split("").map((x) => x + x).join("") : h.padEnd(6, "0").slice(0, 6);
    const n = parseInt(full, 16);
    return { r: (n >> 16) & 255, g: (n >> 8) & 255, b: n & 255 };
  }

  function rgba(hex, alpha) {
    const { r, g, b } = hexToRgb(hex);
    return `rgba(${r},${g},${b},${alpha})`;
  }

  function getSchoolLogoUrl(slug) {
    if (!slug) return "";
    return window.SCHOOL_LOGOS?.[slug] || "";
  }

  function getPersonPhotoUrl(personKey, personName) {
    const map = window.PERSON_PHOTOS || {};
    if (personKey && map[personKey]?.url) return map[personKey].url;
    if (personName) {
      const k = String(personName)
        .normalize("NFD")
        .replace(/[\u0300-\u036f]/g, "")
        .toLowerCase()
        .replace(/[^a-z0-9]+/g, " ")
        .trim();
      if (map[k]?.url) return map[k].url;
    }
    return "";
  }

  function getCircuit() {
    return window.PASSARELA_CIRCUITS?.getActive?.() || "rj";
  }

  function isSpActive() {
    return getCircuit() === "sp";
  }

  function getCircuitTag() {
    const c = getCircuit();
    if (c === "sp") return "CARNAVAL PAULISTANO";
    if (c === "parintins") return "FESTIVAL DE PARINTINS";
    return "CARNAVAL CARIOCA";
  }

  function roundRectPath(ctx, x, y, w, h, r) {
    ctx.beginPath();
    if (ctx.roundRect) {
      ctx.roundRect(x, y, w, h, r);
    } else {
      ctx.rect(x, y, w, h);
    }
  }

  function drawWrappedText(ctx, text, x, y, maxWidth, lineHeight, maxLines = 2) {
    const words = String(text || "").split(/\s+/).filter(Boolean);
    let line = "";
    let cy = y;
    let lines = 0;
    for (let i = 0; i < words.length; i++) {
      const test = line ? `${line} ${words[i]}` : words[i];
      if (ctx.measureText(test).width > maxWidth && line) {
        lines += 1;
        if (lines === maxLines) {
          let clipped = line;
          while (clipped.length > 3 && ctx.measureText(`${clipped}…`).width > maxWidth) {
            clipped = clipped.slice(0, -1);
          }
          ctx.fillText(`${clipped}…`, x, cy);
          return cy + lineHeight;
        }
        ctx.fillText(line, x, cy);
        line = words[i];
        cy += lineHeight;
      } else {
        line = test;
      }
    }
    if (line) {
      ctx.fillText(line, x, cy);
      return cy + lineHeight;
    }
    return cy;
  }

  // ---------------- MODEL 10: INK EDITORIAL-POP PRIMITIVES ----------------
  function drawDotGrid(ctx, x, y, w, h, step, radius, color) {
    ctx.save();
    ctx.fillStyle = color;
    for (let gx = x; gx < x + w; gx += step) {
      for (let gy = y; gy < y + h; gy += step) {
        ctx.beginPath();
        ctx.arc(gx, gy, radius, 0, Math.PI * 2);
        ctx.fill();
      }
    }
    ctx.restore();
  }

  function drawInkCanvasBase(ctx, W, H, accent, accentRight = null) {
    const a1 = accent || "#C8102E";
    const a2 = accentRight || a1;

    // 1. Papel externo quente com dot-grid sutil
    ctx.fillStyle = PAPER_OUTER;
    ctx.fillRect(0, 0, W, H);
    drawDotGrid(ctx, 10, 10, W, H, 20, 1.25, "rgba(20, 20, 20, 0.065)");

    // 2. Cantos diagonais coloridos suaves (profundidade sem poluição)
    ctx.save();
    ctx.fillStyle = rgba(a1, 0.14);
    ctx.beginPath();
    ctx.moveTo(0, 0);
    ctx.lineTo(270, 0);
    ctx.lineTo(0, 220);
    ctx.closePath();
    ctx.fill();

    ctx.fillStyle = rgba(a2, 0.14);
    ctx.beginPath();
    ctx.moveTo(W, H);
    ctx.lineTo(W - 300, H);
    ctx.lineTo(W, H - 240);
    ctx.closePath();
    ctx.fill();
    ctx.restore();

    // 3. Folha principal branca com sombra dura deslocada
    const fx = 30;
    const fy = 26;
    const fw = W - 68;
    const fh = H - 62;
    const fr = 14;

    ctx.fillStyle = INK;
    roundRectPath(ctx, fx + 8, fy + 8, fw, fh, fr);
    ctx.fill();

    ctx.save();
    roundRectPath(ctx, fx, fy, fw, fh, fr);
    ctx.fillStyle = PAPER_CARD;
    ctx.fill();
    ctx.clip();

    // Textura ultra-sutil interna
    drawDotGrid(ctx, fx + 12, fy + 24, fw - 24, fh - 36, 28, 1.0, "rgba(20, 20, 20, 0.028)");

    // Barra superior de cor (sólida ou bipartida 50/50)
    if (accentRight) {
      ctx.fillStyle = a1;
      ctx.fillRect(fx, fy, fw / 2, 10);
      ctx.fillStyle = a2;
      ctx.fillRect(fx + fw / 2, fy, fw / 2, 10);
    } else {
      ctx.fillStyle = a1;
      ctx.fillRect(fx, fy, fw, 10);
    }
    ctx.fillStyle = INK;
    ctx.fillRect(fx, fy + 10, fw, 2);
    ctx.restore();

    ctx.strokeStyle = INK;
    ctx.lineWidth = 3;
    roundRectPath(ctx, fx, fy, fw, fh, fr);
    ctx.stroke();

    return { fx, fy, fw, fh };
  }

  function drawInkPill(ctx, x, y, text, fill, textColor = "#FFFFFF", align = "left") {
    ctx.save();
    const label = String(text || "").toUpperCase();
    ctx.font = "800 13px 'Consolas', 'Source Sans 3', monospace";
    const padX = 16;
    const w = Math.ceil(ctx.measureText(label).width) + padX * 2;
    const h = 34;
    const ox = align === "center" ? x - w / 2 : align === "right" ? x - w : x;

    ctx.fillStyle = INK;
    roundRectPath(ctx, ox + 3, y + 3, w, h, 7);
    ctx.fill();

    ctx.fillStyle = fill || INK;
    ctx.strokeStyle = INK;
    ctx.lineWidth = 2;
    roundRectPath(ctx, ox, y, w, h, 7);
    ctx.fill();
    ctx.stroke();

    ctx.fillStyle = textColor;
    ctx.textAlign = "left";
    ctx.textBaseline = "middle";
    ctx.fillText(label, ox + padX, y + h / 2 + 0.5);
    ctx.restore();
    return w;
  }

  function drawInkStatBox(ctx, x, y, w, h, label, value, opts = {}) {
    const isPrimary = Boolean(opts.primary);
    const fill = opts.fill || (isPrimary ? (opts.accent || "#C8102E") : PAPER_CREAM);
    const txtColor = opts.textColor || (isPrimary ? "#FFFFFF" : INK);
    const lblColor = opts.labelColor || (isPrimary ? "rgba(255,255,255,0.9)" : MUTED);
    const valSize = opts.valSize || 58;

    ctx.save();
    ctx.fillStyle = INK;
    roundRectPath(ctx, x + 5, y + 5, w, h, 10);
    ctx.fill();

    ctx.fillStyle = fill;
    ctx.strokeStyle = INK;
    ctx.lineWidth = 2.5;
    roundRectPath(ctx, x, y, w, h, 10);
    ctx.fill();
    ctx.stroke();

    if (opts.topStripe) {
      ctx.save();
      roundRectPath(ctx, x, y, w, h, 10);
      ctx.clip();
      ctx.fillStyle = opts.topStripe;
      ctx.fillRect(x, y, w, 6);
      ctx.restore();
    }

    ctx.fillStyle = lblColor;
    ctx.font = "800 12px 'Consolas', 'Source Sans 3', monospace";
    ctx.textAlign = "left";
    ctx.fillText(String(label || "").toUpperCase(), x + 20, y + 36, w - 36);

    ctx.fillStyle = txtColor;
    ctx.font = `800 ${valSize}px 'Barlow Condensed', 'Source Sans 3', sans-serif`;
    ctx.fillText(String(value ?? "—"), x + 20, y + h - 24, w - 36);
    ctx.restore();
  }

  function drawInkPortrait(ctx, img, cx, cy, r, accent, fallbackText = "", opts = {}) {
    ctx.save();
    // Sombra dura deslocada
    ctx.beginPath();
    ctx.arc(cx + 5, cy + 5, r, 0, Math.PI * 2);
    ctx.fillStyle = INK;
    ctx.fill();

    // Base circular
    ctx.beginPath();
    ctx.arc(cx, cy, r, 0, Math.PI * 2);
    ctx.fillStyle = img ? (opts.bg || "#FFFFFF") : (accent || INK);
    ctx.fill();

    if (img && img.naturalWidth && img.naturalHeight) {
      ctx.save();
      ctx.beginPath();
      ctx.arc(cx, cy, r - 2, 0, Math.PI * 2);
      ctx.clip();
      if (opts.contain) {
        const pad = r * 0.18;
        const box = (r - pad) * 2;
        const scale = Math.min(box / img.naturalWidth, box / img.naturalHeight);
        const dw = img.naturalWidth * scale;
        const dh = img.naturalHeight * scale;
        ctx.drawImage(img, cx - dw / 2, cy - dh / 2, dw, dh);
      } else {
        const scale = Math.max((r * 2) / img.naturalWidth, (r * 2) / img.naturalHeight);
        const dw = img.naturalWidth * scale;
        const dh = img.naturalHeight * scale;
        const isPortrait = img.naturalHeight >= img.naturalWidth;
        const dy = isPortrait ? cy - r : cy - dh / 2;
        ctx.drawImage(img, cx - dw / 2, dy, dw, dh);
      }
      ctx.restore();
    } else if (fallbackText) {
      ctx.fillStyle = "#FFFFFF";
      ctx.font = `800 ${Math.round(r * 0.62)}px 'Barlow Condensed', 'Source Sans 3', sans-serif`;
      ctx.textAlign = "center";
      ctx.textBaseline = "middle";
      ctx.fillText(String(fallbackText).slice(0, 3).toUpperCase(), cx, cy + 2);
    }

    ctx.beginPath();
    ctx.arc(cx, cy, r, 0, Math.PI * 2);
    ctx.strokeStyle = INK;
    ctx.lineWidth = opts.lineWidth || 3;
    ctx.stroke();
    ctx.restore();
  }

  function drawInkBar(ctx, x, y, w, h, pct, fillColor, rtl = false) {
    const p = Math.max(0.04, Math.min(1, pct));
    ctx.save();
    roundRectPath(ctx, x, y, w, h, 5);
    ctx.fillStyle = PAPER_TRACK;
    ctx.fill();
    ctx.clip();

    const fw = Math.round(w * p);
    const bx = rtl ? x + w - fw : x;
    ctx.fillStyle = fillColor || INK;
    ctx.fillRect(bx, y, fw, h);

    // Hachura diagonal sutil dentro da barra preenchida
    ctx.strokeStyle = "rgba(255,255,255,0.22)";
    ctx.lineWidth = 2;
    for (let sx = bx - h; sx < bx + fw + h; sx += 10) {
      ctx.beginPath();
      ctx.moveTo(sx, y + h);
      ctx.lineTo(sx + h, y);
      ctx.stroke();
    }
    ctx.restore();

    ctx.strokeStyle = INK;
    ctx.lineWidth = 2;
    roundRectPath(ctx, x, y, w, h, 5);
    ctx.stroke();
  }

  function drawInkFooter(ctx, W, H, accent, rightTag = "") {
    const finalTag = rightTag || getCircuitTag();
    const isPar = finalTag.toUpperCase().includes("PARINTINS") || getCircuit() === "parintins";
    const brandTxt = isPar ? "bumbódromo" : "passarela";
    const lineY = H - 102;

    ctx.save();
    ctx.fillStyle = INK;
    ctx.fillRect(68, lineY, W - 144, 2.5);

    ctx.font = "900 30px 'Playfair Display', Georgia, serif";
    ctx.textAlign = "left";
    ctx.textBaseline = "alphabetic";
    ctx.fillStyle = INK;
    ctx.fillText(brandTxt, 68, H - 56);
    const pw = ctx.measureText(brandTxt).width;
    ctx.fillStyle = accent || "#C8102E";
    ctx.fillText(".", 68 + pw, H - 56);

    ctx.textAlign = "right";
    ctx.fillStyle = INK;
    ctx.font = "700 15px 'Consolas', 'Source Sans 3', monospace";
    ctx.fillText("passareladados.vercel.app", W - 76, H - 58);

    const domainW = ctx.measureText("passareladados.vercel.app").width;
    ctx.fillStyle = MUTED;
    ctx.font = "700 12px 'Consolas', 'Source Sans 3', monospace";
    ctx.fillText(`${String(finalTag).toUpperCase()}  ·`, W - 76 - domainW - 14, H - 59);
    ctx.restore();
  }

  let previewModalEl = null;
  let currentPreviewCanvas = null;
  let currentPreviewDataUrl = "";
  let currentPreviewFilename = "passarela_card.png";

  function closeShareCardPreview() {
    if (!previewModalEl) return;
    previewModalEl.classList.add("hidden");
    document.body.style.overflow = "";
  }

  function ensureShareCardPreviewModal() {
    if (previewModalEl && document.body.contains(previewModalEl)) return previewModalEl;
    const wrap = document.createElement("div");
    wrap.id = "shareCardPreviewModal";
    wrap.className = "share-preview-backdrop hidden";
    wrap.setAttribute("role", "dialog");
    wrap.setAttribute("aria-modal", "true");
    wrap.setAttribute("aria-label", "Prévia do Card PNG");
    wrap.innerHTML = `
      <div class="share-preview-modal">
        <header class="share-preview-head">
          <div class="share-preview-titles">
            <strong>Prévia do Card PNG</strong>
            <span id="sharePreviewFilename" class="share-preview-filename"></span>
          </div>
          <button type="button" class="share-preview-close" id="sharePreviewCloseX" aria-label="Fechar prévia">×</button>
        </header>
        <div class="share-preview-body">
          <img id="sharePreviewImg" class="share-preview-img" alt="Prévia do card compartilhável" />
        </div>
        <footer class="share-preview-foot">
          <button type="button" class="btn-secondary" id="sharePreviewCloseBtn">Fechar</button>
          <div class="share-preview-actions">
            <button type="button" class="btn-secondary" id="sharePreviewCopyBtn">Copiar imagem</button>
            <button type="button" class="btn-primary" id="sharePreviewSaveBtn">Salvar PNG</button>
          </div>
        </footer>
      </div>
    `;
    document.body.appendChild(wrap);

    wrap.addEventListener("click", (e) => {
      if (e.target === wrap) closeShareCardPreview();
    });
    wrap.querySelector("#sharePreviewCloseX")?.addEventListener("click", closeShareCardPreview);
    wrap.querySelector("#sharePreviewCloseBtn")?.addEventListener("click", closeShareCardPreview);

    wrap.querySelector("#sharePreviewSaveBtn")?.addEventListener("click", () => {
      if (!currentPreviewDataUrl) return;
      const a = document.createElement("a");
      a.href = currentPreviewDataUrl;
      a.download = currentPreviewFilename || "passarela_card.png";
      document.body.appendChild(a);
      a.click();
      a.remove();
    });

    const copyBtn = wrap.querySelector("#sharePreviewCopyBtn");
    copyBtn?.addEventListener("click", async () => {
      if (!currentPreviewCanvas || !navigator.clipboard?.write || typeof ClipboardItem === "undefined") {
        copyBtn.textContent = "Use Salvar PNG";
        setTimeout(() => { copyBtn.textContent = "Copiar imagem"; }, 2000);
        return;
      }
      try {
        const blob = await new Promise((resolve) => currentPreviewCanvas.toBlob(resolve, "image/png"));
        if (!blob) throw new Error("Blob vazio");
        await navigator.clipboard.write([new ClipboardItem({ "image/png": blob })]);
        copyBtn.textContent = "Copiado!";
        setTimeout(() => { copyBtn.textContent = "Copiar imagem"; }, 2000);
      } catch (_) {
        copyBtn.textContent = "Use Salvar PNG";
        setTimeout(() => { copyBtn.textContent = "Copiar imagem"; }, 2000);
      }
    });

    document.addEventListener("keydown", (e) => {
      if (e.key === "Escape" && previewModalEl && !previewModalEl.classList.contains("hidden")) {
        closeShareCardPreview();
      }
    });

    previewModalEl = wrap;
    return wrap;
  }

  function openShareCardPreview(canvas, filename) {
    try {
      const url = canvas.toDataURL("image/png");
      const modal = ensureShareCardPreviewModal();
      currentPreviewCanvas = canvas;
      currentPreviewDataUrl = url;
      currentPreviewFilename = filename || "passarela_card.png";

      const img = modal.querySelector("#sharePreviewImg");
      const fn = modal.querySelector("#sharePreviewFilename");
      if (img) img.src = url;
      if (fn) fn.textContent = currentPreviewFilename;

      modal.classList.remove("hidden");
      document.body.style.overflow = "hidden";
    } catch (err) {
      console.warn("Falha ao gerar prévia do card PNG:", err);
    }
  }

  function triggerDownload(canvas, filename) {
    openShareCardPreview(canvas, filename);
  }

  // ---------------- 1. ESCOLA ----------------
  async function downloadSchoolCard(sc) {
    if (!sc) return;
    await ensureFonts();
    const c1 = sc.theme?.primary || "#C8102E";
    const c2 = sc.theme?.secondary && sc.theme.secondary.toLowerCase() !== "#ffffff" ? sc.theme.secondary : null;
    const logoImg = await loadImg(getSchoolLogoUrl(sc.slug));

    const c = document.createElement("canvas");
    c.width = 1200;
    c.height = 675;
    const ctx = c.getContext("2d");

    drawInkCanvasBase(ctx, c.width, c.height, c1, c2);
    const sp = isSpActive();
    drawInkPill(ctx, 68, 60, `Escola de Samba · ${sp ? "SP" : "RJ"}`, c1, "#FFFFFF");

    ctx.fillStyle = FAINT;
    ctx.font = "700 13px 'Consolas', monospace";
    ctx.textAlign = "right";
    ctx.fillText(`${sc.minYear || ""}–${sc.maxYear || ""}`, c.width - 76, 82);
    ctx.textAlign = "left";

    ctx.fillStyle = INK;
    ctx.font = "900 58px 'Playfair Display', Georgia, serif";
    const afterTitle = drawWrappedText(ctx, sc.name, 68, 166, 780, 62, 2);

    ctx.fillStyle = MUTED;
    ctx.font = "600 20px 'Source Sans 3', sans-serif";
    const metaParts = [sc.theme?.colorsLabel, sc.theme?.bairro, sc.theme?.founded ? `Fundação ${sc.theme.founded}` : ""].filter(Boolean);
    ctx.fillText(metaParts.join("  ·  "), 68, Math.min(266, afterTitle + 8), 780);

    drawInkPortrait(ctx, logoImg, 1022, 178, 72, c1, sc.theme?.abbr || (sc.name || "E").slice(0, 3), { contain: true });

    const kpis = [
      ["Títulos (GE)", `${sc.titlesGE}${sc.titles > sc.titlesGE ? ` +${sc.titles - sc.titlesGE}` : ""}`],
      ["Pódios Top 3", sc.podiums],
      ["Desfiles", sc.histCount],
      ["Score Médio", sc.avgScore != null ? sc.avgScore.toFixed(1).replace(".", ",") : "—"],
    ];
    const gap = 20;
    const kw = (c.width - 144 - gap * 3) / 4;
    kpis.forEach(([lbl, val], i) => {
      drawInkStatBox(ctx, 68 + i * (kw + gap), 296, kw, 146, lbl, val, {
        primary: i === 0,
        accent: c1,
        valSize: 60,
      });
    });

    // Top 3 quesitos
    const qLabels = { bateria: "Bateria", samba: "Samba-Enredo", enredo: "Enredo", harmonia: "Harmonia", evolucao: "Evolução", alegorias: "Alegorias", fantasias: "Fantasias", comissao: "Comissão", mspb: "MS/PB" };
    const qArr = Object.entries(sc.quesitosFm || {})
      .filter(([, v]) => v && v.avg != null)
      .sort((a, b) => b[1].avg - a[1].avg)
      .slice(0, 3);
    if (qArr.length) {
      ctx.fillStyle = FAINT;
      ctx.font = "800 12px 'Consolas', monospace";
      ctx.fillText("MELHORES QUESITOS HISTÓRICOS", 68, 488);
      const bGap = 28;
      const bw = (c.width - 144 - bGap * 2) / 3;
      qArr.forEach(([qk, qv], i) => {
        const bx = 68 + i * (bw + bGap);
        ctx.fillStyle = INK;
        ctx.font = "700 18px 'Source Sans 3', sans-serif";
        ctx.fillText(qLabels[qk] || qk, bx, 520);
        ctx.textAlign = "right";
        ctx.font = "800 18px 'Consolas', monospace";
        ctx.fillText(Number(qv.avg).toFixed(2).replace(".", ","), bx + bw, 520);
        ctx.textAlign = "left";
        const pct = Math.max(0.15, Math.min(1, (qv.avg - 9.0) / 1.0));
        drawInkBar(ctx, bx, 532, bw, 14, pct, c1);
      });
    }

    drawInkFooter(ctx, c.width, c.height, c1);
    triggerDownload(c, `passarela_${sc.slug || "escola"}.png`);
  }

  // ---------------- 2. INTEGRANTE ----------------
  async function downloadPersonCard(p, schoolTheme) {
    if (!p) return;
    await ensureFonts();
    const c1 = schoolTheme?.primary || "#0F766E";
    const [photoImg, logoImg] = await Promise.all([
      loadImg(getPersonPhotoUrl(p.key, p.name)),
      loadImg(getSchoolLogoUrl(p.currentSchoolSlug)),
    ]);

    const c = document.createElement("canvas");
    c.width = 1200;
    c.height = 675;
    const ctx = c.getContext("2d");

    drawInkCanvasBase(ctx, c.width, c.height, c1);
    drawInkPill(ctx, 68, 60, `Integrante · ${isSpActive() ? "Carnaval SP" : "Carnaval RJ"}`, c1, "#FFFFFF");

    ctx.fillStyle = INK;
    ctx.font = "900 58px 'Playfair Display', Georgia, serif";
    const afterTitle = drawWrappedText(ctx, p.name, 68, 168, 720, 62, 2);

    ctx.fillStyle = MUTED;
    ctx.font = "600 21px 'Source Sans 3', sans-serif";
    ctx.fillText(`${p.currentSchoolName || ""}  ·  ${p.minYear || ""}–${p.latestYear || ""}`, 68, Math.min(276, afterTitle + 10), 700);

    const geWins = p.titlesGE ?? p.titles ?? 0;
    if (geWins > 0) {
      drawInkPill(ctx, 68, Math.min(308, afterTitle + 36), `★ ${geWins} título(s) no Grupo Especial`, "#F2B705", INK);
    }

    const initials = String(p.name || "P").split(/\s+/).filter(Boolean).slice(0, 2).map((x) => x[0].toUpperCase()).join("");
    drawInkPortrait(ctx, photoImg, 982, 206, 98, c1, initials, { contain: false });
    if (logoImg) {
      drawInkPortrait(ctx, logoImg, 1058, 282, 34, c1, "", { contain: true, lineWidth: 2.5 });
    }

    const kpis = [
      ["Títulos (GE)", geWins],
      ["Pódios Top 3", p.podiums ?? 0],
      ["Desfiles", p.histCount ?? 0],
      ["Delta WAR", p.avgDelta != null ? `${p.avgDelta >= 0 ? "+" : ""}${p.avgDelta.toFixed(1).replace(".", ",")}` : "—"],
    ];
    const gap = 20;
    const kw = (c.width - 144 - gap * 3) / 4;
    kpis.forEach(([lbl, val], i) => {
      drawInkStatBox(ctx, 68 + i * (kw + gap), 388, kw, 152, lbl, val, {
        primary: i === 0,
        accent: c1,
        valSize: 60,
      });
    });

    drawInkFooter(ctx, c.width, c.height, c1, "Carreira & Estatísticas");
    const slug = (p.name || "integrante").toLowerCase().replace(/[^a-z0-9]+/g, "-");
    triggerDownload(c, `passarela_${slug}.png`);
  }

  // ---------------- 3. CARA A CARA (COMPLETO & CAPRICHADO) ----------------
  async function downloadCompareCard(a, b, h2h) {
    if (!a || !b) return;
    await ensureFonts();
    const ca = a.color || "#0B4EA2";
    const cb = b.color || "#C8102E";
    const slugA = a.slug || a.id || "";
    const slugB = b.slug || b.id || "";
    const imgAUrl = a.logo || getSchoolLogoUrl(slugA) || getPersonPhotoUrl(a.key, a.name);
    const imgBUrl = b.logo || getSchoolLogoUrl(slugB) || getPersonPhotoUrl(b.key, b.name);
    const [imgA, imgB] = await Promise.all([loadImg(imgAUrl), loadImg(imgBUrl)]);

    const c = document.createElement("canvas");
    c.width = 1200;
    c.height = 675;
    const ctx = c.getContext("2d");

    drawInkCanvasBase(ctx, c.width, c.height, ca, cb);
    drawInkPill(ctx, c.width / 2, 54, "Confronto Direto · Cara a Cara", INK, "#FFFFFF", "center");

    // Cartões laterais de A e B
    const drawSideCard = (x, entity, color, img, alignRight) => {
      ctx.save();
      ctx.fillStyle = INK;
      roundRectPath(ctx, x + 5, 114, 412, 166, 12);
      ctx.fill();

      ctx.fillStyle = PAPER_CREAM;
      ctx.strokeStyle = INK;
      ctx.lineWidth = 2.5;
      roundRectPath(ctx, x, 109, 412, 166, 12);
      ctx.fill();
      ctx.stroke();

      // Faixa lateral colorida
      ctx.save();
      roundRectPath(ctx, x, 109, 412, 166, 12);
      ctx.clip();
      ctx.fillStyle = color;
      ctx.fillRect(alignRight ? x + 402 : x, 109, 10, 166);
      ctx.restore();

      const px = alignRight ? x + 332 : x + 76;
      const eSlug = entity.slug || entity.id || "";
      const isSchoolLogo = Boolean(entity.logo || getSchoolLogoUrl(eSlug));
      drawInkPortrait(ctx, img, px, 192, 48, color, (entity.name || "?").slice(0, 2), { contain: isSchoolLogo });

      ctx.fillStyle = MUTED;
      ctx.font = "800 11px 'Consolas', monospace";
      ctx.textAlign = alignRight ? "right" : "left";
      const tx = alignRight ? x + 266 : x + 142;
      ctx.fillText(entity.subtitle ? String(entity.subtitle).toUpperCase().slice(0, 28) : (isSpActive() ? "SÃO PAULO" : "RIO DE JANEIRO"), tx, 162);

      ctx.fillStyle = INK;
      ctx.font = "900 30px 'Playfair Display', Georgia, serif";
      drawWrappedText(ctx, entity.name || "—", tx, 198, 240, 32, 2);
      ctx.textAlign = "left";
      ctx.restore();
    };

    drawSideCard(68, a, ca, imgA, false);
    drawSideCard(712, b, cb, imgB, true);

    // Medalhão central VS / Placar direto
    ctx.save();
    ctx.beginPath();
    ctx.arc(600, 197, 64, 0, Math.PI * 2);
    ctx.fillStyle = ca;
    ctx.fill();
    ctx.beginPath();
    ctx.arc(596, 192, 64, 0, Math.PI * 2);
    ctx.fillStyle = INK;
    ctx.fill();
    ctx.strokeStyle = "#F2B705";
    ctx.lineWidth = 3;
    ctx.stroke();

    ctx.textAlign = "center";
    const hWinsA = h2h ? (h2h.aWins ?? h2h.winsA ?? 0) : 0;
    const hWinsB = h2h ? (h2h.bWins ?? h2h.winsB ?? 0) : 0;
    const hYears = h2h ? (h2h.years ?? h2h.total ?? 0) : 0;
    if (h2h && (hWinsA || hWinsB)) {
      ctx.fillStyle = "#F2B705";
      ctx.font = "800 44px 'Barlow Condensed', sans-serif";
      ctx.fillText(`${hWinsA}×${hWinsB}`, 596, 200);
      ctx.fillStyle = "#FAF7F0";
      ctx.font = "700 11px 'Consolas', monospace";
      ctx.fillText(`${hYears} ANOS`, 596, 224);
    } else {
      ctx.fillStyle = "#F2B705";
      ctx.font = "800 48px 'Barlow Condensed', sans-serif";
      ctx.fillText("VS", 596, 208);
    }
    ctx.restore();

    // Linhas comparativas
    const rows = [
      ["Títulos (GE)", Number(a.titlesGE ?? 0), Number(b.titlesGE ?? 0), (v) => String(v)],
      ["Pódios Top 3", Number(a.podiums ?? 0), Number(b.podiums ?? 0), (v) => String(v)],
      ["Desfiles", Number(a.parades ?? 0), Number(b.parades ?? 0), (v) => String(v)],
    ];
    if (a.avgScore != null && b.avgScore != null) {
      rows.push(["Score Médio", Number(a.avgScore), Number(b.avgScore), (v) => v.toFixed(1).replace(".", ",")]);
    }

    const rowH = rows.length === 4 ? 54 : 68;
    const rowGap = rows.length === 4 ? 10 : 14;
    const startY = rows.length === 4 ? 300 : 308;

    rows.forEach(([lbl, va, vb, fmt], idx) => {
      const ry = startY + idx * (rowH + rowGap);
      ctx.save();
      ctx.fillStyle = INK;
      roundRectPath(ctx, 72, ry + 4, 1052, rowH, 10);
      ctx.fill();

      ctx.fillStyle = PAPER_CREAM;
      ctx.strokeStyle = INK;
      ctx.lineWidth = 2;
      roundRectPath(ctx, 68, ry, 1052, rowH, 10);
      ctx.fill();
      ctx.stroke();

      const tot = Math.max(0.01, va + vb);
      const pa = va / tot;
      const pb = vb / tot;
      const barY = ry + Math.round((rowH - 16) / 2);

      // Valor A
      ctx.fillStyle = va > vb ? ca : INK;
      ctx.font = `800 ${rows.length === 4 ? 28 : 34}px 'Barlow Condensed', sans-serif`;
      ctx.textAlign = "right";
      ctx.fillText(fmt(va), 156, ry + Math.round(rowH * 0.64));

      // Barras espelhadas
      drawInkBar(ctx, 174, barY, 320, 16, pa, ca, true);
      drawInkBar(ctx, 698, barY, 320, 16, pb, cb, false);

      // Pílula central
      ctx.fillStyle = INK;
      roundRectPath(ctx, 512, ry + Math.round((rowH - 30) / 2), 168, 30, 6);
      ctx.fill();
      ctx.fillStyle = "#FFFFFF";
      ctx.font = "800 12px 'Consolas', monospace";
      ctx.textAlign = "center";
      ctx.fillText(lbl.toUpperCase(), 596, ry + Math.round(rowH / 2) + 4);

      // Valor B
      ctx.fillStyle = vb > va ? cb : INK;
      ctx.font = `800 ${rows.length === 4 ? 28 : 34}px 'Barlow Condensed', sans-serif`;
      ctx.textAlign = "left";
      ctx.fillText(fmt(vb), 1036, ry + Math.round(rowH * 0.64));
      ctx.restore();
    });

    drawInkFooter(ctx, c.width, c.height, ca, "Comparador Histórico");
    triggerDownload(c, `passarela_duelo_${slugA || "a"}_vs_${slugB || "b"}.png`);
  }

  // ---------------- 4. RANKING TOP 5 ----------------
  async function downloadRankingCard(title, subtitle, rows) {
    await ensureFonts();
    const accent = "#A16207";
    const top5 = (rows || []).slice(0, 5);
    const rowImgs = await Promise.all(
      top5.map((r) => loadImg(getSchoolLogoUrl(r.slug) || getPersonPhotoUrl(r.key, r.name)))
    );

    const c = document.createElement("canvas");
    c.width = 1200;
    c.height = 675;
    const ctx = c.getContext("2d");

    drawInkCanvasBase(ctx, c.width, c.height, accent);
    drawInkPill(ctx, 68, 56, `Ranking Histórico · ${isSpActive() ? "SP" : "RJ"}`, accent, "#FFFFFF");

    ctx.fillStyle = INK;
    ctx.font = "900 42px 'Playfair Display', Georgia, serif";
    ctx.fillText(title, 68, 134, 1050);
    ctx.fillStyle = MUTED;
    ctx.font = "600 18px 'Source Sans 3', sans-serif";
    ctx.fillText(subtitle, 68, 166, 1050);

    const maxTitles = Math.max(1, ...top5.map((r) => Number(r.titles || 0)));
    top5.forEach((r, idx) => {
      const y = 192 + idx * 72;
      const isFirst = idx === 0;
      ctx.save();
      ctx.fillStyle = INK;
      roundRectPath(ctx, 72, y + 4, 1052, 60, 10);
      ctx.fill();

      ctx.fillStyle = isFirst ? "#FEF3C7" : PAPER_CREAM;
      ctx.strokeStyle = INK;
      ctx.lineWidth = isFirst ? 2.5 : 2;
      roundRectPath(ctx, 68, y, 1052, 60, 10);
      ctx.fill();
      ctx.stroke();

      // Badge posição
      ctx.fillStyle = isFirst ? "#F2B705" : INK;
      roundRectPath(ctx, 82, y + 12, 46, 36, 6);
      ctx.fill();
      ctx.strokeStyle = INK;
      ctx.lineWidth = 1.5;
      ctx.stroke();

      ctx.fillStyle = isFirst ? INK : "#FFFFFF";
      ctx.font = "800 24px 'Barlow Condensed', sans-serif";
      ctx.textAlign = "center";
      ctx.fillText(`${idx + 1}º`, 105, y + 38);
      ctx.textAlign = "left";

      const isLogo = Boolean(getSchoolLogoUrl(r.slug));
      drawInkPortrait(ctx, rowImgs[idx], 162, y + 30, 21, accent, (r.name || "?").slice(0, 2), { contain: isLogo, lineWidth: 2 });

      ctx.fillStyle = INK;
      ctx.font = "700 22px 'Source Sans 3', sans-serif";
      ctx.fillText(r.name, 198, y + 37, 460);

      drawInkBar(ctx, 678, y + 23, 172, 14, (r.titles || 0) / maxTitles, isFirst ? accent : INK);

      ctx.textAlign = "right";
      ctx.fillStyle = INK;
      ctx.font = "800 17px 'Consolas', monospace";
      ctx.fillText(`${r.titles} tít · ${r.podiums} pód · ${r.parades} desv`, 1100, y + 36);
      ctx.restore();
    });

    drawInkFooter(ctx, c.width, c.height, accent, "Rankings");
    triggerDownload(c, "passarela_ranking.png");
  }

  // ---------------- 5. MITO ----------------
  async function downloadMythCard(myth) {
    if (!myth) return;
    await ensureFonts();
    const colorMap = { true: "#0E7C53", mixed: "#B45309", false: "#C8102E" };
    const accent = colorMap[myth.verdictType] || "#9F1239";

    const c = document.createElement("canvas");
    c.width = 1200;
    c.height = 675;
    const ctx = c.getContext("2d");

    drawInkCanvasBase(ctx, c.width, c.height, accent);
    const bw = drawInkPill(ctx, 68, 58, myth.verdictLabel || "FACT-CHECK", accent, "#FFFFFF");

    ctx.fillStyle = MUTED;
    ctx.font = "800 13px 'Consolas', monospace";
    const mythPrefix = isSpActive() ? "MITOS DO ANHEMBI" : "MITOS DA SAPUCAÍ";
    ctx.fillText(`${mythPrefix}  ·  ${String(myth.periodLabel || (isSpActive() ? "ERA ANHEMBI" : "ERA SAMBÓDROMO")).toUpperCase()}`, 68 + bw + 18, 80);

    ctx.fillStyle = INK;
    ctx.font = "900 48px 'Playfair Display', Georgia, serif";
    const afterTitle = drawWrappedText(ctx, myth.title || "", 68, 162, 1052, 54, 2);

    ctx.fillStyle = MUTED;
    ctx.font = "500 22px 'Source Sans 3', sans-serif";
    drawWrappedText(ctx, myth.summary || "", 68, afterTitle + 14, 1040, 30, 2);

    const kpis = (myth.kpis || []).slice(0, 3);
    const gap = 22;
    const boxW = kpis.length === 2 ? (1056 - gap) / 2 : (1056 - gap * 2) / 3;
    kpis.forEach(([lbl, val], i) => {
      drawInkStatBox(ctx, 68 + i * (boxW + gap), 352, boxW, 148, lbl, val, {
        primary: i === 0,
        accent,
        valSize: 56,
      });
    });

    ctx.fillStyle = FAINT;
    ctx.font = "700 14px 'Consolas', monospace";
    ctx.fillText(`AMOSTRA: ${String(myth.sampleText || "Grupo Especial").toUpperCase()}`, 68, 538);

    drawInkFooter(ctx, c.width, c.height, accent, "Fact-Check com Dados");
    const slug = (myth.id || "mito").toLowerCase().replace(/[^a-z0-9]+/g, "-");
    triggerDownload(c, `passarela_mito_${slug}.png`);
  }

  // ---------------- 6. PREVISÃO 2027 TOP 6 ----------------
  async function downloadForecastCard(schools, methodLabel = "Weighted Ridge V2") {
    await ensureFonts();
    const accent = "#1D4ED8";
    const top6 = (schools || []).slice(0, 6);
    const logos = await Promise.all(top6.map((m) => loadImg(getSchoolLogoUrl(m.slug || m.school_slug))));

    const c = document.createElement("canvas");
    c.width = 1200;
    c.height = 675;
    const ctx = c.getContext("2d");

    drawInkCanvasBase(ctx, c.width, c.height, accent);
    const bw = drawInkPill(ctx, 68, 52, "Previsão Carnaval 2027", accent, "#FFFFFF");
    ctx.fillStyle = MUTED;
    ctx.font = "700 13px 'Consolas', monospace";
    ctx.fillText(String(methodLabel).toUpperCase(), 68 + bw + 16, 74);

    ctx.fillStyle = INK;
    ctx.font = "900 40px 'Playfair Display', Georgia, serif";
    ctx.fillText("Corrida pelo Título · Top 6", 68, 130);

    const maxWin = Math.max(15, ...top6.map((m) => Number(m.probWin ?? m.prob_campea ?? 0)));
    top6.forEach((m, idx) => {
      const y = 154 + idx * 66;
      const isFirst = idx === 0;
      const probWin = Number(m.probWin ?? m.prob_campea ?? 0);
      const probTop6 = Number(m.probTop6 ?? m.prob_top6 ?? 0);
      const icMin = m.icMin ?? m.ic80_min ?? 1;
      const icMax = m.icMax ?? m.ic80_max ?? 12;
      const th = window.SAMBAS_PROFILES?.getSchoolTheme?.(m.slug || m.school_slug, m.school);
      const scol = th?.primary || accent;

      ctx.save();
      ctx.fillStyle = INK;
      roundRectPath(ctx, 72, y + 4, 1052, 54, 9);
      ctx.fill();

      ctx.fillStyle = isFirst ? "#FEF3C7" : PAPER_CREAM;
      ctx.strokeStyle = INK;
      ctx.lineWidth = isFirst ? 2.5 : 2;
      roundRectPath(ctx, 68, y, 1052, 54, 9);
      ctx.fill();
      ctx.stroke();

      ctx.fillStyle = isFirst ? "#F2B705" : INK;
      roundRectPath(ctx, 82, y + 10, 42, 34, 6);
      ctx.fill();
      ctx.strokeStyle = INK;
      ctx.lineWidth = 1.5;
      ctx.stroke();

      ctx.fillStyle = isFirst ? INK : "#FFFFFF";
      ctx.font = "800 22px 'Barlow Condensed', sans-serif";
      ctx.textAlign = "center";
      ctx.fillText(`${idx + 1}º`, 103, y + 34);
      ctx.textAlign = "left";

      drawInkPortrait(ctx, logos[idx], 156, y + 27, 19, scol, (m.school || "?").slice(0, 2), { contain: true, lineWidth: 2 });

      ctx.fillStyle = INK;
      ctx.font = "700 21px 'Source Sans 3', sans-serif";
      ctx.fillText(m.school, 190, y + 34, 340);

      drawInkBar(ctx, 544, y + 20, 260, 14, probWin / maxWin, isFirst ? accent : scol);

      ctx.textAlign = "right";
      ctx.fillStyle = INK;
      ctx.font = "800 26px 'Barlow Condensed', sans-serif";
      ctx.fillText(`${probWin.toFixed(1).replace(".", ",")}%`, 886, y + 35);

      ctx.fillStyle = MUTED;
      ctx.font = "700 14px 'Consolas', monospace";
      ctx.fillText(`TOP 6: ${probTop6.toFixed(0)}% · ${icMin}º–${icMax}º`, 1100, y + 32);
      ctx.restore();
    });

    drawInkFooter(ctx, c.width, c.height, accent, "Monte Carlo · 20.000 cenários");
    triggerDownload(c, "passarela_previsao_2027_top6.png");
  }

  // ---------------- 7. ENREDO HISTÓRICO ----------------
  async function downloadEnredoCard(rec, doc, schoolTheme) {
    if (!rec) return;
    await ensureFonts();
    const c1 = schoolTheme?.primary || "#B45309";
    const logoImg = await loadImg(getSchoolLogoUrl(rec.school_slug));

    const c = document.createElement("canvas");
    c.width = 1200;
    c.height = 675;
    const ctx = c.getContext("2d");

    drawInkCanvasBase(ctx, c.width, c.height, c1);

    // Ano marca d'água editorial
    ctx.save();
    ctx.fillStyle = "rgba(20, 20, 20, 0.06)";
    ctx.font = "800 250px 'Barlow Condensed', sans-serif";
    ctx.textAlign = "right";
    ctx.fillText(String(rec.year || ""), 1114, 290);
    ctx.restore();

    const posTag = rec.is_campea
      ? `CAMPEÃ · ${rec.year}`
      : rec.posicao != null
        ? `${rec.posicao}º LUGAR · ${rec.year}`
        : `CARNAVAL ${rec.year}`;
    const bw = drawInkPill(ctx, 68, 58, posTag, rec.is_campea ? "#F2B705" : c1, rec.is_campea ? INK : "#FFFFFF");

    ctx.fillStyle = MUTED;
    ctx.font = "800 13px 'Consolas', monospace";
    ctx.fillText(String(rec.grupo || "Grupo Especial").toUpperCase(), 68 + bw + 16, 80);

    drawInkPortrait(ctx, logoImg, 1020, 396, 72, c1, (rec.school || "E").slice(0, 2), { contain: true });

    ctx.fillStyle = c1;
    ctx.font = "800 24px 'Source Sans 3', sans-serif";
    ctx.fillText(rec.school || "", 68, 152, 820);

    ctx.fillStyle = INK;
    ctx.font = "900 50px 'Playfair Display', Georgia, serif";
    const afterTitle = drawWrappedText(ctx, rec.enredo || "Samba-Enredo", 68, 218, 840, 56, 3);

    const subText = doc?.subtitulo_editorial || doc?.resumo_curto || "";
    if (subText) {
      ctx.fillStyle = MUTED;
      ctx.font = "500 21px 'Source Sans 3', sans-serif";
      drawWrappedText(ctx, subText, 68, Math.min(430, afterTitle + 18), 800, 28, 3);
    }

    const credits = [
      rec.carnavalesco ? `CARNAVALESCO: ${rec.carnavalesco}` : "",
      rec.interprete ? `INTÉRPRETE: ${rec.interprete}` : "",
    ].filter(Boolean).join("   ·   ");
    if (credits) {
      ctx.fillStyle = PAPER_CREAM;
      ctx.strokeStyle = INK;
      ctx.lineWidth = 2;
      roundRectPath(ctx, 68, 502, 840, 44, 8);
      ctx.fill();
      ctx.stroke();
      ctx.fillStyle = INK;
      ctx.font = "700 13px 'Consolas', monospace";
      ctx.fillText(credits.toUpperCase(), 86, 529, 804);
    }

    drawInkFooter(ctx, c.width, c.height, c1, "Dossiê de Enredo");
    triggerDownload(c, `passarela_enredo_${rec.id || "samba"}.png`);
  }

  // ---------------- 8. MEU PALPITE 2027 ----------------
  async function downloadPalpiteCard(orderedSchools, stats) {
    if (!orderedSchools || !orderedSchools.length) return;
    await ensureFonts();
    const accent = "#6D28D9";
    const list = orderedSchools.slice(0, 12);
    const logos = await Promise.all(list.map((s) => loadImg(getSchoolLogoUrl(s.school_slug))));

    const c = document.createElement("canvas");
    c.width = 1200;
    c.height = 675;
    const ctx = c.getContext("2d");

    drawInkCanvasBase(ctx, c.width, c.height, accent);
    drawInkPill(ctx, 68, 48, "Meu Palpite · Carnaval 2027", accent, "#FFFFFF");

    ctx.fillStyle = INK;
    ctx.font = "900 36px 'Playfair Display', Georgia, serif";
    ctx.fillText("Classificação Final — Grupo Especial", 68, 120);

    list.forEach((s, i) => {
      const col = i < 6 ? 0 : 1;
      const row = i % 6;
      const x = 68 + col * 538;
      const y = 140 + row * 62;
      const isChamp = i === 0;
      const isReb = i === 11;

      ctx.save();
      ctx.fillStyle = INK;
      roundRectPath(ctx, x + 3, y + 3, 514, 52, 8);
      ctx.fill();

      ctx.fillStyle = isChamp ? "#FEF3C7" : isReb ? "#FEE2E2" : PAPER_CREAM;
      ctx.strokeStyle = INK;
      ctx.lineWidth = isChamp || isReb ? 2.2 : 1.8;
      roundRectPath(ctx, x, y, 514, 52, 8);
      ctx.fill();
      ctx.stroke();

      ctx.fillStyle = isChamp ? "#F2B705" : isReb ? "#C8102E" : INK;
      roundRectPath(ctx, x + 10, y + 10, 38, 32, 5);
      ctx.fill();
      ctx.fillStyle = isChamp ? INK : "#FFFFFF";
      ctx.font = "800 20px 'Barlow Condensed', sans-serif";
      ctx.textAlign = "center";
      ctx.fillText(`${i + 1}º`, x + 29, y + 33);
      ctx.textAlign = "left";

      drawInkPortrait(ctx, logos[i], x + 76, y + 26, 17, accent, (s.school || "?").slice(0, 2), { contain: true, lineWidth: 1.8 });

      ctx.fillStyle = INK;
      ctx.font = "700 18px 'Source Sans 3', sans-serif";
      ctx.fillText(s.school, x + 106, y + 32, 320);

      const diff = (s.rank_projetado || (i + 1)) - (i + 1);
      const diffTxt = diff === 0 ? "=" : diff > 0 ? `+${diff}` : String(diff);
      ctx.textAlign = "right";
      ctx.fillStyle = diff > 0 ? "#0E7C53" : diff < 0 ? "#C8102E" : MUTED;
      ctx.font = "800 16px 'Consolas', monospace";
      ctx.fillText(diffTxt, x + 498, y + 32);
      ctx.restore();
    });

    if (stats) {
      const line = `AFINIDADE: ${stats.affinityPct}%  ·  MAIS OTIMISTA: ${stats.mostOpt?.school || "—"}  ·  MAIS CÉTICO: ${stats.mostPess?.school || "—"}`;
      ctx.fillStyle = MUTED;
      ctx.font = "700 13px 'Consolas', monospace";
      ctx.fillText(line.toUpperCase(), 68, 540, 1052);
    }

    drawInkFooter(ctx, c.width, c.height, accent, "Palpite vs. Modelo Passarela");
    triggerDownload(c, "passarela_meu_palpite_2027.png");
  }

  // ---------------- 9. FESTIVAL DE PARINTINS ----------------
  async function downloadParintinsCard(edicao) {
    if (!edicao) return;
    await ensureFonts();
    const verdeMata = "#15803D";
    const garColor = "#C8102E";
    const capColor = "#0B4EA2";

    const [garImg, capImg] = await Promise.all([
      loadImg("assets/logos/parintins/garantido.svg"),
      loadImg("assets/logos/parintins/caprichoso.svg"),
    ]);

    const c = document.createElement("canvas");
    c.width = 1200;
    c.height = 675;
    const ctx = c.getContext("2d");

    drawInkCanvasBase(ctx, c.width, c.height, garColor, capColor);

    const bw = drawInkPill(ctx, 68, 56, `${edicao.edicao ? edicao.edicao + "º " : ""}Festival de Parintins · ${edicao.ano}`, verdeMata, "#FFFFFF");

    const champ = String(edicao.campeao || "").toLowerCase();
    const champLabel = champ.includes("garantido")
      ? "CAMPEÃO: BOI GARANTIDO"
      : champ.includes("caprichoso")
        ? "CAMPEÃO: BOI CAPRICHOSO"
        : champ === "empate"
          ? "EMPATE OFICIAL"
          : `EDIÇÃO ${edicao.ano}`;

    ctx.fillStyle = MUTED;
    ctx.font = "800 13px 'Consolas', monospace";
    ctx.fillText(`BUMBÓDROMO  ·  ${champLabel}`, 68 + bw + 18, 78);

    const gPts = edicao.bois?.garantido?.pontos_total;
    const cPts = edicao.bois?.caprichoso?.pontos_total;
    const fmtScore = (v) =>
      v == null || Number.isNaN(Number(v))
        ? "—"
        : Number(v).toLocaleString("pt-BR", { minimumFractionDigits: 1, maximumFractionDigits: 1 });

    const drawBoiCard = (x, title, score, tema, img, color) => {
      ctx.save();
      ctx.fillStyle = INK;
      roundRectPath(ctx, x + 6, 128, 512, 326, 12);
      ctx.fill();

      ctx.fillStyle = PAPER_CREAM;
      ctx.strokeStyle = INK;
      ctx.lineWidth = 2.5;
      roundRectPath(ctx, x, 122, 512, 326, 12);
      ctx.fill();
      ctx.stroke();

      // Faixa superior do boi
      ctx.save();
      roundRectPath(ctx, x, 122, 512, 326, 12);
      ctx.clip();
      ctx.fillStyle = color;
      ctx.fillRect(x, 122, 512, 10);
      ctx.fillStyle = INK;
      ctx.fillRect(x, 132, 512, 2);
      ctx.restore();

      drawInkPortrait(ctx, img, x + 78, 214, 46, color, title.slice(4, 7), { contain: true });

      ctx.fillStyle = MUTED;
      ctx.font = "800 14px 'Consolas', monospace";
      ctx.fillText(title.toUpperCase(), x + 144, 192);

      ctx.fillStyle = INK;
      ctx.font = "800 66px 'Barlow Condensed', sans-serif";
      ctx.fillText(fmtScore(score), x + 144, 250);

      ctx.fillStyle = INK;
      ctx.fillRect(x + 28, 286, 456, 1.5);

      ctx.fillStyle = FAINT;
      ctx.font = "800 11px 'Consolas', monospace";
      ctx.fillText("TEMA OFICIAL", x + 28, 316);

      ctx.fillStyle = INK;
      ctx.font = "italic 700 24px 'Playfair Display', Georgia, serif";
      drawWrappedText(ctx, `“${tema || "Tema não catalogado"}”`, x + 28, 352, 456, 30, 3);
      ctx.restore();
    };

    drawBoiCard(68, "Boi Garantido", gPts, edicao.bois?.garantido?.tema, garImg, garColor);
    drawBoiCard(608, "Boi Caprichoso", cPts, edicao.bois?.caprichoso?.tema, capImg, capColor);

    // Faixa inferior com diferença + resumo das noites
    ctx.save();
    ctx.fillStyle = INK;
    roundRectPath(ctx, 72, 480, 1052, 64, 10);
    ctx.fill();
    ctx.fillStyle = PAPER_CREAM;
    ctx.strokeStyle = INK;
    ctx.lineWidth = 2.5;
    roundRectPath(ctx, 68, 476, 1052, 64, 10);
    ctx.fill();
    ctx.stroke();

    const gN = edicao.bois?.garantido?.pontos_noites;
    const cN = edicao.bois?.caprichoso?.pontos_noites;
    let infoLine = edicao.margem_pontos != null
      ? `DIFERENÇA FINAL: ${fmtScore(edicao.margem_pontos)} PT`
      : "APURAÇÃO OFICIAL · 21 ITENS";
    if (gN && cN && gN.length === 3 && cN.length === 3) {
      const noitesTxt = [0, 1, 2]
        .map((i) => `N${i + 1}: ${gN[i] > cN[i] ? "GAR" : cN[i] > gN[i] ? "CAP" : "EMP"}`)
        .join("  ·  ");
      infoLine += `    |    ${noitesTxt}`;
    }
    ctx.fillStyle = INK;
    ctx.font = "800 15px 'Consolas', monospace";
    ctx.textAlign = "center";
    ctx.fillText(infoLine, 594, 514);
    ctx.restore();

    drawInkFooter(ctx, c.width, c.height, verdeMata, "FESTIVAL DE PARINTINS");
    triggerDownload(c, `bumbodromo_parintins_${edicao.ano}.png`);
  }

  window.SAMBAS_SHARECARD = {
    downloadSchoolCard,
    downloadPersonCard,
    downloadCompareCard,
    downloadRankingCard,
    downloadMythCard,
    downloadForecastCard,
    downloadEnredoCard,
    downloadPalpiteCard,
    downloadParintinsCard,
  };
})();
