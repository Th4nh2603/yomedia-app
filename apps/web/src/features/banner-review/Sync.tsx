import { useAuth } from "@clerk/react";
import { useCallback, useEffect, useState } from "react";
import { outbox, type Draft } from "./outbox";
import { refreshReviews, wake } from "./syncQueue";
export function LocalSyncStatus() {
  const { userId } = useAuth();
  const [drafts, setDrafts] = useState<Draft[]>([]);
  const [sending, setSending] = useState("");
  const [waiting, setWaiting] = useState("Chờ kết nối");
  const load = useCallback(async (signal: AbortSignal) => {
    if (!userId) return;
    const local = await outbox.list(userId).catch(() => []);
    if (!signal.aborted) setDrafts(local);
  }, [userId]);
  useEffect(() => {
    const controller = new AbortController();
    function update(event?: Event) {
      if (event instanceof CustomEvent) setSending(event.detail);
      void load(controller.signal).catch(() => {});
    }
    const delayed = (event: Event) => { if (event instanceof CustomEvent) setWaiting(event.detail); };
    update();
    window.addEventListener("banner-waiting", delayed);
    window.addEventListener("banner-sync", update);
    window.addEventListener(wake, update);
    return () => {
      controller.abort();
      window.removeEventListener("banner-waiting", delayed);
      window.removeEventListener("banner-sync", update);
      window.removeEventListener(wake, update);
    };
  }, [load]);
  if (!drafts.length) return null;
  return <div className="my-3">
    <ul aria-live="polite">
      {drafts.map(d => <li key={d.key}>{d.files[0].name} · {d.failure || (sending === d.key ? "Đang đồng bộ…" : waiting + " · tự thử lại sau 30 giây")}
        {d.failure && <button type="button" onClick={async () => {
          await outbox.remove(d); refreshReviews();
        }}> · Xóa bản lỗi</button>}
      </li>)}
    </ul>
    {!sending && drafts.some(d => !d.failure) && <button type="button" onClick={refreshReviews}>Đồng bộ lại</button>}
  </div>;
}
