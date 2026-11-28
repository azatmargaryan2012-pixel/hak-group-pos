export default function handler(req, res) {
  res.setHeader("Cache-Control", "no-store");
  if (req.method !== "GET") {
    return res.status(405).json({ error: "Արգելված մեթոդ" });
  }
  const endpoint = process.env.GOOGLE_SCRIPT_URL || "";
  const secret = process.env.GOOGLE_SYNC_SECRET || "";
  const configured =
    /^https:\/\/script\.google\.com\/macros\/s\//.test(endpoint) &&
    secret.length >= 20;

  return res.status(200).json({ configured });
}
