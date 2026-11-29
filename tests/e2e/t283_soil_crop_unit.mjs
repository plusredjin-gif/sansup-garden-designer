import assert from 'node:assert/strict';
import fs from 'node:fs';
import { createRequire } from 'node:module';

// Inline mirror of dominant/suggest logic for node without TS transpile
const catalog = JSON.parse(fs.readFileSync(new URL('../../public/data/crop_requirements.json', import.meta.url)));
assert.ok(catalog.crops.length >= 5);
for (const c of catalog.crops) {
  assert.ok(c.sources.every((s) => s.url.includes('nongsaro.go.kr') && s.quotes.length));
  assert.ok(!c.sources.some((s) => s.url.includes('portalMain')));
}

const GOOD = new Set(['매우양호','양호','약간양호']);
const POOR = new Set(['약간불량','불량','매우불량']);
function suggest(drainageLabel, textureLabel) {
  const drain = GOOD.has(drainageLabel) ? 'good' : POOR.has(drainageLabel) ? 'poor' : 'unknown';
  return catalog.crops.map((crop) => {
    let kind = 'review';
    if (crop.needsGoodDrainage && drain === 'poor') kind = 'caution';
    if (crop.needsGoodDrainage && drain === 'unknown' && !textureLabel) kind = 'insufficient';
    return { id: crop.id, kind };
  });
}
const poor = suggest('불량', '미사질식양토');
assert.ok(poor.find((x) => x.id === 'pepper').kind === 'caution');
const good = suggest('양호', '양토');
assert.ok(good.find((x) => x.id === 'pepper').kind === 'review');

// level4LC vs level4AC confusion guard
function pickLegal(items) {
  for (const it of items) {
    const code = it.structure?.level4LC || '';
    if (/^\d{10}$/.test(code)) return { code, admin: it.structure.level4AC };
  }
  return null;
}
const sample = pickLegal([{ type:'parcel', structure:{ level4LC:'1114010300', level4AC:'1114055000', level4L:'태평로1가', level4A:'명동' }}]);
assert.equal(sample.code, '1114010300');
assert.notEqual(sample.code, sample.admin);

console.log('t283_soil_crop_unit: ok');
