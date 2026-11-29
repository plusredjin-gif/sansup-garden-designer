import test from "node:test";
import assert from "node:assert/strict";
import {
  parseSoilXml,
  itemToAreas,
  isStdgCd,
  classifyHttpError,
  SOIL_OPS,
} from "../src/lib/soilStat.ts";

const xml = `<?xml version="1.0" encoding="UTF-8" standalone="true"?>
<response>
  <header>
    <result_Code>200</result_Code>
    <result_Msg>OK</result_Msg>
  </header>
  <body>
    <items>
      <item>
        <stdg_Cd>5271033000</stdg_Cd>
        <bjd_Nm>전라북도 완주군 이서면</bjd_Nm>
        <exceswell_Drain_Area>12</exceswell_Drain_Area>
        <well_Drain_Area>340</well_Drain_Area>
        <moderwell_Drain_Area>80</moderwell_Drain_Area>
        <moderpoor_Drain_Area>5</moderpoor_Drain_Area>
        <poor_Drain_Area>0</poor_Drain_Area>
        <excespoor_Drain_Area>0</excespoor_Drain_Area>
      </item>
    </items>
  </body>
</response>`;

test("isStdgCd accepts 10-digit codes only", () => {
  assert.equal(isStdgCd("5271033000"), true);
  assert.equal(isStdgCd("527103300"), false);
  assert.equal(isStdgCd("52710330001"), false);
  assert.equal(isStdgCd("abcdefghij"), false);
});

test("parseSoilXml reads header and drainage areas", () => {
  const { resultCode, resultMsg, item } = parseSoilXml(xml);
  assert.equal(resultCode, "200");
  assert.equal(resultMsg, "OK");
  assert.equal(item.stdg_Cd, "5271033000");
  assert.match(item.bjd_Nm, /이서면/);
  assert.equal(item.well_Drain_Area, "340");
});

test("itemToAreas sorts by ha desc and labels fields", () => {
  const { item } = parseSoilXml(xml);
  const areas = itemToAreas(item);
  assert.ok(areas.length >= 4);
  assert.equal(areas[0].key, "well_Drain_Area");
  assert.equal(areas[0].ha, 340);
  assert.equal(areas[0].label, "양호");
});

test("SOIL_OPS includes drainage and wash from HWP allowlist", () => {
  assert.ok(SOIL_OPS.getSoilDrngGradSpecificInfo);
  assert.ok(SOIL_OPS.getSoilWashGradSpecificInfo);
  assert.equal(Object.keys(SOIL_OPS).length, 30);
});

test("classifyHttpError separates unconnected vs auth", () => {
  const u = classifyHttpError(503, { error: "NOT_CONFIGURED", message: "키 없음" });
  assert.equal(u.ok, false);
  if (!u.ok) assert.equal(u.kind, "unconnected");
  const a = classifyHttpError(502, { error: "FORBIDDEN", message: "인증 거부" });
  assert.equal(a.ok, false);
  if (!a.ok) assert.equal(a.kind, "auth");
});
