import type { EncoderMode, VideoPreferences } from "../../videoPreferences";

export type OutputFormat = "mp4" | "mov" | "webm";

export async function encodeWithMode<T>(mode: EncoderMode, signal: AbortSignal,
  quality: () => Promise<T>, fast: () => Promise<T>) {
  signal.throwIfAborted();
  if (mode !== "fast") {
    try { return await quality(); }
    catch (error) {
      signal.throwIfAborted();
      if (mode === "quality") throw error;
    }
  }
  return fast();
}

export function twoPassKbps(settings: VideoPreferences, seconds: number, audio: boolean) {
  // Reserve 2% for muxing, audio padding and rate-control variance.
  const available = Math.floor(settings.maxMB * 8000 * 0.98 / seconds) - (audio ? settings.audioKbps : 0);
  if (!Number.isFinite(available) || available < 50)
    throw new Error("Thời lượng video không hợp lệ hoặc vượt giới hạn dung lượng.");
  return Math.min(available, settings.auto ? 20000 : settings.videoKbps);
}

export function twoPassArgs(s: VideoPreferences, kbps: number, pass: 1 | 2, format: OutputFormat) {
  const size = s.resolution.replace("x", ":");
  const fit = s.preserveAspect ? ":force_original_aspect_ratio=decrease,pad=" + size + ":(ow-iw)/2:(oh-ih)/2" : "";
  const webm = format === "webm";
  return [
    "-hide_banner", "-i", "/source/input", "-map", "0:v:0",
    "-vf", "fps=" + s.fps + ",scale=" + size + fit + ",setsar=1", "-pix_fmt", "yuv420p",
    ...(webm ? ["-c:v", "libvpx-vp9", "-cpu-used", "4"] :
      ["-c:v", "libx264", "-preset", "medium", "-profile:v", "baseline", "-g", "250", "-sc_threshold", "40"]),
    "-threads", "1", "-b:v", kbps + "k", "-pass", String(pass), "-passlogfile", "stats",
    ...(pass === 1 ? ["-an", "-f", "null", "-"] : [
      "-map", "0:a:0?", "-c:a", webm ? "libopus" : "aac", "-ac", "2",
      "-ar", webm ? "48000" : String(s.sampleRate), "-b:a", s.audioKbps + "k",
      ...(webm ? [] : ["-movflags", "+faststart"]), "result." + format,
    ]),
  ];
}
