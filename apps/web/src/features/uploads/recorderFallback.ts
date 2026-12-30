import { initialBitrate, type VideoPreferences } from "../../videoPreferences";

function waitForVideo(video: HTMLVideoElement, event: "loadeddata" | "seeked", signal: AbortSignal) {
  return new Promise<void>((resolve, reject) => {
    function finish(error?: unknown) {
      video.removeEventListener(event, loaded);
      video.removeEventListener("error", failed);
      signal.removeEventListener("abort", aborted);
      if (error) reject(error);
      else resolve();
    }
    const loaded = () => finish();
    const failed = () => finish(new Error("Không đọc được video."));
    const aborted = () => finish(signal.reason);
    signal.throwIfAborted();
    video.addEventListener(event, loaded, { once: true });
    video.addEventListener("error", failed, { once: true });
    signal.addEventListener("abort", aborted, { once: true });
  });
}

function recordVideo(
  video: HTMLVideoElement, stream: MediaStream, draw: () => void, options: MediaRecorderOptions, signal: AbortSignal,
) {
  return new Promise<Blob>((resolve, reject) => {
    signal.throwIfAborted();
    const recorder = new MediaRecorder(stream, options);
    const chunks: Blob[] = [];
    let frame = 0;
    let finished = false;
    const timeout = window.setTimeout(() => finish(new Error("Video mất quá nhiều thời gian để xử lý.")), (video.duration + 25) * 1000);
    function render() {
      draw();
      frame = video.requestVideoFrameCallback(render);
    }
    function finish(error?: unknown) {
      if (finished) return;
      finished = true;
      window.clearTimeout(timeout);
      video.cancelVideoFrameCallback(frame);
      video.removeEventListener("ended", stop);
      signal.removeEventListener("abort", abort);
      video.pause();
      if (recorder.state !== "inactive") recorder.stop();
      if (error) reject(error);
      else resolve(new Blob(chunks, { type: recorder.mimeType.split(";")[0] }));
    }
    const stop = () => { if (recorder.state !== "inactive") recorder.stop(); };
    const abort = () => finish(signal.reason);
    recorder.ondataavailable = event => { if (event.data.size) chunks.push(event.data); };
    recorder.onstop = () => finish();
    recorder.onerror = () => finish(new Error("Không thể mã hóa video."));
    video.addEventListener("ended", stop, { once: true });
    signal.addEventListener("abort", abort, { once: true });
    try {
      render();
      recorder.start();
      void video.play().catch(finish);
    } catch (error) {
      finish(error);
    }
  });
}

export async function recordFallback(file: File, signal: AbortSignal, settings: VideoPreferences, format?: string) {
  const [width, height] = settings.resolution.split("x").map(Number);
  const maxBytes = settings.maxMB * 1_000_000;
  if (typeof MediaRecorder === "undefined" || typeof AudioContext === "undefined"
    || !HTMLCanvasElement.prototype.captureStream || !HTMLVideoElement.prototype.requestVideoFrameCallback) {
    throw new Error("Trình duyệt không hỗ trợ nén video.");
  }
  const mimeType = ["video/mp4;codecs=avc1.42E01E,mp4a.40.2", "video/webm;codecs=vp8,opus"]
    .find(type => (!format || type.startsWith("video/" + format + ";")) && MediaRecorder.isTypeSupported(type));
  if (!mimeType) throw new Error("Trình duyệt không hỗ trợ định dạng video đầu ra.");

  const video = document.createElement("video");
  video.playsInline = true;
  video.preload = "auto";
  const url = URL.createObjectURL(file);
  const canvas = document.createElement("canvas");
  canvas.width = width;
  canvas.height = height;
  let audio: AudioContext | undefined;
  let stream: MediaStream | undefined;
  try {
    const ready = waitForVideo(video, "loadeddata", AbortSignal.any([signal, AbortSignal.timeout(15_000)]));
    video.src = url;
    await ready;
    if (!Number.isFinite(video.duration) || video.duration <= 0 || !video.videoWidth || !video.videoHeight) {
      throw new Error("Không xác định được độ dài hoặc kích thước video.");
    }
    const context = canvas.getContext("2d", { alpha: false });
    if (!context) throw new Error("Không thể tạo khung hình video.");
    const scale = Math.min(width / video.videoWidth, height / video.videoHeight);
    const frameWidth = settings.preserveAspect ? video.videoWidth * scale : width;
    const frameHeight = settings.preserveAspect ? video.videoHeight * scale : height;
    const draw = () => {
      context.fillStyle = "black";
      context.fillRect(0, 0, width, height);
      context.drawImage(video, (width - frameWidth) / 2, (height - frameHeight) / 2, frameWidth, frameHeight);
    };

    audio = new AudioContext({ sampleRate: settings.sampleRate });
    const destination = audio.createMediaStreamDestination();
    audio.createMediaElementSource(video).connect(destination);
    stream = canvas.captureStream(settings.fps);
    for (const track of destination.stream.getAudioTracks()) stream.addTrack(track);
    void audio.resume().catch(() => {});

    let budget = initialBitrate(settings, video.duration);
    for (let attempt = 0; attempt < 3; attempt++) {
      const audioBitsPerSecond = settings.audioKbps * 1000;
      const videoBitsPerSecond = Math.max(50_000, budget);
      const result = await recordVideo(video, stream, draw, { mimeType, videoBitsPerSecond, audioBitsPerSecond }, signal);
      if (result.size > 0 && result.size < maxBytes) return result;
      budget = Math.floor(budget * Math.min(0.8, maxBytes / Math.max(1, result.size) * 0.85));
      if (attempt < 2) {
        const seeked = waitForVideo(video, "seeked", AbortSignal.any([signal, AbortSignal.timeout(15_000)]));
        video.currentTime = 0;
        await seeked;
      }
    }
    throw new Error(`Không thể nén video xuống dưới ${settings.maxMB} MB.`);
  } finally {
    stream?.getTracks().forEach(track => track.stop());
    video.pause();
    video.removeAttribute("src");
    video.load();
    if (audio) void audio.close().catch(() => {});
    URL.revokeObjectURL(url);
  }
}
