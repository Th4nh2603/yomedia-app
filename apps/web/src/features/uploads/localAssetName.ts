export const imageExtension = /\.(png|img)$/i;

export function localAssetName(value: string) {
  const path = value.trim().split(/[?#]/, 1)[0];
  if (/^(?:[a-z][a-z\d+.-]*:|\/\/)/i.test(path)) return undefined;
  try {
    return decodeURIComponent(path.split("/").at(-1) ?? "");
  } catch {
    return undefined;
  }
}
