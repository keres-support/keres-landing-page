// go.keresai.com: serves the landing page's files and answers POST /api/lead.
// Bindings: ASSETS (the files), MAILER (keresai-website-mailer, the one keresai.com uses), LIMIT (6 tries a minute per visitor).
const clip = (v, n) => String(v ?? "").replace(/[\u0000-\u001f\u007f\u2028\u2029]+/g, " ").trim().slice(0, n);
const json = (o, status = 200) => Response.json(o, { status, headers: { "Cache-Control": "no-store", "X-Content-Type-Options": "nosniff" } });
const MAIL = /^[^\s@,;<>"]+@[^\s@,;<>"]+\.[^\s@,;<>"]+$/;

async function lead(request, env) {
  if (request.method !== "POST") return json({ ok: false, error: "method" }, 405);
  if (request.headers.get("Origin") !== new URL(request.url).origin) return json({ ok: false, error: "origin" }, 403);
  if (!(request.headers.get("Content-Type") || "").includes("application/json")) return json({ ok: false, error: "type" }, 415);
  if (Number(request.headers.get("Content-Length") || 0) > 8000) return json({ ok: false, error: "size" }, 413);
  if (env.LIMIT) { const { success } = await env.LIMIT.limit({ key: request.headers.get("CF-Connecting-IP") || "none" }); if (!success) return json({ ok: false, error: "slow down" }, 429); }
  const raw = await request.text();
  if (raw.length > 8000) return json({ ok: false, error: "size" }, 413);
  let d;
  try { d = JSON.parse(raw); } catch { return json({ ok: false, error: "json" }, 400); }
  if (!d || typeof d !== "object" || Array.isArray(d)) return json({ ok: false, error: "json" }, 400);
  if (d.website_url) return json({ ok: true }); // a bot filled the hidden field: say ok, send nothing

  const business = clip(d.business, 60), name = clip(d.name, 80), contact = clip(d.contact, 120), trade = clip(d.trade, 40);
  const digits = contact.replace(/\D/g, ""), isMail = MAIL.test(contact);
  if (!business || !name || !(isMail || (digits.length >= 10 && digits.length <= 15))) return json({ ok: false, error: "fields" }, 422);

  const line = (k, v, n = 200) => clip(v, n) ? `${k}: ${clip(v, n)}\n` : "";
  const text = "New free preview request from the ad landing page (go.keresai.com)\nEverything below was typed by a visitor and has not been checked.\n\n" +
    `Business: ${business}\nTrade: ${trade}\nName: ${name}\nPhone or email: ${contact}\n\n` +
    line("Language", d.lang === "Spanish" ? "Spanish (write to them in Spanish)" : d.lang, 40) + line("Ad version", d.ad, 40) + line("Source", d.utm_source) + line("Campaign", d.utm_campaign) +
    line("Ad name", d.utm_content) + line("Term", d.utm_term) + line("Campaign ID", d.utm_id) + line("Page", d.page, 300) + line("Lead ID", d.event_id, 80) +
    `Seconds on page: ${Number(d.seconds) || 0}\n\nCall within 5 minutes if it is between 9 am and 8 pm in Houston.`;
  let sent = false;
  try {
    const r = await env.MAILER.fetch("https://mailer/send", { method: "POST", headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ subject: `Free preview: ${business}`, text, replyTo: isMail ? contact : "" }) });
    sent = r.ok && (await r.json()).ok === true;
  } catch (e) { console.error("mail failed", e && e.message); }
  return sent ? json({ ok: true }) : json({ ok: false, error: "send" }, 502);
}

// iPhones only play a video they can ask for in pieces, so answer Range requests ourselves.
async function film(request, env) {
  const r = await env.ASSETS.fetch(new Request(request.url, { method: request.method }));
  const m = /^bytes=(\d*)-(\d*)$/.exec(request.headers.get("Range") || "");
  const headers = new Headers(r.headers); headers.set("Accept-Ranges", "bytes");
  if (r.status !== 200 || request.method !== "GET" || !m || (!m[1] && !m[2])) return new Response(r.body, { status: r.status, headers });
  const data = await r.arrayBuffer(), size = data.byteLength;
  const from = m[1] ? Number(m[1]) : Math.max(0, size - Number(m[2])), to = m[1] && m[2] ? Math.min(Number(m[2]), size - 1) : size - 1;
  if (from > to || from >= size) return new Response(null, { status: 416, headers: { "Content-Range": `bytes */${size}` } });
  headers.set("Content-Range", `bytes ${from}-${to}/${size}`); headers.set("Content-Length", String(to - from + 1));
  return new Response(data.slice(from, to + 1), { status: 206, headers });
}

export default {
  async fetch(request, env) {
    const url = new URL(request.url);
    if (url.pathname === "/api/lead") return lead(request, env);
    if (url.pathname.startsWith("/film/")) return film(request, env);
    const r = await env.ASSETS.fetch(request);
    // a mistyped ad link still lands on the page
    return r.status === 404 && request.method === "GET" && !url.pathname.includes(".") ? Response.redirect(url.origin + "/" + url.search, 302) : r;
  }
};
