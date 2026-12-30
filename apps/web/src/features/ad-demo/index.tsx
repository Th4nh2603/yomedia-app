import { PageHeading } from "../../components/workspace/PageHeading";
import { useEffect, useState, type FormEvent } from "react";
import { useAuth } from "@clerk/react";
import { SftpManager, type DemoFile } from "../sftp";
import { useOutletContext, useSearchParams } from "react-router";
import type { DemoBanner } from "@yomedia-app/shared";
import { request } from "../../shared/api/http";
import { demoAsset, usesDeletedFile } from "./source";
import { Button } from "../../components/ui/Button";
import { Card } from "../../components/ui/Card";
import { uiStyles } from "../../components/ui/uiStyles";
import { Icon } from "../../components/workspace/WorkspaceLayout";
import { adFormats, adViews, demoBase, templates, type AdView } from "./catalog";
import "./templatePreview.css";
import "./publishedBanners.css";

const control = "w-full min-w-0 min-h-10 rounded-lg border border-solid border-[color:var(--ws-border)] bg-[color:var(--ws-panel)] px-3 py-2 text-[color:var(--ws-text)] focus-visible:outline focus-visible:outline-2 focus-visible:outline-[#a390ff]";
const field = "grid min-w-0 gap-1.5";
const sliderFormats = new Set(["in-carousel-pc", "in-carousel-mb", "in-interactive-pc", "in-interactive-mb"]);
const actionColors = {
  submit: "flex-1 !bg-[#6949cf] !text-white hover:!bg-[#2648b6]",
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
  const [params] = useSearchParams();
  const requested = params.get("banner") ?? "";
  return <DemoForm key={requested} requested={requested} />;
}

function DemoForm({ requested }: { requested: string }) {
  const { getToken } = useAuth();
  const { pending } = useOutletContext<{ pending: number }>();
  const [reviewing, setReviewing] = useState(false);
  const [picked, setPicked] = useState<DemoFile>();
  const [banners, setBanners] = useState<DemoBanner[]>([]);
  const [manual, setManual] = useState<string>();
  const [selected, setSelected] = useState(requested);
  const [loadError, setLoadError] = useState("");
  const [revision, setRevision] = useState(0);
  const [loading, setLoading] = useState(true);
  const published = manual === undefined && !picked ? banners.find(b => b.id === selected) : undefined;
  const banner = picked ?? published;
  useEffect(() => {
    const controller = new AbortController();
    let fetching = false;
    async function load() {
      if (fetching) return;
      fetching = true;
      try {
        const token = await getToken();
        if (!token) throw Error();
        const rows = await request<DemoBanner[]>("/api/banners/published" + (selected ? "?banner=" + encodeURIComponent(selected) : ""), {
          signal: controller.signal, headers: { Authorization: "Bearer " + token },
        });
        if (controller.signal.aborted) return;
        setBanners(rows);
        if (!selected && rows.length) setSelected(rows[0].id);
        setLoadError(selected && !rows.some(row => row.id === selected)
          ? "Banner không khả dụng hoặc kết nối SFTP chưa có URL công khai." : "");
      } catch {
        if (!controller.signal.aborted) setLoadError("Không tải được banner đã đăng. Bạn vẫn có thể nhập Source thủ công.");
      } finally {
        fetching = false;
        if (!controller.signal.aborted) setLoading(false);
      }
    }
    void load();
    const timer = window.setInterval(load, 30000);
    return () => { controller.abort(); window.clearInterval(timer); };
  }, [getToken, selected, revision]);
  const [view, setView] = useState<AdView | "">("display");
  const [template, setTemplate] = useState(templates.display[0][0]);
  const [format, setFormat] = useState(adFormats.display[0][0]);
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

    const url = new URL(`site/${template}/index.html`, demoBase);
    url.searchParams.set("f", format);
    url.searchParams.set("b", demoAsset(source, view, format, banner));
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
    <PageHeading title="Ad Demo" description="Chọn file HTML từ SFTP để tạo link demo.">
      <Button className={pending > 0 ? "demo-pending" : ""} aria-expanded={reviewing}
        onClick={() => setReviewing(!reviewing)}>
        Banner chờ duyệt <span>{pending}</span>
      </Button>
    </PageHeading>
    <div className="demo-layout">
      <div className="grid min-w-0 content-start gap-4">
        <SftpManager picker={{ selected: banner, reviewing, onDeleted: (source, name) => {
          if (!usesDeletedFile(source, name, manual ?? banner?.source ?? "", view, format, banner)) return;
          setPicked(undefined);
          setManual("");
          clearOutput();
        }, onPick: file => {
          setPicked(file);
          setManual(undefined);
          clearOutput();
        } }} />
        <Card>
          <details open={!!requested}>
            <summary className="cursor-pointer font-semibold">Banner đã đăng · {banners.length}</summary>
        <section className="demo-published" aria-labelledby="demo-banner-title">
          <header>
            <h2 id="demo-banner-title">Banner đã đăng lên SFTP</h2>
            <Button disabled={loading} onClick={() => { setLoading(true); setRevision(value => value + 1); }}>Làm mới</Button>
          </header>
          {loadError && <p role="status">{loadError}</p>}
          {!loadError && !banners.length && <p role="status">{loading ? "Đang tải banner…" : "Chưa có banner đã đăng. Bạn có thể nhập Source bên dưới."}</p>}
          {!!banners.length && <ul>
            {banners.map(item => <li key={item.id}>
              <button type="button" aria-pressed={item.id === published?.id} onClick={() => {
                setPicked(undefined);
                setSelected(item.id);
                setManual(undefined);
                setLoadError("");
                clearOutput();
              }}>
                <span className="demo-radio" aria-hidden="true" />
                <strong>{item.html}</strong>
                <span className="demo-path" title={item.source}>{item.source}</span>
                <time dateTime={item.publishedAt}>{new Date(item.publishedAt).toLocaleString("vi-VN")}</time>
              </button>
            </li>)}
          </ul>}
        </section>
          </details>
        </Card>
      </div>
      <div className="grid min-w-0 content-start gap-4">
      <Card>
      <form className="grid gap-5" onSubmit={submit} onChange={clearOutput} onReset={() => {
        setView("display");
        setTemplate(templates.display[0][0]);
        setFormat(adFormats.display[0][0]);
        setPicked(undefined);
        setManual("");
        setLoadError("");
        clearOutput();
      }}>
        <header className="flex items-center justify-between">
          <strong>Cấu hình Ad Demo</strong>
          <Button className={actionColors.reset} type="reset">Đặt lại</Button>
        </header>
          <div className="demo-fields">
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
        <label className={field}><span className="flex flex-wrap justify-between gap-2">{view === "video" ? "Video Tag Source" : "Source"}
          {banner && <strong className="demo-filename">{banner.html}</strong>}</span>
          <input name="source" className={control} value={manual ?? banner?.source ?? ""}
            onChange={event => { setPicked(undefined); setManual(event.target.value); }} placeholder="Đường dẫn thư mục nguồn" required />
        </label>
        <div className="flex flex-wrap gap-2">
          <Button variant="primary" className={actionColors.submit} type="submit">Tạo link demo</Button>
          <Button className={actionColors.copy} disabled={!output} onClick={copyOutput}>Sao chép</Button>
          {output && <a className={`${uiStyles.uiButton} ${actionColors.open}`} href={output} target="_blank" rel="noopener noreferrer">Mở tab mới</a>}
        </div>
        <label className={field}>Output Source
          <textarea className={control} rows={3} value={output} readOnly />
        </label>
        <p role="status" className="m-0 min-h-5 text-[color:var(--ws-muted)]">{message}</p>
      </form>
      </Card>
          <TemplatePreview key={template} name={selectedTemplate?.[1]} image={selectedTemplate?.[2]} />
      </div>
    </div>
  </div>;
}
