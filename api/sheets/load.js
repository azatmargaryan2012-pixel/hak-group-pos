export default async function handler(req, res) {
  res.setHeader("Cache-Control", "no-store");
  if (req.method !== "GET" && req.method !== "POST") {
    return res.status(405).json({ ok: false, error: "Արգելված մեթոդ" });
  }
  const scriptUrl = String(process.env.GOOGLE_SCRIPT_URL || "").trim();
  const secret = String(process.env.GOOGLE_SYNC_SECRET || process.env.SYNC_SECRET || "").trim();
  if (!scriptUrl.startsWith("https://script.google.com/macros/s/") || secret.length < 20) {
    return res.status(503).json({ ok: false, configured: false, error: "Google Sheets կապը կարգավորված չէ։" });
  }
  try {
    const gsResponse = await fetch(scriptUrl, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ secret, action: "load", source: "vercel-pos-load" }),
      redirect: "follow"
    });
    const text = await gsResponse.text();
    let data = null;
    try { data = JSON.parse(text); } catch (_) {
      return res.status(502).json({ ok: false, error: "Apps Script-ը վավեր JSON չվերադարձրեց", details: text.slice(0, 250) });
    }
    if (!data || data.ok !== true) {
      return res.status(400).json({ ok: false, error: (data && data.error) || "Չհաջողվեց բեռնել տվյալները բազայից" });
    }
    return res.status(200).json({
      ok: true,
      accounts: Array.isArray(data.accounts) ? data.accounts : [],
      state: data.state && typeof data.state === "object" ? data.state : null,
      updatedAt: data.updatedAt || null
    });
  } catch (err) {
    return res.status(500).json({ ok: false, error: String(err && err.message ? err.message : err) });
  }
}
