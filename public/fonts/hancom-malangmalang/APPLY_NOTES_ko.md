# 한컴 말랑말랑 적용 메모 (정원 local)

## 출처 URL
- 소개: https://font.hancom.com/pc/sub/sub1_2.php
- 라이선스: https://font.hancom.com/pc/sub/sub3_1.php
- 공식 zip: https://font.hancom.com/pc/fonts/Hancom%20MalangMalang.zip

## 허용·제한 (공식 표 기준)
- 허용: 상업 이용, 웹페이지, **웹서버용 폰트**, 앱 GUI, 임베딩, CI/BI 텍스트
- 금지: 글꼴 유료 판매, **수정·재배포** (배포 형태 그대로)
- 따라서 **WOFF2 변환/서브셋 없음** — 공식 TTF self-host만 사용
- CDN·유료 가입 없음, CSP `font-src 'self'`

## 적용 범위
- 사이트 전체 CSS (`fonts.css` → body/랜딩/에디터/모달/버튼/input)
- 지도 OL 라벨 (`drawTools.ts`)
- PNG/PDF 내보내기 푸터·범례 (`exportDrawing.ts` + `document.fonts.load`)

## 안 되거나 별도인 것
- **로고 A/B SVG**: path 아웃라인이라 CSS font로 안 바뀜. 말랑체 워드마크가 필요하면 새 로고 자산 필요(직접 제작 금지·시안 대기).
- OS 네이티브 날짜/파일 피커 팝업 UI는 OS 크롬 폰트.
- VWorld/타일 자체 라벨은 외부 타일.
- TTF 용량 큼(Regular·Bold 각 ~7MB) — 배포 전 성능 검토 여지(변환은 라이선스상 불허로 보류).

## 로고 방향 메모
- 사용자: 나이테 유사 동심원+정원요소 + 말랑체 워드마크 구상.
- 그래픽 로고 미선택·직접제작 금지. `/workspace/brand/sansup-garden/logo-v1` 시안 보존.
