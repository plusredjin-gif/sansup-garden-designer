/** 공식 공개·추출 식물 provenance. plant_guilds.json과 분리. 성장/궁합 추정 금지. */
import type { Plant } from "./guilds";

export type OfficialCategory = "woody" | "herb" | "other" | "all";

export type Kna300Fields = {
  section?: string;
  native?: string;
  heightText?: string;
  light?: string;
  soilTexture?: string;
  drainage?: string;
  soilMoisture?: string;
  hardinessUsdaText?: string;
  edge?: string;
  interior?: string;
  pagePdf?: number;
  sciFull?: string;
  koOfficial?: string;
};

export type OfficialMatch =
  | { kind: "kfs_forest_preview"; officialId: string; match: string }
  | { kind: "kna_woodland300"; licenseStatus: string; note: string; fields: Kna300Fields; match: string };

export type OfficialCatalogRow = {
  id: string; ko: string; sci: string; category: OfficialCategory | string;
  categoryLabel?: string; family?: string | null; habitat?: string | null;
  lifeNote?: string | null; guide?: string | null; sourceOrg?: string; dataset?: string;
};

export type OfficialOverlay = {
  version: string; generated: string; note: string;
  inputs?: { guildJson?: string; kfsPreviewCsv?: string; p300Json?: string; p300Note?: string };
  datasets: { id: string; title: string; org: string; detailUrl: string; license: string; access?: string; accessNote?: string; rowsInBundle?: number; rowsOnPortalMeta?: number; limitation?: string; sourcePath?: string }[];
  guildEnrichment: { plantId: string; ko: string; sci: string; matches: OfficialMatch[] }[];
  officialCatalog: OfficialCatalogRow[];
  officialNewPlants: Array<Plant & { officialOnly?: boolean; category?: string; categoryLabel?: string; officialMeta?: Record<string, unknown> }>;
  stats: Record<string, number | string>;
};

let cache: Promise<OfficialOverlay> | null = null;

export function loadOfficialOverlay(): Promise<OfficialOverlay> {
  cache ??= fetch(`${import.meta.env.BASE_URL}data/official_plant_overlay.json`).then((r) => {
    if (!r.ok) throw new Error("공식 식물 자료를 못 읽었어요");
    return r.json();
  });
  return cache;
}

export function enrichmentForPlant(overlay: OfficialOverlay, plantId: string) {
  return overlay.guildEnrichment.find((e) => e.plantId === plantId);
}

export function knaFieldsForPlant(overlay: OfficialOverlay, plantId: string): Kna300Fields | null {
  const e = enrichmentForPlant(overlay, plantId);
  const m = e?.matches.find((x): x is Extract<OfficialMatch, { kind: "kna_woodland300" }> => x.kind === "kna_woodland300");
  return m?.fields ?? null;
}

export function mergePlantLists(guildPlants: Plant[], overlay: OfficialOverlay | null): Plant[] {
  if (!overlay) return guildPlants;
  const ids = new Set(guildPlants.map((p) => p.id));
  const extras = overlay.officialNewPlants.filter((p) => !ids.has(p.id));
  return [...guildPlants, ...extras];
}

export function filterByOfficialCategory(plants: Plant[], overlay: OfficialOverlay | null, cat: OfficialCategory): Plant[] {
  if (cat === "all") return plants;
  const woodyLayers = new Set(["교목", "아교목", "관목", "목본"]);
  const herbLayers = new Set(["초본", "지피", "뿌리"]);
  return plants.filter((p) => {
    const meta = overlay?.officialNewPlants.find((o) => o.id === p.id);
    if (meta?.category === "woody") return cat === "woody";
    if (meta?.category === "herb") return cat === "herb";
    if (cat === "woody") return woodyLayers.has(p.layer) || p.layer === "덩굴";
    if (cat === "herb") return herbLayers.has(p.layer);
    return true;
  });
}

export const OFFICIAL_DATASET_LINKS = [
  { title: "산림청_숲에 사는 식물 정보", url: "https://www.data.go.kr/data/15133863/fileData.do", org: "산림청 / 공공데이터포털" },
  { title: "산림청 공공데이터 개방목록", url: "https://www.forest.go.kr/kfsweb/opda/dataMng/selectPblicDataList.do?mn=NKFS_06_08_02&tabs=1", org: "산림청" },
] as const;
