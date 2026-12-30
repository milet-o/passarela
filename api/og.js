const fs = require("fs");
const path = require("path");

const SITE_ORIGIN = "https://passareladados.vercel.app";
const DEFAULT_IMAGE = `${SITE_ORIGIN}/assets/og-passarela.jpg?v=20261229`;

let cache = null;
function loadData() {
  if (cache) return cache;
  const root = process.cwd();
  let photos = {};
  let forecastSchools = {};
  try {
    photos = JSON.parse(fs.readFileSync(path.join(root, "data", "person_photos.json"), "utf8"));
  } catch (_) {}
  try {
    const fc = JSON.parse(fs.readFileSync(path.join(root, "data", "forecast_2027.json"), "utf8"));
    for (const s of fc.schools || []) {
      if (s.school_slug) forecastSchools[s.school_slug] = s;
    }
  } catch (_) {}
  cache = { photos, forecastSchools };
  return cache;
}

function escapeHtml(s) {
  return String(s || "")
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;");
}

function titleCaseSlug(slug) {
  const minor = new Set(["da", "de", "do", "das", "dos", "e", "em", "no", "na"]);
  return String(slug || "")
    .split("-")
    .filter(Boolean)
    .map((w, i) => (i > 0 && minor.has(w) ? w : w.charAt(0).toUpperCase() + w.slice(1)))
    .join(" ");
}

const STATIC_META = {
  "/": {
    title: "passarela. · O carnaval carioca em números, palavras e previsão",
    desc: "Acervo de 2.833 sambas (1932–2027), dossiês de enredos, perfis de escolas e integrantes, rankings históricos e previsão 2027.",
  },
  "/previsao-2027": {
    title: "Previsão 2027 · passarela.",
    desc: "Projeções estatísticas de Monte Carlo (Weighted Ridge V2 e Plackett-Luce) para o Grupo Especial de 2027.",
  },
  "/simulador": {
    title: "Simulador 2027 · passarela.",
    desc: "Simule cenários de crítica, ordem de desfile e barracão para o Carnaval de 2027.",
  },
  "/enredos": {
    title: "Enredos (1932–2027) · passarela.",
    desc: "Classificação temática auditada de 2.845 enredos do carnaval carioca com gráficos por década e filtros.",
  },
  "/rankings": {
    title: "Rankings Históricos · passarela.",
    desc: "Rankings filtráveis de intérpretes, carnavalescos, mestres de bateria, casais e escolas com evolução temporal (1932–2026).",
  },
  "/apuracoes": {
    title: "Apuração & Temporadas · passarela.",
    desc: "Classificação oficial, leitura dos envelopes, raio-X dos quesitos e mercado de barracão.",
  },
  "/quesitos": {
    title: "Raio-X dos Quesitos · passarela.",
    desc: "Quais quesitos mais decidem o Carnaval, evolução das notas por década e mural de gabaritos históricos.",
  },
  "/mercado": {
    title: "Mercado de Barracão · passarela.",
    desc: "Dança das cadeiras de carnavalescos, intérpretes, mestres de bateria e casais de MS/PB entre temporadas.",
  },
  "/mitos": {
    title: "Mitos da Sapucaí · passarela.",
    desc: "Fact-check estatístico dos maiores dogmas do carnaval carioca com base em dados históricos (1932–2026).",
  },
  "/guia-2027": {
    title: "Guia das 3 Noites 2027 · passarela.",
    desc: "Ordem oficial, enredos, fichas técnicas e previsão das 12 escolas do Grupo Especial 2027.",
  },
  "/palpite-2027": {
    title: "Monte seu Palpite 2027 · passarela.",
    desc: "Ordene as 12 escolas do Grupo Especial 2027, compare com o modelo e baixe seu card PNG.",
  },
  "/perfis": {
    title: "Perfis de Escolas & Integrantes · passarela.",
    desc: "Histórico, notas por quesito, fichas técnicas e elencos de escolas de samba e profissionais do carnaval carioca.",
  },
  "/palavras": {
    title: "Palavras & Letras · passarela.",
    desc: "Frequência lexical, ranking Bayesiano de palavras pé-quente, décadas e acervo completo de letras (1932–2026).",
  },
  "/metodologia": {
    title: "Metodologia · passarela.",
    desc: "Regras de coleta, classificação temática, suavização Bayesiana e validação do modelo de previsão.",
  },
  "/sp": {
    title: "passarela. SP · O carnaval paulistano em números, letras e apurações",
    desc: "Acervo de 5.101 desfiles (1949–2027), 212 escolas de samba, 254 mapas oficiais de notas e classificação temática de São Paulo.",
  },
  "/sp/enredos": {
    title: "Enredos de São Paulo (1949–2027) · passarela.",
    desc: "Classificação temática dos 5.101 enredos do carnaval paulistano em 9 categorias e dupla camada religiosa.",
  },
  "/sp/rankings": {
    title: "Rankings Históricos de SP · passarela.",
    desc: "Rankings filtráveis de escolas, carnavalescos, intérpretes e mestres de bateria do carnaval paulistano (1949–2026).",
  },
  "/sp/apuracoes": {
    title: "Apurações & Temporadas de SP · passarela.",
    desc: "Classificação oficial, notas por quesito e prêmios da crítica do carnaval paulistano (1949–2026).",
  },
  "/sp/mitos": {
    title: "Mitos do Anhembi · passarela.",
    desc: "Fact-check estatístico dos maiores dogmas do carnaval de São Paulo com base em dados históricos.",
  },
  "/sp/perfis": {
    title: "Perfis de Escolas & Integrantes de SP · passarela.",
    desc: "Histórico, pavilhões, notas e elencos das escolas de samba de São Paulo (1949–2027).",
  },
  "/sp/palavras": {
    title: "Palavras & Letras de SP · passarela.",
    desc: "Frequência lexical e acervo de letras do carnaval paulistano (1949–2026).",
  },
  "/sp/metodologia": {
    title: "Metodologia SP · passarela.",
    desc: "Fontes SASP, mapas de notas, auditoria e classificação temática da base paulistana.",
  },
  "/parintins": {
    title: "passarela. Parintins · O Festival de Parintins em números, toadas e 21 itens",
    desc: "Placar histórico Garantido × Caprichoso (1966–2026), apuração completa dos 21 itens, 1.274 toadas e elenco.",
  },
  "/parintins/apuracoes": {
    title: "Apurações & 21 Itens · Parintins · passarela.",
    desc: "Notas oficiais por noite e matriz dos 21 itens do Festival Folclórico de Parintins.",
  },
  "/parintins/elenco": {
    title: "Elenco & Itens Individuais · Parintins · passarela.",
    desc: "Histórico de levantadores, cunhã-porangas, pajés, sinhazinhas, amos e apresentadores de Garantido e Caprichoso.",
  },
  "/parintins/toadas": {
    title: "Toadas & Léxico Amazônico · Parintins · passarela.",
    desc: "1.274 toadas catalogadas de Boi Garantido e Boi Caprichoso com análise de campos semânticos amazônicos.",
  },
  "/parintins/temas": {
    title: "Temas Históricos · Parintins · passarela.",
    desc: "Evolução dos temas oficiais de Garantido e Caprichoso no Bumbódromo (1966–2026).",
  },
  "/parintins/mitos": {
    title: "Mitos do Bumbódromo · Parintins · passarela.",
    desc: "Fact-check estatístico das disputas entre Garantido e Caprichoso no Festival de Parintins.",
  },
  "/parintins/metodologia": {
    title: "Metodologia Parintins · passarela.",
    desc: "Fontes, granularidade das notas e auditoria do acervo de Parintins.",
  },
};

module.exports = async function handler(req, res) {
  const rawPath = String(req.query.path || "/").split("?")[0];
  const normPath = rawPath.startsWith("/") ? rawPath : `/${rawPath}`;
  const cleanPath = normPath !== "/" && normPath.endsWith("/") ? normPath.slice(0, -1) : normPath;

  const { photos, forecastSchools } = loadData();

  let title = STATIC_META["/"].title;
  let desc = STATIC_META["/"].desc;
  let image = DEFAULT_IMAGE;

  if (STATIC_META[cleanPath]) {
    title = STATIC_META[cleanPath].title;
    desc = STATIC_META[cleanPath].desc;
  } else if (cleanPath.startsWith("/sp/escola/")) {
    const slug = cleanPath.slice("/sp/escola/".length).split("/")[0];
    const displayName = titleCaseSlug(slug);
    title = `${displayName} · Perfil & Histórico (SP) · passarela.`;
    desc = `Títulos, notas por quesito, enredos e histórico de ${displayName} no Carnaval Paulistano.`;
  } else if (cleanPath.startsWith("/sp/ano/")) {
    const yr = cleanPath.split("/").pop();
    title = `Carnaval de SP ${yr} · Apuração & Enredos · passarela.`;
    desc = `Classificação oficial, notas por quesito e enredos do Carnaval Paulistano de ${yr}.`;
  } else if (cleanPath.startsWith("/sp/enredo/")) {
    const slug = cleanPath.slice("/sp/enredo/".length).split("/")[0];
    const m = slug.match(/^(.+?)-(\d{4})(?:-(.+))?$/);
    if (m) {
      const schoolName = titleCaseSlug(m[1]);
      const yr = m[2];
      const enrTitle = m[3] ? titleCaseSlug(m[3]) : `Enredo ${yr}`;
      title = `${enrTitle} (${schoolName} SP ${yr}) · passarela.`;
      desc = `Letra, classificação temática e histórico de ${enrTitle} (${schoolName}, Carnaval Paulistano ${yr}).`;
    }
  } else if (cleanPath.startsWith("/sp/integrante/") || cleanPath.startsWith("/sp/pessoa/")) {
    const slug = cleanPath.replace(/^\/sp\/(?:integrante|pessoa)\//, "").split("/")[0];
    const displayName = titleCaseSlug(slug);
    title = `${displayName} · Perfil SP no passarela.`;
    desc = `Histórico de desfiles, títulos e passagens por escolas de São Paulo de ${displayName}.`;
  } else if (cleanPath.startsWith("/integrante/") || cleanPath.startsWith("/pessoa/")) {
    const slug = cleanPath.replace(/^\/(?:integrante|pessoa)\//, "").split("/")[0];
    const key = slug.replace(/-/g, " ").toLowerCase().trim();
    const norm = (s) =>
      String(s || "")
        .normalize("NFD")
        .replace(/[\u0300-\u036f]/g, "")
        .toLowerCase()
        .replace(/[^a-z0-9]+/g, " ")
        .trim();
    const keyNorm = norm(key);
    let pInfo = photos[key];
    if (!pInfo) {
      for (const [k, v] of Object.entries(photos)) {
        if (norm(k) === keyNorm) {
          pInfo = v;
          break;
        }
      }
    }
    const displayName = pInfo?.name || titleCaseSlug(slug);
    title = `${displayName} · Perfil no passarela.`;
    desc = `Histórico de desfiles, títulos no Grupo Especial, passagens por escolas e desempenho por quesito de ${displayName}.`;
    if (pInfo?.url) {
      image = `${SITE_ORIGIN}/${pInfo.url}`;
    }
  } else if (cleanPath.startsWith("/escola/")) {
    const slug = cleanPath.slice("/escola/".length).split("/")[0];
    const fc = forecastSchools[slug];
    const displayName = fc?.school || titleCaseSlug(slug);
    title = `${displayName} · Perfil & Histórico · passarela.`;
    desc = `Títulos, notas por quesito, enredos, elenco histórico e projeção 2027 de ${displayName}.`;
  } else if (cleanPath.startsWith("/ano/") || cleanPath.startsWith("/carnaval/")) {
    const yr = cleanPath.split("/").pop();
    title = `Carnaval ${yr} · Apuração & Enredos · passarela.`;
    desc = `Classificação oficial, notas por quesito, enredos e fichas técnicas do Carnaval Carioca de ${yr}.`;
  } else if (cleanPath.startsWith("/comparar")) {
    title = "Comparador Cara a Cara · passarela.";
    desc = "Compare escolas de samba e integrantes lado a lado com confronto direto, títulos e médias por quesito.";
  } else if (cleanPath.startsWith("/enredo/")) {
    const slug = cleanPath.slice("/enredo/".length).split("/")[0];
    const m = slug.match(/^(.+?)-(\d{4})(?:-(.+))?$/);
    if (m) {
      const schoolSlug = m[1];
      const yr = m[2];
      const fc = yr === "2027" ? forecastSchools[schoolSlug] : null;
      const schoolName = fc?.school || titleCaseSlug(schoolSlug);
      const enrTitle = (fc?.enredo) || (m[3] ? titleCaseSlug(m[3]) : `Enredo ${yr}`);
      title = `${enrTitle} (${schoolName} ${yr}) · passarela.`;
      desc = `Dossiê completo, letra anotada, ficha técnica e contexto histórico de ${enrTitle} (${schoolName}, Carnaval ${yr}).`;
    }
  }

  const canonical = `${SITE_ORIGIN}${cleanPath === "/" ? "/" : cleanPath}`;
  const html = `<!DOCTYPE html>
<html lang="pt-BR">
<head>
  <meta charset="UTF-8">
  <title>${escapeHtml(title)}</title>
  <link rel="canonical" href="${escapeHtml(canonical)}">
  <meta name="description" content="${escapeHtml(desc)}">
  <meta property="og:type" content="website">
  <meta property="og:site_name" content="passarela.">
  <meta property="og:locale" content="pt_BR">
  <meta property="og:url" content="${escapeHtml(canonical)}">
  <meta property="og:title" content="${escapeHtml(title)}">
  <meta property="og:description" content="${escapeHtml(desc)}">
  <meta property="og:image" content="${escapeHtml(image)}">
  <meta name="twitter:card" content="summary_large_image">
  <meta name="twitter:title" content="${escapeHtml(title)}">
  <meta name="twitter:description" content="${escapeHtml(desc)}">
  <meta name="twitter:image" content="${escapeHtml(image)}">
</head>
<body>
  <h1>${escapeHtml(title)}</h1>
  <p>${escapeHtml(desc)}</p>
  <p><a href="${escapeHtml(canonical)}">Abrir no passarela.</a></p>
</body>
</html>`;

  res.setHeader("Content-Type", "text/html; charset=utf-8");
  res.setHeader("Cache-Control", "public, s-maxage=3600, stale-while-revalidate=86400");
  res.status(200).send(html);
};
