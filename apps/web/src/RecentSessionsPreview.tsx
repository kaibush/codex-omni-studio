import type { OmniKernel, OmniPluginManifest, OmniProjectSummary, OmniSessionSummary } from "@codex-omni/plugin-sdk";
import { ArrowUpDown, RotateCcw } from "lucide-react";
import { useEffect, useState } from "react";

export function RecentSettings({ manifest, kernel }: { manifest: OmniPluginManifest; kernel: OmniKernel | null }) {
  const fields = manifest.contributes.configuration;
  const [values, setValues] = useState<Record<string, unknown>>({});
  useEffect(() => {
    if (kernel) kernel.updatePluginSettings(manifest.id,
      Object.fromEntries(fields.map(f => [f.key, values[f.key] ?? f.default])));
  }, [kernel, fields, manifest.id, values]);

  return <fieldset className="sim-recent-settings" aria-label="最近对话预览设置" disabled={!kernel}>
    {fields.map(field => {
      const value = values[field.key] ?? field.default;
      const change = (next: unknown) => setValues(prev => ({ ...prev, [field.key]: next }));
      if (field.type === "number") return <label key={field.key} title={field.description}>
        <span>{field.label}</span><output>{String(value)}</output>
        <input aria-label={field.label} type="range" min={field.min} max={field.max} value={Number(value)}
          onChange={e => change(e.currentTarget.valueAsNumber)} />
      </label>;
      if (field.type === "select") return <label key={field.key}>
        {field.label}
        <select value={String(value)} onChange={e => change(e.target.value)}>
          {field.options?.map(o => <option key={o.value} value={o.value}>{o.label}</option>)}
        </select>
      </label>;
      if (field.type === "boolean") return <label key={field.key} title={field.description}>
        <input type="checkbox" checked={Boolean(value)} onChange={e => change(e.target.checked)} />{field.label}
      </label>;
      return null;
    })}
    <button type="button" onClick={() => setValues({})}><RotateCcw size={13} />恢复默认</button>
  </fieldset>;
}

export function RecentSessionsPreview({ sessions, projects, currentId, onOpen, onClose }: {
  sessions: OmniSessionSummary[];
  projects: OmniProjectSummary[];
  currentId: string;
  onOpen: (session: OmniSessionSummary) => void;
  onClose: () => void;
}) {
  const [byUpdate, setByUpdate] = useState(true);
  const rows = sessions.filter(s => !s.archived);
  if (byUpdate) rows.sort((a, b) => Number(b.isRunning) - Number(a.isRunning));
  else rows.reverse();
  return <div className="sim-recent-layer">
    <button type="button" aria-label="关闭最近对话" onClick={onClose} />
    <nav aria-label="最近对话">
      <div>
        <strong>最近对话</strong>
        <button type="button" onClick={() => setByUpdate(v => !v)} aria-label="最近对话排序规则">
          <ArrowUpDown size={13} />{byUpdate ? "更新时间" : "创建时间"}
        </button>
      </div>
      {rows.map(s => <button type="button" key={s.id} aria-current={s.id === currentId} onClick={() => onOpen(s)}>
        <span>{s.title}</span>
        <small>
          {projects.find(p => p.id === s.projectId)?.name} · {s.client}
          <span data-running={s.isRunning}>{s.updatedAt}</span>
        </small>
      </button>)}
    </nav>
  </div>;
}
