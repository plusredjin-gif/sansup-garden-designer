import {
  FOREST_LIST_HUB_URL,
  FOREST_OFFICIAL_LINKS,
  FOREST_SUITABLE_TREE_SCOPE,
  isOnForestAfforestationSpeciesList,
  type Plant,
} from "../lib/guilds";

/** 길드 도구용: 책자 길드 vs 산림청 적지적수(조림) 출처 분리 고지. 추천 API 없음. */
export function ForestGuildSources({ centerPlant }: { centerPlant?: Plant }) {
  const overlap = centerPlant ? isOnForestAfforestationSpeciesList(centerPlant.ko) : false;
  return (
    <details className="forest-guild-src">
      <summary>출처 구분 · 적지적수(조림) 안내</summary>
      <p className="src">
        <b>식생길드</b>는 책자·사용자 도감·추정 조합입니다. 공공 ‘길드’ 데이터셋으로 대체하지 않습니다.
      </p>
      <p className="src">
        <b>{FOREST_SUITABLE_TREE_SCOPE.productName}</b>은 {FOREST_SUITABLE_TREE_SCOPE.purpose}용입니다.
        {" "}{FOREST_SUITABLE_TREE_SCOPE.notFor}에 쓰지 마세요. ({FOREST_SUITABLE_TREE_SCOPE.access})
      </p>
      {overlap && centerPlant && (
        <p className="hint forest-note">
          중심수 「{centerPlant.ko}」는 산림청 조림수종 공개 목록과 국명만 일치합니다. 이 위치의 적지 점수·적합 판정이 아닙니다.
        </p>
      )}
      <ul className="src-list">
        {FOREST_OFFICIAL_LINKS.map((L) => (
          <li key={L.url}>
            <a href={L.url} target="_blank" rel="noreferrer noopener">{L.title}</a>
            <span className="dim"> · {L.org} · {L.kind === "catalog" ? "카탈로그" : L.kind === "download_hub" ? "다운로드허브" : "안내"}</span>
            <div className="dim">{L.note}</div>
          </li>
        ))}
      </ul>
      <p className="dim">
        목록 허브: <a href={FOREST_LIST_HUB_URL} target="_blank" rel="noreferrer noopener">산림청 공공데이터 개방목록</a>
        {" "}· 좌표 기반 자동추천·API키 연동은 신청·라이선스 확인 전 보류.
      </p>
    </details>
  );
}
