(() => {
  "use strict";

  function drawSunburst(ctx, cx, cy, r, wedges, c1, c2, alpha = 0.25) {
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
    const sw = 24;
    for (let x = 0; x < w; x += sw) {
      ctx.fillStyle = (Math.floor(x / sw) % 2 === 0) ? c1 : c2;
      ctx.fillRect(x, 0, sw, 12);
    }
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

  function drawKpiBox(ctx, x, y, w, h, label, value, accent) {
    ctx.fillStyle = "rgba(255,255,255,0.06)";
    ctx.strokeStyle = "rgba(255,255,255,0.14)";
    ctx.lineWidth = 1.5;
    ctx.beginPath();
    ctx.roundRect(x, y, w, h, 10);
    ctx.fill();
    ctx.stroke();

    ctx.fillStyle = accent;
    ctx.fillRect(x, y, w, 4);

    ctx.fillStyle = "#a1a1aa";
    ctx.font = "600 18px 'Source Sans 3', sans-serif";
    ctx.fillText(label.toUpperCase(), x + 18, y + 36);

    ctx.fillStyle = "#faf7f2";
    ctx.font = "800 44px 'Barlow Condensed', sans-serif";
    ctx.fillText(String(value), x + 18, y + 90);
  }

  function drawFooterBrand(ctx, w, h) {
    ctx.fillStyle = "rgba(255,255,255,0.08)";
    ctx.fillRect(0, h - 58, w, 58);
    ctx.fillStyle = "#faf7f2";
    ctx.font = "900 28px 'Playfair Display', serif";
    ctx.fillText("passarela.", 48, h - 20);
    ctx.fillStyle = "#d4d4d8";
    ctx.font = "500 18px 'Source Sans 3', sans-serif";
    ctx.fillText("passareladados.vercel.app · O carnaval carioca em números", 210, h - 21);
  }

  function downloadSchoolCard(sc) {
    if (!sc) return;
    const c = document.createElement("canvas");
    c.width = 1200;
    c.height = 675;
    const ctx = c.getContext("2d");

    const c1 = sc.theme?.primary || "#c8102e";
    const c2 = sc.theme?.secondary || "#ffffff";

    ctx.fillStyle = "#141414";
    ctx.fillRect(0, 0, c.width, c.height);
    drawSunburst(ctx, 1020, 260, 1200, 24, c1, c2, 0.24);
    drawRibbon(ctx, c.width, c1, c2);

    ctx.fillStyle = c1;
    ctx.fillRect(48, 56, 175, 32);
    ctx.fillStyle = "#ffffff";
    ctx.font = "700 16px 'Source Sans 3', sans-serif";
    ctx.fillText("ESCOLA DE SAMBA", 60, 78);

    ctx.fillStyle = "#faf7f2";
    ctx.font = "900 62px 'Playfair Display', serif";
    ctx.fillText(sc.name, 48, 162, 1080);

    ctx.fillStyle = "#d4d4d8";
    ctx.font = "500 24px 'Source Sans 3', sans-serif";
    ctx.fillText(`${sc.theme?.colorsLabel || ""} · ${sc.minYear}–${sc.maxYear}`, 48, 206);

    const kpis = [
      ["Títulos (GE)", `${sc.titlesGE}${sc.titles > sc.titlesGE ? ` (+${sc.titles - sc.titlesGE} Ac.)` : ""}`],
      ["Pódios Top 3", sc.podiums],
      ["Desfiles", sc.histCount],
      ["Score Médio", sc.avgScore != null ? sc.avgScore.toFixed(1).replace(".", ",") : "—"],
    ];
    kpis.forEach(([lbl, val], i) => {
      drawKpiBox(ctx, 48 + i * 282, 270, 262, 124, lbl, val, c1);
    });

    drawFooterBrand(ctx, c.width, c.height);
    triggerDownload(c, `passarela_${sc.slug || "escola"}.png`);
  }

  function downloadPersonCard(p, schoolTheme) {
    if (!p) return;
    const c = document.createElement("canvas");
    c.width = 1200;
    c.height = 675;
    const ctx = c.getContext("2d");

    const c1 = schoolTheme?.primary || "#0f766e";
    const c2 = schoolTheme?.secondary || "#ffffff";

    ctx.fillStyle = "#141414";
    ctx.fillRect(0, 0, c.width, c.height);
    drawSunburst(ctx, 1020, 260, 1200, 24, c1, c2, 0.24);
    drawRibbon(ctx, c.width, c1, c2);

    ctx.fillStyle = c1;
    ctx.fillRect(48, 56, 210, 32);
    ctx.fillStyle = "#ffffff";
    ctx.font = "700 16px 'Source Sans 3', sans-serif";
    ctx.fillText("INTEGRANTE · CARNAVAL RJ", 60, 78);

    ctx.fillStyle = "#faf7f2";
    ctx.font = "900 62px 'Playfair Display', serif";
    ctx.fillText(p.name, 48, 162, 1080);

    ctx.fillStyle = "#d4d4d8";
    ctx.font = "500 24px 'Source Sans 3', sans-serif";
    ctx.fillText(`${p.currentSchoolName || ""} · ${p.latestYear || ""}`, 48, 206);

    const kpis = [
      ["Títulos (GE)", p.titlesGE ?? p.titles ?? 0],
      ["Pódios Top 3", p.podiums ?? 0],
      ["Desfiles", p.histCount ?? 0],
      ["Delta WAR", p.avgDelta != null ? `${p.avgDelta >= 0 ? "+" : ""}${p.avgDelta.toFixed(1).replace(".", ",")}` : "—"],
    ];
    kpis.forEach(([lbl, val], i) => {
      drawKpiBox(ctx, 48 + i * 282, 270, 262, 124, lbl, val, c1);
    });

    drawFooterBrand(ctx, c.width, c.height);
    const slug = (p.name || "integrante").toLowerCase().replace(/[^a-z0-9]+/g, "-");
    triggerDownload(c, `passarela_${slug}.png`);
  }

  function downloadCompareCard(a, b, h2h) {
    if (!a || !b) return;
    const c = document.createElement("canvas");
    c.width = 1200;
    c.height = 675;
    const ctx = c.getContext("2d");

    ctx.fillStyle = "#141414";
    ctx.fillRect(0, 0, c.width, c.height);
    drawSunburst(ctx, 220, 320, 620, 18, a.color, "#ffffff", 0.2);
    drawSunburst(ctx, 980, 320, 620, 18, b.color, "#ffffff", 0.2);
    drawRibbon(ctx, c.width, a.color, b.color);

    ctx.fillStyle = "#f2b705";
    ctx.font = "700 20px 'Source Sans 3', sans-serif";
    ctx.textAlign = "center";
    ctx.fillText("CONFRONTO DIRETO · CARA A CARA", 600, 74);

    ctx.fillStyle = "#faf7f2";
    ctx.font = "900 46px 'Playfair Display', serif";
    ctx.textAlign = "left";
    ctx.fillText(a.name, 48, 152, 470);
    ctx.textAlign = "right";
    ctx.fillText(b.name, 1152, 152, 470);

    ctx.textAlign = "center";
    ctx.fillStyle = "#f2b705";
    ctx.font = "800 84px 'Barlow Condensed', sans-serif";
    ctx.fillText(`${h2h.winsA}  ×  ${h2h.winsB}`, 600, 290);
    ctx.fillStyle = "#d4d4d8";
    ctx.font = "500 20px 'Source Sans 3', sans-serif";
    ctx.fillText(`${h2h.total} anos na mesma divisão`, 600, 330);

    ctx.textAlign = "left";
    drawKpiBox(ctx, 48, 390, 260, 120, `Títulos GE (${a.name.slice(0, 14)})`, a.titlesGE, a.color);
    drawKpiBox(ctx, 328, 390, 250, 120, "Score Médio", a.avgScore != null ? a.avgScore.toFixed(1).replace(".", ",") : "—", a.color);
    drawKpiBox(ctx, 622, 390, 250, 120, "Score Médio", b.avgScore != null ? b.avgScore.toFixed(1).replace(".", ",") : "—", b.color);
    drawKpiBox(ctx, 892, 390, 260, 120, `Títulos GE (${b.name.slice(0, 14)})`, b.titlesGE, b.color);

    drawFooterBrand(ctx, c.width, c.height);
    triggerDownload(c, `passarela_comparacao_${a.id}_vs_${b.id}.png`);
  }

  function downloadRankingCard(title, subtitle, rows) {
    const c = document.createElement("canvas");
    c.width = 1200;
    c.height = 675;
    const ctx = c.getContext("2d");

    ctx.fillStyle = "#141414";
    ctx.fillRect(0, 0, c.width, c.height);
    drawSunburst(ctx, 1050, 280, 1100, 22, "#a16207", "#f2b705", 0.16);
    drawRibbon(ctx, c.width, "#f2b705", "#141414");

    ctx.fillStyle = "#f2b705";
    ctx.font = "700 18px 'Source Sans 3', sans-serif";
    ctx.fillText("RANKING HISTÓRICO", 48, 66);

    ctx.fillStyle = "#faf7f2";
    ctx.font = "900 44px 'Playfair Display', serif";
    ctx.fillText(title, 48, 120, 1100);
    ctx.fillStyle = "#d4d4d8";
    ctx.font = "500 22px 'Source Sans 3', sans-serif";
    ctx.fillText(subtitle, 48, 158, 1100);

    const top5 = (rows || []).slice(0, 5);
    top5.forEach((r, idx) => {
      const y = 200 + idx * 78;
      ctx.fillStyle = idx === 0 ? "rgba(242,183,5,0.16)" : "rgba(255,255,255,0.05)";
      ctx.fillRect(48, y, 1104, 64);
      ctx.fillStyle = "#f2b705";
      ctx.font = "800 30px 'Barlow Condensed', sans-serif";
      ctx.fillText(`${idx + 1}º`, 68, y + 42);
      ctx.fillStyle = "#faf7f2";
      ctx.font = "700 26px 'Source Sans 3', sans-serif";
      ctx.fillText(r.name, 130, y + 41, 640);
      ctx.fillStyle = "#d4d4d8";
      ctx.font = "600 22px 'Source Sans 3', sans-serif";
      ctx.textAlign = "right";
      ctx.fillText(`${r.titles} títulos · ${r.podiums} pódios · ${r.parades} desfiles`, 1126, y + 41);
      ctx.textAlign = "left";
    });

    drawFooterBrand(ctx, c.width, c.height);
    triggerDownload(c, "passarela_ranking.png");
  }

  function downloadMythCard(myth) {
    if (!myth) return;
    const c = document.createElement("canvas");
    c.width = 1200;
    c.height = 675;
    const ctx = c.getContext("2d");

    const colorMap = {
      true: "#0e7c53",
      mixed: "#b45309",
      false: "#c8102e",
    };
    const accent = colorMap[myth.verdictType] || "#9f1239";

    ctx.fillStyle = "#141414";
    ctx.fillRect(0, 0, c.width, c.height);
    drawSunburst(ctx, 1060, 260, 1200, 24, accent, "#ffffff", 0.22);
    drawRibbon(ctx, c.width, accent, "#faf7f2");

    ctx.fillStyle = accent;
    ctx.fillRect(48, 56, 270, 34);
    ctx.fillStyle = "#ffffff";
    ctx.font = "700 16px 'Source Sans 3', sans-serif";
    ctx.fillText(String(myth.verdictLabel || "FACT-CHECK").toUpperCase(), 62, 79);

    ctx.fillStyle = "#d4d4d8";
    ctx.font = "600 19px 'Source Sans 3', sans-serif";
    ctx.fillText(`MITOS DA SAPUCAÍ · ${myth.periodLabel || "ERA SAMBÓDROMO"}`, 338, 79);

    ctx.fillStyle = "#faf7f2";
    ctx.font = "900 44px 'Playfair Display', serif";
    ctx.fillText(myth.title || "", 48, 152, 1100);

    ctx.fillStyle = "#d4d4d8";
    ctx.font = "500 23px 'Source Sans 3', sans-serif";
    ctx.fillText(myth.summary || "", 48, 198, 1100);

    const kpis = (myth.kpis || []).slice(0, 3);
    const boxW = kpis.length === 2 ? 536 : 352;
    const stepX = kpis.length === 2 ? 568 : 376;
    kpis.forEach(([lbl, val], i) => {
      drawKpiBox(ctx, 48 + i * stepX, 270, boxW, 134, lbl, val, accent);
    });

    ctx.fillStyle = "#a1a1aa";
    ctx.font = "500 18px 'Source Sans 3', sans-serif";
    ctx.fillText(`Base: ${myth.sampleText || "Grupo Especial"}`, 48, 460);

    drawFooterBrand(ctx, c.width, c.height);
    const slug = (myth.id || "mito").toLowerCase().replace(/[^a-z0-9]+/g, "-");
    triggerDownload(c, `passarela_mito_${slug}.png`);
  }

  window.SAMBAS_SHARECARD = {
    downloadSchoolCard,
    downloadPersonCard,
    downloadCompareCard,
    downloadRankingCard,
    downloadMythCard,
  };
})();
