(() => {
  "use strict";

  const state = {
    loading: false,
    loaded: false,
    error: "",
    reports: [],
    statusFilter: "aberto", // all | aberto | resolvido | ignorado
    kindFilter: "all", // all | bugs | sugestoes
  };

  function esc(str) {
    return String(str == null ? "" : str)
      .replace(/&/g, "&amp;")
      .replace(/</g, "&lt;")
      .replace(/>/g, "&gt;")
      .replace(/"/g, "&quot;");
  }

  function fmtDate(iso) {
    if (!iso) return "—";
    try {
      return new Date(iso).toLocaleString("pt-BR", { dateStyle: "short", timeStyle: "short" });
    } catch {
      return iso;
    }
  }

  async function loadReports(force = false) {
    if (state.loading) return;
    if (state.loaded && !force) return;
    state.loading = true;
    state.error = "";
    renderTab(false);
    try {
      const res = await fetch("/api/reports", { cache: "no-store" });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || `HTTP ${res.status}`);
      state.reports = Array.isArray(data.reports) ? data.reports : [];
      state.loaded = true;
    } catch (err) {
      state.error = err.message || "Erro ao carregar relatos.";
    } finally {
      state.loading = false;
      renderTab(false);
    }
  }

  async function updateStatus(id, status) {
    try {
      const res = await fetch("/api/reports", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ id, status }),
      });
      if (!res.ok) return;
      const item = state.reports.find((r) => r.id === id);
      if (item) item.status = status;
      renderTab(false);
    } catch (_) {}
  }

  async function deleteReport(id) {
    try {
      const res = await fetch("/api/reports", {
        method: "DELETE",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ id }),
      });
      if (!res.ok) return;
      state.reports = state.reports.filter((r) => r.id !== id);
      renderTab(false);
    } catch (_) {}
  }

  function getFiltered() {
    return state.reports.filter((r) => {
      if (state.statusFilter !== "all" && r.status !== state.statusFilter) return false;
      if (state.kindFilter === "sugestoes" && !String(r.kind || "").toLowerCase().includes("sugest")) return false;
      if (state.kindFilter === "bugs" && String(r.kind || "").toLowerCase().includes("sugest")) return false;
      return true;
    });
  }

  function renderTab(triggerFetch = true) {
    const container = document.getElementById("tab-bugs");
    if (!container) return;

    if (triggerFetch && !state.loaded && !state.loading) {
      loadReports(false);
    }

    const counts = {
      all: state.reports.length,
      aberto: state.reports.filter((r) => r.status === "aberto").length,
      resolvido: state.reports.filter((r) => r.status === "resolvido").length,
      ignorado: state.reports.filter((r) => r.status === "ignorado").length,
    };
    const filtered = getFiltered();

    const cardsHtml = state.loading && !state.loaded
      ? '<p class="empty-cell">Carregando relatos da caixa de entrada…</p>'
      : state.error
        ? `<p class="empty-cell" style="color:var(--crimson);">${esc(state.error)}</p>`
        : !filtered.length
          ? '<p class="empty-cell">Nenhum relato encontrado neste filtro.</p>'
          : filtered.map((r) => {
              const isOpen = r.status === "aberto";
              const isDone = r.status === "resolvido";
              const badgeCls = isOpen ? "badge-champea" : isDone ? "badge-podio" : "badge-grupo";
              const safeUrl = r.page && r.page.startsWith("/") ? r.page : "/";
              return `
                <article class="data-panel pad-panel" style="margin-bottom:12px;border-left:4px solid ${isOpen ? "var(--crimson)" : isDone ? "var(--forest)" : "var(--ink-faint)"};">
                  <div style="display:flex;justify-content:space-between;align-items:flex-start;gap:10px;flex-wrap:wrap;">
                    <div>
                      <span class="badge ${badgeCls}">${esc(r.status.toUpperCase())}</span>
                      <span class="badge badge-grupo">${esc(r.kind || "Erro")}</span>
                      <span class="badge badge-grupo">${esc(r.category || "Geral")}</span>
                      <strong style="margin-left:6px;">${esc(r.subject || "Passarela Dados")}</strong>
                    </div>
                    <span class="pct-sub" style="margin-left:0;">${esc(fmtDate(r.created_at))}</span>
                  </div>
                  <p style="margin:10px 0 8px;white-space:pre-wrap;line-height:1.45;">${esc(r.details)}</p>
                  <div style="display:flex;justify-content:space-between;align-items:center;gap:10px;flex-wrap:wrap;font-size:0.84rem;color:var(--ink-muted);">
                    <div>
                      Página: <a href="${esc(safeUrl)}" target="_blank" rel="noopener noreferrer">${esc(safeUrl)}</a>
                      ${r.source ? ` · Fonte: <a href="${esc(r.source)}" target="_blank" rel="noopener noreferrer">${esc(r.source)}</a>` : ""}
                      ${r.contact ? ` · Contato: <strong>${esc(r.contact)}</strong>` : ""}
                    </div>
                    <div style="display:flex;gap:6px;flex-wrap:wrap;">
                      ${!isDone ? `<button type="button" class="btn-primary btn-sm" data-bug-status="resolvido" data-bug-id="${esc(r.id)}">Marcar resolvido</button>` : ""}
                      ${!isOpen ? `<button type="button" class="btn-secondary btn-sm" data-bug-status="aberto" data-bug-id="${esc(r.id)}">Reabrir</button>` : ""}
                      ${r.status !== "ignorado" ? `<button type="button" class="btn-secondary btn-sm" data-bug-status="ignorado" data-bug-id="${esc(r.id)}">Ignorar</button>` : ""}
                      <button type="button" class="btn-secondary btn-sm" data-bug-delete="${esc(r.id)}" style="color:var(--crimson);">Excluir</button>
                    </div>
                  </div>
                </article>
              `;
            }).join("");

    container.innerHTML = `
      <header class="panel-header" style="margin-bottom:14px;">
        <div>
          <h1>Caixa Privada · Bugs &amp; Sugestões</h1>
          <p class="panel-desc">Rota oculta (não listada na navegação nem indexada no Google) com relatos enviados pelo site.</p>
        </div>
        <div style="display:flex;gap:8px;flex-wrap:wrap;">
          <button type="button" id="btnBugsRefresh" class="btn-secondary btn-sm">Atualizar</button>
        </div>
      </header>

      <div style="display:flex;justify-content:space-between;align-items:center;gap:10px;flex-wrap:wrap;margin-bottom:16px;">
        <div class="sub-tabs" role="tablist">
          <button type="button" class="sub-tab ${state.statusFilter === "aberto" ? "active" : ""}" data-bug-st-filter="aberto">Abertos (${counts.aberto})</button>
          <button type="button" class="sub-tab ${state.statusFilter === "resolvido" ? "active" : ""}" data-bug-st-filter="resolvido">Resolvidos (${counts.resolvido})</button>
          <button type="button" class="sub-tab ${state.statusFilter === "ignorado" ? "active" : ""}" data-bug-st-filter="ignorado">Ignorados (${counts.ignorado})</button>
          <button type="button" class="sub-tab ${state.statusFilter === "all" ? "active" : ""}" data-bug-st-filter="all">Todos (${counts.all})</button>
        </div>
        <div class="sub-tabs" role="tablist">
          <button type="button" class="sub-tab ${state.kindFilter === "all" ? "active" : ""}" data-bug-kind-filter="all">Tudo</button>
          <button type="button" class="sub-tab ${state.kindFilter === "bugs" ? "active" : ""}" data-bug-kind-filter="bugs">Erros &amp; Bugs</button>
          <button type="button" class="sub-tab ${state.kindFilter === "sugestoes" ? "active" : ""}" data-bug-kind-filter="sugestoes">Sugestões</button>
        </div>
      </div>

      <div>${cardsHtml}</div>
    `;

    container.querySelector("#btnBugsRefresh")?.addEventListener("click", () => loadReports(true));
    container.querySelectorAll("[data-bug-st-filter]").forEach((btn) => {
      btn.addEventListener("click", () => {
        state.statusFilter = btn.dataset.bugStFilter;
        renderTab(false);
      });
    });
    container.querySelectorAll("[data-bug-kind-filter]").forEach((btn) => {
      btn.addEventListener("click", () => {
        state.kindFilter = btn.dataset.bugKindFilter;
        renderTab(false);
      });
    });
    container.querySelectorAll("[data-bug-status]").forEach((btn) => {
      btn.addEventListener("click", () => updateStatus(btn.dataset.bugId, btn.dataset.bugStatus));
    });
    container.querySelectorAll("[data-bug-delete]").forEach((btn) => {
      btn.addEventListener("click", () => deleteReport(btn.dataset.bugDelete));
    });
  }

  window.SAMBAS_BUGS = { renderTab, loadReports };
})();
