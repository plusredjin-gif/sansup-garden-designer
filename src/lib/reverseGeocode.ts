/**
 * 좌표 → 주소·법정동코드 (VWorld Geocoder getAddress).
 * 법정동코드는 parcel 결과 structure.level4LC (10자리)만 사용.
 * level4AC는 행정동코드라 토양 STDG_CD에 쓰지 않는다.
 */
import { getKey, hasKey } from "./vworld";

export type LegalDongHit = {
  lon: number;
  lat: number;
  addressText: string;
  roadText?: string;
  legalDongName: string;
  legalDongCode: string; // 10-digit 법정동
  adminDongName?: string;
  adminDongCode?: string; // 행정동 — 표시만, 토양 조회에 사용 금지
  source: "vworld" | "demo";
};

export type ReverseGeoOutcome =
  | { ok: true; hit: LegalDongHit }
  | {
      ok: false;
      kind: "no_key" | "outside_kr" | "no_legal" | "network" | "timeout" | "denied";
      message: string;
    };

/** 대략적 한반도  Bounding box (제주·울릉 포함). 밖이면 토양 법정동 조회 불가. */
export function isRoughlyKorea(lon: number, lat: number): boolean {
  return lon >= 124.5 && lon <= 132.2 && lat >= 33.0 && lat <= 43.2;
}

function jsonp(url: string, timeoutMs = 12000): Promise<unknown> {
  return new Promise((resolve, reject) => {
    const cb = `__vw_rg_${Date.now()}_${Math.floor(Math.random() * 1e6)}`;
    const s = document.createElement("script");
    const w = window as unknown as Record<string, unknown>;
    const done = () => {
      try {
        delete w[cb];
      } catch {
        /* ignore */
      }
      s.remove();
      clearTimeout(t);
    };
    const t = setTimeout(() => {
      done();
      reject(new Error("timeout"));
    }, timeoutMs);
    w[cb] = (data: unknown) => {
      done();
      resolve(data);
    };
    s.onerror = () => {
      done();
      reject(new Error("network"));
    };
    s.src = `${url}${url.includes("?") ? "&" : "?"}callback=${cb}`;
    document.head.appendChild(s);
  });
}

type VwStructure = {
  level0?: string;
  level1?: string;
  level2?: string;
  level3?: string;
  level4L?: string;
  level4LC?: string;
  level4A?: string;
  level4AC?: string;
  level5?: string;
  detail?: string;
};
type VwItem = { type?: string; text?: string; structure?: VwStructure };

function pickLegal(items: VwItem[]): { parcel?: VwItem; road?: VwItem; code?: string; name?: string } {
  const parcel = items.find((it) => String(it.type).toLowerCase() === "parcel");
  const road = items.find((it) => String(it.type).toLowerCase() === "road");
  // Prefer parcel level4LC when 10-digit 법정동
  const candidates: Array<{ code: string; name: string }> = [];
  for (const it of [parcel, road].filter(Boolean) as VwItem[]) {
    const st = it.structure;
    if (!st) continue;
    const code = (st.level4LC || "").trim();
    if (/^\d{10}$/.test(code)) {
      candidates.push({ code, name: (st.level4L || "").trim() || (it.text || "") });
    }
  }
  // Some road results put 법정동 in level3 + need different code — only accept 10-digit LC
  return { parcel, road, code: candidates[0]?.code, name: candidates[0]?.name };
}

/** Demo reverse geocode when VWorld key missing (known sample points only). */
const DEMO_HITS: LegalDongHit[] = [
  {
    lon: 127.1107,
    lat: 37.4005,
    addressText: "경기도 성남시 분당구 삼평동 (데모)",
    legalDongName: "삼평동",
    legalDongCode: "4113510900",
    source: "demo",
  },
  {
    lon: 127.8886,
    lat: 37.6971,
    addressText: "강원특별자치도 홍천군 홍천읍 희망리 (데모)",
    legalDongName: "홍천읍",
    legalDongCode: "5172025023",
    source: "demo",
  },
];

function nearestDemo(lon: number, lat: number): LegalDongHit | null {
  let best: LegalDongHit | null = null;
  let bestD = Infinity;
  for (const h of DEMO_HITS) {
    const d = (h.lon - lon) ** 2 + (h.lat - lat) ** 2;
    if (d < bestD) {
      bestD = d;
      best = h;
    }
  }
  // ~25km² threshold in deg² rough
  return bestD < 0.05 ? best : null;
}

export async function reverseGeocodeLegalDong(
  lon: number,
  lat: number,
  signal?: AbortSignal,
): Promise<ReverseGeoOutcome> {
  if (!Number.isFinite(lon) || !Number.isFinite(lat)) {
    return { ok: false, kind: "outside_kr", message: "좌표가 올바르지 않아요." };
  }
  if (!isRoughlyKorea(lon, lat)) {
    return {
      ok: false,
      kind: "outside_kr",
      message: "대한민국 밖 좌표로는 법정동·토양 통계를 조회할 수 없어요.",
    };
  }
  if (signal?.aborted) {
    return { ok: false, kind: "network", message: "요청이 취소됐어요." };
  }

  if (!hasKey()) {
    const demo = nearestDemo(lon, lat);
    if (demo) {
      return {
        ok: true,
        hit: { ...demo, lon, lat },
      };
    }
    return {
      ok: false,
      kind: "no_key",
      message: "브이월드 키가 없어 역지오코딩을 못 해요. 법정동코드 10자리를 직접 입력하거나 VITE_VWORLD_KEY를 설정하세요.",
    };
  }

  const params = new URLSearchParams({
    service: "address",
    request: "getAddress",
    version: "2.0",
    crs: "EPSG:4326",
    type: "BOTH",
    point: `${lon},${lat}`,
    format: "json",
    errorformat: "json",
    key: getKey()!,
  });
  // domain helps some VWorld keys
  try {
    params.set("domain", location.hostname);
  } catch {
    /* ignore */
  }

  let json: unknown;
  try {
    json = await jsonp(`https://api.vworld.kr/req/address?${params.toString()}`);
  } catch (e) {
    const msg = e instanceof Error ? e.message : String(e);
    if (msg === "timeout") {
      return { ok: false, kind: "timeout", message: "주소 조회가 시간 초과됐어요. 잠시 후 다시 눌러 주세요." };
    }
    return { ok: false, kind: "network", message: "브이월드 주소 조회에 실패했어요." };
  }

  if (signal?.aborted) {
    return { ok: false, kind: "network", message: "요청이 취소됐어요." };
  }

  const resp = (json as { response?: { status?: string; result?: VwItem[] | VwItem } })?.response;
  const status = String(resp?.status || "");
  if (status && status !== "OK") {
    return {
      ok: false,
      kind: status.toUpperCase().includes("AUTH") || status.includes("KEY") ? "denied" : "no_legal",
      message: `주소 조회 상태: ${status}`,
    };
  }
  const raw = resp?.result;
  const items: VwItem[] = Array.isArray(raw) ? raw : raw ? [raw] : [];
  const picked = pickLegal(items);
  if (!picked.code) {
    return {
      ok: false,
      kind: "no_legal",
      message: "이 좌표에서 10자리 법정동코드를 찾지 못했어요. 코드를 직접 입력해 주세요.",
    };
  }
  const parcel = picked.parcel;
  const road = picked.road;
  const st = (parcel?.structure || road?.structure) as VwStructure | undefined;
  return {
    ok: true,
    hit: {
      lon,
      lat,
      addressText: parcel?.text || road?.text || "",
      roadText: road?.text,
      legalDongName: picked.name || st?.level4L || "",
      legalDongCode: picked.code,
      adminDongName: st?.level4A || undefined,
      adminDongCode: st?.level4AC && /^\d{10}$/.test(st.level4AC) ? st.level4AC : undefined,
      source: "vworld",
    },
  };
}
