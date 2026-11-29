import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import { describe, expect, it } from "vitest";

describe("HelpModal source invariants", () => {
  const src = readFileSync(resolve("src/ui/HelpModal.tsx"), "utf8");
  it("links verified public titles and opens in new tab safely", () => {
    expect(src).toContain("https://cafe.naver.com/changeplanet");
    expect(src).toContain("숲과정원");
    expect(src).toContain("https://sandbox.plustree.net/");
    expect(src).toContain("더하기나무 AR 샌드박스");
    expect(src).toContain("https://auction.plustree.net/");
    expect(src).toContain("경기·강원 경매·공매");
    expect(src).toContain('rel="noopener noreferrer"');
    expect(src).toContain('target="_blank"');
  });
  it("denies SSO / sync and does not promise live support", () => {
    expect(src).toMatch(/자동으로 연동되지 않습니다|자동 연동.*하지 않습니다/);
    expect(src).toMatch(/데이터 동기화/);
    expect(src).toContain("보장하지 않습니다");
    // must not claim positive integration
    expect(src).not.toMatch(/자동으로 연동됩니다|SSO로 로그인|데이터를 동기화합니다|실시간 지원합니다/);
  });
  it("covers core help topics", () => {
    for (const k of ["핵심 조작", "저장 방식", "인쇄", "프롬프트", "도움과 관련 서비스", "게스트", "Drive"]) {
      expect(src).toContain(k);
    }
  });
});

describe("TopMenu help affordance", () => {
  const src = readFileSync(resolve("src/ui/TopMenu.tsx"), "utf8");
  it("exposes accessible help control", () => {
    expect(src).toContain("CircleHelp");
    expect(src).toContain('label="도움말"');
    expect(src).toContain("on.help");
  });
});
