import { chromium } from 'playwright';
import fs from 'node:fs';

const OUT = '/workspace/permaculture-garden/app/shots/prod_t300';
const BASE = 'https://garden.plustree.net';
const exampleGarden = {
  schemaVersion: 1,
  meta: {
    name: '예시검증정원(저장안함)',
    createdAt: new Date().toISOString(),
    updatedAt: new Date().toISOString(),
    northDeg: 8,
    purpose: '배포 검증용 임시 예시 — Drive/서버 저장 금지',
  },
  place: {
    center: { lon: 127.1, lat: 37.4 },
    bbox: { west: 127.098, south: 37.398, east: 127.102, north: 37.402 },
    zoom: 17,
    basemap: { provider: 'vworld-satellite', attribution: '브이월드(국토교통부)' },
  },
  features: [
    { id: 'b1', kind: 'boundary', geometry: { type: 'Polygon', coordinates: [[[127.0985,37.3985],[127.1015,37.3985],[127.1015,37.4015],[127.0985,37.4015],[127.0985,37.3985]]] }, props: { name: '대지경계', areaM2: 180, shape: { mode: 'rectangle' } } },
    { id: 'k1', kind: 'bed', geometry: { type: 'Polygon', coordinates: [[[127.0992,37.3992],[127.1002,37.3992],[127.1002,37.4002],[127.0992,37.4002],[127.0992,37.3992]]] }, props: { name: '키홀 가든', areaM2: 26, shape: { mode: 'polygon' }, note: '키홀 가든 예시' } },
    { id: 'p1', kind: 'path', geometry: { type: 'LineString', coordinates: [[127.0988,37.3990],[127.1008,37.4000]] }, props: { name: '진입로', lengthM: 14, widthM: 1.2 } },
    { id: 't1', kind: 'plant', geometry: { type: 'Point', coordinates: [127.0997, 37.3997] }, props: { label: '흰토끼풀', plantId: 'demo-clover', role: '지피' } },
    { id: 'h1', kind: 'house', geometry: { type: 'Point', coordinates: [127.0990, 37.4008] }, props: { name: '작업채' } },
  ],
  ui: { activeLayerIds: ['satellite'] },
};

const browser = await chromium.launch({ headless: true });
const out = { prompt: {}, topbar: {}, clipboard: null };

async function enterAndInject(page) {
  await page.goto(BASE + '/', { waitUntil: 'domcontentloaded', timeout: 60000 });
  await page.waitForTimeout(1200);
  const tryBtn = page.getByRole('button', { name: /로그인 없이 써보기/ });
  if (await tryBtn.count()) { await tryBtn.click(); await page.waitForTimeout(1200); }
  const name = page.locator('input[placeholder*="텃밭"]');
  if (await name.count()) {
    await name.fill('예시검증정원');
    await page.locator('button[type=submit]').click().catch(() => {});
    await page.waitForTimeout(1200);
  }
  const injected = await page.evaluate(async (g) => {
    return await new Promise((resolve) => {
      const req = indexedDB.open('permaculture-garden');
      req.onerror = () => resolve({ ok: false, err: 'idb_open' });
      req.onsuccess = () => {
        const db = req.result;
        const names = [...db.objectStoreNames];
        if (!names.includes('autosave')) { resolve({ ok: false, err: 'no_store', names }); return; }
        const tx = db.transaction('autosave', 'readwrite');
        tx.objectStore('autosave').put({ savedAt: new Date().toISOString(), file: g }, 'current');
        tx.oncomplete = () => resolve({ ok: true, names });
        tx.onerror = () => resolve({ ok: false, err: 'put_fail' });
      };
    });
  }, exampleGarden);
  out.inject = injected;
  await page.reload({ waitUntil: 'domcontentloaded' });
  await page.waitForTimeout(2000);
  const name2 = page.locator('input[placeholder*="텃밭"]');
  if (await name2.count()) {
    await name2.fill('예시검증정원');
    await page.locator('button[type=submit]').click().catch(() => {});
    await page.waitForTimeout(1000);
  }
}

function measureTopbarIcons(page) {
  return page.evaluate(() => {
    const menu = document.querySelector('.top-menu') || document.querySelector('[class*="top-menu"]');
    if (!menu) return { error: 'no_menu' };
    const btns = [...menu.querySelectorAll('button.icon-btn, button')];
    const boxes = btns.map((b) => {
      const r = b.getBoundingClientRect();
      return { label: (b.getAttribute('aria-label') || b.title || '').trim(), x: r.x, y: Math.round(r.y), w: r.width, h: r.height, right: r.right };
    }).filter((b) => b.w > 8 && b.h > 8 && b.label);
    const ys = [...new Set(boxes.map((b) => b.y))].sort((a,b)=>a-b);
    const rows = [];
    for (const y of ys) if (!rows.length || y - rows[rows.length-1] > 18) rows.push(y);
    const vw = innerWidth;
    return {
      iconCount: boxes.length,
      labels: boxes.map(b=>b.label),
      rowYs: rows,
      rowCount: rows.length,
      hasPrint: boxes.some(b=>/인쇄/.test(b.label)),
      allInViewport: boxes.every(b => b.x >= -1 && b.right <= vw + 2),
      noHScroll: menu.scrollWidth <= menu.clientWidth + 1,
      menu: { scrollWidth: menu.scrollWidth, clientWidth: menu.clientWidth, h: menu.getBoundingClientRect().height },
      minW: Math.min(...boxes.map(b=>b.w)),
      minH: Math.min(...boxes.map(b=>b.h)),
    };
  });
}

for (const vp of [{w:320,h:720},{w:360,h:740},{w:390,h:844},{w:473,h:840},{w:740,h:360},{w:1280,h:800}]) {
  const tag = vp.w === 740 ? 'landscape740' : (vp.w === 1280 ? 'desktop1280' : `w${vp.w}`);
  const ctx = await browser.newContext({ viewport: { width: vp.w, height: vp.h }, deviceScaleFactor: 2, isMobile: vp.w <= 500, hasTouch: vp.w <= 500 });
  await ctx.grantPermissions(['clipboard-read','clipboard-write'], { origin: BASE }).catch(()=>{});
  const page = await ctx.newPage();
  await enterAndInject(page);
  out.topbar[tag] = await measureTopbarIcons(page);
  await page.screenshot({ path: `${OUT}/app_topbar_injected_${tag}.png`, fullPage: false });
  if (vp.w === 390) {
    await page.getByLabel(/분석 요약 — 대지/).click();
    await page.waitForTimeout(600);
    await page.getByRole('button', { name: /조감도 프롬프트/ }).click();
    await page.waitForTimeout(900);
    const text = await page.locator('#aerial-prompt-text').inputValue().catch(()=> '');
    const lines = text.split('\n').map(s=>s.trim()).filter(Boolean);
    out.prompt = {
      first3: lines.slice(0,3),
      startsAttach: (lines[0]||'').startsWith('첨부한 도면'),
      hasNoInvent: /새 정원을 창작하지 마세요/.test(text),
      hasPriority: /최우선/.test(text),
      hasKeyhole: /키홀/.test(text),
      sample: text.slice(0,500),
    };
    fs.writeFileSync(`${OUT}/FILLED_PROMPT_example.txt`, text);
    await page.screenshot({ path: `${OUT}/aerial_filled_390.png`, fullPage: true });
    const clip = await page.evaluate(async () => {
      const btn = [...document.querySelectorAll('button')].find(b => /프롬프트\+도면/.test(b.textContent||''));
      if (!btn) return { ok:false, err:'no_btn' };
      btn.click();
      await new Promise(r=>setTimeout(r,2000));
      try {
        const items = await navigator.clipboard.read();
        const types = items.flatMap(it => it.types);
        let textBack=null, hasPng=false;
        for (const it of items) {
          if (it.types.includes('text/plain')) textBack = (await (await it.getType('text/plain')).text()).slice(0,120);
          if (it.types.includes('image/png')) {
            const blob = await it.getType('image/png');
            hasPng = blob.size > 100;
          }
        }
        return { ok:true, types, textBack, hasPng, pngHint: document.getElementById('aerial-prompt-hint')?.textContent||'' };
      } catch(e) {
        return { ok:false, err:String(e.message||e), hint: document.getElementById('aerial-prompt-hint')?.textContent||'' };
      }
    });
    out.clipboard = { ...clip, environment: 'playwright_headless_granted_permission', note: '실 Chromium clipboard.read 검증' };
  }
  await ctx.close();
}

fs.writeFileSync(`${OUT}/verify_prompt_topbar.json`, JSON.stringify(out, null, 2));
console.log(JSON.stringify(out, null, 2));
await browser.close();
