/** Client for same-origin /api/soil → SoilCharacStat V2 (법정동 통계, 좌표 조회 아님). */
import meta from "./soilStatMeta.json";

export type SoilErrorKind = "unconnected" | "no_data" | "auth" | "bad_request" | "network" | "upstream";

export type SoilAreaRow = { key: string; label: string; ha: number };

export type SoilStatResult = {
  op: string;
  opLabel: string;
  stdgCd: string;
  bjdNm: string;
  resultCode: string;
  resultMsg: string;
  areas: SoilAreaRow[];
  rawItem: Record<string, string>;
  spatialUnit: string;
  source: string;
  limits: string[];
};

export type SoilFetchOutcome =
  | { ok: true; data: SoilStatResult }
  | { ok: false; kind: SoilErrorKind; message: string };

export const SOIL_OPS = meta.operations as Record<string, string>;
export const SOIL_FIELD_LABELS = meta.fieldLabels as Record<string, string>;

export const SOIL_SOURCE =
  "농촌진흥청 국립농업과학원 · 공공데이터포털 토양도 기반 토양특성 통계정보 V2 (SoilCharacStat)";
export const SOIL_SPATIAL_UNIT = "법정동(행정구역) 통계 — 필지·좌표 단위 아님";
export const SOIL_LIMITS = [
  "토양 API 입력은 10자리 법정동코드(STDG_CD)만 사용합니다. 좌표는 역지오코딩으로 코드를 구한 뒤 조회합니다.",
  "면적(*_Area) 단위는 ha(헥타르) 통계값입니다. 필지 실측이 아닙니다.",
  "정원 필지와 법정동 경계가 어긋날 수 있으니 흙토람·현장 관찰과 함께 보세요.",
];

export function isStdgCd(v: string): boolean {
  return /^\d{10}$/.test(v.trim());
}

export function labelForField(key: string): string {
  return SOIL_FIELD_LABELS[key] ?? key.replace(/_Area$/, "").replace(/_/g, " ");
}

/** Minimal XML → flat tag map (first occurrence). Safe for SoilCharacStat item payloads. */
export function parseSoilXml(xml: string): {
  resultCode: string;
  resultMsg: string;
  item: Record<string, string>;
} {
  const get = (tag: string): string => {
    const re = new RegExp(`<${tag}>([^<]*)</${tag}>`, "i");
    const m = xml.match(re);
    return m ? decodeXml(m[1].trim()) : "";
  };
  const resultCode = get("result_Code") || get("resultCode");
  const resultMsg = get("result_Msg") || get("resultMsg");
  const item: Record<string, string> = {};
  // Prefer <item>...</item> block
  const itemMatch = xml.match(/<item>([\s\S]*?)<\/item>/i);
  const block = itemMatch ? itemMatch[1] : xml;
  const tagRe = /<([A-Za-z][A-Za-z0-9_]*)>([^<]*)<\/\1>/g;
  let m: RegExpExecArray | null;
  while ((m = tagRe.exec(block))) {
    const k = m[1];
    if (/^(result_Code|result_Msg|resultCode|resultMsg)$/i.test(k)) continue;
    item[k] = decodeXml(m[2].trim());
  }
  return { resultCode, resultMsg, item };
}

function decodeXml(s: string): string {
  return s
    .replace(/&lt;/g, "<")
    .replace(/&gt;/g, ">")
    .replace(/&quot;/g, '"')
    .replace(/&apos;/g, "'")
    .replace(/&amp;/g, "&");
}

export function itemToAreas(item: Record<string, string>): SoilAreaRow[] {
  const rows: SoilAreaRow[] = [];
  for (const [key, val] of Object.entries(item)) {
    if (!/_Area$/i.test(key)) continue;
    const ha = Number(val);
    if (!Number.isFinite(ha)) continue;
    rows.push({ key, label: labelForField(key), ha });
  }
  rows.sort((a, b) => b.ha - a.ha);
  return rows;
}

export function classifyHttpError(status: number, body: { error?: string; message?: string } | null): SoilFetchOutcome {
  const msg = body?.message || `요청 실패 (${status})`;
  const code = body?.error;
  if (status === 503 || code === "NOT_CONFIGURED") {
    return { ok: false, kind: "unconnected", message: msg };
  }
  if (status === 502 && (code === "FORBIDDEN" || /인증|키/.test(msg))) {
    return { ok: false, kind: "auth", message: msg };
  }
  if (status === 400 || code === "BAD_REQUEST") {
    return { ok: false, kind: "bad_request", message: msg };
  }
  if (status >= 500) {
    return { ok: false, kind: "upstream", message: msg };
  }
  return { ok: false, kind: "network", message: msg };
}

export async function fetchSoilStat(op: string, stdgCd: string, signal?: AbortSignal): Promise<SoilFetchOutcome> {
  const stdg = stdgCd.trim();
  if (!op || !(op in SOIL_OPS)) {
    return { ok: false, kind: "bad_request", message: "지원하지 않는 토양 통계 항목이에요." };
  }
  if (!isStdgCd(stdg)) {
    return { ok: false, kind: "bad_request", message: "법정동코드는 숫자 10자리여야 해요." };
  }
  let res: Response;
  try {
    const q = new URLSearchParams({ op, STDG_CD: stdg });
    res = await fetch(`/api/soil?${q}`, { signal, headers: { Accept: "application/xml, application/json" } });
  } catch (e) {
    if ((e as { name?: string })?.name === "AbortError") throw e;
    return { ok: false, kind: "network", message: "토양 통계 서버에 연결하지 못했어요. 로컬 프록시·배포 설정을 확인하세요." };
  }

  const ct = res.headers.get("content-type") || "";
  if (!res.ok) {
    let body: { error?: string; message?: string } | null = null;
    if (ct.includes("json")) {
      try { body = (await res.json()) as { error?: string; message?: string }; } catch { /* ignore */ }
    }
    return classifyHttpError(res.status, body);
  }

  const xml = await res.text();
  const { resultCode, resultMsg, item } = parseSoilXml(xml);
  if (resultCode && resultCode !== "200" && resultCode !== "00" && resultCode !== "0") {
    // Upstream business error inside 200 XML
    if (/SERVICE_KEY|AUTH|인증|FORBIDDEN|UNAUTHORIZED/i.test(resultMsg + resultCode)) {
      return { ok: false, kind: "auth", message: resultMsg || `인증 오류 (${resultCode})` };
    }
    return { ok: false, kind: "upstream", message: resultMsg || `결과코드 ${resultCode}` };
  }

  const areas = itemToAreas(item);
  const bjdNm = item.bjd_Nm || item.bjdNm || "";
  const stdgOut = item.stdg_Cd || item.STDG_CD || stdg;
  if (!areas.length && !bjdNm && !stdgOut) {
    return { ok: false, kind: "no_data", message: "해당 법정동 토양 통계가 없어요." };
  }

  return {
    ok: true,
    data: {
      op,
      opLabel: SOIL_OPS[op] || op,
      stdgCd: stdgOut,
      bjdNm,
      resultCode: resultCode || "200",
      resultMsg: resultMsg || "OK",
      areas,
      rawItem: item,
      spatialUnit: SOIL_SPATIAL_UNIT,
      source: SOIL_SOURCE,
      limits: SOIL_LIMITS,
    },
  };
}
