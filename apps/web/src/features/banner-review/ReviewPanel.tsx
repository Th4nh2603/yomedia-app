import { useAuth } from "@clerk/react";
import { Link } from "react-router";
import { useCallback, useEffect, useRef, useState, type ReactNode } from "react";
import type { BannerList, BannerReview, SftpListing, SftpServer } from "@yomedia-app/shared";
import { reviewRequest, ReviewFailure } from "./api";
import { refreshReviews, statusLabel } from "./syncQueue";
import { Icon } from "../../components/workspace/WorkspaceLayout";
import { useConfirmation } from "../../components/ui/useConfirmation";
import "./review.css";

function size(bytes: number) {
  const mb = bytes >= 1048576;
  return (bytes / (mb ? 1048576 : 1024)).toLocaleString("vi-VN", { maximumFractionDigits: 1 }) + (mb ? " MiB" : " KiB");
}
function sender(row: BannerReview) {
  return row.ownerLabel || (row.ownerId.length > 16 ? row.ownerId.slice(0, 9) + "…" + row.ownerId.slice(-5) : row.ownerId);
}
const actions: Record<string, string> = {
  uploaded: "Đã tải lên", published: "Đã đăng", rejected: "Đã từ chối", FILE_EXISTS: "Trùng tên",
  UPLOAD_FAILED: "Tải lên thất bại", DESTINATION_CHANGED: "Đích đã thay đổi"
};

type Props = {
  folder?: { server: SftpServer; data: SftpListing };
  busy: boolean;
  onBusy(value: boolean): void;
  onRefresh(): void;
};

const errors: Record<string, string> = {
  BUSY: "Một Admin khác đang xử lý banner này.",
  UPLOAD_PATH: "Đường dẫn quá dài. Hãy chọn thư mục khác.",
  DESTINATION_CHANGED: "Hãy mở lại đúng kết nối và thư mục đã tải lên một phần.",
  CLOSED: "Banner đã được xử lý. Danh sách sẽ cập nhật lại.",
  PARTIAL: "Cần hoàn tất các file còn lại.",
  UPLOAD_FAILED: "Không thể tải lên. Kiểm tra máy chủ và thử lại các file còn thiếu.",
  FORBIDDEN: "Bạn không có quyền duyệt banner.",
};
function message(error: unknown) {
  return (error instanceof ReviewFailure && errors[error.message]) || "Không kết nối được hàng chờ. Vui lòng thử lại.";
}

export function ReviewPanel({ folder, busy, onBusy, onRefresh }: Props) {
  const { ask, confirmation } = useConfirmation();
  const { getToken } = useAuth();
  const [list, setList] = useState<BannerList>();
  const [selected, setSelected] = useState("");
  const [rejecting, setRejecting] = useState("");
  const row = list?.rows.find(item => item.id === selected);
  const latest = useRef(0);
  const [cursor, setCursor] = useState("");
  const [notice, setNotice] = useState<ReactNode>("");
  const [offline, setOffline] = useState(false);
  const [preview, setPreview] = useState<{ name: string; text?: string; video?: string }>();
  const dialog = useRef<HTMLDialogElement>(null);
  const load = useCallback(async (signal?: AbortSignal) => {
    const requestId = ++latest.current;
    try {
      const response = await reviewRequest(getToken, "/admin?cursor=" + cursor, { signal });
      const data: BannerList = await response.json();
      if (signal?.aborted || requestId !== latest.current) return;
      setSelected(id => data.rows.some(item => item.id === id) ? id : data.rows[0]?.id ?? "");
      if (!data.rows.length && cursor) setCursor("");
      setList(data);
      setOffline(false);
    } catch { if (!signal?.aborted && requestId === latest.current) setOffline(true); }
  }, [cursor, getToken]);
  useEffect(() => {
    const controller = new AbortController();
    const update = () => void load(controller.signal);
    update();
    const interval = window.setInterval(update, 30000);
    return () => { controller.abort(); clearInterval(interval); };
  }, [load]);
  useEffect(() => {
    if (!preview) return;
    dialog.current?.showModal();
    return () => { if (preview.video) URL.revokeObjectURL(preview.video); };
  }, [preview]);

  async function inspect(row: BannerReview, index: number) {
    onBusy(true);
    setNotice("");
    try {
      const response = await reviewRequest(getToken, "/admin/" + row.id + "/files/" + index);
      const { name } = row.files[index];
      if (/\.(html|js)$/i.test(name)) setPreview({ name, text: await response.text() });
      else {
        const type = /\.webm$/i.test(name) ? "video/webm" : /\.mov$/i.test(name) ? "video/quicktime" : "video/mp4";
        const video = URL.createObjectURL(new Blob([await response.arrayBuffer()], { type }));
        setPreview({ name, video });
      }
    } catch (error) { setNotice(message(error)); }
    finally { onBusy(false); }
  }

  const destination = folder && folder.server.name + " · " + folder.server.rootDirectory.replace(/\/$/, "") + folder.data.path;
  async function decide(row: BannerReview, action: "publish" | "reject") {
    const publish = action === "publish";
    setRejecting("");
    const overwrite: string[] = [];
    if (publish) {
      if (!folder) return;
      for (const file of row.files) {
        if (file.published || !folder.data.items.some(item => item.name === file.name)) continue;
        overwrite.push(file.name);
      }
      if (!await ask({
        title: overwrite.length ? "Đăng banner và ghi đè file?" : "Đăng banner lên SFTP?",
        message: <>Đăng <b>{row.files[0].name}</b> vào thư mục<strong>{destination}</strong>
          {overwrite.length > 0 && <strong>File sẽ bị ghi đè: {overwrite.join(", ")}</strong>}</>,
        danger: overwrite.length > 0,
        accept: overwrite.length ? "Ghi đè và đăng" : "Đăng banner"
      })) return;
    }
    onBusy(true);
    setNotice(publish ? "Đang tải lên SFTP…" : "Đang từ chối…");
    try {
      await reviewRequest(getToken, "/admin/" + row.id + "/" + action, {
        method: "POST", headers: { "Content-Type": "application/json" },
        body: JSON.stringify(publish ? { server: folder?.server.id, directory: folder?.data.path, overwrite } : {})
      });
      setNotice(publish ? <>Đã đăng banner lên SFTP.{" "}
        <Link className="font-semibold underline" to={"/ad-demo?banner=" + row.id}>Mở trong Ad Demo</Link>
      </> : "Đã từ chối và lưu lịch sử.");
    } catch (error) {
      setNotice(error instanceof ReviewFailure && error.message === "FILE_EXISTS"
        ? "File " + error.file + " đã tồn tại. Kiểm tra danh sách mới trước khi thử lại." : message(error));
    } finally {
      refreshReviews();
      onBusy(false);
      if (publish) onRefresh();
      void load();
    }
  }
  function switchPage(nextCursor = "") {
    setRejecting("");
    latest.current++;
    setCursor(nextCursor);
    setList(undefined);
    setNotice("");
  }
  return <section className="reviews" aria-label="Duyệt banner">
    {confirmation}
    <header>
      <h2>Banner chờ duyệt
        {list && <span className="review-count">{list.pending}</span>}
      </h2>
      <div className="review-tools">
        <button disabled={busy} onClick={() => void load()}>
          <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" aria-hidden="true">
            <path d="M20 11a8 8 0 1 0-2 6M20 4v7h-7" />
          </svg>Cập nhật
        </button>
      </div>
    </header>
    {offline && <p role="alert">Chưa cập nhật được hàng chờ. Đang thử lại.</p>}
    {notice && <p role="status">{notice}</p>}
    {!list && !offline && <p role="status">Đang tải danh sách…</p>}
    {list?.rows.length === 0 && <p className="review-empty">Không có banner chờ duyệt.</p>}
    {row && <div className="review-layout">
      <div className="review-list" role="group" aria-label="Danh sách banner">
        {list?.rows.map(item => <button key={item.id} aria-pressed={item.id === selected} disabled={busy}
          onClick={() => { setSelected(item.id); setRejecting(""); setNotice(""); }}>
          <span className="review-item-title"><strong>{item.files[0].name}</strong>
            <time dateTime={item.createdAt}>{new Date(item.createdAt).toLocaleTimeString("vi-VN")}</time>
          </span>
          <span className="review-meta"><span title={item.ownerId}>{sender(item)}</span>
            <span>{new Date(item.createdAt).toLocaleDateString("vi-VN")}</span>
          </span>
          {item.status === "partial" && <span className="review-state" data-state={item.status}>{statusLabel[item.status]}</span>}
        </button>)}
      </div>
      <div className="review-detail" key={row.id}>
        <div className="review-heading">
          <h3>{row.files[0].name}</h3>
          <span className="review-state" data-state={row.status}>{statusLabel[row.status]}</span>
          <span>{row.files.length} file · {size(row.files.reduce((sum, file) => sum + file.size, 0))}</span>
        </div>
        <ul className="review-files">{row.files.map((file, index) => {
          const ext = file.name.split(".").pop()?.toUpperCase();
          return <li key={file.name}>
            <span className="review-type" data-ext={ext}>{ext}</span>
            <span>{file.name}{file.published && <span className="review-sent"> · Đã tải lên</span>}</span>
            <span className="review-size">{size(file.size)}</span>
            <button disabled={busy} aria-label={"Xem trước " + file.name} onClick={() => void inspect(row, index)}>
              <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" aria-hidden="true">
                <path d="M2 12s4-7 10-7 10 7 10 7-4 7-10 7S2 12 2 12Z"/><circle cx="12" cy="12" r="3"/>
              </svg>Xem trước
            </button>
          </li>;
        })}</ul>
        {row.destination && <p>Đích đã chọn · {row.destination.label} · {row.destination.directory}</p>}
        {!!row.history.length && <details className="review-log">
          <summary>Nhật ký xử lý</summary>
          {row.history.map((entry, index) => <p key={index}>
            {new Date(entry.at).toLocaleString("vi-VN")} · {entry.admin} · {actions[entry.action] ?? entry.action} {entry.detail}
          </p>)}
        </details>}
        {rejecting === row.id && row.status === "pending" ? <div className="review-bottom">
          <strong>Từ chối {row.files[0].name} sẽ xóa ngay các file tạm và giữ lịch sử.</strong>
          <div className="review-tools">
            <button disabled={busy} onClick={() => setRejecting("")}>Hủy</button>
            <button className="review-reject" disabled={busy || offline} onClick={() => void decide(row, "reject")}>Xác nhận từ chối</button>
          </div>
        </div> : <div className="review-bottom">
          <div className="review-target"><Icon name="folder"/><div><span>Thư mục đích</span>
            <strong>{destination || "Mở một kết nối SFTP bên dưới"}</strong>
          </div></div>
          <div className="review-tools">
            <button className="review-reject" disabled={busy || offline || row.status === "partial"} onClick={() => setRejecting(row.id)}>Từ chối</button>
            <button className="primary" disabled={busy || !folder || offline}
              onClick={() => void decide(row, "publish")}><Icon name="upload"/>{row.status === "partial" ? "Tải tiếp file còn thiếu" : "Duyệt và tải lên SFTP"}</button>
          </div>
        </div>}
      </div>
    </div>}
    {cursor && <button disabled={busy} onClick={() => switchPage()}>Trang đầu</button>}
    {list?.next && <button disabled={busy} onClick={() => switchPage(list.next!)}>Trang tiếp</button>}
    {preview && <dialog ref={dialog} aria-label={preview.name} onClose={() => setPreview(undefined)}
      className="m-auto max-h-[85vh] w-[min(90vw,900px)] rounded-xl bg-[var(--ws-panel)] p-5 text-[var(--ws-text)] backdrop:bg-black/60">
      <header>{preview.name}<button onClick={() => dialog.current?.close()}>Đóng</button></header>
      {preview.video ? <video className="max-h-[65vh] max-w-full" controls src={preview.video} /> :
        <pre className="max-h-[65vh] overflow-auto text-xs">{preview.text}</pre>}
    </dialog>}
  </section>;
}
