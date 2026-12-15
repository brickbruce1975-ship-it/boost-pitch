import assert from "node:assert/strict";
import test from "node:test";
import { chromium } from "playwright";

const baseUrl = process.env.BOOST_PITCH_URL || "http://127.0.0.1:8080/";
const DEG = 180 / Math.PI;

async function withProbe(run) {
  const browser = await chromium.launch({ headless: true, args: ["--no-sandbox", "--disable-dev-shm-usage"] });
  const page = await browser.newPage({ viewport: { width: 1280, height: 800 } });
  try {
    await page.goto(`${baseUrl}?qa=${Date.now()}`, { waitUntil: "domcontentloaded" });
    await page.waitForFunction(() => typeof window.__controlsTest?.stepFor === "function", { timeout: 30000 });
    return await run(page);
  } finally {
    await browser.close();
  }
}

// Real keyboard path: drive holding W, press Space, keep W held in the air.
const AIR_SCENARIOS = () => {
  const t = window.__controlsTest;
  const takeoff = () => {
    t.resetForQa();
    t.setKeys(["KeyW"]);
    t.stepFor(1.0);
    t.setKeys(["KeyW", "Space"]);
    t.stepFor(1 / 60);
    t.setKeys(["KeyW"]);
    t.stepFor(0.05);
  };
  const r = {};
  takeoff();
  t.stepFor(0.2);
  r.heldPitch = t.getQaState().pitch;

  takeoff();
  t.setKeys(["KeyW", "ShiftLeft"]);
  let maxY = 0;
  for (let i = 0; i < 60; i++) {
    t.stepFor(1 / 120);
    maxY = Math.max(maxY, t.getQaState().pos.y);
  }
  r.boostMaxY = maxY;

  takeoff();
  t.setKeys([]);
  t.stepFor(0.03);
  t.setKeys(["KeyW"]);
  t.stepFor(0.15);
  r.retapPitch = t.getQaState().pitch;

  takeoff();
  t.setKeys(["KeyS"]);
  t.stepFor(0.15);
  r.reversePitch = t.getQaState().pitch;

  takeoff();
  const v0 = t.getQaState().vel;
  t.setKeys(["KeyW", "Space"]);
  t.stepFor(1 / 120);
  const v1 = t.getQaState().vel;
  r.dodgeForwardGain = Math.hypot(v1.x, v1.z) - Math.hypot(v0.x, v0.z);

  t.setKeys([]);
  return r;
};

test("throttle held from takeoff does not pitch the car in the air", async () => {
  const r = await withProbe((page) => page.evaluate(AIR_SCENARIOS));
  assert.ok(Math.abs(r.heldPitch * DEG) < 1, `held W pitched ${(r.heldPitch * DEG).toFixed(1)}° (was ~48° before the guard)`);
  assert.ok(r.boostMaxY < 6, `W+boost through a jump rose to ${r.boostMaxY.toFixed(2)} m (was ~15 m before the guard)`);
});

test("intentional air pitch and dodges still work", async () => {
  const r = await withProbe((page) => page.evaluate(AIR_SCENARIOS));
  assert.ok(r.retapPitch * DEG > 10, `re-pressed W should pitch nose up, got ${(r.retapPitch * DEG).toFixed(1)}°`);
  assert.ok(r.reversePitch * DEG < -10, `S in the air should pitch nose down, got ${(r.reversePitch * DEG).toFixed(1)}°`);
  assert.ok(r.dodgeForwardGain > 5, `W + second jump should stay a forward dodge, forward gain ${r.dodgeForwardGain.toFixed(2)}`);
});
