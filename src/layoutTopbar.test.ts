import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import { describe, expect, it } from "vitest";

const styles = readFileSync(resolve(__dirname, "./styles.css"), "utf8");
const landing = readFileSync(resolve(__dirname, "./landing.css"), "utf8");

describe("t317 topbar vs map overlap guards", () => {
  it("topbar does not flex-shrink under the map", () => {
    expect(styles).toMatch(/\.topbar\s*\{[^}]*flex:\s*0\s+0\s+auto/s);
  });
  it("landing.css no longer forces overflow-y hidden on .topbar", () => {
    expect(landing).not.toMatch(/\.topbar\s*\{[^}]*overflow-y:\s*hidden/s);
  });
  it("mobile topbar keeps overflow-y visible", () => {
    expect(styles).toMatch(/@media \(max-width: 720px\)[\s\S]*?\.topbar\s*\{[\s\S]*?overflow-y:\s*visible/);
  });
  it("app uses column flex so header height pushes body", () => {
    expect(styles).toMatch(/\.app\s*\{[^}]*flex-direction:\s*column/s);
    expect(styles).toMatch(/\.body\s*\{[^}]*flex:\s*1/s);
  });
});
