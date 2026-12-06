// BuPlak: plak kapağı / etiket fotoğrafından sanatçı ve albümü tanır (Google Gemini, ücretsiz katman).
// Gizli anahtar: Supabase > Edge Functions > Secrets > GEMINI_API_KEY
const cors = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type",
  "Access-Control-Allow-Methods": "POST, OPTIONS",
};
const json = (b: unknown, s = 200) =>
  new Response(JSON.stringify(b), { status: s, headers: { ...cors, "Content-Type": "application/json" } });

const MODELS = [Deno.env.get("GEMINI_MODEL"), "gemini-flash-lite-latest", "gemini-flash-latest", "gemini-2.5-flash-lite"].filter(Boolean) as string[];

const PROMPT = `You are looking at a photo of a vinyl record: a front cover, a back cover, or the round paper label in the middle of the disc.
Identify the release. Read every visible text (artist, album title, record company, catalogue number, side, year) and use your knowledge of album artwork.
Reply ONLY with JSON: {"artist":string,"title":string,"label":string,"catno":string,"year":string,"barcode":string,"confidence":number}
Use "" for anything you cannot see or are unsure of. confidence is 0-1 for artist+title. Keep the original language and spelling (e.g. Turkish characters).`;

const pick = (o: Record<string, unknown>) => {
  const s = (v: unknown) => String(v ?? "").trim().slice(0, 200);
  return { artist: s(o.artist), title: s(o.title), label: s(o.label), catno: s(o.catno), year: s(o.year), barcode: s(o.barcode).replace(/\D/g, ""), confidence: Number(o.confidence) || 0 };
};
const parseJson = (t: string) => { const m = t.match(/\{[\s\S]*\}/); return m ? JSON.parse(m[0]) : null; };

// barcode → release, using Gemini with Google Search grounding
async function barcodeLookup(code: string, key: string) {
  const prompt = `Find the music release (vinyl record, CD or cassette) with the barcode / UPC / EAN "${code}". Search the web.
Reply ONLY with JSON: {"artist":string,"title":string,"label":string,"catno":string,"year":string,"barcode":"${code}","confidence":number}
Use "" when unsure. confidence 0-1. Keep original spelling.`;
  let last = "";
  for (const m of MODELS) {
    const r = await fetch(`https://generativelanguage.googleapis.com/v1beta/models/${m}:generateContent`, {
      method: "POST",
      headers: { "Content-Type": "application/json", "x-goog-api-key": key },
      body: JSON.stringify({ contents: [{ parts: [{ text: prompt }] }], tools: [{ google_search: {} }], generationConfig: { temperature: 0 } }),
    });
    if (r.status === 404) { last = "model"; continue; }
    if (r.status === 429) { last = "limit"; continue; } // each model has its own free quota
    if (!r.ok) { last = `gemini ${r.status}`; continue; }
    const j = await r.json();
    const t = j?.candidates?.[0]?.content?.parts?.map((p: { text?: string }) => p.text || "").join("") || "";
    try { const o = parseJson(t); if (o) return json(pick(o)); last = "parse"; } catch { last = "parse"; }
  }
  return json({ error: last || "fail" }, last === "limit" ? 429 : 502);
}

Deno.serve(async (req) => {
  if (req.method === "OPTIONS") return new Response("ok", { headers: cors });
  if (req.method !== "POST") return json({ error: "method" }, 405);

  // only signed-in BuPlak users
  const auth = req.headers.get("Authorization") || "";
  const url = Deno.env.get("SUPABASE_URL"), anon = req.headers.get("apikey") || Deno.env.get("SUPABASE_ANON_KEY");
  if (!auth.startsWith("Bearer ") || !url || !anon) return json({ error: "auth" }, 401);
  const u = await fetch(`${url}/auth/v1/user`, { headers: { Authorization: auth, apikey: anon } });
  if (!u.ok) return json({ error: "auth" }, 401);
  const who = await u.json().catch(() => ({}));

  // daily limit per user (guests 15, accounts 40). Needs the plak_ai_usage table; skipped if it is missing.
  const svc = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY");
  if (svc && who?.id) {
    const max = who.is_anonymous ? 15 : 40;
    const r = await fetch(`${url}/rest/v1/rpc/plak_ai_hit`, {
      method: "POST",
      headers: { apikey: svc, Authorization: `Bearer ${svc}`, "Content-Type": "application/json" },
      body: JSON.stringify({ uid: who.id, max_per_day: max }),
    });
    if (r.ok && (await r.json()) === false) return json({ error: "daily" }, 429);
  }

  const key = Deno.env.get("GEMINI_API_KEY");
  if (!key) return json({ error: "nokey" }, 500);

  let body: { image?: string; mode?: string; barcode?: string };
  try { body = await req.json(); } catch { return json({ error: "body" }, 400); }
  const code = String(body.barcode || "").replace(/\D/g, "").slice(0, 14);
  const img = String(body.image || "").replace(/^data:image\/\w+;base64,/, "");
  if (!img && code.length >= 8) return barcodeLookup(code, key);
  if (!img || img.length > 2_800_000) return json({ error: "image" }, 400);
  const hint = (code ? `The barcode printed on it is ${code}. ` : "") + (body.mode === "label" ? "This photo is most likely the centre label of the disc." : body.mode === "back" ? "This photo is most likely the back cover." : "This photo is most likely the front cover.");

  let last = "";
  for (const m of MODELS) {
    const r = await fetch(`https://generativelanguage.googleapis.com/v1beta/models/${m}:generateContent`, {
      method: "POST",
      headers: { "Content-Type": "application/json", "x-goog-api-key": key },
      body: JSON.stringify({
        contents: [{ parts: [{ text: PROMPT + "\n" + hint }, { inline_data: { mime_type: "image/jpeg", data: img } }] }],
        generationConfig: { temperature: 0.1, responseMimeType: "application/json" },
      }),
    });
    if (r.status === 404) { last = "model"; continue; }
    if (r.status === 429) { last = "limit"; continue; } // each model has its own free quota
    if (!r.ok) { last = `gemini ${r.status}`; continue; }
    const j = await r.json();
    const t = j?.candidates?.[0]?.content?.parts?.map((p: { text?: string }) => p.text || "").join("") || "";
    try {
      const o = JSON.parse(t.replace(/^```(json)?|```$/g, "").trim());
      const s = (v: unknown) => String(v ?? "").trim().slice(0, 200);
      return json({ artist: s(o.artist), title: s(o.title), label: s(o.label), catno: s(o.catno), year: s(o.year), barcode: s(o.barcode).replace(/\D/g, ""), confidence: Number(o.confidence) || 0 });
    } catch { last = "parse"; }
  }
  return json({ error: last || "fail" }, last === "limit" ? 429 : 502);
});
