import { chromium } from 'playwright';
import fs from 'node:fs';

const BASE = 'http://127.0.0.1:4185';
const SH = '/workspace/permaculture-garden/shots/t283_soil_crop/';
fs.mkdirSync(SH, { recursive: true });
const R = {};
const assert = (k, cond, detail) => {
  R[k] = { ok: !!cond, detail: detail ?? null };
  if (!cond) console.error('FAIL', k, detail);
};

const DRAIN_XML = `<?xml version="1.0"?><response><header><result_Code>200</result_Code><result_Msg>OK</result_Msg></header><body><item><stdg_Cd>1114010300</stdg_Cd><bjd_Nm>서울특별시 중구 태평로1가</bjd_Nm><well_Drain_Area>12.5</well_Drain_Area><moderpoor_Drain_Area>3.2</moderpoor_Drain_Area><poor_Drain_Area>1.1</poor_Drain_Area></item></body></response>`;
const TEX_XML = `<?xml version="1.0"?><response><header><result_Code>200</result_Code><result_Msg>OK</result_Msg></header><body><item><stdg_Cd>1114010300</stdg_Cd><bjd_Nm>서울특별시 중구 태평로1가</bjd_Nm><loam_Area>10.0</loam_Area><clayloam_Area>4.0</clayloam_Area></item></body></response>`;

const b = await chromium.launch();

async function openEditor(p) {
  await p.goto(BASE + '/', { waitUntil: 'networkidle' });
  await p.getByRole('button', { name: '로그인 없이 써보기' }).first().click();
  await p.waitForURL('**/app');
  await p.fill('input[placeholder="예: 햇살 텃밭"]', '토양작물점검');
  await p.getByRole('button', { name: '확인' }).click();
  await p.waitForTimeout(600);
  // open analysis panel — find 분석 button
  const analysisBtn = p.locator('button[aria-label="분석"], button:has-text("분석")').first();
  // TopMenu uses IconButton with label 분석
  await p.getByRole('button', { name: /분석/ }).first().click();
  await p.waitForTimeout(400);
  // slope tab has soil
  await p.getByRole('button', { name: /경사/ }).click().catch(async () => {
    // tab buttons might be text only
    await p.locator('button', { hasText: '경사' }).first().click();
  });
  await p.waitForTimeout(300);
}

async function runViewport(name, width, height, opts = {}) {
  const ctx = await b.newContext({
    viewport: { width, height },
    deviceScaleFactor: 2,
    isMobile: width <= 480,
    hasTouch: width <= 480,
  });
  const p = await ctx.newPage();

  // Mock soil API
  await p.route('**/api/soil**', async (route) => {
    const u = new URL(route.request().url());
    const op = u.searchParams.get('op') || '';
    if (opts.soilDelayMs) await new Promise((r) => setTimeout(r, opts.soilDelayMs));
    if (opts.soilFail) {
      return route.fulfill({ status: 503, contentType: 'application/json', body: JSON.stringify({ error: 'NOT_CONFIGURED', message: '미연결 테스트' }) });
    }
    const xml = op.includes('TopslSltx') ? TEX_XML : DRAIN_XML;
    return route.fulfill({ status: 200, contentType: 'application/xml', body: xml });
  });

  // Optionally stub reverse geocode by injecting after load — use page.evaluate to call API path
  // For UI we click the button; VWorld jsonp may work. Also test manual code path.

  await openEditor(p);
  assert(`${name}_soil_panel`, await p.locator('.soil-stat').count() > 0, 'no soil-stat');

  // Manual STDG + fetch (mocked)
  await p.locator('.soil-stat input[inputmode="numeric"]').fill('1114010300');
  await p.getByRole('button', { name: '토양 통계 불러오기' }).click();
  await p.waitForTimeout(opts.soilDelayMs ? opts.soilDelayMs * 3 + 800 : 800);
  if (opts.soilFail) {
    assert(`${name}_soil_unconnected`, await p.locator('.soil-err-unconnected').count() > 0, await p.locator('.soil-stat').innerText());
  } else {
    assert(`${name}_soil_result`, await p.locator('.soil-result').count() > 0, await p.locator('.soil-stat').innerText().then(t=>t.slice(0,200)));
    assert(`${name}_crop_cards`, await p.locator('.crop-card').count() >= 3, await p.locator('div.crop-review').innerText().then(t=>t.slice(0,240)));
    assert(`${name}_nongsaro_links`, await p.locator('.crop-sources a[href*="nongsaro.go.kr"]').count() >= 3, 'links');
    // no portalMain-only as sole source
    const hrefs = await p.locator('.crop-sources a').evaluateAll((as) => as.map((a) => a.href));
    assert(`${name}_no_portal_only`, hrefs.every((h) => !h.includes('portalMain') || hrefs.some((x) => x.includes('contentSub'))), hrefs);
  }

  await p.screenshot({ path: `${SH}${name}_slope_soil.png` });

  // Field override poor drainage → caution
  if (!opts.soilFail) {
    await p.locator('.crop-review select').selectOption('poor');
    await p.waitForTimeout(200);
    assert(`${name}_caution_after_override`, await p.locator('.crop-card.crop-kind-caution').count() >= 1, 'expected caution');
    await p.screenshot({ path: `${SH}${name}_crop_caution.png` });
  }

  // Outside KR via evaluate reverseGeocode module path: set garden far away is hard; call function in page if exposed.
  // Instead fill invalid flow: click geo with mocked jsonp failure by blocking vworld
  await p.route('https://api.vworld.kr/**', (route) => route.abort());
  // Change center isn't easy; just document geo button still present
  assert(`${name}_geo_btn`, await p.getByRole('button', { name: '이 위치에서 법정동 찾기' }).count() === 1);

  await ctx.close();
}

await runViewport('w390', 390, 844);
await runViewport('w473', 473, 900);
await runViewport('w390_fail', 390, 844, { soilFail: true });
await runViewport('w390_slow', 390, 844, { soilDelayMs: 1200 });

// Node-side outside KR + stale logic quick checks via dynamic import of built? skip — unit already covers codes
await b.close();
fs.writeFileSync(SH + 'report.json', JSON.stringify(R, null, 2));
const fails = Object.entries(R).filter(([, v]) => !v.ok);
console.log(JSON.stringify(R, null, 2));
console.log(fails.length ? `FAILED ${fails.length}` : 'ALL_PASS');
console.log('shots', fs.readdirSync(SH));
process.exit(fails.length ? 1 : 0);
