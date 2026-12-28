import { useAuth } from "@clerk/react";
import { bannerNames, sftpUploadLimit } from "@yomedia-app/shared";
import { useEffect, useState } from "react";
import { reviewRequest, ReviewFailure } from "./api";
import { outbox } from "./outbox";

export const wake = "banner-queue-change";
export function refreshReviews() { window.dispatchEvent(new Event(wake)); }
export async function enqueueBanner(owner: string, files: File[]) {
  if (!bannerNames.safeParse(files.map(file => file.name)).success)
    return "Chưa thể gửi duyệt. Cần 1 HTML, 1 JS và tối đa 6 video với tên hợp lệ.";
  if (files.some(file => !file.size || file.size > sftpUploadLimit))
    return "Chưa thể gửi duyệt. File phải có dữ liệu và tối đa 25 MiB.";
  try {
    await outbox.put({ owner, key: crypto.randomUUID(), files, created: Date.now() });
    refreshReviews();
    return "";
  } catch { return "Không lưu được hàng đợi trên trình duyệt. Hãy Download để giữ bản sao."; }
}

export function useBannerSync(admin: boolean) {
  const { userId, getToken } = useAuth();
  const [pending, setPending] = useState(0);
  useEffect(() => {
    if (!userId) return;
    const owner = userId;
    const controller = new AbortController();
    const { signal } = controller;
    let busy = false;
    let rerun = false;
    async function sync() {
      if (busy) { rerun = true; return; }
      busy = true;
      try {
        if (admin) {
          void reviewRequest(getToken, "/admin?count=1", { signal })
            .then(r => r.json()).then(data => { if (!signal.aborted) setPending(data.pending); })
            .catch(() => {});
        }
        for (const draft of await outbox.list(owner)) {
          if (signal.aborted || draft.failure) continue;
          const form = new FormData();
          form.append("names", JSON.stringify(draft.files.map(file => file.name)));
          draft.files.forEach((file, index) => form.append("files", file, String(index)));
          window.dispatchEvent(new CustomEvent("banner-sync", { detail: draft.key }));
          try {
            const result = await reviewRequest(getToken, "/" + draft.key + "?owner=" + encodeURIComponent(owner), {
              method: "POST", body: form, signal: AbortSignal.any([signal, AbortSignal.timeout(300000)])
            });
            if (!(await result.json()).id) break;
            await outbox.remove(draft);
            if (admin) rerun = true;
          } catch (error) {
            if (!(error instanceof ReviewFailure) || ![400, 413, 422].includes(error.status)) {
              const reason = error instanceof ReviewFailure && error.message === "SCANNER_UNAVAILABLE"
                ? "Đang chờ máy quét virus" : error instanceof ReviewFailure && error.message === "QUEUE_FULL"
                ? "Đã đủ 30 banner chờ duyệt" : "Chờ kết nối";
              window.dispatchEvent(new CustomEvent("banner-waiting", { detail: reason }));
              break;
            }
            draft.failure = error.status === 422 ? "Không qua kiểm tra virus" : "File không hợp lệ";
            await outbox.put(draft);
          }
        }
      } catch { /* IndexedDB may be unavailable. Enqueue reports this to the user. */ }
      finally {
        busy = false;
        if (!signal.aborted) {
          window.dispatchEvent(new CustomEvent("banner-sync", { detail: "" }));
          if (rerun) { rerun = false; void sync(); }
        }
      }
    }
    void sync();
    const timer = window.setInterval(sync, 30000);
    window.addEventListener(wake, sync);
    window.addEventListener("online", sync);
    return () => {
      controller.abort();
      window.clearInterval(timer);
      window.removeEventListener(wake, sync);
      window.removeEventListener("online", sync);
    };
  }, [userId, getToken, admin]);
  return pending;
}

export const statusLabel = { pending: "Chờ duyệt", partial: "Đã tải lên một phần", rejected: "Đã từ chối", published: "Đã đăng" };
