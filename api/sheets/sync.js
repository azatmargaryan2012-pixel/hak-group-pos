export default async function handler(req, res) {
  res.setHeader("Cache-Control", "no-store");
  if (req.method !== "POST") {
    return res.status(405).json({ error: "Արգելված մեթոդ" });
  }

  const endpoint = process.env.GOOGLE_SCRIPT_URL || "";
  const secret = process.env.GOOGLE_SYNC_SECRET || "";
  const configured =
    /^https:\/\/script\.google\.com\/macros\/s\//.test(endpoint) &&
    secret.length >= 20;

  if (!configured) {
    return res.status(503).json({ error: "Google Sheets կապը կարգավորված չէ։" });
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
      throw new Error(
        "Apps Script-ը JSON պատասխան չի տվել։ Ստուգեք Web app հասցեն և հասանելիությունը։"
      );
    }

    if (!response.ok || result.ok !== true) {
      throw new Error(result.error || `HTTP ${response.status}`);
    }

    return res.status(200).json({ ok: true, updatedAt: result.updatedAt });
  } catch (err) {
    return res
      .status(502)
      .json({ error: err?.message || "Սերվերի սխալ" });
  } finally {
    clearTimeout(timeout);
  }
}
