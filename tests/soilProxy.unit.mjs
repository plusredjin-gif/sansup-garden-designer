import test from "node:test";
import assert from "node:assert/strict";
import { createServer } from "node:http";
import { spawn } from "node:child_process";
import { setTimeout as sleep } from "node:timers/promises";

const PORT = 8799;

test("soil-dev-proxy rejects bad STDG and missing key with distinct codes", async (t) => {
  const child = spawn(process.execPath, ["tools/soil-dev-proxy.mjs", String(PORT)], {
    cwd: new URL("..", import.meta.url).pathname,
    env: { ...process.env, SOIL_SERVICE_KEY: "" },
    stdio: ["ignore", "pipe", "pipe"],
  });
  t.after(() => { child.kill("SIGTERM"); });
  await sleep(400);
  const bad = await fetch(`http://127.0.0.1:${PORT}/api/soil?op=getSoilDrngGradSpecificInfo&STDG_CD=123`);
  assert.equal(bad.status, 400);
  const bj = await bad.json();
  assert.equal(bj.error, "BAD_REQUEST");

  const nokey = await fetch(`http://127.0.0.1:${PORT}/api/soil?op=getSoilDrngGradSpecificInfo&STDG_CD=5271033000`);
  assert.equal(nokey.status, 503);
  const nj = await nokey.json();
  assert.equal(nj.error, "NOT_CONFIGURED");

  const evil = await fetch(`http://127.0.0.1:${PORT}/api/soil?op=../etc/passwd&STDG_CD=5271033000`);
  assert.equal(evil.status, 400);
});
