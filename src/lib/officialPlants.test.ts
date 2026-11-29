import { describe, expect, it } from "vitest";
import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import { filterByOfficialCategory, mergePlantLists, type OfficialOverlay } from "./officialPlants";
import { plantingProps } from "../ui/PlantPicker";
import { buildAerialPrompt } from "./aerialPrompt";
import type { Plant } from "./guilds";
import type { GardenFeature } from "../types/garden";
import { emptyGarden } from "./newGarden";

const overlay = JSON.parse(readFileSync(resolve("public/data/official_plant_overlay.json"), "utf8")) as OfficialOverlay;
const guild = JSON.parse(readFileSync(resolve("public/data/plant_guilds.json"), "utf8")) as { plants: Plant[] };

describe("official_plant_overlay integrity", () => {
  it("KFS is preview 50 rows only; stats explain 27=2+26−1", () => {
    expect(overlay.officialCatalog.length).toBe(50);
    expect(overlay.stats.officialPreviewRows).toBe(50);
    expect(overlay.stats.guildWithAnyOfficialMatch).toBe(27);
    expect(overlay.stats.guildWithKfsPreview).toBe(2);
    expect(overlay.stats.guildWithKna300).toBe(26);
    expect(overlay.stats.guildWithBothKfsAndKna).toBe(1);
    expect(2 + 26 - 1).toBe(27);
    expect(String(overlay.datasets[0]?.access ?? "")).toMatch(/preview/i);
  });

  it("does not invent spacing/height; kna marked unverified", () => {
    expect(overlay.officialCatalog.length).toBeGreaterThanOrEqual(40);
    expect(overlay.datasets[0]?.license).toMatch(/제한 없음/);
    for (const p of overlay.officialNewPlants) {
      expect(p.spacing_m).toBeNull();
      expect(p.height_m).toBeNull();
      expect(p.width_m).toBeNull();
      expect(p.estimated).toEqual([]);
    }
    const kna = overlay.guildEnrichment.flatMap((e) => e.matches).filter((m) => m.kind === "kna_woodland300");
    expect(kna.length).toBeGreaterThan(10);
    for (const m of kna) {
      if (m.kind === "kna_woodland300") expect(m.licenseStatus).toBe("unverified");
    }
  });

  it("woody/herb category comes from CSV 구분; layer never invents without 안내 keyword", () => {
    const byId = Object.fromEntries(overlay.officialCatalog.map((r) => [r.id, r]));
    for (const p of overlay.officialNewPlants) {
      const src = byId[p.id];
      expect(src).toBeTruthy();
      const label = src.categoryLabel || "";
      if (p.category === "woody") expect(label).toContain("목본");
      if (p.category === "herb") expect(label).toContain("초본");
      const guide = src.guide || "";
      if (p.layer === "교목") expect(guide).toContain("교목");
      if (p.layer === "관목") expect(guide).toContain("관목");
      if (p.layer === "아교목") expect(guide).toContain("아교목");
      if (p.layer === "초본") expect(p.category).toBe("herb");
      if (p.layer === "목본") {
        expect(p.category).toBe("woody");
        expect(guide.includes("교목") || guide.includes("관목") || guide.includes("아교목")).toBe(false);
      }
    }
  });

  it("merge + category filter keep guild plants and add official-only", () => {
    const merged = mergePlantLists(guild.plants, overlay);
    expect(merged.length).toBe(guild.plants.length + Number(overlay.stats.officialNewSelectable));
    const herbs = filterByOfficialCategory(merged, overlay, "herb");
    expect(herbs.some((p) => p.id.startsWith("kfs_forest_"))).toBe(true);
    const woody = filterByOfficialCategory(merged, overlay, "woody");
    expect(woody.every((p) => {
      const meta = overlay.officialNewPlants.find((o) => o.id === p.id);
      if (meta) return meta.category === "woody";
      return ["교목", "아교목", "관목", "목본", "덩굴"].includes(p.layer);
    })).toBe(true);
  });

  it("p300 path is external input, not bundled verbatim dump", () => {
    expect(overlay.inputs?.p300Json).toContain("p300.json");
    expect(overlay.inputs?.p300Note).toMatch(/복제/);
  });
});

describe("official null sizes: planting / serialize / prompt", () => {
  it("plantingProps never yields NaN or 0 canopy/height for official plants", () => {
    for (const p of overlay.officialNewPlants) {
      const props = plantingProps(p);
      expect(Number.isNaN(props.canopyM as number)).toBe(false);
      expect(Number.isNaN(props.heightM as number)).toBe(false);
      expect(props.canopyM === 0).toBe(false);
      expect(props.heightM === 0).toBe(false);
      // null source → undefined (map draws default px radius when canopyM == null)
      expect(props.canopyM).toBeUndefined();
      expect(props.heightM).toBeUndefined();
      expect(props.plantId).toBe(p.id);
      expect(props.label).toBe(p.ko);
    }
  });

  it("JSON serialize of placed official tree has no NaN and finite optional sizes", () => {
    const p = overlay.officialNewPlants[0];
    const props = plantingProps(p);
    const feature: GardenFeature = {
      id: "t_test",
      kind: "tree",
      geometry: { type: "Point", coordinates: [127.1, 36.2] as [number, number] },
      props: { label: p.ko, plantId: p.id, canopyM: props.canopyM, heightM: props.heightM },
    };
    const raw = JSON.stringify({ features: [feature] });
    expect(raw).not.toContain("NaN");
    const parsed = JSON.parse(raw);
    const fp = parsed.features[0].props;
    expect("canopyM" in fp ? fp.canopyM : undefined).toBeUndefined();
    expect("heightM" in fp ? fp.heightM : undefined).toBeUndefined();
    expect(fp.plantId).toBe(p.id);
    expect(fp.label).toBe(p.ko);
  });

  it("aerial prompt skips missing canopy/height without NaN text", () => {
    const p = overlay.officialNewPlants.find((x) => x.category === "woody") ?? overlay.officialNewPlants[0];
    const props = plantingProps(p);
    const file = emptyGarden({ name: "테스트정원" });
    file.features = [{
      id: "t1",
      kind: "tree",
      geometry: { type: "Point", coordinates: [127.1, 36.2] as [number, number] },
      props: { label: p.ko, plantId: p.id, canopyM: props.canopyM, heightM: props.heightM },
    }];
    const r = buildAerialPrompt(file);
    expect(r.ok).toBe(true);
    expect(r.prompt).not.toMatch(/NaN|undefined m|약 null|수관 반경 약 0/);
    expect(r.prompt).toContain(p.ko);
  });
});
