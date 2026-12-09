import { parse, parseFragment, serialize, type DefaultTreeAdapterTypes } from "parse5";
import { localAssetName } from "./localAssetName";

type ParentNode = DefaultTreeAdapterTypes.ParentNode;
type Element = DefaultTreeAdapterTypes.Element;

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
  const document = parse(html);
  let matched = 0;
  let mediaMatched = 0;
  let head: Element | undefined;
  let body: Element | undefined;

  for (const element of elements(document)) {
    if (element.tagName === "head") head = element;
    if (element.tagName === "body") body = element;
    if (element.tagName === "meta" && element.attrs.some(attribute =>
      attribute.name === "http-equiv" && attribute.value.trim().toLowerCase() === "refresh")) {
      element.attrs = [];
    }
    const poster = element.attrs.find(attribute => attribute.name === "poster");
    const posterUrl = poster && media?.images.get(localAssetName(poster.value) ?? "");
    if (poster && posterUrl) poster.value = posterUrl;
    const src = element.attrs.find(attribute => attribute.name === "src");
    if (!src) continue;
    const name = localAssetName(src.value);
    if (!name) continue;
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
    const source = scripts.get(name);
    if (source === undefined) continue;
    src.value = scriptUrl(source);
    element.attrs = element.attrs.filter(attribute => attribute.name !== "integrity");
    matched++;
  }

  if (head) {
    const policy = parseFragment(`<meta http-equiv="Content-Security-Policy" content="${previewPolicy}">`);
    head.childNodes.unshift(...policy.childNodes);
  }
  const soleScript = scripts.size === 1 ? scripts.values().next().value : undefined;
  if (matched === 0 && appendUnreferencedScript && soleScript !== undefined && body) {
    const fragment = parseFragment('<script src=""></script>');
    const [script] = fragment.childNodes;
    if (script && "attrs" in script) {
      script.attrs[0].value = scriptUrl(soleScript);
      body.childNodes.push(script);
      matched++;
    }
  }
  return { document: serialize(document), matched, mediaMatched };
}
