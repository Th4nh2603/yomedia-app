import assert from "node:assert/strict";
import { test } from "node:test";
import { sortedEntries } from "../src/features/sftp/sort.ts";
import { usesDeletedFile } from "../src/features/ad-demo/source.ts";

test("Ad Demo invalidates only matching files in the active SFTP folder", () => {
  const source = "https://cdn.test/demo";
  const banner = { html: "480x270.html", videos: ["clip.mp4"] };
  const matches = (name, folder = source) =>
    usesDeletedFile(folder, name, source + "/", "display", "pc", banner);
  assert.ok(matches(banner.html));
  assert.ok(matches("480x270.js"));
  assert.ok(matches("clip.mp4"));
  assert.ok(!matches("other.html"));
  assert.ok(!matches(banner.html, source + "/other"));
  assert.ok(usesDeletedFile(source, "make-vast.xml", source, "video", "instream"));
});

test("SFTP lists directories first and sorts names naturally without changing API data", () => {
  const items = Object.freeze([
    { type: "file", name: "banner10.html" },
    ...["07", "11", "03", "12", "2", "01"].map(name => ({ type: "directory", name })),
    { type: "file", name: "Banner2.html" },
  ]);
  assert.deepEqual(sortedEntries(items).map(item => item.name),
    ["01", "2", "03", "07", "11", "12", "Banner2.html", "banner10.html"]);
});
