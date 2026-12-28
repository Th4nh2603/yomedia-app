import { PageHeading } from "../../components/workspace/PageHeading";
import { useAuth } from "@clerk/react";
import { useEffect, useState } from "react";
import type { UploadActivityRow } from "@yomedia-app/shared";
import { Alert } from "../../components/ui/Alert";
import { Button } from "../../components/ui/Button";
import { Table } from "../../components/ui/Table";
import { request } from "../../shared/api/http";
import { reportColumns } from "./reportColumns";
import { reportsStyles } from "./reportsStyles";
import { useSearchParams } from "react-router";
import { AdminLog } from "./AdminLog";

type AdminActivityPage = {
  rows: (UploadActivityRow & { ownerLabel: string | null })[];
  hasNext: boolean;
};

export function AdminReports() {
  const [params, setParams] = useSearchParams();
  const tab = params.get("tab");
  const active = tab === "reviews" || tab === "sftp" ? tab : "banner";
  return <div className={reportsStyles.reportsPage}>
    <PageHeading title="System Activity" description="Theo dõi hoạt động xử lý file, duyệt banner và thao tác SFTP." />
    <nav aria-label="Nhóm hoạt động" className={reportsStyles.reportsPeriods + " my-5 w-fit max-w-full flex-wrap"}>
      {Object.entries({ banner: "Banner File", reviews: "Lịch sử duyệt", sftp: "SFTP" }).map(([id, label]) =>
        <Button key={id} aria-pressed={active === id} variant={active === id ? "primary" : "ghost"}
          onClick={() => setParams(id === "banner" ? {} : { tab: id })}>{label}</Button>)}
    </nav>
    {active === "banner" ? <BannerActivity /> : <AdminLog key={active} tab={active} />}
  </div>;
}

function BannerActivity() {
  const { getToken } = useAuth();
  const [query, setQuery] = useState({ ownerId: "", page: 1 });
  const [result, setResult] = useState<AdminActivityPage>();
  const [failed, setFailed] = useState(false);

  useEffect(() => {
    const controller = new AbortController();
    void (async () => {
      try {
        const token = await getToken();
        if (!token) throw new Error("No Clerk session");
        const params = new URLSearchParams({ page: String(query.page) });
        if (query.ownerId) params.set("ownerId", query.ownerId);
        const data = await request<AdminActivityPage>(`/api/admin/upload-activity?${params}`, {
          signal: controller.signal,
          headers: { Authorization: `Bearer ${token}` },
        });
        if (!controller.signal.aborted) setResult(data);
      } catch {
        if (!controller.signal.aborted) setFailed(true);
      }
    })();
    return () => controller.abort();
  }, [getToken, query]);

  function showPage(ownerId: string, page: number) {
    setResult(undefined);
    setFailed(false);
    setQuery({ ownerId, page });
  }

  const labels = new Map(result?.rows.map(row => [row.id, row.ownerLabel]));
  return <>
    <form className={reportsStyles.reportsToolbar} onSubmit={event => {
      event.preventDefault();
      const ownerId = String(new FormData(event.currentTarget).get("ownerId") ?? "").trim();
      showPage(ownerId, 1);
    }}>
      <label>Clerk user ID{" "}<input key={query.ownerId} name="ownerId" defaultValue={query.ownerId}
        pattern="user_[a-zA-Z0-9]{1,128}" placeholder="user_…" /></label>
      <Button type="submit">Lọc hoạt động</Button>
      {query.ownerId && <Button type="button" onClick={() => showPage("", 1)}>Xóa bộ lọc</Button>}
    </form>
    {failed && <Alert variant="error">Không tải được hoạt động quản trị. Kiểm tra quyền truy cập hoặc thử lại.</Alert>}
    {!result && !failed && <p role="status">Đang tải hoạt động…</p>}
    {result && <>
      <Table columns={reportColumns(row => {
        const label = labels.get(row.id) ?? row.ownerId ?? "—";
        return row.ownerId && label !== row.ownerId ? `${label} · ${row.ownerId}` : label;
      })} data={result.rows} getRowKey={row => row.id}
      caption="Hoạt động xử lý file" emptyMessage="Chưa có hoạt động phù hợp." />
      <nav className={reportsStyles.reportsToolbar} aria-label="Phân trang hoạt động">
        <Button disabled={query.page === 1} onClick={() => showPage(query.ownerId, query.page - 1)}>Trang trước</Button>
        <span>Trang {query.page}</span>
        <Button disabled={!result.hasNext} onClick={() => showPage(query.ownerId, query.page + 1)}>Trang sau</Button>
      </nav>
    </>}
  </>;
}
