import { encoderModes, canUseWebCodecs, readVideoSettings } from "../../videoPreferences";
import { PageHeading } from "../../components/workspace/PageHeading";
import { Button } from "../../components/ui/Button";
import { Alert } from "../../components/ui/Alert";
import { NotificationPopup } from "../../components/ui/NotificationPopup";
import { LoadingScreen } from "../../components/ui/LoadingScreen";
import Dropzone, { type DropzoneFile } from "dropzone";
import { diffLines } from "diff";
import { useCallback, useEffect, useEffectEvent, useMemo, useRef, useState } from "react";
import { Link } from "react-router";
import { uploadStyles } from "./uploadStyles";
import { prepareDemoFile, fileSizeError, otherLimitMiB, videoExtension, videoLimitMB } from "./fileSize";
import { imageExtension } from "./localAssetName";
import uploadSuccessIcon from "./upload-success.png";
import { bannerDownload, bannerFiles, bannerZip } from "./bannerDownload";
import { useAuth } from "@clerk/react";
import { enqueueBanner, LocalSyncStatus } from "../banner-review";
import { useRecordUploadActivity } from "../upload-activity";
import type { UploadActivity } from "@yomedia-app/shared";

type LocalFile = { id: number; file: DropzoneFile };
type ImageResult = { base64: string } | { error: string };
const processingLabels = {
  images: "Đang chuyển ảnh sang Base64…",
  scripts: "Đang xử lý JavaScript…",
  videos: "Đang xử lý video…",
};
type ProcessingStage = keyof typeof processingLabels;

const processingNotifications = {
  success: { title: "Đã xử lý xong các file đã chọn", variant: "info" },
  partial: { title: "Một số file chưa xử lý thành công", variant: "warning" },
  failed: { title: "Không thể xử lý các file đã chọn", variant: "error" },
} as const;
type ProcessedSource = { id: number; name: string; source: string; originalSource: string };
type ProcessedVideo = { id: number; name: string; blob: Blob };
type ScriptBatch = {
  selection: LocalFile[];
  outputs: ProcessedSource[];
  unchangedScripts: { name: string; source: string }[];
  previews: (ProcessedSource & { previewDocument: string })[];
  videos: ProcessedVideo[];
  videoErrors: { id: number; message: string }[];
  messages: { text: string; variant: "warning" | "error" }[];
  imageSummary?: { succeeded: number; failed: number; missing?: string[]; extra?: string[] };
};

const allowedExtensions = [".png", ".img", ".html", ".js", ".mp4", ".webm", ".mov"];
const formatLabel = allowedExtensions.join(", ");

function activityFileType(file: File): UploadActivity["fileTypes"][number] {
  if (videoExtension.test(file.name)) return "video";
  if (/\.js$/i.test(file.name)) return "javascript";
  if (/\.html$/i.test(file.name)) return "html";
  if (imageExtension.test(file.name)) return "image";
  return "other";
}

async function compressImage(file: File, signal: AbortSignal): Promise<Blob> {
  signal.throwIfAborted();
  const bitmap = await createImageBitmap(file);
  const canvas = document.createElement("canvas");
  try {
    signal.throwIfAborted();
    canvas.width = bitmap.width;
    canvas.height = bitmap.height;
    const context = canvas.getContext("2d");
    if (!context) throw new Error("Không thể xử lý ảnh.");
    context.drawImage(bitmap, 0, 0);
    const compressed = await new Promise<Blob>((resolve, reject) => {
      canvas.toBlob(blob => {
        if (blob?.type === "image/webp") resolve(blob);
        else reject(new Error("Trình duyệt không thể mã hóa ảnh WebP."));
      }, "image/webp", 0.8);
    });
    signal.throwIfAborted();
    return compressed;
  } finally {
    bitmap.close();
    canvas.width = 0;
    canvas.height = 0;
  }
}

function readBase64(file: Blob, signal: AbortSignal): Promise<string> {
  return new Promise((resolve, reject) => {
    signal.throwIfAborted();
    const reader = new FileReader();
    const abort = () => reader.abort();
    reader.onload = () => {
      const result = reader.result;
      if (typeof result !== "string" || !result.includes(",")) {
        reject(new Error("Không đọc được ảnh."));
        return;
      }
      resolve(result.slice(result.indexOf(",") + 1));
    };
    reader.onerror = () => reject(reader.error);
    reader.onabort = () => reject(new Error("Đã hủy đọc ảnh."));
    reader.onloadend = () => signal.removeEventListener("abort", abort);
    signal.addEventListener("abort", abort, { once: true });
    reader.readAsDataURL(file);
  });
}

function downloadFile(filename: string, content: BlobPart, type = "text/plain;charset=utf-8") {
  const url = URL.createObjectURL(new Blob([content], { type }));
  const link = document.createElement("a");
  link.href = url;
  link.download = filename;
  link.click();
  window.setTimeout(() => URL.revokeObjectURL(url), 1000);
}

function formatSize(bytes: number) {
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KiB`;
  return `${(bytes / (1024 * 1024)).toFixed(1)} MiB`;
}

function ImagePreview({ file, fullSize = false, onError }: { file: File; fullSize?: boolean; onError?: () => void }) {
  const attachPreview = useCallback((image: HTMLImageElement | null) => {
    if (!image) return;
    const url = URL.createObjectURL(file.slice(0, file.size, "image/png"));
    image.src = url;
    return () => URL.revokeObjectURL(url);
  }, [file]);

  return <img ref={attachPreview} className={fullSize ? "mx-auto mt-3 max-h-[75vh] max-w-full object-contain" : uploadStyles.uploadsThumbnail}
    alt={fullSize ? file.name : ""} loading={fullSize ? "eager" : "lazy"} decoding="async"
    onError={event => { event.currentTarget.hidden = true; onError?.(); }} />;
}

function FilePreview({ file, onRemove, onView }: { file: DropzoneFile; onRemove: () => void; onView: () => void }) {
  const [progress, setProgress] = useState(0);

  useEffect(() => {
    const steps = Math.round(Math.min(60, Math.max(6, file.size / 100_000)));
    const interval = 100;
    const startedAt = performance.now();
    const timer = window.setInterval(() => {
      const step = Math.floor((performance.now() - startedAt) / interval);
      const percent = Math.min(100, step / steps * 100);
      setProgress(percent);
      if (percent === 100) window.clearInterval(timer);
    }, interval);
    return () => window.clearInterval(timer);
  }, [file.size]);

  const extension = file.name.split(".").pop()?.toUpperCase();
  return <li className={uploadStyles.uploadsPreview}>
    <div className={`${uploadStyles.uploadsPreviewImage} ${progress === 100 ? " is-complete" : ""}`}>
      <span className={uploadStyles.uploadsPreviewExtension} aria-hidden="true">{extension}</span>
      {extension === "PNG" && <ImagePreview file={file} />}
      <progress aria-label={`Tiến trình mô phỏng của ${file.name}`} aria-hidden={progress === 100} value={progress} max={100} />
      {progress === 100 && <img className={uploadStyles.uploadsFileReady} src={uploadSuccessIcon} alt="Đã thêm" />}
      {extension === "PNG" && <Button type="button" variant="ghost" className="uploads-view-code z-[2] cursor-zoom-in"
        aria-label={`Xem ảnh ${file.name}`} onDoubleClick={onView}
        onClick={event => { if (event.detail === 0) onView(); }} />}
      {(extension === "JS" || extension === "HTML") && <Button type="button" variant="ghost" className="uploads-view-code"
        aria-label={`Xem mã nguồn ${file.name}`} onClick={onView}>Xem mã {extension}</Button>}
    </div>
    <strong title={file.name}>{file.name}</strong>
    <span>{formatSize(file.size)}</span>
    <Button type="button" aria-label={`Bỏ chọn ${file.name}`} onClick={onRemove}>Bỏ chọn</Button>
  </li>;
}

function ProcessedCode({ originalSource, source }: ProcessedSource) {
  const changes = useMemo(() => diffLines(originalSource, source, {
    stripTrailingCr: true,
    timeout: 250,
  }), [originalSource, source]);
  const hasChanges = changes?.some(change => change.added);

  return <>
    {hasChanges && <p className="mt-3 mb-0 text-sm text-[color:var(--ws-text)]">Dòng thêm hoặc chỉnh sửa được tô xanh.</p>}
    {!changes && <p role="status">Không thể đánh dấu thay đổi trong file này.</p>}
    <pre><code>{changes
      ? changes.map((change, index) => change.removed ? null : change.added
        ? <mark key={index} className="box-decoration-clone bg-[#14532d] text-[#dcfce7]">{change.value}</mark>
        : change.value)
      : source}</code></pre>
  </>;
}

function FilePreviewDialog({ file, onClose }: { file: File | ProcessedSource | ProcessedVideo; onClose: () => void }) {
  const dialog = useRef<HTMLDialogElement>(null);
  const [source, setSource] = useState<string>();
  const [failed, setFailed] = useState(false);
  const isImage = file instanceof File && /\.png$/i.test(file.name);
  const video = "blob" in file ? file.blob : undefined;
  const attachVideo = useCallback((element: HTMLVideoElement | null) => {
    if (!element || !video) return;
    const url = URL.createObjectURL(video);
    element.src = url;
    return () => URL.revokeObjectURL(url);
  }, [video]);

  useEffect(() => {
    const element = dialog.current;
    if (element && !element.open) element.showModal();
    if (!(file instanceof File) || isImage) return;
    let active = true;
    void file.text().then(text => {
      if (active) setSource(text);
    }, () => {
      if (active) setFailed(true);
    });
    return () => { active = false; };
  }, [file, isImage]);

  const embedded = "source" in file;

  return <dialog ref={dialog} className={uploadStyles.uploadsCodeDialog} aria-labelledby="uploads-code-title" onClose={onClose}>
    <header>
      <h2 id="uploads-code-title">{file.name}{embedded || video ? " · Đã xử lý" : ""}</h2>
      <form method="dialog"><Button type="submit">Đóng</Button></form>
    </header>
    {failed ? <p role="alert">Không đọc được file {file.name}.</p> :
      video ? <video ref={attachVideo} controls playsInline preload="metadata"
        className="mx-auto mt-3 block max-h-[65vh] max-w-full" onError={() => setFailed(true)} /> :
      isImage && file instanceof File ? <ImagePreview file={file} fullSize onError={() => setFailed(true)} /> :
      embedded ? <ProcessedCode {...file} /> :
      source === undefined ? <p role="status">Đang đọc file…</p> : <pre><code>{source}</code></pre>}
  </dialog>;
}

export { fileSizeError };

export function prepareAdDemoUpload(file: File, signal: AbortSignal, settings: ReturnType<typeof readVideoSettings>,
  progress: (label: string) => void) {
  return prepareDemoFile(file, settings, async format => {
    progress("Đang nén video…");
    const { compressVideo } = await import("./compressVideo");
    return compressVideo(file, signal, settings, label => progress("Đang nén · " + label), format);
  });
}

export function UploadWorkspace() {
  const recordActivity = useRecordUploadActivity();
  const { userId } = useAuth();
  const [queueError, setQueueError] = useState("");
  const recordFileSelection = useEffectEvent(recordActivity);
  const [files, setFiles] = useState<LocalFile[]>([]);
  const [previewId, setPreviewId] = useState<number>();
  const [embeddedPreviewId, setEmbeddedPreviewId] = useState<number>();
  const previewFile = files.find(({ id }) => id === previewId)?.file;
  const [errors, setErrors] = useState<string[]>([]);
  const [processingFiles, setProcessingFiles] = useState(false);
  const [processingStage, setProcessingStage] = useState<ProcessingStage>();
  const [videoProgress, setVideoProgress] = useState("");
  const [videoSettings] = useState(readVideoSettings);
  const [notification, setNotification] = useState<keyof typeof processingNotifications>();
  const [downloadFailed, setDownloadFailed] = useState(false);
  const [downloading, setDownloading] = useState(false);
  const converting = processingStage !== undefined;
  const [uploadSession, setUploadSession] = useState(0);
  const [results, setResults] = useState<Map<number, ImageResult>>(() => new Map());
  const [scriptBatch, setScriptBatch] = useState<ScriptBatch>();
  const dropArea = useRef<HTMLElement>(null);
  const picker = useRef<HTMLButtonElement>(null);
  const dropzone = useRef<Dropzone>(null);
  const nextFileId = useRef(0);
  const conversion = useRef<AbortController>(null);
  const images = files.filter(({ file }) => imageExtension.test(file.name));
  const scripts = files.filter(({ file }) => file.name.toLowerCase().endsWith(".js"));
  const htmlFiles = files.filter(({ file }) => file.name.toLowerCase().endsWith(".html"));
  const videos = files.filter(({ file }) => videoExtension.test(file.name));
  const canSubmit = images.length > 0 || scripts.length > 0 || htmlFiles.length > 0 || videos.length > 0;
  const currentBatch = scriptBatch?.selection === files ? scriptBatch : undefined;
  const imageSummary = currentBatch?.imageSummary;
  const embeddedPreview = currentBatch?.previews.find(({ id }) => id === embeddedPreviewId)
    ?? currentBatch?.outputs.find(({ id }) => id === embeddedPreviewId)
    ?? currentBatch?.videos.find(({ id }) => id === embeddedPreviewId);
  const imageErrors = images.flatMap(({ id, file }) => {
    const result = results.get(id);
    return result && "error" in result ? [{ id, name: file.name, error: result.error }] : [];
  });
  const download = useMemo(() => currentBatch && bannerDownload(currentBatch), [currentBatch]);
  const count = download ? download.sources.length + download.videos.length : 0;

  async function downloadAll() {
    if (!download || !count || downloading) return;
    setDownloadFailed(false);
    setDownloading(true);
    try {
      if (count === 1) {
        const [video] = download.videos;
        downloadFile(video.name, video.blob, video.blob.type);
        recordActivity({ action: "download", status: "requested", fileTypes: ["video"], fileCount: 1, output: "video" });
        return;
      }
      const archive = await bannerZip(download);
      downloadFile("ket-qua-xu-ly.zip", archive.slice().buffer, "application/zip");
      const fileTypes: UploadActivity["fileTypes"] = [];
      if (download.sources.length) fileTypes.push("html", "javascript");
      if (download.videos.length) fileTypes.push("video");
      recordActivity({ action: "download", status: "requested", fileTypes, fileCount: count, output: "zip" });
    } catch {
      setDownloadFailed(true);
    } finally {
      setDownloading(false);
    }
  }
  async function submitImages() {
    if (conversion.current) return;
    const controller = new AbortController();
    const startedAt = performance.now();
    const selection = { fileCount: files.length, fileTypes: [...new Set(files.map(({ file }) => activityFileType(file)))] };
    let status: keyof typeof processingNotifications = "failed";
    setNotification(undefined);
    conversion.current = controller;
    recordActivity({ ...selection, action: "process", status: "started" });
    setProcessingStage(images.length ? "images" : scripts.length || htmlFiles.length ? "scripts" : "videos");
    try {
      const nextResults = new Map<number, ImageResult>();
      for (const { id, file } of images) {
        try {
          const compressed = await compressImage(file, controller.signal);
          const base64 = await readBase64(compressed, controller.signal);
          if (controller.signal.aborted) return;
          nextResults.set(id, { base64 });
          console.info("[Base64]", { file: file.name, bytes: base64.length, size: formatSize(base64.length) });
        } catch {
          if (controller.signal.aborted) return;
          nextResults.set(id, { error: "Không thể nén ảnh sang WebP hoặc mã hóa Base64." });
        }
      }
      const encodedImages = new Map<string, string>();
      const duplicateNames = new Set<string>();
      for (const { id, file } of images) {
        const result = nextResults.get(id);
        if (!result || !("base64" in result)) continue;
        if (encodedImages.has(file.name)) duplicateNames.add(file.name);
        encodedImages.set(file.name, `data:image/webp;base64,${result.base64}`);
      }
      for (const name of duplicateNames) encodedImages.delete(name);

      const batch: ScriptBatch = {
        selection: files, outputs: [], unchangedScripts: [], previews: [], videos: [], videoErrors: [], messages: [],
      };
      const referencedImages = new Set<string>();
      let scannedSources = 0;
      const previewScripts = new Map<string, string>();
      const duplicateScripts = new Set<string>();
      const scriptNames = new Set<string>();
      for (const { file } of scripts) {
        if (scriptNames.has(file.name)) duplicateScripts.add(file.name);
        scriptNames.add(file.name);
      }
      if (scripts.length) {
        for (const name of duplicateNames) {
          batch.messages.push({ text: `${name}: có nhiều ảnh trùng tên.`, variant: "warning" });
        }
      }
      if (scripts.length) setProcessingStage("scripts");
      const embedImages = scripts.length ? (await import("./embedImages")).embedImages : undefined;
      if (controller.signal.aborted) return;
      for (const { id, file } of scripts) {
        try {
          const source = await file.text();
          if (controller.signal.aborted || !embedImages) return;
          const embedded = embedImages(source, encodedImages);
          for (const name of embedded.imageNames) referencedImages.add(name);
          scannedSources++;
          if (htmlFiles.length && !duplicateScripts.has(file.name)) previewScripts.set(file.name, embedded.source);
          if (embedded.source === source) {
            batch.unchangedScripts.push({ name: file.name, source });
            continue;
          }
          const lines = source.split(/\r\n|\n|\r/);
          for (const reference of embedded.references) {
            console.info("[JS image reference]", { script: file.name, ...reference, code: lines[reference.line - 1] });
          }
          for (const reference of embedded.sdkReferences) {
            console.info("[JS SDK reference]", { script: file.name, ...reference, code: lines[reference.line - 1] });
          }
          batch.outputs.push({ id, name: file.name, source: embedded.source, originalSource: source });
        } catch {
          if (controller.signal.aborted) return;
          batch.messages.push({ text: `${file.name}: không thể đọc hoặc phân tích mã JavaScript.`, variant: "error" });
        }
      }
      const previewVideos = new Map<string, string>();
      if (videos.length) {
        const names = new Set<string>();
        const duplicateVideos = new Set<string>();
        for (const { file } of videos) {
          if (names.has(file.name)) duplicateVideos.add(file.name);
          names.add(file.name);
        }
        setProcessingStage("videos");
        for (const { id, file } of videos) {
          try {
            let blob: Blob = file;
            let name = file.name;
            if (videoSettings.always || file.size >= videoSettings.maxMB * 1_000_000) {
              setVideoProgress(file.name);
              const { compressVideo } = await import("./compressVideo");
              blob = await compressVideo(file, controller.signal, videoSettings,
                label => setVideoProgress(`${file.name} · ${label}`));
              const extension = blob.type === "video/mp4" ? "mp4" : "webm";
              name = scripts.length && file.name === "tvc.mp4"
                ? `tvc.${extension}`
                : file.name.replace(videoExtension, `-${videoSettings.resolution}.${extension}`);
              if (embedImages && file.name === "tvc.mp4" && extension === "webm" && !duplicateVideos.has(file.name)) {
                const renamed = new Map([[file.name, name]]);
                for (const script of batch.outputs) {
                  script.source = embedImages(script.source, new Map(), renamed).source;
                }
              }
            }
            batch.videos.push({ id, name, blob });
            if (htmlFiles.length && !duplicateVideos.has(file.name)) {
              const base64 = await readBase64(blob, controller.signal);
              const extension = file.name.match(videoExtension)?.[1].toLowerCase();
              const type = blob.type || `video/${extension === "mov" ? "quicktime" : extension}`;
              previewVideos.set(file.name, `data:${type};base64,${base64}`);
            }
          } catch (error) {
            if (controller.signal.aborted) return;
            const message = error instanceof Error ? error.message : "Không thể xử lý video.";
            batch.videoErrors.push({ id, message: `${file.name}: ${message}` });
          }
        }
      }
      if (htmlFiles.length) {
        setProcessingStage("scripts");
        if (embedImages && previewVideos.size) {
          for (const [name, source] of previewScripts) {
            previewScripts.set(name, embedImages(source, new Map(), previewVideos).source);
          }
        }
        const { buildHtmlOutput, buildHtmlPreview } = await import("./buildHtmlPreview");
        for (const { id, file } of htmlFiles) {
          try {
            const source = await file.text();
            if (controller.signal.aborted) return;
            const preview = buildHtmlPreview(source, previewScripts, scripts.length === 1, { images: encodedImages, videos: previewVideos });
            batch.previews.push({
              id, name: file.name, source: buildHtmlOutput(source), originalSource: source, previewDocument: preview.document,
            });
            for (const name of preview.imageNames) referencedImages.add(name);
            scannedSources++;
            if (preview.matched === 0 && scripts.length > 0) {
              batch.messages.push({ text: `${file.name}: không ghép được với file JS đã chọn.`, variant: "warning" });
            }
          } catch {
            if (controller.signal.aborted) return;
            batch.messages.push({ text: `${file.name}: không thể tạo bản xem trước HTML.`, variant: "error" });
          }
        }
      }
      if (controller.signal.aborted) return;
      const imageSuccesses = [...nextResults.values()].filter(result => "base64" in result).length;
      const sourceCount = scripts.length + htmlFiles.length;
      if (images.length || sourceCount) {
        batch.imageSummary = { succeeded: imageSuccesses, failed: images.length - imageSuccesses };
        if (sourceCount > 0 && scannedSources === sourceCount) {
          const selectedNames = new Set(images.map(({ file }) => file.name));
          batch.imageSummary.missing = [...referencedImages].filter(name => !selectedNames.has(name));
          batch.imageSummary.extra = images.flatMap(({ file }) => referencedImages.has(file.name) ? [] : [file.name]);
        }
      }
      const hasSuccess = imageSuccesses + scannedSources + batch.videos.length > 0;
      const hasIssues = imageSuccesses < images.length || scannedSources < sourceCount ||
        batch.videos.length < videos.length || batch.videoErrors.length > 0 || batch.messages.length > 0 ||
        Boolean(batch.imageSummary?.missing?.length);
      status = hasSuccess ? (hasIssues ? "partial" : "success") : "failed";
      setResults(nextResults);
      setScriptBatch(batch);
      setQueueError("");
      const plan = bannerDownload(batch);
      if (userId && plan.sources.length) {
        setQueueError(await enqueueBanner(userId, bannerFiles(plan)));
      }
    } catch {
      status = "failed";
    } finally {
      recordActivity({ ...selection, action: "process", status: controller.signal.aborted ? "cancelled" : status,
        durationMs: Math.round(performance.now() - startedAt) });
      if (conversion.current === controller) {
        conversion.current = null;
        setProcessingStage(undefined);
        if (!controller.signal.aborted) setNotification(status);
      }
    }
  }

  function cancelUploads() {
    conversion.current?.abort();
    conversion.current = null;
    dropzone.current?.removeAllFiles(true);
    setProcessingStage(undefined);
    setNotification(undefined);
    setProcessingFiles(false);
    setFiles([]);
    setPreviewId(undefined);
    setEmbeddedPreviewId(undefined);
    setErrors([]);
    setResults(new Map());
    setScriptBatch(undefined);
    setQueueError("");
    setUploadSession(session => session + 1);
  }

  useEffect(() => {
    if (!converting) return;
    function warn(event: BeforeUnloadEvent) {
      event.preventDefault();
      event.returnValue = true;
    }
    window.addEventListener("beforeunload", warn);
    return () => window.removeEventListener("beforeunload", warn);
  }, [converting]);

  useEffect(() => {
    if (!dropArea.current || !picker.current) return;
    let active = true;
    const instance = new Dropzone(dropArea.current, {
      url: "/banner",
      autoQueue: false,
      autoProcessQueue: false,
      clickable: picker.current,
      disablePreviews: true,
      createImageThumbnails: false,
      acceptedFiles: allowedExtensions.join(","),
      // Dropzone's single size cap runs before accept. Apply per-format limits below.
      maxFilesize: 0,
      dictInvalidFileType: `Chỉ hỗ trợ ${formatLabel}.`,
      accept(file, done) {
        if (!active) return;
        if (file.size === 0) {
          done("File phải có nội dung.");
          return;
        }
        const sizeError = fileSizeError(file);
        if (sizeError) {
          done(sizeError);
          return;
        }
        const entry = { id: nextFileId.current++, file };
        setFiles(current => [...current, entry]);
        recordFileSelection({ action: "add", status: "accepted", fileCount: 1, fileTypes: [activityFileType(file)] });
        done();
      },
    });
    instance.on("drop", () => {
      setErrors([]);
      setProcessingFiles(true);
    });
    instance.on("addedfile", () => { if (active) setProcessingFiles(true); });
    instance.on("addedfiles", () => { if (active) setProcessingFiles(false); });
    instance.on("error", (file: DropzoneFile, message: string) => {
      if (!active) return;
      const extension = file.name.slice(file.name.lastIndexOf(".")).toLowerCase();
      const reason = file.size === 0 ? "empty" : fileSizeError(file) ? "too_large"
        : !allowedExtensions.includes(extension) ? "unsupported" : "invalid";
      recordFileSelection({ action: "add", status: "rejected", fileCount: 1, fileTypes: [activityFileType(file)], reason });
      setNotification(undefined);
      setErrors(current => [...current, `${file.name} — ${message}`]);
      instance.removeFile(file);
    });
    dropzone.current = instance;
    return () => {
      active = false;
      conversion.current?.abort();
      dropzone.current = null;
      instance.destroy();
    };
  }, [uploadSession]);

  return <div className={uploadStyles.uploadsPage}>
    {errors.length > 0 ? (
      <NotificationPopup variant="error" title={`Không thể thêm ${errors.length} file.`} onClose={() => setErrors([])}>
        <ul className="m-0 max-h-[50vh] list-disc overflow-auto pl-4">
          {errors.map((message, index) => <li key={index}>{message}</li>)}
        </ul>
      </NotificationPopup>
    ) : notification && <NotificationPopup {...processingNotifications[notification]} onClose={() => setNotification(undefined)} />}
    {processingStage && <LoadingScreen title="Đang xử lý file" message={processingStage === "videos" && videoProgress ? videoProgress : processingLabels[processingStage]} onCancel={cancelUploads} />}
    <PageHeading title="Banner File" description="Sau khi xử lý, HTML, JS và video sẽ tự động gửi cho Admin duyệt." />
    <LocalSyncStatus />
    {queueError && <Alert variant="warning" title={queueError} />}

    <section ref={dropArea} className={uploadStyles.uploadsDrop} aria-label="Thêm file">
      <button ref={picker} type="button" className={uploadStyles.uploadsPicker}
        aria-label="Chọn file" aria-describedby="uploads-formats" onClick={() => setErrors([])} />
      <div className={uploadStyles.uploadsPrompt} hidden={files.length > 0}>
      <span className={`${uploadStyles.uploadsIcon} ${processingFiles ? " is-processing" : ""}`} aria-hidden="true">
        {processingFiles ? <span className={uploadStyles.uploadsSpinner} /> : "↑"}
      </span>
      <h2>Kéo thả hoặc bấm để chọn file</h2>
      <p id="uploads-formats">{formatLabel}<br />Video dưới {videoLimitMB} MB · File khác tối đa {otherLimitMiB} MiB</p>
      </div>
      <p role="status" className={uploadStyles.uploadsProcessing}>{processingFiles ? "Đang kiểm tra file…" : ""}</p>
      {files.length > 0 && <ul className={uploadStyles.uploadsPreviews} aria-label="File đã chọn">
        {files.map(({ id, file }) => <FilePreview key={id} file={file} onView={() => setPreviewId(id)} onRemove={() => {
            dropzone.current?.removeFile(file);
            setFiles(current => current.filter(entry => entry.id !== id));
        }} />)}
      </ul>}
    </section>
    {videos.length > 0 && <div className="my-4 space-y-2">
      <p>{encoderModes[videoSettings.mode]} · {videoSettings.resolution} · {videoSettings.fps} FPS · {videoSettings.auto ? "Auto bitrate" : videoSettings.videoKbps + " kbps"} · {videoSettings.always ? "Nén mọi video" : "Nén từ " + videoSettings.maxMB + " MB"}</p>
      {videoSettings.mode !== "quality" && !canUseWebCodecs() && <Alert variant="warning" title="Chế độ tương thích">
        Dùng HTTPS hoặc localhost trên trình duyệt hỗ trợ WebCodecs để xuất MP4 với FPS cố định.
      </Alert>}
    </div>}
    {previewFile && <FilePreviewDialog key={previewId} file={previewFile} onClose={() => setPreviewId(undefined)} />}
    {embeddedPreview && <FilePreviewDialog key={`embedded-${embeddedPreview.id}`} file={embeddedPreview}
      onClose={() => setEmbeddedPreviewId(undefined)} />}
    {files.length > 0 && <div className={uploadStyles.uploadsSubmit}>
      <Button variant="primary" disabled={converting || processingFiles || !canSubmit}
        onClick={() => void submitImages()}>{converting ? "Đang chuyển đổi…" : "Xử lý file"}</Button>
      <Button type="button" className="uploads-cancel" onClick={cancelUploads}>Hủy</Button>
      <Button type="button" className="uploads-download" disabled={converting || downloading || !count}
        onClick={() => void downloadAll()}>{downloading ? "Đang tạo file…" : "Download"}</Button>
      <Link to="/reports">Xem lịch sử</Link>
      {!canSubmit && <span>Chọn ảnh, file HTML, file JS hoặc video để xử lý.</span>}
    </div>}
    {download && !converting && !download.sources.length && (scripts.length > 0 || htmlFiles.length > 0 || !count) &&
      <Alert title={count ? "Chỉ tải video. Chọn một cặp HTML và JS để tải kèm banner." : "Chọn một cặp HTML và JS hoặc video để tải kết quả."} />}
    {downloadFailed && <Alert variant="error" title="Không thể tải một số file. Vui lòng thử lại." />}
    {currentBatch && <section className={`${uploadStyles.uploadsResults} empty:hidden`} aria-label="Kết quả xử lý file">
      {imageSummary && <Alert title="Kết quả xử lý ảnh" variant={imageSummary.failed || imageSummary.missing?.length ? "warning" : "info"}>
        <ul className="m-0 list-none space-y-1 p-0">
          <li>Chuyển đổi thành công: {imageSummary.succeeded}</li>
          <li>Ảnh thiếu: {imageSummary.missing?.length ?? "Chưa xác định"}
            {imageSummary.missing?.length ? ` · ${imageSummary.missing.join(", ")}` : ""}</li>
          <li>Ảnh dư: {imageSummary.extra?.length ?? "Chưa xác định"}
            {imageSummary.extra?.length ? ` · ${imageSummary.extra.join(", ")}` : ""}</li>
          <li>Ảnh xử lý lỗi: {imageSummary.failed}</li>
        </ul>
      </Alert>}
      {currentBatch.outputs.length > 0 && <Alert title={`Đã cập nhật ${currentBatch.outputs.length} file JS.`} />}
      {currentBatch.unchangedScripts.length > 0 && <Alert title={`${currentBatch.unchangedScripts.length} file JS không cần chỉnh sửa.`}>
        {currentBatch.unchangedScripts.map(file => file.name).join(", ")}
      </Alert>}
      {currentBatch.previews.length > 0 && <Alert title={`Đã xử lý ${currentBatch.previews.length} file HTML.`} />}
      {currentBatch.messages.map(({ text, variant }, index) => <Alert key={index} variant={variant}>{text}</Alert>)}
      {imageErrors.map(({ id, name, error }) => <Alert key={id} variant="error">{name}: {error}</Alert>)}
      {currentBatch.videoErrors.map(({ id, message }) => <Alert key={id} variant="error">{message}</Alert>)}
      {(currentBatch.outputs.length > 0 || currentBatch.previews.length > 0 || currentBatch.videos.length > 0) && <ul className="space-y-2">
        {currentBatch.outputs.map(({ id, name }) => <li key={id}>
          <Button type="button" onClick={() => setEmbeddedPreviewId(id)}>Xem JS đã xử lý · {name}</Button>
        </li>)}
        {currentBatch.previews.map(({ id, name }) => <li key={id}>
          <Button type="button" onClick={() => setEmbeddedPreviewId(id)}>Xem HTML đã xử lý · {name}</Button>
        </li>)}
        {currentBatch.videos.map(({ id, name }) => <li key={id}>
        <Button type="button" onClick={() => setEmbeddedPreviewId(id)}>Xem video đã xử lý · {name}</Button>
        </li>)}
      </ul>}
      {currentBatch.previews.map(({ id, name, previewDocument }) => <iframe key={id} title={`Xem trước ${name}`}
        className={uploadStyles.uploadsHtmlPreview} sandbox="allow-scripts" referrerPolicy="no-referrer" srcDoc={previewDocument} />)}
    </section>}
  </div>;
}
