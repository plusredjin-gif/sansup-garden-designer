/**
 * Local same-origin soil proxy for Vite dev.
 * Reads SOIL_SERVICE_KEY from env, .dev.vars, or secrets/soil_service_key.txt (never logged).
 * Usage: node tools/soil-dev-proxy.mjs  [port=8788]
 */
import http from "node:http";
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const root = path.resolve(__dirname, "..");
const PORT = Number(process.env.SOIL_PROXY_PORT || process.argv[2] || 8788);

const OPS = new Set([
  'getSoilAmnFormSpecificInfo',
  'getSoilColorSpecificInfo',
  'getSoilDistrbTopogrpySpecificInfo',
  'getSoilDrngGradSpecificInfo',
  'getSoilFieldGradSpecificInfo',
  'getSoilFieldObstrcFctrSpecificInfo',
  'getSoilForestGradSpecificInfo',
  'getSoilForestObstrcFctrSpecificInfo',
  'getSoilFruitGradSpecificInfo',
  'getSoilFruitObstrcFctrSpecificInfo',
  'getSoilGrassGradSpecificInfo',
  'getSoilGrassObstrcFctrSpecificInfo',
  'getSoilGrdntSpecificInfo',
  'getSoilLargeGruppSpecificInfo',
  'getSoilMainLandSpecificInfo',
  'getSoilPaddyGradSpecificInfo',
  'getSoilPaddyObstrcFctrSpecificInfo',
  'getSoilPrrcSpecificInfo',
  'getSoilSbrSpecificInfo',
  'getSoilSbsolColorSpecificInfo',
  'getSoilSbsolGrvSpecificInfo',
  'getSoilSltxSpecificInfo',
  'getSoilStrctSpecificInfo',
  'getSoilTopslGrvSpecificInfo',
  'getSoilTopslSltxSpecificInfo',
  'getSoilTreeSpecificInfo',
  'getSoilTypeSpecificInfo',
  'getSoilUseRecomendSpecificInfo',
  'getSoilValidSldpSpecificInfo',
  'getSoilWashGradSpecificInfo'
]);


function readKey() {
  if (process.env.SOIL_SERVICE_KEY?.trim()) return process.env.SOIL_SERVICE_KEY.trim();
  for (const p of [path.join(root, ".dev.vars"), path.join(root, "secrets/soil_service_key.txt")]) {
    try {
      const t = fs.readFileSync(p, "utf8");
      const m = t.match(/^SOIL_SERVICE_KEY\s*=\s*(.+)$/m);
      if (m) return m[1].trim().replace(/^["']|["']$/g, "");
      if (p.endsWith(".txt") && t.trim()) return t.trim().split(/\s+/)[0];
    } catch { /* missing */ }
  }
  return "";
}

const UP = "https://apis.data.go.kr/1390802/SoilEnviron/SoilCharacStat/V2";

const server = http.createServer(async (req, res) => {
  res.setHeader("Access-Control-Allow-Origin", "*");
  if (req.method === "OPTIONS") { res.writeHead(204); res.end(); return; }
  const u = new URL(req.url || "/", `http://127.0.0.1:${PORT}`);
  if (u.pathname !== "/api/soil") {
    res.writeHead(404, { "Content-Type": "application/json" });
    res.end(JSON.stringify({ error: "NOT_FOUND", message: "Use /api/soil" }));
    return;
  }
  if (req.method !== "GET") {
    res.writeHead(405, { Allow: "GET" });
    res.end("Method Not Allowed");
    return;
  }
  const op = (u.searchParams.get("op") || "").trim();
  const stdg = (u.searchParams.get("STDG_CD") || u.searchParams.get("stdg_Cd") || "").trim();
  if (!OPS.has(op) || !/^\d{10}$/.test(stdg)) {
    res.writeHead(400, { "Content-Type": "application/json", "Cache-Control": "no-store" });
    res.end(JSON.stringify({ error: "BAD_REQUEST", message: "operation 또는 STDG_CD가 올바르지 않아요." }));
    return;
  }
  const key = readKey();
  if (!key) {
    res.writeHead(503, { "Content-Type": "application/json", "Cache-Control": "no-store" });
    res.end(JSON.stringify({ error: "NOT_CONFIGURED", message: "토양 API 키가 서버에 설정되지 않았어요. (SOIL_SERVICE_KEY)" }));
    return;
  }
  const target = new URL(`${UP}/${op}`);
  target.searchParams.set("serviceKey", key);
  target.searchParams.set("STDG_CD", stdg);
  try {
    const ac = new AbortController();
    const t = setTimeout(() => ac.abort(), 12000);
    const r = await fetch(target, { signal: ac.signal, redirect: "error", headers: { Accept: "application/xml" } });
    clearTimeout(t);
    const buf = Buffer.from(await r.arrayBuffer());
    if (buf.length > 512000) {
      res.writeHead(502, { "Content-Type": "application/json" });
      res.end(JSON.stringify({ error: "TOO_LARGE", message: "응답이 너무 커요." }));
      return;
    }
    if (r.status === 401 || r.status === 403) {
      res.writeHead(502, { "Content-Type": "application/json", "Cache-Control": "no-store" });
      res.end(JSON.stringify({ error: "FORBIDDEN", message: "토양 API 인증이 거부되었어요. 키·권한을 확인하세요." }));
      return;
    }
    if (!r.ok) {
      res.writeHead(502, { "Content-Type": "application/json" });
      res.end(JSON.stringify({ error: "UPSTREAM", message: `토양 API 오류 (HTTP ${r.status}).` }));
      return;
    }
    res.writeHead(200, { "Content-Type": "application/xml; charset=utf-8", "Cache-Control": "public, max-age=300" });
    res.end(buf);
  } catch (e) {
    const aborted = e?.name === "AbortError";
    res.writeHead(504, { "Content-Type": "application/json" });
    res.end(JSON.stringify({
      error: aborted ? "TIMEOUT" : "UPSTREAM",
      message: aborted ? "토양 API 응답이 늦어요." : "토양 API에 연결하지 못했어요.",
    }));
  }
});

server.listen(PORT, "127.0.0.1", () => {
  console.log(`[soil-dev-proxy] http://127.0.0.1:${PORT}/api/soil  (key configured: ${readKey() ? "yes" : "no"})`);
});
