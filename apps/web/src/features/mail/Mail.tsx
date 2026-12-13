import { useAuth } from "@clerk/react";
import { useCallback, useEffect, useRef, useState } from "react";
import { Alert } from "../../components/ui/Alert";
import { Button } from "../../components/ui/Button";
import { Card } from "../../components/ui/Card";
import { MailApiError, mailRequest, type MailAccount, type MailDetail, type MailPage, type MailRow } from "./mailApi";
import { addressPreview, replyTargets } from "./recipients";

type ComposeMode = "new" | "reply" | "reply-all" | "forward";
type Compose = { mode: ComposeMode; source?: MailDetail; to: string; cc: string; subject: string; content: string; key: string };
const newKey = () => crypto.randomUUID();

function errorText(error: unknown): string {
  if (error instanceof MailApiError) {
    if (error.status === 404) return "Mail chưa được bật trên backend local.";
    if (error.code === "mail_reconnect_required" || error.code === "mail_not_connected") return "Phiên Outlook đã hết hạn. Hãy kết nối lại.";
    if (error.code === "invalid_recipients") return "Địa chỉ người nhận không hợp lệ.";
    if (error.code === "mail_send_rate_limited") return "Bạn đã gửi quá 10 yêu cầu trong một phút. Hãy đợi trước khi gửi tiếp.";
    if (error.code === "mail_provider_error") return "Outlook đang không phản hồi. Hãy thử lại sau.";
  }
  return "Không hoàn tất được thao tác Mail. Hãy thử lại.";
}

function addresses(raw: string): string[] {
  return raw.split(/[;,\n]/).map(item => item.trim()).filter(Boolean);
}

function label(address?: { name?: string; address?: string } | null) {
  return address?.name || address?.address || "Không rõ";
}

export default function Mail() {
  const { getToken, userId } = useAuth();
  const [account, setAccount] = useState<MailAccount>();
  const [folder, setFolder] = useState<"inbox" | "sent">("inbox");
  const [rows, setRows] = useState<MailRow[]>([]);
  const [cursor, setCursor] = useState<string | null>(null);
  const [detail, setDetail] = useState<MailDetail>();
  const [compose, setCompose] = useState<Compose>();
  const [loading, setLoading] = useState(false);
  const [sending, setSending] = useState(false);
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");
  const detailRequest = useRef<AbortController | null>(null);

  const token = useCallback(async () => {
    const value = await getToken();
    if (!value) throw new Error("No Clerk session");
    return value;
  }, [getToken]);

  const loadAccount = useCallback(async (signal?: AbortSignal) => {
    const bearer = await token();
    try {
      // The OAuth callback leaves a short-lived binding cookie. A missing cookie is harmless.
      await mailRequest<MailAccount>("/api/mail/account/confirm", bearer, { method: "POST", signal });
    } catch (reason) { if (signal?.aborted) return; if (!(reason instanceof MailApiError) || reason.code !== "invalid_oauth_transaction") throw reason; }
    const value = await mailRequest<MailAccount>("/api/mail/account", bearer, { signal });
    if (!signal?.aborted) setAccount(value);
  }, [token]);

  useEffect(() => {
    const controller = new AbortController();
    detailRequest.current?.abort();
    setAccount(undefined); setRows([]); setDetail(undefined); setCompose(undefined);
    setError(window.location.hash.includes("connect=failed") ? "Kết nối Microsoft không hoàn tất. Hãy thử lại." : "");
    void loadAccount(controller.signal).catch(reason => { if (!controller.signal.aborted) setError(errorText(reason)); });
    return () => { controller.abort(); detailRequest.current?.abort(); };
  }, [userId, loadAccount]);

  const loadPage = useCallback(async (next?: string, append = false, signal?: AbortSignal) => {
    setLoading(true); setError("");
    try {
      const bearer = await token();
      const result = await mailRequest<MailPage>(`/api/mail/${folder}${next ? `?cursor=${encodeURIComponent(next)}` : ""}`, bearer, { signal });
      if (!signal?.aborted) { setRows(old => append ? [...old, ...result.rows] : result.rows); setCursor(result.cursor); }
    } catch (reason) { if (!signal?.aborted) setError(errorText(reason)); }
    finally { if (!signal?.aborted) setLoading(false); }
  }, [folder, token]);

  useEffect(() => {
    if (!account?.connected) return;
    const controller = new AbortController();
    detailRequest.current?.abort();
    setRows([]); setCursor(null); setDetail(undefined);
    void loadPage(undefined, false, controller.signal);
    return () => { controller.abort(); detailRequest.current?.abort(); };
  }, [account?.connected, folder, loadPage]);

  async function connect() {
    setError("");
    try {
      const result = await mailRequest<{ url: string }>("/api/mail/connect", await token(), { method: "POST" });
      window.location.assign(result.url);
    } catch (reason) { setError(errorText(reason)); }
  }

  async function disconnect() {
    setError("");
    try {
      await mailRequest<void>("/api/mail/account", await token(), { method: "DELETE" });
      detailRequest.current?.abort();
      setAccount({ connected: false }); setRows([]); setDetail(undefined); setCompose(undefined);
    } catch (reason) { setError(errorText(reason)); }
  }

  async function open(row: MailRow) {
    detailRequest.current?.abort();
    const controller = new AbortController();
    detailRequest.current = controller;
    setError(""); setDetail(undefined);
    try {
      const message = await mailRequest<MailDetail>(`/api/mail/messages/${encodeURIComponent(row.id)}`, await token(), { signal: controller.signal });
      if (!controller.signal.aborted) setDetail(message);
    } catch (reason) { if (!controller.signal.aborted) setError(errorText(reason)); }
  }

  function startCompose(mode: ComposeMode, source?: MailDetail) {
    setNotice(""); setError("");
    setCompose({ mode, source, to: mode === "reply" && source ? replyTargets(source, false, account?.connected ? account.label : undefined).map(item => item.address).join(", ") : "", cc: "",
      subject: mode === "new" ? "" : mode === "forward" ? `Fwd: ${source?.subject ?? ""}` : `Re: ${source?.subject ?? ""}`,
      content: "", key: newKey() });
  }

  async function send() {
    if (!compose || sending) return;
    const target = compose.mode === "new" ? "/api/mail/send" : `/api/mail/messages/${encodeURIComponent(compose.source!.id)}/${compose.mode}`;
    const recipientPreview = compose.mode === "reply" || compose.mode === "reply-all"
      ? replyTargets(compose.source!, compose.mode === "reply-all", account?.connected ? account.label : undefined).map(addressPreview).join(", ")
      : addresses(compose.to).join(", ");
    if (!recipientPreview) { setError("Không xác định được người nhận. Hãy kiểm tra thư trước khi gửi."); return; }
    if (!window.confirm(`Gửi ${compose.mode === "new" ? "thư" : compose.mode === "forward" ? "thư chuyển tiếp" : "trả lời"} tới ${recipientPreview}?`)) return;
    setSending(true); setError("");
    try {
      const result = await mailRequest<{ status: "accepted" | "unknown" }>(target, await token(), {
        method: "POST", headers: { "Idempotency-Key": compose.key },
        body: JSON.stringify({ to: addresses(compose.to), cc: addresses(compose.cc), subject: compose.subject, content: compose.content }),
      });
      if (result.status === "accepted") { setNotice("Outlook đã nhận yêu cầu gửi. Việc phát thư tới người nhận chưa được xác nhận."); setCompose(undefined); }
      else setNotice("Chưa xác định được kết quả gửi. Hãy kiểm tra Sent trước khi thử lại.");
    } catch (reason) { setError(errorText(reason)); }
    finally { setSending(false); }
  }

  return <div className="mx-auto max-w-6xl space-y-5 p-5 text-[color:var(--ws-text)]">
    <header className="flex flex-wrap items-center justify-between gap-3"><div><h1 className="text-2xl font-semibold">Mail</h1><p className="text-sm opacity-75">Outlook Microsoft 365 của bạn</p></div>
      {account?.connected && <Button type="button" onClick={() => startCompose("new")}>Soạn thư</Button>}</header>
    {error && <Alert variant="error" onClose={() => setError("")}>{error}</Alert>}
    {notice && <Alert variant="info" onClose={() => setNotice("")}>{notice}</Alert>}
    {!account && !error && <p role="status">Đang kiểm tra kết nối Outlook…</p>}
    {account && !account.connected && <Card className="space-y-3 p-5"><h2 className="text-lg font-semibold">Kết nối Outlook</h2><p>Đăng nhập bằng tài khoản Microsoft 365 công ty để xem và gửi thư.</p><Button type="button" onClick={() => void connect()}>Kết nối Microsoft</Button></Card>}
    {account?.connected && <>
      <div className="flex flex-wrap items-center justify-between gap-3"><p className="text-sm">Đã kết nối: {account.label}</p><div className="flex gap-2"><Button variant="ghost" type="button" onClick={() => void connect()}>Đổi tài khoản</Button><Button variant="ghost" type="button" onClick={() => void disconnect()}>Ngắt kết nối</Button></div></div>
      <Alert variant="info">Phát hiện @mention sẽ được bổ sung sau. Trang Mail hiện hỗ trợ đọc và gửi thư.</Alert>
      <div className="grid gap-4 md:grid-cols-[minmax(260px,38%)_1fr]">
        <Card className="min-h-[400px] p-4"><div className="mb-4 flex items-center justify-between gap-2"><div role="group" aria-label="Thư mục Mail" className="flex gap-2"><Button type="button" variant={folder === "inbox" ? "primary" : "ghost"} aria-pressed={folder === "inbox"} onClick={() => setFolder("inbox")}>Inbox</Button><Button type="button" variant={folder === "sent" ? "primary" : "ghost"} aria-pressed={folder === "sent"} onClick={() => setFolder("sent")}>Sent</Button></div><Button type="button" variant="ghost" disabled={loading} onClick={() => void loadPage()}>Làm mới</Button></div>
          {loading && <p role="status">Đang tải thư…</p>}
          {!loading && rows.length === 0 && <p>Không có thư trong thư mục này.</p>}
          <ul className="divide-y divide-white/10">{rows.map(row => <li key={row.id}><button type="button" className="w-full p-3 text-left hover:bg-white/5 focus-visible:outline" onClick={() => void open(row)}><span className="block truncate font-semibold">{folder === "inbox" ? label(row.from) : row.to.map(label).join(", ")}</span><span className="block truncate">{row.subject || "(Không có tiêu đề)"}</span><time className="text-xs opacity-70" dateTime={row.receivedAt ?? row.sentAt ?? undefined}>{row.receivedAt || row.sentAt ? new Date(row.receivedAt ?? row.sentAt!).toLocaleString("vi-VN") : ""}</time>{!row.isRead && folder === "inbox" && <span className="ml-2 text-xs">Chưa đọc</span>}</button></li>)}</ul>
          {cursor && <Button variant="ghost" type="button" disabled={loading} onClick={() => void loadPage(cursor, true)}>Tải thêm</Button>}</Card>
        <Card className="min-h-[400px] whitespace-pre-wrap p-5">{detail ? <><h2 className="text-xl font-semibold">{detail.subject || "(Không có tiêu đề)"}</h2><p className="mt-3 text-sm">Từ: {label(detail.from)}</p>{detail.replyTo.length > 0 && <p className="text-sm">Reply-To: {detail.replyTo.map(addressPreview).join(", ")}</p>}<p className="text-sm">Đến: {detail.to.map(label).join(", ")}</p>{detail.cc.length > 0 && <p className="text-sm">Cc: {detail.cc.map(label).join(", ")}</p>}<div className="my-5 border-t border-white/10 pt-5">{detail.body}</div><div className="flex flex-wrap gap-2"><Button type="button" onClick={() => startCompose("reply", detail)}>Trả lời</Button><Button type="button" variant="ghost" onClick={() => startCompose("reply-all", detail)}>Trả lời tất cả</Button><Button type="button" variant="ghost" onClick={() => startCompose("forward", detail)}>Chuyển tiếp</Button></div></> : <p>Chọn một thư để xem nội dung.</p>}</Card>
      </div>
    </>}
    {compose && <Card className="space-y-3 p-5"><h2 className="text-lg font-semibold">{compose.mode === "new" ? "Soạn thư" : compose.mode === "forward" ? "Chuyển tiếp" : "Trả lời"}</h2>
      {(compose.mode === "new" || compose.mode === "forward") && <label className="block">Đến<input className="mt-1 block w-full rounded border border-white/20 bg-transparent p-2" value={compose.to} onChange={event => setCompose({ ...compose, to: event.target.value })} placeholder="email@company.com" /></label>}
      {compose.mode === "new" && <><label className="block">Cc<input className="mt-1 block w-full rounded border border-white/20 bg-transparent p-2" value={compose.cc} onChange={event => setCompose({ ...compose, cc: event.target.value })} /></label><label className="block">Tiêu đề<input className="mt-1 block w-full rounded border border-white/20 bg-transparent p-2" value={compose.subject} onChange={event => setCompose({ ...compose, subject: event.target.value })} /></label></>}
      {(compose.mode === "reply" || compose.mode === "reply-all") && compose.source && <p>Người nhận dự kiến: {replyTargets(compose.source, compose.mode === "reply-all", account?.connected ? account.label : undefined).map(addressPreview).join(", ") || "Không xác định"}. Outlook quyết định danh sách nhận cuối cùng.</p>}
      <label className="block">Nội dung<textarea className="mt-1 block min-h-40 w-full rounded border border-white/20 bg-transparent p-2" value={compose.content} onChange={event => setCompose({ ...compose, content: event.target.value })} /></label>
      <div className="flex gap-2"><Button type="button" disabled={sending} onClick={() => void send()}>{sending ? "Đang gửi…" : "Gửi"}</Button><Button type="button" variant="ghost" disabled={sending} onClick={() => setCompose(undefined)}>Hủy</Button></div></Card>}
  </div>;
}
