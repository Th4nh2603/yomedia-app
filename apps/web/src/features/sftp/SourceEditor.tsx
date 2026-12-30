import { useEffect, useRef, useState } from "react";
import { sourceByteLimit, type SftpSource } from "@yomedia-app/shared";
import { useConfirmation } from "../../components/ui/useConfirmation";

type Props = {
  path: string;
  initial: SftpSource;
  requestSource: (update?: SftpSource) => Promise<SftpSource>;
  onClose: (saved: boolean) => void;
};

function editable(text: string) {
  return text.replace(/^\uFEFF/, "").replace(/\r\n?/g, "\n");
}

export function SourceEditor({ path, initial, requestSource, onClose }: Props) {
  const { ask, confirmation } = useConfirmation();
  const dialog = useRef<HTMLDialogElement>(null);
  const [source, setSource] = useState(initial);
  const [draft, setDraft] = useState(() => editable(initial.content));
  const [editing, setEditing] = useState(false);
  const [busy, setBusy] = useState(false);
  const [saved, setSaved] = useState(false);
  const [message, setMessage] = useState("");
  const [error, setError] = useState("");
  const dirty = draft !== editable(source.content);
  const eol = source.content.match(/\r\n?|\n/)?.[0] ?? "\n";
  const content = (source.content.startsWith("\uFEFF") ? "\uFEFF" : "") + draft.replaceAll("\n", eol);
  const bytes = new TextEncoder().encode(content).length;

  useEffect(() => {
    const element = dialog.current!;
    element.showModal();
    return () => element.close();
  }, []);
  useEffect(() => {
    if (!dirty) return;
    function warn(event: BeforeUnloadEvent) { event.preventDefault(); event.returnValue = true; }
    window.addEventListener("beforeunload", warn);
    return () => window.removeEventListener("beforeunload", warn);
  }, [dirty]);

  async function close() {
    if (!busy && (!dirty || await ask({ title: "Bỏ thay đổi chưa lưu?", message: path,
      danger: true, accept: "Bỏ thay đổi", cancel: "Tiếp tục sửa" }))) onClose(saved);
  }
  async function transfer(save: boolean) {
    if ((save || dirty) && !await ask({
      title: save ? "Ghi đè file trên SFTP?" : "Bỏ thay đổi và tải lại file?",
      message: path, danger: true, accept: save ? "Ghi đè" : "Bỏ thay đổi và tải lại"
    })) return;
    setBusy(true);
    setError("");
    setMessage("");
    try {
      const next = await requestSource(save ? { content, version: source.version } : undefined);
      setSource(next);
      setDraft(editable(next.content));
      setEditing(false);
      if (save) setSaved(true);
      setMessage(save ? "Đã cập nhật file trên SFTP." : "Đã tải lại bản trên server.");
    } catch (e) {
      setError(e instanceof Error ? e.message : "Không thể truy cập file.");
    } finally {
      setBusy(false);
    }
  }
  return <dialog className="source-editor" ref={dialog} aria-labelledby="source-title"
    onCancel={event => { event.preventDefault(); close(); }}>
    {confirmation}
    <div className="source-layout">
      <header>
        <div><h2 id="source-title" className="text-lg font-semibold">{path.split("/").pop()}</h2>
          <small>{path}</small></div>
        <button disabled={busy} onClick={close}>Đóng</button>
      </header>
      <textarea aria-label="Mã nguồn" autoCapitalize="off" autoCorrect="off" spellCheck={false}
        wrap="off" readOnly={!editing || busy} value={draft} onChange={e => setDraft(e.target.value)} />
      <footer>
        <div className="source-info">
          <strong data-mode={editing ? dirty ? "dirty" : "editing" : "read"}>
            {editing ? dirty ? "Chưa lưu" : "Đang sửa" : "Chỉ xem"}
          </strong>
          <span>UTF-8 · {bytes.toLocaleString("vi-VN")} byte</span>
        </div>
        <div>
          <button disabled={busy} onClick={() => transfer(false)}>Tải lại</button>
          {editing ? <button className="primary" disabled={!dirty || busy || bytes > sourceByteLimit}
            onClick={() => transfer(true)}>Lưu lên SFTP</button> :
            <button className="primary" disabled={busy} onClick={() => { setEditing(true); setMessage(""); dialog.current?.querySelector("textarea")?.focus(); }}>Chỉnh sửa</button>}
        </div>
      </footer>
      {bytes > sourceByteLimit && <p role="alert">Nội dung vượt giới hạn 1 MiB.</p>}
      {error && <p role="alert">{error}</p>}
      {(busy || message) && <p role="status">{busy ? "Đang kết nối SFTP…" : message}</p>}
    </div>
  </dialog>;
}
