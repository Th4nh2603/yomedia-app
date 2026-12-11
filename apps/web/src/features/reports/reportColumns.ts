import type { UploadActivityRow } from "@yomedia-app/shared";
import type { TableColumn } from "../../components/ui/Table";

const actions = { add: "Thêm file", process: "Xử lý file", download: "Yêu cầu tải kết quả" };
export const statuses = {
  accepted: "Đã thêm", rejected: "Bị từ chối", started: "Bắt đầu", success: "Thành công",
  partial: "Thành công một phần", failed: "Thất bại", cancelled: "Đã hủy", requested: "Đã yêu cầu",
};
const fileTypes = { image: "Ảnh", javascript: "JS", html: "HTML", video: "Video", other: "Khác" };
const reasons = { empty: "File rỗng", too_large: "Vượt giới hạn dung lượng", unsupported: "Định dạng không hỗ trợ", invalid: "File không hợp lệ" };
const dateFormat = new Intl.DateTimeFormat("vi-VN", { dateStyle: "short", timeStyle: "short" });
export const reportColumns = (label: (row: UploadActivityRow) => string): readonly TableColumn<UploadActivityRow>[] => [
  { key: "time", header: "Thời gian", render: row => dateFormat.format(new Date(row.createdAt)) },
  { key: "user", header: "Người thực hiện", render: label },
  { key: "ip", header: "Địa chỉ IP", render: row => row.ipAddress ?? "—" },
  { key: "action", header: "Thao tác", render: row => actions[row.action] },
  { key: "files", header: "File", render: row => `${row.fileCount} · ${row.fileTypes.map(type => fileTypes[type]).join(", ")}` },
  { key: "status", header: "Kết quả", render: row => row.action === "add" && row.reason
    ? `${statuses[row.status]} · ${reasons[row.reason]}` : statuses[row.status] },
];
