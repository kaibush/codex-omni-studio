import { formatRgb, parse, rgb, wcagContrast } from "culori";

export type Palette = Record<string, string> & {
  "--background": string;
  "--foreground": string;
  "--card": string;
  "--primary": string;
};
export type Palettes = Record<"light" | "dark", Palette>;

export function contrastInk(color: string) {
  const parsed = parse(color);
  return parsed && wcagContrast(parsed, "black") > wcagContrast(parsed, "white")
    ? "#000000"
    : "#ffffff";
}

export function withAlpha(color: string, alpha: number) {
  const value = rgb(color);
  return value ? formatRgb({ ...value, alpha }) : color;
}

// Host light declarations also match html.dark. Supply a value for every
// supported key in both modes, even when only one CSS block was imported.
export function themeTokens(palette: Palette, hasWallpaper: boolean) {
  const ink = palette["--foreground"];
  const card = palette["--card"];
  const primary = palette["--primary"];
  const onPrimary = palette["--primary-foreground"] ?? contrastInk(primary);
  const accent = palette["--live-accent"] ?? primary;
  const soft = withAlpha(accent, 0.12);
  const border = palette["--border"] ?? withAlpha(ink, 0.14);
  const muted = palette["--muted"] ?? withAlpha(ink, 0.07);
  const dark = contrastInk(palette["--background"]) === "#ffffff";
  const tokens: Palette = {
    "--destructive": dark ? "#f87171" : "#b91c1c",
    "--destructive-foreground": dark ? "#111111" : "#ffffff",
    "--chart-1": primary,
    "--chart-2": dark ? "#46c99a" : "#148460",
    "--chart-3": dark ? "#efa34c" : "#be691b",
    "--chart-4": dark ? "#87aaff" : "#4369bf",
    "--chart-5": dark ? "#e08dce" : "#b34c96",
    "--card-foreground": ink,
    "--popover": card,
    "--popover-foreground": ink,
    "--primary-foreground": onPrimary,
    "--secondary": muted,
    "--secondary-foreground": ink,
    "--muted": muted,
    "--muted-foreground": withAlpha(ink, 0.72),
    "--accent": soft,
    "--accent-foreground": ink,
    "--border": border,
    "--input": border,
    "--ring": primary,
    "--sidebar": card,
    "--sidebar-foreground": ink,
    "--sidebar-primary": primary,
    "--sidebar-primary-foreground": onPrimary,
    "--sidebar-accent": soft,
    "--sidebar-accent-foreground": ink,
    "--sidebar-border": border,
    "--sidebar-ring": primary,
    "--studio-canvas": hasWallpaper ? "transparent" : palette["--background"],
    "--studio-surface": card,
    "--studio-user-bg": muted,
    "--studio-user-border": border,
    "--live-accent": accent,
    "--live-accent-fg": accent === primary ? onPrimary : contrastInk(accent),
    "--live-accent-soft": soft,
    "--live-accent-border": withAlpha(accent, 0.32),
    ...palette,
  };
  return tokens;
}
