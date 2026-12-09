import { Button } from "../../components/ui/Button";
import { Alert } from "../../components/ui/Alert";
import { LoadingScreen } from "../../components/ui/LoadingScreen";
import Dropzone, { type DropzoneFile } from "dropzone";
import { strToU8, zipSync } from "fflate";
import { useCallback, useEffect, useRef, useState } from "react";
import { Link } from "react-router";
import { Icon, WorkspaceLayout } from "../../components/workspace/WorkspaceLayout";
import { uploadStyles } from "./uploadStyles";
import uploadSuccessIcon from "./upload-success.png";
import { workspaceStyles } from "../../components/workspace/workspaceStyles";
import { useRecordUploadActivity } from "../upload-activity";
import type { UploadActivity } from "@yomedia-app/shared";

type LocalFile = { id: number; file: DropzoneFile };
type ImageResult = { base64: string } | { error: string };
const processingLabels = {
  images: "Đang chuyển ảnh sang Base64…",
  scripts: "Đang xử lý JavaScript…",
  videos: "Đang nén video…",
};
type ProcessingStage = keyof typeof processingLabels;
type EmbeddedScript = { id: number; name: string; source: string };
type ScriptBatch = {
  selection: LocalFile[];
  outputs: EmbeddedScript[];
  previews: { id: number; name: string; document: string }[];
  videos: { id: number; name: string; blob: Blob }[];
  videoErrors: { id: number; message: string }[];
  messages: { text: string; variant: "warning" | "error" }[];
};

const maxFileSizeMiB = 25;
const videoExtension = /\.(mp4|webm|mov)$/i;
const allowedExtensions = [".png", ".img", ".html", ".js", ".mp4", ".webm", ".mov"];
const formatLabel = allowedExtensions.join(", ");

function activityFileType(file: File): UploadActivity["fileTypes"][number] {
  if (videoExtension.test(file.name)) return "video";
  if (/\.js$/i.test(file.name)) return "javascript";
  if (/\.html$/i.test(file.name)) return "html";
  if (/\.(png|img)$/i.test(file.name)) return "image";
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

function ImagePreview({ file }: { file: File }) {
  const attachPreview = useCallback((image: HTMLImageElement | null) => {
    if (!image) return;
    const url = URL.createObjectURL(file.slice(0, file.size, "image/png"));
    image.src = url;
    return () => URL.revokeObjectURL(url);
  }, [file]);

  return <img ref={attachPreview} className={uploadStyles.uploadsThumbnail} alt="" loading="lazy" decoding="async"
    onError={event => { event.currentTarget.hidden = true; }} />;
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
      {extension === "JS" && <Button variant="ghost" className="uploads-view-code" aria-label={`Xem mã nguồn ${file.name}`}
        onClick={onView}>Xem mã JS</Button>}
    </div>
    <strong title={file.name}>{file.name}</strong>
    <span>{formatSize(file.size)}</span>
    <Button type="button" aria-label={`Bỏ chọn ${file.name}`} onClick={onRemove}>Bỏ chọn</Button>
  </li>;
}

function JavaScriptPreview({ file, onClose }: { file: File | EmbeddedScript; onClose: () => void }) {
  const dialog = useRef<HTMLDialogElement>(null);
  const [source, setSource] = useState<string>();
  const [failed, setFailed] = useState(false);

  useEffect(() => {
    const element = dialog.current;
    if (element && !element.open) element.showModal();
    if ("source" in file) return;
    let active = true;
    void file.text().then(text => {
      if (active) setSource(text);
    }, () => {
      if (active) setFailed(true);
    });
    return () => { active = false; };
  }, [file]);

  const embedded = "source" in file;
  const displayedSource = embedded ? file.source : source;

  return <dialog ref={dialog} className={uploadStyles.uploadsCodeDialog} aria-labelledby="uploads-code-title" onClose={onClose}>
    <header>
      <h2 id="uploads-code-title">{file.name}{embedded ? " · Đã xử lý" : ""}</h2>
      <form method="dialog"><Button type="submit">Đóng</Button></form>
    </header>
    {failed ? <p role="alert">Không đọc được file JavaScript.</p> :
      displayedSource === undefined ? <p role="status">Đang đọc file…</p> : <pre><code>{displayedSource}</code></pre>}
  </dialog>;
}

export function UploadWorkspace() {
  const recordActivity = useRecordUploadActivity();
  const [files, setFiles] = useState<LocalFile[]>([]);
  const [previewId, setPreviewId] = useState<number>();
  const [embeddedPreviewId, setEmbeddedPreviewId] = useState<number>();
  const previewFile = files.find(({ id }) => id === previewId)?.file;
  const [errors, setErrors] = useState<string[]>([]);
  const [processingFiles, setProcessingFiles] = useState(false);
  const [processingStage, setProcessingStage] = useState<ProcessingStage>();
  const converting = processingStage !== undefined;
  const [uploadSession, setUploadSession] = useState(0);
  const [results, setResults] = useState<Map<number, ImageResult>>(() => new Map());
  const [scriptBatch, setScriptBatch] = useState<ScriptBatch>();
  const dropArea = useRef<HTMLElement>(null);
  const picker = useRef<HTMLButtonElement>(null);
  const dropzone = useRef<Dropzone>(null);
  const nextFileId = useRef(0);
  const conversion = useRef<AbortController>(null);
  const images = files.filter(({ file }) => file.name.toLowerCase().endsWith(".png"));
  const scripts = files.filter(({ file }) => file.name.toLowerCase().endsWith(".js"));
  const htmlFiles = files.filter(({ file }) => file.name.toLowerCase().endsWith(".html"));
  const videos = files.filter(({ file }) => videoExtension.test(file.name));
  const canSubmit = images.length > 0 || scripts.length > 0 || videos.length > 0;
  const currentBatch = scriptBatch?.selection === files ? scriptBatch : undefined;
  const embeddedPreview = currentBatch?.outputs.find(({ id }) => id === embeddedPreviewId);
  const convertedImages = images.filter(({ id }) => results.has(id));
  const downloadable = convertedImages.flatMap(({ id, file }) => {
    const result = results.get(id);
    return result && "base64" in result ? [{ name: file.name, base64: result.base64 }] : [];
  });

  function downloadResults() {
    if (scripts.length > 0) {
      const outputs = currentBatch?.outputs ?? [];
      if (outputs.length === 1) {
        const [{ name, source }] = outputs;
        downloadFile(name, source, "text/javascript;charset=utf-8");
      } else if (outputs.length > 1) {
        const entries = Object.fromEntries(outputs.map(({ name, source }, index) => [
          `${index + 1}-${name.replace(/[\\/]/g, "_")}`, strToU8(source),
        ]));
        downloadFile("scripts-with-images.zip", zipSync(entries, { level: 0 }).slice().buffer, "application/zip");
      }
      if (outputs.length) recordActivity({ action: "download", status: "requested", fileTypes: ["javascript"],
        fileCount: outputs.length, output: outputs.length === 1 ? "javascript" : "zip" });
      return;
    }
    if (downloadable.length === 1) {
      const [{ name, base64 }] = downloadable;
      downloadFile(`${name}.base64.txt`, base64);
    } else if (downloadable.length > 1) {
      const content = downloadable.map(({ name, base64 }) => `${name}\n${base64}`).join("\n\n");
      downloadFile("images.base64.txt", content);
    }
    if (downloadable.length) recordActivity({ action: "download", status: "requested", fileTypes: ["image"],
      fileCount: downloadable.length, output: "base64" });
  }

  async function submitImages() {
    if (conversion.current) return;
    const controller = new AbortController();
    const startedAt = performance.now();
    const selection = { fileCount: files.length, fileTypes: [...new Set(files.map(({ file }) => activityFileType(file)))] };
    let status: "success" | "partial" | "failed" = "failed";
    conversion.current = controller;
    recordActivity({ ...selection, action: "process", status: "started" });
    setProcessingStage(images.length ? "images" : scripts.length ? "scripts" : "videos");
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

      const batch: ScriptBatch = { selection: files, outputs: [], previews: [], videos: [], videoErrors: [], messages: [] };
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
          if (htmlFiles.length && !duplicateScripts.has(file.name)) previewScripts.set(file.name, embedded.source);
          if (!embedded.references.length && !embedded.sdkReferences.length) {
            batch.messages.push({ text: `${file.name}: không tìm thấy đường dẫn ảnh khớp hoặc đường dẫn SDK cần thay.`, variant: "warning" });
            continue;
          }
          const lines = source.split(/\r\n|\n|\r/);
          for (const reference of embedded.references) {
            console.info("[JS image reference]", { script: file.name, ...reference, code: lines[reference.line - 1] });
          }
          for (const reference of embedded.sdkReferences) {
            console.info("[JS SDK reference]", { script: file.name, ...reference, code: lines[reference.line - 1] });
          }
          batch.outputs.push({ id, name: file.name, source: embedded.source });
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
        const { compressVideo } = await import("./compressVideo");
        for (const { id, file } of videos) {
          try {
            const blob = await compressVideo(file, controller.signal);
            const extension = blob.type === "video/mp4" ? "mp4" : "webm";
            batch.videos.push({ id, name: file.name.replace(videoExtension, `-640x360.${extension}`), blob });
            if (htmlFiles.length && !duplicateVideos.has(file.name)) {
              const base64 = await readBase64(blob, controller.signal);
              previewVideos.set(file.name, `data:${blob.type};base64,${base64}`);
            }
          } catch (error) {
            if (controller.signal.aborted) return;
            const message = error instanceof Error ? error.message : "Không thể nén video.";
            batch.videoErrors.push({ id, message: `${file.name}: ${message}` });
          }
        }
      }
      if (htmlFiles.length && (scripts.length || previewVideos.size)) {
        setProcessingStage("scripts");
        if (embedImages && previewVideos.size) {
          for (const [name, source] of previewScripts) {
            previewScripts.set(name, embedImages(source, new Map(), previewVideos).source);
          }
        }
        const { buildHtmlPreview } = await import("./buildHtmlPreview");
        for (const { id, file } of htmlFiles) {
          try {
            const source = await file.text();
            if (controller.signal.aborted) return;
            const preview = buildHtmlPreview(source, previewScripts, scripts.length === 1, { images: encodedImages, videos: previewVideos });
            if (preview.matched || (scripts.length === 0 && preview.mediaMatched)) {
              batch.previews.push({ id, name: file.name, document: preview.document });
            } else {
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
      const hasOutput = imageSuccesses + batch.outputs.length + batch.videos.length + batch.previews.length > 0;
      const hasIssues = imageSuccesses < images.length || batch.outputs.length < scripts.length ||
        batch.videos.length < videos.length || batch.previews.length < htmlFiles.length || batch.messages.length > 0;
      status = hasOutput ? (hasIssues ? "partial" : "success") : "failed";
      setResults(nextResults);
      setScriptBatch(batch);
    } catch {
      if (!controller.signal.aborted) setErrors(current => [...current, "Không thể xử lý các file đã chọn."]);
    } finally {
      recordActivity({ ...selection, action: "process", status: controller.signal.aborted ? "cancelled" : status,
        durationMs: Math.round(performance.now() - startedAt) });
      if (conversion.current === controller) {
        conversion.current = null;
        setProcessingStage(undefined);
      }
    }
  }

  function cancelUploads() {
    conversion.current?.abort();
    conversion.current = null;
    dropzone.current?.removeAllFiles(true);
    setProcessingStage(undefined);
    setProcessingFiles(false);
    setFiles([]);
    setPreviewId(undefined);
    setEmbeddedPreviewId(undefined);
    setErrors([]);
    setResults(new Map());
    setScriptBatch(undefined);
    setUploadSession(session => session + 1);
  }

  useEffect(() => {
    if (!dropArea.current || !picker.current) return;
    let active = true;
    const instance = new Dropzone(dropArea.current, {
      url: "/uploads",
      autoQueue: false,
      autoProcessQueue: false,
      clickable: picker.current,
      disablePreviews: true,
      createImageThumbnails: false,
      acceptedFiles: allowedExtensions.join(","),
      maxFilesize: maxFileSizeMiB,
      dictInvalidFileType: `Chỉ hỗ trợ ${formatLabel}.`,
      dictFileTooBig: `File vượt quá ${maxFileSizeMiB} MiB.`,
      accept(file, done) {
        if (!active) return;
        if (file.size === 0) {
          done("File phải có nội dung.");
          return;
        }
        const entry = { id: nextFileId.current++, file };
        setFiles(current => [...current, entry]);
        recordActivity({ action: "add", status: "accepted", fileCount: 1, fileTypes: [activityFileType(file)] });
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
      const reason = file.size === 0 ? "empty" : file.size > maxFileSizeMiB * 1024 * 1024 ? "too_large"
        : !allowedExtensions.includes(extension) ? "unsupported" : "invalid";
      recordActivity({ action: "add", status: "rejected", fileCount: 1, fileTypes: [activityFileType(file)], reason });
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
  }, [uploadSession, recordActivity]);

  return <WorkspaceLayout
    home="/uploads"
    navigation={closeMenu => <nav aria-label="Ch?c n?ng">
      <Link className="active" to="/uploads" aria-current="page" onClick={closeMenu}><Icon name="project" /><span>Upload file</span></Link>
      <Link to="/reports" onClick={closeMenu}><Icon name="report" /><span>Hoạt động</span></Link>
    </nav>}
    toolbar={<div className={workspaceStyles.wsSettingsBreadcrumb}><span>Workspace</span><span>/</span>Upload file</div>}
  >
    <main className={`${workspaceStyles.wsContent} ${uploadStyles.uploadsPage}`}>
    {processingStage && <LoadingScreen title="Đang xử lý file" message={processingLabels[processingStage]} onCancel={cancelUploads} />}
    <header className={uploadStyles.uploadsHeader}>
      <div>
        <h1>Upload file</h1>
        <p>Thử chọn hoặc kéo thả file để xem tiến trình mô phỏng trên trình duyệt.</p>
      </div>
    </header>

    <section ref={dropArea} className={uploadStyles.uploadsDrop} aria-label="Thêm file">
      <div className={uploadStyles.uploadsPrompt} hidden={files.length > 0}>
      <span className={`${uploadStyles.uploadsIcon} ${processingFiles ? " is-processing" : ""}`} aria-hidden="true">
        {processingFiles ? <span className={uploadStyles.uploadsSpinner} /> : "↑"}
      </span>
      <h2>Kéo thả file vào đây</h2>
      <p id="uploads-formats">{formatLabel} · Tối đa {maxFileSizeMiB} MiB mỗi file</p>
      <Button ref={picker} variant="primary" className={uploadStyles.uploadsPicker} aria-describedby="uploads-formats" onClick={() => setErrors([])}>Chọn file</Button>
      </div>
      <p role="status" className={uploadStyles.uploadsProcessing}>{processingFiles ? "Đang kiểm tra file…" : ""}</p>
      {errors.length > 0 && <div className={uploadStyles.uploadsError} role="alert">
        <p>Không thể thêm {errors.length} file.</p>
        <ul>{errors.map((message, index) => <li key={index}>{message}</li>)}</ul>
      </div>}
      {files.length > 0 && <ul className={uploadStyles.uploadsPreviews} aria-label="File đã chọn">
        {files.map(({ id, file }) => <FilePreview key={id} file={file} onView={() => setPreviewId(id)} onRemove={() => {
            dropzone.current?.removeFile(file);
            setFiles(current => current.filter(entry => entry.id !== id));
        }} />)}
      </ul>}
    </section>
    {previewFile && <JavaScriptPreview key={previewId} file={previewFile} onClose={() => setPreviewId(undefined)} />}
    {embeddedPreview && <JavaScriptPreview key={`embedded-${embeddedPreview.id}`} file={embeddedPreview}
      onClose={() => setEmbeddedPreviewId(undefined)} />}
    {files.length > 0 && <div className={uploadStyles.uploadsSubmit}>
      <Button variant="primary" disabled={converting || processingFiles || !canSubmit}
        onClick={() => void submitImages()}>{converting ? "Đang chuyển đổi…" : "Xử lý file"}</Button>
      <Button type="button" className="uploads-cancel" onClick={cancelUploads}>Hủy</Button>
      <Button type="button" className="uploads-download" disabled={converting || (scripts.length > 0 ? !currentBatch?.outputs.length : downloadable.length === 0)}
        onClick={downloadResults}>Tải kết quả</Button>
      <Link to="/reports">Xem lịch sử</Link>
      {!canSubmit && <span>Chọn ảnh PNG, file JS hoặc video để xử lý.</span>}
    </div>}
    {currentBatch && (scripts.length > 0 || currentBatch.messages.length > 0) && <section className={uploadStyles.uploadsResults} aria-label="Kết quả xử lý JS">
      {currentBatch.outputs.length > 0 && <Alert title={`Đã cập nhật ${currentBatch.outputs.length} file JS.`} />}
      {currentBatch.outputs.length > 0 && <ul>
        {currentBatch.outputs.map(({ id, name }) => <li key={id}>
          <Button type="button" onClick={() => setEmbeddedPreviewId(id)}>Xem JS đã xử lý · {name}</Button>
        </li>)}
      </ul>}
      {currentBatch.messages.map(({ text, variant }, index) => <Alert key={index} variant={variant} className="mt-2">{text}</Alert>)}
    </section>}
    {convertedImages.length > 0 && <section className={uploadStyles.uploadsResults} aria-labelledby="uploads-results-title">
      <h2 id="uploads-results-title">Kết quả Base64</h2>
      {convertedImages.map(({ id, file }) => {
        const result = results.get(id);
        if (!result) return null;
        return <details key={id}>
          <summary>{file.name}</summary>
          {"base64" in result
            ? <textarea readOnly rows={4} aria-label={`Base64 của ${file.name}`} value={result.base64}
                onFocus={event => event.currentTarget.select()} />
            : <p role="alert">{result.error}</p>}
        </details>;
      })}
    </section>}
    {currentBatch && currentBatch.previews.length > 0 && <section className={uploadStyles.uploadsResults} aria-labelledby="uploads-html-preview-title">
      <h2 id="uploads-html-preview-title">Xem trước HTML và JavaScript</h2>
      {currentBatch.previews.map(({ id, name, document }) => <iframe key={id} title={`Xem trước ${name}`}
        className={uploadStyles.uploadsHtmlPreview} sandbox="allow-scripts" referrerPolicy="no-referrer" srcDoc={document} />)}
    </section>}
    {currentBatch && videos.length > 0 && <section className={uploadStyles.uploadsResults} aria-labelledby="uploads-video-results-title">
      <h2 id="uploads-video-results-title">Kết quả nén video</h2>
      <ul>{currentBatch.videos.map(({ id, name, blob }) => <li key={id}>
        <Button onClick={() => {
          downloadFile(name, blob, blob.type);
          recordActivity({ action: "download", status: "requested", fileCount: 1, fileTypes: ["video"], output: "video" });
        }}>
          Tải {name} · {formatSize(blob.size)}
        </Button>
      </li>)}</ul>
      {currentBatch.videoErrors.map(({ id, message }) => <Alert key={id} variant="error" className="mt-2">{message}</Alert>)}
    </section>}
    </main>
  </WorkspaceLayout>;
}
