import test from "node:test";
import assert from "node:assert/strict";
import { parseGardenFile } from "../src/lib/storage.ts";

const base = {
  schemaVersion: 1,
  meta: { name: "시험정원", createdAt: "2026-01-01T00:00:00.000Z", updatedAt: "2026-01-01T00:00:00.000Z", northDeg: 0 },
  place: { center: { lon: 127.1, lat: 37.5 }, zoom: 18, bbox: { west: 127, east: 127.2, south: 37.4, north: 37.6 }, basemap: { provider: "vworld-satellite", attribution: "x" } },
  features: [],
};

test("parseGardenFile accepts valid minimal file", () => {
  const g = parseGardenFile(JSON.stringify(base));
  assert.equal(g.meta.name, "시험정원");
  assert.equal(g.place.basemap.attribution, "브이월드(국토교통부)");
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
  assert.equal(g.cloud, undefined);
});

test("parseGardenFile rejects wrong schema", () => {
  assert.throws(() => parseGardenFile(JSON.stringify({ ...base, schemaVersion: 99 })), /형식/);
});
