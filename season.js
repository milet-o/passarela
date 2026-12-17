(() => {
  "use strict";

  const QUESITOS = [
    { key: "bateria", label: "Bat." },
    { key: "samba", label: "Samba" },
    { key: "enredo", label: "Enredo" },
    { key: "harmonia", label: "Harm." },
    { key: "evolucao", label: "Evol." },
    { key: "alegorias", label: "Aleg." },
    { key: "fantasias", label: "Fant." },
    { key: "comissao", label: "Com." },
    { key: "mspb", label: "MS/PB" },
  ];

  const ICONIC_YEARS = [2026, 2025, 2024, 2020, 2019, 2017, 2010, 2009, 1998, 1989, 1984];

  const GROUP_ORDER = [
    "Grupo Especial",
    "Série Ouro",
    "Série A / Acesso",
    "Série Prata",
    "Série Bronze",
    "Grupos D / E / Avaliação",
  ];

  const state = {
    year: 2026,
    grupo: "Grupo Especial",
  };

  function esc(str) {
    return String(str == null ? "" : str)
      .replace(/&/g, "&amp;")
      .replace(/</g, "&lt;")
      .replace(/>/g, "&gt;")
      .replace(/"/g, "&quot;");
  }

  function openSeason(year, grupo = "", opts = {}) {
    const y = Number(year) || 2026;
    state.year = Math.max(1932, Math.min(2026, y));
    state.grupo = grupo || "";
    window.SAMBAS_APP?.switchTab("season", { skipUrlSync: true });
    if (!opts.skipUrlSync && window.SAMBAS_ROUTER?.syncPath) {
      window.SAMBAS_ROUTER.syncPath(`/ano/${state.year}`, {
        replace: Boolean(opts.replace),
        title: `Carnaval ${state.year} · Apuração & Enredos · passarela.`,
        desc: `Classificação completa, notas por quesito, enredos e fichas técnicas do Carnaval Carioca de ${state.year}.`,
      });
    }
    window.scrollTo({ top: 0, behavior: "smooth" });
  }

  function renderTab() {
    const container = document.getElementById("tab-season");
    if (!container) return;
    const sambas = window.SAMBAS_DB?.sambas || [];
    const prof = window.SAMBAS_PROFILES;
    const allYears = Array.from(new Set(sambas.map((s) => Number(s.year)).filter((y) => y >= 1932 && y <= 2026))).sort((a, b) => b - a);
    if (!allYears.includes(state.year) && allYears.length) {
      state.year = allYears[0];
    }

    const yearRows = sambas.filter((s) => Number(s.year) === state.year);
    const gruposPresent = Array.from(new Set(yearRows.map((s) => s.grupo).filter(Boolean))).sort((a, b) => {
      const ia = GROUP_ORDER.indexOf(a);
      const ib = GROUP_ORDER.indexOf(b);
      return (ia === -1 ? 99 : ia) - (ib === -1 ? 99 : ib);
    });

    if (!state.grupo || !gruposPresent.includes(state.grupo)) {
      state.grupo = gruposPresent[0] || "Grupo Especial";
    }

    const rows = yearRows
      .filter((s) => s.grupo === state.grupo)
      .slice()
      .sort((a, b) => {
        if (a.is_campea !== b.is_campea) return a.is_campea ? -1 : 1;
        const pa = a.posicao != null ? Number(a.posicao) : 999;
        const pb = b.posicao != null ? Number(b.posicao) : 999;
        return pa - pb || a.school.localeCompare(b.school, "pt-BR");
      });

    const hasNotas = rows.some((r) => r.notas_quesitos && Object.keys(r.notas_quesitos).length > 0);
    const champs = rows.filter((r) => r.is_campea);

    const standingsHtml = !rows.length
      ? '<p class="empty-cell">Sem desfiles registrados para esta divisão neste ano.</p>'
      : `<div class="table-scroll">
          <table class="freq-table">
            <thead>
              <tr>
                <th class="col-rank">Pos.</th>
                <th>Escola</th>
                <th>Enredo</th>
                <th class="col-num">Pontos</th>
                <th>Carnavalesco</th>
                <th>Intérprete</th>
                <th class="col-num">Áudio</th>
              </tr>
            </thead>
            <tbody>
              ${rows.map((r) => {
                const posLbl = r.is_campea ? `<span class="badge badge-champea">${r.posicao || 1}º ★</span>` : (r.posicao != null ? `<span class="badge ${r.is_podio ? "badge-podio" : "badge-grupo"}">${r.posicao}º</span>` : "—");
                const pts = r.pontos != null ? Number(r.pontos).toFixed(1).replace(".", ",") : "—";
                return `<tr>
                  <td class="col-rank">${posLbl}</td>
                  <td>${prof?.makeSchoolChip ? prof.makeSchoolChip(r.school_slug, r.school) : esc(r.school)}</td>
                  <td>${r.enredo ? `<button type="button" class="btn-link" data-open-enredo="${esc(r.id)}">${esc(r.enredo)}</button>` : "—"}</td>
                  <td class="col-num"><strong>${pts}</strong></td>
                  <td>${r.carnavalesco ? (prof?.makePersonChipsFromRaw ? prof.makePersonChipsFromRaw(r.carnavalesco) : esc(r.carnavalesco)) : "—"}</td>
                  <td>${r.interprete ? (prof?.makePersonChipsFromRaw ? prof.makePersonChipsFromRaw(r.interprete) : esc(r.interprete)) : "—"}</td>
                  <td class="col-num">${r.audio_url ? `<button type="button" class="btn-secondary btn-sm" data-play-samba="${esc(r.id)}" title="Ouvir samba">▶</button>` : "—"}</td>
                </tr>`;
              }).join("")}
            </tbody>
          </table>
        </div>`;

    let quesitosHtml = "";
    if (hasNotas) {
      const activeQs = QUESITOS.filter((q) => rows.some((r) => r.notas_quesitos && r.notas_quesitos[q.key] != null));
      if (activeQs.length) {
        const qRows = rows.map((r) => {
          const nq = r.notas_quesitos || {};
          const cells = activeQs.map((q) => {
            const v = nq[q.key];
            if (v == null) return '<td class="col-num">—</td>';
            const num = Number(v);
            const cls = num >= 9.99 ? "q-max" : num < 9.7 ? "q-low" : "";
            return `<td class="col-num ${cls}">${num.toFixed(2).replace(".", ",")}</td>`;
          }).join("");
          return `<tr>
            <td class="col-rank">${r.posicao != null ? `${r.posicao}º` : "—"}</td>
            <td><strong>${esc(r.school)}</strong></td>
            ${cells}
          </tr>`;
        }).join("");
        quesitosHtml = `
          <article class="data-panel" style="margin-top:18px;">
            <header class="panel-header">
              <div>
                <h2>Mapa de Notas por Quesito · ${esc(state.grupo)} (${state.year})</h2>
                <p class="panel-desc">Notas oficiais apuradas por quesito (verde = nota máxima / 10,0).</p>
              </div>
            </header>
            <div class="table-scroll">
              <table class="freq-table season-quesitos-table">
                <thead>
                  <tr>
                    <th class="col-rank">#</th>
                    <th>Escola</th>
                    ${activeQs.map((q) => `<th class="col-num">${q.label}</th>`).join("")}
                  </tr>
                </thead>
                <tbody>${qRows}</tbody>
              </table>
            </div>
          </article>
        `;
      }
    }

    container.innerHTML = `
      <article class="data-panel pad-panel" style="margin-bottom:16px;">
        <header class="panel-header" style="margin-bottom:12px;">
          <div>
            <h1>Carnaval ${state.year} · Apuração &amp; Enredos</h1>
            <p class="panel-desc">${champs.length ? `Campeã (${esc(state.grupo)}): <strong>${champs.map((c) => esc(c.school)).join(" &amp; ")}</strong> · ` : ""}${rows.length} desfile(s) nesta divisão (${yearRows.length} no ano).</p>
          </div>
          <div style="display:flex;gap:8px;align-items:center;flex-wrap:wrap;">
            <select id="seasonYearSelect" class="compact-search" aria-label="Selecionar ano">
              ${allYears.map((y) => `<option value="${y}" ${y === state.year ? "selected" : ""}>Carnaval ${y}</option>`).join("")}
            </select>
            <button type="button" class="btn-secondary btn-sm btn-copy-link" data-copy-link="/ano/${state.year}">Copiar link</button>
          </div>
        </header>

        <div class="rk-period-pills" style="margin-bottom:12px;">
          ${ICONIC_YEARS.map((y) => `<button type="button" class="rk-period-pill ${y === state.year ? "active" : ""}" data-season-yr="${y}">${y}</button>`).join("")}
        </div>

        <div class="sub-tabs" role="tablist">
          ${gruposPresent.map((g) => `<button type="button" class="sub-tab ${g === state.grupo ? "active" : ""}" data-season-grupo="${esc(g)}">${esc(g)}</button>`).join("")}
        </div>
      </article>

      <article class="data-panel">
        <header class="panel-header">
          <div>
            <h2>Classificação Oficial · ${esc(state.grupo)} (${state.year})</h2>
            <p class="panel-desc">Clique em qualquer escola, enredo ou integrante para abrir o dossiê completo.</p>
          </div>
        </header>
        ${standingsHtml}
      </article>

      ${quesitosHtml}
    `;

    container.querySelector("#seasonYearSelect")?.addEventListener("change", (e) => {
      openSeason(Number(e.target.value), state.grupo);
    });
    container.querySelectorAll("[data-season-yr]").forEach((b) => {
      b.addEventListener("click", () => openSeason(Number(b.dataset.seasonYr), state.grupo));
    });
    container.querySelectorAll("[data-season-grupo]").forEach((b) => {
      b.addEventListener("click", () => {
        state.grupo = b.dataset.seasonGrupo;
        renderTab();
      });
    });
  }

  document.addEventListener("click", (e) => {
    const btn = e.target.closest("[data-open-season]");
    if (!btn) return;
    e.preventDefault();
    e.stopPropagation();
    openSeason(Number(btn.dataset.openSeason), btn.dataset.openSeasonGrupo || "");
  });

  window.SAMBAS_SEASON = {
    openSeason,
    renderTab,
  };
})();
