import { useAuth } from "@clerk/react";
import { Link } from "react-router";
import { useEffect, useState } from "react";
import { sftpActions, type BannerList, type BannerReview, type SftpActivityPage } from "@yomedia-app/shared";
import { Alert } from "../../components/ui/Alert";
import { Button } from "../../components/ui/Button";
import { Table, type TableColumn } from "../../components/ui/Table";
import { request } from "../../shared/api/http";
import { reportsStyles } from "./reportsStyles";

const labels: Record<typeof sftpActions[number], string> = {
  CREATE: "Thêm kết nối", UPDATE: "Sửa kết nối", DELETE: "Xóa kết nối", TEST: "Kiểm tra kết nối",
  LIST: "Mở thư mục", READ_FILE: "Xem mã", UPDATE_FILE: "Lưu mã", UPLOAD_FILE: "Tải file lên", DELETE_FILE: "Xóa file",
};
const events: Record<string, string> = {
  uploaded: "Đã tải lên", published: "Đã đăng", rejected: "Từ chối", FILE_EXISTS: "Trùng tên",
  UPLOAD_FAILED: "Tải lên thất bại", DESTINATION_CHANGED: "Đích đã thay đổi",
};
const date = (iso: string) => new Date(iso).toLocaleString("vi-VN");
const result = (ok: boolean, text: string) => <strong className={ok
  ? "text-emerald-300 [[data-theme=light]_&]:text-emerald-800"
  : "text-rose-300 [[data-theme=light]_&]:text-rose-800"}>{text}</strong>;

const reviews: TableColumn<BannerReview>[] = [
  { key: "date", header: "Thời gian duyệt", render: row => date(row.updatedAt) },
  { key: "banner", header: "Banner", render: row => <details>
    <summary className="cursor-pointer font-semibold">{row.files[0].name} · {row.files.length} file</summary>
    <p>Gửi lúc {date(row.createdAt)}</p>
    {row.files.map(file => <div key={file.name}>{file.name} · {(file.size / 1024).toFixed(1)} KiB</div>)}
    {row.history.map((event, index) => <p key={index}>{date(event.at)} · {event.admin} · {events[event.action] ?? event.action} {event.detail}</p>)}
  </details> },
  { key: "owner", header: "Người gửi", render: row => <span title={row.ownerId}>{row.ownerLabel || row.ownerId}</span> },
  { key: "admin", header: "Admin", render: row => row.admin ?? "—" },
  { key: "status", header: "Kết quả", render: row => result(row.status === "published", row.status === "published" ? "Đã đăng" : "Từ chối") },
  { key: "detail", header: "Thư mục đích / Lý do", render: row => <>
    {row.reason || (row.destination ? row.destination.label + " · " + row.destination.directory : "—")}
    {row.status === "published" && <Link className="block font-semibold underline" to={"/ad-demo?banner=" + row.id}>Mở trong Ad Demo</Link>}
  </> },
];
const operations: TableColumn<SftpActivityPage["rows"][number]>[] = [
  { key: "date", header: "Thời gian", render: row => date(row.createdAt) },
  { key: "actor", header: "Admin", render: row => <span title={row.userId}>{row.userLabel}</span> },
  { key: "action", header: "Thao tác", render: row => labels[row.action as keyof typeof labels] ?? row.action },
  { key: "connection", header: "Kết nối", render: row => row.connection },
  { key: "path", header: "Đường dẫn", render: row => row.path ?? "—" },
  { key: "success", header: "Kết quả", render: row => result(row.success, row.success ? "Thành công" : "Thất bại") },
];

type Page = { tab: "reviews"; data: BannerList } | { tab: "sftp"; data: SftpActivityPage };
export function AdminLog({ tab }: { tab: Page["tab"] }) {
  const { getToken } = useAuth();
  const [filter, setFilter] = useState({ userId: "", action: "" });
  const [pages, setPages] = useState<string[]>([]);
  const [page, setPage] = useState<Page>();
  const [failed, setFailed] = useState(false);
  const cursor = pages.at(-1);
  useEffect(() => {
    const controller = new AbortController();
    void (async () => {
      const token = await getToken();
      if (!token) throw Error("No session");
      const params = new URLSearchParams();
      if (cursor) params.set("cursor", cursor);
      if (filter.action) params.set("action", filter.action);
      if (filter.userId) params.set("userId", filter.userId);
      const options = { signal: controller.signal, headers: { Authorization: "Bearer " + token } };
      const response: Page = tab === "reviews"
        ? { tab, data: await request<BannerList>("/api/banners/admin?history=1&" + params, options) }
        : { tab, data: await request<SftpActivityPage>("/api/admin/sftp/connections/activity?" + params, options) };
      if (!controller.signal.aborted) setPage(response);
    })().catch(() => { if (!controller.signal.aborted) setFailed(true); });
    return () => controller.abort();
  }, [getToken, tab, filter, cursor]);
  function reload(stack: string[], next = filter) {
    setPage(undefined);
    setFailed(false);
    setPages(stack);
    setFilter({ ...next });
  }
  const next = page?.data.next;
  return <>
    <form className="mb-4 flex flex-wrap items-center gap-3" onSubmit={event => {
      event.preventDefault();
      const fields = new FormData(event.currentTarget);
      reload([], { action: String(fields.get("action") ?? ""), userId: String(fields.get("userId") ?? "").trim() });
    }} onReset={() => reload([], { userId: "", action: "" })}>
      {tab === "sftp" && <>
        <select name="action" aria-label="Thao tác SFTP" className="rounded-lg border border-[var(--ws-border)] bg-[var(--ws-panel)] p-2">
          <option value="">Tất cả thao tác</option>
          {sftpActions.map(action => <option key={action} value={action}>{labels[action]}</option>)}
        </select>
        <input name="userId" aria-label="Clerk ID của Admin" placeholder="Admin ID · user_…" pattern="user_[a-zA-Z0-9]{1,128}"
          className="max-w-full rounded-lg border border-[var(--ws-border)] bg-[var(--ws-panel)] p-2" />
        <Button variant="primary" type="submit">Lọc hoạt động</Button>
        {(filter.action || filter.userId) && <Button type="reset">Xóa bộ lọc</Button>}
      </>}
      <Button onClick={() => reload([])}>Làm mới</Button>
    </form>
    {failed && <Alert variant="error">Không tải được hoạt động. Kiểm tra quyền Admin và thử lại.</Alert>}
    {!page && !failed && <p role="status">Đang tải hoạt động…</p>}
    {page?.tab === "reviews" && <Table columns={reviews} data={page.data.rows} getRowKey={row => row.id}
      caption="Lịch sử duyệt banner" emptyMessage="Chưa có banner đã duyệt." />}
    {page?.tab === "sftp" && <Table columns={operations} data={page.data.rows} getRowKey={row => row.id}
      caption="Hoạt động SFTP" emptyMessage="Chưa có thao tác phù hợp." />}
    {page && <nav className={reportsStyles.reportsToolbar} aria-label="Phân trang hoạt động">
      <Button disabled={!cursor} onClick={() => reload(pages.slice(0, -1))}>Trang trước</Button>
      <span>Trang {pages.length + 1}</span>
      <Button disabled={!next} onClick={() => next && reload([...pages, next])}>Trang sau</Button>
    </nav>}
  </>;
}
