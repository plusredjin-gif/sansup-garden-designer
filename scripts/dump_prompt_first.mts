import { writeFileSync } from "node:fs";
import { buildAerialPrompt } from "../src/lib/aerialPrompt";
import { emptyGarden } from "../src/lib/newGarden";

const file = emptyGarden({ name: "샘플", purpose: "검증", northDeg: 5 });
file.features = [
  { id: "1", kind: "boundary", geometry: { type: "Polygon", coordinates: [[[0,0],[0.001,0],[0.001,0.001],[0,0.001],[0,0]]] }, props: { name: "경계", areaM2: 100, shape: { mode: "rectangle" } } },
  { id: "2", kind: "bed", geometry: { type: "Polygon", coordinates: [[[0,0],[0.0002,0],[0.0002,0.0002],[0,0.0002],[0,0]]] }, props: { name: "키홀 가든", areaM2: 12, note: "키홀 가든" } },
];
const r = buildAerialPrompt(file);
if (!r.ok) throw new Error("expected ok");
const lines = r.prompt.split("\n").slice(0, 3);
writeFileSync("shots/local_t295_t299/PROMPT_FIRST3.txt", lines.join("\n") + "\n");
console.log(lines.join("\n"));
