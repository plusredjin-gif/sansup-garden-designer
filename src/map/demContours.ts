import TileLayer from "ol/layer/Tile";
import XYZ from "ol/source/XYZ";
import type Tile from "ol/Tile";
import type ImageTile from "ol/ImageTile";

/**
 * 바탕지도(위성·배경 사진) 위에 겹치는 등고선 타일 레이어.
 * AWS Terrain Tiles(Terrarium, CORS 허용)를 브라우저에서 읽어 캔버스에 등고선을 그린다.
 * 산숲 현장조사(transit-app)의 demContours.ts 와 같은 방식이다.
 */

const DEM_URL = 'https://s3.amazonaws.com/elevation-tiles-prod/terrarium';
const DEM_MAX_ZOOM = 15;
export const CONTOUR_OVERLAY_MIN_ZOOM = 11;
const TILE = 256;

export type OverlayInterval = 'auto' | 2 | 5 | 10 | 20 | 50 | 100;
export const OVERLAY_INTERVALS: OverlayInterval[] = ['auto', 2, 5, 10, 20, 50, 100];

export function autoInterval(zoom: number): number {
  if (zoom <= 12) return 50;
  if (zoom === 13) return 20;
  if (zoom === 14) return 10;
  return 5;
}

const demCache = new Map<string, Promise<Float32Array | null>>();
const DEM_CACHE_MAX = 160;

function loadDem(z: number, x: number, y: number): Promise<Float32Array | null> {
  const n = 2 ** z;
  if (y < 0 || y >= n) return Promise.resolve(null);
  const xx = ((x % n) + n) % n;
  const key = `${z}/${xx}/${y}`;
  const hit = demCache.get(key);
  if (hit) return hit;
  const p = new Promise<Float32Array | null>((resolve) => {
    const img = new Image();
    img.crossOrigin = 'anonymous';
    img.onload = () => {
      try {
        const c = document.createElement('canvas');
        c.width = TILE;
        c.height = TILE;
        const ctx = c.getContext('2d', { willReadFrequently: true });
        if (!ctx) return resolve(null);
        ctx.drawImage(img, 0, 0);
        const d = ctx.getImageData(0, 0, TILE, TILE).data;
        const out = new Float32Array(TILE * TILE);
        for (let i = 0; i < out.length; i += 1) {
          const o = i * 4;
          out[i] = d[o] * 256 + d[o + 1] + d[o + 2] / 256 - 32768;
        }
        resolve(out);
      } catch {
        resolve(null);
      }
    };
    img.onerror = () => resolve(null);
    img.src = `${DEM_URL}/${z}/${xx}/${y}.png`;
  });
  demCache.set(key, p);
  if (demCache.size > DEM_CACHE_MAX) {
    const first = demCache.keys().next().value;
    if (first) demCache.delete(first);
  }
  return p;
}

/**
 * 표시 타일 (z, x, y)에 대해 (N+1) x (N+1) 표고 격자를 만든다. 오른쪽·아래 이웃 1픽셀을 포함해
 * 타일 경계에서 선이 끊기지 않게 한다.
 */
async function sampleGrid(z: number, x: number, y: number): Promise<{ grid: Float32Array; size: number } | null> {
  const dz = Math.min(z, DEM_MAX_ZOOM);
  const scale = 2 ** (z - dz); // 표시 픽셀 / DEM 픽셀
  const size = TILE + 1;
  const originPx = (x * TILE) / scale; // DEM 전역 픽셀 좌표
  const originPy = (y * TILE) / scale;
  const step = 1 / scale;

  // 필요한 DEM 타일 미리 읽기
  const need = new Set<string>();
  const pxMin = Math.floor(originPx);
  const pxMax = Math.floor(originPx + TILE * step) + 1;
  const pyMin = Math.floor(originPy);
  const pyMax = Math.floor(originPy + TILE * step) + 1;
  for (let ty = Math.floor(pyMin / TILE); ty <= Math.floor(pyMax / TILE); ty += 1) {
    for (let tx = Math.floor(pxMin / TILE); tx <= Math.floor(pxMax / TILE); tx += 1) need.add(`${tx}/${ty}`);
  }
  const tiles = new Map<string, Float32Array | null>();
  await Promise.all(
    [...need].map(async (k) => {
      const [tx, ty] = k.split('/').map(Number);
      tiles.set(k, await loadDem(dz, tx, ty));
    }),
  );
  const at = (gx: number, gy: number): number => {
    const tx = Math.floor(gx / TILE);
    const ty = Math.floor(gy / TILE);
    const t = tiles.get(`${tx}/${ty}`);
    if (!t) return NaN;
    const lx = gx - tx * TILE;
    const ly = gy - ty * TILE;
    return t[ly * TILE + lx];
  };

  const grid = new Float32Array(size * size);
  let any = false;
  for (let j = 0; j < size; j += 1) {
    const gy = originPy + j * step;
    for (let i = 0; i < size; i += 1) {
      const gx = originPx + i * step;
      let v: number;
      if (scale === 1) {
        v = at(Math.round(gx), Math.round(gy));
      } else {
        // 이중선형 보간
        const x0 = Math.floor(gx);
        const y0 = Math.floor(gy);
        const fx = gx - x0;
        const fy = gy - y0;
        const a = at(x0, y0);
        const b = at(x0 + 1, y0);
        const c = at(x0, y0 + 1);
        const d = at(x0 + 1, y0 + 1);
        v = a * (1 - fx) * (1 - fy) + b * fx * (1 - fy) + c * (1 - fx) * fy + d * fx * fy;
      }
      if (Number.isFinite(v)) any = true;
      grid[j * size + i] = v;
    }
  }
  return any ? { grid, size } : null;
}

interface Segment {
  x1: number;
  y1: number;
  x2: number;
  y2: number;
}

function marchingSquares(grid: Float32Array, size: number, level: number, out: Segment[]): void {
  const lerp = (a: number, b: number) => {
    const d = b - a;
    return Math.abs(d) < 1e-9 ? 0.5 : (level - a) / d;
  };
  for (let j = 0; j < size - 1; j += 1) {
    for (let i = 0; i < size - 1; i += 1) {
      const tl = grid[j * size + i];
      const tr = grid[j * size + i + 1];
      const br = grid[(j + 1) * size + i + 1];
      const bl = grid[(j + 1) * size + i];
      if (!Number.isFinite(tl) || !Number.isFinite(tr) || !Number.isFinite(br) || !Number.isFinite(bl)) continue;
      let idx = 0;
      if (tl >= level) idx |= 8;
      if (tr >= level) idx |= 4;
      if (br >= level) idx |= 2;
      if (bl >= level) idx |= 1;
      if (idx === 0 || idx === 15) continue;
      const top = (): [number, number] => [i + lerp(tl, tr), j];
      const right = (): [number, number] => [i + 1, j + lerp(tr, br)];
      const bottom = (): [number, number] => [i + lerp(bl, br), j + 1];
      const left = (): [number, number] => [i, j + lerp(tl, bl)];
      const add = (a: [number, number], b: [number, number]) => out.push({ x1: a[0], y1: a[1], x2: b[0], y2: b[1] });
      switch (idx) {
        case 1: add(left(), bottom()); break;
        case 2: add(bottom(), right()); break;
        case 3: add(left(), right()); break;
        case 4: add(top(), right()); break;
        case 5: {
          const center = (tl + tr + br + bl) / 4;
          if (center >= level) {
            add(left(), top());
            add(bottom(), right());
          } else {
            add(left(), bottom());
            add(top(), right());
          }
          break;
        }
        case 6: add(top(), bottom()); break;
        case 7: add(left(), top()); break;
        case 8: add(left(), top()); break;
        case 9: add(top(), bottom()); break;
        case 10: {
          const center = (tl + tr + br + bl) / 4;
          if (center >= level) {
            add(left(), bottom());
            add(top(), right());
          } else {
            add(left(), top());
            add(bottom(), right());
          }
          break;
        }
        case 11: add(top(), right()); break;
        case 12: add(left(), right()); break;
        case 13: add(bottom(), right()); break;
        case 14: add(left(), bottom()); break;
      }
    }
  }
}

export function drawContours(
  canvas: HTMLCanvasElement,
  grid: Float32Array,
  size: number,
  interval: number,
  ratio: number,
): void {
  const ctx = canvas.getContext('2d');
  if (!ctx) return;
  ctx.setTransform(ratio, 0, 0, ratio, 0, 0);
  ctx.clearRect(0, 0, TILE, TILE);
  let min = Infinity;
  let max = -Infinity;
  for (let k = 0; k < grid.length; k += 1) {
    const v = grid[k];
    if (!Number.isFinite(v)) continue;
    if (v < min) min = v;
    if (v > max) max = v;
  }
  if (!Number.isFinite(min)) return;
  const first = Math.ceil(min / interval) * interval;
  const levels: number[] = [];
  for (let lv = first; lv <= max && levels.length < 400; lv += interval) levels.push(Math.round(lv * 100) / 100);

  const minor: Segment[] = [];
  const major: Array<{ level: number; segs: Segment[] }> = [];
  for (const lv of levels) {
    const isMajor = Math.abs(lv / interval - Math.round(lv / interval)) < 1e-6 && Math.round(lv / interval) % 5 === 0;
    const segs: Segment[] = [];
    marchingSquares(grid, size, lv, segs);
    if (isMajor) major.push({ level: lv, segs });
    else minor.push(...segs);
  }

  const stroke = (segs: Segment[], width: number, halo: number, color: string) => {
    if (segs.length === 0) return;
    ctx.beginPath();
    for (const s of segs) {
      ctx.moveTo(s.x1, s.y1);
      ctx.lineTo(s.x2, s.y2);
    }
    ctx.lineJoin = 'round';
    ctx.lineCap = 'round';
    ctx.strokeStyle = 'rgba(255, 248, 235, 0.55)';
    ctx.lineWidth = halo;
    ctx.stroke();
    ctx.strokeStyle = color;
    ctx.lineWidth = width;
    ctx.stroke();
  };
  stroke(minor, 1, 2.2, 'rgba(176, 96, 28, 0.95)');
  stroke(major.flatMap((m) => m.segs), 2, 3.4, 'rgba(120, 58, 10, 1)');

  // 주곡선 표고 라벨: 타일 가운데에 가까운 선분 위에 하나씩
  ctx.font = '700 11px "HancomMalangMalang", sans-serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  const placed: Array<[number, number]> = [];
  for (const m of major) {
    if (m.segs.length === 0) continue;
    let best: Segment | null = null;
    let bestD = Infinity;
    for (const s of m.segs) {
      const mx = (s.x1 + s.x2) / 2;
      const my = (s.y1 + s.y2) / 2;
      if (mx < 18 || my < 10 || mx > TILE - 18 || my > TILE - 10) continue;
      if (placed.some(([px, py]) => Math.hypot(px - mx, py - my) < 36)) continue;
      const d = Math.hypot(mx - TILE / 2, my - TILE / 2);
      if (d < bestD) {
        bestD = d;
        best = s;
      }
    }
    if (!best) continue;
    const mx = (best.x1 + best.x2) / 2;
    const my = (best.y1 + best.y2) / 2;
    placed.push([mx, my]);
    const text = String(Math.round(m.level));
    ctx.lineWidth = 3;
    ctx.strokeStyle = 'rgba(255, 250, 240, 0.9)';
    ctx.strokeText(text, mx, my);
    ctx.fillStyle = '#6b3208';
    ctx.fillText(text, mx, my);
  }
}


export interface DemContourLayerHandle {
  layer: TileLayer<XYZ>;
  setInterval: (interval: OverlayInterval) => void;
  setOpacity: (opacity: number) => void;
  setVisible: (v: boolean) => void;
}

const renderCache = new Map<string, HTMLCanvasElement>();
let layerRef: TileLayer<XYZ> | null = null;
const refresh = () => layerRef?.changed();

export function createDemContourLayer(opts: { interval?: OverlayInterval; opacity?: number; visible?: boolean } = {}): DemContourLayerHandle {
  let interval: OverlayInterval = opts.interval ?? "auto";
  const source = new XYZ({
    tileSize: TILE,
    maxZoom: 22,
    crossOrigin: "anonymous",
    attributions: "등고선: AWS Terrain Tiles",
    // 실제 URL은 쓰지 않고 타일 좌표만 넘긴다.
    tileUrlFunction: (coord) => (coord ? coord[0] + "/" + coord[1] + "/" + coord[2] : undefined),
    transition: 0,
  });
  source.setTileLoadFunction((tile: Tile, src: string) => {
    const imgTile = tile as ImageTile;
    const canvas = document.createElement("canvas");
    const ratio = Math.min(window.devicePixelRatio || 1, 2);
    canvas.width = TILE * ratio;
    canvas.height = TILE * ratio;
    imgTile.setImage(canvas);
    const parts = src.split("/").map(Number);
    const z = parts[0], x = parts[1], yRaw = parts[2];
    // OL XYZ 의 y 는 북쪽이 음수(-y-1)로 들어온다.
    const y = yRaw < 0 ? -yRaw - 1 : yRaw;
    if (z < CONTOUR_OVERLAY_MIN_ZOOM) return;
    const iv = interval === "auto" ? autoInterval(z) : interval;
    const key = [z, x, y, iv, ratio].join("/");
    const cached = renderCache.get(key);
    const ctx = canvas.getContext("2d");
    if (cached) {
      ctx?.drawImage(cached, 0, 0);
      setTimeout(refresh, 0);
      return;
    }
    sampleGrid(z, x, y)
      .then((res) => {
        if (res) {
          drawContours(canvas, res.grid, res.size, iv, ratio);
          const copy = document.createElement("canvas");
          copy.width = canvas.width;
          copy.height = canvas.height;
          copy.getContext("2d")?.drawImage(canvas, 0, 0);
          renderCache.set(key, copy);
          if (renderCache.size > 240) {
            const first = renderCache.keys().next().value;
            if (first) renderCache.delete(first);
          }
        }
        // setImage 가 타일을 LOADED 로 바꾸고 change 를 보내 지도 자체가 다시 그려진다.
        // (source.changed() 만으로는 지도를 움직이기 전까지 등고선이 안 보이는 경우가 있었다.)
        imgTile.setImage(canvas);
        refresh();
      })
      .catch(() => {
        /* 등고선 타일 실패는 조용히 빈 타일로 둔다 */
      });
  });
  const layer = new TileLayer<XYZ>({ source, opacity: opts.opacity ?? 0.9, visible: opts.visible ?? false, zIndex: 2, properties: { id: "dem-contours" } });
  layerRef = layer;
  return {
    layer,
    setInterval: (next) => {
      if (next === interval) return;
      interval = next;
      source.refresh();
    },
    setOpacity: (o) => layer.setOpacity(o),
    setVisible: (v) => layer.setVisible(v),
  };
}
