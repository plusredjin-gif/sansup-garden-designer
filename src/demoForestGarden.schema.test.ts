import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import { describe, expect, it } from "vitest";
import { parseGardenFile } from "./lib/storage";
import type { Plant } from "./lib/guilds";

const gardenPath = resolve(__dirname, "../../visual-demo/scenes/예제_숲정원.garden.json");
const guildPath = resolve(__dirname, "../public/data/plant_guilds.json");

describe("예제 숲정원.garden.json schema (t316)", () => {
  const raw = readFileSync(gardenPath, "utf8");
  const file = parseGardenFile(raw);
  const guild = JSON.parse(readFileSync(guildPath, "utf8")) as { plants: Plant[]; guilds: { id: string }[] };
  const plantIds = new Set(guild.plants.map((p) => p.id));

  it("parses as schemaVersion 1 GardenFile", () => {
    expect(file.schemaVersion).toBe(1);
    expect(file.meta.name).toBe("예제 숲정원");
    expect(file.place.center.lon).toBe(0);
    expect(file.place.center.lat).toBe(0);
    expect(file.place.bbox.west).not.toBe(file.place.bbox.east);
  });

  it("has real drawing kinds only, no fake analysis/soil API block", () => {
    const kinds = new Set(file.features.map((f) => f.kind));
    for (const k of ["boundary", "zone", "bed", "pond", "path", "tree", "plant"] as const) {
      expect(kinds.has(k)).toBe(true);
    }
    expect(file.analysis).toBeUndefined();
    expect(raw).not.toMatch(/흙토람|soilApi|fakeSoil|open-meteo/);
  });

  it("uses catalog plant ids and modest feature count", () => {
    expect(file.features.length).toBeGreaterThanOrEqual(8);
    expect(file.features.length).toBeLessThanOrEqual(24);
    for (const f of file.features) {
      const pid = f.props.plantId;
      if (pid) expect(plantIds.has(pid)).toBe(true);
    }
    const guildTrees = file.features.filter((f) => f.kind === "tree" && f.props.guildId);
    expect(guildTrees.length).toBe(1);
    const stamp = guildTrees[0].props.guildId!;
    const members = file.features.filter((f) => f.kind === "plant" && f.props.guildId === stamp);
    expect(members.length).toBeGreaterThanOrEqual(2);
  });

  it("photo placement is complete but photoData omitted (IndexedDB reconnect)", () => {
    expect(file.photo).toBeTruthy();
    expect(file.photo!.name).toBe("aerial_forest_cc0_1600.jpg");
    expect(file.photo!.widthPx).toBe(1600);
    expect(file.photo!.heightPx).toBe(1200);
    expect(file.photo!.mPerPx).toBeGreaterThan(0);
    expect(file.photo!.visible).toBe(true);
    expect(file.photo!.hideSatellite).toBe(true);
    expect(file.photoData).toBeUndefined();
  });
});
