import assert from "node:assert/strict";
import { test } from "node:test";
import { unzipSync, strFromU8 } from "fflate";
import { bannerDownload, bannerZip, bannerFiles } from "../src/features/uploads/bannerDownload.ts";
import { buildHtmlOutput, buildHtmlPreview } from "../src/features/uploads/buildHtmlPreview.ts";
import { embedImages } from "../src/features/uploads/embedImages.ts";
import { demoAsset } from "../src/features/ad-demo/source.ts";

test("Ad Demo uses published filenames and preserves manual and VAST defaults", () => {
  const folder = "https://media.example.test/demo/";
  const banner = { html: "480x270 #1.html", videos: ["clip.webm"] };
  assert.equal(demoAsset(folder, "display", "pc", banner), folder + "480x270%20%231.html");
  assert.equal(demoAsset(folder, "mobile", "vertical-mb", banner), folder + "clip.webm");
  assert.equal(demoAsset(folder, "video", "instream", banner), folder + "make-vast.xml");
  assert.equal(demoAsset(folder, "display", "pc"), folder + "index.html");
});

const html = { name: "970x250.html", source: '<script src="970x250.js"></script>' };
const js = { name: "970x250.js", source: "console.log(1)" };
const video = { name: "clip.mp4", blob: new Blob([new Uint8Array([1, 0, 255])]) };
const batch = { previews: [html], outputs: [], unchangedScripts: [js], videos: [], images: ["logo.png"] };

test("review file names and bytes match the ZIP, even for duplicate videos", async () => {
  const plan = bannerDownload({ ...batch, videos: [video, video] });
  const archive = unzipSync(await bannerZip(plan));
  const files = bannerFiles(plan);
  assert.deepEqual(files.map(f => f.name), [html.name, js.name, "clip.mp4", "2-clip.mp4"]);
  for (const file of files) assert.deepEqual(new Uint8Array(await file.arrayBuffer()), archive[file.name]);
});

test("banner JS references tvc.mp4 beside the script and preview still embeds video", async () => {
  const input = "this.lVideo = new lib.an_Video({'src':'videos/tvc.mp4','autoplay':false});";
  const { source } = embedImages(input, new Map());
  const files = unzipSync(await bannerZip(bannerDownload({
    ...batch, outputs: [{ ...js, source }], unchangedScripts: [], videos: [{ ...video, name: "tvc.mp4" }]
  })));
  assert.ok(files["tvc.mp4"]);
  assert.equal(strFromU8(files[js.name]), input.replace("'videos/tvc.mp4'", '"tvc.mp4"'));
  const url = "data:video/mp4;base64,AA==";
  assert.ok(embedImages(source, new Map(), new Map([["tvc.mp4", url]])).source.includes(url));
  const external = 'const src = "https://example.org/videos/tvc.mp4";';
  assert.equal(embedImages(external, new Map()).source, external);
});

test("remove the legacy animation style in preview and ZIP without skipping the next script", async () => {
  const layout = "#animation_container { position:absolute;\n margin:auto; left:0;right:0; }";
  const input = '<style>' + layout + '</style>' + html.source + '<div id="animation_container"></div>';
  const previews = [{ ...html, source: buildHtmlOutput(input) }];
  const files = unzipSync(await bannerZip(bannerDownload({ ...batch, previews })));
  const preview = buildHtmlPreview(input, new Map([[js.name, js.source]]));
  assert.equal(preview.matched, 1);
  for (const doc of [preview.document, strFromU8(files[html.name])]) {
    assert.ok(!doc.includes("<style>"));
    assert.ok(doc.includes('class="absolute m-auto inset-x-0"'));
  }
  const other = "body{margin:0}#animation_container{position:relative}";
  assert.ok(buildHtmlOutput("<style>" + layout + other + "</style>").includes("<style>" + other + "</style>"));
});

test("preview and downloaded HTML replace both legacy YoMedia scripts exactly once", async () => {
  const input = '<script src="https://media.yomedia.vn/js/clk/createjs.min.js"></script>' +
    '<script src="https://media.yomedia.vn/js/clk/func_click.js"></script>' + html.source;
  const previews = [{ ...html, source: buildHtmlOutput(input) }];
  const files = unzipSync(await bannerZip(bannerDownload({ ...batch, previews })));
  const output = strFromU8(files[html.name]);
  assert.ok(output.includes(html.source));
  for (const doc of [buildHtmlPreview(input, new Map([[js.name, js.source]])).document, output]) {
    assert.ok(!doc.includes("media.yomedia.vn/js/clk/"));
    for (const path of ["createjs/createjs-2026.min.js", "click/func_click-2026.js"]) {
      assert.equal(doc.split("https://media.yomedia.vn/yomedia/js/banner/" + path).length, 2);
    }
  }
});

test("ZIP includes the HTML and unchanged JS only", async () => {
  const files = unzipSync(await bannerZip(bannerDownload(batch)));
  assert.deepEqual(Object.keys(files), [html.name, js.name]);
  assert.equal(strFromU8(files[js.name]), js.source);
  assert.equal(strFromU8(files[html.name]), html.source);
});

test("ZIP includes processed JS and binary video, excluding unrelated scripts", async () => {
  const plan = bannerDownload({ ...batch, outputs: [js], unchangedScripts: [{ name: "other.js", source: "" }], videos: [video] });
  const files = unzipSync(await bannerZip(plan));
  assert.deepEqual(Object.keys(files), [html.name, js.name, video.name]);
  assert.deepEqual([...files[video.name]], [1, 0, 255]);
});

test("review and ZIP use the unique matching pair despite extra HTML, JS and a failed video", async () => {
  const processed = {
    previews: [html, { name: "preview.html", source: "" }],
    outputs: [js], unchangedScripts: [{ name: "helper.js", source: "" }],
    videos: [video], videoErrors: [{ message: "other.mp4 failed" }]
  };
  const plan = bannerDownload(processed);
  const names = bannerFiles(plan).map(file => file.name);
  assert.deepEqual(names, [html.name, js.name, video.name]);
  assert.deepEqual(names, Object.keys(unzipSync(await bannerZip(plan))));
});

test("incomplete pairs and images are excluded while video remains available", () => {
  assert.deepEqual(bannerDownload({ ...batch, previews: [], videos: [video] }), { sources: [], videos: [video] });
  assert.deepEqual(bannerDownload({ ...batch, unchangedScripts: [] }), { sources: [], videos: [] });
});
