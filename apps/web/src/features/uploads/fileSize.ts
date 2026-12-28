export const videoExtension = /\.(mp4|webm|mov)$/i;
export const videoLimitMB = 300;
export const otherLimitMiB = 25;

export function fileSizeError(file: Pick<File, "name" | "size">) {
  if (videoExtension.test(file.name)) {
    return file.size >= videoLimitMB * 1_000_000 ? `Video phải nhỏ hơn ${videoLimitMB} MB.` : null;
  }
  return file.size > otherLimitMiB * 1024 * 1024 ? `File vượt quá ${otherLimitMiB} MiB.` : null;
}
