import localforage from "localforage";
import type { AutosaveRecord, FeatureKind, GardenFeature, GardenFile, Geometry, PhotoPlacement } from "../types/garden";
import { sanitizeFilename } from "./filename";

const store = localforage.createInstance({ name: "permaculture-garden", storeName: "autosave" });

export async function saveAutosave(file: GardenFile): Promise<void> {
  const rec: AutosaveRecord = { id: "current", file, savedAt: new Date().toISOString() };
  await store.setItem("current", rec);
}

export async function loadAutosave(): Promise<GardenFile | null> {
  const rec = await store.getItem<AutosaveRecord>("current");
  return rec?.file ?? null;
}

export function gardenFilename(file: GardenFile): string {
  return `${sanitizeFilename(file.meta.name)}.garden.json`;
}

export function downloadGarden(file: GardenFile): GardenFile {
  const out: GardenFile = { ...file, meta: { ...file.meta, updatedAt: new Date().toISOString() } };
  const blob = new Blob([JSON.stringify(out, null, 2)], { type: "application/json" });
  const a = document.createElement("a");
  a.href = URL.createObjectURL(blob);
  a.download = gardenFilename(out);
  document.body.appendChild(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(a.href), 1000);
  return out;
}

const KINDS = new Set<FeatureKind>([
  "boundary", "zone", "bed", "pond", "tree", "path",
  "house", "micro", "plant", "sector", "water-flow", "wind", "sun",
]);
const DRIVE_ID_RE = /^[a-zA-Z0-9_-]{10,128}$/;
const DATA_IMAGE_PREFIX_RE = /^data:image\/(png|jpeg|jpg|webp);base64,/i;
const MAX_FEATURES = 20_000;
const MAX_TEXT = 2_000_000;

function isFiniteNum(n: unknown): n is number {
  return typeof n === "number" && Number.isFinite(n);
}
function isLonLat(p: unknown): p is [number, number] {
  return Array.isArray(p) && p.length >= 2 && isFiniteNum(p[0]) && isFiniteNum(p[1]);
}
function parseGeometry(raw: unknown): Geometry | null {
  if (!raw || typeof raw !== "object") return null;
  const g = raw as { type?: unknown; coordinates?: unknown };
  if (g.type === "Point" && isLonLat(g.coordinates)) {
    return { type: "Point", coordinates: [g.coordinates[0], g.coordinates[1]] };
  }
  if (g.type === "LineString" && Array.isArray(g.coordinates)) {
    const coords = g.coordinates.filter(isLonLat).map((c) => [c[0], c[1]]);
    if (coords.length < 2) return null;
    return { type: "LineString", coordinates: coords };
  }
  if (g.type === "Polygon" && Array.isArray(g.coordinates)) {
    const rings = (g.coordinates as unknown[]).map((ring) => {
      if (!Array.isArray(ring)) return null;
      const pts = ring.filter(isLonLat).map((c) => [c[0], c[1]]);
      return pts.length >= 3 ? pts : null;
    });
    if (rings.some((r) => !r)) return null;
    return { type: "Polygon", coordinates: rings as number[][][] };
  }
  return null;
}

function parseFeature(raw: unknown): GardenFeature | null {
  if (!raw || typeof raw !== "object") return null;
  const f = raw as Record<string, unknown>;
  if (typeof f.id !== "string" || f.id.length === 0 || f.id.length > 200) return null;
  if (typeof f.kind !== "string" || !KINDS.has(f.kind as FeatureKind)) return null;
  const geometry = parseGeometry(f.geometry);
  if (!geometry) return null;
  const props = (f.props && typeof f.props === "object" ? f.props : {}) as GardenFeature["props"];
  // 문자열 필드에 HTML/스크립트 패턴이 있어도 렌더 시 텍스트로만 쓰이지만, 과도한 길이만 자름
  const cleanProps: GardenFeature["props"] = { ...props };
  for (const k of Object.keys(cleanProps) as (keyof typeof cleanProps)[]) {
    const v = cleanProps[k];
    if (typeof v === "string" && v.length > 4000) (cleanProps as Record<string, unknown>)[k] = v.slice(0, 4000);
  }
  return { id: f.id, kind: f.kind as FeatureKind, geometry, props: cleanProps };
}

function parsePhoto(raw: unknown): PhotoPlacement | undefined {
  if (!raw || typeof raw !== "object") return undefined;
  const p = raw as Record<string, unknown>;
  if (typeof p.id !== "string" || typeof p.name !== "string") return undefined;
  if (!isFiniteNum(p.widthPx) || !isFiniteNum(p.heightPx) || !isFiniteNum(p.mPerPx) || !isFiniteNum(p.rotationDeg) || !isFiniteNum(p.opacity)) return undefined;
  if (!Array.isArray(p.center) || !isLonLat(p.center)) return undefined;
  const driveFileId = typeof p.driveFileId === "string" && DRIVE_ID_RE.test(p.driveFileId) ? p.driveFileId : undefined;
  return {
    id: p.id.slice(0, 200),
    name: String(p.name).slice(0, 500),
    widthPx: p.widthPx,
    heightPx: p.heightPx,
    fileBytes: isFiniteNum(p.fileBytes) ? p.fileBytes : undefined,
    center: [p.center[0], p.center[1]],
    mPerPx: p.mPerPx,
    rotationDeg: p.rotationDeg,
    aspectY: isFiniteNum(p.aspectY) ? p.aspectY : undefined,
    opacity: Math.min(1, Math.max(0, p.opacity)),
    visible: Boolean(p.visible),
    hideSatellite: p.hideSatellite ? true : undefined,
    source: p.source === "worldfile" || p.source === "2point" || p.source === "manual" ? p.source : "manual",
    crs: typeof p.crs === "string" ? (p.crs as PhotoPlacement["crs"]) : undefined,
    driveFileId,
  };
}

/** 로컬·드라이브·파일 입력 경계. 형식이 아니면 던지고, 허용된 필드만 남긴다. */
export function parseGardenFile(text: string): GardenFile {
  if (typeof text !== "string" || text.length > MAX_TEXT) throw new Error("정원 파일이 너무 크거나 비어 있어요.");
  let raw: unknown;
  try { raw = JSON.parse(text); } catch { throw new Error("정원 파일 형식이 아니에요."); }
  if (!raw || typeof raw !== "object") throw new Error("정원 파일 형식이 아니에요.");
  const f = raw as Record<string, unknown>;
  if (f.schemaVersion !== 1) throw new Error("정원 파일 형식이 아니에요.");
  const metaIn = f.meta as Record<string, unknown> | undefined;
  const placeIn = f.place as Record<string, unknown> | undefined;
  if (!metaIn || !placeIn) throw new Error("정원 파일 형식이 아니에요.");
  if (typeof metaIn.name !== "string") throw new Error("정원 이름이 없어요.");
  const center = placeIn.center as { lon?: unknown; lat?: unknown } | undefined;
  if (!center || !isFiniteNum(center.lon) || !isFiniteNum(center.lat)) throw new Error("위치 정보가 올바르지 않아요.");
  const bboxIn = placeIn.bbox as Record<string, unknown> | undefined;
  const bbox = {
    west: isFiniteNum(bboxIn?.west) ? bboxIn!.west as number : center.lon - 0.001,
    south: isFiniteNum(bboxIn?.south) ? bboxIn!.south as number : center.lat - 0.001,
    east: isFiniteNum(bboxIn?.east) ? bboxIn!.east as number : center.lon + 0.001,
    north: isFiniteNum(bboxIn?.north) ? bboxIn!.north as number : center.lat + 0.001,
  };
  const featuresRaw = Array.isArray(f.features) ? f.features : [];
  if (featuresRaw.length > MAX_FEATURES) throw new Error("객체가 너무 많아요.");
  const features: GardenFeature[] = [];
  for (const item of featuresRaw) {
    const feat = parseFeature(item);
    if (feat) features.push(feat);
  }
  let photoData: string | undefined;
  if (typeof f.photoData === "string") {
    // http(s) 원격 URL·스크립트 금지. data:image/...;base64 만 허용.
    if (!DATA_IMAGE_PREFIX_RE.test(f.photoData.slice(0, 64))) throw new Error("사진 데이터가 올바르지 않아요.");
    photoData = f.photoData;
  }
  const purpose = typeof metaIn.purpose === "string" ? metaIn.purpose
    : typeof metaIn.notes === "string" ? metaIn.notes : undefined;
  const cloudIn = f.cloud as { driveFileId?: unknown } | undefined;
  const cloud = cloudIn && typeof cloudIn.driveFileId === "string" && DRIVE_ID_RE.test(cloudIn.driveFileId)
    ? { driveFileId: cloudIn.driveFileId } : undefined;

  const out: GardenFile = {
    schemaVersion: 1,
    meta: {
      name: metaIn.name.slice(0, 200),
      author: typeof metaIn.author === "string" ? metaIn.author.slice(0, 200) : undefined,
      createdAt: typeof metaIn.createdAt === "string" ? metaIn.createdAt : new Date().toISOString(),
      updatedAt: typeof metaIn.updatedAt === "string" ? metaIn.updatedAt : new Date().toISOString(),
      addressText: typeof metaIn.addressText === "string" ? metaIn.addressText.slice(0, 500) : undefined,
      areaM2: isFiniteNum(metaIn.areaM2) ? metaIn.areaM2 : undefined,
      purpose: purpose?.slice(0, 4000),
      climateZone: typeof metaIn.climateZone === "string" ? metaIn.climateZone.slice(0, 100) : undefined,
      northDeg: isFiniteNum(metaIn.northDeg) ? metaIn.northDeg : 0,
    },
    place: {
      query: typeof placeIn.query === "string" ? placeIn.query.slice(0, 500) : undefined,
      addressRoad: typeof placeIn.addressRoad === "string" ? placeIn.addressRoad.slice(0, 500) : undefined,
      addressParcel: typeof placeIn.addressParcel === "string" ? placeIn.addressParcel.slice(0, 500) : undefined,
      center: { lon: center.lon, lat: center.lat },
      bbox,
      zoom: isFiniteNum(placeIn.zoom) ? placeIn.zoom : 18,
      basemap: {
        provider: placeIn.basemap && typeof placeIn.basemap === "object" && (placeIn.basemap as { provider?: string }).provider === "mock-esri"
          ? "mock-esri" : "vworld-satellite",
        attribution: "브이월드(국토교통부)",
      },
    },
    features,
    photo: parsePhoto(f.photo),
    photoData,
    cloud,
  };
  return out;
}
