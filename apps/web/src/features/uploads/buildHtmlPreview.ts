import { parse, parseFragment, serialize, type DefaultTreeAdapterTypes } from "parse5";
import { parse as parseCss } from "postcss";
import { imageExtension, localAssetName } from "./localAssetName.ts";

type ParentNode = DefaultTreeAdapterTypes.ParentNode;
type Element = DefaultTreeAdapterTypes.Element;

const legacyCreateJsUrls = new Set([
  "https://code.createjs.com/1.0.0/createjs.min.js",
  "https://media.yomedia.vn/js/clk/createjs.min.js",
]);
const createJsUrl = "https://media.yomedia.vn/yomedia/js/banner/createjs/createjs-2026.min.js";
const legacyClickScriptUrl = "https://media.yomedia.vn/js/clk/func_click.js";
const clickScriptUrl = "https://media.yomedia.vn/yomedia/js/banner/click/func_click-2026.js";
const tailwindScriptUrl = "https://media.yomedia.vn/yomedia/js/banner/style/tailwind.min.js";
const animationContainerClasses = ["absolute", "m-auto", "inset-x-0"];
const legacyLayout = new Map([["position", "absolute"], ["margin", "auto"], ["left", "0"], ["right", "0"]]);

function removeLegacyLayout(style: Element) {
  const text = style.childNodes[0];
  if (!text || !("value" in text) || !text.value.includes("#animation_container")) return;
  try {
    const css = parseCss(text.value);
    let changed = false;
    css.each(rule => {
      if (rule.type !== "rule" || rule.selector !== "#animation_container") return;
      const declarations = rule.nodes.filter(node => node.type === "decl");
      if (declarations.length !== legacyLayout.size ||
          !declarations.every(node => !node.important && legacyLayout.get(node.prop) === node.value) ||
          new Set(declarations.map(node => node.prop)).size !== legacyLayout.size ||
          rule.nodes.some(node => node.type !== "decl" && node.type !== "comment")) return;
      rule.remove();
      changed = true;
    });
    if (changed) {
      text.value = css.toString();
      if (!text.value.trim() && style.parentNode) {
        const siblings = style.parentNode.childNodes;
        siblings.splice(siblings.indexOf(style), 1);
      }
    }
  } catch {
    // Preserve malformed styles verbatim.
  }
}

const previewPolicy = "default-src 'none'; script-src 'unsafe-inline' data: blob: https:; " +
  "style-src 'unsafe-inline' https:; img-src data: blob: https:; media-src data: blob: https:; " +
  "font-src data: https:; connect-src data: blob: https:; object-src 'none'; frame-src 'none'; " +
  "form-action 'none'; base-uri 'none'";

function* elements(parent: ParentNode): Generator<Element> {
  for (const child of parent.childNodes) {
    if (!("tagName" in child)) continue;
    yield child;
    yield* elements(child);
  }
}

function scriptUrl(source: string) {
  return `data:text/javascript;charset=utf-8,${encodeURIComponent(source)}`;
}

export function buildHtmlPreview(
  html: string,
  scripts: ReadonlyMap<string, string>,
  appendUnreferencedScript = false,
  media?: { images: ReadonlyMap<string, string>; videos: ReadonlyMap<string, string> },
) {
  return buildHtml(html, { scripts, appendUnreferencedScript, media });
}

export function buildHtmlOutput(html: string) {
  return buildHtml(html).document;
}

function buildHtml(html: string, preview?: {
  scripts: ReadonlyMap<string, string>;
  appendUnreferencedScript: boolean;
  media?: { images: ReadonlyMap<string, string>; videos: ReadonlyMap<string, string> };
}) {
  const { scripts, appendUnreferencedScript, media } = preview ?? {};
  const document = parse(html);
  let matched = 0;
  let mediaMatched = 0;
  const imageNames = new Set<string>();
  let head: Element | undefined;
  let body: Element | undefined;
  let replacedCreateJs: Element | undefined;
  let hasClickScript = false;
  let hasTailwindScript = false;

  for (const element of [...elements(document)]) {
    if (element.tagName === "style") removeLegacyLayout(element);
    if (element.tagName === "head") head = element;
    if (element.tagName === "body") body = element;
    if (element.attrs.some(attribute => attribute.name === "id" && attribute.value === "animation_container")) {
      const classAttribute = element.attrs.find(attribute => attribute.name === "class");
      if (classAttribute) {
        const classes = classAttribute.value.split(/[\t\n\f\r ]+/).filter(Boolean);
        const missingClasses = animationContainerClasses.filter(name => !classes.includes(name));
        classAttribute.value = [...classes, ...missingClasses].join(" ");
      } else {
        element.attrs.push({ name: "class", value: animationContainerClasses.join(" ") });
      }
    }
    if (preview && element.tagName === "meta" && element.attrs.some(attribute =>
      attribute.name === "http-equiv" && attribute.value.trim().toLowerCase() === "refresh")) {
      element.attrs = [];
    }
    const poster = element.attrs.find(attribute => attribute.name === "poster");
    const posterName = poster && localAssetName(poster.value);
    if (posterName && imageExtension.test(posterName)) imageNames.add(posterName);
    const posterUrl = posterName && media?.images.get(posterName);
    if (poster && posterUrl) poster.value = posterUrl;
    const src = element.attrs.find(attribute => attribute.name === "src");
    if (!src) continue;
    const url = src.value.trim();
    if (element.tagName === "script" && url === tailwindScriptUrl) {
      hasTailwindScript = true;
      continue;
    }
    if (element.tagName === "script" && (url === legacyClickScriptUrl || url === clickScriptUrl)) {
      hasClickScript = true;
      if (url === legacyClickScriptUrl) {
        src.value = clickScriptUrl;
        element.attrs = element.attrs.filter(attribute => attribute.name !== "integrity");
      }
      continue;
    }
    if (element.tagName === "script" && legacyCreateJsUrls.has(url)) {
      src.value = createJsUrl;
      element.attrs = element.attrs.filter(attribute => attribute.name !== "integrity");
      replacedCreateJs ??= element;
      continue;
    }
    const name = localAssetName(src.value);
    if (!name) continue;
    if (element.tagName === "img" && imageExtension.test(name)) imageNames.add(name);
    if (element.tagName !== "script") {
      const mediaUrl = element.tagName === "video" || element.tagName === "source" ? media?.videos.get(name)
        : element.tagName === "img" ? media?.images.get(name) : undefined;
      if (mediaUrl) {
        src.value = mediaUrl;
        mediaMatched++;
        if (element.tagName === "source") {
          const type = element.attrs.find(attribute => attribute.name === "type");
          if (type) type.value = mediaUrl.slice(5, mediaUrl.indexOf(";"));
        }
      }
      continue;
    }
    const source = scripts?.get(name);
    if (source === undefined) continue;
    src.value = scriptUrl(source);
    element.attrs = element.attrs.filter(attribute => attribute.name !== "integrity");
    matched++;
  }

  const scriptParent = replacedCreateJs?.parentNode;
  if (replacedCreateJs && scriptParent && !hasClickScript) {
    const fragment = parseFragment(`\n<script src="${clickScriptUrl}"></script>`);
    const index = scriptParent.childNodes.indexOf(replacedCreateJs);
    scriptParent.childNodes.splice(index + 1, 0, ...fragment.childNodes);
  }

  if (head) {
    const tailwind = hasTailwindScript ? "" : `\n<script src="${tailwindScriptUrl}"></script>\n`;
    const policy = preview ? `<meta http-equiv="Content-Security-Policy" content="${previewPolicy}">` : "";
    const additions = parseFragment(policy + tailwind);
    head.childNodes.unshift(...additions.childNodes);
  }
  const soleScript = scripts?.size === 1 ? scripts.values().next().value : undefined;
  if (matched === 0 && appendUnreferencedScript && soleScript !== undefined && body) {
    const fragment = parseFragment('<script src=""></script>');
    const [script] = fragment.childNodes;
    if (script && "attrs" in script) {
      script.attrs[0].value = scriptUrl(soleScript);
      body.childNodes.push(script);
      matched++;
    }
  }
  return { document: serialize(document), matched, mediaMatched, imageNames };
}
