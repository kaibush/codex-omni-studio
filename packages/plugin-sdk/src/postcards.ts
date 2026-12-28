import {
  ALL_36_OMNI_THEMES,
  type OmniBuiltinThemePreset,
} from "./all-36-themes.js";

// Keep the native Studio chrome and typography. Only the light behind the workspace changes.
const editions = [
  {
    key: "rain", id: "rain-pond", name: "听雨小池", enName: "Rain Glass",
    badge: "雨窗", description: "冷灰蓝的雨窗透出一点暖光。细小雨滴沿玻璃稀疏滑落，中央留给文字。",
  },
  {
    key: "wind", id: "wind-meadow", name: "风过草甸", enName: "Meadow Air",
    badge: "草木微风", description: "浅青和鼠尾草绿在下方交叠，细密的光纹沿着风向舒展。",
  },
  {
    key: "wild", id: "wild-bend", name: "旷野回湾", enName: "Last Light",
    badge: "旷野余晖", description: "日落后的杏色余晖越过缓坡，在远处渐渐转为灰紫。",
  },
  {
    key: "glacier", id: "plugin-glacier-3d", name: "冰原行者", enName: "Polar Expedition",
    badge: "极地晨光", description: "探测车沿雪道缓缓驶过，在冰原上留下两道车辙。打开「探索冰原」可沿路巡航、手动驾驶和使用 LiDAR 扫描。",
  },
  {
    key: "tide", id: "tide-post", name: "潮汐邮局", enName: "Shallows",
    badge: "浅海波光", description: "清浅的蓝绿色海面映着白光，几层潮线从画面下方掠过。",
  },
  {
    key: "rail", id: "meadow-rail", name: "山间小站", enName: "Mountain Mist",
    badge: "山间晨雾", description: "灰蓝的山峦隐入晨雾，山谷上方透出柔和的暖光。",
  },
  {
    key: "orbit", id: "lunar-radio", name: "月面电台", enName: "Lunar Horizon",
    badge: "月面弧光", description: "一道银白弧光从月面升起，映在淡紫和烟蓝交融的天际。",
  },
] as const;

const studio = ALL_36_OMNI_THEMES.find(theme => theme.id === "studio")!;
export const POSTCARDS: OmniBuiltinThemePreset[] = editions.map(({ key, ...edition }) => ({
  ...studio,
  ...edition,
  liveFxLabel: edition.badge,
  headerPreset: "strip",
  preview: { ...studio.preview, canvas: "#ffffff", sidebar: "#ffffff" },
  layoutConfig: {
    canvasBgMedia: key === "glacier" ? "asset://illustrations/glacier-route.svg" : `asset://illustrations/${key}-vista.svg`,
    canvasBgMediaKind: "image",
    canvasBgMediaFit: "cover",
    canvasBgMediaOpacity: "vivid",
    canvasBgMediaBlur: "none",
    sidebarSurface: "solid",
    headerSurface: "flat",
    workbenchSurface: "docked",
    chatWidth: "standard",
    execRailStyle: "minimal",
    composerStyle: "floating",
  },
}));

export function illustrationFile(media: unknown): string | undefined {
  return typeof media === "string" &&
    /^asset:\/\/illustrations\/[a-z0-9-]+\.svg$/.test(media)
    ? media.slice(8)
    : undefined;
}

export function postcardTokens(id: string) {
  if (!editions.some(entry => entry.id === id)) return undefined;
  return {
    light: { "--live-accent": "#111215", "--live-accent-fg": "#ffffff" },
    dark: { "--live-accent": "#f4f4f5", "--live-accent-fg": "#18181b" },
  };
}

// Known legacy official packages to remove from the registry. Keep IDE workspaces.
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

// Preserve references in saved drafts after retiring the old illustration files.
export function studioArtwork(file: string): string {
  if (/^illustrations\/glacier(?:-mist|-vista)?\.svg$/.test(file)) return "illustrations/glacier-route.svg";
  return editions.some(({ key }) => file === 'illustrations/' + key + '.svg' || file === 'illustrations/' + key + '-mist.svg')
    ? file.replace(/(-mist)?\.svg$/, '-vista.svg') : file;
}
