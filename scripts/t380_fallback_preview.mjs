import { chromium } from "playwright";

function classify(url) {
  if (/vworld\.kr/i.test(url)) return "vworld";
  if (/arcgisonline\.com|World_Imagery/i.test(url)) return "esri";
  return "other";
}

function redacted(url) {
  return url.replace(/\/1\.0\.0\/[^/]+\/Satellite\//, "/1.0.0/[key]/Satellite/");
}

async function run(label, { blockVworld }) {
  const browser = await chromium.launch({
    executablePath: "/usr/bin/google-chrome-stable",
    args: ["--headless=new", "--no-sandbox", "--disable-gpu"],
  });
  const page = await browser.newPage();
  const tiles = { vworld: [], esri: [], vworldStatus: [], esriStatus: [] };
  page.on("response", async (res) => {
    const kind = classify(res.url());
    if (kind === "vworld") tiles.vworldStatus.push(res.status());
    if (kind === "esri") tiles.esriStatus.push(res.status());
  });
  page.on("request", (req) => {
    const kind = classify(req.url());
    if (kind === "vworld") tiles.vworld.push(redacted(req.url()));
    if (kind === "esri") tiles.esri.push(redacted(req.url()));
  });
  if (blockVworld) {
    await page.route(/vworld\.kr/i, (route) => route.abort());
  }
  await page.goto("http://127.0.0.1:4173/app", { waitUntil: "domcontentloaded", timeout: 30000 });
  // wait for fallback or tiles
  try {
    await page.waitForFunction(
      () => {
        const t = document.body?.innerText || "";
        return t.includes("Esri") || t.includes("브이월드");
      },
      { timeout: 15000 },
    );
  } catch {}
  // give tiles time to fail + switch
  await page.waitForTimeout(4000);
  const body = await page.evaluate(() => document.body?.innerText || "");
  const hasFallbackMsg = /브이월드 지도를 불러오지 못해 Esri/.test(body);
  const hasTileFailCredit = /브이월드 타일을 불러오지 못해 전환/.test(body);
  const hasKeyMissingBadge = /목업: 브이월드 키 없음/.test(body);
  const hasTileFailBadge = /목업: 브이월드 타일 실패/.test(body);
  const hasVworldCredit = /지도: 브이월드\(국토교통부\)/.test(body);
  console.log(JSON.stringify({
    label,
    blockVworld,
    vworldRequests: tiles.vworld.length,
    esriRequests: tiles.esri.length,
    vworldStatuses: tiles.vworldStatus.slice(0, 8),
    esriStatuses: tiles.esriStatus.slice(0, 8),
    sampleVworld: tiles.vworld[0] || null,
    sampleEsri: tiles.esri[0] || null,
    hasFallbackMsg,
    hasTileFailCredit,
    hasKeyMissingBadge,
    hasTileFailBadge,
    hasVworldCredit,
  }, null, 2));
  await page.screenshot({ path: `/tmp/t380_${label}.png`, fullPage: true });
  await browser.close();
}

await run("natural", { blockVworld: false });
await run("blocked", { blockVworld: true });
