import { useRef, useState } from "react";
import { formatHex, parse } from "culori";
import { withAlpha, type Palettes } from "./palette";
import {
  exportPaletteCss,
  importPaletteCss,
  MAX_CSS_SIZE,
} from "./palette-css";

const fields = [
  ["--primary", "主色"],
  ["--live-accent", "实时强调色"],
  ["--background", "画布"],
  ["--foreground", "正文"],
  ["--card", "卡片"],
  ["--sidebar", "侧栏"],
] as const;

export default function PaletteEditor({
  palettes,
  radiusPx,
  mode,
  onMode,
  onChange,
}: {
  palettes: Palettes;
  radiusPx: number;
  mode: keyof Palettes;
  onMode: (mode: keyof Palettes) => void;
  onChange: (palettes: Palettes, radiusPx: number) => void;
}) {
  const fileInput = useRef<HTMLInputElement>(null);
  const [reading, setReading] = useState(false);
  const [source, setSource] = useState("");
  const [message, setMessage] = useState("");
  const [error, setError] = useState("");
  const palette = palettes[mode];
  const readFile = async (file: File) => {
    setError("");
    setMessage("");
    setReading(true);
    try {
      if (file.size > MAX_CSS_SIZE) {
        setError("请选择小于 128 KB 的 CSS 文件。");
        return;
      }
      setSource(await file.text());
    } catch {
      setError("文件读取失败，可直接粘贴 CSS。");
    } finally {
      setReading(false);
    }
  };
  const apply = () => {
    try {
      const result = importPaletteCss(source, palettes);
      const { light, dark } = result.counts;
      onChange(result.palettes, result.radiusPx ?? radiusPx);
      if (!result.counts[mode]) onMode(light ? "light" : "dark");
      setMessage(
        "已应用亮色 " + light + " 项、暗色 " + dark + " 项。可继续微调颜色。",
      );
      setError("");
    } catch (err) {
      setMessage("");
      setError(err instanceof Error ? err.message : "请检查配色格式。");
    }
  };
  return (
    <>
      <details className="ts-palette-css">
        <summary>导入或导出 tweakcn / shadcn 配色</summary>
        <label className="ts-field">
          <span>
            粘贴或载入 :root 和 .dark
            配色。可以只提供一种模式，其余颜色沿用当前值。
          </span>
          <textarea
            aria-label="配色 CSS"
            disabled={reading}
            spellCheck={false}
            rows={6}
            placeholder=":root { --primary: oklch(0.51 0.16 260); }"
            value={source}
            onChange={(e) => {
              setSource(e.target.value);
              setMessage("");
              setError("");
            }}
          />
        </label>
        <div className="ts-palette-actions">
          <input
            hidden
            type="file"
            ref={fileInput}
            accept=".css,text/css"
            onChange={(event) => {
              const file = event.target.files?.[0];
              event.target.value = "";
              if (file) void readFile(file);
            }}
          />
          <button
            type="button"
            className="btn-glass-soft sm"
            disabled={reading}
            onClick={() => fileInput.current?.click()}
          >
            载入文件
          </button>
          <button
            type="button"
            className="btn-macos-primary sm"
            disabled={reading || !source.trim()}
            onClick={apply}
          >
            应用配色
          </button>
          <a
            className="btn-glass-soft sm"
            download="omni-palette.css"
            href={
              "data:text/css;charset=utf-8," +
              encodeURIComponent(exportPaletteCss(palettes, radiusPx))
            }
          >
            下载当前 CSS
          </a>
        </div>
        {message && <p role="status">{message}</p>}
        {error && <p role="alert">{error}</p>}
      </details>
      <div className="ts-palette-actions" role="group" aria-label="编辑模式">
        {(["light", "dark"] as const).map((value) => (
          <button
            key={value}
            type="button"
            aria-pressed={value === mode}
            className={value === mode ? "ts-seg-btn active" : "ts-seg-btn"}
            onClick={() => onMode(value)}
          >
            {value === "light" ? "亮色" : "暗色"}
          </button>
        ))}
      </div>
      <div className="ts-color-grid">
        {fields.map(([key, label]) => {
          const color =
            palette[key] ??
            (key === "--sidebar" ? palette["--card"] : palette["--primary"]);
          const alpha = parse(color)?.alpha ?? 1;
          const hex = formatHex(color);
          return (
            <label key={key} className="ts-color-cell">
              <span>
                {label}
                {alpha < 1 && " · " + Math.round(alpha * 100) + "%"}
              </span>
              <div className="ts-color-input-row">
                <input
                  type="color"
                  aria-label={label}
                  value={hex}
                  onChange={(e) => {
                    const next =
                      alpha < 1
                        ? withAlpha(e.target.value, alpha)
                        : e.target.value;
                    onChange(
                      { ...palettes, [mode]: { ...palette, [key]: next } },
                      radiusPx,
                    );
                  }}
                />
                <code>{hex}</code>
              </div>
            </label>
          );
        })}
      </div>
      <label className="ts-color-cell">
        <span>全局圆角 ({radiusPx}px)</span>
        <input
          type="range"
          min={0}
          max={24}
          step={0.1}
          value={radiusPx}
          onChange={(e) => onChange(palettes, Number(e.target.value))}
        />
      </label>
    </>
  );
}
