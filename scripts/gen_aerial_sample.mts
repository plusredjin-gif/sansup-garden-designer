import { writeFileSync } from "node:fs";
import { buildAerialPrompt } from "../src/lib/aerialPrompt";
import { emptyGarden } from "../src/lib/newGarden";

const file = emptyGarden({ name: "샘플텃밭", purpose: "단위테스트용 가상 설계", northDeg: 10 });
file.meta.addressText = "이주소는프롬프트에들어가면안됨";
file.features = [
  { id: "1", kind: "boundary", geometry: { type: "Polygon", coordinates: [[[0, 0], [0.001, 0], [0.001, 0.001], [0, 0.001], [0, 0]]] }, props: { name: "대지경계", areaM2: 200, shape: { mode: "rectangle" } } },
  { id: "2", kind: "bed", geometry: { type: "Polygon", coordinates: [[[0, 0], [0.0002, 0], [0.0002, 0.0002], [0, 0.0002], [0, 0]]] }, props: { name: "키홀 가든", areaM2: 28, shape: { mode: "polygon" } } },
  { id: "3", kind: "plant", geometry: { type: "Point", coordinates: [0, 0] }, props: { label: "흰토끼풀", plantId: "x", role: "지피" } },
  { id: "4", kind: "path", geometry: { type: "LineString", coordinates: [[0, 0], [0.001, 0]] }, props: { name: "진입로", lengthM: 12, widthM: 1 } },
  { id: "5", kind: "house", geometry: { type: "Point", coordinates: [0, 0] }, props: { name: "작업채" } },
];
const r = buildAerialPrompt(file, { markAsTestSample: true, viewAngle: "45deg", style: "realistic" });
writeFileSync("/workspace/permaculture-garden/app/shots/t291_wordmark_aerial/SAMPLE_PROMPT_test_design.txt", r.prompt);
console.log(JSON.stringify({ ok: r.ok, elementCount: r.ok ? r.elementCount : 0, hasAddress: /이주소/.test(r.prompt) }));
