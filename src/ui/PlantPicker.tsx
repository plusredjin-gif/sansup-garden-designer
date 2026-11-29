import { useMemo, useState } from "react";
import { Search } from "lucide-react";
import type { Plant } from "../lib/guilds";
import { fmtNum } from "../lib/guilds";
import { PlantCard } from "./PropertyPanel";
import {
  filterByOfficialCategory,
  type OfficialCategory,
  type OfficialOverlay,
  enrichmentForPlant,
} from "../lib/officialPlants";

export function matchingPlants(plants: Plant[], query: string): Plant[] {
  return plants.filter((p) => p.ko.replace(/\s/g, "").includes(query.replace(/\s/g, "")));
}
export function plantingProps(plant?: Plant) {
  /** null/비수치 크기 → undefined(지도는 canopy null 시 기본 픽셀반경). 0·NaN 금지. 공식 미리보기 종도 동일. */
  if (!plant) return { canopyM: 2, heightM: 4 };
  const w = plant.width_m;
  const h = plant.height_m;
  const canopyM = w != null && Number.isFinite(w) && w > 0 ? w / 2 : undefined;
  const heightM = h != null && Number.isFinite(h) && h > 0 ? h : undefined;
  return { plantId: plant.id, label: plant.ko, canopyM, heightM };
}

const CATS: { id: OfficialCategory; label: string }[] = [
  { id: "all", label: "전체" },
  { id: "woody", label: "목본" },
  { id: "herb", label: "초본" },
];

export default function PlantPicker({ plants, selectedId, onPick, onClose, overlay }: {
  plants: Plant[]; selectedId: string; onPick: (id: string) => void; onClose?: () => void; overlay?: OfficialOverlay | null;
}) {
  const [query, setQuery] = useState("");
  const [cat, setCat] = useState<OfficialCategory>("all");
  const byCat = useMemo(() => filterByOfficialCategory(plants, overlay ?? null, cat), [plants, overlay, cat]);
  const matches = matchingPlants(byCat, query);
  const selected = plants.find((p) => p.id === selectedId);
  const enrich = overlay && selected ? enrichmentForPlant(overlay, selected.id) : undefined;
  const officialOnly = !!(selected as Plant & { officialOnly?: boolean } | undefined)?.officialOnly
    || !!(overlay?.officialNewPlants.find((p) => p.id === selectedId));

  return <section className="plant-picker" aria-label="식물 선택">
    <div className="props-head">
      <h3>나무·식물 선택 <small>{byCat.length}종</small></h3>
      {onClose && <button type="button" className="x" aria-label="식물 패널 닫기" onClick={onClose}>✕</button>}
    </div>
    <div className="plant-cat" role="group" aria-label="목본·초본 구분">
      {CATS.map((c) => (
        <button type="button" key={c.id} className={cat === c.id ? "on" : ""} aria-pressed={cat === c.id} onClick={() => setCat(c.id)}>{c.label}</button>
      ))}
    </div>
    <label className="plant-search"><Search size={16} /><input aria-label="한국 이름 검색" placeholder="한국 이름 검색" value={query} onChange={(e) => setQuery(e.target.value)} /></label>
    <div className="plant-options" role="group" aria-label="식물 목록">
      <button type="button" aria-pressed={!selectedId} onClick={() => onPick("")}>직접 입력 (반경 2m·높이 4m 임시값)</button>
      {matches.map((p) => {
        const isOfficial = !!(p as Plant & { officialOnly?: boolean }).officialOnly || !!overlay?.officialNewPlants.find((o) => o.id === p.id);
        const hasMatch = !!overlay && !!enrichmentForPlant(overlay, p.id);
        return <button type="button" key={p.id} aria-pressed={selectedId === p.id} onClick={() => onPick(p.id)}>
          <b>{p.ko}</b> · 폭 {fmtNum(p.width_m, "m")} {p.estimated.length > 0 && <span className="est">추정</span>}
          {isOfficial && <span className="tag official" title="공공 미리보기 목록에 있음. 생육·간격·길드 효과 확정이 아님">공식자료</span>}
          {!isOfficial && hasMatch && <span className="tag official-soft" title="공공·추출 자료와 국명·학명만 일치. 추천·효과 검증 아님">자료매칭</span>}
          {p.region.includes("남부") && <span className="tag south">남부형</span>}
        </button>;
      })}
      {!matches.length && <p>검색 결과가 없어요</p>}
    </div>
    {selected && <PlantCard pl={selected} enrichment={enrich} officialOnly={officialOnly} overlay={overlay ?? null} />}
    <p className="hint">식물을 고르면 패널이 닫혀요. 지도에서 자리를 탭하세요. 다시 열려면 나무 도구를 누르세요.
      {overlay ? " · ‘공식자료’는 공공 미리보기·추출 출처 표시일 뿐, 생육 수치·길드 효과를 보증하지 않습니다." : ""}</p>
  </section>;
}
