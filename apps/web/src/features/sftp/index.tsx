import { PageHeading } from "../../components/workspace/PageHeading";
import { useAuth } from "@clerk/react";
import { useCallback, useEffect, useState } from "react";
import type { SftpServer, SftpListing } from "@yomedia-app/shared";
import "./sftp.css";

const base = (import.meta.env.VITE_API_ORIGIN ?? "http://localhost:3001") + "/api/admin/sftp/connections";
type Folder = { server: SftpServer; data: SftpListing };
function fullPath({ server, data }: Folder) {
  return data.path === "/" ? server.rootDirectory : server.rootDirectory.replace(/\/$/, "") + data.path;
}
const messages: Record<string, string> = {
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
export function SftpManager() {
  const { getToken } = useAuth();
  const [servers, setServers] = useState<SftpServer[]>([]);
  const [editing, setEditing] = useState<SftpServer | "new">();
  const [privateKey, setPrivateKey] = useState(false);
  const [folder, setFolder] = useState<Folder>();
  const [picker, setPicker] = useState<Folder>();
  const [busy, setBusy] = useState(true);
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");
  const api = useCallback(async <T,>(path = "", method = "GET", body?: unknown, signal?: AbortSignal): Promise<T> => {
    const token = await getToken();
    if (!token) throw new Error("UNAUTHORIZED");
    const res = await fetch(base + path, {
      method, signal, headers: { Authorization: "Bearer " + token, "Content-Type": "application/json" },
      body: JSON.stringify(body)
    });
    const data = await res.json();
    if (!res.ok) throw new Error(data.error);
    return data;
  }, [getToken]);

  function report(e: unknown) {
    setError((e instanceof Error && messages[e.message]) || "Không hoàn tất yêu cầu. Kiểm tra kết nối API.");
  }
  useEffect(() => {
    const controller = new AbortController();
    const { signal } = controller;
    void api<SftpServer[]>("", "GET", undefined, signal)
      .then(async rows => {
        if (signal.aborted) return;
        setServers(rows);
        const server = rows.find(s => s.source === "env" && s.isEnabled);
        if (!server) return;
        const data = await api<SftpListing>("/" + server.id + "/list?path=/", "GET", undefined, signal);
        if (!signal.aborted) setPicker({ server, data });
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
  function browse(server: SftpServer, path = "/", picking = false) {
    void run(async () => {
      const data = await api<SftpListing>("/" + server.id + "/list?path=" + encodeURIComponent(path));
      if (picking) setPicker({ server, data });
      else setFolder({ server, data });
    });
  }
  async function test(path: string, body?: unknown) {
    const result = await api<{ latencyMs: number }>(path + "/test", "POST", body);
    setNotice("Đọc thư mục gốc thành công trong " + result.latencyMs + " ms.");
  }
  const current = editing === "new" ? undefined : editing;
  const active = picker ?? folder;
  const parts = active?.data.path.split("/").filter(Boolean) ?? [];
  const directories = picker?.data.items.filter(item => item.type === "directory")
    .sort((a, b) => a.name.localeCompare(b.name, "vi", { numeric: true })) ?? [];
  return <section className="sftp" aria-busy={busy}>
    <PageHeading title="SFTP Manager" description="Manage connections and browse remote files in read-only mode.">
      {!editing && <button className="primary" disabled={busy} onClick={() => { setError(""); setNotice(""); setPrivateKey(false); setEditing("new"); }}>+ Thêm kết nối</button>}
    </PageHeading>
    {busy && <p role="status">Đang xử lý…</p>}
    {error && <p role="alert">{error}</p>}
    {notice && <p role="status">{notice}</p>}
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
        setFolder(undefined);
        setPicker(undefined);
        setNotice("Đã lưu kết nối.");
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
      {servers.map(s => <article key={s.id}>
        <div><strong>{s.name}</strong>{s.source === "env" && <small> · ENV · Quản lý trong .env</small>}
          <p>{s.username}@{s.host}:{s.port}</p>
          {folder?.server.id === s.id && <p>Đã chọn · <strong>{fullPath(folder)}</strong></p>}
          <small>{!s.isEnabled ? "Đã tắt" : !s.lastTestAt ? "Chưa kiểm tra" :
            (s.lastTestSuccess ? "Thành công" : "Thất bại") + " · " + new Date(s.lastTestAt).toLocaleString("vi-VN")}</small></div>
        <div>
          <button disabled={busy || !s.isEnabled} onClick={() => browse(s, "/", true)}>Chọn thư mục</button>
          <button disabled={busy || !s.isEnabled} onClick={() => run(async () => {
            try { await test("/" + s.id); } finally { setServers(await api<SftpServer[]>()); }
          })}>Kiểm tra</button>
          {s.source === "database" && <>
          <button disabled={busy} onClick={() => { setEditing(s); setPrivateKey(s.authType === "PRIVATE_KEY"); setError(""); setNotice(""); }}>Sửa</button>
          <button disabled={busy} onClick={() => {
            if (window.confirm("Xóa cấu hình " + s.name + "? Tệp trên máy chủ vẫn được giữ nguyên.")) void run(async () => {
              await api("/" + s.id, "DELETE");
              setServers(rows => rows.filter(r => r.id !== s.id));
              if (folder?.server.id === s.id) setFolder(undefined);
              if (picker?.server.id === s.id) setPicker(undefined);
            });
          }}>Xóa</button>
          </>}
        </div>
      </article>)}
      {active && <section>
        <header><nav aria-label="Đường dẫn SFTP">
          <button disabled={busy} onClick={() => browse(active.server, "/", !!picker)}>{active.server.rootDirectory}</button>
          {parts.map((part, i) => <button key={i} disabled={busy} onClick={() => browse(active.server, "/" + parts.slice(0, i+1).join("/"), !!picker)}>› {part}</button>)}
        </nav><button disabled={busy} onClick={() => browse(active.server, active.data.path, !!picker)}>Làm mới</button></header>
        {picker ? <>
          <h2 className="text-base font-semibold">Chọn thư mục · {picker.server.name}</h2>
          <div className="folder-list">
            {directories.map(item => <button key={item.name} disabled={busy}
              onClick={() => browse(picker.server, "/" + [...parts, item.name].join("/"), true)}>
              <svg aria-hidden="true" width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.7">
                <path d="M3 6a2 2 0 0 1 2-2h5l2 3h7a2 2 0 0 1 2 2v9a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2Z" />
              </svg>
              <span>{item.name}</span><span aria-hidden="true">›</span>
            </button>)}
          </div>
          {!directories.length && <p>Không có thư mục con.</p>}
          <p aria-live="polite">{fullPath(picker)}</p>
          <button className="primary" disabled={busy} onClick={() => {
            setFolder(picker); setPicker(undefined); setError(""); setNotice("");
          }}>Chọn thư mục này</button>
          <button disabled={busy} onClick={() => setPicker(undefined)}>Hủy</button>
        </> : folder && <>
        <div className="scroll"><table><thead><tr><th>Tên</th><th>Loại</th><th>Byte</th><th>Cập nhật</th><th>Quyền</th></tr></thead>
          <tbody>{folder.data.items.map(item => <tr key={item.name}>
            <td>{item.type === "directory" ? <button disabled={busy} onClick={() => browse(folder.server, "/" + [...parts, item.name].join("/"))}>{item.name}</button> : item.name}</td>
            <td>{{ directory: "Thư mục", file: "Tệp", link: "Liên kết" }[item.type]}</td>
            <td>{item.size?.toLocaleString("vi-VN") ?? "—"}</td><td>{new Date(item.modifiedAt).toLocaleString("vi-VN")}</td><td>{item.permissions}</td>
          </tr>)}</tbody></table></div>
        {!folder.data.items.length && <p>Thư mục trống.</p>}
        </>}
      </section>}
    </>}
  </section>;
}
