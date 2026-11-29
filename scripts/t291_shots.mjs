import { chromium } from 'playwright';
import fs from 'node:fs';
const OUT = '/workspace/permaculture-garden/app/shots/t291_wordmark_aerial';
const BASE = 'http://127.0.0.1:4179';
fs.mkdirSync(OUT, { recursive: true });
const browser = await chromium.launch({ headless: true });

async function shot(name, viewport, fn) {
  const ctx = await browser.newContext({
    viewport,
    deviceScaleFactor: 2,
    isMobile: viewport.width <= 500,
    hasTouch: viewport.width <= 500,
  });
  const page = await ctx.newPage();
  page.setDefaultTimeout(30000);
  await fn(page);
  await page.screenshot({ path: `${OUT}/${name}.png`, fullPage: true });
  await ctx.close();
  console.log('shot', name);
}

async function enterApp(page) {
  await page.goto(BASE + '/', { waitUntil: 'networkidle' });
  await page.getByRole('button', { name: /로그인 없이 써보기/ }).click();
  await page.waitForTimeout(2000);
  const name = page.locator('input[placeholder*="텃밭"]');
  if (await name.count()) {
    await name.fill('검증정원');
    await page.locator('button[type=submit]').click().catch(() => {});
    await page.waitForTimeout(1500);
  }
}

await shot('landing_390', { width: 390, height: 844 }, async (page) => {
  await page.goto(BASE + '/', { waitUntil: 'networkidle' });
  await page.waitForTimeout(1200);
});
await shot('landing_473', { width: 473, height: 840 }, async (page) => {
  await page.goto(BASE + '/', { waitUntil: 'networkidle' });
  await page.waitForTimeout(1200);
});
await shot('app_brand_390', { width: 390, height: 844 }, async (page) => {
  await enterApp(page);
});
await shot('summary_aerial_390', { width: 390, height: 844 }, async (page) => {
  await enterApp(page);
  const summaryBtn = page.getByRole('button', { name: /분석 요약/ });
  if (await summaryBtn.count()) {
    await summaryBtn.click();
    await page.waitForTimeout(800);
    const aerial = page.getByRole('button', { name: /조감도 프롬프트/ });
    if (await aerial.count()) {
      await aerial.click();
      await page.waitForTimeout(700);
    }
  } else {
    console.log('summary button missing');
  }
});
await shot('summary_aerial_473', { width: 473, height: 840 }, async (page) => {
  await enterApp(page);
  const summaryBtn = page.getByRole('button', { name: /분석 요약/ });
  if (await summaryBtn.count()) {
    await summaryBtn.click();
    await page.waitForTimeout(800);
    const aerial = page.getByRole('button', { name: /조감도 프롬프트/ });
    if (await aerial.count()) await aerial.click();
    await page.waitForTimeout(700);
  }
});

await browser.close();
console.log('done');
