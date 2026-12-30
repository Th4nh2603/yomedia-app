import { PageHeading } from "../../components/workspace/PageHeading";
import { SftpBreadcrumb } from "./SftpBreadcrumb";
import { SftpFileList, type FilePicker } from "./SftpFileList";
export type { DemoFile } from "./SftpFileList";
import { useAuth } from "@clerk/react";
import { useCallback, useEffect, useRef, useState } from "react";
import { sftpUploadLimit, type SftpSource, type SftpServer, type SftpListing } from "@yomedia-app/shared";
import { prepareAdDemoUpload, fileSizeError } from "../uploads";
import { readVideoSettings } from "../../videoPreferences";
import { sendFile } from "./upload";
import { useConfirmation } from "../../components/ui/useConfirmation";
import { ReviewPanel } from "../banner-review";
import { SourceEditor } from "./SourceEditor";
import "./sftp.css";

const base = (import.meta.env.VITE_API_ORIGIN ?? "http://localhost:3001") + "/api/admin/sftp/connections";
type Folder = { server: SftpServer; data: SftpListing };
function fullPath({ server, data }: Folder) {
  return data.path === "/" ? server.rootDirectory : server.rootDirectory.replace(/\/$/, "") + data.path;
}
const messages: Record<string, string> = {
  DELETE_PATH: "Chỉ có thể xóa file thường trong thư mục cho phép.",
  FILE_MISSING: "File không còn tồn tại. Hãy làm mới danh sách.",
  UPLOAD_PATH: "Tên hoặc đường dẫn không hợp lệ, trùng thư mục hoặc liên kết.",
  UPLOAD_SIZE: "File vượt giới hạn 25 MiB.",
  UPLOAD_EMPTY: "Không thể tải file rỗng.",
  UPLOAD_WRITE: "Không xác nhận được kết quả ghi. Kiểm tra thư mục và quyền ghi SFTP.",
  SOURCE_PATH: "Chỉ mở được file .html hoặc .js thông thường trong thư mục cho phép.",
  SOURCE_SIZE: "File vượt giới hạn 1 MiB.",
  SOURCE_INVALID: "Chỉ hỗ trợ mã nguồn UTF-8 tối đa 1 MiB.",
  SOURCE_CHANGED: "File đã thay đổi trên server. Sao chép bản sửa trước khi tải lại để đối chiếu.",
  SOURCE_WRITE: "Không thể xác nhận lưu. Kiểm tra quyền ghi và hỗ trợ POSIX rename trên server.",
  FORBIDDEN: "Bạn cần quyền quản trị.", UNAUTHORIZED: "Vui lòng đăng nhập lại.",
  INVALID: "Kiểm tra host, đường dẫn tuyệt đối và fingerprint SHA256.",
  KEY_CONFIG: "API chưa cấu hình khóa mã hóa SFTP hợp lệ.",
  DESTINATION: "Host hoặc cổng chưa nằm trong danh sách cho phép.",
  SECRET_REQUIRED: "Nhập lại mật khẩu hoặc private key khi thay đổi thông tin máy chủ.",
  DIRECTORY: "Thư mục không tồn tại hoặc là liên kết tượng trưng.",
  DUPLICATE: "Tên kết nối đã tồn tại.", TIMEOUT: "Máy chủ phản hồi quá chậm.",
  REMOTE: "Không đọc được SFTP. Kiểm tra máy chủ, fingerprint, tài khoản và quyền đọc.",
  BUSY: "Máy chủ đang bận.", DISABLED: "Kết nối đang tắt."
};
function defaultServer(rows: SftpServer[]) {
  return rows.find(s => s.source === "env" && s.isEnabled) ?? rows.find(s => s.isEnabled);
}

type Picker = FilePicker & { reviewing: boolean; onDeleted(source: string, name: string): void };

export function SftpManager({ picker }: { picker?: Picker }) {
  const { ask, confirmation } = useConfirmation();
  const { getToken } = useAuth();
  const [servers, setServers] = useState<SftpServer[]>([]);
  const [editing, setEditing] = useState<SftpServer | "new">();
  const [privateKey, setPrivateKey] = useState(false);
  const [folder, setFolder] = useState<Folder>();
  const [dragging, setDragging] = useState(false);
  const [transfers, setTransfers] = useState<{ name: string; status: string }[]>([]);
  const [editor, setEditor] = useState<{ path: string; initial: SftpSource }>();
  const [busy, setBusy] = useState(true);
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");
  const api = useCallback(async <T,>(path = "", method = "GET", body?: unknown, signal?: AbortSignal): Promise<T> => {
    const token = await getToken();
    if (!token) throw new Error("UNAUTHORIZED");
    const res = await fetch(base + path, {
      method, signal, headers: { Authorization: "Bearer " + token,
        "Content-Type": method === "PUT" ? "application/vnd.sftp-source+json" : "application/json" },
      body: JSON.stringify(body)
    });
    const data = await res.json();
    if (!res.ok) throw new Error(data.error);
    return data;
  }, [getToken]);

  function describe(e: unknown) {
    return (e instanceof Error && messages[e.message]) || "Không hoàn tất yêu cầu. Kiểm tra kết nối API.";
  }
  function report(e: unknown) {
    setError(describe(e));
  }
  async function source(server: SftpServer, path: string, update?: SftpSource) {
    try {
      return await api<SftpSource>("/" + server.id + "/source?path=" + encodeURIComponent(path), update ? "PUT" : "GET", update);
    } catch (e) {
      throw new Error(describe(e));
    }
  }
  useEffect(() => {
    const controller = new AbortController();
    const { signal } = controller;
    void api<SftpServer[]>("", "GET", undefined, signal)
      .then(async rows => {
        if (signal.aborted) return;
        setServers(rows);
        const server = defaultServer(rows);
        if (!server) return;
        const data = await api<SftpListing>("/" + server.id + "/list?path=/", "GET", undefined, signal);
        if (!signal.aborted) setFolder({ server, data });
      })
      .catch(e => { if (!signal.aborted) report(e); })
      .finally(() => { if (!signal.aborted) setBusy(false); });
    return () => controller.abort();
  }, [api]);

  async function run(action: () => Promise<void>) {
    setBusy(true);
    setError("");
    setNotice("");
    try { await action(); }
    catch (e) { report(e); }
    finally { setBusy(false); }
  }
  async function openFolder(server: SftpServer, path = "/") {
    const data = await api<SftpListing>("/" + server.id + "/list?path=" + encodeURIComponent(path));
    setFolder({ server, data });
  }
  function browse(server: SftpServer, path = "/") {
    setTransfers([]);
    void run(() => openFolder(server, path));
  }
  async function deleteFile({ server, data }: Folder, name: string) {
    const path = data.path === "/" ? "/" + name : data.path + "/" + name;
    const confirmed = await ask({
      title: "Xóa file trên SFTP?", danger: true, accept: "Xóa file",
      message: <>File trên <b>{server.name}</b> sẽ bị xóa vĩnh viễn.
        <strong>{fullPath({ server, data }).replace(/\/$/, "")}/{name}</strong>
        Các link đang dùng file này có thể ngừng hoạt động.</>,
    });
    if (!confirmed) return;
    await run(async () => {
      await api("/" + server.id + "/file?path=" + encodeURIComponent(path), "DELETE");
      if (data.publicSource) picker?.onDeleted(data.publicSource, name);
      setNotice("Đã xóa " + name + ".");
      setTransfers(rows => rows.filter(row => row.name !== name));
      setFolder({ server, data: { ...data, items: data.items.filter(item => item.name !== name) } });
      await openFolder(server, data.path);
    });
  }
  const activeBatch = useRef<AbortController | null>(null);
  useEffect(() => () => activeBatch.current?.abort(), []);

  function upload(files: File[]) {
    if (!folder || busy || editor || !files.length) return;
    const { server, data } = folder;
    const settings = picker ? readVideoSettings() : undefined;
    const controller = new AbortController();
    activeBatch.current = controller;
    const { signal } = controller;
    setTransfers(files.map(file => ({ name: file.name, status: "Đang chờ" })));
    void run(async () => {
      const names = new Set(data.items.filter(item => item.type === "file").map(item => item.name));
      for (const [index, file] of files.entries()) {
        if (signal.aborted) return;
        const progress = (status: string) => setTransfers(rows =>
          rows.map((row, i) => i === index ? { ...row, status } : row));
        try {
          if (!file.size) throw new Error("UPLOAD_EMPTY");
          if (settings) {
            const error = fileSizeError(file);
            if (error) { progress(error); continue; }
          } else if (file.size > sftpUploadLimit) throw new Error("UPLOAD_SIZE");
          if (/[\\/]/.test(file.name)) throw new Error("UPLOAD_PATH");
          const path = data.path.replace(/\/$/, "") + "/" + file.name;
          const url = base + "/" + server.id + "/upload?path=" + encodeURIComponent(path);
          const confirmReplace = () => ask({
            title: "Ghi đè file trên SFTP?", danger: true, accept: "Ghi đè", cancel: "Bỏ qua",
            message: <>File này đã tồn tại trên {server.name}.<strong>{path}</strong></>
          });
          const overwrite = names.has(file.name);
          if (overwrite && !await confirmReplace()) { progress("Đã bỏ qua"); continue; }
          let payload = file;
          if (settings) {
            try {
              payload = await prepareAdDemoUpload(file, signal, settings, progress);
            } catch (error) {
              if (signal.aborted) return;
              progress("Không tải lên · " + (error instanceof Error ? error.message : "Nén video thất bại."));
              continue;
            }
          }
          if (payload.size > sftpUploadLimit) throw new Error("UPLOAD_SIZE");
          const send = async (replace: boolean) => {
            const token = await getToken();
            if (!token) throw new Error("UNAUTHORIZED");
            signal.throwIfAborted();
            await sendFile(url + (replace ? "&overwrite=1" : ""), token, payload, progress);
          };
          try { await send(overwrite); }
          catch (e) {
            if (!(e instanceof Error && e.message === "FILE_EXISTS") || overwrite) throw e;
            if (!await confirmReplace()) { progress("Đã bỏ qua"); continue; }
            await send(true);
          }
          names.add(file.name);
          progress(payload === file ? "Đã lưu" : "Đã lưu · " + (file.size / 1e6).toFixed(2) + " → " + (payload.size / 1e6).toFixed(2) + " MB");
        } catch (e) { progress(describe(e)); }
      }
      if (!signal.aborted) await openFolder(server, data.path);
    });
  }
  async function openDefault(rows: SftpServer[]) {
    setTransfers([]);
    setFolder(undefined);
    const server = defaultServer(rows);
    if (server) await openFolder(server);
  }
  async function test(path: string, body?: unknown) {
    const result = await api<{ latencyMs: number }>(path + "/test", "POST", body);
    setNotice("Đọc thư mục gốc thành công trong " + result.latencyMs + " ms.");
  }
  const current = editing === "new" ? undefined : editing;
  return <section className="sftp" aria-busy={busy}>
    {confirmation}
    {!picker && <PageHeading title="SFTP Manager" description="Browse remote files and edit HTML and JavaScript source files.">
      {!editing && <button className="primary" disabled={busy} onClick={() => { setError(""); setNotice(""); setPrivateKey(false); setEditing("new"); }}>+ Thêm kết nối</button>}
    </PageHeading>}
    {error && <p role="alert">{error}</p>}
    {notice && <p role="status">{notice}</p>}
    {picker && <div hidden={!picker.reviewing}><ReviewPanel folder={folder} busy={busy || !!editor} onBusy={setBusy}
      onRefresh={() => { if (folder) browse(folder.server, folder.data.path); }} /></div>}
    {editing ? <form key={current?.id ?? "new"} onSubmit={e => {
      e.preventDefault();
      const fields = new FormData(e.currentTarget);
      const body = { name: fields.get("name"), host: fields.get("host"), username: fields.get("username"),
        hostFingerprint: fields.get("hostFingerprint"), rootDirectory: fields.get("rootDirectory"),
        authType: fields.get("authType"), port: Number(fields.get("port")),
        isEnabled: fields.has("isEnabled"), secret: fields.get("secret") || undefined };
      if ((e.nativeEvent as SubmitEvent).submitter?.getAttribute("value") === "test") {
        void run(() => test("", body));
        return;
      }
      void run(async () => {
        const saved = await api<SftpServer>(current ? "/" + current.id : "", current ? "PATCH" : "POST", body);
        setServers(rows => [...rows.filter(r => r.id !== saved.id), saved]);
        setEditing(undefined);
        setNotice("Đã lưu kết nối.");
        if (saved.isEnabled) await openDefault([saved]);
        else if (folder?.server.id === saved.id) await openDefault(servers.filter(s => s.id !== saved.id));
      });
    }}>
      <fieldset disabled={busy}><legend>{current ? "Sửa kết nối" : "Kết nối mới"}</legend>
        <label>Tên kết nối<input required name="name" defaultValue={current?.name} /></label>
        <label>Host<input required name="host" placeholder="sftp.example.com" defaultValue={current?.host} /></label>
        <label>Cổng<input required type="number" min="1" max="65535" name="port" defaultValue={current?.port ?? 22} /></label>
        <label>Thư mục gốc<input required name="rootDirectory" defaultValue={current?.rootDirectory ?? "/"} /></label>
        <label>Tài khoản<input required name="username" defaultValue={current?.username} /></label>
        <label>Xác thực<select name="authType" defaultValue={current?.authType} onChange={e => setPrivateKey(e.target.value === "PRIVATE_KEY")}>
          <option value="PASSWORD">Mật khẩu</option><option value="PRIVATE_KEY">SSH private key</option>
        </select></label>
        <label className="wide">Fingerprint đã xác minh<input required name="hostFingerprint" placeholder="SHA256:…" defaultValue={current?.hostFingerprint} /></label>
        <label className="wide">Mật khẩu hoặc private key {current && "(để trống để giữ nguyên)"}
          {privateKey ? <textarea name="secret" required={!current} rows={3} autoComplete="off" spellCheck={false} />
            : <input name="secret" type="password" required={!current} autoComplete="new-password" />}</label>
        <label><input type="checkbox" name="isEnabled" defaultChecked={current?.isEnabled ?? true} /> Bật kết nối</label>
        <div className="wide"><button className="primary">Lưu</button>
          {!current && <button value="test">Kiểm tra kết nối</button>}
          <button type="button" onClick={() => { setEditing(undefined); setError(""); setNotice(""); }}>Hủy</button></div>
      </fieldset>
    </form> : <>
      {!busy && !servers.length && !error && <p>Chưa có kết nối. Thêm máy chủ để bắt đầu.</p>}
      {picker && <header className="demo-server">
        <strong>SFTP Manager</strong>
        <select aria-label="Kết nối SFTP" disabled={busy} value={folder?.server.id ?? ""} onChange={event => {
          const server = servers.find(s => s.id === event.target.value);
          if (server) browse(server);
        }}>
          {!folder && <option value="" disabled>Chọn kết nối</option>}
          {servers.filter(s => s.isEnabled).map(s => <option key={s.id} value={s.id}>{s.name}</option>)}
        </select>
      </header>}
      {!picker && servers.map(s => <article key={s.id}>
        <div>{s.isEnabled && folder?.server.id !== s.id
          ? <button disabled={busy} onClick={() => browse(s)}>{s.name}</button>
          : <strong>{s.name}</strong>}{s.source === "env" && <small> · ENV · Quản lý trong .env</small>}
          <p>{s.username}@{s.host}:{s.port}</p>
          {folder?.server.id === s.id && <p>Đang xem · <strong>{fullPath(folder)}</strong></p>}
          <small>{!s.isEnabled ? "Đã tắt" : !s.lastTestAt ? "Chưa kiểm tra" :
            (s.lastTestSuccess ? "Thành công" : "Thất bại") + " · " + new Date(s.lastTestAt).toLocaleString("vi-VN")}</small></div>
        <div>
          <button disabled={busy || !s.isEnabled} onClick={() => run(async () => {
            try { await test("/" + s.id); } finally { setServers(await api<SftpServer[]>()); }
          })}>Kiểm tra</button>
          {s.source === "database" && <>
          <button disabled={busy} onClick={() => { setEditing(s); setPrivateKey(s.authType === "PRIVATE_KEY"); setError(""); setNotice(""); }}>Sửa</button>
          <button disabled={busy} onClick={async () => {
            if (await ask({ title: "Xóa kết nối SFTP?", danger: true, accept: "Xóa kết nối",
              message: <>Xóa cấu hình <b>{s.name}</b>? Các file trên máy chủ vẫn được giữ nguyên.</> })) void run(async () => {
              await api("/" + s.id, "DELETE");
              setServers(rows => rows.filter(r => r.id !== s.id));
              if (folder?.server.id === s.id) await openDefault(servers.filter(row => row.id !== s.id));
            });
          }}>Xóa</button>
          </>}
        </div>
      </article>)}
      {folder && <section className={dragging ? "sftp-dragging" : undefined} onDragOver={event => {
        if (!event.dataTransfer.types.includes("Files")) return;
        event.preventDefault();
        event.dataTransfer.dropEffect = busy || editor ? "none" : "copy";
        setDragging(!busy && !editor);
      }} onDragLeave={event => {
        if (event.relatedTarget instanceof Node && event.currentTarget.contains(event.relatedTarget)) return;
        setDragging(false);
      }} onDrop={event => {
        event.preventDefault();
        setDragging(false);
        upload(Array.from(event.dataTransfer.files));
      }}>
        <SftpBreadcrumb root={folder.server.rootDirectory} path={folder.data.path}
          busy={busy} onBrowse={path => browse(folder.server, path)} />
        {picker && !folder.data.publicSource && <p role="status">Kết nối chưa có URL công khai. Hãy nhập Source thủ công.</p>}
        {dragging && <div className="sftp-drop-hint"><span>Thả file vào {fullPath(folder)} · {picker ? "Video dưới 300 MB · Sau nén tối đa 25 MiB/file" : "Tối đa 25 MiB/file"}</span></div>}
        <ul aria-live="polite">{transfers.map(({ name, status }, index) =>
          <li key={index}>{name} · {status}</li>)}</ul>
        <SftpFileList data={folder.data} busy={busy} picker={picker}
          onBrowse={path => browse(folder.server, path)}
          onDelete={name => deleteFile(folder, name)}
          onViewCode={path => run(async () => {
            setEditor({ path, initial: await source(folder.server, path) });
          })} />
        {editor && <SourceEditor initial={editor.initial} path={fullPath(folder).replace(/\/$/, "") + "/" + editor.path.split("/").pop()}
          requestSource={update => source(folder.server, editor.path, update)}
          onClose={saved => { setEditor(undefined); if (saved) browse(folder.server, folder.data.path); }} />}
      </section>}
    </>}
    {busy && <p role="status">Đang xử lý…</p>}
  </section>;
}
