import type { SftpListing } from "@yomedia-app/shared";

const byName = new Intl.Collator("vi", { numeric: true, sensitivity: "accent" });

export function sortedEntries(items: SftpListing["items"]) {
  return [...items].sort((a, b) =>
    Number(b.type === "directory") - Number(a.type === "directory") ||
    byName.compare(a.name, b.name)
  );
}
