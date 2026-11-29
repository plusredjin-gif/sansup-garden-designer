/** 법정동 토양 통계(배수·표토토성 우세) + 농사로 공개 안내 → 소규모 '검토할 작물' 제안.
 *  적합 점수·pH 확정·적기 단정 없음. */
import type { SoilAreaRow, SoilStatResult } from "./soilStat";

export type CropSource = { url: string; title: string; quotes: string[] };
export type CropReq = {
  id: string;
  ko: string;
  sources: CropSource[];
  needsGoodDrainage: boolean;
  preferredTextures: string[];
  avoidTextures: string[];
  fieldChecks: string[];
  notes: string;
};

export type CropCatalog = {
  version: string;
  portal: string;
  disclaimer: string[];
  crops: CropReq[];
};

export type DominantSoil = {
  drainageLabel: string | null;
  drainageShare: number | null;
  textureLabel: string | null;
  textureShare: number | null;
};

export type CropSuggestionKind = "review" | "caution" | "insufficient";

export type CropSuggestion = {
  crop: CropReq;
  kind: CropSuggestionKind;
  reasons: string[];
  cautions: string[];
};

const GOOD_DRAIN = new Set(["매우양호", "양호", "약간양호"]);
const POOR_DRAIN = new Set(["약간불량", "불량", "매우불량"]);

export function dominantFromAreas(areas: SoilAreaRow[]): { label: string; share: number } | null {
  if (!areas.length) return null;
  const total = areas.reduce((s, a) => s + (a.ha > 0 ? a.ha : 0), 0);
  if (!(total > 0)) return null;
  const top = areas[0];
  return { label: top.label, share: top.ha / total };
}

export function buildDominant(args: {
  drainage?: SoilStatResult | null;
  topslTexture?: SoilStatResult | null;
}): DominantSoil {
  const d = args.drainage ? dominantFromAreas(args.drainage.areas) : null;
  const t = args.topslTexture ? dominantFromAreas(args.topslTexture.areas) : null;
  return {
    drainageLabel: d?.label ?? null,
    drainageShare: d?.share ?? null,
    textureLabel: t?.label ?? null,
    textureShare: t?.share ?? null,
  };
}

/** 사용자가 현장에서 보정한 배수/토성(선택). 통계보다 우선. */
export type FieldOverride = {
  drainage?: "good" | "poor" | "unknown";
  textureNote?: string;
};

function drainageBucket(label: string | null, override?: FieldOverride["drainage"]): "good" | "poor" | "unknown" {
  if (override && override !== "unknown") return override;
  if (!label) return "unknown";
  if (GOOD_DRAIN.has(label)) return "good";
  if (POOR_DRAIN.has(label)) return "poor";
  return "unknown";
}

function textureMatches(preferred: string[], dominant: string | null): boolean | null {
  if (!preferred.length) return null; // not used as filter
  if (!dominant) return null;
  return preferred.some((p) => dominant.includes(p) || p.includes(dominant));
}

export function suggestCrops(args: {
  catalog: CropCatalog;
  dominant: DominantSoil;
  override?: FieldOverride;
}): { suggestions: CropSuggestion[]; blockedReason?: string } {
  const drain = drainageBucket(args.dominant.drainageLabel, args.override?.drainage);
  if (drain === "unknown" && !args.dominant.textureLabel && !args.override?.textureNote) {
    return {
      suggestions: [],
      blockedReason: "배수·토성 통계(또는 현장 보정)가 없어 작물을 제안할 수 없어요. 먼저 토양 통계를 불러오거나 현장 배수를 선택하세요.",
    };
  }

  const out: CropSuggestion[] = [];
  for (const crop of args.catalog.crops) {
    const reasons: string[] = [];
    const cautions: string[] = [];
    let kind: CropSuggestionKind = "review";

    const texMatch = textureMatches(crop.preferredTextures, args.dominant.textureLabel);

    if (crop.needsGoodDrainage) {
      if (drain === "poor") {
        kind = "caution";
        cautions.push(
          `지역 통계 우세 배수「${args.dominant.drainageLabel ?? "불량 계열"}」— 안내상 물빠짐이 중요한 작물입니다.`,
        );
        cautions.push("이랑·암거 등 배수 개선 후 현장 확인이 필요합니다.");
      } else if (drain === "good") {
        reasons.push(
          `우세 배수「${args.dominant.drainageLabel}」가 물빠짐이 중요한 조건과 어긋나지 않습니다(필지 확정 아님).`,
        );
      } else {
        kind = "insufficient";
        cautions.push("배수 정보가 부족합니다. 현장 배수를 보정해 주세요.");
      }
    } else {
      reasons.push("농사로 안내상 토성 적응 폭이 넓어, 통계만으로 가부를 좁히지 않습니다.");
    }

    if (crop.preferredTextures.length) {
      if (texMatch === true) {
        reasons.push(`우세 표토토성「${args.dominant.textureLabel}」이 안내 토성(${crop.preferredTextures.join("·")})과 겹칩니다.`);
      } else if (texMatch === false) {
        if (kind === "review") kind = "caution";
        cautions.push(
          `우세 표토토성「${args.dominant.textureLabel}」이 안내 선호 토성(${crop.preferredTextures.join("·")})과 다릅니다. 객토·유기물·현장 판별이 필요합니다.`,
        );
      } else {
        cautions.push("표토토성 통계가 없어 토성 조건은 검토하지 못했습니다.");
        if (kind === "review" && drain === "unknown") kind = "insufficient";
      }
    }

    if (args.override?.textureNote?.trim()) {
      reasons.push(`현장 토성 메모: ${args.override.textureNote.trim()}`);
    }

    // Always attach source quotes as reasons trail (short)
    const q0 = crop.sources[0]?.quotes[0];
    if (q0) reasons.push(`근거: “${q0}”`);

    out.push({ crop, kind, reasons, cautions });
  }

  // Sort: review first, then caution, then insufficient
  const order: Record<CropSuggestionKind, number> = { review: 0, caution: 1, insufficient: 2 };
  out.sort((a, b) => order[a.kind] - order[b.kind] || a.crop.ko.localeCompare(b.crop.ko, "ko"));
  return { suggestions: out };
}

let catalogCache: Promise<CropCatalog> | null = null;
export function loadCropCatalog(): Promise<CropCatalog> {
  catalogCache ??= fetch(`${import.meta.env.BASE_URL}data/crop_requirements.json`).then(async (r) => {
    if (!r.ok) throw new Error("작물 요구조건 자료를 못 읽었어요");
    return (await r.json()) as CropCatalog;
  });
  return catalogCache;
}
