import http from "node:http";
import fs from "node:fs/promises";
import path from "node:path";
import {fileURLToPath} from "node:url";

const root = path.dirname(fileURLToPath(import.meta.url));
const host = "127.0.0.1";
const port = Number(process.env.PORT || 3000);
const endpoint = process.env.GOOGLE_SCRIPT_URL || "";
const secret = process.env.GOOGLE_SYNC_SECRET || "";
const configured = /^https:\/\/script\.google\.com\/macros\/s\//.test(endpoint) && secret.length >= 20;
const mime = {".html":"text/html; charset=utf-8",".css":"text/css; charset=utf-8",".js":"text/javascript; charset=utf-8",".svg":"image/svg+xml",".jpg":"image/jpeg",".png":"image/png",".webp":"image/webp",".md":"text/plain; charset=utf-8"};

function json(res,status,body) {
  res.writeHead(status,{"Content-Type":"application/json; charset=utf-8","Cache-Control":"no-store"});
  res.end(JSON.stringify(body));
}

const server = http.createServer(async(req,res) => {
  try {
    const url = new URL(req.url, `http://${host}:${port}`);
    if (url.pathname.startsWith("/api/")) {
      const origin = req.headers.origin;
      if (origin && origin !== `http://${host}:${port}` && origin !== `http://localhost:${port}`) {
        return json(res,403,{error:"Origin-ը թույլատրված չէ"});
      }
      if (url.pathname === "/api/sheets/status" && req.method === "GET") {
        return json(res,200,{configured});
      }
      if (url.pathname === "/api/sheets/load" && (req.method === "GET" || req.method === "POST")) {
        if (!configured) return json(res,503,{ok:false,error:"Google Sheets կապը կարգավորված չէ։"});
        const controller = new AbortController();
        const timeout = setTimeout(() => controller.abort(), 25000);
        try {
          const response = await fetch(endpoint, {
            method: "POST",
            headers: {"Content-Type":"text/plain;charset=utf-8"},
            body: JSON.stringify({secret, action: "load", source: "local-pos-load"}),
            redirect: "follow",
            signal: controller.signal
          });
          const text = await response.text();
          let result;
          try { result = JSON.parse(text); } catch { throw new Error("Apps Script-ը JSON չի վերադարձրել։"); }
          if (!response.ok || result.ok !== true) throw new Error(result.error || `HTTP ${response.status}`);
          return json(res, 200, {
            ok: true,
            accounts: Array.isArray(result.accounts) ? result.accounts : [],
            state: result.state && typeof result.state === "object" ? result.state : null,
            updatedAt: result.updatedAt || null
          });
        } finally {
          clearTimeout(timeout);
        }
      }
      if (url.pathname === "/api/sheets/sync" && req.method === "POST") {
        if (!configured) return json(res,503,{ok:false,error:"Google Sheets կապը կարգավորված չէ։"});
        let raw = "", bytes = 0;
        for await (const chunk of req) {
          bytes += chunk.length;
          if (bytes > 3_500_000) return json(res,413,{ok:false,error:"Տվյալների ծավալը չափազանց մեծ է։"});
          raw += chunk;
        }
        let payload;
        try { payload = JSON.parse(raw); } catch { return json(res,400,{ok:false,error:"Սխալ JSON"}); }
        const controller = new AbortController();
        const timeout = setTimeout(() => controller.abort(), 25000);
        try {
          const response = await fetch(endpoint, {
            method: "POST",
            headers: {"Content-Type":"text/plain;charset=utf-8"},
            body: JSON.stringify({...payload, secret}),
            redirect: "follow",
            signal: controller.signal
          });
          const text = await response.text();
          let result;
          try { result = JSON.parse(text); } catch { throw new Error("Apps Script-ը JSON պատասխան չի տվել։"); }
          if (!response.ok || result.ok !== true) throw new Error(result.error || `HTTP ${response.status}`);
          return json(res,200,{ok:true,updatedAt:result.updatedAt});
        } finally {
          clearTimeout(timeout);
        }
      }
      return json(res,404,{error:"API հասցեն չի գտնվել"});
    }
    if (req.method !== "GET" && req.method !== "HEAD") return json(res,405,{error:"Արգելված մեթոդ"});
    let target = path.resolve(root, "." + (url.pathname === "/" ? "/index.html" : decodeURIComponent(url.pathname)));
    if (!target.startsWith(root + path.sep)) return json(res,403,{error:"Արգելված ուղի"});
    let st;
    try { st = await fs.stat(target); } catch (e) { if (e.code === "ENOENT") return json(res,404,{error:"Չի գտնվել"}); throw e; }
    if (!st.isFile()) return json(res,404,{error:"Չի գտնվել"});
    res.writeHead(200,{"Content-Type":mime[path.extname(target)] || "application/octet-stream","X-Content-Type-Options":"nosniff","Cache-Control":"no-store"});
    if (req.method === "HEAD") return res.end();
    res.end(await fs.readFile(target));
  } catch (e) {
    console.error("Hak Group server:", e);
    json(res, e.code === "ENOENT" ? 404 : 502, {error: e.message || "Սերվերի սխալ"});
  }
});
server.listen(port, host, () => console.log(`Hak Group POS: http://${host}:${port} | Sheets: ${configured ? "կարգավորված" : "կարգավորման կարիք ունի"}`));
