import { describe, expect, it, vi, afterEach } from "vitest";
import { buildAerialPrompt, copyTextToClipboard, copyClipboardItems } from "./aerialPrompt";
import { emptyGarden } from "./newGarden";
import type { GardenFeature, GardenFile } from "../types/garden";

function feat(partial: Omit<GardenFeature, "id"> & { id?: string }): GardenFeature {
  return { id: partial.id ?? crypto.randomUUID(), ...partial };
}

function withFeatures(features: GardenFeature[], meta: Partial<GardenFile["meta"]> = {}): GardenFile {
  const g = emptyGarden({ name: "테스트텃밭", ...meta });
  return { ...g, features };
}

describe("buildAerialPrompt", () => {
  it("빈 설계면 empty 안내만 (가짜 요소 없음)", () => {
    const r = buildAerialPrompt(emptyGarden({ name: "빈정원" }));
    expect(r.ok).toBe(false);
    if (r.ok) return;
    expect(r.reason).toBe("empty");
    expect(r.elementCount).toBe(0);
    expect(r.prompt).toMatch(/아직 도면에/);
    expect(r.prompt).toMatch(/가짜 정원 값은 넣지 않습니다/);
    // 안내 문구에 종류 이름은 나와도, 구체 설계 목록/면적은 없어야 함
    expect(r.prompt).not.toMatch(/도면에 있는 요소/);
    expect(r.prompt).not.toMatch(/약 \d+㎡/);
  });

  it("실제 요소·크기·식물만 반영하고 주소·좌표는 넣지 않음", () => {
    const file = withFeatures(
      [
        feat({
          kind: "boundary",
          geometry: { type: "Polygon", coordinates: [[[0, 0], [0.001, 0], [0.001, 0.001], [0, 0.001], [0, 0]]] },
          props: { name: "대지경계", areaM2: 120, shape: { mode: "rectangle" } },
        }),
        feat({
          kind: "bed",
          geometry: { type: "Polygon", coordinates: [[[0, 0], [0.0002, 0], [0.0002, 0.0002], [0, 0.0002], [0, 0]]] },
          props: { name: "허브 스파이럴", areaM2: 12, shape: { mode: "polygon" }, note: "허브 스파이럴 예시" },
        }),
        feat({
          kind: "plant",
          geometry: { type: "Point", coordinates: [127.1, 37.4] },
          props: { label: "토끼풀", plantId: "white-clover", role: "지피" },
        }),
        feat({
          kind: "house",
          geometry: { type: "Point", coordinates: [127.1, 37.4] },
          props: { name: "작업채" },
        }),
        feat({
          kind: "path",
          geometry: { type: "LineString", coordinates: [[0, 0], [0.001, 0]] },
          props: { name: "진입로", lengthM: 18, widthM: 1.2 },
        }),
      ],
      {
        addressText: "서울특별시 중구 태평로1가 31",
        purpose: "테스트 설계",
        northDeg: 15,
      },
    );
    // place still has center coords — must not appear in prompt
    file.place.center = { lon: 126.978, lat: 37.5665 };
    file.place.query = "서울특별시 중구 태평로1가 31";

    const r = buildAerialPrompt(file, { markAsTestSample: true });
    expect(r.ok).toBe(true);
    if (!r.ok) return;
    expect(r.prompt).toMatch(/테스트 설계 샘플/);
    expect(r.prompt).toMatch(/허브 스파이럴/);
    expect(r.prompt).toMatch(/토끼풀/);
    expect(r.prompt).toMatch(/대지경계/);
    expect(r.prompt).toMatch(/진입로/);
    expect(r.prompt).toMatch(/약 120㎡/);
    expect(r.prompt).toMatch(/45/);
    expect(r.prompt).toMatch(/북향 보정: 15/);
    // 없는 요소는 목록에 넣지 않음(금지 안내 문구의 '연못' 등과 구분)
    expect(r.prompt).not.toMatch(/· 연못/);
    expect(r.prompt).not.toMatch(/Zone 3/);
    // 주소·좌표 금지
    expect(r.prompt).not.toMatch(/태평로/);
    expect(r.prompt).not.toMatch(/126\.978/);
    expect(r.prompt).not.toMatch(/37\.5665/);
    expect(r.prompt).not.toMatch(/서울특별시/);
    // 토양통계 추정 금지 문구
    expect(r.prompt).toMatch(/토양통계/);
    // t295: 첫머리·첨부 필수·배치 보존
    const firstLine = r.prompt.split("\n")[0];
    expect(firstLine).toBe("첨부한 도면 이미지를 기준으로 조감도를 그려주세요.");
    expect(r.prompt).toMatch(/새 정원을 창작하지 마세요/);
    expect(r.prompt).toMatch(/최우선 근거/);
    expect(r.prompt).toMatch(/필수:.*평면 도면 PNG/);
    expect(r.prompt).toMatch(/이미지가 없으면 먼저 도면 첨부/);
    expect(r.prompt).not.toMatch(/가능하면/);
    expect(r.prompt).toMatch(/북향·좌우 반전 금지/);
    expect(r.prompt).toMatch(/도면에 실제로 배치된 요소만/);
    // 실제 설계 요소는 목록에 유지(금지 문구의 '나선·키홀'과 충돌하지 않음)
    expect(r.prompt).toMatch(/허브 스파이럴/);
    expect(r.prompt).toMatch(/작업채/);
  });

  it("첫문장이 첨부 도면 기준이며 배치 보존·첨부 전제를 명시", () => {
    const file = withFeatures(
      [
        feat({
          kind: "bed",
          geometry: { type: "Polygon", coordinates: [[[0, 0], [0.0002, 0], [0.0002, 0.0002], [0, 0.0002], [0, 0]]] },
          props: { name: "키홀 가든", areaM2: 10, shape: { mode: "polygon" }, note: "키홀 가든" },
        }),
        feat({
          kind: "path",
          geometry: { type: "LineString", coordinates: [[0, 0], [0.001, 0]] },
          props: { name: "메인길", lengthM: 8 },
        }),
      ],
      { name: "키홀정원" },
    );
    const r = buildAerialPrompt(file);
    expect(r.ok).toBe(true);
    if (!r.ok) return;
    expect(r.prompt.startsWith("첨부한 도면 이미지를 기준으로 조감도를 그려주세요.")).toBe(true);
    expect(r.prompt).toMatch(/텍스트는 설명 보조/);
    expect(r.prompt).toMatch(/임의로 채우지 말고/);
    expect(r.prompt).toMatch(/설계 경계 밖/);
    expect(r.prompt).toMatch(/라벨·치수·방위 표기를 물리 시설로 만들지/);
    expect(r.prompt).toMatch(/도면에 없는 나선·만다라·키홀/);
    // 실제 배치된 키홀·길은 요소 목록에 남김
    expect(r.prompt).toMatch(/키홀 가든/);
    expect(r.prompt).toMatch(/메인길/);
    expect(r.prompt).toMatch(/· 텃밭 \(1\)/);
    expect(r.prompt).toMatch(/· 길 \(1\)/);
  });

  it("없는 요소를 채우지 않음", () => {
    const file = withFeatures(
      [
        feat({
          kind: "pond",
          geometry: { type: "Polygon", coordinates: [[[0, 0], [0.0001, 0], [0.0001, 0.0001], [0, 0.0001], [0, 0]]] },
          props: { name: "작은못", areaM2: 4 },
        }),
      ],
      { name: "못만있는정원" },
    );
    const r = buildAerialPrompt(file);
    expect(r.ok).toBe(true);
    if (!r.ok) return;
    expect(r.prompt).toMatch(/작은못/);
    expect(r.prompt).toMatch(/· 연못 \(1\)/);
    expect(r.prompt).not.toMatch(/· 텃밭/);
    expect(r.prompt).not.toMatch(/· 나무/);
    expect(r.prompt).not.toMatch(/· 길 \(/);
  });
});

describe("copyTextToClipboard", () => {
  afterEach(() => {
    vi.unstubAllGlobals();
  });

  it("writeText resolve 후에만 ok", async () => {
    const writeText = vi.fn().mockResolvedValue(undefined);
    vi.stubGlobal("navigator", { clipboard: { writeText } });
    const r = await copyTextToClipboard("hello");
    expect(writeText).toHaveBeenCalledWith("hello");
    expect(r).toEqual({ ok: true });
  });

  it("실패 시 ok:false (성공 알림 금지용)", async () => {
    const writeText = vi.fn().mockRejectedValue(new Error("denied"));
    vi.stubGlobal("navigator", { clipboard: { writeText } });
    const r = await copyTextToClipboard("hello");
    expect(r.ok).toBe(false);
    if (r.ok) return;
    expect(r.error).toMatch(/denied/);
  });

  it("clipboard API 없으면 실패", async () => {
    vi.stubGlobal("navigator", {});
    const r = await copyTextToClipboard("hello");
    expect(r).toEqual({ ok: false, error: "clipboard_unavailable" });
  });
});

describe("copyClipboardItems", () => {
  afterEach(() => {
    vi.unstubAllGlobals();
  });

  it("텍스트+이미지를 ClipboardItem 한 항목으로 write (resolve 후 ok)", async () => {
    const write = vi.fn().mockResolvedValue(undefined);
    vi.stubGlobal("navigator", { clipboard: { write, writeText: vi.fn() } });
    vi.stubGlobal(
      "ClipboardItem",
      class {
        constructor(public items: Record<string, Blob | Promise<Blob>>) {}
      },
    );
    const png = new Blob([new Uint8Array([1, 2, 3])], { type: "image/png" });
    const r = await copyClipboardItems({ text: "hello", png });
    expect(r.ok).toBe(true);
    if (!r.ok) return;
    expect(r.modes).toEqual(["text", "image"]);
    expect(write).toHaveBeenCalledTimes(1);
    const arg = write.mock.calls[0][0];
    expect(Array.isArray(arg)).toBe(true);
    expect(arg[0].items["text/plain"]).toBeTruthy();
    expect(arg[0].items["image/png"]).toBeTruthy();
  });

  it("write 거부 시 ok:false", async () => {
    const write = vi.fn().mockRejectedValue(new Error("denied"));
    vi.stubGlobal("navigator", { clipboard: { write, writeText: vi.fn() } });
    vi.stubGlobal(
      "ClipboardItem",
      class {
        constructor(public items: Record<string, Blob | Promise<Blob>>) {}
      },
    );
    const r = await copyClipboardItems({
      text: "hello",
      png: new Blob([new Uint8Array([9])], { type: "image/png" }),
    });
    expect(r.ok).toBe(false);
  });
});
