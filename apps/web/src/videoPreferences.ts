export const resolutions = ["640x360", "854x480", "1280x720", "1920x1080"];
export const frameRates = [24, 25, 30, 50, 60];
export const audioRates = [64, 80, 96, 128, 160, 192];
export const sampleRates = [44100, 48000];
export const encoderModes = { auto: "Auto", quality: "High Quality", fast: "Fast" };
export type EncoderMode = keyof typeof encoderModes;
export const videoDefaults = {
  mode: "auto" as EncoderMode,
  resolution: "640x360", fps: 25, auto: true, videoKbps: 900, audioKbps: 128,
  sampleRate: 44100, maxMB: 4, preserveAspect: true, hardware: false, always: false,
};
export type VideoPreferences = typeof videoDefaults;
export function matchesFrameRate(timestamps: number[], fps: number) {
  // Packets may arrive in decode order when the source uses B-frames.
  timestamps.sort((a, b) => a - b);
  return timestamps.length > 1 && timestamps.every((time, i) =>
    Math.abs((time - timestamps[0]) * fps - i) < 0.0001);
}
const key = "nexora:video:v1";

export function validateVideoSettings(input: VideoPreferences) {
  if (!Object.hasOwn(encoderModes, input.mode) || !resolutions.includes(input.resolution) || !frameRates.includes(input.fps) ||
      !audioRates.includes(input.audioKbps) || !sampleRates.includes(input.sampleRate) ||
      !Number.isInteger(input.maxMB) || input.maxMB < 1 || input.maxMB > 100 ||
      !Number.isInteger(input.videoKbps) || input.videoKbps < 50 || input.videoKbps > 20000 ||
      ![input.auto, input.preserveAspect, input.hardware, input.always].every(value => typeof value === "boolean")) {
    throw new Error("Invalid video settings");
  }
  return input;
}
export function readVideoSettings() {
  try {
    const saved = JSON.parse(localStorage.getItem(key) ?? "null");
    return validateVideoSettings({ mode: "auto", ...saved });
  } catch {
    return videoDefaults;
  }
}
export function saveVideoSettings(settings: VideoPreferences) {
  localStorage.setItem(key, JSON.stringify(validateVideoSettings(settings)));
}
export function initialBitrate(settings: VideoPreferences, seconds: number, hasAudio = true) {
  if (!Number.isFinite(seconds) || seconds <= 0) throw new Error("Không xác định được thời lượng video.");
  // Manual targets can use more of the budget. The encoder checks the actual file after each attempt.
  const fraction = settings.auto ? 0.95 : 0.98;
  const available = Math.floor(settings.maxMB * 8_000_000 * fraction / seconds) - (hasAudio ? settings.audioKbps * 1000 : 0);
  if (available < 50_000) throw new Error("Video quá dài. Tăng dung lượng đầu ra hoặc giảm bitrate âm thanh trong Settings.");
  return Math.min(available, settings.auto ? 8_000_000 : settings.videoKbps * 1000);
}
export function canUseWebCodecs() {
  return window.isSecureContext && typeof VideoEncoder !== "undefined" && typeof VideoDecoder !== "undefined";
}
