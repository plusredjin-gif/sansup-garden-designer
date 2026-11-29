import type { FeatureKind, GardenFeature, GardenFile } from "../types/garden";
import { KIND_LABEL } from "../map/drawTools";
import { MICRO } from "../map/drawTools";
import { GARDEN_FORMS } from "./gardenForms";

export type AerialViewStyle = "realistic" | "soft-illustration";
export type AerialViewAngle = "45deg" | "high-oblique";

export type AerialPromptOptions = {
  viewAngle?: AerialViewAngle;
  style?: AerialViewStyle;
  /** 테스트·샘플용 머리말. 기본 false */
  markAsTestSample?: boolean;
};

export type AerialPromptResult =
  | { ok: true; prompt: string; elementCount: number }
  | { ok: false; reason: "empty"; prompt: string; elementCount: 0 };

const FORM_NAME = new Map(GARDEN_FORMS.map((f) => [f.id, f.name]));

function featureLabel(f: GardenFeature): string {
  const name = (f.props.name || f.props.label || "").trim();
  if (name) return name;
  if (f.kind === "micro" && f.props.microType) return MICRO[f.props.microType]?.label ?? KIND_LABEL.micro;
  if (f.kind === "zone" && f.props.zone != null) return `Zone ${f.props.zone}`;
  if (f.kind === "bed" && f.props.note) {
    const formHit = GARDEN_FORMS.find((g) => f.props.note?.includes(g.name) || f.props.note?.includes(g.id));
    if (formHit) return formHit.name;
  }
  // garden form stamps often put form name in props.name already; also check role
  const formByRole = f.props.role && FORM_NAME.get(f.props.role as never);
  if (formByRole) return formByRole;
  return KIND_LABEL[f.kind] ?? f.kind;
}

function sizeHint(f: GardenFeature): string | null {
  if (f.props.areaM2 != null && f.props.areaM2 > 0) return `약 ${Math.round(f.props.areaM2)}㎡`;
  if (f.props.lengthM != null && f.props.lengthM > 0) return `길이 약 ${Math.round(f.props.lengthM)}m`;
  if (f.props.canopyM != null && f.props.canopyM > 0) return `수관 반경 약 ${f.props.canopyM}m`;
  if (f.props.heightM != null && f.props.heightM > 0) return `높이 약 ${f.props.heightM}m`;
  if (f.props.widthM != null && f.props.widthM > 0) return `폭 약 ${f.props.widthM}m`;
  return null;
}

function shapeHint(f: GardenFeature): string | null {
  const mode = f.props.shape?.mode;
  if (!mode) return null;
  const map: Record<string, string> = {
    circle: "원형",
    rectangle: "사각형",
    polygon: "다각형",
    freehand: "자유곡선",
    smooth: "부드러운 곡선",
  };
  return map[mode] ?? null;
}

function groupByKind(fs: GardenFeature[]): Partial<Record<FeatureKind, GardenFeature[]>> {
  const out: Partial<Record<FeatureKind, GardenFeature[]>> = {};
  for (const f of fs) {
    (out[f.kind] ??= []).push(f);
  }
  return out;
}

/** 설계에 실제로 있는 요소만 모아 조감도 이미지용 텍스트 프롬프트를 만든다. 주소·좌표·토양통계 추정 금지. */
export function buildAerialPrompt(file: GardenFile, options: AerialPromptOptions = {}): AerialPromptResult {
  const features = file.features ?? [];
  const designFeatures = features.filter((f) => f.kind !== "sun" && f.kind !== "wind");
  if (designFeatures.length === 0) {
    return {
      ok: false,
      reason: "empty",
      elementCount: 0,
      prompt:
        "아직 도면에 그린 요소가 없어요. 경계·구역·텃밭·길·집·물·식물·정원틀 등을 추가한 뒤 다시 조감도 프롬프트를 만들어 주세요. (가짜 정원 값은 넣지 않습니다.)",
    };
  }

  const angle = options.viewAngle ?? "45deg";
  const style = options.style ?? "realistic";
  const angleKo = angle === "45deg" ? "약 45도 비스듬한 조감(aerial oblique)" : "높은 사선 조감(high oblique)";
  const styleKo =
    style === "realistic"
      ? "사실적인 주간 항공·조감 사진 느낌"
      : "부드러운 일러스트 조감(과장된 장식·허구 구조물 없이)";

  const gardenName = (file.meta.name || "").trim() || "이름없는정원";
  const lines: string[] = [];

  // 첫머리 고정 문장 — 첨부 도면을 기준으로 조감도 시각화(창작 금지)
  lines.push("첨부한 도면 이미지를 기준으로 조감도를 그려주세요.");
  lines.push(
    "새 정원을 창작하지 마세요. 이 작업은 첨부된 평면 도면을 같은 배치의 3D 조감도로 시각화하는 일입니다.",
  );
  lines.push(
    "첨부 도면이 상대 위치·경계·비율·길의 연결·건물/정원틀/식재의 수량·형태·방향에 대한 최우선 근거입니다. 아래 텍스트는 설명 보조일 뿐입니다.",
  );
  lines.push(
    "도면에서 관찰되지 않거나 읽을 수 없는 부분은 임의로 채우지 말고, 확인이 필요하다고 표시하세요.",
  );
  lines.push(
    "위성사진에 보이는 외부 주변 숲·집·도로와 사용자가 편집한 설계를 구분하세요. 설계 경계 밖의 기존 시설을 임의로 정원화하지 마세요.",
  );
  lines.push(
    "도면 위 글자·겹친 라벨·치수·방위 표기를 물리 시설로 만들지 마세요. 간판·텍스트 오버레이를 새로 넣지 마세요.",
  );
  lines.push(
    "도면에 없는 나선·만다라·키홀·분수·화덕·연못·건물·울타리·장식품을 스타일 장식으로 추가하지 마세요. 도면에 실제로 배치된 요소만 유지하세요.",
  );
  lines.push("- 북향·좌우 반전 금지. 알 수 없는 치수를 추정하지 마세요. 도면에 북쪽 화살표나 치수가 없으면 있는 것처럼 그리지 마세요.");
  lines.push(`- 시점: ${angleKo}. 정원(설계 범위) 전체를 한 프레임에 담을 것.`);
  lines.push(`- 스타일: ${styleKo}.`);
  lines.push(
    "- 필수: 같은 설계의 평면 도면 PNG를 이 프롬프트와 함께 첨부하세요. 이미지가 없으면 먼저 도면 첨부를 요청하고 추측으로 그리지 마세요.",
  );
  lines.push(
    "- 정확한 설계 재현은 보장되지 않습니다. 그래도 첨부 도면의 배치를 최우선으로 따르세요.",
  );
  lines.push("");
  if (options.markAsTestSample) {
    lines.push("[테스트 설계 샘플 — 실제 현장·주소와 무관]");
    lines.push("");
  }
  lines.push(`정원 이름(표시용): ${gardenName}`);
  if (file.meta.northDeg !== 0) {
    lines.push(`설계 북향 보정: ${file.meta.northDeg}° (화면 위쪽이 실제 북에서 이만큼 꺾임). 방위 기호는 그리지 말 것.`);
  }
  if (file.meta.purpose?.trim()) {
    lines.push(`목적·메모(참고, 이미지에 글자로 쓰지 말 것): ${file.meta.purpose.trim()}`);
  }
  lines.push("");
  lines.push("도면에 있는 요소:");

  const by = groupByKind(designFeatures);
  const order: FeatureKind[] = [
    "boundary", "zone", "bed", "pond", "path", "house", "tree", "plant", "micro", "sector", "water-flow",
  ];
  let listed = 0;
  for (const kind of order) {
    const list = by[kind];
    if (!list?.length) continue;
    lines.push(`· ${KIND_LABEL[kind]} (${list.length})`);
    for (const f of list) {
      const bits = [featureLabel(f)];
      const sh = shapeHint(f);
      const sz = sizeHint(f);
      if (sh) bits.push(sh);
      if (sz) bits.push(sz);
      if (f.kind === "zone" && f.props.zone != null) bits.push(`Zone ${f.props.zone}`);
      if (f.props.plantId && f.props.label) {
        /* label already preferred */
      }
      if (f.props.guildId) bits.push("길드 구성원");
      if (f.props.role) bits.push(f.props.role);
      lines.push(`  - ${bits.join(" · ")}`);
      listed += 1;
    }
  }
  // any leftover kinds
  for (const [kind, list] of Object.entries(by) as [FeatureKind, GardenFeature[]][]) {
    if (order.includes(kind) || !list?.length) continue;
    lines.push(`· ${KIND_LABEL[kind] ?? kind} (${list.length})`);
    for (const f of list) {
      lines.push(`  - ${featureLabel(f)}`);
      listed += 1;
    }
  }

  lines.push("");
  lines.push("금지: 주소·좌표·개인 위치 정보, 토양통계로 추정한 지형·pH, 도면에 없는 식물·구조물·장식, 라벨을 시설로 변환, 북향·좌우 반전, 텍스트 오버레이.");
  lines.push("출력: 첨부 도면과 같은 배치의 조감도 이미지 한 장만.");

  return { ok: true, prompt: lines.join("\n"), elementCount: listed };
}

/** 클립보드 복사. secure context 실패 시 false — UI에서 수동 선택 안내. */
export async function copyTextToClipboard(text: string): Promise<{ ok: true } | { ok: false; error: string }> {
  try {
    if (typeof navigator === "undefined" || !navigator.clipboard?.writeText) {
      return { ok: false, error: "clipboard_unavailable" };
    }
    await navigator.clipboard.writeText(text);
    return { ok: true };
  } catch (e) {
    return { ok: false, error: (e as Error).message || "clipboard_failed" };
  }
}

export type ClipboardSupport = {
  textWrite: boolean;
  /** ClipboardItem + clipboard.write (텍스트+이미지 한 항목) */
  richWrite: boolean;
  imageWriteAlone: boolean;
};

export function detectClipboardSupport(): ClipboardSupport {
  if (typeof navigator === "undefined") {
    return { textWrite: false, richWrite: false, imageWriteAlone: false };
  }
  const hasWrite = typeof navigator.clipboard?.write === "function";
  const hasWriteText = typeof navigator.clipboard?.writeText === "function";
  const hasItem = typeof ClipboardItem !== "undefined";
  return {
    textWrite: hasWriteText,
    richWrite: hasWrite && hasItem,
    imageWriteAlone: hasWrite && hasItem,
  };
}

/** 이미지(또는 텍스트+이미지) 클립보드 쓰기. Blob Promise로 넘겨 클릭 제스처를 유지(Safari 등). */
export async function copyClipboardItems(parts: {
  text?: string;
  png?: Blob | Promise<Blob>;
}): Promise<{ ok: true; modes: ("text" | "image")[] } | { ok: false; error: string }> {
  const support = detectClipboardSupport();
  const modes: ("text" | "image")[] = [];
  try {
    if (parts.text != null && parts.png != null) {
      if (!support.richWrite) return { ok: false, error: "clipboard_rich_unsupported" };
      const textBlob = new Blob([parts.text], { type: "text/plain" });
      // async values preserve user activation while PNG prepares
      const item = new ClipboardItem({
        "text/plain": Promise.resolve(textBlob),
        "image/png": Promise.resolve(parts.png),
      });
      await navigator.clipboard.write([item]);
      return { ok: true, modes: ["text", "image"] };
    }
    if (parts.png != null) {
      if (!support.imageWriteAlone) return { ok: false, error: "clipboard_image_unsupported" };
      const item = new ClipboardItem({
        "image/png": Promise.resolve(parts.png),
      });
      await navigator.clipboard.write([item]);
      return { ok: true, modes: ["image"] };
    }
    if (parts.text != null) {
      const r = await copyTextToClipboard(parts.text);
      if (!r.ok) return r;
      return { ok: true, modes: ["text"] };
    }
    return { ok: false, error: "nothing_to_copy" };
  } catch (e) {
    return { ok: false, error: (e as Error).message || "clipboard_failed" };
  }
}
