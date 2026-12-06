// BuPlak: plak kapağı / etiket fotoğrafından sanatçı ve albümü tanır (Google Gemini, ücretsiz katman).
// Gizli anahtar: Supabase > Edge Functions > Secrets > GEMINI_API_KEY (GitHub Action kurar; arşiv anahtarı: PLAK_DB_TOKEN)
const cors = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type",
  "Access-Control-Allow-Methods": "POST, OPTIONS",
};
const json = (b: unknown, s = 200) =>
  new Response(JSON.stringify(b), { status: s, headers: { ...cors, "Content-Type": "application/json" } });

// Current free-tier models first (2.5 is only open to keys that used it before). 404 = model not available → try next.
const MODELS = [...new Set([Deno.env.get("GEMINI_MODEL"), "gemini-3.5-flash-lite", "gemini-3.1-flash-lite", "gemini-3.6-flash", "gemini-3-flash-preview", "gemini-flash-lite-latest", "gemini-flash-latest", "gemini-2.5-flash-lite", "gemini-2.5-flash"].filter(Boolean) as string[])];

// Calls models in order; keeps every model's error so the app can show the real reason.
async function gemini(key: string, payload: Record<string, unknown>, parse: (t: string) => unknown, models = MODELS) {
  const errs: string[] = [];
  let limit = false;
  for (const m of models) {
    let r: Response;
    try {
      r = await fetch(`https://generativelanguage.googleapis.com/v1beta/models/${m}:generateContent`, {
        method: "POST", headers: { "Content-Type": "application/json", "x-goog-api-key": key }, body: JSON.stringify(payload),
      });
    } catch (e) { errs.push(`${m}: ağ ${String(e).slice(0, 60)}`); continue; }
    if (!r.ok) {
      const b = await r.text().catch(() => "");
      let msg = ""; try { msg = JSON.parse(b)?.error?.message || ""; } catch { msg = b; }
      if (r.status === 429) limit = true;
      errs.push(`${m}: ${r.status} ${msg.replace(/\s+/g, " ").slice(0, 120)}`);
      continue;
    }
    const j = await r.json();
    const t = j?.candidates?.[0]?.content?.parts?.map((p: { text?: string }) => p.text || "").join("") || "";
    try { const o = parse(t); if (o) return { ok: o }; } catch { /* fallthrough */ }
    errs.push(`${m}: bulamadı`);
  }
  console.log("plak-tani errors", errs);
  const keyBad = errs.some((e) => / (400|403) .*(API key|PERMISSION)/i.test(e));
  return { err: keyBad ? "nokey" : limit && errs.every((e) => / 429 | 404 /.test(e)) ? "limit" : "fail", detail: errs.join(" | ").slice(0, 600), limit };
}
const fail = (g: { err?: string; detail?: string }) => json({ error: g.err, detail: g.detail }, g.err === "limit" ? 429 : 502);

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
// exact barcode search in the big community record archive (needs PLAK_DB_TOKEN secret, free personal token)
async function archiveLookup(code: string) {
  const tok = Deno.env.get("PLAK_DB_TOKEN");
  if (!tok) return null;
  const vars = [...new Set([code, code.replace(/^0+/, ""), code.length === 12 ? "0" + code : ""].filter((v) => v.length >= 8))];
  const H = { "User-Agent": "BuPlak/1.0 +https://beguney.github.io/bu-plak/", Authorization: `Discogs token=${tok}` };
  for (const v of vars) {
    const r = await fetch(`https://api.discogs.com/database/search?type=release&per_page=10&barcode=${v}`, { headers: H }).catch(() => null);
    if (!r || !r.ok) continue;
    const j = await r.json().catch(() => null);
    const res = (j?.results || []) as Record<string, unknown>[];
    if (!res.length) continue;
    const vinyl = res.find((x) => ((x.format as string[]) || []).some((f) => /vinyl|lp/i.test(f))) || res[0];
    const [artist, ...rest] = String(vinyl.title || "").split(" - ");
    const clean = (s: string) => s.replace(/\s*\(\d+\)$/, "").trim(); // "Artist (2)" → "Artist"
    let cover = "";
    const img = String(vinyl.cover_image || "");
    if (img && !/spacer\.gif/.test(img)) {
      const ir = await fetch(img, { headers: { "User-Agent": H["User-Agent"] } }).catch(() => null);
      if (ir && ir.ok) {
        const b = new Uint8Array(await ir.arrayBuffer());
        if (b.length < 1_500_000) { let s = ""; for (let i = 0; i < b.length; i += 0x8000) s += String.fromCharCode(...b.subarray(i, i + 0x8000)); cover = "data:" + (ir.headers.get("content-type") || "image/jpeg") + ";base64," + btoa(s); }
      }
    }
    // "Yıl" means the album's original year (like 1997), the pressing year (like 2022) goes to the edition details
    let first = "";
    if (vinyl.master_id) {
      const mr = await fetch(`https://api.discogs.com/masters/${vinyl.master_id}`, { headers: H }).catch(() => null);
      if (mr && mr.ok) { const mj = await mr.json().catch(() => null); if (mj?.year) first = String(mj.year); }
    }
    const press = String(vinyl.year || "");
    // full release: track list, country, format
    let color = "", released = "", relNotes = "", labelAll = "", genres = "";
    let tracks = "", country = String(vinyl.country || ""), format = String(((vinyl.format as string[]) || []).slice(0, 3).join(", "));
    if (vinyl.id) {
      const rr = await fetch(`https://api.discogs.com/releases/${vinyl.id}`, { headers: H }).catch(() => null);
      if (rr && rr.ok) {
        const rj = await rr.json().catch(() => null);
        const tl = ((rj?.tracklist || []) as { position?: string; title?: string; type_?: string; duration?: string }[]).filter((x) => (x.type_ || "track") === "track" && x.title);
        tracks = tl.map((x) => `${x.position || ""}  ${x.title}${x.duration ? "  " + x.duration : ""}`.trim()).join("\n");
        if (rj?.country) country = String(rj.country);
        const f0 = (rj?.formats || [])[0] || {};
        const desc = [f0.name === "Vinyl" ? "" : f0.name, ...((f0.descriptions || []) as string[])].filter(Boolean);
        if (desc.length) format = desc.join(", ");
        color = String(f0.text || "");
        released = String(rj?.released || "");
        relNotes = String(rj?.notes || "").replace(/\s+/g, " ").trim().slice(0, 600);
        const labs = [...new Set(((rj?.labels || []) as { name?: string }[]).map((l) => clean(String(l.name || ""))).filter(Boolean))];
        if (labs.length) labelAll = labs.slice(0, 3).join(" / ");
        const g = [...((rj?.genres || []) as string[]), ...((rj?.styles || []) as string[])];
        if (g.length) genres = [...new Set(g)].slice(0, 4).join(", ");
      }
    }
    return {
      artist: clean(artist || ""), title: rest.join(" - ").trim(), label: labelAll || String(((vinyl.label as string[]) || [])[0] || ""),
      catno: String(vinyl.catno || ""), year: first || press, press_year: press, tracks, country, format, color, released, rel_notes: relNotes, barcode: code, confidence: 1, exact: true, source: "arsiv",
      genre: genres || String(((vinyl.style as string[]) || (vinyl.genre as string[]) || [])[0] || ""), cover,
      src_url: vinyl.uri ? "https://www.discogs.com" + String(vinyl.uri) : "", // attribution link required by the archive's API terms
    };
  }
  return null;
}

async function barcodeLookup(code: string, key: string, skipArchive = false) {
  const a = skipArchive ? null : await archiveLookup(code).catch(() => null);
  if (a && a.title) return json(a);
  // shops usually list the 12-digit UPC; scanners often give the 13-digit EAN with a leading 0
  const vars = [...new Set([code, code.replace(/^0+/, ""), code.length === 12 ? "0" + code : ""].filter((v) => v.length >= 8))];
  const prompt = `Find the music release (vinyl LP, CD or cassette) whose barcode (UPC / EAN) is ${vars.map((v) => `"${v}"`).join(" or ")}.
Search the web for the number itself (record shops, eBay, Amazon, label sites list it) and read which artist and album it belongs to.
Only answer if a page you found shows exactly this number next to the release. Never guess from the label prefix or from similar numbers: different albums of the same label share prefixes.
Reply ONLY with JSON: {"artist":string,"title":string,"label":string,"catno":string,"year":string,"barcode":"${code}","exact":boolean,"confidence":number}
exact = true only if you saw this exact number on a page about that release. Use "" and exact=false when not found. Keep original spelling.`;
  const contents = [{ parts: [{ text: prompt }] }];
  // empty answer = not found by this model → try the next one
  const parse = (t: string) => { const o = parseJson(t); const p = o && o.exact !== false ? pick(o) : null; return p && p.title ? p : null; };
  const strong = [...new Set([Deno.env.get("GEMINI_MODEL"), "gemini-3.6-flash", "gemini-3-flash-preview", "gemini-flash-latest", "gemini-3.5-flash-lite", "gemini-2.5-flash"].filter(Boolean) as string[])];
  let g = await gemini(key, { contents, tools: [{ google_search: {} }], generationConfig: { temperature: 0 } }, parse, strong);
  // grounding unavailable on this key → model's own knowledge
  if (!g.ok && !g.limit && !/ 200 |bulamadı/.test(g.detail || "")) g = await gemini(key, { contents, generationConfig: { temperature: 0 } }, parse, strong);
  return g.ok ? json(g.ok) : g.detail && /bulamadı/.test(g.detail) && !g.limit ? json({ artist: "", title: "", detail: g.detail }) : fail(g);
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

  // no daily cap of our own (Burak's choice); Gemini's free quota is the only limit

  const key = Deno.env.get("GEMINI_API_KEY") || "";

  let body: { image?: string; mode?: string; barcode?: string };
  try { body = await req.json(); } catch { return json({ error: "body" }, 400); }
  const code = String(body.barcode || "").replace(/\D/g, "").slice(0, 14);
  const img = String(body.image || "").replace(/^data:image\/\w+;base64,/, "");
  if (!img && code.length >= 8) {
    // "arsiv": archive only, fast; "web": skip the archive (already asked) and search the web
    if (body.mode === "arsiv") { const a = await archiveLookup(code).catch(() => null); return json(a && a.title ? a : { miss: true }); }
    if (body.mode === "web" && key) return barcodeLookup(code, key, true);
    if (!key) { const a = await archiveLookup(code).catch(() => null); return a && a.title ? json(a) : json({ error: "nokey" }, 500); }
    return barcodeLookup(code, key);
  }
  if (!key) return json({ error: "nokey" }, 500);
  if (!img || img.length > 2_800_000) return json({ error: "image" }, 400);
  const hint = (code ? `A barcode (${code}) is printed on it; do NOT identify the album from that number, only from the visible text and artwork. ` : "") + (body.mode === "label" ? "This photo is most likely the centre label of the disc." : body.mode === "back" ? "This photo is most likely the back cover." : "This photo is most likely the front cover.");

  const g = await gemini(key, {
    contents: [{ parts: [{ text: PROMPT + "\n" + hint }, { inline_data: { mime_type: "image/jpeg", data: img } }] }],
    generationConfig: { temperature: 0.1, responseMimeType: "application/json" },
  }, (t) => pick(JSON.parse(t.replace(/^```(json)?|```$/g, "").trim())));
  return g.ok ? json(g.ok) : fail(g);
});
