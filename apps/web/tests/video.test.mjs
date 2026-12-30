import assert from "node:assert/strict";
import { test } from "node:test";
import { fileSizeError, prepareDemoFile } from "../src/features/uploads/fileSize.ts";

test("Ad Demo compresses a 20 MB video before upload and preserves the exact filename", async () => {
  const input = { name: "TVC.MP4", size: 20_000_000 };
  const output = await prepareDemoFile(input, videoDefaults, async () => new Blob(["compressed"], { type: "video/mp4" }));
  assert.equal(output.name, input.name);
  assert.ok(output.size < 4_000_000);
  for (const file of [{ name: "clip.mp4", size: 999 }, { name: "banner.js", size: 6_000_000 }]) {
    assert.equal(await prepareDemoFile(file, videoDefaults, assert.fail), file);
  }
  await assert.rejects(prepareDemoFile(input, videoDefaults, async () => new Blob(["wrong"], { type: "video/webm" })));
  await assert.rejects(prepareDemoFile(input, videoDefaults, async () => new Blob([new Uint8Array(4_000_000)], { type: "video/mp4" })));
});
import { initialBitrate, matchesFrameRate, readVideoSettings, validateVideoSettings, videoDefaults } from "../src/videoPreferences.ts";

test("existing video preferences acquire Auto mode without losing manual bitrate", () => {
  const original = Object.getOwnPropertyDescriptor(globalThis, "localStorage");
  const saved = JSON.stringify({ ...videoDefaults, mode: undefined, auto: false, videoKbps: 1400 });
  Object.defineProperty(globalThis, "localStorage", { configurable: true, value: { getItem: () => saved } });
  try {
    assert.deepEqual(readVideoSettings(), { ...videoDefaults, mode: "auto", auto: false, videoKbps: 1400 });
  } finally {
    if (original) Object.defineProperty(globalThis, "localStorage", original);
    else delete globalThis.localStorage;
  }
});

test("preserve 25 fps only for uniform presentation timestamps", () => {
  assert.equal(matchesFrameRate([1, 1.08, 1.04, 1.12], 25), true);
  assert.equal(matchesFrameRate([0, 0.03, 0.08], 25), false);
  assert.equal(matchesFrameRate([0, 0.04, 0.04], 25), false);
  assert.equal(matchesFrameRate([0, 0.04, 0.08], 30), false);
});

test("video input must be strictly below 300 MB; other files retain their cap", () => {
  for (const name of ["clip.mp4", "clip.MOV", "clip.WEBM"]) {
    assert.equal(fileSizeError({ name, size: 299_999_999 }), null);
    assert.ok(fileSizeError({ name, size: 300_000_000 }));
  }
  assert.ok(fileSizeError({ name: "clip.mp4.js", size: 25 * 1024 * 1024 + 1 }));
});

test("automatic bitrate reserves audio and 5% overhead, manual bitrate respects size", () => {
  const auto = { ...videoDefaults, auto: true, audioKbps: 96 };
  assert.equal(initialBitrate(auto, 30), 917333);
  assert.equal(initialBitrate(auto, 30, false), 1013333);
  const manual = validateVideoSettings({ ...videoDefaults, auto: false, audioKbps: 80 });
  assert.equal(initialBitrate(manual, 31.56), 900000);
  assert.equal(initialBitrate(manual, 60), 442666);
  assert.throws(() => initialBitrate(manual, 600));
  assert.throws(() => initialBitrate(manual, NaN));
});

test("reject invalid persisted encoder options", () => {
  for (const change of [{ fps: 0 }, { resolution: "invalid" }, { maxMB: 0 }, { auto: "false" }, { sampleRate: 7 }]) {
    assert.throws(() => validateVideoSettings({ ...videoDefaults, ...change }));
  }
});

import { encodeWithMode, twoPassArgs, twoPassKbps } from "../src/features/uploads/twoPass.ts";

test("default 15s target reserves audio and stays below 4 decimal MB", () => {
  assert.equal(videoDefaults.mode, "auto");
  assert.equal(videoDefaults.auto, true);
  assert.equal(videoDefaults.audioKbps, 128);
  const kbps = twoPassKbps(videoDefaults, 15, true);
  assert.ok(kbps >= 1940 && kbps <= 1980);
  assert.equal(twoPassKbps(videoDefaults, 15, false), kbps + 128);
  assert.equal(twoPassKbps({ ...videoDefaults, auto: false }, 15, true), 900);
  assert.throws(() => twoPassKbps(videoDefaults, NaN, true));
  assert.throws(() => validateVideoSettings({ ...videoDefaults, mode: "unknown" }));
  const args = [1, 2].map(pass => twoPassArgs(videoDefaults, kbps, pass, "mp4"));
  for (const [i, a] of args.entries()) {
    assert.equal(a[a.indexOf("-pass") + 1], String(i + 1));
    assert.ok(a.includes("libx264") && a.includes("baseline") && a.includes(kbps + "k"));
  }
  assert.ok(args[0].includes("-an"));
  assert.ok(args[1].includes("aac"));
});

test("only Auto falls back, and cancellation never restarts compression", async () => {
  const fail = async () => { throw Error("encoder failed"); };
  const signal = new AbortController().signal;
  assert.equal(await encodeWithMode("auto", signal, fail, async () => "fast"), "fast");
  assert.equal(await encodeWithMode("fast", signal, assert.fail, async () => "fast"), "fast");
  assert.equal(await encodeWithMode("auto", signal, async () => "hq", assert.fail), "hq");
  await assert.rejects(encodeWithMode("quality", signal, fail, assert.fail), /encoder failed/);
  const controller = new AbortController();
  await assert.rejects(encodeWithMode("auto", controller.signal, () => { controller.abort(); return fail(); }, assert.fail), /abort/i);
});
