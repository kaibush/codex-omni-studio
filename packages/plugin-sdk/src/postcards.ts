import {
  ALL_36_OMNI_THEMES,
  type OmniBuiltinThemePreset,
} from "./all-36-themes.js";

// The subject stays in the center third of the frame so a portrait crop keeps it visible.
const editions = [
  {
    key: "glacier",
    id: "plugin-glacier-3d",
    name: "冰原行者",
    enName: "Polar Expedition",
    description:
      "极简工作台背后，六轮探测车停在冰拱前。进入冰原，穿过极光下的峡谷，用蓝色 LiDAR 扫描雪地。",
    layoutMode: "left-rail",
    homeStyle: "studio",
    chatStyle: "editorial",
    headerPreset: "strip",
    layoutHint: "经典左栏 · 悬浮输入框",
    category: "spatial",
    accent: "#111215",
    canvas: "#f7f7f8",
    night: "#232732",
    glow: "#f4f4f5",
    ink: "#18181b",
    badge: "极地插画",
  },
  {
    key: "tide",
    id: "tide-post",
    name: "潮汐邮局",
    enName: "Cape Post",
    description:
      "海岬灯塔守着一片薄荷色的海。帆船缓慢穿过落日，顶栏收起导航，把整幅海面留给对话。",
    layoutMode: "topbar",
    homeStyle: "topbar",
    chatStyle: "messenger",
    headerPreset: "strip",
    layoutHint: "顶栏导航 · 气泡对话",
    category: "glass",
    accent: "#08746e",
    canvas: "#f0faf5",
    night: "#254556",
    glow: "#8de7cf",
    ink: "#154346",
    badge: "海岸画报",
  },
  {
    key: "rail",
    id: "meadow-rail",
    name: "山间小站",
    enName: "Meadow Line",
    description:
      "穿过麦田的慢车，在石拱桥上遇见夕阳。暖白纸面配松针绿，收起侧栏就可以专心阅读。",
    layoutMode: "zen-focus",
    homeStyle: "zen",
    chatStyle: "magazine",
    headerPreset: "minimal",
    layoutHint: "专注布局 · 窄幅阅读",
    category: "minimal",
    accent: "#376748",
    canvas: "#f7f8e9",
    night: "#324942",
    glow: "#e9d688",
    ink: "#243e32",
    badge: "田野版画",
  },
  {
    key: "orbit",
    id: "lunar-radio",
    name: "月面电台",
    enName: "Lunar Radio",
    description:
      "杏色行星浮在紫丁香山谷上方，远处的射电天线闪着微光。指令双栏把执行记录和对话并排展开。",
    layoutMode: "command-split",
    homeStyle: "cosmos",
    chatStyle: "architectural",
    headerPreset: "telemetry",
    layoutHint: "指令双栏 · 运行遥测",
    category: "scifi",
    accent: "#6451a1",
    canvas: "#f5f1fe",
    night: "#39395f",
    glow: "#ffcf94",
    ink: "#363259",
    badge: "太空丝印",
  },
  {
    key: "rain", id: "rain-pond", name: "听雨小池", enName: "Rain on the Pond",
    description: "雨滴落在青瓷色的池塘，一只橘红锦鲤从荷叶下游过。",
    layoutMode: "left-rail", homeStyle: "studio", chatStyle: "editorial",
    headerPreset: "strip", layoutHint: "经典左栏 · 悬浮输入框", category: "glass",
    accent: "#086960", canvas: "#eef9f6", night: "#193f50", glow: "#92ebd9",
    ink: "#143f43", badge: "雨落荷塘",
  },
  {
    key: "wind", id: "wind-meadow", name: "风过草甸", enName: "Kite Meadow",
    description: "一只朱红风筝越过层层绿坡，风吹弯草梢，白色小花铺满山脊。",
    layoutMode: "zen-focus", homeStyle: "zen", chatStyle: "magazine",
    headerPreset: "minimal", layoutHint: "专注布局 · 窄幅阅读", category: "minimal",
    accent: "#426126", canvas: "#f6f9ed", night: "#30483e", glow: "#d3ec95",
    ink: "#2b4222", badge: "风吹草浪",
  },
  {
    key: "wild", id: "wild-bend", name: "旷野回湾", enName: "Riverbend",
    description: "落日把旷野染成杏色，白鹤越过层叠的紫色台地，河水在谷底转了个弯。",
    layoutMode: "topbar", homeStyle: "topbar", chatStyle: "editorial",
    headerPreset: "strip", layoutHint: "顶栏导航 · 宽景画布", category: "spatial",
    accent: "#91412d", canvas: "#fff6ed", night: "#453950", glow: "#ffca95",
    ink: "#543240", badge: "旷野暮色",
  },
] as const;

export const POSTCARDS: OmniBuiltinThemePreset[] = editions.map((edition) => ({
  ...edition,
  scene: "none",
  themeColorLight: edition.canvas,
  themeColorDark: edition.night,
  liveFxLabel: edition.badge,
  preview: {
    canvas: edition.canvas,
    surface: "#ffffff",
    sidebar: edition.canvas,
    accent: edition.accent,
    accentSoft: `${edition.accent}1a`,
    text: edition.ink,
    border: `${edition.accent}38`,
    isDarkBias: false,
  },
  layoutConfig: {
    canvasBgMedia: `asset://illustrations/${edition.key}.svg`,
    canvasBgMediaKind: "image",
    canvasBgMediaFit: "cover",
    canvasBgMediaOpacity: "vivid",
    canvasBgMediaBlur: "none",
    sidebarSurface: "solid",
    headerSurface: "flat",
    workbenchSurface: "docked",
    chatWidth: (edition.key === "rail" || edition.key === "wind") ? "narrow" : "standard",
    execRailStyle: edition.key === "orbit" ? "left-rail" : "minimal",
    composerStyle: (edition.key === "rail" || edition.key === "wind") ? "minimal" : "floating",
  },
}));

export function illustrationFile(media: unknown): string | undefined {
  return typeof media === "string" &&
    /^asset:\/\/illustrations\/[a-z0-9-]+\.svg$/.test(media)
    ? media.slice(8)
    : undefined;
}

export function postcardTokens(id: string) {
  const edition = editions.find((entry) => entry.id === id);
  if (!edition) return undefined;
  if (edition.key === "glacier")
    return {
      light: { "--live-accent": "#111215", "--live-accent-fg": "#ffffff" },
      dark: { "--live-accent": "#f4f4f5", "--live-accent-fg": "#18181b" },
    };
  const palette = (night: boolean) => {
    const paper = night ? edition.night : edition.canvas;
    const panel = night ? `color-mix(in srgb, ${paper} 90%, white)` : "#ffffff";
    const ink = night ? "#fafbff" : edition.ink;
    const accent = night ? edition.glow : edition.accent;
    const contrast = night ? "#1e3040" : "#ffffff";
    const soft = `color-mix(in srgb, ${accent} 11%, ${paper})`;
    const line = `${ink}29`;
    return {
      "--background": paper,
      "--foreground": ink,
      "--card": panel,
      "--card-foreground": ink,
      "--popover": panel,
      "--popover-foreground": ink,
      "--primary": accent,
      "--primary-foreground": contrast,
      "--accent": soft,
      "--accent-foreground": ink,
      "--secondary": soft,
      "--secondary-foreground": ink,
      "--muted": soft,
      "--muted-foreground": `color-mix(in srgb, ${ink} 78%, ${paper})`,
      "--sidebar": paper,
      "--sidebar-foreground": ink,
      "--sidebar-primary": accent,
      "--sidebar-primary-foreground": contrast,
      "--sidebar-accent": soft,
      "--sidebar-accent-foreground": ink,
      "--sidebar-border": line,
      "--border": line,
      "--input": line,
      "--ring": accent,
      "--live-accent": accent,
      "--live-accent-fg": contrast,
      "--live-accent-soft": `${accent}1c`,
      "--live-accent-border": `${accent}55`,
      "--studio-user-bg": panel,
      "--studio-user-border": line,
      "--studio-surface": panel,
      "--studio-canvas": paper,
    };
  };
  return { light: palette(false), dark: palette(true) };
}

// Delist known legacy packs only. Preserve versioned downloads and local projects.
export const RETIRED_PRESETS = new Set([
  "monolith-lens",
  "atelier-noir",
  "cyber",
  "clay",
  "vaporwave",
  "crt-amber",
  "obsidian-gold",
  "neon-tokyo",
  "cosmos",
  "liquid-prism",
  "ocean",
  "solar",
  "matrix-core",
  "warp-hyper",
  "apple-vision",
  "vogue-noir",
  "arcade-8bit",
  "dune-sand",
  "emerald-forest",
  "kyoto-editorial",
]);
export const STUDIO_PRESETS = [
  ...POSTCARDS,
  ...ALL_36_OMNI_THEMES.filter(
    (theme) => !RETIRED_PRESETS.has(theme.id) || theme.id === "kyoto-editorial",
  ),
];
