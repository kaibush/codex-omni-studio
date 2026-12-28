import React from "react";
import ReactDOM from "react-dom";
import { defineClientPlugin, OmniServices } from "@codex-omni/plugin-sdk";

export interface BackgroundTunerValues {
  opacity: number;
  brightness: number;
  contrast: number;
  saturate: number;
  blur: number;
}

export interface BackgroundTunerPreset {
  id: string;
  label: string;
  values: BackgroundTunerValues;
}

export const DEFAULT_TUNER_VALUES: BackgroundTunerValues = {
  opacity: 100,
  brightness: 100,
  contrast: 100,
  saturate: 100,
  blur: 0
};

export const TUNER_PRESETS: readonly BackgroundTunerPreset[] = [
  { id: "clear", label: "清透", values: { opacity: 45, brightness: 104, contrast: 96, saturate: 92, blur: 3 } },
  { id: "balanced", label: "均衡", values: { opacity: 78, brightness: 100, contrast: 100, saturate: 100, blur: 0 } },
  { id: "vivid", label: "鲜明", values: { opacity: 100, brightness: 105, contrast: 108, saturate: 118, blur: 0 } },
  { id: "frosted", label: "柔雾", values: { opacity: 72, brightness: 98, contrast: 94, saturate: 90, blur: 10 } }
];

const TARGET_SELECTOR = "[data-canvas-bg-media] > *, [data-ambient-scene], .sim-shader-canvas";
const STORAGE_KEY = "omni.plugin.background-tuner.v1";

function clampInt(value: unknown, fallback: number, min: number, max: number): number {
  return typeof value === "number" && Number.isFinite(value)
    ? Math.max(min, Math.min(max, Math.round(value)))
    : fallback;
}

export function normalizeTunerValues(raw: Record<string, unknown> | undefined): BackgroundTunerValues {
  const input = raw ?? {};
  return {
    opacity: clampInt(input.opacity, DEFAULT_TUNER_VALUES.opacity, 0, 100),
    brightness: clampInt(input.brightness, DEFAULT_TUNER_VALUES.brightness, 40, 160),
    contrast: clampInt(input.contrast, DEFAULT_TUNER_VALUES.contrast, 60, 150),
    saturate: clampInt(input.saturate, DEFAULT_TUNER_VALUES.saturate, 0, 180),
    blur: clampInt(input.blur, DEFAULT_TUNER_VALUES.blur, 0, 24)
  };
}

export function isDefaultTunerValues(values: BackgroundTunerValues): boolean {
  return (
    values.opacity === DEFAULT_TUNER_VALUES.opacity &&
    values.brightness === DEFAULT_TUNER_VALUES.brightness &&
    values.contrast === DEFAULT_TUNER_VALUES.contrast &&
    values.saturate === DEFAULT_TUNER_VALUES.saturate &&
    values.blur === DEFAULT_TUNER_VALUES.blur
  );
}

export function backgroundTunerCss(
  raw: Record<string, unknown> | BackgroundTunerValues,
  options?: { bypass?: boolean; forceOpacity?: boolean }
): string {
  if (options?.bypass) return "";
  const v = normalizeTunerValues(raw as Record<string, unknown>);
  if (!options?.forceOpacity && isDefaultTunerValues(v)) return "";

  const filters: string[] = [];
  if (v.brightness !== 100) filters.push(`brightness(${(v.brightness / 100).toFixed(2)})`);
  if (v.contrast !== 100) filters.push(`contrast(${(v.contrast / 100).toFixed(2)})`);
  if (v.saturate !== 100) filters.push(`saturate(${(v.saturate / 100).toFixed(2)})`);
  if (v.blur > 0) filters.push(`blur(${v.blur}px)`);

  const rules: string[] = [];
  if (v.opacity !== 100 || options?.forceOpacity) {
    rules.push(`opacity: ${(v.opacity / 100).toFixed(2)} !important;`);
  }
  if (filters.length > 0) {
    rules.push(`filter: ${filters.join(" ")} !important;`);
  }
  if (v.blur > 0) {
    rules.push(`transform: scale(${(1 + v.blur * 0.0045).toFixed(3)}) !important;`);
  }
  rules.push("transition: opacity 140ms ease, filter 140ms ease !important;");

  return `${TARGET_SELECTOR} {\n  ${rules.join("\n  ")}\n}`;
}

interface PersistedProfiles {
  separatePolarity: boolean;
  light?: BackgroundTunerValues | undefined;
  dark?: BackgroundTunerValues | undefined;
  shared?: BackgroundTunerValues | undefined;
}

function readPersisted(): PersistedProfiles | null {
  try {
    if (typeof window === "undefined" || !window.localStorage) return null;
    const raw = window.localStorage.getItem(STORAGE_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as Partial<PersistedProfiles>;
    if (!parsed || typeof parsed !== "object") return null;
    return {
      separatePolarity: parsed.separatePolarity !== false,
      light: parsed.light ? normalizeTunerValues(parsed.light as unknown as Record<string, unknown>) : undefined,
      dark: parsed.dark ? normalizeTunerValues(parsed.dark as unknown as Record<string, unknown>) : undefined,
      shared: parsed.shared ? normalizeTunerValues(parsed.shared as unknown as Record<string, unknown>) : undefined
    };
  } catch {
    return null;
  }
}

function writePersisted(data: PersistedProfiles): void {
  try {
    if (typeof window === "undefined" || !window.localStorage) return;
    window.localStorage.setItem(STORAGE_KEY, JSON.stringify(data));
  } catch {
    // Ignore storage quota / private-mode errors
  }
}

interface SliderSpec {
  key: keyof BackgroundTunerValues;
  label: string;
  min: number;
  max: number;
  unit: string;
}

const SLIDERS: readonly SliderSpec[] = [
  { key: "opacity", label: "透明度", min: 0, max: 100, unit: "%" },
  { key: "brightness", label: "明亮度", min: 40, max: 160, unit: "%" },
  { key: "contrast", label: "对比度", min: 60, max: 150, unit: "%" },
  { key: "saturate", label: "饱和度", min: 0, max: 180, unit: "%" },
  { key: "blur", label: "柔焦模糊", min: 0, max: 24, unit: "px" }
];

function clampPosition(panel: HTMLElement, x: number, y: number) {
  const frame = panel.offsetParent ?? document.documentElement;
  const style = getComputedStyle(panel);
  const edge = (side: string) => 8 + (parseFloat(style.getPropertyValue("--bgt-" + side)) || 0);
  return {
    x: Math.max(edge("left"), Math.min(Math.round(x), frame.clientWidth - panel.offsetWidth - edge("right"))),
    y: Math.max(edge("top"), Math.min(Math.round(y), frame.clientHeight - panel.offsetHeight - edge("bottom")))
  };
}

export default defineClientPlugin({
  activate(ctx) {
    const theme = ctx.get(OmniServices.Theme);
    const initialSettings = ctx.settings.getAll();
    const persisted = readPersisted();
    const fallbackValues = normalizeTunerValues(initialSettings);

    let polarity: "light" | "dark" = theme.resolvedPolarity === "dark" ? "dark" : "light";
    let separatePolarity = persisted
      ? persisted.separatePolarity
      : initialSettings.separatePolarity !== false;
    let profiles: { light: BackgroundTunerValues; dark: BackgroundTunerValues; shared: BackgroundTunerValues } = {
      light: persisted?.light ?? { ...fallbackValues },
      dark: persisted?.dark ?? { ...fallbackValues },
      shared: persisted?.shared ?? { ...fallbackValues }
    };
    let open = false;
    let comparing = false;
    let removeCss: () => void | Promise<void> = () => {};

    const listeners = new Set<() => void>();
    const emit = () => {
      for (const listener of listeners) listener();
    };

    const getActiveValues = (): BackgroundTunerValues =>
      separatePolarity ? profiles[polarity] : profiles.shared;

    const applyCss = () => {
      void removeCss();
      const active = getActiveValues();
      const css = backgroundTunerCss(active, {
        bypass: comparing,
        forceOpacity: !isDefaultTunerValues(active)
      });
      removeCss = css ? theme.injectCss(css) : () => {};
    };

    const syncPolarity = (next: "light" | "dark") => {
      if (next === polarity) return;
      polarity = next;
      applyCss();
      emit();
    };

    const setValues = (next: BackgroundTunerValues, persist = true) => {
      const normalized = normalizeTunerValues(next as unknown as Record<string, unknown>);
      if (separatePolarity) {
        profiles = { ...profiles, [polarity]: normalized };
      } else {
        profiles = { ...profiles, shared: normalized };
      }
      if (persist) {
        writePersisted({
          separatePolarity,
          light: profiles.light,
          dark: profiles.dark,
          shared: profiles.shared
        });
      }
      applyCss();
      emit();
    };

    const setSeparate = (next: boolean, persist = true) => {
      separatePolarity = next;
      if (persist) {
        writePersisted({
          separatePolarity,
          light: profiles.light,
          dark: profiles.dark,
          shared: profiles.shared
        });
      }
      applyCss();
      emit();
    };

    const resetCurrent = (persist = true) => {
      setValues({ ...DEFAULT_TUNER_VALUES }, persist);
    };

    const setOpen = (next: boolean) => {
      if (open === next) return;
      open = next;
      if (!open && comparing) {
        comparing = false;
        applyCss();
      }
      emit();
    };

    const setComparing = (next: boolean) => {
      if (comparing === next) return;
      comparing = next;
      applyCss();
      emit();
    };

    applyCss();

    ctx.settings.onChange((settings) => {
      if (typeof settings.separatePolarity === "boolean") {
        separatePolarity = settings.separatePolarity;
      }
      const next = normalizeTunerValues(settings);
      profiles = { light: { ...next }, dark: { ...next }, shared: { ...next } };
      applyCss();
      emit();
    });

    ctx.commands.register({
      id: "bg-tuner.toggle",
      title: "背景调光台：打开 / 关闭悬浮面板",
      slash: "/bg-tune",
      keybinding: "Mod+Shift+B",
      run: () => {
        setOpen(!open);
        return { open };
      }
    });

    ctx.ui.registerMenu({
      id: "bg-tuner-menu",
      menuId: "header/more",
      label: "背景调光台",
      icon: "sliders-horizontal",
      command: "bg-tuner.toggle"
    });

    ctx.onDispose(() => {
      void removeCss();
    });

    function StatusTrigger(props: { isDark?: boolean }) {
      const [, forceUpdate] = React.useReducer((n: number) => n + 1, 0);
      const btnRef = React.useRef<HTMLButtonElement | null>(null);
      const panelRef = React.useRef<HTMLDivElement | null>(null);
      const [hostContainer, setHostContainer] = React.useState<HTMLElement | null>(null);
      const [inSimulator, setInSimulator] = React.useState(false);
      const [compact, setCompact] = React.useState(false);
      const [pos, setPos] = React.useState<{ x: number; y: number } | null>(null);
      const dragRef = React.useRef<{
        startX: number;
        startY: number;
        originX: number;
        originY: number;
        pointerId: number;
        scale: number;
      } | null>(null);

      React.useEffect(() => {
        listeners.add(forceUpdate);
        return () => {
          listeners.delete(forceUpdate);
        };
      }, []);

      React.useEffect(() => {
        if (typeof props.isDark === "boolean") {
          syncPolarity(props.isDark ? "dark" : "light");
        }
      }, [props.isDark]);

      React.useEffect(() => {
        if (typeof document === "undefined") return;
        const sim = btnRef.current?.closest(".sim-host-frame") as HTMLElement | null;
        if (sim) {
          setHostContainer(sim);
          setInSimulator(true);
          // Open automatically in Studio live preview so visitors can test sliders immediately.
          setOpen(true);
        } else {
          setHostContainer(document.body);
          setInSimulator(false);
        }
      }, []);

      const dark = typeof props.isDark === "boolean" ? props.isDark : polarity === "dark";
      const active = getActiveValues();
      const customized = !isDefaultTunerValues(active);

      React.useLayoutEffect(() => {
        const panel = panelRef.current;
        if (!open || !panel || !hostContainer) return;
        const fit = () => {
          dragRef.current = null;
          setPos(current => current && clampPosition(panel, current.x, current.y));
        };
        const observer = new ResizeObserver(fit);
        observer.observe(panel);
        if (inSimulator) observer.observe(hostContainer);
        window.addEventListener("resize", fit);
        const release = () => setComparing(false);
        window.addEventListener("blur", release);
        return () => {
          observer.disconnect();
          window.removeEventListener("resize", fit);
          window.removeEventListener("blur", release);
        };
      }, [open, hostContainer, inSimulator]);

      const handleDragStart = (event: React.PointerEvent<HTMLDivElement>) => {
        if (!event.isPrimary || event.button !== 0 || (event.target as HTMLElement).closest("button")) return;
        const panel = panelRef.current;
        if (!panel) return;
        dragRef.current = {
          pointerId: event.pointerId,
          startX: event.clientX,
          startY: event.clientY,
          originX: panel.offsetLeft,
          originY: panel.offsetTop,
          // Studio scales its virtual desktop to fit the preview pane.
          scale: inSimulator ? panel.getBoundingClientRect().width / panel.offsetWidth : 1
        };
        event.currentTarget.setPointerCapture(event.pointerId);
      };

      const handleDragMove = (event: React.PointerEvent<HTMLDivElement>) => {
        const drag = dragRef.current;
        const panel = panelRef.current;
        if (!drag || drag.pointerId !== event.pointerId || !panel) return;
        setPos(clampPosition(panel,
          drag.originX + (event.clientX - drag.startX) / drag.scale,
          drag.originY + (event.clientY - drag.startY) / drag.scale
        ));
      };

      const handleDragEnd = (event: React.PointerEvent<HTMLDivElement>) => {
        if (dragRef.current?.pointerId === event.pointerId) dragRef.current = null;
      };

      const activePreset = TUNER_PRESETS.find(
        (p) =>
          p.values.opacity === active.opacity &&
          p.values.brightness === active.brightness &&
          p.values.contrast === active.contrast &&
          p.values.saturate === active.saturate &&
          p.values.blur === active.blur
      );

      const floatingPanel =
        open && hostContainer
          ? ReactDOM.createPortal(
              <div
                ref={panelRef}
                role="dialog"
                data-compact={compact}
                onKeyDown={event => {
                  if (event.key === "Escape") {
                    event.stopPropagation();
                    setOpen(false);
                    btnRef.current?.focus();
                  }
                }}
                aria-label="背景调光悬浮面板"
                className={`omni-bgt-panel ${dark ? "is-dark" : "is-light"} ${inSimulator ? "is-sim" : "is-host"}`}
                style={
                  pos
                    ? { left: `${pos.x}px`, top: `${pos.y}px`, right: "auto", bottom: "auto" }
                    : undefined
                }
              >
                <style>{PANEL_STYLES}</style>
                <div
                  className="omni-bgt-head"
                  onPointerDown={handleDragStart}
                  onPointerMove={handleDragMove}
                  onPointerUp={handleDragEnd}
                  onPointerCancel={handleDragEnd}
                  onLostPointerCapture={handleDragEnd}
                  title="按住标题栏可拖动悬浮窗位置"
                >
                  <div className="omni-bgt-title">
                    <span className="omni-bgt-dot" />
                    <strong>背景调光台</strong>
                    <span className="omni-bgt-mode">{dark ? "深色" : "浅色"}</span>
                  </div>
                  <div className="omni-bgt-actions">
                    <button
                      type="button"
                      className={`omni-bgt-icon-btn ${comparing ? "active" : ""}`}
                      onPointerDown={event => {
                        event.currentTarget.setPointerCapture(event.pointerId);
                        setComparing(true);
                      }}
                      onKeyDown={event => {
                        if (event.key === " " || event.key === "Enter") setComparing(true);
                      }}
                      onKeyUp={() => setComparing(false)}
                      onBlur={() => setComparing(false)}
                      onLostPointerCapture={() => setComparing(false)}
                      onContextMenu={event => event.preventDefault()}
                      onPointerUp={() => setComparing(false)}
                      onPointerCancel={() => setComparing(false)}
                      title="按住临时恢复原生背景对比效果"
                    >
                      {comparing ? "原图中" : "按住对比"}
                    </button>
                    <button
                      type="button"
                      className="omni-bgt-close"
                      aria-label={compact ? "展开全部调光选项" : "仅显示透明度"}
                      aria-expanded={!compact}
                      onClick={() => setCompact(value => !value)}
                    >
                      {compact ? "+" : "−"}
                    </button>
                    <button
                      type="button"
                      className="omni-bgt-close"
                      aria-label="关闭背景调光面板"
                      onClick={() => setOpen(false)}
                    >
                      ×
                    </button>
                  </div>
                </div>

                <div className="omni-bgt-body" key={String(compact)}>
                  <div className="omni-bgt-presets" role="group" aria-label="快捷场景预设">
                    {TUNER_PRESETS.map((preset) => (
                      <button
                        key={preset.id}
                        type="button"
                        className={activePreset?.id === preset.id ? "active" : ""}
                        onClick={() => setValues({ ...preset.values }, !inSimulator)}
                      >
                        {preset.label}
                      </button>
                    ))}
                  </div>

                  <div className="omni-bgt-sliders">
                    {SLIDERS.map((s) => (
                      <label key={s.key} className="omni-bgt-row">
                        <span
                          className="omni-bgt-row-head"
                          onDoubleClick={() =>
                            setValues({ ...active, [s.key]: DEFAULT_TUNER_VALUES[s.key] }, !inSimulator)
                          }
                          title="双击单项恢复默认值"
                        >
                          <span>{s.label}</span>
                          <span className="omni-bgt-val">
                            {active[s.key]}
                            {s.unit}
                          </span>
                        </span>
                        <input
                          type="range"
                          min={s.min}
                          max={s.max}
                          step={1}
                          aria-label={s.label}
                          value={active[s.key]}
                          onChange={(e) =>
                            setValues({ ...active, [s.key]: Number(e.target.value) }, !inSimulator)
                          }
                        />
                      </label>
                    ))}
                  </div>

                  <div className="omni-bgt-foot">
                    <label className="omni-bgt-check">
                      <input
                        type="checkbox"
                        checked={separatePolarity}
                        onChange={(e) => setSeparate(e.target.checked, !inSimulator)}
                      />
                      <span>浅/深色分套记忆</span>
                    </label>
                    <button
                      type="button"
                      className="omni-bgt-reset"
                      disabled={!customized}
                      onClick={() => resetCurrent(!inSimulator)}
                    >
                      恢复默认
                    </button>
                  </div>
                </div>
              </div>,
              hostContainer
            )
          : null;

      return (
        <>
          <button
            ref={btnRef}
            type="button"
            onClick={() => setOpen(!open)}
            aria-expanded={open}
            title="打开或收起悬浮背景调光面板 (Mod+Shift+B)"
            style={{
              display: "inline-flex",
              alignItems: "center",
              gap: "5px",
              border: 0,
              background: "none",
              color: "inherit",
              font: "inherit",
              padding: "0 2px",
              whiteSpace: "nowrap",
              cursor: "pointer"
            }}
          >
            <span
              aria-hidden="true"
              style={{
                width: "6px",
                height: "6px",
                borderRadius: "999px",
                background: customized ? "#3b82f6" : "currentColor",
                opacity: customized ? 1 : 0.45
              }}
            />
            <span>{customized ? `调光 ${active.opacity}%` : "背景调光"}</span>
          </button>
          {floatingPanel}
        </>
      );
    }

    ctx.ui.registerStatusbarItem({
      id: "bg-tuner-trigger",
      alignment: "right",
      tooltip: "悬浮微调背景透明度与明亮度",
      component: StatusTrigger
    });
  }
});

const PANEL_STYLES = `
.omni-bgt-panel {
  z-index: 9999;
  --bgt-left: 0px;
  --bgt-right: 0px;
  --bgt-top: 0px;
  --bgt-bottom: 0px;
  --bgt-gap: 36px;
  display: flex;
  flex-direction: column;
  width: 324px;
  max-width: calc(100% - 16px - var(--bgt-left) - var(--bgt-right));
  max-height: calc(100% - 8px - var(--bgt-gap) - var(--bgt-top) - var(--bgt-bottom));
  right: calc(8px + var(--bgt-right));
  bottom: calc(var(--bgt-gap) + var(--bgt-bottom));
  border-radius: 16px;
  padding: 8px 12px 10px;
  box-sizing: border-box;
  font: 12px/1.45 -apple-system, BlinkMacSystemFont, "Segoe UI", system-ui, sans-serif;
  -webkit-backdrop-filter: blur(18px) saturate(1.4);
  backdrop-filter: blur(18px) saturate(1.4);
  user-select: none;
  animation: omni-bgt-in 140ms ease-out;
}
.omni-bgt-panel.is-host {
  position: fixed;
  --bgt-left: env(safe-area-inset-left, 0px);
  --bgt-right: env(safe-area-inset-right, 0px);
  --bgt-top: env(safe-area-inset-top, 0px);
  --bgt-bottom: env(safe-area-inset-bottom, 0px);
}
@media (max-height: 480px) {
  .omni-bgt-panel.is-host { --bgt-gap: 8px; }
}
@media (max-width: 520px) {
  .omni-bgt-panel.is-host {
    left: calc(8px + var(--bgt-left));
    margin-inline: auto;
  }
}
.omni-bgt-panel.is-sim {
  position: absolute;
}
.omni-bgt-panel.is-light {
  background: rgba(255, 255, 255, 0.86);
  color: #16181d;
  border: 1px solid rgba(15, 23, 42, 0.12);
  box-shadow: 0 18px 42px -12px rgba(15, 23, 42, 0.22), 0 2px 6px rgba(15, 23, 42, 0.06);
  --bgt-muted: #5a6472;
  --bgt-chip-bg: rgba(15, 23, 42, 0.05);
  --bgt-chip-border: rgba(15, 23, 42, 0.10);
  --bgt-accent: #2563eb;
  --bgt-accent-soft: rgba(37, 99, 235, 0.12);
}
.omni-bgt-panel.is-dark {
  background: rgba(20, 24, 32, 0.86);
  color: #f1f5f9;
  border: 1px solid rgba(255, 255, 255, 0.12);
  box-shadow: 0 20px 48px -12px rgba(0, 0, 0, 0.56), 0 2px 8px rgba(0, 0, 0, 0.25);
  --bgt-muted: #9aa6b8;
  --bgt-chip-bg: rgba(255, 255, 255, 0.07);
  --bgt-chip-border: rgba(255, 255, 255, 0.12);
  --bgt-accent: #60a5fa;
  --bgt-accent-soft: rgba(96, 165, 250, 0.18);
}
@keyframes omni-bgt-in {
  from { opacity: 0; transform: translateY(6px) scale(0.98); }
  to { opacity: 1; transform: translateY(0) scale(1); }
}
.omni-bgt-head {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 8px;
  cursor: grab;
  flex-shrink: 0;
  touch-action: none;
  white-space: nowrap;
  padding-bottom: 6px;
  margin-bottom: 6px;
  border-bottom: 1px solid var(--bgt-chip-border);
}
.omni-bgt-body {
  overflow-y: auto;
  overscroll-behavior: contain;
  scrollbar-width: thin;
}
.omni-bgt-panel[data-compact="true"] :is(.omni-bgt-presets, .omni-bgt-foot, .omni-bgt-row:not(:first-child)) {
  display: none;
}
.omni-bgt-head:active { cursor: grabbing; }
.omni-bgt-title {
  display: flex;
  align-items: center;
  gap: 6px;
  min-width: 0;
}
.omni-bgt-title strong { font-size: 12.5px; font-weight: 600; letter-spacing: 0.01em; }
.omni-bgt-dot {
  width: 7px;
  height: 7px;
  border-radius: 999px;
  background: var(--bgt-accent);
  box-shadow: 0 0 8px var(--bgt-accent);
}
.omni-bgt-mode {
  font-size: 10px;
  padding: 1px 6px;
  border-radius: 999px;
  background: var(--bgt-chip-bg);
  color: var(--bgt-muted);
}
.omni-bgt-actions {
  display: flex;
  align-items: center;
  gap: 5px;
}
.omni-bgt-icon-btn {
  border: 1px solid var(--bgt-chip-border);
  background: var(--bgt-chip-bg);
  color: var(--bgt-muted);
  border-radius: 999px;
  padding: 2px 8px;
  font: inherit;
  font-size: 11px;
  min-height: 32px;
  touch-action: none;
  -webkit-touch-callout: none;
  cursor: pointer;
}
.omni-bgt-icon-btn.active {
  background: var(--bgt-accent-soft);
  border-color: var(--bgt-accent);
  color: var(--bgt-accent);
}
.omni-bgt-close {
  border: 0;
  background: transparent;
  color: var(--bgt-muted);
  width: 32px;
  height: 32px;
  border-radius: 999px;
  font-size: 16px;
  line-height: 1;
  cursor: pointer;
  display: grid;
  place-items: center;
}
.omni-bgt-close:hover { background: var(--bgt-chip-bg); color: inherit; }
.omni-bgt-presets {
  display: grid;
  grid-template-columns: repeat(4, 1fr);
  gap: 6px;
  margin-bottom: 12px;
}
.omni-bgt-presets button {
  border: 1px solid var(--bgt-chip-border);
  background: var(--bgt-chip-bg);
  color: inherit;
  border-radius: 8px;
  padding: 7px 0;
  font: inherit;
  font-size: 11px;
  font-weight: 500;
  cursor: pointer;
  transition: background 120ms ease, border-color 120ms ease;
}
.omni-bgt-presets button:hover { border-color: var(--bgt-accent); }
.omni-bgt-presets button.active {
  background: var(--bgt-accent-soft);
  border-color: var(--bgt-accent);
  color: var(--bgt-accent);
  font-weight: 600;
}
.omni-bgt-sliders {
  display: flex;
  flex-direction: column;
  gap: 3px;
}
.omni-bgt-row {
  display: grid;
  grid-template-columns: 54px minmax(0, 1fr) 40px;
  align-items: center;
  gap: 5px;
  font-size: 12px;
}
.omni-bgt-row-head { display: contents; }
.omni-bgt-val {
  grid-column: 3;
  text-align: right;
  font-family: ui-monospace, SFMono-Regular, Menlo, monospace;
  font-variant-numeric: tabular-nums;
  font-size: 11px;
  color: var(--bgt-muted);
}
.omni-bgt-row input[type="range"] {
  width: 100%;
  grid-area: 1 / 2;
  height: 32px;
  touch-action: pan-y;
  margin: 0;
  accent-color: var(--bgt-accent);
  cursor: pointer;
}
.omni-bgt-foot {
  display: flex;
  align-items: center;
  justify-content: space-between;
  margin-top: 12px;
  padding-top: 10px;
  border-top: 1px solid var(--bgt-chip-border);
}
.omni-bgt-check {
  display: inline-flex;
  align-items: center;
  gap: 5px;
  font-size: 11px;
  color: var(--bgt-muted);
  cursor: pointer;
}
.omni-bgt-check input {
  margin: 0;
  accent-color: var(--bgt-accent);
}
.omni-bgt-reset {
  border: 1px solid var(--bgt-chip-border);
  background: transparent;
  color: inherit;
  border-radius: 7px;
  padding: 7px 9px;
  font: inherit;
  font-size: 11px;
  cursor: pointer;
}
.omni-bgt-reset:hover:not(:disabled) { border-color: var(--bgt-accent); color: var(--bgt-accent); }
.omni-bgt-reset:disabled { opacity: 0.42; cursor: default; }
`;
