export const videoExtension = /\.(mp4|webm|mov)$/i;
export const videoLimitMB = 300;
export const otherLimitMiB = 25;

export function fileSizeError(file: Pick<File, "name" | "size">) {
  if (videoExtension.test(file.name)) {
    return file.size >= videoLimitMB * 1_000_000 ? `Video phải nhỏ hơn ${videoLimitMB} MB.` : null;
  }
  return file.size > otherLimitMiB * 1024 * 1024 ? `File vượt quá ${otherLimitMiB} MiB.` : null;
}

export async function prepareDemoFile(file: File, settings: { maxMB: number; always: boolean },
  compress: (format: "mp4" | "webm" | "mov") => Promise<Blob>) {
  const format = file.name.match(videoExtension)?.[1].toLowerCase();
  if (format !== "mp4" && format !== "webm" && format !== "mov") return file;
  const error = fileSizeError(file);
  if (error) throw new Error(error);
  const limit = settings.maxMB * 1_000_000;
  if (!settings.always && file.size < limit) return file;
  const blob = await compress(format);
  if (blob.type !== (format === "mov" ? "video/quicktime" : "video/" + format))
    throw new Error("Trình duyệt không thể giữ định dạng " + format.toUpperCase() + ".");
  if (!blob.size || blob.size >= limit) throw new Error("Không thể nén xuống dưới " + settings.maxMB + " MB.");
  return new File([blob], file.name, { type: blob.type });
}
