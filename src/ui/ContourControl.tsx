import { useState } from "react";
import { Spline, ChevronDown, ChevronUp } from "lucide-react";
import { OVERLAY_INTERVALS, CONTOUR_OVERLAY_MIN_ZOOM, autoInterval, type OverlayInterval } from "../map/demContours";

export type ContourSettings = { visible: boolean; interval: OverlayInterval; opacity: number };

const KEY = "sansup.contourOverlay.v1";

export function loadContourSettings(): ContourSettings {
  const def: ContourSettings = { visible: false, interval: "auto", opacity: 0.9 };
  try {
    const raw = localStorage.getItem(KEY);
    if (!raw) return def;
    const v = JSON.parse(raw) as Partial<ContourSettings>;
    const interval = (OVERLAY_INTERVALS as unknown[]).includes(v.interval) ? (v.interval as OverlayInterval) : "auto";
    const opacity = typeof v.opacity === "number" && v.opacity >= 0.2 && v.opacity <= 1 ? v.opacity : 0.9;
    return { visible: !!v.visible, interval, opacity };
  } catch {
    return def;
  }
}

export function saveContourSettings(s: ContourSettings): void {
  try { localStorage.setItem(KEY, JSON.stringify(s)); } catch { /* 저장 못 해도 동작에는 지장 없음 */ }
}

type Props = { value: ContourSettings; onChange: (next: ContourSettings) => void; zoom: number };

/** 지도 오른쪽 위 등고선 겹치기 버튼 + 간격·진하기 설정 */
export default function ContourControl({ value, onChange, zoom }: Props) {
  const [open, setOpen] = useState(false);
  const z = Math.round(zoom);
  const tooFar = z < CONTOUR_OVERLAY_MIN_ZOOM;
  const ivLabel = value.interval === "auto" ? "자동 (" + (tooFar ? "-" : autoInterval(z) + " m") + ")" : value.interval + " m";
  return (
    <div className="contour-ctl" data-testid="contour-ctl">
      <div className="contour-ctl-row">
        <button
          type="button"
          className={"contour-toggle" + (value.visible ? " on" : "")}
          aria-pressed={value.visible}
          title="바탕지도 위에 등고선 겹쳐 보기"
          onClick={() => { const v = !value.visible; onChange({ ...value, visible: v }); setOpen(v); }}
        >
          <Spline size={16} /> 등고선
        </button>
        {value.visible && (
          <button type="button" className="contour-more" aria-label={open ? "등고선 설정 접기" : "등고선 설정 펼치기"} aria-expanded={open} onClick={() => setOpen((o) => !o)}>
            {open ? <ChevronUp size={16} /> : <ChevronDown size={16} />}
          </button>
        )}
      </div>
      {value.visible && open && (
        <div className="contour-panel">
          <label>
            간격
            <select aria-label="등고선 간격" value={String(value.interval)} onChange={(e) => { const v = e.target.value; onChange({ ...value, interval: v === "auto" ? "auto" : (Number(v) as OverlayInterval) }); }}>
              {OVERLAY_INTERVALS.map((v) => <option key={String(v)} value={String(v)}>{v === "auto" ? "자동" : v + " m"}</option>)}
            </select>
          </label>
          <label>
            진하기 <span className="dim">{Math.round(value.opacity * 100)}%</span>
            <input aria-label="등고선 진하기" type="range" min={0.2} max={1} step={0.05} value={value.opacity} onChange={(e) => onChange({ ...value, opacity: Number(e.target.value) })} />
          </label>
          <p className="hint">
            {tooFar
              ? "지도를 더 확대하면(줌 11 이상) 등고선이 보여요."
              : "지금 간격: " + ivLabel + " · 굵은 선은 5번째 주곡선(높이 숫자 표시). 확대할수록 촘촘해져요."}
          </p>
          <p className="hint dim">지형 높이 자료(AWS Terrain Tiles)로 그린 참고용 등고선이에요.</p>
        </div>
      )}
    </div>
  );
}
