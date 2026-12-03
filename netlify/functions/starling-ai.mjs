import crypto from "node:crypto";

const json = (statusCode, body) => ({
  statusCode,
  headers: { "content-type": "application/json; charset=utf-8", "cache-control": "no-store" },
  body: JSON.stringify(body)
});

function safeEqual(a, b) {
  const left = Buffer.from(String(a || ""));
  const right = Buffer.from(String(b || ""));
  return left.length === right.length && crypto.timingSafeEqual(left, right);
}

async function github(path, options = {}) {
  const token = process.env.STARLING_GITHUB_TOKEN;
  const repo = process.env.STARLING_GITHUB_REPOSITORY || "Dylan59991/starling-group.";
  if (!token) throw new Error("Configuration serveur manquante : STARLING_GITHUB_TOKEN.");
  const response = await fetch(`https://api.github.com/repos/${repo}/${path}`, {
    ...options,
    headers: {
      "Accept": "application/vnd.github+json",
      "Authorization": `Bearer ${token}`,
      "X-GitHub-Api-Version": "2022-11-28",
      "Content-Type": "application/json",
      ...(options.headers || {})
    }
  });
  const data = await response.json().catch(() => ({}));
  if (!response.ok) throw new Error(data.message || `GitHub a répondu avec le statut ${response.status}.`);
  return data;
}

export async function handler(event) {
  if (event.httpMethod !== "POST") return json(405, { error: "Méthode non autorisée." });
  const expected = process.env.STARLING_ADMIN_PIN;
  if (!expected) return json(503, { error: "Starling AI n'est pas configurée : ajoute STARLING_ADMIN_PIN dans les variables Netlify." });
  if (!safeEqual(event.headers["x-starling-admin"] || event.headers["X-Starling-Admin"], expected)) {
    return json(401, { error: "Code administrateur incorrect." });
  }

  let input;
  try { input = JSON.parse(event.body || "{}"); }
  catch { return json(400, { error: "Corps JSON invalide." }); }

  try {
    if (input.action === "status") {
      return json(200, {
        ok: true,
        message: "Accès administrateur vérifié. " +
          (process.env.OPENAI_API_KEY ? "API IA configurée. " : "API IA à configurer. ") +
          (process.env.STARLING_GITHUB_TOKEN ? "GitHub configuré." : "GitHub à configurer.")
      });
    }

    if (input.action === "list") {
      const issues = await github("issues?state=open&per_page=50");
      const items = issues
        .filter(issue => !issue.pull_request && issue.title?.startsWith("[STARLING AI]"))
        .map(issue => ({
          number: issue.number,
          title: issue.title.replace(/^\[STARLING AI\]\s*/, ""),
          body: issue.body || "",
          state: issue.state,
          url: issue.html_url
        }));
      return json(200, { items });
    }

    if (input.action === "queue") {
      const title = String(input.title || "").trim().slice(0, 120);
      const idea = String(input.idea || "").trim().slice(0, 5000);
      if (!title || !idea) return json(400, { error: "Un titre et une description sont obligatoires." });
      const issue = await github("issues", {
        method: "POST",
        body: JSON.stringify({
          title: "[STARLING AI] " + title,
          body: "## Idée acceptée par l'administrateur\n\n" + idea +
            "\n\n---\n**Statut :** acceptée, en attente d'analyse et de développement.\n**Règle :** ne pas modifier la production avant tests et validation."
        })
      });
      return json(201, { ok: true, number: issue.number, url: issue.html_url });
    }

    if (input.action === "analyze") {
      const apiKey = process.env.OPENAI_API_KEY;
      if (!apiKey) return json(503, { error: "OPENAI_API_KEY n'est pas configurée dans Netlify." });
      const idea = String(input.idea || "").trim().slice(0, 5000);
      if (!idea) return json(400, { error: "Description de tâche manquante." });
      const response = await fetch("https://api.openai.com/v1/responses", {
        method: "POST",
        headers: { "Authorization": `Bearer ${apiKey}`, "Content-Type": "application/json" },
        body: JSON.stringify({
          model: process.env.STARLING_OPENAI_MODEL || "gpt-4.1-mini",
          input: [
            { role: "system", content: "Tu es Starling AI, architecte logiciel du site Starling Group. Analyse les demandes en français. Produis un plan technique concis, les fichiers probablement concernés, les risques, les tests à effectuer et les critères de réussite. Ne prétends jamais avoir modifié ou testé le code. Toute modification doit d'abord être isolée dans une branche et un déploiement de prévisualisation." },
            { role: "user", content: idea }
          ]
        })
      });
      const result = await response.json().catch(() => ({}));
      if (!response.ok) return json(response.status, { error: result.error?.message || "Erreur de l'API OpenAI." });
      const output = (result.output || []).flatMap(item => item.content || [])
        .filter(part => part.type === "output_text").map(part => part.text).join("\n");
      return json(200, { ok: true, analysis: output || "Aucune analyse textuelle retournée." });
    }

    return json(400, { error: "Action inconnue." });
  } catch (error) {
    return json(500, { error: error.message || "Erreur interne." });
  }
}
