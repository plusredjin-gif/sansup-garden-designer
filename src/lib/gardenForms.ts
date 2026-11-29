/** 퍼머컬처 정원 형태(bed) 스탬프. 근거 있는 형태만 포함.
 *  - herb-spiral: Herb spiral. https://en.wikipedia.org/wiki/Herb_spiral
 *  - keyhole: Keyhole garden. https://extension.sdstate.edu/keyhole-gardens
 *  - mandala: Mandala garden (원형 쐐기 텃밭 배치). https://growperma.com/blog/mandala-garden-design-circular-permaculture-beds
 *  - hugelkultur: Hügelkultur (언덕·통나무 기반 두둑). https://fullcyclepermaculture.com.au/hugelkulture-garden-bed/
 *  - sunken: Sunken bed (성큰 베드). https://treeyopermacultureedu.com/chapter-9-earth-working-and-earth-resources/sunken-beds/
 *  - fire-pit: 모닥불·화덕 자리 개략 도형(안전거리 보증 도구 아님)
 *  - kitchen-garden: 단일 공인 형태 없음 → 「키친가든 예시 배치」만 제공
 *  치수·높이·깊이 숫자는 모두 예시이며, 도면이 물리·고도 분석을 대신하지 않음.
 *  「툴박스 가든」은 공인 침대 형태로 확인되지 않아 제외.
 */
import type { FeatureProps, GardenFeature, GeoLine, GeoPolygon } from "../types/garden";
import { circle, dest, measured } from "./geo";

export type GardenFormId =
  | "herb-spiral"
  | "keyhole"
  | "mandala"
  | "hugelkultur"
  | "sunken"
  | "fire-pit"
  | "kitchen-garden";

export type GardenFormDef = {
  id: GardenFormId;
  name: string;
  aka?: string;
  tip: string;
  sourceUrl: string;
  /** UI: 치수·높이·깊이가 예시임을 강조 */
  exampleOnly?: boolean;
};

const EXAMPLE =
  "치수·높이·깊이는 예시 설계값이며, 현장 지형·배수·법규에 맞게 다시 잡으세요. 도면만으로 높낮이·물리 분석을 대신하지 않습니다.";

export const GARDEN_FORMS: GardenFormDef[] = [
  {
    id: "herb-spiral",
    name: "허브 스파이럴",
    aka: "파파이럴·스파이널 → herb spiral",
    tip: "예시: 지름 약 4m 원형 + 나선 벽. 상단 건조·하단 습윤 미기후용.",
    sourceUrl: "https://en.wikipedia.org/wiki/Herb_spiral",
    exampleOnly: true,
  },
  {
    id: "keyhole",
    name: "키홀 가든",
    aka: "핀홀 → keyhole garden",
    tip: "예시: 지름 약 6–7m, 접근 홈 + 가운데 퇴비 바구니.",
    sourceUrl: "https://extension.sdstate.edu/keyhole-gardens",
    exampleOnly: true,
  },
  {
    id: "mandala",
    name: "만다라 가든",
    aka: "mandala garden",
    tip: "예시: 원형에 쐐기형 텃밭 6칸 + 가운데 허브. 경로 폭·침대 폭은 예시.",
    sourceUrl: "https://growperma.com/blog/mandala-garden-design-circular-permaculture-beds",
    exampleOnly: true,
  },
  {
    id: "hugelkultur",
    name: "후겔쿨투어",
    aka: "후겔·hugelkultur·hügelkultur",
    tip: "예시: 긴 타원형 두둑 윤곽. 통나무·높이(언덕)는 현장 시공 값 — 도면은 개략.",
    sourceUrl: "https://fullcyclepermaculture.com.au/hugelkulture-garden-bed/",
    exampleOnly: true,
  },
  {
    id: "sunken",
    name: "성큰 베드",
    aka: "sunken bed·성큰",
    tip: "예시: 얕은 분지형 텃밭 윤곽. 깊이(예: 수십 cm대)는 예시 — 배수·토양 확인 필수.",
    sourceUrl: "https://treeyopermacultureedu.com/chapter-9-earth-working-and-earth-resources/sunken-beds/",
    exampleOnly: true,
  },
  {
    id: "fire-pit",
    name: "파이어핏",
    aka: "fire pit·화덕",
    tip: "개략 자리 표시용. 안전거리 보증 도구가 아님. 지역 화기 규정·주변 가연물을 직접 확인하세요.",
    sourceUrl: "https://www.nfpa.org/education-and-research/home-fire-safety",
    exampleOnly: true,
  },
  {
    id: "kitchen-garden",
    name: "키친가든 예시 배치",
    aka: "kitchen garden — 단일 공인 형태 아님",
    tip: "존1 집 앞 집약 텃밭의 한 예시(평행 베드 3줄). 정해진 도형 표준이 아닙니다.",
    sourceUrl: "https://extension.oregonstate.edu/sites/extd8/files/2018-07/permaculture_basics_for_home_gardeners1.pdf",
    exampleOnly: true,
  },
];

function newId() {
  return crypto.randomUUID();
}

function bedFeature(name: string, g: GeoPolygon, note: string, color: string): GardenFeature {
  return {
    id: newId(),
    kind: "bed",
    geometry: g,
    props: measured("bed", g, { name, note: `${note} ${EXAMPLE}`, color, shape: { mode: "polygon" } }),
  };
}

function pathFeature(name: string, g: GeoLine, note: string, widthM: number, color: string): GardenFeature {
  return {
    id: newId(),
    kind: "path",
    geometry: g,
    props: measured("path", g, { name, note, widthM, color }),
  };
}

/** rectangle ring centered at c, width east-west meters, height north-south, optional rotation deg */
export function rectPoly(c: [number, number], widthM: number, heightM: number, rotDeg = 0): GeoPolygon {
  const hw = widthM / 2, hh = heightM / 2;
  const corners: [number, number][] = [
    [-hw, -hh], [hw, -hh], [hw, hh], [-hw, hh],
  ].map(([x, y]) => {
    const rad = (rotDeg * Math.PI) / 180;
    const xr = x * Math.cos(rad) - y * Math.sin(rad);
    const yr = x * Math.sin(rad) + y * Math.cos(rad);
    // approx local meters → dest along E/N
    const east = dest(c, 90, xr);
    return dest(east, 0, yr);
  });
  return { type: "Polygon", coordinates: [[...corners, corners[0]]] };
}

export function ovalPoly(c: [number, number], rxM: number, ryM: number, n = 48): GeoPolygon {
  const ring: number[][] = [];
  for (let i = 0; i < n; i++) {
    const a = (360 * i) / n;
    const rad = (a * Math.PI) / 180;
    const x = rxM * Math.cos(rad);
    const y = ryM * Math.sin(rad);
    const east = dest(c, 90, x);
    ring.push(dest(east, 0, y));
  }
  ring.push(ring[0]);
  return { type: "Polygon", coordinates: [ring] };
}

export function herbSpiralWall(center: [number, number], turns = 2.2, maxR = 2): GeoLine {
  const pts: number[][] = [];
  const steps = Math.max(36, Math.round(turns * 48));
  for (let i = 0; i <= steps; i++) {
    const t = i / steps;
    const ang = t * turns * 360;
    const r = 0.35 + t * (maxR - 0.35);
    pts.push(dest(center, ang, r));
  }
  return { type: "LineString", coordinates: pts };
}

export function herbSpiralBed(center: [number, number], radiusM = 2): GeoPolygon {
  return { type: "Polygon", coordinates: [circle(center, radiusM, 64)] };
}

export function keyholeBed(center: [number, number], radiusM = 3.2, basketR = 0.45, notchDeg = 36): GeoPolygon {
  const half = notchDeg / 2;
  const start = 180 - half;
  const end = 180 + half;
  const outer: number[][] = [];
  const steps = 72;
  for (let i = 0; i <= steps; i++) {
    const a = start + ((360 - notchDeg) * i) / steps;
    outer.push(dest(center, a, radiusM));
  }
  const innerReach = Math.max(basketR + 0.35, radiusM * 0.28);
  outer.push(dest(center, end, innerReach));
  outer.push(dest(center, start, innerReach));
  outer.push(outer[0]);
  const hole = circle(center, basketR, 32).reverse();
  return { type: "Polygon", coordinates: [outer, hole] };
}

/** 6 wedge beds between innerR and outerR */
export function mandalaWedges(center: [number, number], outerR = 3.5, innerR = 0.9, wedges = 6, pathGapDeg = 12): GeoPolygon[] {
  const span = 360 / wedges;
  const bedSpan = span - pathGapDeg;
  const out: GeoPolygon[] = [];
  for (let w = 0; w < wedges; w++) {
    const a0 = w * span + pathGapDeg / 2;
    const a1 = a0 + bedSpan;
    const ring: number[][] = [];
    const steps = 16;
    for (let i = 0; i <= steps; i++) ring.push(dest(center, a0 + ((a1 - a0) * i) / steps, outerR));
    for (let i = steps; i >= 0; i--) ring.push(dest(center, a0 + ((a1 - a0) * i) / steps, innerR));
    ring.push(ring[0]);
    out.push({ type: "Polygon", coordinates: [ring] });
  }
  return out;
}

export function stampGardenForm(formId: GardenFormId, center: [number, number]): GardenFeature[] {
  const def = GARDEN_FORMS.find((f) => f.id === formId);
  const name = def?.name ?? formId;

  if (formId === "herb-spiral") {
    const bedG = herbSpiralBed(center, 2);
    const wallG = herbSpiralWall(center, 2.2, 1.85);
    return [
      bedFeature(name, bedG, "허브 스파이럴 바닥(원형 텃밭). 상단 건조·하단 습윤.", "#8d6e63"),
      pathFeature(`${name} 벽`, wallG, "나선 벽·동선(경로) 예시", 0.35, "#5d4037"),
    ];
  }

  if (formId === "keyhole") {
    return [bedFeature(name, keyholeBed(center), "키홀 가든 — 접근 홈 + 가운데 퇴비 바구니(구멍).", "#a1662f")];
  }

  if (formId === "mandala") {
    const wedges = mandalaWedges(center, 3.5, 0.95, 6, 14);
    const hub = herbSpiralBed(center, 0.7);
    const feats = wedges.map((g, i) =>
      bedFeature(`${name} ${i + 1}`, g, `만다라 쐐기 텃밭 ${i + 1}/6 (예시 지름·경로 폭).`, "#7cb342"),
    );
    feats.push(bedFeature(`${name} 중심`, hub, "만다라 중심 허브·소형 요소 자리(예시).", "#c0ca33"));
    return feats;
  }

  if (formId === "hugelkultur") {
    // 예시 윤곽만 — 높이·통나무 단면은 그리지 않음(물리분석처럼 보이지 않게)
    const mound = ovalPoly(center, 3.2, 1.1);
    return [
      bedFeature(
        name,
        mound,
        "후겔쿨투어 두둑 윤곽 예시(긴 타원). 높이·통나무 배치는 현장 시공 — 도면은 개략 자리만.",
        "#6d4c41",
      ),
    ];
  }

  if (formId === "sunken") {
    const bed = rectPoly(center, 3.5, 1.6);
    return [
      bedFeature(
        name,
        bed,
        "성큰(sunken) 베드 윤곽 예시. 깊이 수치는 예시이며 배수·토성·지하수위를 현장에서 확인하세요.",
        "#546e7a",
      ),
    ];
  }

  if (formId === "fire-pit") {
    const pit = herbSpiralBed(center, 0.55);
    const ring = herbSpiralBed(center, 1.35);
    // 앉음·동선 개략 — 숫자 안전반경을 '보증'하지 않음
    const note =
      "파이어핏 개략 자리. 안전거리·이격·가연물 기준을 보증하지 않습니다. 지역 화기 규정과 주변 가연물을 직접 확인하세요. 불 사용 시 소화 수단·바람·금지구역을 지키세요.";
    return [
      bedFeature(`${name}(개략)`, pit, note, "#bf360c"),
      {
        id: newId(),
        kind: "bed",
        geometry: ring,
        props: measured("bed", ring, {
          name: `${name} 자리 윤곽`,
          note: `${note} ${EXAMPLE}`,
          color: "#ffccbc",
          shape: { mode: "polygon" },
        }),
      },
    ];
  }

  // kitchen-garden example layout: 3 parallel beds + center path line
  if (formId === "kitchen-garden") {
    const beds: GardenFeature[] = [];
    const offsets = [-1.4, 0, 1.4];
    offsets.forEach((off, i) => {
      const c = dest(center, 0, off) as [number, number];
      beds.push(
        bedFeature(
          `${name} 베드${i + 1}`,
          rectPoly(c, 4.0, 0.9),
          "키친가든 예시 배치(평행 베드). 단일 공인 도형 표준이 아닙니다.",
          "#8bc34a",
        ),
      );
    });
    const path: GeoLine = {
      type: "LineString",
      coordinates: [dest(center, 270, 2.2), dest(center, 90, 2.2)],
    };
    beds.push(pathFeature(`${name} 동선`, path, "예시 동선", 0.6, "#a1887f"));
    return beds;
  }

  return [];
}
