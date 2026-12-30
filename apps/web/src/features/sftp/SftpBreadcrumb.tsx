type Props = {
  root: string;
  path: string;
  busy: boolean;
  onBrowse(path: string): void;
};

export function SftpBreadcrumb({ root, path, busy, onBrowse }: Props) {
  const parts = path.split("/").filter(Boolean);
  return <header>
    <nav aria-label="Đường dẫn SFTP">
      <button disabled={busy} onClick={() => onBrowse("/")}>{root}</button>
      {parts.map((part, i) => <button key={i} disabled={busy}
        onClick={() => onBrowse("/" + parts.slice(0, i + 1).join("/"))}>› {part}</button>)}
    </nav>
    <button disabled={busy} onClick={() => onBrowse(path)}>Làm mới</button>
  </header>;
}
