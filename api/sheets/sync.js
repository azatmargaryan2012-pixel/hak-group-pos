export default async function handler(req, res) {
  res.setHeader("Cache-Control", "no-store");
  if (req.method !== "POST") {
    return res.status(405).json({ error: "Արգելված մեթոդ" });
  }

  const endpoint = (process.env.GOOGLE_SCRIPT_URL || "").trim();
  const secret = (process.env.GOOGLE_SYNC_SECRET || process.env.SYNC_SECRET || "").trim();
  const configured =
    /^https:\/\/script\.google\.com\/macros\/s\//.test(endpoint) &&
    secret.length >= 20;

  if (!configured) {
    console.error("Sheets sync config error:", {
      hasUrl: Boolean(endpoint),
      secretLen: secret.length,
    });
    return res.status(503).json({
      error: "Google Sheets կապը կարգավորված չէ (ստուգեք GOOGLE_SCRIPT_URL և GOOGLE_SYNC_SECRET)։",
    });
  }

  let payload = req.body;
  if (typeof payload === "string") {
    try {
      payload = JSON.parse(payload);
    } catch {
      return res.status(400).json({ error: "Սխալ JSON" });
    }
  }

  if (
    !payload ||
    !["admin1", "admin2"].includes(payload.adminId) ||
    !payload.state ||
    !Array.isArray(payload.state.products) ||
    !Array.isArray(payload.state.customers) ||
    !Array.isArray(payload.state.orders)
  ) {
    return res.status(400).json({ error: "Անվավեր տվյալներ" });
  }

  const controller = new AbortController();
  const timeout = setTimeout(() => controller.abort(), 25000);

  try {
    const response = await fetch(endpoint, {
      method: "POST",
      headers: { "Content-Type": "text/plain;charset=utf-8" },
      body: JSON.stringify({ ...payload, secret }),
      redirect: "follow",
      signal: controller.signal,
    });

    const text = await response.text();
    let result;
    try {
      result = JSON.parse(text);
    } catch {
      console.error("Apps Script non-JSON response:", text.slice(0, 500));
      return res.status(502).json({
        error: "Apps Script-ը JSON չվերադարձրեց (ստուգեք deployment-ի հասանելիությունը՝ «Все»):",
        raw: text.slice(0, 200),
      });
    }

    if (!response.ok || result.ok !== true) {
      console.error("Apps Script returned error:", result);
      return res.status(502).json({
        error: result.error || `Apps Script HTTP ${response.status}`,
      });
    }

    return res.status(200).json({ ok: true, updatedAt: result.updatedAt });
  } catch (err) {
    console.error("Sheets sync fetch failed:", err);
    return res
      .status(502)
      .json({ error: err?.message || "Սերվերի սխալ" });
  } finally {
    clearTimeout(timeout);
  }
}
