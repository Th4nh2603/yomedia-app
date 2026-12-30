import { useState } from "react";
import { Card, CardHeader } from "../../components/ui/Card";
import { Button } from "../../components/ui/Button";
import { Alert } from "../../components/ui/Alert";
import {
  audioRates, encoderModes, type EncoderMode, canUseWebCodecs, frameRates, readVideoSettings, resolutions, sampleRates,
  saveVideoSettings, videoDefaults, type VideoPreferences,
} from "../../videoPreferences";

export function VideoSettings() {
  const [settings, setSettings] = useState(readVideoSettings);
  const [status, setStatus] = useState<"saved" | "error">();
  function update(change: Partial<VideoPreferences>) {
    setSettings(current => ({ ...current, ...change }));
    setStatus(undefined);
  }
  const numberField = "rounded-lg border border-solid [border-color:var(--ws-border)] [background:var(--ws-bg)] p-2";
  return <Card id="settings-video" tabIndex={-1}>
    <CardHeader title="Video compression" subtitle="MP4 · H.264 video · AAC audio" />
    <form className="grid gap-5" onSubmit={event => {
      event.preventDefault();
      try {
        const next = settings.auto ? { ...settings, videoKbps: videoDefaults.videoKbps } : settings;
        saveVideoSettings(next);
        setSettings(next);
        setStatus("saved");
      } catch { setStatus("error"); }
    }}>
      <label className="grid gap-2">Compression mode
        <select value={settings.mode} onChange={e => update({ mode: e.target.value as EncoderMode })}>
          {Object.entries(encoderModes).map(([value, label]) => <option key={value} value={value}>{label}</option>)}
        </select>
        <span className="text-[color:var(--ws-muted)]">
          {settings.mode === "auto" ? "FFmpeg 2-pass with Fast fallback." : settings.mode === "quality"
            ? "FFmpeg 2-pass only. Uses more CPU and memory." : "Mediabunny or MediaRecorder for faster compression."}
        </span>
      </label>
      {settings.mode !== "quality" && !canUseWebCodecs() && <Alert variant="warning" title="Compatibility mode">
        Open this workspace over HTTPS or localhost in a WebCodecs browser for Mediabunny.
        MediaRecorder may vary the frame rate, audio settings and output format.
      </Alert>}
      <div className="grid grid-cols-2 gap-4 until600:grid-cols-1 [&_label]:grid [&_label]:gap-2">
        <label>Resolution
          <select value={settings.resolution} onChange={e => update({ resolution: e.target.value })}>
            {resolutions.map(value => <option key={value} value={value}>{value.replace("x", " × ")}</option>)}
          </select>
        </label>
        <label>Frame rate
          <select value={settings.fps} onChange={e => update({ fps: Number(e.target.value) })}>
            {frameRates.map(value => <option key={value} value={value}>{value} FPS</option>)}
          </select>
        </label>
        <label>Maximum output size (MB)
          <input className={numberField} type="number" required min={1} max={100} value={settings.maxMB || ""}
            onChange={e => update({ maxMB: Number(e.target.value) })} />
        </label>
        <label>Video bitrate (kbps)
          <input className={numberField} type="number" required min={50} max={20000} disabled={settings.auto}
            placeholder="Auto" value={settings.auto ? "" : settings.videoKbps || ""}
            onChange={e => update({ videoKbps: Number(e.target.value) })} />
        </label>
        <label>Audio bitrate
          <select value={settings.audioKbps} onChange={e => update({ audioKbps: Number(e.target.value) })}>
            {audioRates.map(value => <option key={value} value={value}>{value} kbps</option>)}
          </select>
        </label>
        <label>Audio sample rate
          <select value={settings.sampleRate} onChange={e => update({ sampleRate: Number(e.target.value) })}>
            {sampleRates.map(value => <option key={value} value={value}>{value} Hz</option>)}
          </select>
        </label>
      </div>
      <div className="grid gap-3">
        {([["auto", "Calculate bitrate from duration and size limit"], ["preserveAspect", "Preserve aspect ratio"],
          ["hardware", "Allow hardware acceleration (Fast)"], ["always", "Also convert videos below the size limit"]] as const)
          .map(([key, label]) => <label key={key} className="flex items-center gap-2">
            <input type="checkbox" checked={settings[key]} onChange={e => update({ [key]: e.target.checked })} />{label}
          </label>)}
      </div>
      <p className="text-[color:var(--ws-muted)]">
        {settings.auto ? "Bitrate is calculated from the duration and size limit." :
          "Manual bitrate can leave unused space. Enable automatic bitrate to target the size limit."}
        {" "}Settings are saved in this browser.
      </p>
      <div className="flex flex-wrap gap-3">
        <Button type="submit" variant="primary">Save settings</Button>
        <Button type="button" onClick={() => update(videoDefaults)}>Reset to defaults</Button>
      </div>
      {status === "saved" && <p role="status">Video settings saved.</p>}
      {status === "error" && <p role="alert">Check the values and allow browser storage to save settings.</p>}
    </form>
  </Card>;
}
