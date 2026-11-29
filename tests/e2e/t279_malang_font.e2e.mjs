import { chromium } from 'playwright';
import fs from 'node:fs';

const BASE = 'http://127.0.0.1:4183';
const SH = '/workspace/permaculture-garden/shots/t279_font/';
fs.mkdirSync(SH, { recursive: true });
const R = {};
const assert = (k, cond, detail) => {
  R[k] = { ok: !!cond, detail: detail ?? null };
  if (!cond) console.error('FAIL', k, detail);
};

const b = await chromium.launch();

async function checkViewport(name, width, height) {
  const ctx = await b.newContext({
    viewport: { width, height },
    deviceScaleFactor: 2,
    isMobile: width <= 480,
    hasTouch: width <= 480,
  });
  const p = await ctx.newPage();
  const fontReqs = [];
  p.on('response', (res) => {
    if (res.url().includes('HancomMalangMalang') && res.url().endsWith('.ttf')) {
      fontReqs.push({ url: res.url(), status: res.status() });
    }
  });
  await p.goto(BASE + '/', { waitUntil: 'networkidle' });
  await p.waitForTimeout(400);
  await p.evaluate(async () => {
    try {
      await document.fonts.load('16px HancomMalangMalang');
      await document.fonts.load('700 16px HancomMalangMalang');
      await document.fonts.ready;
    } catch {}
  });

  const info = await p.evaluate(() => {
    const body = getComputedStyle(document.body).fontFamily;
    const h1 = document.querySelector('h1');
    const h1ff = h1 ? getComputedStyle(h1).fontFamily : null;
    const h1fw = h1 ? getComputedStyle(h1).fontWeight : null;
    const btn = document.querySelector('.lp-btn');
    const btnff = btn ? getComputedStyle(btn).fontFamily : null;
    const loaded = [...document.fonts].filter((f) => f.family.replace(/['"]/g, '') === 'HancomMalangMalang').map((f) => ({ weight: f.weight, status: f.status }));
    const check = document.fonts.check('16px HancomMalangMalang');
    const checkBold = document.fonts.check('700 16px HancomMalangMalang');
    return { body, h1ff, h1fw, btnff, loaded, check, checkBold };
  });

  assert(`${name}_body_malang`, /HancomMalangMalang/i.test(info.body), info.body);
  assert(`${name}_h1_malang`, /HancomMalangMalang/i.test(info.h1ff || ''), info.h1ff);
  assert(`${name}_btn_malang`, /HancomMalangMalang/i.test(info.btnff || ''), info.btnff);
  assert(`${name}_fonts_check_regular`, info.check === true, info);
  assert(`${name}_fonts_check_bold`, info.checkBold === true, info);
  assert(`${name}_ttf_http_ok`, fontReqs.some((r) => r.status === 200), fontReqs);

  await p.screenshot({ path: `${SH}${name}_landing.png` });
  await p.locator('#login').scrollIntoViewIfNeeded();
  await p.screenshot({ path: `${SH}${name}_login_guide.png` });
  await p.locator('.lp-foot').scrollIntoViewIfNeeded();
  await p.screenshot({ path: `${SH}${name}_footer.png` });

  // Editor: modal + inputs + statusbar
  await p.getByRole('button', { name: '로그인 없이 써보기' }).first().click();
  await p.waitForURL('**/app');
  await p.waitForTimeout(300);
  const modalInfo = await p.evaluate(() => {
    const modal = document.querySelector('.modal');
    if (!modal) return null;
    const lab = modal.querySelector('label');
    const inp = modal.querySelector('input');
    const sel = modal.querySelector('select');
    return {
      modalFf: getComputedStyle(modal).fontFamily,
      labelFf: lab ? getComputedStyle(lab).fontFamily : null,
      inputFf: inp ? getComputedStyle(inp).fontFamily : null,
      selectFf: sel ? getComputedStyle(sel).fontFamily : null,
    };
  });
  if (modalInfo) {
    assert(`${name}_modal_malang`, /HancomMalangMalang/i.test(modalInfo.modalFf), modalInfo);
    assert(`${name}_input_malang`, /HancomMalangMalang/i.test(modalInfo.inputFf || ''), modalInfo.inputFf);
  }
  await p.screenshot({ path: `${SH}${name}_editor_modal.png` });
  await p.fill('input[placeholder="예: 햇살 텃밭"]', `폰트점검 ${width}`);
  await p.getByRole('button', { name: '확인' }).click();
  await p.waitForTimeout(700);

  const editor = await p.evaluate(() => {
    const brand = document.querySelector('.brand-title');
    const status = document.querySelector('.statusbar');
    const icon = document.querySelector('.icon-label');
    return {
      brandFf: brand ? getComputedStyle(brand).fontFamily : null,
      brandText: brand?.textContent,
      statusFf: status ? getComputedStyle(status).fontFamily : null,
      iconFf: icon ? getComputedStyle(icon).fontFamily : null,
      topbarH: document.querySelector('.topbar')?.getBoundingClientRect().height,
    };
  });
  assert(`${name}_topbar_malang`, /HancomMalangMalang/i.test(editor.brandFf || ''), editor);
  assert(`${name}_statusbar_malang`, /HancomMalangMalang/i.test(editor.statusFf || ''), editor.statusFf);
  assert(`${name}_topbar_height`, editor.topbarH != null && editor.topbarH >= 44 && editor.topbarH <= 80, editor.topbarH);

  await p.screenshot({ path: `${SH}${name}_editor.png` });
  await ctx.close();
}

await checkViewport('w390', 390, 844);
await checkViewport('w473', 473, 900);

await b.close();
fs.writeFileSync(SH + 'report.json', JSON.stringify(R, null, 2));
const fails = Object.entries(R).filter(([, v]) => !v.ok);
console.log(JSON.stringify(R, null, 2));
console.log(fails.length ? `FAILED ${fails.length}` : 'ALL_PASS');
console.log('shots', fs.readdirSync(SH));
process.exit(fails.length ? 1 : 0);
