import { encodeWithMode, type OutputFormat } from "./twoPass";
import { canUseWebCodecs, initialBitrate, matchesFrameRate, type VideoPreferences } from "../../videoPreferences";

export async function compressVideo(file: File, signal: AbortSignal, settings: VideoPreferences,
  progress: (label: string) => void, format?: OutputFormat) {
  return encodeWithMode(settings.mode, signal, async () => {
    progress("Đang tải FFmpeg…");
    const { ffmpegVideo } = await import("./ffmpegVideo");
    return ffmpegVideo(file, signal, settings, progress, format ?? "mp4");
  }, () => {
    if (settings.mode === "auto") progress("FFmpeg không khả dụng · Chuyển sang Fast");
    return fastVideo(file, signal, settings, progress, format);
  });
}

async function fastVideo(file: File, signal: AbortSignal, settings: VideoPreferences,
  progress: (label: string) => void, format?: OutputFormat) {
  signal.throwIfAborted();
  if (!canUseWebCodecs()) {
    progress("MediaRecorder · Chế độ tương thích");
    const { recordFallback } = await import("./recorderFallback");
    signal.throwIfAborted();
    return recordFallback(file, signal, settings, format);
  }

  const { ALL_FORMATS, BlobSource, BufferTarget, canEncodeAudio, Conversion, EncodedPacketSink, Input, Mp4OutputFormat, MovOutputFormat, WebMOutputFormat, Output, Quality } =
    await import("mediabunny");
  signal.throwIfAborted();
  const webm = format === "webm";
  const mime = webm ? "video/webm" : format === "mov" ? "video/quicktime" : "video/mp4";
  const input = new Input({ formats: ALL_FORMATS, source: new BlobSource(file) });
  const [width, height] = settings.resolution.split("x").map(Number);
  const maxBytes = settings.maxMB * 1_000_000;
  try {
    const video = await input.getPrimaryVideoTrack();
    if (!video) throw new Error("Không tìm thấy hình ảnh trong video.");
    const audio = await input.getPrimaryAudioTrack();
    const audioOptions = {
      sampleRate: webm ? 48000 : settings.sampleRate, numberOfChannels: 2,
      quality: new Quality({ bitrate: settings.audioKbps * 1000 }),
    };
    if (audio && !webm && !await canEncodeAudio("aac", audioOptions)) {
      const { registerAacEncoder } = await import("@mediabunny/aac-encoder");
      registerAacEncoder();
    }
    const duration = await input.computeDuration();
    let bitrate = initialBitrate(settings, duration, !!audio);
    const timestamps: number[] = [];
    const packets = new EncodedPacketSink(video);
    for await (const packet of packets.packets(undefined, undefined, { metadataOnly: true })) {
      signal.throwIfAborted();
      if (Math.abs(packet.duration * settings.fps - 1) > 0.0001) {
        timestamps.length = 0;
        break;
      }
      timestamps.push(packet.timestamp);
    }
    const preserveTiming = matchesFrameRate(timestamps, settings.fps);
    for (let attempt = 1; attempt <= 3; attempt++) {
      signal.throwIfAborted();
      const target = new BufferTarget();
      const container = webm ? new WebMOutputFormat() : format === "mov"
        ? new MovOutputFormat({ fastStart: "in-memory" }) : new Mp4OutputFormat({ fastStart: "in-memory" });
      const output = new Output({ format: container, target });
      const job = await Conversion.init({
        input, output, tracks: "primary",
        video: {
          width, height, fit: settings.preserveAspect ? "contain" : "fill",
          codec: webm ? "vp8" : "avc", frameRate: preserveTiming ? undefined : settings.fps,
          keyFrameInterval: 4, quality: new Quality({ bitrate }),
          hardwareAcceleration: settings.hardware ? "no-preference" : "prefer-software",
          forceTranscode: true,
        },
        audio: { codec: webm ? "opus" : "aac", ...audioOptions, forceTranscode: true },
      });
      if (!job.isValid || job.discardedTracks.some(({ track }) => track === video || track === audio)) {
        await job.cancel();
        throw new Error("Trình duyệt không hỗ trợ chuyển đổi video này sang " + (webm ? "VP8/Opus" : "H.264/AAC") + ". Hãy thử Chrome hoặc Edge mới nhất.");
      }
      job.onProgress = fraction => {
        if (!signal.aborted) progress(`Mediabunny · Lần ${attempt} · ${Math.round(fraction * 100)}%`);
      };
      const cancel = () => { void job.cancel().catch(() => {}); };
      signal.addEventListener("abort", cancel, { once: true });
      try {
        if (signal.aborted) cancel();
        signal.throwIfAborted();
        await job.execute();
        signal.throwIfAborted();
      } finally {
        signal.removeEventListener("abort", cancel);
      }
      const buffer = target.buffer;
      if (!buffer?.byteLength) throw new Error("Không tạo được file video.");
      if (buffer.byteLength < maxBytes) return new Blob([buffer], { type: mime });
      const excess = (buffer.byteLength - maxBytes * 0.93) * 8 / duration;
      bitrate = Math.floor(Math.min(bitrate * 0.9, bitrate - excess));
      if (bitrate < 50_000) break;
    }
    throw new Error(`Không thể nén xuống dưới ${settings.maxMB} MB. Hãy tăng giới hạn trong Settings.`);
  } finally {
    input.dispose();
  }
}
