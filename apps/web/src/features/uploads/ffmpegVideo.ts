import { FFmpeg, FFFSType } from "@ffmpeg/ffmpeg";
import coreURL from "@ffmpeg/core?url";
import wasmURL from "@ffmpeg/core/wasm?url";
import type { VideoPreferences } from "../../videoPreferences";
import { twoPassArgs, twoPassKbps, type OutputFormat } from "./twoPass";

export async function ffmpegVideo(file: File, signal: AbortSignal, settings: VideoPreferences,
  progress: (text: string) => void, format: OutputFormat) {
  signal.throwIfAborted();
  const ff = new FFmpeg();
  const stop = () => ff.terminate();
  signal.addEventListener("abort", stop, { once: true });
  try {
    // A failed worker script download can leave the library's load promise pending.
    const loadTimeout = window.setTimeout(stop, 120_000);
    try {
      await ff.load({ coreURL, wasmURL });
    } finally {
      window.clearTimeout(loadTimeout);
    }
    await ff.createDir("/source");
    // WORKERFS reads the local file in chunks instead of copying the whole input into WASM memory.
    if (!await ff.mount(FFFSType.WORKERFS, { blobs: [{ name: "input", data: file }] }, "/source"))
      throw new Error("Không thể đọc video bằng FFmpeg.");
    progress("FFmpeg · Phân tích video");
    const { Input, BlobSource, ALL_FORMATS } = await import("mediabunny");
    const input = new Input({ formats: ALL_FORMATS, source: new BlobSource(file) });
    let seconds: number;
    let kbps: number;
    try {
      seconds = await input.computeDuration();
      kbps = twoPassKbps(settings, seconds, !!await input.getPrimaryAudioTrack());
    } finally {
      input.dispose();
    }
    const limit = settings.maxMB * 1_000_000;
    let stage = "";
    ff.on("progress", ({ progress: fraction }) => {
      // FFmpeg can emit the previous pass's final timestamp when the next pass starts.
      if (fraction >= 0 && fraction < 1) progress(stage + " · " + Math.floor(fraction * 100) + "%");
    });
    for (let attempt = 1; attempt <= 3 && kbps >= 50; attempt++) {
      for (const pass of [1, 2] as const) {
        signal.throwIfAborted();
        stage = "FFmpeg · Lần " + attempt + " · Pass " + pass + "/2";
        progress(stage);
        if (await ff.exec(twoPassArgs(settings, kbps, pass, format)))
          throw new Error(stage + " thất bại. Hãy thử chế độ Fast.");
        progress(stage + " · 100%");
      }
      const bytes = await ff.readFile("result." + format);
      if (typeof bytes === "string" || !bytes.byteLength) throw new Error("FFmpeg không xuất được video.");
      if (bytes.byteLength < limit) {
        return new Blob([bytes as Uint8Array<ArrayBuffer>], { type: format === "mov" ? "video/quicktime" : "video/" + format });
      }
      kbps -= Math.ceil((bytes.byteLength - limit * 0.96) * 8 / seconds / 1000);
    }
    throw new Error("Không thể nén xuống dưới " + settings.maxMB + " MB.");
  } catch (error) {
    signal.throwIfAborted();
    if (error instanceof Error) throw error;
    throw new Error("FFmpeg không xử lý được video. Hãy thử chế độ Fast.");
  } finally {
    signal.removeEventListener("abort", stop);
    stop();
  }
}
