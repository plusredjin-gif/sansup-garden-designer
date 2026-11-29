/** Allowlisted SoilCharacStat V2 operations (official HWP + data.go.kr portal). */
export const SOIL_OPS = [
  "getSoilAmnFormSpecificInfo",
  "getSoilColorSpecificInfo",
  "getSoilDistrbTopogrpySpecificInfo",
  "getSoilDrngGradSpecificInfo",
  "getSoilFieldGradSpecificInfo",
  "getSoilFieldObstrcFctrSpecificInfo",
  "getSoilForestGradSpecificInfo",
  "getSoilForestObstrcFctrSpecificInfo",
  "getSoilFruitGradSpecificInfo",
  "getSoilFruitObstrcFctrSpecificInfo",
  "getSoilGrassGradSpecificInfo",
  "getSoilGrassObstrcFctrSpecificInfo",
  "getSoilGrdntSpecificInfo",
  "getSoilLargeGruppSpecificInfo",
  "getSoilMainLandSpecificInfo",
  "getSoilPaddyGradSpecificInfo",
  "getSoilPaddyObstrcFctrSpecificInfo",
  "getSoilPrrcSpecificInfo",
  "getSoilSbrSpecificInfo",
  "getSoilSbsolColorSpecificInfo",
  "getSoilSbsolGrvSpecificInfo",
  "getSoilSltxSpecificInfo",
  "getSoilStrctSpecificInfo",
  "getSoilTopslGrvSpecificInfo",
  "getSoilTopslSltxSpecificInfo",
  "getSoilTreeSpecificInfo",
  "getSoilTypeSpecificInfo",
  "getSoilUseRecomendSpecificInfo",
  "getSoilValidSldpSpecificInfo",
  "getSoilWashGradSpecificInfo",
] as const;

export type SoilOp = (typeof SOIL_OPS)[number];

export const SOIL_OP_SET: ReadonlySet<string> = new Set(SOIL_OPS);

export const UPSTREAM_HOST = "apis.data.go.kr";
export const UPSTREAM_BASE = "/1390802/SoilEnviron/SoilCharacStat/V2";

/** 10-digit Korean legal-dong (법정동) code. */
export function isStdgCd(v: string): boolean {
  return /^\d{10}$/.test(v);
}

export function isSoilOp(v: string): v is SoilOp {
  return SOIL_OP_SET.has(v);
}
