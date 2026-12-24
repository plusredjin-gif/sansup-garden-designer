// tests/auth_security.test.ts
import test from "node:test";
import assert from "node:assert/strict";

// src/lib/storage.ts
import localforage from "localforage";
var store = localforage.createInstance({ name: "permaculture-garden", storeName: "autosave" });
var KINDS = /* @__PURE__ */ new Set([
  "boundary",
  "zone",
  "bed",
  "pond",
  "tree",
  "path",
  "house",
  "micro",
  "plant",
  "sector",
  "water-flow",
  "wind",
  "sun"
]);
var DRIVE_ID_RE = /^[a-zA-Z0-9_-]{10,128}$/;
var DATA_IMAGE_PREFIX_RE = /^data:image\/(png|jpeg|jpg|webp);base64,/i;
var MAX_FEATURES = 2e4;
var MAX_TEXT = 2e6;
function isFiniteNum(n) {
  return typeof n === "number" && Number.isFinite(n);
}
function isLonLat(p) {
  return Array.isArray(p) && p.length >= 2 && isFiniteNum(p[0]) && isFiniteNum(p[1]);
}
function parseGeometry(raw) {
  if (!raw || typeof raw !== "object") return null;
  const g = raw;
  if (g.type === "Point" && isLonLat(g.coordinates)) {
    return { type: "Point", coordinates: [g.coordinates[0], g.coordinates[1]] };
  }
  if (g.type === "LineString" && Array.isArray(g.coordinates)) {
    const coords = g.coordinates.filter(isLonLat).map((c) => [c[0], c[1]]);
    if (coords.length < 2) return null;
    return { type: "LineString", coordinates: coords };
  }
  if (g.type === "Polygon" && Array.isArray(g.coordinates)) {
    const rings = g.coordinates.map((ring) => {
      if (!Array.isArray(ring)) return null;
      const pts = ring.filter(isLonLat).map((c) => [c[0], c[1]]);
      return pts.length >= 3 ? pts : null;
    });
    if (rings.some((r) => !r)) return null;
    return { type: "Polygon", coordinates: rings };
  }
  return null;
}
function parseFeature(raw) {
  if (!raw || typeof raw !== "object") return null;
  const f = raw;
  if (typeof f.id !== "string" || f.id.length === 0 || f.id.length > 200) return null;
  if (typeof f.kind !== "string" || !KINDS.has(f.kind)) return null;
  const geometry = parseGeometry(f.geometry);
  if (!geometry) return null;
  const props = f.props && typeof f.props === "object" ? f.props : {};
  const cleanProps = { ...props };
  for (const k of Object.keys(cleanProps)) {
    const v = cleanProps[k];
    if (typeof v === "string" && v.length > 4e3) cleanProps[k] = v.slice(0, 4e3);
  }
  return { id: f.id, kind: f.kind, geometry, props: cleanProps };
}
function parsePhoto(raw) {
  if (!raw || typeof raw !== "object") return void 0;
  const p = raw;
  if (typeof p.id !== "string" || typeof p.name !== "string") return void 0;
  if (!isFiniteNum(p.widthPx) || !isFiniteNum(p.heightPx) || !isFiniteNum(p.mPerPx) || !isFiniteNum(p.rotationDeg) || !isFiniteNum(p.opacity)) return void 0;
  if (!Array.isArray(p.center) || !isLonLat(p.center)) return void 0;
  const driveFileId = typeof p.driveFileId === "string" && DRIVE_ID_RE.test(p.driveFileId) ? p.driveFileId : void 0;
  return {
    id: p.id.slice(0, 200),
    name: String(p.name).slice(0, 500),
    widthPx: p.widthPx,
    heightPx: p.heightPx,
    fileBytes: isFiniteNum(p.fileBytes) ? p.fileBytes : void 0,
    center: [p.center[0], p.center[1]],
    mPerPx: p.mPerPx,
    rotationDeg: p.rotationDeg,
    aspectY: isFiniteNum(p.aspectY) ? p.aspectY : void 0,
    opacity: Math.min(1, Math.max(0, p.opacity)),
    visible: Boolean(p.visible),
    hideSatellite: p.hideSatellite ? true : void 0,
    source: p.source === "worldfile" || p.source === "2point" || p.source === "manual" ? p.source : "manual",
    crs: typeof p.crs === "string" ? p.crs : void 0,
    driveFileId
  };
}
function parseGardenFile(text) {
  if (typeof text !== "string" || text.length > MAX_TEXT) throw new Error("\uC815\uC6D0 \uD30C\uC77C\uC774 \uB108\uBB34 \uD06C\uAC70\uB098 \uBE44\uC5B4 \uC788\uC5B4\uC694.");
  let raw;
  try {
    raw = JSON.parse(text);
  } catch {
    throw new Error("\uC815\uC6D0 \uD30C\uC77C \uD615\uC2DD\uC774 \uC544\uB2C8\uC5D0\uC694.");
  }
  if (!raw || typeof raw !== "object") throw new Error("\uC815\uC6D0 \uD30C\uC77C \uD615\uC2DD\uC774 \uC544\uB2C8\uC5D0\uC694.");
  const f = raw;
  if (f.schemaVersion !== 1) throw new Error("\uC815\uC6D0 \uD30C\uC77C \uD615\uC2DD\uC774 \uC544\uB2C8\uC5D0\uC694.");
  const metaIn = f.meta;
  const placeIn = f.place;
  if (!metaIn || !placeIn) throw new Error("\uC815\uC6D0 \uD30C\uC77C \uD615\uC2DD\uC774 \uC544\uB2C8\uC5D0\uC694.");
  if (typeof metaIn.name !== "string") throw new Error("\uC815\uC6D0 \uC774\uB984\uC774 \uC5C6\uC5B4\uC694.");
  const center = placeIn.center;
  if (!center || !isFiniteNum(center.lon) || !isFiniteNum(center.lat)) throw new Error("\uC704\uCE58 \uC815\uBCF4\uAC00 \uC62C\uBC14\uB974\uC9C0 \uC54A\uC544\uC694.");
  const bboxIn = placeIn.bbox;
  const bbox = {
    west: isFiniteNum(bboxIn?.west) ? bboxIn.west : center.lon - 1e-3,
    south: isFiniteNum(bboxIn?.south) ? bboxIn.south : center.lat - 1e-3,
    east: isFiniteNum(bboxIn?.east) ? bboxIn.east : center.lon + 1e-3,
    north: isFiniteNum(bboxIn?.north) ? bboxIn.north : center.lat + 1e-3
  };
  const featuresRaw = Array.isArray(f.features) ? f.features : [];
  if (featuresRaw.length > MAX_FEATURES) throw new Error("\uAC1D\uCCB4\uAC00 \uB108\uBB34 \uB9CE\uC544\uC694.");
  const features = [];
  for (const item of featuresRaw) {
    const feat = parseFeature(item);
    if (feat) features.push(feat);
  }
  let photoData;
  if (typeof f.photoData === "string") {
    if (!DATA_IMAGE_PREFIX_RE.test(f.photoData.slice(0, 64))) throw new Error("\uC0AC\uC9C4 \uB370\uC774\uD130\uAC00 \uC62C\uBC14\uB974\uC9C0 \uC54A\uC544\uC694.");
    photoData = f.photoData;
  }
  const purpose = typeof metaIn.purpose === "string" ? metaIn.purpose : typeof metaIn.notes === "string" ? metaIn.notes : void 0;
  const cloudIn = f.cloud;
  const cloud = cloudIn && typeof cloudIn.driveFileId === "string" && DRIVE_ID_RE.test(cloudIn.driveFileId) ? { driveFileId: cloudIn.driveFileId } : void 0;
  const out = {
    schemaVersion: 1,
    meta: {
      name: metaIn.name.slice(0, 200),
      author: typeof metaIn.author === "string" ? metaIn.author.slice(0, 200) : void 0,
      createdAt: typeof metaIn.createdAt === "string" ? metaIn.createdAt : (/* @__PURE__ */ new Date()).toISOString(),
      updatedAt: typeof metaIn.updatedAt === "string" ? metaIn.updatedAt : (/* @__PURE__ */ new Date()).toISOString(),
      addressText: typeof metaIn.addressText === "string" ? metaIn.addressText.slice(0, 500) : void 0,
      areaM2: isFiniteNum(metaIn.areaM2) ? metaIn.areaM2 : void 0,
      purpose: purpose?.slice(0, 4e3),
      climateZone: typeof metaIn.climateZone === "string" ? metaIn.climateZone.slice(0, 100) : void 0,
      northDeg: isFiniteNum(metaIn.northDeg) ? metaIn.northDeg : 0
    },
    place: {
      query: typeof placeIn.query === "string" ? placeIn.query.slice(0, 500) : void 0,
      addressRoad: typeof placeIn.addressRoad === "string" ? placeIn.addressRoad.slice(0, 500) : void 0,
      addressParcel: typeof placeIn.addressParcel === "string" ? placeIn.addressParcel.slice(0, 500) : void 0,
      center: { lon: center.lon, lat: center.lat },
      bbox,
      zoom: isFiniteNum(placeIn.zoom) ? placeIn.zoom : 18,
      basemap: {
        provider: placeIn.basemap && typeof placeIn.basemap === "object" && placeIn.basemap.provider === "mock-esri" ? "mock-esri" : "vworld-satellite",
        attribution: "\uBE0C\uC774\uC6D4\uB4DC(\uAD6D\uD1A0\uAD50\uD1B5\uBD80)"
      }
    },
    features,
    photo: parsePhoto(f.photo),
    photoData,
    cloud
  };
  return out;
}

// tests/auth_security.test.ts
var base = {
  schemaVersion: 1,
  meta: { name: "\uC2DC\uD5D8\uC815\uC6D0", createdAt: "2026-01-01T00:00:00.000Z", updatedAt: "2026-01-01T00:00:00.000Z", northDeg: 0 },
  place: { center: { lon: 127.1, lat: 37.5 }, zoom: 18, bbox: { west: 127, east: 127.2, south: 37.4, north: 37.6 }, basemap: { provider: "vworld-satellite", attribution: "x" } },
  features: []
};
test("parseGardenFile accepts valid minimal file", () => {
  const g = parseGardenFile(JSON.stringify(base));
  assert.equal(g.meta.name, "\uC2DC\uD5D8\uC815\uC6D0");
  assert.equal(g.place.basemap.attribution, "\uBE0C\uC774\uC6D4\uB4DC(\uAD6D\uD1A0\uAD50\uD1B5\uBD80)");
});
test("parseGardenFile rejects http photoData (XSS/remote fetch)", () => {
  assert.throws(() => parseGardenFile(JSON.stringify({ ...base, photoData: "https://evil.example/a.png" })), /사진/);
});
test("parseGardenFile accepts data image photoData", () => {
  const g = parseGardenFile(JSON.stringify({ ...base, photoData: "data:image/png;base64,aaaa" }));
  assert.ok(g.photoData?.startsWith("data:image/png"));
});
test("parseGardenFile drops invalid driveFileId", () => {
  const g = parseGardenFile(JSON.stringify({ ...base, cloud: { driveFileId: "../../etc" } }));
  assert.equal(g.cloud, void 0);
});
test("parseGardenFile rejects wrong schema", () => {
  assert.throws(() => parseGardenFile(JSON.stringify({ ...base, schemaVersion: 99 })), /형식/);
});
