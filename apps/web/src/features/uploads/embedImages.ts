import { parse } from "acorn";
import { ancestor } from "acorn-walk";
import { imageExtension, localAssetName } from "./localAssetName.ts";

const sdkUrls = new Map([
  ["components/sdk/anwidget.js", "https://media.yomedia.vn/yomedia/js/banner/sdk/anwidget.js"],
  ["components/video/src/video.js", "https://media.yomedia.vn/yomedia/js/banner/video/video.js"],
  ["components/ui/src/image.js", "https://media.yomedia.vn/yomedia/js/banner/ui/image.js"],
  ["https://code.jquery.com/jquery-3.4.1.min.js", "https://media.yomedia.vn/yomedia/js/banner/jquery/jquery-2026.min.js"],
]);

const imagesWithoutManifestType = new Set(["playBtn0001.png", "preplaytvc0001.png", "s_off.png", "s_on.png", "htt.png"]);

export function embedImages(source: string, images: ReadonlyMap<string, string>, videos?: ReadonlyMap<string, string>) {
  const ast = parse(source, { ecmaVersion: "latest", sourceType: "module", locations: true, allowHashBang: true });
  const replacements: { start: number; end: number; value: string; image: string; line: number }[] = [];
  const typeInsertions = new Set<number>();
  const sdkReplacements: { start: number; end: number; value: string; line: number }[] = [];
  const videoReplacements: { start: number; end: number; value: string }[] = [];
  const imageNames = new Set<string>();

  ancestor(ast, {
    Literal(node, _state, ancestors) {
      if (typeof node.value !== "string") return;
      const parent = ancestors.at(-2);
      if (!parent) return;
      if ((parent.type === "Property" || parent.type === "PropertyDefinition" || parent.type === "MethodDefinition") && parent.key === node) return;
      if (parent.type === "MemberExpression" && parent.property === node) return;
      if (parent.type === "ExpressionStatement" && parent.expression === node) return;

      const [path] = node.value.split(/[?#]/, 1);
      const sdkUrl = sdkUrls.get(path.replace(/^\.\//, ""));
      if (sdkUrl) {
        sdkReplacements.push({
          start: node.start,
          end: node.end,
          value: JSON.stringify(sdkUrl + node.value.slice(path.length)),
          line: node.loc?.start.line ?? 1,
        });
        return;
      }
      if (parent.type.startsWith("Import") || parent.type.startsWith("Export")) return;

      const image = localAssetName(node.value);
      if (!image) return;
      if (imageExtension.test(image)) imageNames.add(image);
      const videoUrl = videos?.get(image) ?? (/^(?:\.\/)?videos\/tvc\.mp4$/.test(path)
        ? "tvc.mp4" + node.value.slice(path.length) : undefined);
      if (videoUrl) {
        videoReplacements.push({ start: node.start, end: node.end, value: JSON.stringify(videoUrl) });
        return;
      }
      const dataUrl = images.get(image);
      if (!dataUrl) return;

      const entry = ancestors.at(-3);
      const array = ancestors.at(-4);
      const manifest = ancestors.at(-5);
      if (!imagesWithoutManifestType.has(image)
        && parent.type === "Property" && parent.key.type === "Identifier" && parent.key.name === "src"
        && entry?.type === "ObjectExpression" && array?.type === "ArrayExpression"
        && manifest?.type === "Property" && manifest.key.type === "Identifier" && manifest.key.name === "manifest"
        && !entry.properties.some(property => property.type === "Property" && (
          (property.key.type === "Identifier" && property.key.name === "type")
          || (property.key.type === "Literal" && property.key.value === "type")
        ))) {
        typeInsertions.add(parent.start);
      }
      replacements.push({
        start: node.start,
        end: node.end,
        value: JSON.stringify(dataUrl),
        image,
        line: node.loc?.start.line ?? 1,
      });
    },
  });

  const edits = [
    ...replacements,
    ...sdkReplacements,
    ...videoReplacements,
    ...Array.from(typeInsertions, start => ({ start, end: start, value: "type: createjs.AbstractLoader.IMAGE, " })),
  ].sort((left, right) => left.start - right.start);
  const parts: string[] = [];
  let offset = 0;
  for (const replacement of edits) {
    parts.push(source.slice(offset, replacement.start), replacement.value);
    offset = replacement.end;
  }
  parts.push(source.slice(offset));
  return {
    source: parts.join(""),
    imageNames,
    sdkReferences: sdkReplacements.map(({ line, start, end, value }) => ({
      line, before: source.slice(start, end), after: value,
    })),
    references: replacements.map(({ image, line, start, end, value }) => ({
      image,
      line,
      before: source.slice(start, end),
      after: value,
    })),
  };
}
