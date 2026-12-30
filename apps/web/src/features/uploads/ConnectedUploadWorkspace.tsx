import { Button } from "../../components/ui/Button";
import { useConfirmation } from "../../components/ui/useConfirmation";
import { UserButton, useAuth, useClerk } from "@clerk/react";
import { type FormEvent, useCallback, useEffect, useState } from "react";
import { UploadResponseSchema } from "@yomedia-app/shared";
import { appStyles } from "../../shared/styles/appStyles";

type StoredFile = { id: string; name: string; bytes: number; status: "ready" | "deleting" };
type FilePage = { files: StoredFile[]; nextCursor: string | null };
const origin = import.meta.env.VITE_API_ORIGIN ?? "http://localhost:3001";

function FileWorkspace() {
  const { ask, confirmation } = useConfirmation();
  const { getToken } = useAuth();
  const clerk = useClerk();
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState("");
  const [page, setPage] = useState<FilePage>();
  const [cursor, setCursor] = useState<string>();
  const [revision, setRevision] = useState(0);

  const request = useCallback(async (path: string, options: RequestInit = {}) => {
    const token = await getToken();
    if (!token) throw new Error("Sign in to access files");
    const response = await fetch(origin + path, {
      ...options, headers: { Authorization: "Bearer " + token }, credentials: "omit"
    });
    if (response.status === 401 && !options.signal?.aborted) {
      await clerk.signOut();
      throw new Error("Sign in again to access files");
    }
    if (response.status === 403) throw new Error("File access has not been granted");
    if (!response.ok) {
      const detail = await response.json().catch(() => null) as { error?: string } | null;
      throw new Error(detail?.error ?? "File request failed");
    }
    return response;
  }, [clerk, getToken]);

  useEffect(() => {
    const controller = new AbortController();
    setPage(undefined);
    const query = cursor ? "?after=" + encodeURIComponent(cursor) : "";
    void request("/api/files" + query, { signal: controller.signal }).then(async response => {
      const result = await response.json() as FilePage;
      if (!controller.signal.aborted) setPage(result);
    }).catch(error => { if (!controller.signal.aborted) setMessage(error instanceof Error ? error.message : "Unable to list files"); });
    return () => controller.abort();
  }, [cursor, request, revision]);

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const form = event.currentTarget;
    setBusy(true);
    setMessage("");
    try {
      const response = await request("/api/files", { method: "POST", body: new FormData(form) });
      const result = UploadResponseSchema.safeParse(await response.json());
      if (!result.success) throw new Error("The API returned an invalid upload response");
      setMessage("File uploaded. ID: " + result.data.fileId);
      form.reset();
      setCursor(undefined);
      setRevision(value => value + 1);
    } catch (error) { setMessage(error instanceof Error ? error.message : "Upload failed"); }
    finally { setBusy(false); }
  }
  async function act(file: StoredFile, action: "download" | "delete") {
    if (action === "delete" && file.status !== "deleting" && !await ask({
      title: "Xóa file?", message: file.name, danger: true, accept: "Xóa file"
    })) return;
    setBusy(true);
    setMessage("");
    const path = "/api/files/" + encodeURIComponent(file.id);
    try {
      if (action === "delete") {
        await request(path, { method: "DELETE" });
        setMessage("File deleted.");
      } else {
        const response = await request(path + "/download");
        const url = URL.createObjectURL(await response.blob());
        const link = document.createElement("a");
        link.href = url;
        link.download = file.name;
        link.click();
        setTimeout(() => URL.revokeObjectURL(url), 1000);
      }
    } catch (error) { setMessage(error instanceof Error ? error.message : "File request failed"); }
    finally {
      setBusy(false);
      setRevision(value => value + 1);
    }
  }
  return <>{confirmation}{page && <form onSubmit={submit}>
    <label>File (MP4, HTML or JS, up to 25 MiB)<input type="file" name="file" accept=".mp4,.html,.js" required disabled={busy} /></label>
    <Button variant="primary" type="submit" disabled={busy}>{busy ? "Uploading…" : "Upload"}</Button>
  </form>}
  {page && <section aria-label="Your files">
    <h2>Your files</h2>
    {page.files.length === 0 && <p>No files on this page.</p>}
    <ul>{page.files.map(file => <li key={file.id}>
      <span>{file.name} ({file.bytes} bytes) </span>
      {file.status === "ready" && <Button type="button" disabled={busy} onClick={() => void act(file, "download")}>Download</Button>}
      <Button type="button" disabled={busy} onClick={() => void act(file, "delete")}>{file.status === "deleting" ? "Retry delete" : "Delete"}</Button>
    </li>)}</ul>
    {cursor && <Button type="button" onClick={() => setCursor(undefined)}>First page</Button>}
    {page.nextCursor && <Button type="button" onClick={() => setCursor(page.nextCursor ?? undefined)}>Next page</Button>}
  </section>}
  <p role="status">{message}</p></>;
}

export function ConnectedUploadWorkspace() {
  return <main className={appStyles.loginPanel}><UserButton /><h1>File workspace</h1>
    <FileWorkspace />
  </main>;
}
