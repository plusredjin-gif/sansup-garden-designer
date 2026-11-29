import { fetchSoilStat, type SoilProxyEnv } from "../_lib/soilProxy";

type PagesContext = {
  request: Request;
  env: SoilProxyEnv;
  waitUntil?: (p: Promise<unknown>) => void;
};

/** Match public/_headers baseline for API responses too. */
const SECURITY_HEADERS: Record<string, string> = {
  "X-Content-Type-Options": "nosniff",
  "Referrer-Policy": "strict-origin-when-cross-origin",
  "X-Frame-Options": "DENY",
  "Permissions-Policy": "camera=(), microphone=(), geolocation=(self)",
  "Content-Security-Policy": "default-src 'none'; frame-ancestors 'none'; base-uri 'none'",
};

function withSec(headers: Record<string, string> = {}): Headers {
  const h = new Headers(headers);
  for (const [k, v] of Object.entries(SECURITY_HEADERS)) h.set(k, v);
  return h;
}


/**
 * GET /api/soil?op=getSoilDrngGradSpecificInfo&STDG_CD=5271033000
 * Same-origin proxy: allowlisted op + 10-digit STDG_CD only. Key from env, never in response.
 */
export async function onRequestGet(context: PagesContext): Promise<Response> {
  const url = new URL(context.request.url);
  const op = (url.searchParams.get("op") ?? "").trim();
  const stdg = (url.searchParams.get("STDG_CD") ?? url.searchParams.get("stdg_Cd") ?? "").trim();

  const result = await fetchSoilStat(op, stdg, context.env);
  if (!result.ok) {
    return Response.json(
      { error: result.code, message: result.message },
      {
        status: result.status,
        headers: withSec({ "Cache-Control": "no-store" }),
      },
    );
  }
  return new Response(result.xml, {
    status: 200,
    headers: withSec({
      "Content-Type": "application/xml; charset=utf-8",
      "Cache-Control": result.cached ? "public, max-age=3600" : "public, max-age=300",
      "X-Soil-Cache": result.cached ? "HIT" : "MISS",
    }),
  });
}

export async function onRequest(context: PagesContext): Promise<Response> {
  if (context.request.method === "GET") return onRequestGet(context);
  return new Response("Method Not Allowed", { status: 405, headers: withSec({ Allow: "GET" }) });
}
