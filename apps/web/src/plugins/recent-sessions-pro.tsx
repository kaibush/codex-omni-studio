import { defineClientPlugin, OmniServices } from "@codex-omni/plugin-sdk";

// The workspace switcher is a named navigation landmark. The home feed is a section.
const panel = 'nav[aria-label="最近对话"]';
const palettes = {
  dark: "--card:#1d222c; --foreground:#f5f7fa; --muted:#323b49; --muted-foreground:#c1cad8; --border:#414956;",
  light: "--card:#fff; --foreground:#18181b; --muted:#eef1f5; --muted-foreground:#4c5563; --border:#dce1e7;"
};

export function recentPanelCss(settings: Record<string, unknown>) {
  function number(value: unknown, fallback: number, max: number, min = 0) {
    return typeof value === "number" && Number.isFinite(value)
      ? Math.max(min, Math.min(max, Math.round(value))) : fallback;
  }
  const left = settings.side === "left";
  const width = number(settings.width, 420, 800, 280);
  const opacity = number(settings.opacity, 80, 100);
  const blur = number(settings.blur, 12, 40);
  const radius = number(settings.radius, 16, 36);
  const palette = settings.theme === "light" || settings.theme === "dark" ? palettes[settings.theme] : "";
  const shadow = settings.shadow === false ? "none" : "0 14px 44px -10px rgb(0 0 0 / 26%), 0 2px 8px rgb(0 0 0 / 7%)";
  const fill = `${panel} { width: var(--recent-available) !important; }`;
  return `
    ${panel} {
      ${palette}
      --recent-left: max(10px, env(safe-area-inset-left, 0px));
      --recent-right: max(10px, env(safe-area-inset-right, 0px));
      --recent-available: calc(100% - var(--recent-left) - var(--recent-right));
      box-sizing: border-box;
      left: ${left ? "var(--recent-left)" : "auto"} !important;
      right: ${left ? "auto" : "var(--recent-right)"} !important;
      width: ${width}px !important;
      max-width: var(--recent-available);
      opacity: 1 !important;
      color: var(--foreground);
      border-color: var(--border);
      border-radius: ${radius}px !important;
      background: color-mix(in srgb, var(--card) ${opacity}%, transparent) !important;
      background: rgb(from var(--card) r g b / ${opacity}%) !important;
      -webkit-backdrop-filter: blur(${blur}px);
      backdrop-filter: blur(${blur}px);
      box-shadow: ${shadow} !important;
    }
    ${settings.mobile === false ? "" : `@media (max-width: 480px) { ${fill} }
      @container (max-width: 480px) { ${fill} }`}
  `;
}

export default defineClientPlugin({
  activate(ctx) {
    const theme = ctx.get(OmniServices.Theme);
    let remove = theme.injectCss(recentPanelCss(ctx.settings.getAll()));
    ctx.settings.onChange(settings => {
      void remove();
      remove = theme.injectCss(recentPanelCss(settings));
    });
    ctx.onDispose(() => remove());
  }
});
