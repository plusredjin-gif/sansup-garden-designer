/**
 * 법정동 토양 통계 + 좌표→법정동 역지오코딩 + 농사로 근거 작물 검토.
 * 이동마다 자동 호출하지 않음 — 사용자 버튼으로만 조회.
 */
import { useEffect, useRef, useState } from "react";
import { Loader2 } from "lucide-react";
import {
  SOIL_OPS,
  SOIL_SOURCE,
  SOIL_SPATIAL_UNIT,
  SOIL_LIMITS,
  fetchSoilStat,
  isStdgCd,
  type SoilFetchOutcome,
  type SoilStatResult,
} from "../lib/soilStat";
import { analysisCenter } from "../lib/analysis";
import { reverseGeocodeLegalDong, type LegalDongHit } from "../lib/reverseGeocode";
import {
  buildDominant,
  loadCropCatalog,
  suggestCrops,
  type CropCatalog,
  type CropSuggestion,
  type FieldOverride,
} from "../lib/cropSuggest";
import type { GardenFile } from "../types/garden";

const Btn = ({
  loading,
  onClick,
  children,
  disabled,
}: {
  loading?: boolean;
  onClick: () => void;
  children: React.ReactNode;
  disabled?: boolean;
}) => (
  <button className="btn" disabled={disabled || loading} onClick={onClick}>
    {loading && <Loader2 size={14} className="spin" />} {children}
  </button>
);

function SoilStatView({ data }: { data: SoilStatResult }) {
  return (
    <div className="soil-result">
      <div className="kv">
        <span>항목</span>
        <b>{data.opLabel}</b>
      </div>
      <div className="kv">
        <span>법정동</span>
        <b>
          {data.bjdNm || "-"} ({data.stdgCd})
        </b>
      </div>
      <div className="kv">
        <span>결과</span>
        <b>
          {data.resultCode} {data.resultMsg}
        </b>
      </div>
      {data.areas.length === 0 ? (
        <p className="hint">면적(*_Area) 항목이 비어 있어요.</p>
      ) : (
        <table className="tbl">
          <thead>
            <tr>
              <th>구분</th>
              <th>면적 (ha)</th>
            </tr>
          </thead>
          <tbody>
            {data.areas.map((r) => (
              <tr key={r.key}>
                <td title={r.key}>{r.label}</td>
                <td>{r.ha}</td>
              </tr>
            ))}
          </tbody>
        </table>
      )}
    </div>
  );
}

export default function SoilCropPanel({ file }: { file: GardenFile }) {
  const { pt: center, from: centerFrom } = analysisCenter(file);
  const [lon, lat] = center;

  const defaultOp = "getSoilDrngGradSpecificInfo";
  const [op, setOp] = useState(defaultOp);
  const [stdg, setStdg] = useState("");
  const [geoLoading, setGeoLoading] = useState(false);
  const [geoMsg, setGeoMsg] = useState<string | null>(null);
  const [hit, setHit] = useState<LegalDongHit | null>(null);
  const [soilLoading, setSoilLoading] = useState(false);
  const [outcome, setOutcome] = useState<SoilFetchOutcome | null>(null);
  const [drainStat, setDrainStat] = useState<SoilStatResult | null>(null);
  const [texStat, setTexStat] = useState<SoilStatResult | null>(null);
  const [catalog, setCatalog] = useState<CropCatalog | null>(null);
  const [catalogErr, setCatalogErr] = useState<string | null>(null);
  const [override, setOverride] = useState<FieldOverride>({ drainage: "unknown" });
  const [suggestions, setSuggestions] = useState<CropSuggestion[]>([]);
  const [suggestBlock, setSuggestBlock] = useState<string | null>(null);

  const geoSeq = useRef(0);
  const soilSeq = useRef(0);
  const abortGeo = useRef<AbortController | null>(null);
  const abortSoil = useRef<AbortController | null>(null);

  useEffect(() => {
    void loadCropCatalog()
      .then(setCatalog)
      .catch((e) => setCatalogErr(e instanceof Error ? e.message : String(e)));
  }, []);

  useEffect(() => {
    if (!catalog) return;
    const dominant = buildDominant({ drainage: drainStat, topslTexture: texStat });
    const { suggestions: s, blockedReason } = suggestCrops({ catalog, dominant, override });
    setSuggestions(s);
    setSuggestBlock(blockedReason ?? null);
  }, [catalog, drainStat, texStat, override]);

  async function onReverseGeocode() {
    abortGeo.current?.abort();
    const ac = new AbortController();
    abortGeo.current = ac;
    const seq = ++geoSeq.current;
    setGeoLoading(true);
    setGeoMsg(null);
    try {
      const r = await reverseGeocodeLegalDong(lon, lat, ac.signal);
      if (seq !== geoSeq.current) return; // stale
      if (!r.ok) {
        setHit(null);
        setGeoMsg(r.message);
        return;
      }
      setHit(r.hit);
      setStdg(r.hit.legalDongCode);
      setGeoMsg(
        r.hit.source === "demo"
          ? "데모 역지오코딩(키 없음·근처 샘플). 실서비스는 VWorld 키로 조회합니다."
          : null,
      );
    } finally {
      if (seq === geoSeq.current) setGeoLoading(false);
    }
  }

  async function onFetchSoil() {
    abortSoil.current?.abort();
    const ac = new AbortController();
    abortSoil.current = ac;
    const seq = ++soilSeq.current;
    setSoilLoading(true);
    setOutcome(null);
    try {
      const primary = await fetchSoilStat(op, stdg, ac.signal);
      if (seq !== soilSeq.current) return;
      setOutcome(primary);

      // Always try drainage + topsl texture for crop review (same STDG), ignore stale
      const [d, t] = await Promise.all([
        fetchSoilStat("getSoilDrngGradSpecificInfo", stdg, ac.signal),
        fetchSoilStat("getSoilTopslSltxSpecificInfo", stdg, ac.signal),
      ]);
      if (seq !== soilSeq.current) return;
      setDrainStat(d.ok ? d.data : null);
      setTexStat(t.ok ? t.data : null);
    } catch (e) {
      if ((e as { name?: string })?.name === "AbortError") return;
      if (seq !== soilSeq.current) return;
      setOutcome({ ok: false, kind: "network", message: "요청이 취소되었거나 실패했어요." });
    } finally {
      if (seq === soilSeq.current) setSoilLoading(false);
    }
  }

  return (
    <div className="soil-stat">
      <h4>토양 통계 (법정동)</h4>
      <p className="hint">공간 단위: {SOIL_SPATIAL_UNIT}</p>

      <div className="soil-geo">
        <h5>위치 → 법정동코드</h5>
        <p className="hint">
          기준점: <b>{centerFrom}</b> · {lat.toFixed(5)}, {lon.toFixed(5)}
          <br />
          지도 중심·경계·집(기준점) 우선순위는 분석과 같습니다. 움직일 때마다 자동 호출하지 않아요.
        </p>
        <Btn loading={geoLoading} onClick={() => void onReverseGeocode()}>
          이 위치에서 법정동 찾기
        </Btn>
        {geoMsg && <p className="hint err">{geoMsg}</p>}
        {hit && (
          <div className="soil-geo-hit">
            <div className="kv">
              <span>주소</span>
              <b>{hit.addressText || "-"}</b>
            </div>
            {hit.roadText && (
              <div className="kv">
                <span>도로명</span>
                <b>{hit.roadText}</b>
              </div>
            )}
            <div className="kv">
              <span>법정동</span>
              <b>
                {hit.legalDongName} ({hit.legalDongCode})
              </b>
            </div>
            {hit.adminDongName && (
              <div className="kv">
                <span>행정동(참고)</span>
                <b>
                  {hit.adminDongName}
                  {hit.adminDongCode ? ` · ${hit.adminDongCode}` : ""} — 토양 조회에 사용 안 함
                </b>
              </div>
            )}
          </div>
        )}
      </div>

      <label>
        통계 항목
        <select value={op} onChange={(e) => setOp(e.target.value)}>
          {Object.entries(SOIL_OPS).map(([k, label]) => (
            <option key={k} value={k}>
              {label}
            </option>
          ))}
        </select>
      </label>
      <label>
        법정동코드 (STDG_CD, 10자리) — 수동 입력 가능
        <input
          value={stdg}
          inputMode="numeric"
          maxLength={10}
          placeholder="예: 4113510900"
          onChange={(e) => setStdg(e.target.value.replace(/\D/g, "").slice(0, 10))}
        />
      </label>
      <Btn loading={soilLoading} disabled={!isStdgCd(stdg)} onClick={() => void onFetchSoil()}>
        토양 통계 불러오기
      </Btn>
      {!isStdgCd(stdg) && stdg.length > 0 && <p className="hint err">숫자 10자리를 입력하세요.</p>}
      {outcome && !outcome.ok && (
        <p className={`hint err soil-err-${outcome.kind}`}>
          {outcome.kind === "unconnected" && "미연결: "}
          {outcome.kind === "auth" && "인증 오류: "}
          {outcome.kind === "no_data" && "데이터 없음: "}
          {outcome.message}
        </p>
      )}
      {outcome?.ok && <SoilStatView data={outcome.data} />}
      <p className="src">출처: {SOIL_SOURCE}</p>
      <ul className="hint soil-limits">
        {SOIL_LIMITS.map((l) => (
          <li key={l}>{l}</li>
        ))}
        <li>역지오코딩은 VWorld getAddress이며, 법정동코드는 parcel의 level4LC(10자리)만 씁니다. level4AC(행정동)와 혼동하지 마세요.</li>
      </ul>
      <p className="hint">필지 단위 상세는 흙토람에서 확인한 뒤, 구역 속성의 「토양 메모」에 적어 주세요.</p>
      <a className="btn" href="https://soil.rda.go.kr" target="_blank" rel="noreferrer">
        흙토람 열기 (필지·상세)
      </a>

      <div className="crop-review">
        <h4>작물 검토 (농사로 근거 · 소규모)</h4>
        {catalog?.disclaimer.map((d) => (
          <p className="hint" key={d}>
            {d}
          </p>
        ))}
        {catalogErr && <p className="hint err">{catalogErr}</p>}
        <div className="kv">
          <span>우세 배수(통계)</span>
          <b>
            {drainStat
              ? `${buildDominant({ drainage: drainStat }).drainageLabel ?? "-"} (${Math.round((buildDominant({ drainage: drainStat }).drainageShare ?? 0) * 100)}%)`
              : "아직 없음 — 토양 통계 불러오기"}
          </b>
        </div>
        <div className="kv">
          <span>우세 표토토성(통계)</span>
          <b>
            {texStat
              ? `${buildDominant({ topslTexture: texStat }).textureLabel ?? "-"} (${Math.round((buildDominant({ topslTexture: texStat }).textureShare ?? 0) * 100)}%)`
              : "아직 없음"}
          </b>
        </div>
        <label>
          현장 배수 보정 (통계보다 우선)
          <select
            value={override.drainage ?? "unknown"}
            onChange={(e) =>
              setOverride((o) => ({
                ...o,
                drainage: e.target.value as FieldOverride["drainage"],
              }))
            }
          >
            <option value="unknown">모름(통계만)</option>
            <option value="good">물빠짐 좋음</option>
            <option value="poor">물빠짐 나쁨·과습</option>
          </select>
        </label>
        <label>
          현장 토성 메모 (선택)
          <input
            value={override.textureNote ?? ""}
            placeholder="예: 식양토, 이랑 있음"
            onChange={(e) => setOverride((o) => ({ ...o, textureNote: e.target.value }))}
          />
        </label>
        {suggestBlock && <p className="hint err">{suggestBlock}</p>}
        {!suggestBlock && suggestions.length === 0 && (
          <p className="hint">제안할 작물이 없어요.</p>
        )}
        <ul className="crop-list">
          {suggestions.map((s) => (
            <li key={s.crop.id} className={`crop-card crop-kind-${s.kind}`}>
              <div className="crop-head">
                <strong>{s.crop.ko}</strong>
                <span className="crop-kind">
                  {s.kind === "review" && "검토할 작물"}
                  {s.kind === "caution" && "주의·개선 후 검토"}
                  {s.kind === "insufficient" && "정보 부족"}
                </span>
              </div>
              {s.reasons.map((r) => (
                <p className="hint" key={r}>
                  {r}
                </p>
              ))}
              {s.cautions.map((c) => (
                <p className="hint warn" key={c}>
                  {c}
                </p>
              ))}
              <p className="hint">현장 확인: {s.crop.fieldChecks.join(" · ")}</p>
              {s.crop.notes && <p className="hint">{s.crop.notes}</p>}
              <ul className="crop-sources">
                {s.crop.sources.map((src) => (
                  <li key={src.url}>
                    <a href={src.url} target="_blank" rel="noreferrer">
                      {src.title}
                    </a>
                    {src.quotes.slice(0, 2).map((q) => (
                      <div className="hint quote" key={q}>
                        “{q}”
                      </div>
                    ))}
                  </li>
                ))}
              </ul>
            </li>
          ))}
        </ul>
        {catalog && (
          <p className="src">
            작물 안내 포털:{" "}
            <a href={catalog.portal} target="_blank" rel="noreferrer">
              농사로
            </a>{" "}
            — 위 링크는 열람한 작물별 하위 페이지입니다.
          </p>
        )}
      </div>
    </div>
  );
}
