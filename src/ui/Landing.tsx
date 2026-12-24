import { useState } from "react";
import { LogIn, Play, ShieldCheck, FolderLock, HardDrive, Undo2, UserX, Info, Link2 } from "lucide-react";
import Mascot, { type MascotPose } from "./Mascot";
import { PlusTreeLogo, APP_TITLE, APP_TITLE_FULL, SansupWordmark } from "./BrandLogo";
import { hasGoogleClient, signIn, useAuth } from "../cloud/googleAuth";
import { publicUrl } from "../lib/publicUrl";

type Props = { onEnter: () => void };

/** 캡처된 화면만 이미지. 미캡처 기능은 텍스트만(관련 없는 사진으로 위장하지 않음). */
type FeatureShot = {
  title: string;
  text: string;
  pose?: MascotPose;
  kind: "shot";
  img: string;
  alt: string;
  caption: string;
};
type FeatureText = {
  title: string;
  text: string;
  pose?: MascotPose;
  kind: "text";
  note: string;
};
type FeatureCard = FeatureShot | FeatureText;

const APP_SHOT_CAPTION = "가상 예제 설계의 실제 앱 화면";

const FEATURES: FeatureCard[] = [
  {
    kind: "text",
    title: "지도 검색 · 위성",
    text: "주소·지번으로 찾아 브이월드 위성 위에서 설계해요. (이 카드는 검색 UI 캡처가 없어 텍스트로만 안내합니다.)",
    pose: "point",
    note: "검색·위성 전용 스크린샷 없음 · 기능 설명만",
  },
  {
    kind: "shot",
    title: "경계 · 구역 · 길 · 식물 · 정원틀",
    text: "경계·Zone·텃밭·길·집·물·식물을 그리고, 준비된 7가지 정원틀을 지도에 올려요. 면적·길이는 자동으로 가늠합니다.",
    img: "zones",
    alt: `${APP_SHOT_CAPTION} — Zone 속성 패널과 숲 상공 배경 위 도면`,
    caption: APP_SHOT_CAPTION,
    pose: "good",
  },
  {
    kind: "text",
    title: "환경 분석(추정)",
    text: "해 방향·그늘, 바람, 물흐름·섹터 등으로 배치를 가늠해요. 기후·경사 등은 추정치이며, 현장 확인이 필요합니다.",
    note: "분석 UI 캡처 없음 · 가짜 측정 수치·성공 효과 합성 없음",
  },
  {
    kind: "text",
    title: "법정동 토양 · 작물 검토",
    text: "위치→법정동 토양 통계를 불러 배수·토성 등을 참고하고, 소규모 작물 몇 가지를 검토용으로 제안해요. 통계는 동 단위 우세값이라 내 땅과 다를 수 있어요.",
    pose: "flower",
    note: "토양 패널 캡처 없음 · 텍스트 안내만",
  },
  {
    kind: "shot",
    title: "식물 길드",
    text: "자료 기반 식물·길드를 골라 배치해요. 추정값은 ‘추정’으로 표시해 과장하지 않아요.",
    img: "plant",
    alt: `${APP_SHOT_CAPTION} — 나무·식물 속성 패널과 예제 도면`,
    caption: APP_SHOT_CAPTION,
  },
  {
    kind: "shot",
    title: "배경 사진",
    text: "드론·항공 사진을 올려 지도 배경으로 맞추고, 이동·해상도·회전에 위성 타일을 가릴 수 있어요. 사진은 이 브라우저(IndexedDB)에만 두며 서버로 보내지 않아요.",
    img: "photo",
    alt: `${APP_SHOT_CAPTION} — 배경 사진 도구 패널`,
    caption: APP_SHOT_CAPTION,
    pose: "cheer",
  },
  {
    kind: "text",
    title: "저장 · 로그인",
    text: "구글 로그인 시 내 Drive(drive.file)에 이 앱이 만든 파일을 두는 기능을 지원해요. 게스트는 이 브라우저에만 자동저장됩니다. (기기·브라우저를 바꾸면 게스트 데이터는 이어지지 않을 수 있어요.)",
    note: "로그인·Drive UI 캡처 없음 · 텍스트 안내만",
  },
  {
    kind: "text",
    title: "PNG · PDF · 인쇄",
    text: "그린 도면을 PNG·A4 PDF로 내보내거나, 상단 인쇄 아이콘·분석 요약에서 같은 인쇄 미리보기로 인쇄할 수 있어요. 지도 출처 표기를 함께 둡니다.",
    note: "내보내기 UI 캡처 없음 · 텍스트 안내만",
  },
  {
    kind: "text",
    title: "조감도 프롬프트",
    text: "첨부 도면을 기준으로 외부 이미지 AI에 붙여넣을 문장과 도면 PNG를 만들어요. 앱이 이미지 AI를 호출하지는 않으며, 정확한 재현은 보장되지 않아요.",
    note: "조감도 UI 캡처 없음 · 텍스트 안내만",
  },
];


const FOREST_INTRO = {
  title: "퍼머컬처 · 산숲정원 한눈에",
  lead: "퍼머컬처는 지구·사람 돌봄과 공정한 분배를 바탕으로, 관찰·재생·다양성으로 먹을거리와 서식처를 설계하는 접근입니다. 산숲정원(숲정원)은 교목부터 뿌리까지 여러 층을 함께 심어 작은 숲처럼 가꾸는 정원이에요.",
  cards: [
    {
      title: "먹을거리 숲(식량림)",
      text: "나무·관목·풀이 층을 이루면 그늘·열매·유기물이 이어집니다. 한 작물만 심는 밭과 달리, 시간과 공간을 겹쳐 쓰는 설계예요.",
      img: "forest/chestnut.jpg",
      alt: "밤나무 가지에 매달린 초록 밤송이와 잎, 아래 풀층 — 적진 촬영",
      credit: "사진: 적진",
    },
    {
      title: "나무와 작물이 함께",
      text: "교목 아래·사이에 풀·꽃이 함께 자라는 식량림 풍경입니다. 앱에서는 Zone·섹터·길드로 이런 배치를 지도 위에 그려 봅니다.",
      img: "forest/garden_bed.jpg",
      alt: "흰 꽃이 핀 관목과 그 아래 풀·화분이 함께 있는 텃밭 — 적진 촬영",
      credit: "사진: 적진",
    },
    {
      title: "가꾸는 숲정원",
      text: "숲정원도 관찰·전정·멀칭 같은 관리가 따릅니다. 앱의 분석·토양 통계는 참고용 추정치이니 현장 확인이 필요해요.",
      img: "forest/forest_path.jpg",
      alt: "숲 사이로 난 갈색 섬유 매트 길과 오른쪽 생울타리 — 적진 촬영",
      credit: "사진: 적진",
    },
  ],
} as const;

const STEPS: { n: string; title: string; text: string }[] = [
  { n: "1", title: "위치 찾기", text: "지도에서 우리 땅을 검색하거나, 로그인 없이 바로 그려 보세요." },
  { n: "2", title: "요소 배치", text: "폰에서는 패널에서 도구·정원틀을 고른 뒤 지도를 눌러 올려요. 경계·길·식물·틀을 배치합니다." },
  { n: "3", title: "분석·토양", text: "해·바람·물길과 법정동 토양 통계·작물 검토로 배치를 다듬어요(추정·통계 한계 있음)." },
  { n: "4", title: "저장·내보내기", text: "게스트는 이 기기, 로그인 시 Drive 저장을 지원. PNG·PDF·인쇄, 조감도 프롬프트+도면 복사로 바깥 AI에 붙여넣기." },
];

export default function Landing({ onEnter }: Props) {
  const { session } = useAuth();
  const [msg, setMsg] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  async function google() {
    if (!hasGoogleClient()) { setMsg("setup"); return; }
    setBusy(true); setMsg(null);
    try { await signIn(); onEnter(); }
    catch (e) { setMsg(`구글 로그인이 끝나지 않았어요: ${(e as Error).message}`); }
    finally { setBusy(false); }
  }

  return (
    <div className="lp">
      <header className="lp-head">
        <a className="lp-brand" href="/" aria-label={`${APP_TITLE_FULL} 처음으로`}>
          <SansupWordmark size="sm" className="lp-brand-wm" />
        </a>
        <nav className="lp-nav"><a href="#forest">산숲정원</a><a href="#how">사용 순서</a><a href="#features">기능</a><a href="#login">로그인 안내</a>
          {session ? <button className="lp-btn sm" onClick={onEnter}>작업 화면으로</button> : <button className="lp-btn sm" onClick={google} disabled={busy}>로그인</button>}
        </nav>
      </header>

      <main>
        <section className="lp-hero">
          <div className="lp-hero-text">
            <Mascot pose="main" size={160} className="lp-hero-mascot" alt="등산복 입은 주전자가 손을 흔드는 모습" />
            <h1 className="lp-hero-title"><SansupWordmark size="lg" className="lp-hero-wm" /></h1>
            <p className="lp-lead">위성지도 위에 우리 땅의 숲정원을 그리고, 해·바람·물·식물 길드까지 한 번에 설계하는 퍼머컬처 도구.</p>
            <div className="lp-cta">
              {session
                ? <button className="lp-btn primary" onClick={onEnter}><Play size={18} /> {session.user.email} 로 계속하기</button>
                : <button className="lp-btn primary" onClick={google} disabled={busy}><LogIn size={18} /> {busy ? "구글 동의 화면 여는 중…" : "구글로 시작하기"}</button>}
              <button className="lp-btn ghost" onClick={onEnter}>로그인 없이 써보기</button>
            </div>
            {msg === "setup" && (
              <div className="lp-setup" role="alert">
                <b>구글 로그인 설정이 아직 안 됐어요.</b> 관리자가 구글 클라우드 콘솔에서 OAuth 클라이언트 ID를 만들고
                <code>VITE_GOOGLE_CLIENT_ID</code> 로 넣어야 해요 (안내: <code>docs/구글로그인_설정.md</code>).
                지금은 <button className="linklike" onClick={onEnter}>로그인 없이 써보기</button>로 이 브라우저에 저장하며 쓸 수 있어요.
              </div>
            )}
            {msg && msg !== "setup" && <div className="lp-setup" role="alert">{msg}</div>}
            <p className="lp-small">회원가입 없음 · 구글 드라이브에 저장(로그인 시) · 로그인 없이는 이 브라우저에만 자동저장</p>
          </div>
          <div className="lp-hero-shot">
            <img src={publicUrl("landing/hero.jpg")} alt={`${APP_SHOT_CAPTION} — 예제 숲정원 전체 설계`} width={1400} height={781} />
            <p className="lp-shot-caption">{APP_SHOT_CAPTION}</p>
          </div>
        </section>


        <section className="lp-forest" id="forest" aria-labelledby="lp-forest-title">
          <h2 id="lp-forest-title">{FOREST_INTRO.title}</h2>
          <p className="lp-forest-lead">{FOREST_INTRO.lead}</p>
          <div className="lp-forest-grid">
            {FOREST_INTRO.cards.map((c) => (
              <figure className="lp-forest-card" key={c.title}>
                <img src={publicUrl(`landing/${c.img}`)} alt={c.alt} loading="lazy" width={1200} height={800} />
                <figcaption>
                  <h3>{c.title}</h3>
                  <p>{c.text}</p>
                  <span className="lp-photo-credit">{c.credit}</span>
                </figcaption>
              </figure>
            ))}
          </div>
          <p className="lp-small">사진: 적진. 직접 촬영한 정원·숲 사진입니다.</p>
        </section>

        <section className="lp-steps" id="how" aria-labelledby="lp-how-title">
          <h2 id="lp-how-title">이렇게 써요</h2>
          <ol className="lp-steps-list">
            {STEPS.map((s) => (
              <li key={s.n} className="lp-step">
                <span className="lp-step-n" aria-hidden="true">{s.n}</span>
                <div>
                  <h3>{s.title}</h3>
                  <p>{s.text}</p>
                </div>
              </li>
            ))}
          </ol>
        </section>

        <section className="lp-features" id="features">
          <h2>할 수 있는 일</h2>
          <p className="lp-small">캡처가 있는 카드·히어로는 <b>{APP_SHOT_CAPTION}</b>(가상 좌표 예제 · 실제 사유지 아님)입니다. 검색·분석·토양·내보내기 등은 해당 UI 캡처가 없어 텍스트만 둡니다.</p>
          <div className="lp-grid">
            {FEATURES.map((f) => (
              <article className={`lp-card ${f.kind === "text" ? "lp-card-textonly" : ""}`} key={f.title}>
                {f.kind === "shot" ? (
                  <div className="lp-card-img">
                    <img src={publicUrl(`landing/${f.img}.jpg`)} alt={f.alt} loading="lazy" width={1400} height={781} />
                    {f.pose && <Mascot pose={f.pose} size={64} className="lp-card-mascot" alt="" />}
                    <span className="lp-shot-caption">{f.caption}</span>
                  </div>
                ) : (
                  <div className="lp-card-textpad" role="note">
                    {f.pose && <Mascot pose={f.pose} size={56} className="lp-card-mascot-inline" alt="" />}
                    <p className="lp-card-note">{f.note}</p>
                  </div>
                )}
                <h3>{f.title}</h3><p>{f.text}</p>
              </article>
            ))}
          </div>
        </section>

        <section className="lp-login" id="login">
          <div>
            <h2>구글 로그인 · 동의 전에 알아두기</h2>
            <p className="lp-login-lead">
              「구글로 시작하기」를 누르면 <b>Google 공식 로그인·동의 화면</b>이 열립니다.
              이 페이지는 그 화면을 흉내 내지 않고, 왜 권한이 필요한지만 미리 알려 드려요.
              앱 이름·로고가 Google 동의 화면에 어떻게 보이는지는 Google Cloud 콘솔 설정에 따릅니다.
            </p>
            <ul>
              <li><UserX size={20} /><span><b>회원가입이 없어요.</b> 구글 계정으로 동의하면 바로 작업 화면으로 가요.</span></li>
              <li><Info size={20} /><span><b>권한은 저장 때문에 필요해요.</b> 도면을 기기 밖으로 안전하게 옮기려면 Google 드라이브에 쓸 권한이 필요합니다.</span></li>
              <li><FolderLock size={20} /><span><b>드라이브는 이 앱이 만든·선택한 파일만.</b> 범위는 <code>drive.file</code>이라 다른 폴더·문서를 마음대로 열어보지 않아요. ‘정원설계’ 폴더에 <code>.garden.json</code>과 배경 사진을 둡니다.</span></li>
              <li><HardDrive size={20} /><span><b>로그인 없이 쓰면 이 기기에만 저장돼요.</b> 브라우저 저장소라 기기·브라우저를 바꾸거나 데이터를 지우면 도면이 사라질 수 있어요. 다른 기기와 이어 쓰려면 구글 로그인을 권합니다.</span></li>
              <li><ShieldCheck size={20} /><span><b>도면·사진은 우리 서버에 올리지 않아요.</b> 작업 내용은 이 브라우저와(로그인 시) 내 드라이브에 둡니다. 로그인은 Google 쪽으로 진행됩니다.</span></li>
              <li><Link2 size={20} /><span><b>연결이 끊기면 다시 로그인.</b> 상단의 구글 로그인·재연결로 이을 수 있어요.</span></li>
              <li><Undo2 size={20} /><span><b>언제든 끊을 수 있어요.</b> 앱에서 로그아웃하거나, Google 계정 → 보안 → ‘타사 앱 액세스’에서 이 앱 권한을 취소하세요.</span></li>
            </ul>
            <div className="lp-cta" style={{ marginTop: 16 }}>
              {session
                ? <button className="lp-btn primary" onClick={onEnter}><Play size={18} /> 작업 화면으로</button>
                : <button className="lp-btn primary" onClick={google} disabled={busy}><LogIn size={18} /> {busy ? "구글 동의 화면 여는 중…" : "구글로 시작하기"}</button>}
            </div>
          </div>
          <Mascot pose="wink" size={160} className="lp-login-mascot" alt="등산복 입은 주전자가 윙크하며 브이 하는 모습" />
        </section>
      </main>

      <footer className="lp-foot">
        <span>{APP_TITLE_FULL}</span>
        <a href="https://www.plustree.net/" target="_blank" rel="noopener noreferrer" className="lp-foot-plustree">
          by <PlusTreeLogo height={22} /> 더하기나무
        </a>
        <span className="lp-small">지도: 브이월드(국토교통부)</span>
      </footer>
    </div>
  );
}
