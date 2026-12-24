import { publicUrl } from "../lib/publicUrl";
/** 앱 표시명 — 한글 공식명. 영문 Designer 는 워드마크 보조. */
export const APP_TITLE = "산숲정원디자이너";
export const APP_TITLE_EN = "Designer";
export const APP_TITLE_FULL = `${APP_TITLE} ${APP_TITLE_EN}`;

/** 더하기나무 로고 — footer 등 하단 전용 (상단 탑바/랜딩 헤더에서는 쓰지 않음). */
export function PlusTreeLogo({ height = 28 }: { height?: number }) {
  return (
    <img
      className="brand-logo"
      src={publicUrl("brand/plustree_logo.png")}
      alt="더하기나무"
      height={height}
      style={{ height, width: "auto" }}
    />
  );
}

type WordmarkProps = {
  /** light = 밝은 배경, dark = 어두운 배경용 아이콘 */
  variant?: "light" | "dark";
  /** 아이콘 표시 높이(px). 기본 헤더 28 */
  markHeight?: number;
  /** 히어로처럼 크게 */
  size?: "sm" | "md" | "lg";
  className?: string;
  /** 아이콘 숨기고 텍스트만 (극소폭 대비) */
  textOnly?: boolean;
};

/**
 * v2 키홀 동심원 마크 + 텍스트 워드마크.
 * path 변환된 배포 글자는 건드리지 않고, 마크 SVG와 접근성 텍스트를 조합한다.
 * 2단: 산숲정원 / 디자이너 Designer
 */
export function SansupWordmark({
  variant = "light",
  markHeight,
  size = "sm",
  className = "",
  textOnly = false,
}: WordmarkProps) {
  const h = markHeight ?? (size === "lg" ? 56 : size === "md" ? 40 : 28);
  const iconSrc = variant === "dark" ? publicUrl("brand/sansup-v2/icon-dark.svg") : publicUrl("brand/sansup-v2/icon.svg");
  return (
    <span className={`sansup-wm sansup-wm-${size} ${className}`.trim()} role="img" aria-label={APP_TITLE_FULL}>
      {!textOnly && (
        <img
          className="sansup-wm-mark"
          src={iconSrc}
          alt=""
          height={h}
          width={h}
          decoding="async"
        />
      )}
      <span className="sansup-wm-text" aria-hidden="true">
        <span className="sansup-wm-line1">산숲정원</span>
        <span className="sansup-wm-line2">
          <span className="sansup-wm-ko">디자이너</span>
          <span className="sansup-wm-en">{APP_TITLE_EN}</span>
        </span>
      </span>
    </span>
  );
}

/** @deprecated 상단에서는 SansupWordmark. footer는 PlusTreeLogo 사용. */
export default function BrandLogo(props: { height?: number }) {
  return <PlusTreeLogo {...props} />;
}
