import assert from "node:assert/strict";
import { test } from "node:test";
import { fileSizeError } from "../src/features/uploads/fileSize.ts";
import { initialBitrate, matchesFrameRate, validateVideoSettings, videoDefaults } from "../src/videoPreferences.ts";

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
  const manual = validateVideoSettings(videoDefaults);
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
