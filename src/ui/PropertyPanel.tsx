import { X } from "lucide-react";
import type { FeatureProps, GardenFeature, MicroType, SectorType } from "../types/garden";
import { KIND_LABEL, MICRO, ZONE_COLORS, colorOf } from "../map/drawTools";
import { fmtM, fmtM2 } from "../lib/geo";
import { FIELD_KO, fmtNum, type Plant, isOnForestAfforestationSpeciesList, classifyGuildSourceLine, GUILD_SOURCE_KIND_KO } from "../lib/guilds";
import type { OfficialMatch, OfficialOverlay } from "../lib/officialPlants";
import { OFFICIAL_DATASET_LINKS } from "../lib/officialPlants";

export const SECTOR_LABEL: Record<SectorType, string> = {
  "sun-summer": "여름 해", "sun-winter": "겨울 해", wind: "계절풍", noise: "소음", view: "시선·조망",
  fire: "산불·화재 위험", wildlife: "야생동물", "cold-air": "냉기 유입", other: "기타",
};

type Props = {
  plant?: Plant; feature: GardenFeature; onChange: (p: FeatureProps) => void; onClose: () => void; onDelete: () => void;
  onRadius: (radius: number) => void; wholeGuild: boolean; onWholeGuild: (v: boolean) => void;
  overlay?: OfficialOverlay | null;
  enrichment?: { plantId: string; ko: string; sci: string; matches: OfficialMatch[] };
};

export default function PropertyPanel({ plant, feature: f, onChange, onClose, onDelete, onRadius, wholeGuild, onWholeGuild, overlay, enrichment }: Props) {
  const p = f.props;
  const set = <K extends keyof FeatureProps>(k: K, v: FeatureProps[K]) => onChange({ ...p, [k]: v });
  const num = (k: "canopyM" | "heightM" | "widthM", label: string, step = 0.5) => (
    <label>{label}<input type="number" min={0} step={step} value={p[k] ?? ""} onChange={(e) => set(k, e.target.value === "" ? undefined : Number(e.target.value))} /></label>
  );
  const officialOnly = !!(plant as Plant & { officialOnly?: boolean } | undefined)?.officialOnly
    || !!(plant && overlay?.officialNewPlants.find((o) => o.id === plant.id));
  return (
    <aside className="props" aria-label="속성">
      <div className="props-head">
        <h3>속성 · {KIND_LABEL[f.kind]}</h3>
        <button className="x" title="닫기 (Esc)" onClick={onClose}><X size={16} /></button>
      </div>
      {f.kind === "tree" || f.kind === "plant"
        ? <label>이름·식물<input value={p.label ?? ""} placeholder="예: 사과나무" onChange={(e) => set("label", e.target.value)} /></label>
        : f.kind === "sector"
          ? <label>라벨<input value={p.label ?? ""} onChange={(e) => set("label", e.target.value)} /></label>
          : <label>이름<input value={p.name ?? ""} placeholder={KIND_LABEL[f.kind]} onChange={(e) => set("name", e.target.value)} /></label>}
      {f.kind === "zone" && (
        <label>존 번호
          <div className="zone-pick">
            {[0, 1, 2, 3, 4, 5].map((z) => (
              <button key={z} type="button" className={p.zone === z ? "on" : ""} style={{ background: ZONE_COLORS[z] }}
                title={`Zone ${z}`} onClick={() => set("zone", z as FeatureProps["zone"])}>{z}</button>
            ))}
          </div>
        </label>
      )}
      {f.kind === "micro" && (
        <label>미기후 종류
          <select value={p.microType ?? "sunny"} onChange={(e) => set("microType", e.target.value as MicroType)}>
            {Object.entries(MICRO).map(([k, m]) => <option key={k} value={k}>{m.icon} {m.label}</option>)}
          </select>
        </label>
      )}
      {f.kind === "sector" && (
        <>
          <label>섹터 종류
            <select value={p.sectorType ?? "other"} onChange={(e) => set("sectorType", e.target.value as SectorType)}>
              {Object.entries(SECTOR_LABEL).map(([k, v]) => <option key={k} value={k}>{v}</option>)}
            </select>
          </label>
          <div className="row2">
            <label>시작 방위°<input type="number" value={p.fromDeg ?? 0} onChange={(e) => set("fromDeg", Number(e.target.value))} /></label>
            <label>끝 방위°<input type="number" value={p.toDeg ?? 0} onChange={(e) => set("toDeg", Number(e.target.value))} /></label>
          </div>
          {p.auto && <p className="hint">분석에서 자동으로 만든 섹터예요.</p>}
        </>
      )}
      {f.kind === "tree" && <div className="row2">{num("canopyM", "수관 반경 m")}{num("heightM", "높이 m")}</div>}
      {f.kind === "path" && num("widthM", "폭 m", 0.1)}
      {f.kind === "plant" && p.role && <p className="hint">길드 역할: {p.role}</p>}
      {plant && <PlantCard pl={plant} enrichment={enrichment} officialOnly={officialOnly} overlay={overlay ?? null} />}
      {p.guildId && <label><input type="checkbox" checked={wholeGuild} onChange={(e) => onWholeGuild(e.target.checked)} />길드 전체 함께 이동 (끄면 선택한 식물만)</label>}
      {p.shape?.mode === "circle" && <label>원 반경 m<input type="number" min={0.1} step={0.5} value={Math.round(p.shape.radiusM * 100) / 100} onChange={(e) => { const radius = Number(e.target.value); if (Number.isFinite(radius) && radius > 0) onRadius(radius); }} /></label>}
      {f.geometry.type === "Polygon" && <p className="hint">드래그: 이동 · Alt+드래그: 꼭짓점 편집 (원은 일반 다각형으로 전환)</p>}
      {f.geometry.type === "Polygon" && <div className="measure-row">면적 <b>{fmtM2(p.areaM2)}</b></div>}
      {(f.kind === "path" || f.kind === "water-flow") && <div className="measure-row">길이 <b>{fmtM(p.lengthM)}</b></div>}
      <label>색<input type="color" value={colorOf(f.kind, p)} onChange={(e) => set("color", e.target.value)} /></label>
      {(f.geometry.type === "Polygon") && f.kind !== "sector" && (
        <label>토양 메모<input value={p.soil ?? ""} placeholder="예: 점토질, 배수 나쁨 (직접 관찰)" onChange={(e) => set("soil", e.target.value)} /></label>
      )}
      <label>메모<textarea rows={3} value={p.note ?? ""} onChange={(e) => set("note", e.target.value)} /></label>
      <button className="btn danger" onClick={onDelete}>삭제</button>
    </aside>
  );
}

const Est = ({ on }: { on: boolean }) => (on ? <span className="est" title="자료에서 추정값으로 표시된 항목">추정</span> : null);

function OfficialBlock({ enrichment, officialOnly, overlay, plant }: {
  enrichment?: { matches: OfficialMatch[] }; officialOnly?: boolean; overlay: OfficialOverlay | null; plant: Plant;
}) {
  const kna = enrichment?.matches.find((m): m is Extract<OfficialMatch, { kind: "kna_woodland300" }> => m.kind === "kna_woodland300");
  const kfs = enrichment?.matches.find((m) => m.kind === "kfs_forest_preview");
  const meta = overlay?.officialNewPlants.find((p) => p.id === plant.id)?.officialMeta
    ?? overlay?.officialCatalog.find((r) => r.id === plant.id);
  if (!kna && !kfs && !officialOnly && !meta) return null;
  const f = kna?.fields;
  return (
    <div className="official-block">
      <div className="official-head">공공·추출 참고 <span className="tag official" title="출처 구분용. 생육·길드 효과 확정 아님">출처</span></div>
      {officialOnly && <p className="hint">길드 DB가 아닌 공공 미리보기 항목입니다. 높이·간격·기능·길드 효과는 확정하지 않았고 수치도 넣지 않았습니다.</p>}
      {kfs && <p className="hint">산림청 「숲에 사는 식물 정보」 미리보기와 국명·학명 매칭.</p>}
      {f && (
        <ul className="official-fields">
          {f.native && <li>자생: {f.native}</li>}
          {f.heightText && <li>높이(책): {f.heightText}</li>}
          {f.light && <li>광환경: {f.light}</li>}
          {f.soilTexture && <li>토성: {f.soilTexture}</li>}
          {f.drainage && <li>배수: {f.drainage}</li>}
          {f.soilMoisture && <li>토양수분: {f.soilMoisture}</li>}
          {f.hardinessUsdaText && <li>내한성(책): {f.hardinessUsdaText}</li>}
          {(f.edge || f.interior) && <li>임연부 {f.edge ?? "—"} · 임내부 {f.interior ?? "—"}</li>}
          {f.section && <li>구분: {f.section}{f.pagePdf != null ? ` · PDF ${f.pagePdf}쪽` : ""}</li>}
        </ul>
      )}
      {kna && <p className="dim">『숲정원을 위한 식물 300종』 추출 · 이용조건 미확인 · 본문 전재 없음</p>}
      {meta && typeof meta === "object" && "habitat" in meta && (meta as { habitat?: string | null }).habitat && (
        <p className="hint">서식: {(meta as { habitat?: string }).habitat}</p>
      )}
      <details><summary>공식 자료 링크</summary>
        <ul className="src-list">
          {OFFICIAL_DATASET_LINKS.map((L) => (
            <li key={L.url}><a href={L.url} target="_blank" rel="noopener noreferrer">{L.title}</a> <span className="dim">· {L.org}</span></li>
          ))}
        </ul>
      </details>
    </div>
  );
}

export function PlantCard({ pl, enrichment, officialOnly, overlay }: {
  pl: Plant; enrichment?: { matches: OfficialMatch[] }; officialOnly?: boolean; overlay?: OfficialOverlay | null;
}) {
  const e = (k: string) => pl.estimated.includes(k);
  return (
    <div className="plant-card">
      <b>{pl.ko}</b> <i>{pl.sci}</i>
      {officialOnly && <span className="tag official" title="생육·길드 효과 확정 아님">공공 미리보기</span>}
      <div>층위: {pl.layer} · 지역: {pl.region} <Est on={e("region")} /></div>
      <div>높이 {fmtNum(pl.height_m, "m")} <Est on={e("height_m")} /> · 폭 {fmtNum(pl.width_m, "m")} <Est on={e("width_m")} /></div>
      <div>간격 {fmtNum(pl.spacing_m, "m")} <Est on={e("spacing_m")} /> · 햇빛 {pl.sun.join("/") || "정보 없음"} <Est on={e("sun")} /></div>
      <div>내한성 {pl.hardiness ?? "정보 없음"} <Est on={e("hardiness")} /> <small>(PFAF UK zone, USDA 아님)</small></div>
      <div>기능: {pl.functions.join(", ") || "정보 없음"} <Est on={e("functions")} /></div>
      {pl.estimated.length > 0 && <small className="dim">추정 항목: {pl.estimated.map((k) => FIELD_KO[k] ?? k).join(", ")}</small>}
      <OfficialBlock enrichment={enrichment} officialOnly={officialOnly} overlay={overlay ?? null} plant={pl} />
      {isOnForestAfforestationSpeciesList(pl.ko) && (
        <p className="hint forest-note" title="산림청 맞춤형조림지도(적지적수) 공개 수종목록과 국명만 일치. 이 필지의 적지 판정·정원 추천이 아닙니다.">
          산림청 조림수종 목록에 국명 일치(적지 판정 아님 · 정원 길드 근거 아님)
        </p>
      )}
      <details><summary>출처</summary>
        <ul className="src-list">{pl.sources.map((s) => {
          const k = classifyGuildSourceLine(s);
          return <li key={s}><span className="src-kind">{GUILD_SOURCE_KIND_KO[k]}</span> {s}</li>;
        })}</ul>
        <p className="src">길드 조합·거리는 추정. 책자·공공 조림적지는 출처를 섞어 쓰지 마세요.</p>
      </details>
    </div>
  );
}
