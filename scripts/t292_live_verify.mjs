import { chromium } from 'playwright';
import fs from 'node:fs';

const OUT = '/workspace/permaculture-garden/app/shots/prod_t292';
const BASE = 'https://garden.plustree.net';
fs.mkdirSync(OUT, { recursive: true });

const exampleGarden = {
  schemaVersion: 1,
  meta: {
    name: '예시검증정원(저장안함)',
    createdAt: new Date().toISOString(),
    updatedAt: new Date().toISOString(),
    northDeg: 8,
    purpose: '배포 검증용 임시 예시 — Drive/서버 저장 금지',
    // intentionally no addressText
  },
  place: {
    center: { lon: 127.1, lat: 37.4 },
    bbox: { west: 127.098, south: 37.398, east: 127.102, north: 37.402 },
    zoom: 17,
    basemap: { provider: 'vworld-satellite', attribution: '브이월드(국토교통부)' },
  },
  features: [
    {
      id: 'b1', kind: 'boundary',
      geometry: { type: 'Polygon', coordinates: [[[127.0985,37.3985],[127.1015,37.3985],[127.1015,37.4015],[127.0985,37.4015],[127.0985,37.3985]]] },
      props: { name: '대지경계', areaM2: 180, shape: { mode: 'rectangle' } },
    },
    {
      id: 'k1', kind: 'bed',
      geometry: { type: 'Polygon', coordinates: [[[127.0992,37.3992],[127.1002,37.3992],[127.1002,37.4002],[127.0992,37.4002],[127.0992,37.3992]]] },
      props: { name: '키홀 가든', areaM2: 26, shape: { mode: 'polygon' }, note: '키홀 가든 예시' },
    },
    {
      id: 'p1', kind: 'path',
      geometry: { type: 'LineString', coordinates: [[127.0988,37.3990],[127.1008,37.4000]] },
      props: { name: '진입로', lengthM: 14, widthM: 1.2 },
    },
    {
      id: 't1', kind: 'plant',
      geometry: { type: 'Point', coordinates: [127.0997, 37.3997] },
      props: { label: '흰토끼풀', plantId: 'demo-clover', role: '지피' },
    },
    {
      id: 'h1', kind: 'house',
      geometry: { type: 'Point', coordinates: [127.0990, 37.4008] },
      props: { name: '작업채' },
    },
  ],
  ui: { activeLayerIds: ['satellite'] },
};

const browser = await chromium.launch({ headless: true });
const report = { clipboard: null, promptSample: null, netAiCalls: [], notes: [] };

async function setupPage(viewport) {
  const ctx = await browser.newContext({
    viewport,
    deviceScaleFactor: 2,
    isMobile: viewport.width <= 500,
    hasTouch: viewport.width <= 500,
  });
  // Attempt real clipboard permissions (may still be limited in headless)
  await ctx.grantPermissions(['clipboard-read', 'clipboard-write'], { origin: BASE }).catch(() => {});
  const page = await ctx.newPage();
  page.on('request', (req) => {
    const u = req.url();
    if (/openai|anthropic|generativelanguage|api\.openai|groq\.com|together\.xyz/i.test(u)) {
      report.netAiCalls.push(u.split('?')[0]);
    }
  });
  return { ctx, page };
}

async function enterWithExample(page) {
  await page.goto(BASE + '/', { waitUntil: 'networkidle', timeout: 60000 });
  await page.getByRole('button', { name: /로그인 없이 써보기/ }).click();
  await page.waitForTimeout(2000);
  const name = page.locator('input[placeholder*="텃밭"]');
  if (await name.count()) {
    await name.fill('예시검증정원');
    await page.locator('button[type=submit]').click().catch(() => {});
    await page.waitForTimeout(1500);
  }
  // Inject example design into localforage only (client autosave — not Drive)
  await page.evaluate(async (g) => {
    const { default: localforage } = await import('https://cdn.jsdelivr.net/npm/localforage@1.10.0/+esm').catch(() => ({ default: null }));
    // Prefer same-origin module if available; else IndexedDB direct
    async function put(rec) {
      if (localforage) {
        const store = localforage.createInstance({ name: 'permaculture-garden', storeName: 'autosave' });
        await store.setItem('current', { savedAt: new Date().toISOString(), file: rec });
        return;
      }
      // IDB fallback matching localforage shape is complex; skip
      throw new Error('no localforage');
    }
    try {
      await put(g);
    } catch {
      // Fallback: use app's own dynamic import path via page hack — store on window for next reload via IDB from built localforage in bundle
      const mod = await import('/assets/' + [...document.querySelectorAll('script[src]')].map(s=>s.src).find(s=>/index-.*\\.js/.test(s))?.split('/').pop());
      void mod;
    }
  }, exampleGarden).catch(() => {});

  // More reliable: use page's bundled localforage by evaluating store after exposing via runtime
  const injected = await page.evaluate(async (g) => {
    // Open IndexedDB the way localforage does
    return await new Promise((resolve) => {
      const req = indexedDB.open('permaculture-garden');
      req.onerror = () => resolve({ ok: false, err: 'idb_open' });
      req.onsuccess = () => {
        const db = req.result;
        // localforage uses storeName autosave; check object store names
        const names = [...db.objectStoreNames];
        if (!names.includes('autosave')) { resolve({ ok: false, err: 'no_store', names }); return; }
        const tx = db.transaction('autosave', 'readwrite');
        const store = tx.objectStore('autosave');
        // localforage keys values directly
        store.put({ savedAt: new Date().toISOString(), file: g }, 'current');
        tx.oncomplete = () => resolve({ ok: true, names });
        tx.onerror = () => resolve({ ok: false, err: 'put_fail' });
      };
    });
  }, exampleGarden);
  report.notes.push({ inject: injected });
  await page.reload({ waitUntil: 'networkidle' });
  await page.waitForTimeout(2500);
  // If modal appears again after reload
  const name2 = page.locator('input[placeholder*="텃밭"]');
  if (await name2.count()) {
    await name2.fill('예시검증정원');
    await page.locator('button[type=submit]').click().catch(() => {});
    await page.waitForTimeout(1200);
  }
}

async function openAerial(page) {
  const summaryBtn = page.getByRole('button', { name: /분석 요약/ });
  await summaryBtn.click();
  await page.waitForTimeout(800);
  await page.getByRole('button', { name: /조감도 프롬프트/ }).click();
  await page.waitForTimeout(1000);
}

// Landing shots
{
  const { ctx, page } = await setupPage({ width: 390, height: 844 });
  await page.goto(BASE + '/', { waitUntil: 'networkidle' });
  await page.waitForTimeout(1200);
  await page.screenshot({ path: `${OUT}/landing_390.png`, fullPage: true });
  await ctx.close();
}
{
  const { ctx, page } = await setupPage({ width: 473, height: 840 });
  await page.goto(BASE + '/', { waitUntil: 'networkidle' });
  await page.waitForTimeout(1200);
  await page.screenshot({ path: `${OUT}/landing_473.png`, fullPage: true });
  await ctx.close();
}

// App with example + filled prompt 390
{
  const { ctx, page } = await setupPage({ width: 390, height: 844 });
  await enterWithExample(page);
  await page.screenshot({ path: `${OUT}/app_example_390.png`, fullPage: false });
  await openAerial(page);
  const ta = page.locator('#aerial-prompt-text');
  const promptText = await ta.inputValue().catch(() => '');
  report.promptSample = promptText.slice(0, 800);
  fs.writeFileSync(`${OUT}/FILLED_PROMPT_example.txt`, promptText || '(empty)');
  // Ensure example content visible (키홀 etc.) — if inject failed, still capture UI
  await page.screenshot({ path: `${OUT}/aerial_filled_390.png`, fullPage: true });

  // Clipboard attempt (headless may mock/deny — report honestly)
  try {
    const clip = await page.evaluate(async () => {
      const ta = document.querySelector('#aerial-prompt-text');
      const text = ta?.value || '';
      const btn = [...document.querySelectorAll('button')].find((b) => /프롬프트\+도면 복사|프롬프트\+도면/.test(b.textContent || ''));
      if (!btn) return { ok: false, err: 'button_missing' };
      // Prefer clicking UI button to preserve activation path
      btn.click();
      await new Promise((r) => setTimeout(r, 2500));
      // Try read back
      let types = [];
      let textBack = null;
      try {
        const items = await navigator.clipboard.read();
        types = items.flatMap((it) => it.types);
        if (types.includes('text/plain')) {
          const blob = await items[0].getType('text/plain');
          textBack = (await blob.text()).slice(0, 120);
        }
      } catch (e) {
        return { ok: false, err: String(e.message || e), mode: 'click_then_read_failed', hint: document.getElementById('aerial-prompt-hint')?.textContent || '' };
      }
      return { ok: true, types, textBack, hint: document.getElementById('aerial-prompt-hint')?.textContent || '' };
    });
    report.clipboard = { ...clip, environment: 'playwright_headless_granted_permission' };
  } catch (e) {
    report.clipboard = { ok: false, err: String(e), environment: 'playwright_headless' };
  }

  // Empty design check in separate context would be heavy; use regenerate after clearing via evaluate of empty features not needed
  await ctx.close();
}

// 473 aerial filled
{
  const { ctx, page } = await setupPage({ width: 473, height: 840 });
  await enterWithExample(page);
  await openAerial(page);
  await page.screenshot({ path: `${OUT}/aerial_filled_473.png`, fullPage: true });
  // scroll panel
  await page.locator('.aerial-prompt-panel').evaluate((el) => { el.scrollTop = el.scrollHeight; }).catch(() => {});
  await page.screenshot({ path: `${OUT}/aerial_scrolled_473.png`, fullPage: false });
  // close
  await page.getByRole('button', { name: /조감도 프롬프트 닫기/ }).click().catch(() => {});
  await page.waitForTimeout(400);
  await page.screenshot({ path: `${OUT}/aerial_closed_473.png`, fullPage: false });
  await ctx.close();
}

fs.writeFileSync(`${OUT}/verify_report.json`, JSON.stringify(report, null, 2));
console.log(JSON.stringify({
  promptHasKeyhole: /키홀/.test(report.promptSample || ''),
  promptHasAddress: /태평로|서울특별시|126\.|37\./.test(report.promptSample || ''),
  netAiCalls: report.netAiCalls,
  clipboard: report.clipboard,
  inject: report.notes,
}, null, 2));
await browser.close();
