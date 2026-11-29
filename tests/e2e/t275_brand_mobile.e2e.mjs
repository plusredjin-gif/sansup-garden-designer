import { chromium } from 'playwright';
import fs from 'node:fs';

const BASE = 'http://127.0.0.1:4182';
const SH = '/workspace/permaculture-garden/shots/t275_brand/';
fs.mkdirSync(SH, { recursive: true });
const R = {};
const assert = (k, cond, detail) => {
  R[k] = { ok: !!cond, detail: detail ?? null };
  if (!cond) console.error('FAIL', k, detail);
};

const b = await chromium.launch();

// Landing desktop
{
  const ctx = await b.newContext({ viewport: { width: 1280, height: 800 } });
  const p = await ctx.newPage();
  await p.goto(BASE + '/', { waitUntil: 'networkidle' });
  const headImgs = await p.locator('.lp-head img').count();
  const brandText = await p.locator('.lp-brand-title').innerText();
  const footLogo = await p.locator('.lp-foot img.brand-logo').count();
  const footHref = await p.locator('.lp-foot a.lp-foot-plustree').getAttribute('href');
  assert('landing_head_no_plustree_logo', headImgs === 0, `headImgs=${headImgs}`);
  assert('landing_brand_text', brandText.includes('산숲정원'), brandText);
  assert('landing_footer_plustree_logo', footLogo >= 1, `footLogo=${footLogo}`);
  assert('landing_footer_link', footHref === 'https://www.plustree.net/', footHref);
  await p.screenshot({ path: SH + 'landing_desktop.png', fullPage: true });
  await ctx.close();
}

// Landing + editor mobile
{
  const ctx = await b.newContext({
    viewport: { width: 390, height: 844 },
    deviceScaleFactor: 2,
    isMobile: true,
    hasTouch: true,
  });
  const p = await ctx.newPage();
  await p.goto(BASE + '/', { waitUntil: 'networkidle' });

  const headImgs = await p.locator('.lp-head img').count();
  const brandText = await p.locator('.lp-brand-title').innerText();
  const brandVisible = await p.locator('.lp-brand-title').evaluate((el) => {
    const s = getComputedStyle(el);
    return s.display !== 'none' && s.visibility !== 'hidden' && el.getBoundingClientRect().width > 0;
  });
  const brandColor = await p.locator('.lp-brand-title').evaluate((el) => getComputedStyle(el).color);
  assert('mobile_landing_head_no_logo', headImgs === 0, headImgs);
  assert('mobile_landing_brand_visible', brandVisible && brandText.includes('산숲정원'), { brandText, brandVisible, brandColor });
  await p.screenshot({ path: SH + 'landing_mobile.png' });
  await p.locator('.lp-foot').scrollIntoViewIfNeeded();
  await p.screenshot({ path: SH + 'landing_mobile_footer.png' });
  const footLogo = await p.locator('.lp-foot img.brand-logo').count();
  assert('mobile_landing_footer_logo', footLogo >= 1, footLogo);

  // Enter editor without login
  await p.getByRole('button', { name: '로그인 없이 써보기' }).first().click();
  await p.waitForURL('**/app');
  // dismiss new garden modal if present
  const nameInput = p.locator('input[placeholder="예: 햇살 텃밭"]');
  if (await nameInput.count()) {
    await nameInput.fill('모바일 브랜드 점검');
    await p.click('button[type=submit]');
    await p.waitForTimeout(600);
  }
  const topBrand = await p.locator('.brand .brand-title').innerText();
  const topBrandStyle = await p.locator('.brand .brand-title').evaluate((el) => {
    const s = getComputedStyle(el);
    const r = el.getBoundingClientRect();
    return {
      display: s.display,
      color: s.color,
      fontSize: s.fontSize,
      fontWeight: s.fontWeight,
      width: r.width,
      height: r.height,
      topbarH: document.querySelector('.topbar')?.getBoundingClientRect().height ?? null,
    };
  });
  const topbarHasLogoImg = await p.locator('.topbar img.brand-logo').count();
  assert('mobile_topbar_text_brand', topBrand.includes('산숲정원'), topBrand);
  assert('mobile_topbar_brand_visible', topBrandStyle.display !== 'none' && topBrandStyle.width > 0, topBrandStyle);
  assert('mobile_topbar_no_plustree_logo', topbarHasLogoImg === 0, topbarHasLogoImg);
  assert('mobile_topbar_height_ok', topBrandStyle.topbarH != null && topBrandStyle.topbarH >= 44 && topBrandStyle.topbarH <= 72, topBrandStyle.topbarH);
  // contrast: color should not be too light — parse rgb
  const m = /rgba?\((\d+),\s*(\d+),\s*(\d+)/.exec(topBrandStyle.color);
  if (m) {
    const [r, g, bch] = m.slice(1).map(Number);
    // relative luminance rough; green brand on light bg — require not washed out
    const lum = (0.2126 * r + 0.7152 * g + 0.0722 * bch) / 255;
    assert('mobile_topbar_brand_contrast_lum', lum < 0.55, { color: topBrandStyle.color, lum });
  } else {
    assert('mobile_topbar_brand_contrast_lum', false, topBrandStyle.color);
  }
  await p.screenshot({ path: SH + 'editor_mobile_topbar.png' });

  // StatusBar PlusTree
  const sbLogo = await p.locator('.statusbar img.brand-logo').count();
  const sbLink = await p.locator('.statusbar a.statusbar-plustree').getAttribute('href');
  assert('editor_statusbar_plustree', sbLogo >= 1 && sbLink === 'https://www.plustree.net/', { sbLogo, sbLink });
  await p.locator('.statusbar').scrollIntoViewIfNeeded().catch(() => {});
  await p.screenshot({ path: SH + 'editor_mobile_statusbar.png' });
  await ctx.close();
}

await b.close();
fs.writeFileSync(SH + 'report.json', JSON.stringify(R, null, 2));
const fails = Object.entries(R).filter(([, v]) => !v.ok);
console.log(JSON.stringify(R, null, 2));
console.log(fails.length ? `FAILED ${fails.length}` : 'ALL_PASS');
process.exit(fails.length ? 1 : 0);
