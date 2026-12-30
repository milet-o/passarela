(() => {
  "use strict";

  const imgCache = new Map();

  function loadImg(src) {
    if (!src) return Promise.resolve(null);
    if (imgCache.has(src)) return imgCache.get(src);
    const p = new Promise((resolve) => {
      const img = new Image();
      img.decoding = "async";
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
    return {
      r: (n >> 16) & 255,
      g: (n >> 8) & 255,
      b: n & 255,
    };
  }

  function mixRgb(hex, targetHex, t) {
    const a = hexToRgb(hex);
    const b = hexToRgb(targetHex);
    const r = Math.round(a.r + (b.r - a.r) * t);
    const g = Math.round(a.g + (b.g - a.g) * t);
    const bl = Math.round(a.b + (b.b - a.b) * t);
    return `rgb(${r},${g},${bl})`;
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

  function drawCoverImage(ctx, img, x, y, w, h, alpha = 0.2) {
    if (!img || !img.naturalWidth || !img.naturalHeight) return;
    ctx.save();
    ctx.beginPath();
    ctx.rect(x, y, w, h);
    ctx.clip();
    ctx.globalAlpha = alpha;
    const scale = Math.max(w / img.naturalWidth, h / img.naturalHeight);
    const dw = img.naturalWidth * scale;
    const dh = img.naturalHeight * scale;
    const dx = x + (w - dw) / 2;
    const dy = y + (h - dh) / 2;
    ctx.drawImage(img, dx, dy, dw, dh);
    ctx.restore();
  }

  function drawSunburst(ctx, cx, cy, r, wedges, c1, c2, alpha = 0.08) {
    ctx.save();
    ctx.globalAlpha = alpha;
    const step = (Math.PI * 2) / wedges;
    for (let i = 0; i < wedges; i++) {
      ctx.beginPath();
      ctx.moveTo(cx, cy);
      ctx.arc(cx, cy, r, i * step, (i + 1) * step);
      ctx.closePath();
      ctx.fillStyle = i % 2 === 0 ? c1 : c2;
      ctx.fill();
    }
    ctx.restore();
  }

  function drawRibbon(ctx, w, c1, c2) {
    const sw = 28;
    for (let x = 0; x < w; x += sw) {
      ctx.fillStyle = (Math.floor(x / sw) % 2 === 0) ? c1 : c2;
      ctx.fillRect(x, 0, sw, 9);
    }
  }

  function drawEditorialFrame(ctx, w, h) {
    ctx.save();
    ctx.strokeStyle = "rgba(242, 183, 5, 0.34)";
    ctx.lineWidth = 1.25;
    ctx.strokeRect(18, 22, w - 36, h - 40);
    ctx.strokeStyle = "rgba(255, 255, 255, 0.09)";
    ctx.lineWidth = 1;
    ctx.strokeRect(24, 28, w - 48, h - 52);
    ctx.restore();
  }

  function drawEditorialBackdrop(ctx, w, h, c1, c2, bgImg) {
    const deepColor = mixRgb(c1, "#0b0b0f", 0.72);
    const grad = ctx.createLinearGradient(0, 0, w, h);
    grad.addColorStop(0, "#0d0d11");
    grad.addColorStop(0.55, deepColor);
    grad.addColorStop(1, "#0c0c10");
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, w, h);

    if (bgImg) {
      drawCoverImage(ctx, bgImg, w * 0.25, 0, w * 0.75, h, 0.24);
      const fade = ctx.createLinearGradient(w * 0.22, 0, w * 0.92, 0);
      fade.addColorStop(0, "#0d0d11");
      fade.addColorStop(0.42, "rgba(13,13,17,0.72)");
      fade.addColorStop(1, "rgba(13,13,17,0.34)");
      ctx.fillStyle = fade;
      ctx.fillRect(0, 0, w, h);
    }

    drawSunburst(ctx, w * 0.88, h * 0.38, 920, 28, c1, c2, 0.09);

    const glow = ctx.createRadialGradient(w * 0.82, h * 0.38, 30, w * 0.82, h * 0.38, 420);
    glow.addColorStop(0, rgba(c1, 0.28));
    glow.addColorStop(1, "rgba(0,0,0,0)");
    ctx.fillStyle = glow;
    ctx.fillRect(0, 0, w, h);

    // Faixa diagonal sutil no canto inferior esquerdo
    ctx.save();
    ctx.globalAlpha = 0.14;
    ctx.fillStyle = c1;
    ctx.beginPath();
    ctx.moveTo(0, h - 180);
    ctx.lineTo(280, h);
    ctx.lineTo(0, h);
    ctx.closePath();
    ctx.fill();
    ctx.restore();

    drawRibbon(ctx, w, c1, c2);
    drawEditorialFrame(ctx, w, h);
  }

  function drawCircularImage(ctx, img, cx, cy, r, ringColor, bgFill = "#ffffff", innerRingColor = "#f2b705") {
    ctx.save();
    // Sombra suave
    ctx.beginPath();
    ctx.arc(cx, cy, r + 6, 0, Math.PI * 2);
    ctx.fillStyle = "rgba(0,0,0,0.45)";
    ctx.fill();

    // Anel externo
    ctx.beginPath();
    ctx.arc(cx, cy, r + 5, 0, Math.PI * 2);
    ctx.strokeStyle = innerRingColor;
    ctx.lineWidth = 2.2;
    ctx.stroke();

    // Fundo circular
    ctx.beginPath();
    ctx.arc(cx, cy, r, 0, Math.PI * 2);
    ctx.fillStyle = bgFill;
    ctx.fill();

    if (img && img.naturalWidth && img.naturalHeight) {
      ctx.save();
      ctx.beginPath();
      ctx.arc(cx, cy, r - 2, 0, Math.PI * 2);
      ctx.clip();
      const scale = Math.max((r * 2) / img.naturalWidth, (r * 2) / img.naturalHeight);
      const dw = img.naturalWidth * scale;
      const dh = img.naturalHeight * scale;
      // Leve deslocamento para cima em retratos (não cortar cabeça)
      const isPortrait = img.naturalHeight >= img.naturalWidth;
      const dy = isPortrait ? cy - r : cy - dh / 2;
      ctx.drawImage(img, cx - dw / 2, dy, dw, dh);
      ctx.restore();
    }

    // Borda colorida da escola
    ctx.beginPath();
    ctx.arc(cx, cy, r, 0, Math.PI * 2);
    ctx.strokeStyle = ringColor;
    ctx.lineWidth = 4;
    ctx.stroke();
    ctx.restore();
  }

  function drawWrappedText(ctx, text, x, y, maxW, lineH, maxLines = 2) {
    const words = String(text || "").split(/\s+/).filter(Boolean);
    const lines = [];
    let cur = "";
    for (const word of words) {
      const test = cur ? `${cur} ${word}` : word;
      if (ctx.measureText(test).width > maxW && cur) {
        lines.push(cur);
        cur = word;
        if (lines.length === maxLines - 1) break;
      } else {
        cur = test;
      }
    }
    if (cur) lines.push(cur);
    if (lines.length > maxLines) lines.length = maxLines;
    // Se sobrou texto, reticências na última linha
    const joined = lines.join(" ");
    if (words.join(" ").length > joined.length && lines.length) {
      let last = lines[lines.length - 1];
      while (last.length > 3 && ctx.measureText(`${last}…`).width > maxW) {
        last = last.slice(0, -1).trim();
      }
      lines[lines.length - 1] = `${last}…`;
    }
    lines.forEach((line, i) => {
      ctx.fillText(line, x, y + i * lineH);
    });
    return y + lines.length * lineH;
  }

  function drawStatPill(ctx, x, y, w, h, label, value, accent) {
    ctx.save();
    ctx.fillStyle = "rgba(18, 18, 22, 0.72)";
    ctx.strokeStyle = "rgba(255, 255, 255, 0.14)";
    ctx.lineWidth = 1.2;
    ctx.beginPath();
    ctx.roundRect(x, y, w, h, 10);
    ctx.fill();
    ctx.stroke();

    ctx.fillStyle = accent;
    ctx.beginPath();
    ctx.roundRect(x, y, 5, h, [10, 0, 0, 10]);
    ctx.fill();

    ctx.fillStyle = "#b8b4aa";
    ctx.font = "700 14px 'Source Sans 3', sans-serif";
    ctx.fillText(String(label || "").toUpperCase(), x + 18, y + 31);

    ctx.fillStyle = "#faf7f2";
    ctx.font = "800 42px 'Barlow Condensed', sans-serif";
    ctx.fillText(String(value ?? "—"), x + 18, y + h - 22, w - 28);
    ctx.restore();
  }

  function drawBadgeTag(ctx, x, y, text, bgColor, textColor = "#ffffff") {
    ctx.save();
    ctx.font = "800 14px 'Source Sans 3', sans-serif";
    const tw = ctx.measureText(String(text).toUpperCase()).width;
    const bw = tw + 26;
    ctx.fillStyle = bgColor;
    ctx.beginPath();
    ctx.roundRect(x, y, bw, 30, 5);
    ctx.fill();
    ctx.fillStyle = textColor;
    ctx.fillText(String(text).toUpperCase(), x + 13, y + 20);
    ctx.restore();
    return bw;
  }

  function getCircuitTag() {
    const c = window.PASSARELA_CIRCUITS?.getActive?.() || "rj";
    if (c === "sp") return "CARNAVAL PAULISTANO";
    if (c === "parintins") return "FESTIVAL DE PARINTINS";
    return "CARNAVAL CARIOCA";
  }

  function isSpActive() {
    return window.PASSARELA_CIRCUITS?.getActive?.() === "sp";
  }

  function drawEditorialFooter(ctx, w, h, rightTag = "") {
    const finalTag = rightTag || getCircuitTag();
    ctx.save();
    ctx.fillStyle = "rgba(8, 8, 12, 0.86)";
    ctx.fillRect(0, h - 64, w, 64);
    ctx.fillStyle = "rgba(242, 183, 5, 0.45)";
    ctx.fillRect(0, h - 64, w, 1.5);

    const brandTxt = finalTag === "FESTIVAL DE PARINTINS" ? "bumbódromo" : "passarela";
    ctx.font = "900 30px 'Playfair Display', serif";
    ctx.fillStyle = "#faf7f2";
    ctx.fillText(brandTxt, 48, h - 22);
    const pw = ctx.measureText(brandTxt).width;
    ctx.fillStyle = "#f2b705";
    ctx.fillText(".", 48 + pw, h - 22);

    ctx.fillStyle = "#b8b4aa";
    ctx.font = "500 17px 'Source Sans 3', sans-serif";
    ctx.fillText("passareladados.vercel.app", 48 + pw + 26, h - 24);

    ctx.textAlign = "right";
    ctx.fillStyle = "#d4d4d8";
    ctx.font = "700 13px 'Source Sans 3', sans-serif";
    ctx.fillText(String(finalTag).toUpperCase(), w - 48, h - 25);
    ctx.restore();
  }

  function triggerDownload(canvas, filename) {
    const url = canvas.toDataURL("image/png");
    const a = document.createElement("a");
    a.href = url;
    a.download = filename;
    document.body.appendChild(a);
    a.click();
    a.remove();
  }

  // ---------------- 1. ESCOLA ----------------
  async function downloadSchoolCard(sc) {
    if (!sc) return;
    await ensureFonts();
    const c1 = sc.theme?.primary || "#c8102e";
    const c2 = sc.theme?.secondary || "#ffffff";
    const [bgImg, logoImg] = await Promise.all([
      isSpActive() ? Promise.resolve(null) : loadImg("assets/viradouro-spotlight.jpg"),
      loadImg(getSchoolLogoUrl(sc.slug)),
    ]);

    const c = document.createElement("canvas");
    c.width = 1200;
    c.height = 675;
    const ctx = c.getContext("2d");

    drawEditorialBackdrop(ctx, c.width, c.height, c1, c2, bgImg);
    drawBadgeTag(ctx, 56, 56, "Escola de Samba", c1);

    ctx.fillStyle = "#faf7f2";
    ctx.font = "900 54px 'Playfair Display', serif";
    const afterTitle = drawWrappedText(ctx, sc.name, 56, 146, 760, 58, 2);

    ctx.fillStyle = "#d4d4d8";
    ctx.font = "500 22px 'Source Sans 3', sans-serif";
    const metaParts = [sc.theme?.colorsLabel, sc.theme?.bairro, sc.theme?.founded ? `Fundação ${sc.theme.founded}` : "", `${sc.minYear}–${sc.maxYear}`].filter(Boolean);
    ctx.fillText(metaParts.join(" · "), 56, afterTitle + 10, 760);

    // Medalhão do escudo real à direita
    if (logoImg) {
      drawCircularImage(ctx, logoImg, 1005, 195, 92, c1, "#ffffff", "#f2b705");
    } else {
      ctx.save();
      ctx.beginPath();
      ctx.arc(1005, 195, 86, 0, Math.PI * 2);
      ctx.fillStyle = rgba(c1, 0.35);
      ctx.fill();
      ctx.strokeStyle = "#f2b705";
      ctx.lineWidth = 3;
      ctx.stroke();
      ctx.fillStyle = "#faf7f2";
      ctx.font = "900 52px 'Playfair Display', serif";
      ctx.textAlign = "center";
      ctx.fillText((sc.name || "E")[0], 1005, 214);
      ctx.restore();
    }

    const kpis = [
      ["Títulos (GE)", `${sc.titlesGE}${sc.titles > sc.titlesGE ? ` +${sc.titles - sc.titlesGE}` : ""}`],
      ["Pódios Top 3", sc.podiums],
      ["Desfiles", sc.histCount],
      ["Score Médio", sc.avgScore != null ? sc.avgScore.toFixed(1).replace(".", ",") : "—"],
    ];
    kpis.forEach(([lbl, val], i) => {
      drawStatPill(ctx, 56 + i * 276, 336, 258, 114, lbl, val, c1);
    });

    // Top 3 quesitos
    const qLabels = { bateria: "Bateria", samba: "Samba-Enredo", enredo: "Enredo", harmonia: "Harmonia", evolucao: "Evolução", alegorias: "Alegorias", fantasias: "Fantasias", comissao: "Comissão", mspb: "MS/PB" };
    const qArr = Object.entries(sc.quesitosFm || {})
      .filter(([, v]) => v && v.avg != null)
      .sort((a, b) => b[1].avg - a[1].avg)
      .slice(0, 3);
    if (qArr.length) {
      ctx.fillStyle = "#b8b4aa";
      ctx.font = "700 13px 'Source Sans 3', sans-serif";
      ctx.fillText("MELHORES QUESITOS HISTÓRICOS", 56, 496);
      qArr.forEach(([qk, qv], i) => {
        const bx = 56 + i * 368;
        ctx.fillStyle = "#faf7f2";
        ctx.font = "700 18px 'Source Sans 3', sans-serif";
        ctx.fillText(`${qLabels[qk] || qk}  ${Number(qv.avg).toFixed(2).replace(".", ",")}`, bx, 526);
        ctx.fillStyle = "rgba(255,255,255,0.14)";
        ctx.fillRect(bx, 538, 330, 8);
        const pct = Math.max(0.15, Math.min(1, (qv.avg - 9.0) / 1.0));
        ctx.fillStyle = "#f2b705";
        ctx.fillRect(bx, 538, 330 * pct, 8);
      });
    }

    drawEditorialFooter(ctx, c.width, c.height, "Perfil de Escola");
    triggerDownload(c, `passarela_${sc.slug || "escola"}.png`);
  }

  // ---------------- 2. INTEGRANTE ----------------
  async function downloadPersonCard(p, schoolTheme) {
    if (!p) return;
    await ensureFonts();
    const c1 = schoolTheme?.primary || "#0f766e";
    const c2 = schoolTheme?.secondary || "#ffffff";
    const [bgImg, photoImg, logoImg] = await Promise.all([
      loadImg("assets/og-passarela.jpg"),
      loadImg(getPersonPhotoUrl(p.key, p.name)),
      loadImg(getSchoolLogoUrl(p.currentSchoolSlug)),
    ]);

    const c = document.createElement("canvas");
    c.width = 1200;
    c.height = 675;
    const ctx = c.getContext("2d");

    drawEditorialBackdrop(ctx, c.width, c.height, c1, c2, bgImg);
    drawBadgeTag(ctx, 56, 56, "Integrante · Carnaval RJ", c1);

    ctx.fillStyle = "#faf7f2";
    ctx.font = "900 58px 'Playfair Display', serif";
    const afterTitle = drawWrappedText(ctx, p.name, 56, 154, 720, 62, 2);

    ctx.fillStyle = "#d4d4d8";
    ctx.font = "500 22px 'Source Sans 3', sans-serif";
    ctx.fillText(`${p.currentSchoolName || ""} · ${p.minYear || ""}–${p.latestYear || ""}`, 56, afterTitle + 12, 700);

    const geWins = p.titlesGE ?? p.titles ?? 0;
    if (geWins > 0) {
      ctx.fillStyle = "#f2b705";
      ctx.font = "700 22px 'Source Sans 3', sans-serif";
      const stars = geWins <= 10 ? "★".repeat(geWins) : `★ ×${geWins}`;
      ctx.fillText(`${stars}  ${geWins} título(s) no Grupo Especial`, 56, afterTitle + 48);
    }

    // Retrato real circular grande à direita
    if (photoImg) {
      drawCircularImage(ctx, photoImg, 975, 224, 118, c1, "#1e1e24", "#f2b705");
    } else {
      ctx.save();
      ctx.beginPath();
      ctx.arc(975, 224, 112, 0, Math.PI * 2);
      ctx.fillStyle = rgba(c1, 0.35);
      ctx.fill();
      ctx.strokeStyle = "#f2b705";
      ctx.lineWidth = 3;
      ctx.stroke();
      const initials = String(p.name || "P").split(/\s+/).filter(Boolean).slice(0, 2).map((x) => x[0].toUpperCase()).join("");
      ctx.fillStyle = "#faf7f2";
      ctx.font = "800 72px 'Barlow Condensed', sans-serif";
      ctx.textAlign = "center";
      ctx.fillText(initials, 975, 248);
      ctx.restore();
    }
    if (logoImg) {
      drawCircularImage(ctx, logoImg, 1062, 310, 38, "#ffffff", "#ffffff", c1);
    }

    const kpis = [
      ["Títulos (GE)", geWins],
      ["Pódios Top 3", p.podiums ?? 0],
      ["Desfiles", p.histCount ?? 0],
      ["Delta WAR", p.avgDelta != null ? `${p.avgDelta >= 0 ? "+" : ""}${p.avgDelta.toFixed(1).replace(".", ",")}` : "—"],
    ];
    kpis.forEach(([lbl, val], i) => {
      drawStatPill(ctx, 56 + i * 276, 404, 258, 120, lbl, val, c1);
    });

    drawEditorialFooter(ctx, c.width, c.height, "Carreira & Estatísticas");
    const slug = (p.name || "integrante").toLowerCase().replace(/[^a-z0-9]+/g, "-");
    triggerDownload(c, `passarela_${slug}.png`);
  }

  // ---------------- 3. CARA A CARA ----------------
  async function downloadCompareCard(a, b, h2h) {
    if (!a || !b) return;
    await ensureFonts();
    const imgAUrl = a.logo || getSchoolLogoUrl(a.slug) || getPersonPhotoUrl(a.key, a.name);
    const imgBUrl = b.logo || getSchoolLogoUrl(b.slug) || getPersonPhotoUrl(b.key, b.name);
    const [imgA, imgB] = await Promise.all([loadImg(imgAUrl), loadImg(imgBUrl)]);

    const c = document.createElement("canvas");
    c.width = 1200;
    c.height = 675;
    const ctx = c.getContext("2d");

    ctx.fillStyle = "#0d0d11";
    ctx.fillRect(0, 0, c.width, c.height);

    // Metades coloridas
    const gradA = ctx.createLinearGradient(0, 0, 600, 675);
    gradA.addColorStop(0, mixRgb(a.color || "#0b4ea2", "#0b0b0f", 0.55));
    gradA.addColorStop(1, "#0d0d11");
    ctx.fillStyle = gradA;
    ctx.fillRect(0, 0, 600, 675);

    const gradB = ctx.createLinearGradient(1200, 0, 600, 675);
    gradB.addColorStop(0, mixRgb(b.color || "#c8102e", "#0b0b0f", 0.55));
    gradB.addColorStop(1, "#0d0d11");
    ctx.fillStyle = gradB;
    ctx.fillRect(600, 0, 600, 675);

    drawSunburst(ctx, 200, 260, 560, 18, a.color || "#0b4ea2", "#ffffff", 0.08);
    drawSunburst(ctx, 1000, 260, 560, 18, b.color || "#c8102e", "#ffffff", 0.08);
    drawRibbon(ctx, c.width, a.color || "#0b4ea2", b.color || "#c8102e");
    drawEditorialFrame(ctx, c.width, c.height);

    ctx.fillStyle = "#f2b705";
    ctx.font = "800 16px 'Source Sans 3', sans-serif";
    ctx.textAlign = "center";
    ctx.fillText("CONFRONTO DIRETO · CARA A CARA", 600, 66);

    if (imgA) drawCircularImage(ctx, imgA, 220, 210, 74, a.color || "#0b4ea2", "#ffffff", "#f2b705");
    if (imgB) drawCircularImage(ctx, imgB, 980, 210, 74, b.color || "#c8102e", "#ffffff", "#f2b705");

    ctx.fillStyle = "#faf7f2";
    ctx.font = "900 36px 'Playfair Display', serif";
    ctx.textAlign = "center";
    ctx.fillText(a.name, 220, 336, 360);
    ctx.fillText(b.name, 980, 336, 360);

    // Medalhão central VS / placar
    ctx.save();
    ctx.beginPath();
    ctx.arc(600, 215, 72, 0, Math.PI * 2);
    ctx.fillStyle = "#111116";
    ctx.fill();
    ctx.strokeStyle = "#f2b705";
    ctx.lineWidth = 3;
    ctx.stroke();
    ctx.fillStyle = "#f2b705";
    if (h2h && (h2h.aWins || h2h.bWins)) {
      ctx.font = "800 48px 'Barlow Condensed', sans-serif";
      ctx.fillText(`${h2h.aWins}×${h2h.bWins}`, 600, 225);
      ctx.fillStyle = "#b8b4aa";
      ctx.font = "600 13px 'Source Sans 3', sans-serif";
      ctx.fillText(`${h2h.years || 0} ANOS JUNTOS`, 600, 250);
    } else {
      ctx.font = "800 50px 'Barlow Condensed', sans-serif";
      ctx.fillText("VS", 600, 232);
    }
    ctx.restore();

    const rows = [
      ["Títulos (GE)", a.titlesGE ?? 0, b.titlesGE ?? 0],
      ["Pódios Top 3", a.podiums ?? 0, b.podiums ?? 0],
      ["Desfiles", a.parades ?? 0, b.parades ?? 0],
    ];
    rows.forEach(([lbl, va, vb], idx) => {
      const y = 396 + idx * 62;
      const tot = Math.max(1, Number(va) + Number(vb));
      const wa = Math.max(12, Math.round((Number(va) / tot) * 340));
      const wb = Math.max(12, Math.round((Number(vb) / tot) * 340));

      ctx.fillStyle = "rgba(255,255,255,0.08)";
      ctx.fillRect(160, y, 340, 12);
      ctx.fillRect(700, y, 340, 12);

      ctx.fillStyle = a.color || "#0b4ea2";
      ctx.fillRect(500 - wa, y, wa, 12);
      ctx.fillStyle = b.color || "#c8102e";
      ctx.fillRect(700, y, wb, 12);

      ctx.fillStyle = "#faf7f2";
      ctx.font = "800 30px 'Barlow Condensed', sans-serif";
      ctx.textAlign = "right";
      ctx.fillText(String(va), 144, y + 14);
      ctx.textAlign = "left";
      ctx.fillText(String(vb), 1056, y + 14);

      ctx.textAlign = "center";
      ctx.fillStyle = "#d4d4d8";
      ctx.font = "700 14px 'Source Sans 3', sans-serif";
      ctx.fillText(lbl.toUpperCase(), 600, y + 11);
    });

    ctx.textAlign = "left";
    drawEditorialFooter(ctx, c.width, c.height, "Comparador Histórico");
    triggerDownload(c, `passarela_duelo_${a.slug || "a"}_vs_${b.slug || "b"}.png`);
  }

  // ---------------- 4. RANKING TOP 5 ----------------
  async function downloadRankingCard(title, subtitle, rows) {
    await ensureFonts();
    const top5 = (rows || []).slice(0, 5);
    const [bgImg, ...rowImgs] = await Promise.all([
      loadImg("assets/viradouro-spotlight.jpg"),
      ...top5.map((r) => loadImg(getSchoolLogoUrl(r.slug) || getPersonPhotoUrl(r.key, r.name))),
    ]);

    const c = document.createElement("canvas");
    c.width = 1200;
    c.height = 675;
    const ctx = c.getContext("2d");

    drawEditorialBackdrop(ctx, c.width, c.height, "#a16207", "#18181b", bgImg);
    drawBadgeTag(ctx, 56, 48, "Ranking Histórico", "#a16207");

    ctx.fillStyle = "#faf7f2";
    ctx.font = "900 42px 'Playfair Display', serif";
    ctx.fillText(title, 56, 124, 1080);
    ctx.fillStyle = "#d4d4d8";
    ctx.font = "500 20px 'Source Sans 3', sans-serif";
    ctx.fillText(subtitle, 56, 158, 1080);

    const maxTitles = Math.max(1, ...top5.map((r) => Number(r.titles || 0)));
    top5.forEach((r, idx) => {
      const y = 188 + idx * 80;
      ctx.fillStyle = idx === 0 ? "rgba(242,183,5,0.16)" : "rgba(255,255,255,0.06)";
      ctx.strokeStyle = idx === 0 ? "rgba(242,183,5,0.55)" : "rgba(255,255,255,0.12)";
      ctx.lineWidth = 1.2;
      ctx.beginPath();
      ctx.roundRect(56, y, 1088, 66, 8);
      ctx.fill();
      ctx.stroke();

      ctx.fillStyle = idx === 0 ? "#f2b705" : "#d4d4d8";
      ctx.font = "800 32px 'Barlow Condensed', sans-serif";
      ctx.fillText(`${idx + 1}º`, 78, y + 43);

      const im = rowImgs[idx];
      if (im) drawCircularImage(ctx, im, 150, y + 33, 22, idx === 0 ? "#f2b705" : "#52525b", "#ffffff", "#0d0d11");

      ctx.fillStyle = "#faf7f2";
      ctx.font = "700 25px 'Source Sans 3', sans-serif";
      ctx.fillText(r.name, im ? 188 : 138, y + 41, 560);

      // Barra proporcional
      const bw = Math.max(18, Math.round(((r.titles || 0) / maxTitles) * 140));
      ctx.fillStyle = idx === 0 ? "#f2b705" : "#a16207";
      ctx.fillRect(720, y + 29, bw, 8);

      ctx.textAlign = "right";
      ctx.fillStyle = "#faf7f2";
      ctx.font = "700 20px 'Source Sans 3', sans-serif";
      ctx.fillText(`${r.titles} tít. · ${r.podiums} pód. · ${r.parades} desv.`, 1120, y + 41);
      ctx.textAlign = "left";
    });

    drawEditorialFooter(ctx, c.width, c.height, "Rankings");
    triggerDownload(c, "passarela_ranking.png");
  }

  // ---------------- 5. MITO ----------------
  async function downloadMythCard(myth) {
    if (!myth) return;
    await ensureFonts();
    const bgImg = await loadImg("assets/viradouro-spotlight.jpg");
    const colorMap = { true: "#0e7c53", mixed: "#b45309", false: "#c8102e" };
    const accent = colorMap[myth.verdictType] || "#9f1239";

    const c = document.createElement("canvas");
    c.width = 1200;
    c.height = 675;
    const ctx = c.getContext("2d");

    drawEditorialBackdrop(ctx, c.width, c.height, accent, "#faf7f2", bgImg);
    const bw = drawBadgeTag(ctx, 56, 56, myth.verdictLabel || "FACT-CHECK", accent);

    ctx.fillStyle = "#d4d4d8";
    ctx.font = "700 15px 'Source Sans 3', sans-serif";
    const mythPrefix = isSpActive() ? "MITOS DO ANHEMBI" : "MITOS DA SAPUCAÍ";
    ctx.fillText(`${mythPrefix} · ${String(myth.periodLabel || (isSpActive() ? "ERA ANHEMBI" : "ERA SAMBÓDROMO")).toUpperCase()}`, 56 + bw + 18, 76);

    ctx.fillStyle = "#faf7f2";
    ctx.font = "900 46px 'Playfair Display', serif";
    const afterTitle = drawWrappedText(ctx, myth.title || "", 56, 152, 1080, 52, 2);

    ctx.fillStyle = "#d4d4d8";
    ctx.font = "500 22px 'Source Sans 3', sans-serif";
    drawWrappedText(ctx, myth.summary || "", 56, afterTitle + 14, 1040, 30, 2);

    const kpis = (myth.kpis || []).slice(0, 3);
    const boxW = kpis.length === 2 ? 528 : 346;
    const stepX = kpis.length === 2 ? 556 : 370;
    kpis.forEach(([lbl, val], i) => {
      drawStatPill(ctx, 56 + i * stepX, 344, boxW, 134, lbl, val, accent);
    });

    ctx.fillStyle = "#b8b4aa";
    ctx.font = "500 17px 'Source Sans 3', sans-serif";
    ctx.fillText(`Amostra: ${myth.sampleText || "Grupo Especial"}`, 56, 524);

    drawEditorialFooter(ctx, c.width, c.height, "Fact-Check com Dados");
    const slug = (myth.id || "mito").toLowerCase().replace(/[^a-z0-9]+/g, "-");
    triggerDownload(c, `passarela_mito_${slug}.png`);
  }

  // ---------------- 6. PREVISÃO 2027 TOP 6 [NOVO] ----------------
  async function downloadForecastCard(schools, methodLabel = "Weighted Ridge V2") {
    await ensureFonts();
    const top6 = (schools || []).slice(0, 6);
    const [bgImg, ...logos] = await Promise.all([
      loadImg("assets/viradouro-spotlight.jpg"),
      ...top6.map((m) => loadImg(getSchoolLogoUrl(m.slug || m.school_slug))),
    ]);

    const c = document.createElement("canvas");
    c.width = 1200;
    c.height = 675;
    const ctx = c.getContext("2d");

    drawEditorialBackdrop(ctx, c.width, c.height, "#1d4ed8", "#f2b705", bgImg);
    const bw = drawBadgeTag(ctx, 56, 46, "Previsão Carnaval 2027", "#1d4ed8");
    ctx.fillStyle = "#d4d4d8";
    ctx.font = "600 15px 'Source Sans 3', sans-serif";
    ctx.fillText(String(methodLabel).toUpperCase(), 56 + bw + 16, 66);

    ctx.fillStyle = "#faf7f2";
    ctx.font = "900 42px 'Playfair Display', serif";
    ctx.fillText("Corrida pelo Título · Top 6", 56, 122);

    const maxWin = Math.max(15, ...top6.map((m) => Number(m.probWin ?? m.prob_campea ?? 0)));
    top6.forEach((m, idx) => {
      const y = 152 + idx * 72;
      const probWin = Number(m.probWin ?? m.prob_campea ?? 0);
      const probTop6 = Number(m.probTop6 ?? m.prob_top6 ?? 0);
      const icMin = m.icMin ?? m.ic80_min ?? 1;
      const icMax = m.icMax ?? m.ic80_max ?? 12;
      const th = window.SAMBAS_PROFILES?.getSchoolTheme?.(m.slug || m.school_slug, m.school);
      const scol = th?.primary || "#f2b705";

      ctx.fillStyle = idx === 0 ? "rgba(242,183,5,0.16)" : "rgba(255,255,255,0.06)";
      ctx.strokeStyle = idx === 0 ? "rgba(242,183,5,0.5)" : "rgba(255,255,255,0.1)";
      ctx.lineWidth = 1.2;
      ctx.beginPath();
      ctx.roundRect(56, y, 1088, 60, 8);
      ctx.fill();
      ctx.stroke();

      ctx.fillStyle = idx === 0 ? "#f2b705" : "#d4d4d8";
      ctx.font = "800 28px 'Barlow Condensed', sans-serif";
      ctx.fillText(`${idx + 1}º`, 76, y + 39);

      if (logos[idx]) drawCircularImage(ctx, logos[idx], 138, y + 30, 20, scol, "#ffffff", "#0d0d11");

      ctx.fillStyle = "#faf7f2";
      ctx.font = "700 22px 'Source Sans 3', sans-serif";
      ctx.fillText(m.school, 174, y + 37, 360);

      // Barra de chance de título
      const barW = Math.max(10, Math.round((probWin / maxWin) * 280));
      ctx.fillStyle = "rgba(255,255,255,0.12)";
      ctx.fillRect(550, y + 24, 280, 12);
      ctx.fillStyle = idx === 0 ? "#f2b705" : "#3b82f6";
      ctx.fillRect(550, y + 24, barW, 12);

      ctx.fillStyle = "#faf7f2";
      ctx.font = "800 26px 'Barlow Condensed', sans-serif";
      ctx.textAlign = "right";
      ctx.fillText(`${probWin.toFixed(1).replace(".", ",")}%`, 912, y + 39);

      ctx.fillStyle = "#b8b4aa";
      ctx.font = "600 16px 'Source Sans 3', sans-serif";
      ctx.fillText(`Top 6: ${probTop6.toFixed(0)}%  ·  ${icMin}º–${icMax}º`, 1122, y + 36);
      ctx.textAlign = "left";
    });

    drawEditorialFooter(ctx, c.width, c.height, "Simulação Monte Carlo · 20.000 cenários");
    triggerDownload(c, "passarela_previsao_2027_top6.png");
  }

  // ---------------- 7. ENREDO HISTÓRICO [NOVO] ----------------
  async function downloadEnredoCard(rec, doc, schoolTheme) {
    if (!rec) return;
    await ensureFonts();
    const c1 = schoolTheme?.primary || "#b45309";
    const c2 = schoolTheme?.secondary || "#f6e7c1";
    const [bgImg, logoImg] = await Promise.all([
      loadImg("assets/og-passarela.jpg"),
      loadImg(getSchoolLogoUrl(rec.school_slug)),
    ]);

    const c = document.createElement("canvas");
    c.width = 1200;
    c.height = 675;
    const ctx = c.getContext("2d");

    drawEditorialBackdrop(ctx, c.width, c.height, c1, c2, bgImg);

    // Ano gigante marca d'água
    ctx.save();
    ctx.fillStyle = "rgba(255,255,255,0.06)";
    ctx.font = "800 260px 'Barlow Condensed', sans-serif";
    ctx.textAlign = "right";
    ctx.fillText(String(rec.year || ""), 1140, 290);
    ctx.restore();

    const posTag = rec.is_campea
      ? `CAMPEÃ · ${rec.year}`
      : rec.posicao != null
        ? `${rec.posicao}º LUGAR · ${rec.year}`
        : `CARNAVAL ${rec.year}`;
    const bw = drawBadgeTag(ctx, 56, 56, posTag, rec.is_campea ? "#b45309" : c1);
    ctx.fillStyle = "#d4d4d8";
    ctx.font = "700 15px 'Source Sans 3', sans-serif";
    ctx.fillText(String(rec.grupo || "Grupo Especial").toUpperCase(), 56 + bw + 16, 76);

    if (logoImg) drawCircularImage(ctx, logoImg, 1020, 405, 76, c1, "#ffffff", "#f2b705");

    ctx.fillStyle = "#f2b705";
    ctx.font = "700 26px 'Source Sans 3', sans-serif";
    ctx.fillText(rec.school || "", 56, 150, 820);

    ctx.fillStyle = "#faf7f2";
    ctx.font = "900 50px 'Playfair Display', serif";
    const afterTitle = drawWrappedText(ctx, rec.enredo || "Samba-Enredo", 56, 214, 860, 56, 3);

    const subText = doc?.subtitulo_editorial || doc?.resumo_curto || "";
    if (subText) {
      ctx.fillStyle = "#d4d4d8";
      ctx.font = "400 21px 'Source Sans 3', sans-serif";
      drawWrappedText(ctx, subText, 56, Math.min(430, afterTitle + 18), 820, 28, 3);
    }

    // Barra de créditos inferior
    const credits = [
      rec.carnavalesco ? `Carnavalesco: ${rec.carnavalesco}` : "",
      rec.interprete ? `Intérprete: ${rec.interprete}` : "",
    ].filter(Boolean).join("   ·   ");
    if (credits) {
      ctx.fillStyle = "#faf7f2";
      ctx.font = "600 18px 'Source Sans 3', sans-serif";
      ctx.fillText(credits, 56, 564, 1080);
    }

    drawEditorialFooter(ctx, c.width, c.height, "Dossiê de Enredo");
    triggerDownload(c, `passarela_enredo_${rec.id || "samba"}.png`);
  }

  // ---------------- 8. MEU PALPITE 2027 [NOVO] ----------------
  async function downloadPalpiteCard(orderedSchools, stats) {
    if (!orderedSchools || !orderedSchools.length) return;
    await ensureFonts();
    const list = orderedSchools.slice(0, 12);
    const [bgImg, ...logos] = await Promise.all([
      loadImg("assets/viradouro-spotlight.jpg"),
      ...list.map((s) => loadImg(getSchoolLogoUrl(s.school_slug))),
    ]);

    const c = document.createElement("canvas");
    c.width = 1200;
    c.height = 675;
    const ctx = c.getContext("2d");

    drawEditorialBackdrop(ctx, c.width, c.height, "#6d28d9", "#f2b705", bgImg);
    drawBadgeTag(ctx, 56, 42, "Meu Palpite · Carnaval 2027", "#6d28d9");

    ctx.fillStyle = "#faf7f2";
    ctx.font = "900 38px 'Playfair Display', serif";
    ctx.fillText("Classificação Final — Grupo Especial", 56, 110);

    // 2 colunas (1-6 e 7-12)
    list.forEach((s, i) => {
      const col = i < 6 ? 0 : 1;
      const row = i % 6;
      const x = 56 + col * 560;
      const y = 136 + row * 68;
      const isChamp = i === 0;
      const isReb = i === 11;

      ctx.fillStyle = isChamp
        ? "rgba(242,183,5,0.2)"
        : isReb
          ? "rgba(200,16,46,0.2)"
          : "rgba(255,255,255,0.06)";
      ctx.strokeStyle = isChamp
        ? "rgba(242,183,5,0.65)"
        : isReb
          ? "rgba(200,16,46,0.55)"
          : "rgba(255,255,255,0.12)";
      ctx.lineWidth = 1.2;
      ctx.beginPath();
      ctx.roundRect(x, y, 528, 56, 8);
      ctx.fill();
      ctx.stroke();

      ctx.fillStyle = isChamp ? "#f2b705" : isReb ? "#fca5a5" : "#d4d4d8";
      ctx.font = "800 28px 'Barlow Condensed', sans-serif";
      ctx.fillText(`${i + 1}º`, x + 16, y + 37);

      if (logos[i]) drawCircularImage(ctx, logos[i], x + 78, y + 28, 19, isChamp ? "#f2b705" : "#ffffff", "#ffffff", "#0d0d11");

      ctx.fillStyle = "#faf7f2";
      ctx.font = "700 20px 'Source Sans 3', sans-serif";
      ctx.fillText(s.school, x + 112, y + 35, 320);

      const diff = (s.rank_projetado || (i + 1)) - (i + 1);
      const diffTxt = diff === 0 ? "=" : diff > 0 ? `+${diff}` : String(diff);
      ctx.textAlign = "right";
      ctx.fillStyle = diff > 0 ? "#86efac" : diff < 0 ? "#fca5a5" : "#a1a1aa";
      ctx.font = "700 17px 'Barlow Condensed', sans-serif";
      ctx.fillText(diffTxt, x + 510, y + 34);
      ctx.textAlign = "left";
    });

    if (stats) {
      const line = `Afinidade com o modelo: ${stats.affinityPct}%   ·   Mais otimista: ${stats.mostOpt?.school || "—"}   ·   Mais cético: ${stats.mostPess?.school || "—"}`;
      ctx.fillStyle = "#d4d4d8";
      ctx.font = "600 16px 'Source Sans 3', sans-serif";
      ctx.fillText(line, 56, 578, 1088);
    }

    drawEditorialFooter(ctx, c.width, c.height, "Palpite vs. Modelo Passarela");
    triggerDownload(c, "passarela_meu_palpite_2027.png");
  }

  // ---------------- 9. FESTIVAL DE PARINTINS [NOVO] ----------------
  async function downloadParintinsCard(edicao) {
    if (!edicao) return;
    await ensureFonts();
    const champ = String(edicao.campeao || "").toLowerCase();
    const isGar = champ.includes("garantido");
    const isCap = champ.includes("caprichoso");
    const c1 = isGar ? "#c8102e" : isCap ? "#1d4ed8" : "#b45309";
    const c2 = isGar ? "#f2b705" : isCap ? "#e2e8f0" : "#faf7f2";
    const [garImg, capImg] = await Promise.all([
      loadImg("assets/logos/parintins/garantido.svg"),
      loadImg("assets/logos/parintins/caprichoso.svg"),
    ]);

    const c = document.createElement("canvas");
    c.width = 1200;
    c.height = 675;
    const ctx = c.getContext("2d");

    drawEditorialBackdrop(ctx, c.width, c.height, c1, c2, null);
    drawBadgeTag(ctx, 56, 52, `${edicao.edicao ? edicao.edicao + "º " : ""}Festival de Parintins · ${edicao.ano}`, c1);

    ctx.fillStyle = "#faf7f2";
    ctx.font = "900 46px 'Playfair Display', serif";
    const champTxt = isGar ? "Campeão: Boi Garantido" : isCap ? "Campeão: Boi Caprichoso" : champ === "empate" ? "Empate Oficial" : `Edição ${edicao.ano}`;
    ctx.fillText(champTxt, 56, 148, 1080);

    const gPts = edicao.bois?.garantido?.pontos_total;
    const cPts = edicao.bois?.caprichoso?.pontos_total;
    const fmtScore = (v) => (v == null || Number.isNaN(Number(v)) ? "—" : Number(v).toLocaleString("pt-BR", { minimumFractionDigits: 1, maximumFractionDigits: 1 }));

    const drawBoiBox = (x, title, score, tema, img, color, ring) => {
      ctx.save();
      ctx.fillStyle = "rgba(255,255,255,0.06)";
      ctx.strokeStyle = rgba(color, 0.7);
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.roundRect(x, 200, 524, 310, 14);
      ctx.fill();
      ctx.stroke();

      if (img) {
        drawCircularImage(ctx, img, x + 76, 276, 44, color, color, ring);
      }

      ctx.fillStyle = "#d4d4d8";
      ctx.font = "700 18px 'Source Sans 3', sans-serif";
      ctx.fillText(title.toUpperCase(), x + 140, 258);

      ctx.fillStyle = "#faf7f2";
      ctx.font = "800 58px 'Barlow Condensed', sans-serif";
      ctx.fillText(fmtScore(score), x + 140, 312);

      ctx.fillStyle = "#e4e4e7";
      ctx.font = "600 22px 'Playfair Display', serif";
      drawWrappedText(ctx, tema || "Tema não catalogado", x + 32, 378, 460, 29, 3);
      ctx.restore();
    };

    drawBoiBox(56, "Boi Garantido", gPts, edicao.bois?.garantido?.tema, garImg, "#c8102e", "#f2b705");
    drawBoiBox(620, "Boi Caprichoso", cPts, edicao.bois?.caprichoso?.tema, capImg, "#1d4ed8", "#e2e8f0");

    if (edicao.margem_pontos != null) {
      ctx.fillStyle = "#d4d4d8";
      ctx.font = "600 19px 'Source Sans 3', sans-serif";
      ctx.fillText(`Diferença final: ${fmtScore(edicao.margem_pontos)} pt  ·  Bumbódromo de Parintins`, 56, 560);
    }

    drawEditorialFooter(ctx, c.width, c.height, "FESTIVAL DE PARINTINS");
    triggerDownload(c, `passarela_parintins_${edicao.ano}.png`);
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
