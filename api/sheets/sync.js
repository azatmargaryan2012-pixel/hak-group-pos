export default async function handler(req, res) {
  res.setHeader("Cache-Control", "no-store");
  if (req.method !== "POST") {
    return res.status(405).json({ ok: false, error: "Միայն POST հարցում է թույլատրվում" });
  }
  const scriptUrl = String(process.env.GOOGLE_SCRIPT_URL || "").trim();
  const secret = String(process.env.GOOGLE_SYNC_SECRET || process.env.SYNC_SECRET || "").trim();
  if (!scriptUrl.startsWith("https://script.google.com/macros/s/") || secret.length < 20) {
    return res.status(503).json({
      ok: false,
      configured: false,
      error: "Google Sheets: Կարգավորված չէ (ստուգիր GOOGLE_SCRIPT_URL և GOOGLE_SYNC_SECRET՝ 20+ նիշ)"
    });
  }
  try {
    const rawBody = typeof req.body === "string" ? JSON.parse(req.body || "{}") : (req.body || {});
    const state = rawBody.state && typeof rawBody.state === "object" ? rawBody.state : null;
    const accounts = Array.isArray(rawBody.accounts) ? rawBody.accounts : null;
    const action = rawBody.action || "sync";
    const gsResponse = await fetch(scriptUrl, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        secret,
        action,
        adminId: rawBody.adminId || "shared",
        source: rawBody.source || "vercel-pos",
        accounts,
        state
      }),
      redirect: "follow"
    });
    const responseText = await gsResponse.text();
    let data = null;
    try { data = JSON.parse(responseText); } catch (_) {
      return res.status(502).json({ ok: false, error: "Apps Script-ը վավեր JSON չվերադարձրեց", details: responseText.slice(0, 300) });
    }
    if (!data || data.ok !== true) {
      return res.status(400).json({ ok: false, error: (data && data.error) || "Apps Script-ը մերժեց հարցումը" });
    }
    return res.status(200).json({
      ok: true,
      syncedAt: data.syncedAt || new Date().toISOString(),
      mailedOrders: Number(data.mailedOrders) || 0
    });
  } catch (err) {
    return res.status(500).json({ ok: false, error: String(err && err.message ? err.message : err) });
  }
}
