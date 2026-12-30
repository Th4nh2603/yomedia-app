import { useMemo } from "react";
import { sortedEntries } from "./sort";
import { SftpSourcePath, type SftpListing } from "@yomedia-app/shared";
import { Icon } from "../../components/workspace/WorkspaceLayout";

export type DemoFile = { source: string; html: string; videos: string[] };
export type FilePicker = { selected?: DemoFile; onPick(file: DemoFile): void };

type Props = {
  data: SftpListing;
  busy: boolean;
  picker?: FilePicker;
  onBrowse(path: string): void;
  onDelete?(name: string): void;
  onViewCode(path: string): void;
};

const entryTypes = {
  directory: { label: "Thư mục", icon: "folder" },
  file: { label: "Tệp", icon: "report" },
  link: { label: "Liên kết", icon: "link" },
};

export function SftpFileList({ data, busy, picker, onBrowse, onDelete, onViewCode }: Props) {
  const parts = data.path.split("/").filter(Boolean);
  const entries = useMemo(() => sortedEntries(data.items), [data.items]);
  return <>
    <div className="scroll"><table><thead><tr><th>Tên</th><th>Loại</th><th>Byte</th><th>Cập nhật</th><th>Quyền</th>{onDelete && <th>Thao tác</th>}</tr></thead>
      <tbody>{entries.map(item => {
        const editable = item.type === "file" && !item.name.includes("/") && SftpSourcePath.safeParse("/" + item.name).success;
        const html = picker && editable && /\.html$/i.test(item.name);
        const selected = !!html && picker?.selected?.source === data.publicSource && picker?.selected?.html === item.name;
        return <tr key={item.name} className={selected ? "demo-selected" : undefined}>
        <td>{item.type === "directory" ? <button disabled={busy} onClick={() => onBrowse("/" + [...parts, item.name].join("/"))}>{item.name}</button>
          : editable ?
            <>{html && picker && <button disabled={busy || !data.publicSource} aria-pressed={selected}
              onClick={() => data.publicSource && picker.onPick({
                source: data.publicSource, html: item.name,
                videos: data.items.filter(entry => entry.type === "file" && /\.(mp4|webm|mov)$/i.test(entry.name)).map(entry => entry.name),
              })}>{item.name}{selected && " ✓"}</button>}
            <button disabled={busy} aria-label={"Xem mã " + item.name} onClick={() => onViewCode("/" + [...parts, item.name].join("/"))}>{html ? " · " : item.name + " · "}Xem mã</button></> : item.name}</td>
        <td><span role="img" aria-label={entryTypes[item.type].label} title={entryTypes[item.type].label}
          className={item.type === "directory" ? "sftp-folder" : undefined}>
          <Icon name={entryTypes[item.type].icon} />
        </span></td>
        <td>{item.size?.toLocaleString("vi-VN") ?? "—"}</td><td>{new Date(item.modifiedAt).toLocaleString("vi-VN")}</td><td>{item.permissions}</td>
        {onDelete && <td>{item.type === "file" && !item.name.includes("/") &&
          <button type="button" className="sftp-delete-file" disabled={busy}
            aria-label={"Xóa file " + item.name} onClick={() => onDelete(item.name)}>Xóa</button>}</td>}
      </tr>;
      })}</tbody></table></div>
    {picker && <small>{data.items.length} mục · Thả file vào bảng · Video dưới 300 MB được xử lý theo Settings · Tải lên tối đa 25 MiB/file</small>}
    {!data.items.length && <p>Thư mục trống.</p>}
  </>;
}
