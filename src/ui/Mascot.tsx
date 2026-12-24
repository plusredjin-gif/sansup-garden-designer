import { publicUrl } from "../lib/publicUrl";
/** 산숲정원 기본 캐릭터「등산복 입은 주전자」(뮤즈, 2026-11-19). 생김새는 바꾸지 않음. public/mascot/*.webp */
export type MascotPose = "main" | "wave" | "best" | "good" | "point" | "flower" | "cheer" | "wink" | "help" | "empty";

const DEFAULT_ALT: Record<MascotPose, string> = {
  main: "등산복 입은 주전자가 손을 흔드는 모습",
  wave: "등산복 입은 주전자가 산에 가자며 손을 흔드는 모습",
  best: "등산복 입은 주전자가 양손을 들고 최고라고 하는 모습",
  good: "등산복 입은 주전자가 엄지를 올리며 윙크하는 모습",
  point: "등산복 입은 주전자가 저기요 하며 손가락으로 가리키는 모습",
  flower: "등산복 입은 주전자가 분홍 꽃을 들고 있는 모습",
  cheer: "등산복 입은 주전자가 힘내자고 응원하는 모습",
  wink: "등산복 입은 주전자가 윙크하며 브이 하는 모습",
  help: "등산복 입은 주전자가 괜찮다고 다정하게 손짓하는 모습",
  empty: "등산복 입은 주전자가 어디인지 둘러보는 모습",
};

export default function Mascot({ pose, size = 96, className = "", alt }: { pose: MascotPose; size?: number; className?: string; alt?: string }) {
  return (
    <img
      className={`mascot ${className}`}
      src={publicUrl(`mascot/${pose}.webp`)}
      width={size}
      height={size}
      alt={alt !== undefined ? alt : DEFAULT_ALT[pose]}
      loading="lazy"
      decoding="async"
      onError={(e) => { e.currentTarget.style.display = "none"; }}
    />
  );
}
