import { useEffect, useId, useRef } from "react";
import { CircleHelp, ExternalLink, X } from "lucide-react";
import Mascot from "./Mascot";

type Props = { onClose: () => void };

const LINKS = [
  {
    name: "숲과정원 (네이버 카페)",
    href: "https://cafe.naver.com/changeplanet",
    note: "문의·자료 안내가 필요할 때 카페를 참고하세요. 앱과 카페는 자동으로 연동되지 않습니다.",
  },
  {
    name: "더하기나무 AR 샌드박스",
    href: "https://sandbox.plustree.net/",
    note: "지형 반응형 스마트 에코 AR 샌드박스 (관련 서비스)",
  },
  {
    name: "경기·강원 경매·공매 및 역세권(500m) 공간정보 통합시스템",
    href: "https://auction.plustree.net/",
    note: "관련 공간정보 서비스 (앱과 데이터 동기화·SSO 없음)",
  },
] as const;

export default function HelpModal({ onClose }: Props) {
  const titleId = useId();
  const closeRef = useRef<HTMLButtonElement>(null);
  const panelRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    closeRef.current?.focus();
    const prev = document.activeElement as HTMLElement | null;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") { e.stopPropagation(); onClose(); }
      if (e.key !== "Tab" || !panelRef.current) return;
      const focusables = panelRef.current.querySelectorAll<HTMLElement>(
        'button, [href], input, select, textarea, [tabindex]:not([tabindex="-1"])',
      );
      if (!focusables.length) return;
      const first = focusables[0];
      const last = focusables[focusables.length - 1];
      if (e.shiftKey && document.activeElement === first) { e.preventDefault(); last.focus(); }
      else if (!e.shiftKey && document.activeElement === last) { e.preventDefault(); first.focus(); }
    };
    window.addEventListener("keydown", onKey, true);
    return () => {
      window.removeEventListener("keydown", onKey, true);
      prev?.focus?.();
    };
  }, [onClose]);

  return (
    <div className="modal-back" onMouseDown={onClose} role="presentation">
      <div
        ref={panelRef}
        className="modal help-modal"
        role="dialog"
        aria-modal="true"
        aria-labelledby={titleId}
        onMouseDown={(e) => e.stopPropagation()}
      >
        <div className="modal-head">
          <h2 id={titleId}><CircleHelp size={22} aria-hidden /> 도움말<Mascot pose="help" size={52} className="modal-mascot" alt="등산복 입은 주전자가 괜찮다고 다정하게 손짓하는 모습" /></h2>
          <button ref={closeRef} type="button" className="x" aria-label="도움말 닫기" title="닫기 (Esc)" onClick={onClose}><X size={18} /></button>
        </div>

        <section className="help-sec" aria-labelledby="help-ops">
          <h3 id="help-ops">핵심 조작</h3>
          <ul>
            <li>왼쪽 도구로 경계·Zone·길·식물·길드·정원틀을 고른 뒤 지도를 탭·드래그하세요.</li>
            <li>선택 도구로 객체를 고르면 오른쪽(또는 하단) 속성 패널이 열립니다. Esc로 선택·패널을 닫을 수 있어요.</li>
            <li>주소검색·영역지정은 상단 메뉴에 있어요. 되돌리기/다시하기도 상단에 있습니다.</li>
          </ul>
        </section>

        <section className="help-sec" aria-labelledby="help-save">
          <h3 id="help-save">저장 방식</h3>
          <ul>
            <li><b>게스트</b>: 이 브라우저에만 자동저장됩니다. 기기·브라우저를 바꾸거나 데이터를 지우면 이어지지 않을 수 있어요.</li>
            <li><b>Google 로그인</b>: 이 앱이 만든 파일을 내 Drive(<code>drive.file</code>)에 둘 수 있어요. 다른 폴더를 마음대로 열지 않습니다.</li>
            <li>로컬 JSON으로 열기·저장도 지원합니다.</li>
          </ul>
        </section>

        <section className="help-sec" aria-labelledby="help-print">
          <h3 id="help-print">인쇄 · 도면 · 프롬프트</h3>
          <ul>
            <li><b>인쇄</b>: 상단 인쇄 또는 분석 요약에서 같은 인쇄 미리보기를 엽니다.</li>
            <li><b>내보내기</b>: PNG·A4 PDF로 도면을 내려받습니다. 지도 출처 표기가 함께 갑니다.</li>
            <li><b>조감도 프롬프트</b>: 외부 이미지 AI에 붙여넣을 문장·도면 PNG를 만듭니다. 앱이 이미지 AI를 호출하지는 않아요.</li>
          </ul>
        </section>

        <section className="help-sec" aria-labelledby="help-limits">
          <h3 id="help-limits">알아두기 (제약)</h3>
          <ul>
            <li>해·바람·물·토양 통계·작물 제안은 추정·동 단위 통계일 수 있어요. 현장 확인이 필요합니다.</li>
            <li>길드 조합·거리·일부 식물 수치는 ‘추정’으로 표시됩니다. 효능·궁합을 확정하지 않습니다.</li>
            <li>실운영 지원 시간·담당자 응답은 보장하지 않습니다. 아래 관련 서비스·카페로 문의해 주세요.</li>
          </ul>
        </section>

        <section className="help-sec" aria-labelledby="help-links">
          <h3 id="help-links">도움과 관련 서비스</h3>
          <p className="hint">문의·자료 안내 / 관련 서비스 링크입니다. 앱과 아래 사이트는 자동 연동·SSO·데이터 동기화를 하지 않습니다.</p>
          <ul className="help-links">
            {LINKS.map((L) => (
              <li key={L.href}>
                <a href={L.href} target="_blank" rel="noopener noreferrer">
                  {L.name} <ExternalLink size={14} aria-hidden />
                </a>
                <span className="dim">{L.note}</span>
              </li>
            ))}
          </ul>
        </section>

        <div className="modal-foot">
          <button type="button" className="btn primary" onClick={onClose}>닫기</button>
        </div>
      </div>
    </div>
  );
}
