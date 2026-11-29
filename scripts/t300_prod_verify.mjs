import { chromium } from 'playwright';
import fs from 'node:fs';

const OUT = '/workspace/permaculture-garden/app/shots/prod_t300';
const BASE = 'https://garden.plustree.net';
fs.mkdirSync(OUT, { recursive: true });

const report = {
  base: BASE,
  startedAtKST: null,
  finishedAtKST: null,
  deployHint: null,
  http: {},
  landing: {},
  prompt: {},
  print: {},
  topbar: {},
  clipboard: null,
  soil: null,
  headers: null,
  fonts: null,
  bundles: null,
  netAiCalls: [],
  notes: [],
};

function kstNow() {
  return new Intl.DateTimeFormat('sv-SE', {
    timeZone: 'Asia/Seoul',
    year: 'numeric', month: '2-digit', day: '2-digit',
    hour: '2-digit', minute: '2-digit', second: '2-digit',
    hour12: false,
  }).format(new Date()).replace(' ', 'T') + '+09:00';
}

report.startedAtKST = kstNow();

const browser = await chromium.launch({ headless: true });

async function setupPage(viewport) {
  const ctx = await browser.newContext({
    viewport,
    deviceScaleFactor: 2,
    isMobile: viewport.width <= 500,
    hasTouch: viewport.width <= 500,
  });
  await ctx.grantPermissions(['clipboard-read', 'clipboard-write'], { origin: BASE }).catch(() => {});
  const page = await ctx.newPage();
  page.setDefaultTimeout(45000);
  page.on('request', (req) => {
    const u = req.url();
    if (/openai|anthropic|generativelanguage|api\.openai|groq\.com|together\.xyz|api\.x\.ai/i.test(u)) {
      report.netAiCalls.push(u.split('?')[0]);
    }
  });
  return { ctx, page };
}

async function enterApp(page) {
  await page.goto(BASE + '/', { waitUntil: 'domcontentloaded', timeout: 60000 });
  await page.waitForTimeout(1500);
  const tryBtn = page.getByRole('button', { name: /로그인 없이 써보기/ });
  if (await tryBtn.count()) {
    await tryBtn.click();
    await page.waitForTimeout(1500);
  }
  const name = page.locator('input[placeholder*="텃밭"]');
  if (await name.count()) {
    await name.fill('예시검증정원');
    await page.locator('button[type=submit]').click().catch(() => {});
    await page.waitForTimeout(1500);
  }
}

async function measureTopbar(page) {
  return await page.evaluate(() => {
    const topbar = document.querySelector('.topbar, header.topbar, [class*="topbar"]') || document.querySelector('header');
    const menu = document.querySelector('.top-menu, .topMenu, nav.top-menu, [class*="TopMenu"]') || topbar;
    const icons = [...document.querySelectorAll('button')].filter((b) => {
      const t = (b.getAttribute('aria-label') || b.title || b.textContent || '').trim();
      return /새 정원|열기|저장|내보내기|기본정보|주소검색|영역지정|되돌리기|다시하기|분석|인쇄|배경 사진|레이어|설정/.test(t) ||
        /새 정원|열기|저장|내보내기|기본정보|주소검색|영역지정|되돌리기|다시하기|분석|인쇄|배경|레이어|설정/.test(b.getAttribute('title') || '');
    });
    // Prefer title/aria from top menu region
    const menuRoot = document.querySelector('.top-menu') || document.querySelector('[class*="top-menu"]') || document.querySelector('header');
    const menuBtns = menuRoot ? [...menuRoot.querySelectorAll('button')] : icons;
    const boxes = menuBtns.map((b) => {
      const r = b.getBoundingClientRect();
      return {
        label: (b.getAttribute('aria-label') || b.title || b.textContent || '').trim().slice(0, 80),
        x: Math.round(r.x), y: Math.round(r.y), w: Math.round(r.width), h: Math.round(r.height),
        right: Math.round(r.right), bottom: Math.round(r.bottom),
      };
    }).filter((b) => b.w > 0 && b.h > 0);
    const ys = [...new Set(boxes.map((b) => b.y))].sort((a, b) => a - b);
    // cluster into rows: gap > 20 => new row
    const rows = [];
    for (const y of ys) {
      if (!rows.length || y - rows[rows.length - 1] > 20) rows.push(y);
    }
    const vw = window.innerWidth;
    const allInViewport = boxes.every((b) => b.x >= 0 && b.right <= vw + 1);
    const tb = topbar?.getBoundingClientRect();
    const mb = menuRoot?.getBoundingClientRect();
    const hasPrint = boxes.some((b) => /인쇄|Printer|print/i.test(b.label));
    const minIconW = boxes.length ? Math.min(...boxes.map((b) => b.w)) : 0;
    const minIconH = boxes.length ? Math.min(...boxes.map((b) => b.h)) : 0;
    const noHScroll = (menuRoot?.scrollWidth || 0) <= (menuRoot?.clientWidth || 0) + 1;
    return {
      viewport: { w: vw, h: window.innerHeight },
      topbar: tb ? { y: tb.y, h: tb.height, w: tb.width, scrollWidth: topbar.scrollWidth, clientWidth: topbar.clientWidth } : null,
      menu: mb ? { y: mb.y, h: mb.height, w: mb.width, scrollWidth: menuRoot.scrollWidth, clientWidth: menuRoot.clientWidth } : null,
      iconCount: boxes.length,
      labels: boxes.map((b) => b.label),
      hasPrint,
      rowYs: rows,
      rowCount: rows.length,
      minIconW, minIconH,
      allInViewport,
      noHScroll,
      boxes,
    };
  });
}

// HTTP / assets / soil prechecks via page context after first load
{
  const { ctx, page } = await setupPage({ width: 1280, height: 800 });
  const res = await page.goto(BASE + '/', { waitUntil: 'networkidle', timeout: 60000 });
  report.http.home = res?.status() || null;
  const html = await page.content();
  const bundles = [...html.matchAll(/assets\/([A-Za-z0-9_.-]+)/g)].map((m) => m[1]);
  report.bundles = [...new Set(bundles)];
  report.deployHint = {
    indexJs: (html.match(/index-[A-Za-z0-9_-]+\.js/) || [])[0] || null,
    indexCss: (html.match(/index-[A-Za-z0-9_-]+\.css/) || [])[0] || null,
  };
  // headers via evaluate fetch
  const hdr = await page.evaluate(async (base) => {
    const r = await fetch(base + '/', { method: 'GET' });
    const keys = ['content-security-policy','x-frame-options','permissions-policy','referrer-policy','x-content-type-options'];
    const out = {};
    for (const k of keys) out[k] = r.headers.get(k);
    return out;
  }, BASE);
  report.headers = hdr;
  const font = await page.evaluate(async (base) => {
    const r = await fetch(base + '/fonts/hancom-malangmalang/HancomMalangMalang-Regular.ttf');
    return { status: r.status, size: (await r.arrayBuffer()).byteLength };
  }, BASE);
  report.fonts = font;
  const soil = await page.evaluate(async (base) => {
    const r = await fetch(base + '/api/soil?op=getSoilDrngGradSpecificInfo&STDG_CD=1114010100');
    const t = await r.text();
    return { status: r.status, ct: r.headers.get('content-type'), cache: r.headers.get('x-soil-cache'), head: t.slice(0, 120) };
  }, BASE);
  report.soil = soil;
  await page.screenshot({ path: `${OUT}/landing_desktop_1280.png`, fullPage: true });
  await ctx.close();
}

// Landing feature cards + #how
for (const vp of [
  { w: 390, h: 844, tag: '390' },
  { w: 473, h: 840, tag: '473' },
]) {
  const { ctx, page } = await setupPage({ width: vp.w, height: vp.h });
  await page.goto(BASE + '/', { waitUntil: 'networkidle', timeout: 60000 });
  await page.waitForTimeout(1200);
  await page.screenshot({ path: `${OUT}/landing_${vp.tag}.png`, fullPage: true });
  // features section
  await page.locator('#features, .feature-cards, [class*="feature"]').first().scrollIntoViewIfNeeded().catch(() => {});
  await page.waitForTimeout(400);
  await page.screenshot({ path: `${OUT}/landing_features_${vp.tag}.png`, fullPage: false });
  // how
  const how = page.locator('#how');
  if (await how.count()) {
    await how.scrollIntoViewIfNeeded();
    await page.waitForTimeout(400);
    const howText = await how.innerText().catch(() => '');
    report.landing[`how_${vp.tag}`] = { present: true, textSample: howText.slice(0, 400) };
  } else {
    report.landing[`how_${vp.tag}`] = { present: false };
  }
  await page.screenshot({ path: `${OUT}/landing_how_${vp.tag}.png`, fullPage: false });
  // feature card presence
  const feat = await page.evaluate(() => {
    const cards = [...document.querySelectorAll('.feature-card, [class*="feature-card"], section .card')];
    const texts = cards.map((c) => (c.textContent || '').trim().slice(0, 80));
    const body = document.body.innerText;
    return {
      cardCount: cards.length,
      hasHow: !!document.querySelector('#how'),
      mentions: {
        attach: /첨부|도면/.test(body),
        print: /인쇄|프린터/.test(body),
        steps: /4단계|단계/.test(body),
      },
      sample: texts.slice(0, 6),
    };
  });
  report.landing[`features_${vp.tag}`] = feat;
  await ctx.close();
}

// Mobile topbar 2-row + print preview + prompt
const widths = [
  { w: 320, h: 720 },
  { w: 360, h: 740 },
  { w: 390, h: 844 },
  { w: 473, h: 840 },
];

for (const vp of widths) {
  const tag = String(vp.w);
  const { ctx, page } = await setupPage({ width: vp.w, height: vp.h });
  await enterApp(page);
  await page.waitForTimeout(800);
  const tb = await measureTopbar(page);
  report.topbar[`w${tag}`] = tb;
  await page.screenshot({ path: `${OUT}/app_topbar_${tag}.png`, fullPage: false });

  // Print button → preview (must NOT auto-print)
  let printed = false;
  page.on('dialog', async (d) => { await d.dismiss().catch(() => {}); });
  await page.exposeFunction('__markPrinted', () => { printed = true; }).catch(() => {});
  await page.addInitScript(() => {
    const orig = window.print;
    window.print = function () {
      window.__printCalled = true;
      // do not call orig
    };
  });
  // re-apply after navigation already done — patch now
  await page.evaluate(() => {
    window.__printCalled = false;
    window.print = function () { window.__printCalled = true; };
  });

  const printBtn = page.getByLabel(/인쇄 — 분석 요약 인쇄 미리보기/);
  if (await printBtn.count()) {
    await printBtn.first().click();
    await page.waitForTimeout(1000);
    const printState = await page.evaluate(() => {
      const modal = document.querySelector('.summary-modal, [class*="SummaryModal"], [class*="summary"]');
      const printInModal = [...document.querySelectorAll('button')].some((b) => /인쇄/.test(b.textContent || '') || /인쇄/.test(b.getAttribute('aria-label') || ''));
      const aerial = [...document.querySelectorAll('button')].some((b) => /조감도/.test(b.textContent || '') || /조감도/.test(b.getAttribute('aria-label') || ''));
      const analysis = [...document.querySelectorAll('button')].some((b) => /^분석$|분석 \(/.test((b.getAttribute('aria-label') || b.textContent || '').trim()));
      return {
        printCalled: !!window.__printCalled,
        modalVisible: !!(modal && getComputedStyle(modal).display !== 'none'),
        modalText: (modal?.innerText || '').slice(0, 200),
        hasPrintInUi: printInModal,
        hasAerialBtn: aerial,
        hasAnalysisBtn: analysis,
      };
    });
    report.print[`w${tag}`] = printState;
    await page.screenshot({ path: `${OUT}/print_preview_${tag}.png`, fullPage: false });
    // close modal if open
    await page.keyboard.press('Escape').catch(() => {});
    await page.waitForTimeout(400);
  } else {
    report.print[`w${tag}`] = { error: 'print_button_missing' };
  }

  // Prompt via summary → aerial
  const summaryBtn = page.getByLabel(/분석 요약 — 대지/);
  if (await summaryBtn.count()) {
    await summaryBtn.click();
    await page.waitForTimeout(600);
    const aerialBtn = page.getByRole('button', { name: /조감도 프롬프트/ });
    if (await aerialBtn.count()) {
      await aerialBtn.click();
      await page.waitForTimeout(800);
      const ta = page.locator('#aerial-prompt-text');
      const promptText = await ta.inputValue().catch(() => '');
      const first = (promptText.split('\n').filter(Boolean)[0] || '').trim();
      report.prompt[`w${tag}`] = {
        firstLine: first,
        startsAttach: first.startsWith('첨부한 도면'),
        hasNoInvent: /새 정원을 창작하지 마세요/.test(promptText),
        hasAttachRequired: /첨부/.test(promptText) && /필수|없으면|요청/.test(promptText),
        sample: promptText.slice(0, 400),
      };
      await page.screenshot({ path: `${OUT}/aerial_empty_${tag}.png`, fullPage: true });
      if (tag === '390') {
        // clipboard attempt once
        try {
          const clip = await page.evaluate(async () => {
            const btn = [...document.querySelectorAll('button')].find((b) => /프롬프트\+도면/.test(b.textContent || ''));
            if (!btn) return { ok: false, err: 'button_missing' };
            btn.click();
            await new Promise((r) => setTimeout(r, 2000));
            try {
              const items = await navigator.clipboard.read();
              const types = items.flatMap((it) => it.types);
              let textBack = null;
              if (types.includes('text/plain')) {
                const blob = await items[0].getType('text/plain');
                textBack = (await blob.text()).slice(0, 160);
              }
              return { ok: true, types, textBack, hint: document.getElementById('aerial-prompt-hint')?.textContent || '' };
            } catch (e) {
              return { ok: false, err: String(e.message || e), hint: document.getElementById('aerial-prompt-hint')?.textContent || '', mode: 'read_failed_after_click' };
            }
          });
          report.clipboard = { ...clip, environment: 'playwright_headless_granted_permission' };
        } catch (e) {
          report.clipboard = { ok: false, err: String(e), environment: 'playwright_headless' };
        }
      }
    }
  }
  await ctx.close();
}

// Landscape + desktop regression
{
  const { ctx, page } = await setupPage({ width: 740, height: 360 });
  await enterApp(page);
  report.topbar.landscape740 = await measureTopbar(page);
  await page.screenshot({ path: `${OUT}/app_landscape_740x360.png`, fullPage: false });
  await ctx.close();
}
{
  const { ctx, page } = await setupPage({ width: 1280, height: 800 });
  await enterApp(page);
  report.topbar.desktop1280 = await measureTopbar(page);
  await page.screenshot({ path: `${OUT}/app_desktop_1280.png`, fullPage: false });
  // open print on desktop too
  await page.evaluate(() => { window.__printCalled = false; window.print = () => { window.__printCalled = true; }; });
  const printBtn = page.getByLabel(/인쇄 — 분석 요약 인쇄 미리보기/);
  if (await printBtn.count()) {
    await printBtn.first().click();
    await page.waitForTimeout(800);
    report.print.desktop1280 = await page.evaluate(() => ({
      printCalled: !!window.__printCalled,
      modalText: (document.querySelector('.summary-modal, [class*="summary"]')?.innerText || '').slice(0, 160),
    }));
    await page.screenshot({ path: `${OUT}/print_preview_desktop_1280.png`, fullPage: false });
  }
  await ctx.close();
}

report.finishedAtKST = kstNow();
fs.writeFileSync(`${OUT}/verify.json`, JSON.stringify(report, null, 2));
console.log(JSON.stringify({
  started: report.startedAtKST,
  finished: report.finishedAtKST,
  deployHint: report.deployHint,
  home: report.http.home,
  soil: report.soil,
  prompt390: report.prompt.w390,
  print390: report.print.w390,
  topbar320: { rows: report.topbar.w320?.rowCount, allIn: report.topbar.w320?.allInViewport, noHScroll: report.topbar.w320?.noHScroll, hasPrint: report.topbar.w320?.hasPrint },
  clipboard: report.clipboard,
  netAiCalls: report.netAiCalls,
  bundles: report.bundles,
}, null, 2));
await browser.close();
