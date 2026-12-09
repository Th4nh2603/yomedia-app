import { useAuth } from "@clerk/react";
import { useCallback } from "react";
import type { UploadActivity, UploadActivityRow } from "@yomedia-app/shared";
import { request } from "../../shared/api/http";

export function loadUploadActivity(token: string, signal: AbortSignal) {
  return request<UploadActivityRow[]>("/api/upload-activity", {
    headers: { Authorization: `Bearer ${token}` },
    signal,
  });
}

export function useRecordUploadActivity() {
  const { getToken } = useAuth();
  return useCallback((event: UploadActivity) => {
    void getToken().then(token => {
      if (token) return request("/api/upload-activity", {
        method: "POST",
        headers: { Authorization: `Bearer ${token}`, "Content-Type": "application/json" },
        body: JSON.stringify(event),
        keepalive: true,
      });
    }).catch(() => {
      // Activity reporting must not interrupt file processing.
    });
  }, [getToken]);
}
