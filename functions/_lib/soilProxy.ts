import { UPSTREAM_BASE, UPSTREAM_HOST, isSoilOp, isStdgCd } from "./soilAllowlist";

export type SoilProxyOk = { ok: true; status: number; xml: string; cached: boolean };
export type SoilProxyErr = {
  ok: false;
  status: number;
  code: "BAD_REQUEST" | "NOT_CONFIGURED" | "UPSTREAM" | "TIMEOUT" | "TOO_LARGE" | "FORBIDDEN";
  message: string;
};
export type SoilProxyResult = SoilProxyOk | SoilProxyErr;

const MAX_BYTES = 512_000;
const TIMEOUT_MS = 25_000;
const CACHE_TTL_MS = 6 * 60 * 60 * 1000; // 6h district stats

type CacheEntry = { at: number; xml: string; status: number };
const memCache = new Map<string, CacheEntry>();

export type SoilProxyEnv = { SOIL_SERVICE_KEY?: string };

function cacheKey(op: string, stdg: string): string {
  return `${op}|${stdg}`;
}

/** Build allowlisted upstream URL. Never logs the key. */
export function buildUpstreamUrl(op: string, stdg: string, key: string): string {
  const u = new URL(`https://${UPSTREAM_HOST}${UPSTREAM_BASE}/${op}`);
  u.searchParams.set("serviceKey", key);
  u.searchParams.set("STDG_CD", stdg);
  return u.toString();
}

export async function fetchSoilStat(
  op: string,
  stdg: string,
  env: SoilProxyEnv,
  fetchImpl: typeof fetch = fetch,
): Promise<SoilProxyResult> {
  if (!isSoilOp(op) || !isStdgCd(stdg)) {
    return { ok: false, status: 400, code: "BAD_REQUEST", message: "operation 또는 STDG_CD가 올바르지 않아요." };
  }
  const key = (env.SOIL_SERVICE_KEY ?? "").trim();
  if (!key) {
    return {
      ok: false,
      status: 503,
      code: "NOT_CONFIGURED",
      message: "토양 API 키가 서버에 설정되지 않았어요. (SOIL_SERVICE_KEY)",
    };
  }

  const ck = cacheKey(op, stdg);
  const hit = memCache.get(ck);
  if (hit && Date.now() - hit.at < CACHE_TTL_MS) {
    return { ok: true, status: hit.status, xml: hit.xml, cached: true };
  }

  const urls = [
    buildUpstreamUrl(op, stdg, key),
    buildUpstreamUrl(op, stdg, key).replace("https://", "http://"),
  ];
  let lastErr: SoilProxyErr | null = null;
  for (const url of urls) {
    const ac = new AbortController();
    const timer = setTimeout(() => ac.abort(), TIMEOUT_MS);
    try {
      const res = await fetchImpl(url, {
        method: "GET",
        signal: ac.signal,
        headers: {
          Accept: "application/xml, text/xml, */*",
          "User-Agent": "PlusTreeGarden/1.0 (Cloudflare Pages Functions; soil-stat proxy)",
        },
        redirect: "follow",
      });
      const buf = await res.arrayBuffer();
      if (buf.byteLength > MAX_BYTES) {
        lastErr = { ok: false, status: 502, code: "TOO_LARGE", message: "응답이 너무 커요." };
        continue;
      }
      const xml = new TextDecoder("utf-8").decode(buf);
      if (res.status === 401 || res.status === 403) {
        return { ok: false, status: 502, code: "FORBIDDEN", message: "토양 API 인증이 거부되었어요. 키·권한을 확인하세요." };
      }
      if (!res.ok) {
        lastErr = { ok: false, status: 502, code: "UPSTREAM", message: `토양 API 오류 (HTTP ${res.status}).` };
        continue;
      }
      memCache.set(ck, { at: Date.now(), xml, status: res.status });
      return { ok: true, status: res.status, xml, cached: false };
    } catch (e) {
      const aborted = (e as { name?: string })?.name === "AbortError";
      lastErr = {
        ok: false,
        status: 504,
        code: aborted ? "TIMEOUT" : "UPSTREAM",
        message: aborted ? "토양 API 응답이 늦어요." : "토양 API에 연결하지 못했어요.",
      };
    } finally {
      clearTimeout(timer);
    }
  }
  return lastErr ?? { ok: false, status: 504, code: "UPSTREAM", message: "토양 API에 연결하지 못했어요." };
}

/** Test helper */
export function _clearSoilCache() {
  memCache.clear();
}
