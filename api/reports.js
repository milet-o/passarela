const BLOB_API = "https://blob.vercel-storage.com";
const BLOB_PATH = "passarela-reports.json";
const MAX_REPORTS = 500;

function getToken() {
  return process.env.BLOB_READ_WRITE_TOKEN || "";
}

async function readReports(token) {
  const listRes = await fetch(`${BLOB_API}?prefix=${encodeURIComponent(BLOB_PATH)}&limit=5`, {
    headers: {
      Authorization: `Bearer ${token}`,
      "x-api-version": "7",
    },
  });
  if (!listRes.ok) {
    throw new Error(`Blob list failed: ${listRes.status}`);
  }
  const listData = await listRes.json();
  const hit = (listData.blobs || []).find((b) => b.pathname === BLOB_PATH) || (listData.blobs || [])[0];
  if (!hit || !hit.url) return [];

  const fileRes = await fetch(hit.downloadUrl || hit.url, {
    headers: {
      Authorization: `Bearer ${token}`,
    },
  });
  if (!fileRes.ok) {
    if (fileRes.status === 404) return [];
    throw new Error(`Blob read failed: ${fileRes.status}`);
  }
  const parsed = await fileRes.json();
  if (Array.isArray(parsed)) return parsed;
  if (parsed && Array.isArray(parsed.reports)) return parsed.reports;
  return [];
}

async function writeReports(token, reports) {
  const trimmed = reports.slice(0, MAX_REPORTS);
  const putRes = await fetch(`${BLOB_API}/${BLOB_PATH}`, {
    method: "PUT",
    headers: {
      Authorization: `Bearer ${token}`,
      "x-api-version": "12",
      "x-access": "private",
      "x-add-random-suffix": "0",
      "x-allow-overwrite": "1",
      "content-type": "application/json",
    },
    body: JSON.stringify({ reports: trimmed }),
  });
  if (!putRes.ok) {
    const txt = await putRes.text().catch(() => "");
    throw new Error(`Blob write failed: ${putRes.status} ${txt}`);
  }
  return trimmed;
}

function cleanStr(val, maxLen) {
  return String(val == null ? "" : val).trim().slice(0, maxLen);
}

async function readJsonBody(req) {
  if (req.body && typeof req.body === "object") return req.body;
  const chunks = [];
  for await (const ch of req) chunks.push(ch);
  const raw = Buffer.concat(chunks).toString("utf8");
  return raw ? JSON.parse(raw) : {};
}

module.exports = async function handler(req, res) {
  res.setHeader("Content-Type", "application/json; charset=utf-8");
  res.setHeader("Cache-Control", "no-store");

  const token = getToken();
  if (!token) {
    return res.status(500).json({ error: "BLOB_READ_WRITE_TOKEN não configurado." });
  }

  try {
    if (req.method === "GET") {
      const reports = await readReports(token);
      reports.sort((a, b) => String(b.created_at || "").localeCompare(String(a.created_at || "")));
      return res.status(200).json({ reports });
    }

    const body = await readJsonBody(req);

    if (req.method === "POST") {
      if (cleanStr(body.website, 100)) {
        return res.status(201).json({ ok: true, id: "ignored" });
      }
      const details = cleanStr(body.details, 2000);
      if (details.length < 3) {
        return res.status(400).json({ error: "Descreva o erro ou sugestão com pelo menos 3 caracteres." });
      }
      const entry = {
        id: `rep_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 7)}`,
        created_at: new Date().toISOString(),
        status: "aberto",
        kind: cleanStr(body.kind, 40) || "Erro de dados",
        category: cleanStr(body.category, 80) || "Outro",
        page: cleanStr(body.page, 240) || "/",
        subject: cleanStr(body.subject, 200) || "Passarela Dados",
        details,
        source: cleanStr(body.source, 300),
        contact: cleanStr(body.contact, 120),
      };

      const reports = await readReports(token);
      reports.unshift(entry);
      await writeReports(token, reports);
      return res.status(201).json({ ok: true, report: entry });
    }

    if (req.method === "PATCH") {
      const id = cleanStr(body.id, 80);
      const status = cleanStr(body.status, 30);
      if (!id || !["aberto", "resolvido", "ignorado"].includes(status)) {
        return res.status(400).json({ error: "Parâmetros inválidos." });
      }
      const reports = await readReports(token);
      const target = reports.find((r) => r.id === id);
      if (!target) {
        return res.status(404).json({ error: "Registro não encontrado." });
      }
      target.status = status;
      target.updated_at = new Date().toISOString();
      await writeReports(token, reports);
      return res.status(200).json({ ok: true, report: target });
    }

    if (req.method === "DELETE") {
      const id = cleanStr(body.id, 80);
      if (!id) {
        return res.status(400).json({ error: "ID obrigatório." });
      }
      const reports = await readReports(token);
      const next = reports.filter((r) => r.id !== id);
      await writeReports(token, next);
      return res.status(200).json({ ok: true });
    }

    return res.status(405).json({ error: "Método não permitido." });
  } catch (err) {
    return res.status(500).json({ error: err.message || "Erro interno." });
  }
};
