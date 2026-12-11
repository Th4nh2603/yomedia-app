import { useAuth, useUser } from "@clerk/react";
import { useEffect, useState } from "react";
import type { UploadActivityRow } from "@yomedia-app/shared";
import { Alert } from "../../components/ui/Alert";
import { Button } from "../../components/ui/Button";
import { Card, CardHeader } from "../../components/ui/Card";
import { StatCard } from "../../components/ui/StatCard";
import { Table, type TableColumn } from "../../components/ui/Table";
import { workspaceStyles } from "../../components/workspace/workspaceStyles";
import { loadUploadActivity } from "../upload-activity";
import { reportsStyles } from "./reportsStyles";

const actions = { add: "Thêm file", process: "Xử lý file", download: "Yêu cầu tải kết quả" };
const statuses = {
  accepted: "Đã thêm", rejected: "Bị từ chối", started: "Bắt đầu", success: "Thành công",
  partial: "Thành công một phần", failed: "Thất bại", cancelled: "Đã hủy", requested: "Đã yêu cầu",
};
const fileTypes = { image: "Ảnh", javascript: "JS", html: "HTML", video: "Video", other: "Khác" };
const reasons = { empty: "File rỗng", too_large: "Vượt giới hạn dung lượng", unsupported: "Định dạng không hỗ trợ", invalid: "File không hợp lệ" };
const dateFormat = new Intl.DateTimeFormat("vi-VN", { dateStyle: "short", timeStyle: "short" });
const reportColumns = (user: ReturnType<typeof useUser>["user"]): readonly TableColumn<UploadActivityRow>[] => [
  { key: "time", header: "Thời gian", render: row => dateFormat.format(new Date(row.createdAt)) },
  { key: "user", header: "Người thực hiện", render: row => {
    if (!user || user.id !== row.ownerId) return row.ownerId ?? "—";
    return user.primaryEmailAddress?.emailAddress || user.username || user.fullName || row.ownerId;
  } },
  { key: "ip", header: "Địa chỉ IP", render: row => row.ipAddress ?? "—" },
  { key: "action", header: "Thao tác", render: row => actions[row.action] },
  { key: "files", header: "File", render: row => `${row.fileCount} · ${row.fileTypes.map(type => fileTypes[type]).join(", ")}` },
  { key: "status", header: "Kết quả", render: row => row.action === "add" && row.reason
    ? `${statuses[row.status]} · ${reasons[row.reason]}` : statuses[row.status] },
];

export default function Reports() {
  const { getToken } = useAuth();
  const { user } = useUser();
  const [rows, setRows] = useState<UploadActivityRow[]>([]);
  const [state, setState] = useState<"loading" | "loaded" | "error">("loading");
  const [refresh, setRefresh] = useState(0);
  const [loadedAt, setLoadedAt] = useState(0);
  const [period, setPeriod] = useState(30);
  const [status, setStatus] = useState("");

  useEffect(() => {
    const controller = new AbortController();
    void (async () => {
      try {
        const token = await getToken();
        if (!token) throw new Error("No Clerk session");
        const events = await loadUploadActivity(token, controller.signal);
        if (!controller.signal.aborted) {
          setRows(events);
          setLoadedAt(Date.now());
          setState("loaded");
        }
      } catch {
        if (!controller.signal.aborted) setState("error");
      }
    })();
    return () => controller.abort();
  }, [getToken, refresh]);

  const cutoff = loadedAt - period * 86400000;
  const recent = rows.filter(row => Date.parse(row.createdAt) >= cutoff);
  const visible = recent.filter(row => !status || row.status === status);
  return <div className={reportsStyles.reportsPage}>
    <div className={workspaceStyles.wsPageHeading}><div>
      <h1>Hoạt động xử lý file</h1>
      <p>Hiển thị tối đa 100 sự kiện gần nhất của bạn.</p>
    </div></div>
    <div className={reportsStyles.reportsToolbar}>
      <label>Thời gian{" "}<select value={period} onChange={event => setPeriod(Number(event.target.value))}>
        <option value={7}>7 ngày</option><option value={30}>30 ngày</option><option value={90}>90 ngày</option>
      </select></label>
      <Button type="button" disabled={state === "loading"} onClick={() => {
        setState("loading");
        setRefresh(value => value + 1);
      }}>Làm mới</Button>
    </div>
    {state === "loading" && <p role="status">Đang tải lịch sử…</p>}
    {state === "error" && <Alert variant="error">Không tải được lịch sử. Hãy thử làm mới.</Alert>}
    {state === "loaded" && <>
      <div className={workspaceStyles.wsStats}>
        <StatCard title="Lượt xử lý" value={String(recent.filter(row => row.status === "started").length)} tone="blue" />
        <StatCard title="Lượt có kết quả" value={String(recent.filter(row => row.status === "success" || row.status === "partial").length)} tone="cyan" />
        <StatCard title="Yêu cầu tải xuống" value={String(recent.filter(row => row.action === "download").length)} tone="purple" />
      </div>
      <Card>
        <CardHeader title="Lịch sử thao tác" action={<label>Kết quả{" "}
          <select value={status} onChange={event => setStatus(event.target.value)}>
            <option value="">Tất cả</option>
            {Object.entries(statuses).map(([value, label]) => <option key={value} value={value}>{label}</option>)}
          </select>
        </label>} />
        <Table columns={reportColumns(user)} data={visible} getRowKey={row => row.id}
          caption="Lịch sử thao tác xử lý file" emptyMessage="Chưa có hoạt động trong bộ lọc này." />
      </Card>
    </>}
  </div>;
}
