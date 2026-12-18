import { PageHeading } from "../../components/workspace/PageHeading";
import { useState, type FormEvent } from "react";
import { Button } from "../../components/ui/Button";
import { Card } from "../../components/ui/Card";
import { uiStyles } from "../../components/ui/uiStyles";
import { Icon } from "../../components/workspace/WorkspaceLayout";
import { adFormats, adViews, demoBase, templates, type AdView } from "./catalog";
import "./templatePreview.css";

const control = "w-full min-w-0 min-h-10 rounded-lg border border-solid border-[color:var(--ws-border)] bg-[color:var(--ws-panel)] px-3 py-2 text-[color:var(--ws-text)] focus-visible:outline focus-visible:outline-2 focus-visible:outline-[#a390ff]";
const field = "grid min-w-0 gap-1.5";
const sliderFormats = new Set(["in-carousel-pc", "in-carousel-mb", "in-interactive-pc", "in-interactive-mb"]);
const actionColors = {
  submit: "!bg-[#3159dc] !text-white hover:!bg-[#2648b6]",
  reset: "!bg-[color:var(--ws-panel)] !text-[color:var(--ws-muted)] hover:!bg-[color:var(--ws-border)]",
  copy: "!bg-[#164e63] !text-white enabled:hover:!bg-[#155e75]",
  open: "inline-flex items-center !bg-[#115e59] !text-white hover:!bg-[#0f766e]",
};

function TemplatePreview({ name, image }: { name?: string; image?: string }) {
  const [failed, setFailed] = useState(false);

  return <figure className="m-0 min-w-0 self-start overflow-hidden rounded-xl border border-solid border-[color:var(--ws-border)] bg-[color:var(--ws-panel)]">
    <figcaption className="flex flex-wrap items-center justify-between gap-x-4 gap-y-1 border-0 border-b border-solid border-[color:var(--ws-border)] px-4 py-3">
      <span className="font-semibold">Template Preview</span>
      {name && <span className="text-[color:var(--ws-muted)]">{name}</span>}
    </figcaption>
    {image && !failed
      ? <div className="ad-demo-preview bg-[color:var(--ws-bg)]" tabIndex={0} role="region" aria-label={`Template Preview: ${name}`}>
        <img
          src={demoBase + "resources/images/backgrounds/" + image}
          alt={`Bản xem trước template ${name}`}
          referrerPolicy="no-referrer"
          onError={() => setFailed(true)}
        />
      </div>
      : <div className="ad-demo-preview grid place-items-center bg-[color:var(--ws-bg)] [background-image:radial-gradient(var(--ws-border)_1px,transparent_1px)] [background-size:16px_16px]">
        <div className="grid max-w-64 justify-items-center gap-3 rounded-xl bg-[color:var(--ws-panel)] px-5 py-4 text-center text-[color:var(--ws-muted)]" role={failed ? "status" : undefined}>
          <Icon name="adDemo" />
          <span>{failed ? "Không tải được ảnh xem trước." : "Chọn Ad View để xem template."}</span>
        </div>
      </div>}
  </figure>;
}

export function AdDemo() {
  const [view, setView] = useState<AdView | "">("");
  const [template, setTemplate] = useState("");
  const [format, setFormat] = useState("");
  const [output, setOutput] = useState("");
  const [message, setMessage] = useState("");
  const selectedTemplate = view ? templates[view].find(([value]) => value === template) : undefined;
  const showDimensions = sliderFormats.has(format);

  function clearOutput() {
    setOutput("");
    setMessage("");
  }

  function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const form = new FormData(event.currentTarget);
    const source = String(form.get("source") ?? "").trim();
    if (!source) {
      setMessage("Nhập đường dẫn thư mục nguồn.");
      event.currentTarget.querySelector<HTMLInputElement>("[name=source]")?.focus();
      return;
    }
    if (!view || !selectedTemplate || !format) return;

    const filename = view === "video" ? "make-vast.xml" : format === "vertical-mb" ? "tvc.mp4" : "index.html";
    const url = new URL(`site/${template}/index.html`, demoBase);
    url.searchParams.set("f", format);
    url.searchParams.set("b", `${source.replace(/\/+$/, "")}/${filename}`);
    url.searchParams.set("c", String(form.get("domain")));
    for (const [parameter, name] of [["w", "width"], ["h", "height"]]) {
      const dimension = form.get(name);
      if (dimension) url.searchParams.set(parameter, String(dimension));
    }
    setOutput(url.href);
    setMessage("Đã tạo link demo.");
  }

  async function copyOutput() {
    try {
      await navigator.clipboard.writeText(output);
      setMessage("Đã sao chép link demo.");
    } catch {
      setMessage("Không thể sao chép tự động. Hãy chọn và sao chép link trong ô Output Source.");
    }
  }

  return <div>
    <PageHeading title="Ad Demo" description="Configure an ad format and generate a demo link." />
    <Card>
      <form className="grid gap-5" onSubmit={submit} onChange={clearOutput} onReset={() => {
        setView("");
        setTemplate("");
        setFormat("");
        clearOutput();
      }}>
        <div className="grid grid-cols-2 gap-5 until800:grid-cols-1">
          <div className="grid content-start gap-4">
            <label className={field}>Ad View
              <select name="view" className={control} value={view} required onChange={event => {
                const nextView = event.target.value as AdView | "";
                setView(nextView);
                setTemplate(nextView ? templates[nextView][0][0] : "");
                setFormat(nextView ? adFormats[nextView][0][0] : "");
              }}>
                <option value="">Chọn Ad View</option>
                {Object.entries(adViews).map(([value, label]) => <option key={value} value={value}>{label}</option>)}
              </select>
            </label>
            <label className={field}>Template
              <select className={control} value={template} required disabled={!view} onChange={event => setTemplate(event.target.value)}>
                {!view && <option value="">None</option>}
                {view && templates[view].map(([value, label]) => <option key={value} value={value}>{label}</option>)}
              </select>
            </label>
            <label className={field}>Ad Format
              <select className={control} value={format} required disabled={!view} onChange={event => setFormat(event.target.value)}>
                {!view && <option value="">None</option>}
                {view && adFormats[view].map(([value, label]) => <option key={value} value={value}>{adViews[view]} {label}</option>)}
              </select>
            </label>
            <label className={field}>Domain
              <select name="domain" className={control}>
                <option value="demo">Demo</option>
                <option value="media">Media</option>
              </select>
            </label>
            {showDimensions && <div className="grid grid-cols-2 gap-3">
              <label className={field}>Slider Width (px)<input name="width" type="number" min="1" className={control} /></label>
              <label className={field}>Slider Height (px)<input name="height" type="number" min="1" className={control} /></label>
            </div>}
          </div>
          <TemplatePreview key={template} name={selectedTemplate?.[1]} image={selectedTemplate?.[2]} />
        </div>
        <label className={field}>{view === "video" ? "Video Tag Source" : "Source"}
          <input key={view} name="source" className={control} placeholder="Đường dẫn thư mục nguồn" required />
        </label>
        <label className={field}>Output Source
          <textarea className={control} rows={3} value={output} readOnly />
        </label>
        <div className="flex flex-wrap gap-2">
          <Button variant="primary" className={actionColors.submit} type="submit">Submit</Button>
          <Button className={actionColors.reset} type="reset">Reset</Button>
          <Button className={actionColors.copy} disabled={!output} onClick={copyOutput}>Copy</Button>
          {output && <a className={`${uiStyles.uiButton} ${actionColors.open}`} href={output} target="_blank" rel="noopener noreferrer">Open in new tab</a>}
        </div>
        <p role="status" className="m-0 min-h-5 text-[color:var(--ws-muted)]">{message}</p>
      </form>
    </Card>
  </div>;
}
