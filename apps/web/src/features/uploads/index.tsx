import { Button } from "../../components/ui/Button";
import { Alert } from "../../components/ui/Alert";
import Dropzone, { type DropzoneFile } from "dropzone";
import { strToU8, zipSync } from "fflate";
import { useCallback, useEffect, useRef, useState } from "react";
import { Link } from "react-router";
import { Icon, WorkspaceLayout } from "../../components/workspace/WorkspaceLayout";
import { uploadStyles } from "./uploadStyles";
import { workspaceStyles } from "../../components/workspace/workspaceStyles";
import { useRecordUploadActivity } from "../upload-activity";
import type { UploadActivity } from "@yomedia-app/shared";

type LocalFile = { id: number; file: DropzoneFile };
type ImageResult = { base64: string } | { error: string };
type EmbeddedScript = { id: number; name: string; source: string };
type ScriptBatch = {
  selection: LocalFile[];
  outputs: EmbeddedScript[];
  messages: { text: string; variant: "warning" | "error" }[];
};

const maxFileSizeMiB = 25;
const allowedExtensions = [".png", ".img", ".html", ".js"];
const formatLabel = allowedExtensions.join(", ");

function activityFileType(file: File): UploadActivity["fileTypes"][number] {
  if (/\.(mp4|webm|mov)$/i.test(file.name)) return "video";
  if (/\.js$/i.test(file.name)) return "javascript";
  if (/\.html$/i.test(file.name)) return "html";
  if (/\.(png|img)$/i.test(file.name)) return "image";
  return "other";
}

function readBase64(file: File, signal: AbortSignal): Promise<string> {
  return new Promise((resolve, reject) => {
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
      {progress === 100 && <span className={uploadStyles.uploadsFileReady} role="img" aria-label="Đã thêm">
        <span className={uploadStyles.uploadsReadyCheck} aria-hidden="true" />
      </span>}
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
  const [converting, setConverting] = useState(false);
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
    setConverting(true);
    try {
      const nextResults = new Map<number, ImageResult>();
      for (const { id, file } of images) {
        try {
          const base64 = await readBase64(file, controller.signal);
          if (controller.signal.aborted) return;
          nextResults.set(id, { base64 });
          console.info("[Base64]", { file: file.name, bytes: base64.length, size: formatSize(base64.length) });
        } catch {
          if (controller.signal.aborted) return;
          nextResults.set(id, { error: "Không thể chuyển ảnh sang Base64." });
        }
      }
      const encodedImages = new Map<string, string>();
      const duplicateNames = new Set<string>();
      for (const { id, file } of images) {
        const result = nextResults.get(id);
        if (!result || !("base64" in result)) continue;
        if (encodedImages.has(file.name)) duplicateNames.add(file.name);
        encodedImages.set(file.name, result.base64);
      }
      for (const name of duplicateNames) encodedImages.delete(name);

      const batch: ScriptBatch = { selection: files, outputs: [], messages: [] };
      if (scripts.length) {
        for (const name of duplicateNames) {
          batch.messages.push({ text: `${name}: có nhiều ảnh trùng tên.`, variant: "warning" });
        }
      }
      const embedImages = scripts.length ? (await import("./embedImages")).embedImages : undefined;
      if (controller.signal.aborted) return;
      for (const { id, file } of scripts) {
        try {
          const source = await file.text();
          if (controller.signal.aborted || !embedImages) return;
          const embedded = embedImages(source, encodedImages);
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
      if (controller.signal.aborted) return;
      const imageSuccesses = [...nextResults.values()].filter(result => "base64" in result).length;
      const hasOutput = imageSuccesses + batch.outputs.length > 0;
      const hasIssues = imageSuccesses < images.length || batch.outputs.length < scripts.length || batch.messages.length > 0;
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
        setConverting(false);
      }
    }
  }

  function cancelUploads() {
    conversion.current?.abort();
    conversion.current = null;
    dropzone.current?.removeAllFiles(true);
    setConverting(false);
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
      <Button variant="primary" disabled={converting || processingFiles || (images.length === 0 && scripts.length === 0)}
        onClick={() => void submitImages()}>{converting ? "Đang chuyển đổi…" : "Xử lý file"}</Button>
      <Button type="button" className="uploads-cancel" onClick={cancelUploads}>Hủy</Button>
      <Button type="button" className="uploads-download" disabled={converting || (scripts.length > 0 ? !currentBatch?.outputs.length : downloadable.length === 0)}
        onClick={downloadResults}>Tải kết quả</Button>
      <Link to="/reports">Xem lịch sử</Link>
      {images.length === 0 && scripts.length === 0 && <span>Chọn ảnh PNG hoặc file JS để xử lý.</span>}
    </div>}
    {currentBatch && scripts.length > 0 && <section className={uploadStyles.uploadsResults} aria-label="Kết quả xử lý JS">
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
    </main>
  </WorkspaceLayout>;
}
