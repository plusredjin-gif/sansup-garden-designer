import { describe, expect, it } from "vitest";
import {
  FOREST_AFFORESTATION_SPECIES_KO,
  FOREST_OFFICIAL_LINKS,
  classifyGuildSourceLine,
  isOnForestAfforestationSpeciesList,
} from "./forestSuitableTree";

describe("forestSuitableTree", () => {
  it("keeps 38 official species names", () => {
    expect(FOREST_AFFORESTATION_SPECIES_KO).toHaveLength(38);
    expect(new Set(FOREST_AFFORESTATION_SPECIES_KO).size).toBe(38);
  });

  it("matches known app plants by exact Korean name only", () => {
    expect(isOnForestAfforestationSpeciesList("밤나무")).toBe(true);
    expect(isOnForestAfforestationSpeciesList("잣나무")).toBe(true);
    expect(isOnForestAfforestationSpeciesList("사과나무")).toBe(false);
    expect(isOnForestAfforestationSpeciesList("소나무 ")).toBe(true);
  });

  it("classifies existing source lines without inventing bibliography", () => {
    expect(classifyGuildSourceLine("국립수목원 『숲정원을 위한 식물 300종』 인쇄 p.52")).toBe("booklet_plant");
    expect(classifyGuildSourceLine("사용자 식생 통합DB: 퍼머컬쳐_7계층_식물길드_도감 연번1")).toBe("user_db");
    expect(classifyGuildSourceLine("PFAF https://pfaf.org/user/Plant.aspx?LatinName=Malus+domestica")).toBe("pfaf");
  });

  it("lists only verified official URLs", () => {
    expect(FOREST_OFFICIAL_LINKS.length).toBeGreaterThanOrEqual(2);
    expect(FOREST_OFFICIAL_LINKS.length).toBeLessThanOrEqual(4);
    for (const L of FOREST_OFFICIAL_LINKS) {
      expect(L.url.startsWith("https://")).toBe(true);
      expect(L.org.length).toBeGreaterThan(2);
    }
  });
});
