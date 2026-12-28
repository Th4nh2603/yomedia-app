export function sendFile(url: string, token: string, file: File, progress: (status: string) => void) {
  return new Promise<void>((resolve, reject) => {
    const request = new XMLHttpRequest();
    request.open("POST", url);
    request.setRequestHeader("Authorization", "Bearer " + token);
    request.setRequestHeader("Content-Type", "application/octet-stream");
    request.responseType = "json";
    request.timeout = 180000;
    request.upload.onprogress = event => {
      if (event.lengthComputable) progress("Đang gửi " + Math.floor(100 * event.loaded / event.total) + "%");
    };
    request.upload.onload = () => progress("Đang lưu trên SFTP…");
    request.onerror = () => reject(new Error("UPLOAD_WRITE"));
    request.ontimeout = () => reject(new Error("TIMEOUT"));
    request.onload = () => {
      if (request.status === 201 && request.response?.success) resolve();
      else reject(new Error(request.response?.error ?? "UPLOAD_WRITE"));
    };
    request.send(file);
  });
}
