/**
 * 산림청 적지적수(맞춤형 조림지도) 관련 — 공개 문서에서 확인된 정적 메타만.
 * 좌표→적지 추천 API/연동 없음. 정원 길드 조합의 공공 근거로 쓰지 않음.
 */

export type ForestOfficialLink = {
  kind: "catalog" | "live_page" | "download_hub";
  title: string;
  org: string;
  url: string;
  note: string;
};

/** 산림청 안내문에 적힌 조림수종 국명(38). 소나무(강원·중부)는 한 항목. */
export const FOREST_AFFORESTATION_SPECIES_KO = [
  "소나무",
  "낙엽송",
  "잣나무",
  "해송",
  "삼나무",
  "편백",
  "상수리나무",
  "신갈나무",
  "굴참나무",
  "자작나무",
  "고로쇠나무",
  "물푸레나무",
  "밤나무",
  "호두나무",
  "헛개나무",
  "거제수나무",
  "느티나무",
  "음나무",
  "전나무",
  "구상나무",
  "분비나무",
  "모감주나무",
  "소사나무",
  "쉬나무",
  "피나무",
  "찰피나무",
  "황벽나무",
  "산겨릅나무",
  "마가목",
  "들메나무",
  "가시나무",
  "황칠나무",
  "차나무",
  "비자나무",
  "솔송나무",
  "후박나무",
  "섬잣나무",
  "참가시나무",
] as const;

const SPECIES_SET = new Set<string>(FOREST_AFFORESTATION_SPECIES_KO);

/** 앱 plant.ko 와 조림수종 목록의 국명 완전일치만 (적합도 판정 아님). */
export function isOnForestAfforestationSpeciesList(koName: string): boolean {
  return SPECIES_SET.has(koName.trim());
}

export const FOREST_SUITABLE_TREE_SCOPE = {
  productName: "맞춤형 조림지도(적지적수 프로그램)",
  purpose: "산림 조림·임지생산력 관점의 수종 선택 지원(주수종·특용수종)",
  notFor: "주택 정원·식생길드 동반식재·상호보완/공생 추천",
  units: "공간 구획(1:25,000 정책용 / 1:5,000 현장용·일부 지역)",
  access: "카탈로그 공개 + 실제 SHP는 산림공간정보서비스 다운로드 신청",
} as const;

/** 조사에서 개별 상세·안내를 연 공식 링크만 (2~4개 우선). */
export const FOREST_OFFICIAL_LINKS: ForestOfficialLink[] = [
  {
    kind: "live_page",
    title: "맞춤형 조림지도(적지적수) 안내",
    org: "산림청 산림자원과",
    url: "https://www.forest.go.kr/kfsweb/kfi/kfs/cms/cmsView.do?cmsId=FC_001012&mn=AR01_02_05",
    note: "28개 입지·토양 인자, 주수종 12·특용 26. 정원 길드 API 아님.",
  },
  {
    kind: "catalog",
    title: "산림청_맞춤형조림지도(1:25,000) 파일데이터",
    org: "산림청 / 공공데이터포털",
    url: "https://www.data.go.kr/data/3045620/fileData.do",
    note: "식별자 3045620. 포털은 LINK형 — 실파일은 FGIS 신청. 키워드에 적지적수.",
  },
  {
    kind: "live_page",
    title: "맞춤형조림지도 개방 상세(PBD0000061)",
    org: "산림청 공공데이터 개방목록",
    url: "https://www.forest.go.kr/kfsweb/kfi/kfs/trail/fPAMap.do?pblicDataId=PBD0000061&tabs=1&mn=NKFS_06_08_02",
    note: "SHP. 다운로드: map.forest.go.kr 일반인 신청 절차. 위·변조 금지 고지.",
  },
  {
    kind: "catalog",
    title: "국립산림과학원 간이산림토양도",
    org: "산림청 국립산림과학원 / 공공데이터포털",
    url: "https://www.data.go.kr/data/15042102/fileData.do",
    note: "식별자 15042102. 적지적수 선정용 기초 토양도(도엽 메타 CSV 등). 수종 추천 결과표 아님.",
  },
];

export const FOREST_LIST_HUB_URL =
  "https://www.forest.go.kr/kfsweb/opda/dataMng/selectPblicDataList.do?mn=NKFS_06_08_02&tabs=1";

export const FOREST_LIST_RESEARCH_TAB_URL =
  "https://www.forest.go.kr/kfsweb/opda/dataMng/selectPblicDataList.do?mn=NKFS_06_08_02&tabs=6";

export type GuildSourceKind = "booklet_plant" | "user_db" | "pfaf" | "estimated_guild" | "other";

/** 기존 sources 문자열을 출처 층위로만 분류(신규 추정 금지). */
export function classifyGuildSourceLine(line: string): GuildSourceKind {
  const s = line.trim();
  if (/숲정원을 위한 식물 300종/.test(s)) return "booklet_plant";
  if (/퍼머컬쳐_7계층_식물길드_도감|사용자 식생 통합DB/.test(s)) return "user_db";
  if (/pfaf\.org|PFAF/i.test(s)) return "pfaf";
  if (/추정|관행/.test(s)) return "estimated_guild";
  return "other";
}

export const GUILD_SOURCE_KIND_KO: Record<GuildSourceKind, string> = {
  booklet_plant: "책자(식물 특성)",
  user_db: "사용자 식생 DB(길드·도감)",
  pfaf: "PFAF(해외 참고)",
  estimated_guild: "추정(길드 조합)",
  other: "기타",
};
