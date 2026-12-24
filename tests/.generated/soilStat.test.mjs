// tests/soilStat.test.ts
import test from "node:test";
import assert from "node:assert/strict";

// src/lib/soilStatMeta.json
var soilStatMeta_default = {
  source: "OPEN API\uAE30\uC220\uBA85\uC138\uC11C_\uD1A0\uC591\uB3C4 \uAE30\uBC18 \uD1A0\uC591\uD2B9\uC131 \uD1B5\uACC4\uC815\uBCF4V2_ver1.0.hwp + data.go.kr portal",
  basePath: "/1390802/SoilEnviron/SoilCharacStat/V2",
  upstreamHost: "apis.data.go.kr",
  requestParams: [
    "serviceKey",
    "STDG_CD"
  ],
  operations: {
    getSoilColorSpecificInfo: "\uD1A0\uC0C9",
    getSoilSltxSpecificInfo: "\uC2EC\uD1A0\uD1A0\uC131",
    getSoilStrctSpecificInfo: "\uAD6C\uC870",
    getSoilSbsolColorSpecificInfo: "\uC2EC\uD1A0\uC8FC\uD1A0\uC0C9",
    getSoilSbsolGrvSpecificInfo: "\uC2EC\uD1A0\uC790\uAC08\uD568\uB7C9",
    getSoilGrdntSpecificInfo: "\uACBD\uC0AC",
    getSoilPrrcSpecificInfo: "\uBAA8\uC554(\uBAA8\uC7AC)",
    getSoilDrngGradSpecificInfo: "\uBC30\uC218\uB4F1\uAE09",
    getSoilValidSldpSpecificInfo: "\uC720\uD6A8\uD1A0\uC2EC",
    getSoilWashGradSpecificInfo: "\uCE68\uC2DD\uB4F1\uAE09",
    getSoilTopslSltxSpecificInfo: "\uD45C\uD1A0\uD1A0\uC131",
    getSoilTopslGrvSpecificInfo: "\uD45C\uD1A0\uC790\uAC08\uD568\uB7C9",
    getSoilDistrbTopogrpySpecificInfo: "\uBD84\uD3EC\uC9C0\uD615",
    getSoilAmnFormSpecificInfo: "\uD1F4\uC801\uC591\uC2DD",
    getSoilTreeSpecificInfo: "\uD1A0\uC591\uBAA9",
    getSoilSbrSpecificInfo: "\uD1A0\uC591\uC544\uBAA9",
    getSoilLargeGruppSpecificInfo: "\uD1A0\uC591\uB300\uAD70",
    getSoilMainLandSpecificInfo: "\uC8FC\uD1A0\uC9C0\uC774\uC6A9",
    getSoilUseRecomendSpecificInfo: "\uD1A0\uC9C0\uC774\uC6A9\uCD94\uCC9C",
    getSoilTypeSpecificInfo: "\uD1A0\uC591\uC720\uD615",
    getSoilPaddyGradSpecificInfo: "\uB17C \uC801\uC131\uB4F1\uAE09",
    getSoilPaddyObstrcFctrSpecificInfo: "\uB17C \uC800\uD574\uC694\uC778",
    getSoilFieldGradSpecificInfo: "\uBC2D \uC801\uC131\uB4F1\uAE09",
    getSoilFieldObstrcFctrSpecificInfo: "\uBC2D \uC800\uD574\uC694\uC778",
    getSoilFruitGradSpecificInfo: "\uACFC\uC218\uC0C1\uC804 \uC801\uC131\uB4F1\uAE09",
    getSoilFruitObstrcFctrSpecificInfo: "\uACFC\uC218\uC0C1\uC804 \uC800\uD574\uC694\uC778",
    getSoilGrassGradSpecificInfo: "\uCD08\uC9C0 \uC801\uC131\uB4F1\uAE09",
    getSoilGrassObstrcFctrSpecificInfo: "\uCD08\uC9C0 \uC800\uD574\uC694\uC778",
    getSoilForestGradSpecificInfo: "\uC784\uC9C0 \uC801\uC131\uB4F1\uAE09",
    getSoilForestObstrcFctrSpecificInfo: "\uC784\uC9C0 \uC800\uD574\uC694\uC778"
  },
  fieldLabels: {
    result_Code: "\uACB0\uACFC\uCF54\uB4DC",
    result_Msg: "\uACB0\uACFC\uBA54\uC2DC\uC9C0",
    resultCode: "\uACB0\uACFC\uCF54\uB4DC",
    resultMsg: "\uACB0\uACFC\uBA54\uC2DC\uC9C0",
    stdg_Cd: "\uBC95\uC815\uB3D9\uCF54\uB4DC",
    STDG_CD: "\uBC95\uC815\uB3D9\uCF54\uB4DC",
    bjd_Nm: "\uBC95\uC815\uB3D9\uBA85",
    brown_Area: "\uAC08\uC0C9",
    ddark_Brown_Area: "\uB18D\uC554\uAC08\uC0C9",
    ddark_Graybrown_Area: "\uB18D\uC554\uD68C\uAC08\uC0C9",
    light_Brown_Area: "\uB2F4\uAC08\uC0C9",
    light_Yellobrown_Area: "\uB2F4\uD669\uAC08\uC0C9",
    blight_Brown_Area: "\uBA85\uAC08\uC0C9",
    blight_Yellobrown_Area: "\uBA85\uD669\uAC08\uC0C9",
    dark_Brown_Area: "\uC554\uAC08\uC0C9",
    dark_Redbrown_Area: "\uC554\uC801\uAC08\uC0C9",
    dark_Yellobrown_Area: "\uC554\uD669\uAC08\uC0C9",
    dark_Graybrown_Area: "\uC554\uD68C\uAC08\uC0C9",
    olive_Brown_Area: "\uC624\uB9AC\uBE0C\uAC08\uC0C9",
    redbrown_Area: "\uC801\uAC08\uC0C9",
    dep_Brown_Area: "\uC9C4\uAC08\uC0C9",
    yellobrown_Area: "\uD669\uAC08\uC0C9",
    graybrown_Area: "\uD68C\uAC08\uC0C9",
    brownyello_Area: "\uAC08\uD669\uC0C9",
    redyello_Area: "\uC801\uD669\uC0C9",
    grayyello_Area: "\uD68C\uD669\uC0C9",
    dark_Red_Area: "\uC554\uC801\uC0C9",
    red_Area: "\uC801\uC0C9",
    yellored_Area: "\uD669\uC801\uC0C9",
    ddark_Gray_Area: "\uB18D\uC554\uD68C\uC0C9",
    bolive_Gray_Area: "\uBA85\uC624\uB9AC\uBE0C\uD68C\uC0C9",
    dolive_Gray_Area: "\uC554\uC624\uB9AC\uBE0C\uD68C\uC0C9",
    dark_Redgray_Area: "\uC554\uC801\uD68C\uC0C9",
    dark_Bluegray_Area: "\uC554\uCCAD\uD68C\uC0C9",
    dark_Gray_Area: "\uC554\uD68C\uC0C9",
    olive_Gray_Area: "\uC624\uB9AC\uBE0C\uD68C\uC0C9",
    gray_Area: "\uD68C\uC0C9",
    black_Area: "\uD751\uC0C9",
    white_Area: "\uBC31\uC0C9",
    etc_Area: "\uAE30\uD0C0",
    sand_Area: "\uC0AC\uC9C8",
    sandloam_Area: "\uC0AC\uC591\uC9C8",
    silt_Sandloam_Area: "\uBBF8\uC0AC\uC0AC\uC591\uC9C8",
    clayloam_Area: "\uC2DD\uC591\uD1A0",
    silt_Clayloam_Area: "\uBBF8\uC0AC\uC9C8\uC2DD\uC591\uD1A0",
    clay_Area: "\uC2DD\uC9C8",
    none_Struct_Area: "\uC5C6\uC74C",
    exist_Struct_Area: "\uC788\uC74C",
    plate_Struct_Area: "\uD310\uC0C1",
    sangular_Struct_Area: "\uBC18\uAC01\uAD34\uC0C1",
    angular_Struct_Area: "\uAC01\uAD34\uC0C1",
    prism_Struct_Area: "\uAC01\uC8FC\uC0C1",
    column_Struct_Area: "\uC6D0\uC8FC\uC0C1",
    brown_Series_Area: "\uAC08\uC0C9\uACC4",
    yellow_Series_Area: "\uD669\uC0C9\uACC4",
    red_Series_Area: "\uC801\uC0C9\uACC4",
    gray_Series_Area: "\uD68C\uC0C9\uACC4",
    black_Series_Area: "\uD751\uC0C9\uACC4",
    white_Series_Area: "\uBC31\uC0C9\uACC4",
    none_Stone_Area: "\uC5C6\uC74C",
    exist_Stone_Area: "\uC788\uC74C",
    more_Stone_Area: "\uC2EC\uD568",
    slope_Frst_Area: "\uACBD\uC0AC",
    slope_Snd_Area: "\uACBD\uC0AC",
    slope_Thd_Area: "\uACBD\uC0AC",
    slope_Four_Area: "\uACBD\uC0AC",
    slope_Fif_Area: "\uACBD\uC0AC",
    slope_Six_Area: "\uACBD\uC0AC",
    acid_Rock_Area: "\uC0B0\uC131\uC554",
    imediate_Rock_Area: "\uC911\uC131\uC554",
    basic_Rock_Area: "\uC5FC\uAE30\uC131\uC554",
    sedment_Rock_Area: "\uD1F4\uC801\uC554",
    metamop_Rock_Area: "\uBCC0\uC131\uC554",
    tertiary_Stratum_Area: "\uC81C3\uAE30\uCE35",
    quaternary_Stratum_Area: "\uC81C4\uAE30\uCE35",
    volcanic_Ash_Area: "\uD654\uC0B0\uD68C",
    exceswell_Drain_Area: "\uB9E4\uC6B0\uC591\uD638",
    well_Drain_Area: "\uC591\uD638",
    moderwell_Drain_Area: "\uC57D\uAC04\uC591\uD638",
    moderpoor_Drain_Area: "\uC57D\uAC04\uBD88\uB7C9",
    poor_Drain_Area: "\uBD88\uB7C9",
    excespoor_Drain_Area: "\uB9E4\uC6B0\uBD88\uB7C9",
    soildepth_Frst_Area: "\uB9E4\uC6B0\uC595\uC74C",
    soildepth_Snd_Area: "\uC595\uC74C",
    soildepth_Thd_Area: "\uBCF4\uD1B5",
    soildepth_Four_Area: "\uAE4A\uC74C",
    none_Erosion_Area: "\uC5C6\uC74C",
    exist_Erosion_Area: "\uC788\uC74C",
    heavy_Erosion_Area: "\uC2EC\uD568",
    severe_Erosion_Area: "\uB9E4\uC6B0\uC2EC\uD568",
    loam_Coarsesand_Area: "\uC591\uC9C8\uC870\uC0AC\uD1A0",
    loam_Finesand_Area: "\uC591\uC9C8\uC138\uC0AC\uD1A0",
    loam_Sand_Area: "\uC591\uC9C8\uC0AC\uD1A0",
    finesand_Loam_Area: "\uC138\uC0AC\uC591\uD1A0",
    sand_Loam_Area: "\uC0AC\uC591\uD1A0",
    loam_Area: "\uC591\uD1A0",
    silt_Loam_Area: "\uBBF8\uC0AC\uC9C8\uC591\uD1A0",
    gravels_None_Area: "\uC790\uAC08\uC774\uC5C6\uC74C",
    gravels_Exist_Area: "\uC790\uAC08\uC774\uC788\uC74C",
    pebble_Exist_Area: "\uC794\uC790\uAC08\uC774\uC788\uC74C",
    cobbles_Exist_Area: "\uC794\uB3CC\uC774\uC788\uC74C",
    stone_Exist_Area: "\uB3CC\uC774\uC788\uC74C",
    bould_Exist_Area: "\uB465\uADFC\uBC14\uC704\uAC00\uC788\uC74C",
    rock_Exist_Area: "\uBC14\uC704\uAC00\uC788\uC74C",
    rock_Many_Area: "\uBC14\uC704\uAC00\uB9CE\uC74C",
    mount_Tpgraphy_Area: "\uC0B0\uC545\uC9C0",
    hilly_Tpgraphy_Area: "\uAD6C\uB989\uC9C0",
    piedmont_Tpgraphy_Area: "\uC0B0\uB85D\uACBD\uC0AC\uC9C0",
    valley_Tpgraphy_Area: "\uACE1\uAC04\uC9C0/\uC120\uC0C1\uC9C0",
    marnplain_Tpgraphy_Area: "\uD574\uC131\uD3C9\uD0C4\uC9C0",
    allvplain_Tpgraphy_Area: "\uD558\uC131\uD3C9\uD0C4\uC9C0",
    alpine_Tpgraphy_Area: "\uACE0\uC6D0\uC9C0",
    diluvial_Tpgraphy_Area: "\uD64D\uC801\uB300\uC9C0",
    lavaplate_Tpgraphy_Area: "\uC6A9\uC554\uB958\uB300\uC9C0",
    lavaplain_Tpgraphy_Area: "\uC6A9\uC554\uB958\uD3C9\uD0C4",
    alluvm_Layer_Area: "\uCDA9\uC801\uCE35",
    diluvm_Layer_Area: "\uD64D\uC801\uCE35",
    allcolluvm_Layer_Area: "\uCDA9\uC801\uBD95\uC801\uCE35",
    colluvm_Layer_Area: "\uBD95\uC801\uCE35",
    residum_Layer_Area: "\uC794\uC801\uCE35",
    haplosaprists_Area: "\uBA74",
    haplohemists_Area: "\uBA74",
    haplohumults_Area: "\uBA74",
    psammaquents_Area: "\uBA74",
    udipsamments_Area: "\uBA74",
    paddy_Area: "\uB17C",
    field_Area: "\uBC2D",
    fruit_Area: "\uACFC\uC218/\uC0C1\uC804",
    grass_Area: "\uCD08\uC9C0",
    forest_Area: "\uC784\uC9C0",
    simple_Grass_Area: "\uAC04\uC774\uCD08\uC9C0",
    compress_Grass_Area: "\uC9D1\uC57D\uCD08\uC9C0",
    normal_Paddy_Area: "\uB17C",
    sand_Paddy_Area: "\uB17C",
    unripe_Paddy_Area: "\uB17C",
    moist_Paddy_Area: "\uB17C",
    salt_Paddy_Area: "\uB17C",
    spaicd_Paddy_Area: "\uB17C",
    normal_Field_Area: "\uBC2D",
    sand_Field_Area: "\uBC2D",
    unripe_Field_Area: "\uBC2D",
    emphs_Field_Area: "\uBC2D",
    plate_Field_Area: "\uBC2D",
    volcano_Field_Area: "\uBC2D",
    redyello_Forest_Area: "\uC784\uC9C0",
    brown_Forest_Area: "\uC784\uC9C0",
    fbrown_Forest_Area: "\uC784\uC9C0",
    brock_Forest_Area: "\uC784\uC9C0",
    volcano_Forest_Area: "\uC784\uC9C0",
    brvolcano_Forest_Area: "\uC784\uC9C0",
    acidfbrown_Forest_Area: "\uC784\uC9C0",
    redbrown_Forest_Area: "\uC784\uC9C0",
    paddy_Grade1_Area: "\uB17C",
    paddy_Grade2_Area: "\uB17C",
    paddy_Grade3_Area: "\uB17C",
    paddy_Grade4_Area: "\uB17C",
    paddy_Grade5_Area: "\uB17C",
    except_Area: "\uC81C\uC678",
    none_Area: "\uC5C6\uC74C",
    slope_Area: "\uACBD\uC0AC",
    low_Moist_Area: "\uC800\uC2B5",
    stone_Power_Area: "\uC11D\uB825",
    salt_Area: "\uC5FC\uD574",
    spaicd_Area: "\uD2B9\uC774\uC0B0\uC131",
    unripe_Area: "\uBBF8\uC219",
    rock_Area: "\uC554\uBC18",
    volcano_Area: "\uD654\uC0B0\uD68C",
    crush_Stone_Area: "\uBD84\uC11D",
    field_Grade1_Area: "\uBC2D",
    field_Grade2_Area: "\uBC2D",
    field_Grade3_Area: "\uBC2D",
    field_Grade4_Area: "\uBC2D",
    field_Grade5_Area: "\uBC2D",
    emphs_Area: "\uC911\uC810",
    light_Rock_Area: "\uACBD\uBC18",
    fruit_Grade1_Area: "\uACFC\uC218\uC0C1\uC804",
    fruit_Grade2_Area: "\uACFC\uC218\uC0C1\uC804",
    fruit_Grade3_Area: "\uACFC\uC218\uC0C1\uC804",
    fruit_Grade4_Area: "\uACFC\uC218\uC0C1\uC804",
    fruit_Grade5_Area: "\uACFC\uC218\uC0C1\uC804",
    grass_Grade1_Area: "\uCD08\uC9C0",
    grass_Grade2_Area: "\uCD08\uC9C0",
    grass_Grade3_Area: "\uCD08\uC9C0",
    grass_Grade4_Area: "\uCD08\uC9C0",
    grass_Grade5_Area: "\uCD08\uC9C0",
    forest_Grade1_Area: "\uC784\uC9C0",
    forest_Grade2_Area: "\uC784\uC9C0",
    forest_Grade3_Area: "\uC784\uC9C0",
    forest_Grade4_Area: "\uC784\uC9C0",
    forest_Grade5_Area: "\uC784\uC9C0",
    erosion_Area: "\uCE68\uC2DD",
    item: "\uD56D\uBAA9"
  }
};

// src/lib/soilStat.ts
var SOIL_OPS = soilStatMeta_default.operations;
var SOIL_FIELD_LABELS = soilStatMeta_default.fieldLabels;
function isStdgCd(v) {
  return /^\d{10}$/.test(v.trim());
}
function labelForField(key) {
  return SOIL_FIELD_LABELS[key] ?? key.replace(/_Area$/, "").replace(/_/g, " ");
}
function parseSoilXml(xml2) {
  const get = (tag) => {
    const re = new RegExp(`<${tag}>([^<]*)</${tag}>`, "i");
    const m2 = xml2.match(re);
    return m2 ? decodeXml(m2[1].trim()) : "";
  };
  const resultCode = get("result_Code") || get("resultCode");
  const resultMsg = get("result_Msg") || get("resultMsg");
  const item = {};
  const itemMatch = xml2.match(/<item>([\s\S]*?)<\/item>/i);
  const block = itemMatch ? itemMatch[1] : xml2;
  const tagRe = /<([A-Za-z][A-Za-z0-9_]*)>([^<]*)<\/\1>/g;
  let m;
  while (m = tagRe.exec(block)) {
    const k = m[1];
    if (/^(result_Code|result_Msg|resultCode|resultMsg)$/i.test(k)) continue;
    item[k] = decodeXml(m[2].trim());
  }
  return { resultCode, resultMsg, item };
}
function decodeXml(s) {
  return s.replace(/&lt;/g, "<").replace(/&gt;/g, ">").replace(/&quot;/g, '"').replace(/&apos;/g, "'").replace(/&amp;/g, "&");
}
function itemToAreas(item) {
  const rows = [];
  for (const [key, val] of Object.entries(item)) {
    if (!/_Area$/i.test(key)) continue;
    const ha = Number(val);
    if (!Number.isFinite(ha)) continue;
    rows.push({ key, label: labelForField(key), ha });
  }
  rows.sort((a, b) => b.ha - a.ha);
  return rows;
}
function classifyHttpError(status, body) {
  const msg = body?.message || `\uC694\uCCAD \uC2E4\uD328 (${status})`;
  const code = body?.error;
  if (status === 503 || code === "NOT_CONFIGURED") {
    return { ok: false, kind: "unconnected", message: msg };
  }
  if (status === 502 && (code === "FORBIDDEN" || /인증|키/.test(msg))) {
    return { ok: false, kind: "auth", message: msg };
  }
  if (status === 400 || code === "BAD_REQUEST") {
    return { ok: false, kind: "bad_request", message: msg };
  }
  if (status >= 500) {
    return { ok: false, kind: "upstream", message: msg };
  }
  return { ok: false, kind: "network", message: msg };
}

// tests/soilStat.test.ts
var xml = `<?xml version="1.0" encoding="UTF-8" standalone="true"?>
<response>
  <header>
    <result_Code>200</result_Code>
    <result_Msg>OK</result_Msg>
  </header>
  <body>
    <items>
      <item>
        <stdg_Cd>5271033000</stdg_Cd>
        <bjd_Nm>\uC804\uB77C\uBD81\uB3C4 \uC644\uC8FC\uAD70 \uC774\uC11C\uBA74</bjd_Nm>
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
  assert.equal(areas[0].label, "\uC591\uD638");
});
test("SOIL_OPS includes drainage and wash from HWP allowlist", () => {
  assert.ok(SOIL_OPS.getSoilDrngGradSpecificInfo);
  assert.ok(SOIL_OPS.getSoilWashGradSpecificInfo);
  assert.equal(Object.keys(SOIL_OPS).length, 30);
});
test("classifyHttpError separates unconnected vs auth", () => {
  const u = classifyHttpError(503, { error: "NOT_CONFIGURED", message: "\uD0A4 \uC5C6\uC74C" });
  assert.equal(u.ok, false);
  if (!u.ok) assert.equal(u.kind, "unconnected");
  const a = classifyHttpError(502, { error: "FORBIDDEN", message: "\uC778\uC99D \uAC70\uBD80" });
  assert.equal(a.ok, false);
  if (!a.ok) assert.equal(a.kind, "auth");
});
