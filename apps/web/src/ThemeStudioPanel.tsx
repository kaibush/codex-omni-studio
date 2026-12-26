import {
  OFFICIAL_3D_SHADERS_CATALOG,
  OmniPluginManifestSchema,
  type OmniPluginManifest
} from "@codex-omni/plugin-sdk";
import {
  Code2,
  Image as ImageIcon,
  Layout,
  Monitor,
  Moon,
  Palette,
  Rocket,
  Sliders,
  Smartphone,
  Sparkles,
  Sun,
  Type,
  Upload
} from "lucide-react";
import React, { useMemo, useRef, useState } from "react";
import { BUILTIN_SPECIMEN_SHADERS, SpecimenShaderCanvas } from "./SpecimenStage";

type HeaderWidgetId =
  | "view-switcher"
  | "live-pulse"
  | "recent-sessions"
  | "terminal-processes"
  | "agent-team"
  | "host-metrics"
  | "theme-studio";

const HEADER_WIDGET_META: ReadonlyArray<{ id: HeaderWidgetId; label: string }> = [
  { id: "view-switcher", label: "视图切换" },
  { id: "live-pulse", label: "运行态脉冲" },
  { id: "recent-sessions", label: "最近对话" },
  { id: "terminal-processes", label: "终端进程" },
  { id: "agent-team", label: "子代理工作台" },
  { id: "host-metrics", label: "宿主机资源" },
  { id: "theme-studio", label: "主题入口" }
];

export interface ThemeBuilderConfig {
  id: string;
  name: string;
  enName: string;
  author: string;
  version: string;
  description: string;
  // Colors (dual polarity)
  accent: string;
  lightBg: string;
  lightSurface: string;
  lightInk: string;
  darkBg: string;
  darkSurface: string;
  darkInk: string;
  radiusPx: number;
  // Typography & Density
  fontVoice: "inter" | "space" | "serif" | "mono";
  sidebarDensity: "compact" | "comfortable";
  chatWidth: "narrow" | "standard" | "wide";
  // Layout & Surface (1:1 with codex-omni layout engine)
  layoutMode: "left-rail" | "topbar" | "dock" | "zen-focus" | "command-split";
  sidebarSurface: "glass" | "flat" | "tinted";
  headerSurface: "flat" | "glass";
  composerStyle: "floating" | "docked" | "minimal";
  execRailStyle: "soft-chip" | "timeline" | "compact";
  // Header Customizer (1:1 with codex-omni header-config.ts)
  headerPreset: "theme-auto" | "strip" | "adaptive" | "minimal" | "telemetry";
  headerWidgets: Record<HeaderWidgetId, boolean>;
  // Background / Shader / Uploaded Image
  bgKind: "shader" | "image" | "none";
  shaderKey:
    | "glacier"
    | "hellfire"
    | "megacity"
    | "wormhole"
    | "tron"
    | "ocean"
    | "alpine"
    | "abyssal";
  customBgImageUrl: string;
  bgOpacity: number;
  bgBlurPx: number;
  sceneIntensity: "subtle" | "balanced" | "vivid";
}

const DEFAULT_HEADER_WIDGETS: Record<HeaderWidgetId, boolean> = {
  "view-switcher": true,
  "live-pulse": true,
  "recent-sessions": true,
  "terminal-processes": true,
  "agent-team": true,
  "host-metrics": true,
  "theme-studio": true
};

const THEME_PRESETS: Array<{ label: string; tag: string; config: ThemeBuilderConfig }> = [
  {
    label: "冰原行者 3D",
    tag: "SCI-FI 3D",
    config: {
      id: "theme.glacier-recon-studio",
      name: "冰原行者 · 真 3D 极地视效主题",
      enName: "Glacier Recon 3D",
      author: "Omni Theme Studio",
      version: "2.1.0",
      description: "真 3D 极地冰川峡谷与激光雷达扫描着色器，搭配高通透玻璃侧栏与悬浮指令台。",
      accent: "#0ea5e9",
      lightBg: "#eef5fb",
      lightSurface: "#ffffff",
      lightInk: "#0c1929",
      darkBg: "#06111e",
      darkSurface: "#0d1c2e",
      darkInk: "#eaf4ff",
      radiusPx: 14,
      fontVoice: "space",
      sidebarDensity: "comfortable",
      chatWidth: "standard",
      layoutMode: "left-rail",
      sidebarSurface: "glass",
      headerSurface: "glass",
      composerStyle: "floating",
      execRailStyle: "soft-chip",
      headerPreset: "strip",
      headerWidgets: { ...DEFAULT_HEADER_WIDGETS },
      bgKind: "shader",
      shaderKey: "glacier",
      customBgImageUrl: "",
      bgOpacity: 35,
      bgBlurPx: 0,
      sceneIntensity: "vivid"
    }
  },
  {
    label: "恶灵骑士 3D",
    tag: "CINEMA VFX",
    config: {
      id: "theme.hellfire-rider-3d",
      name: "恶灵骑士 · 真 3D 熔岩黑曜主题",
      enName: "Hellfire Rider 3D",
      author: "Omni Theme Studio",
      version: "1.4.0",
      description: "电影级体积黑体烈焰与焦炭黑曜剪影，搭配指令分栏壳层与熔岩橙高对比高亮。",
      accent: "#f97316",
      lightBg: "#faf4f0",
      lightSurface: "#ffffff",
      lightInk: "#1c1310",
      darkBg: "#120907",
      darkSurface: "#1e110d",
      darkInk: "#fff4ec",
      radiusPx: 12,
      fontVoice: "space",
      sidebarDensity: "compact",
      chatWidth: "wide",
      layoutMode: "command-split",
      sidebarSurface: "glass",
      headerSurface: "flat",
      composerStyle: "floating",
      execRailStyle: "timeline",
      headerPreset: "telemetry",
      headerWidgets: { ...DEFAULT_HEADER_WIDGETS },
      bgKind: "shader",
      shaderKey: "hellfire",
      customBgImageUrl: "",
      bgOpacity: 35,
      bgBlurPx: 0,
      sceneIntensity: "vivid"
    }
  },
  {
    label: "赛博深城 3D",
    tag: "2049 3D",
    config: {
      id: "theme.cyber-megacity-3d",
      name: "赛博深城 2049 · 摩天峡谷主题",
      enName: "Cyber Megacity 3D",
      author: "Omni Theme Studio",
      version: "1.2.0",
      description: "银翼杀手式 3D 摩天峡谷、体积探照灯与穿梭车流，搭配顶栏壳层与极客监控顶栏。",
      accent: "#6366f1",
      lightBg: "#f1f5fe",
      lightSurface: "#ffffff",
      lightInk: "#0f172a",
      darkBg: "#070c1a",
      darkSurface: "#10182b",
      darkInk: "#e6f0ff",
      radiusPx: 10,
      fontVoice: "mono",
      sidebarDensity: "compact",
      chatWidth: "wide",
      layoutMode: "topbar",
      sidebarSurface: "glass",
      headerSurface: "glass",
      composerStyle: "docked",
      execRailStyle: "compact",
      headerPreset: "telemetry",
      headerWidgets: { ...DEFAULT_HEADER_WIDGETS },
      bgKind: "shader",
      shaderKey: "megacity",
      customBgImageUrl: "",
      bgOpacity: 35,
      bgBlurPx: 0,
      sceneIntensity: "balanced"
    }
  },
  {
    label: "雪峰云海 3D",
    tag: "NATURE 3D",
    config: {
      id: "theme.alpine-cathedral-3d",
      name: "雪峰云海 · 高原圣殿主题",
      enName: "Alpine Cathedral 3D",
      author: "Omni Theme Studio",
      version: "1.0.0",
      description: "高海拔 3D 雪峰与翻涌云海，亮色通透清冽、暗色沉静深邃。",
      accent: "#2563eb",
      lightBg: "#f0f6fc",
      lightSurface: "#ffffff",
      lightInk: "#0f172a",
      darkBg: "#0a1624",
      darkSurface: "#122236",
      darkInk: "#edf5ff",
      radiusPx: 14,
      fontVoice: "inter",
      sidebarDensity: "comfortable",
      chatWidth: "standard",
      layoutMode: "left-rail",
      sidebarSurface: "glass",
      headerSurface: "glass",
      composerStyle: "floating",
      execRailStyle: "soft-chip",
      headerPreset: "adaptive",
      headerWidgets: { ...DEFAULT_HEADER_WIDGETS },
      bgKind: "shader",
      shaderKey: "alpine",
      customBgImageUrl: "",
      bgOpacity: 35,
      bgBlurPx: 0,
      sceneIntensity: "balanced"
    }
  },
  {
    label: "京都纸本",
    tag: "EDITORIAL",
    config: {
      id: "theme.kyoto-editorial",
      name: "京都纸本 · 静谧出版物主题",
      enName: "Kyoto Editorial",
      author: "Omni Theme Studio",
      version: "1.0.0",
      description: "零动效极速省电、和纸暖灰底色 + 朱印红焦点 + 极简顶栏与专注无界阅读布局。",
      accent: "#c23b2b",
      lightBg: "#f5f2eb",
      lightSurface: "#fdfcf9",
      lightInk: "#1c1917",
      darkBg: "#161413",
      darkSurface: "#211e1c",
      darkInk: "#f3efe8",
      radiusPx: 6,
      fontVoice: "serif",
      sidebarDensity: "comfortable",
      chatWidth: "narrow",
      layoutMode: "zen-focus",
      sidebarSurface: "flat",
      headerSurface: "flat",
      composerStyle: "minimal",
      execRailStyle: "timeline",
      headerPreset: "minimal",
      headerWidgets: {
        ...DEFAULT_HEADER_WIDGETS,
        "host-metrics": false,
        "terminal-processes": false
      },
      bgKind: "none",
      shaderKey: "ocean",
      customBgImageUrl: "",
      bgOpacity: 25,
      bgBlurPx: 0,
      sceneIntensity: "subtle"
    }
  },
  {
    label: "极简画廊",
    tag: "SWISS PURE",
    config: {
      id: "theme.swiss-gallery-pure",
      name: "极简画廊 · 瑞士精密白",
      enName: "Swiss Gallery Pure",
      author: "Omni Theme Studio",
      version: "1.0.0",
      description: "零冗余纯白画廊基底 + 1px 结构细线 + 国际钴蓝焦点，极致省电清晰。",
      accent: "#1747e5",
      lightBg: "#f4f5f7",
      lightSurface: "#ffffff",
      lightInk: "#0e1116",
      darkBg: "#0f1217",
      darkSurface: "#171b22",
      darkInk: "#f3f5f8",
      radiusPx: 4,
      fontVoice: "inter",
      sidebarDensity: "compact",
      chatWidth: "standard",
      layoutMode: "left-rail",
      sidebarSurface: "flat",
      headerSurface: "flat",
      composerStyle: "docked",
      execRailStyle: "compact",
      headerPreset: "strip",
      headerWidgets: { ...DEFAULT_HEADER_WIDGETS },
      bgKind: "none",
      shaderKey: "tron",
      customBgImageUrl: "",
      bgOpacity: 25,
      bgBlurPx: 0,
      sceneIntensity: "subtle"
    }
  }
];

function fontStackForVoice(voice: ThemeBuilderConfig["fontVoice"]): string {
  if (voice === "space") return '"Space Grotesk", "Inter", "PingFang SC", sans-serif';
  if (voice === "serif") return '"Noto Serif SC", "Songti SC", Georgia, serif';
  if (voice === "mono") return '"JetBrains Mono", ui-monospace, monospace';
  return '"Inter", -apple-system, "PingFang SC", sans-serif';
}

function buildThemeArtifacts(cfg: ThemeBuilderConfig): {
  manifest: OmniPluginManifest;
  styleCss: string;
  shaderGlsl: string;
  clientTsx: string;
} {
  const activeShaderSpec =
    OFFICIAL_3D_SHADERS_CATALOG.find((s) => s.key === cfg.shaderKey) ??
    OFFICIAL_3D_SHADERS_CATALOG[0]!;
  const shaderGlsl = cfg.bgKind === "shader" ? activeShaderSpec.fragmentShader : "";
  const shaderId = `${cfg.id.replace(/[^a-z0-9-]/gi, "-")}-shader`;
  const fontStack = fontStackForVoice(cfg.fontVoice);

  const bgImageRule =
    cfg.bgKind === "image" && cfg.customBgImageUrl.trim()
      ? `\nbody::before {\n  content: "";\n  position: fixed;\n  inset: 0;\n  z-index: -1;\n  background-image: url(${JSON.stringify(cfg.customBgImageUrl.trim())});\n  background-size: cover;\n  background-position: center;\n  opacity: ${(cfg.bgOpacity / 100).toFixed(2)};\n  filter: ${cfg.bgBlurPx > 0 ? `blur(${cfg.bgBlurPx}px)` : "none"};\n  transform: ${cfg.bgBlurPx > 0 ? "scale(1.04)" : "none"};\n  pointer-events: none;\n}\n`
      : "";

  const styleCss = `:root {
  --live-accent: ${cfg.accent};
  --radius: ${cfg.radiusPx}px;
  --font-display: ${fontStack};
}
html.light {
  --background: ${cfg.lightBg};
  --card: ${cfg.lightSurface};
  --foreground: ${cfg.lightInk};
}
html.dark {
  --background: ${cfg.darkBg};
  --card: ${cfg.darkSurface};
  --foreground: ${cfg.darkInk};
}${bgImageRule}`;

  const clientTsx = `import { defineClientPlugin } from "@codex-omni/plugin-sdk";

export default defineClientPlugin({
  activate(ctx) {
    const root = document.documentElement;
    const prevAttrs = {
      layout: root.dataset.uiLayout,
      sidebarSurface: root.dataset.uiSidebarSurface,
      sidebarDensity: root.dataset.uiSidebarDensity,
      headerSurface: root.dataset.uiHeaderSurface,
      composerStyle: root.dataset.uiComposerStyle,
      execRail: root.dataset.uiExecRail,
      chatWidth: root.dataset.uiChatWidth,
      sceneIntensity: root.dataset.uiSceneIntensity
    };

    root.dataset.uiLayout = ${JSON.stringify(cfg.layoutMode)};
    root.dataset.uiSidebarSurface = ${JSON.stringify(cfg.sidebarSurface)};
    root.dataset.uiSidebarDensity = ${JSON.stringify(cfg.sidebarDensity)};
    root.dataset.uiHeaderSurface = ${JSON.stringify(cfg.headerSurface)};
    root.dataset.uiComposerStyle = ${JSON.stringify(cfg.composerStyle)};
    root.dataset.uiExecRail = ${JSON.stringify(cfg.execRailStyle)};
    root.dataset.uiChatWidth = ${JSON.stringify(cfg.chatWidth)};
    root.dataset.uiSceneIntensity = ${JSON.stringify(cfg.sceneIntensity)};

    const themeSvc = ctx.optional("omni.theme");
    if (themeSvc && ctx.manifest.contributes.themes[0]) {
      themeSvc.registerTheme(ctx.manifest.contributes.themes[0]);
      themeSvc.setActiveTheme(ctx.manifest.contributes.themes[0].id);
    }

    ctx.onDispose(() => {
      if (prevAttrs.layout !== undefined) root.dataset.uiLayout = prevAttrs.layout;
      if (prevAttrs.sidebarSurface !== undefined) root.dataset.uiSidebarSurface = prevAttrs.sidebarSurface;
      if (prevAttrs.sidebarDensity !== undefined) root.dataset.uiSidebarDensity = prevAttrs.sidebarDensity;
      if (prevAttrs.headerSurface !== undefined) root.dataset.uiHeaderSurface = prevAttrs.headerSurface;
      if (prevAttrs.composerStyle !== undefined) root.dataset.uiComposerStyle = prevAttrs.composerStyle;
      if (prevAttrs.execRail !== undefined) root.dataset.uiExecRail = prevAttrs.execRail;
      if (prevAttrs.chatWidth !== undefined) root.dataset.uiChatWidth = prevAttrs.chatWidth;
      if (prevAttrs.sceneIntensity !== undefined) root.dataset.uiSceneIntensity = prevAttrs.sceneIntensity;
    });
  }
});
`;

  const themeId = cfg.id.replace(/[^a-z0-9-]/gi, "-").slice(0, 34);
  const manifest: OmniPluginManifest = OmniPluginManifestSchema.parse({
    schemaVersion: 3,
    id: cfg.id,
    name: cfg.name,
    enName: cfg.enName,
    version: cfg.version,
    author: cfg.author,
    description: cfg.description,
    kind: "theme",
    engines: { codexOmni: ">=0.2.0" },
    activationEvents: ["onStartup"],
    permissions: ["ui:theme"],
    entrypoints: {
      client: "dist/client.mjs",
      style: "dist/client.css"
    },
    contributes: {
      regions: [],
      views: [],
      statusbar: [],
      menus: {},
      commands: [],
      themes: [
        {
          id: themeId,
          name: cfg.name,
          enName: cfg.enName,
          category: cfg.bgKind === "shader" ? "scifi" : "minimal",
          badge: cfg.bgKind === "shader" ? "3D GLSL" : "CUSTOM",
          layoutMode: cfg.layoutMode,
          chatStyle: cfg.fontVoice === "serif" ? "magazine" : "editorial",
          scene: cfg.bgKind === "shader" ? shaderId : "none",
          themeColorLight: cfg.lightBg,
          themeColorDark: cfg.darkBg,
          preview: {
            canvas: cfg.darkBg,
            surface: cfg.darkSurface,
            sidebar: cfg.darkSurface,
            accent: cfg.accent,
            accentSoft: `${cfg.accent}2e`,
            text: cfg.darkInk,
            border: `${cfg.accent}44`,
            isDarkBias: cfg.bgKind === "shader"
          },
          tokens: {
            light: {
              "--background": cfg.lightBg,
              "--card": cfg.lightSurface,
              "--foreground": cfg.lightInk,
              "--live-accent": cfg.accent
            },
            dark: {
              "--background": cfg.darkBg,
              "--card": cfg.darkSurface,
              "--foreground": cfg.darkInk,
              "--live-accent": cfg.accent
            }
          }
        }
      ],
      shaders:
        cfg.bgKind === "shader"
          ? [
              {
                id: shaderId,
                name: activeShaderSpec.name,
                enName: activeShaderSpec.enName,
                category: activeShaderSpec.category,
                vibe: activeShaderSpec.vibe,
                swatch: activeShaderSpec.swatch,
                is3D: true,
                includeCommon: true,
                fragmentShader: shaderGlsl
              }
            ]
          : [],
      aiTools: [],
      configuration: [
        {
          key: "header.preset",
          label: "默认顶栏预设",
          type: "string",
          default: cfg.headerPreset
        }
      ]
    },
    marketplace: {
      category: "theme-shader",
      tags: [
        "theme-studio",
        cfg.layoutMode,
        cfg.headerPreset,
        cfg.bgKind === "shader" ? activeShaderSpec.enName : cfg.bgKind
      ],
      screenshots: []
    }
  });

  return { manifest, styleCss, shaderGlsl, clientTsx };
}

interface ThemeStudioPanelProps {
  onPublishTheme: (payload: {
    manifest: OmniPluginManifest;
    clientTsx: string;
    serverTs: string;
    shaderGlsl: string;
    styleCss: string;
  }) => Promise<void>;
  onOpenInIde: (payload: {
    manifest: OmniPluginManifest;
    clientTsx: string;
    shaderGlsl: string;
    styleCss: string;
  }) => Promise<void>;
}

export function ThemeStudioPanel({ onPublishTheme, onOpenInIde }: ThemeStudioPanelProps) {
  const [cfg, setCfg] = useState<ThemeBuilderConfig>(() => THEME_PRESETS[0]!.config);
  const [previewPolarity, setPreviewPolarity] = useState<"light" | "dark">("light");
  const [previewViewport, setPreviewViewport] = useState<"desktop" | "mobile">("desktop");
  const [publishing, setPublishing] = useState(false);
  const [uploadNotice, setUploadNotice] = useState<string | null>(null);
  const fileInputRef = useRef<HTMLInputElement | null>(null);

  const artifacts = useMemo(() => buildThemeArtifacts(cfg), [cfg]);

  const activeBg = previewPolarity === "dark" ? cfg.darkBg : cfg.lightBg;
  const activeSurface = previewPolarity === "dark" ? cfg.darkSurface : cfg.lightSurface;
  const activeInk = previewPolarity === "dark" ? cfg.darkInk : cfg.lightInk;
  const surfaceAlpha =
    cfg.sidebarSurface === "glass"
      ? previewPolarity === "dark"
        ? "rgba(15, 20, 30, 0.72)"
        : "rgba(255, 255, 255, 0.78)"
      : activeSurface;

  const handleLocalImageUpload = (file: File | undefined) => {
    if (!file) return;
    const reader = new FileReader();
    reader.onload = () => {
      const img = new window.Image();
      img.onload = () => {
        const maxSide = 1440;
        const scale = Math.min(1, maxSide / Math.max(img.width, img.height));
        const canvas = document.createElement("canvas");
        canvas.width = Math.max(1, Math.round(img.width * scale));
        canvas.height = Math.max(1, Math.round(img.height * scale));
        const ctx = canvas.getContext("2d");
        if (!ctx) return;
        ctx.drawImage(img, 0, 0, canvas.width, canvas.height);
        const dataUrl = canvas.toDataURL("image/webp", 0.78);
        setCfg((prev) => ({ ...prev, bgKind: "image", customBgImageUrl: dataUrl }));
        setUploadNotice(`已压缩嵌入本地背景 (${Math.round(dataUrl.length / 1024)} KB WebP)`);
      };
      img.src = String(reader.result ?? "");
    };
    reader.readAsDataURL(file);
  };

  const handlePublish = async () => {
    setPublishing(true);
    try {
      await onPublishTheme({
        manifest: artifacts.manifest,
        clientTsx: artifacts.clientTsx,
        serverTs: "",
        shaderGlsl: artifacts.shaderGlsl,
        styleCss: artifacts.styleCss
      });
    } finally {
      setPublishing(false);
    }
  };

  const enabledHeaderWidgetsCount = Object.values(cfg.headerWidgets).filter(Boolean).length;

  return (
    <section className="theme-studio-grid" aria-label="可视化主题与外观工坊">
      {/* Left: Visual Controls */}
      <div className="ts-controls-col">
        <div className="ts-panel-block">
          <div className="ts-block-head">
            <span className="specimen-index">01 / PRESET MATRIX</span>
            <h2>从 Codex Omni 迁移预设快速起稿</h2>
          </div>
          <div className="ts-preset-strip">
            {THEME_PRESETS.map((preset) => {
              const selected = cfg.id === preset.config.id;
              return (
                <button
                  key={preset.config.id}
                  type="button"
                  onClick={() => setCfg({ ...preset.config })}
                  className={`ts-preset-chip ${selected ? "active" : ""}`}
                >
                  <span
                    className="ts-swatch-dot"
                    style={{ background: preset.config.accent }}
                    aria-hidden="true"
                  />
                  <span>{preset.label}</span>
                  <span className="ts-preset-tag">{preset.tag}</span>
                </button>
              );
            })}
          </div>
        </div>

        <div className="ts-panel-block">
          <div className="ts-block-head">
            <span className="specimen-index">02 / IDENTITY, TOKENS &amp; TYPOGRAPHY</span>
            <h3>主题标识、双极性配色与字体密度</h3>
          </div>
          <div className="ts-form-grid">
            <label className="ts-field">
              <span>主题名称</span>
              <input
                type="text"
                value={cfg.name}
                onChange={(e) => setCfg({ ...cfg, name: e.target.value })}
              />
            </label>
            <label className="ts-field">
              <span>包 ID (唯一标识)</span>
              <input
                type="text"
                value={cfg.id}
                onChange={(e) => setCfg({ ...cfg, id: e.target.value })}
              />
            </label>
          </div>

          <div className="ts-color-grid">
            <label className="ts-color-cell">
              <span>主强调色</span>
              <div className="ts-color-input-row">
                <input
                  type="color"
                  value={cfg.accent}
                  onChange={(e) => setCfg({ ...cfg, accent: e.target.value })}
                />
                <code>{cfg.accent}</code>
              </div>
            </label>
            <label className="ts-color-cell">
              <span>亮色底色</span>
              <div className="ts-color-input-row">
                <input
                  type="color"
                  value={cfg.lightBg}
                  onChange={(e) => setCfg({ ...cfg, lightBg: e.target.value })}
                />
                <code>{cfg.lightBg}</code>
              </div>
            </label>
            <label className="ts-color-cell">
              <span>暗色底色</span>
              <div className="ts-color-input-row">
                <input
                  type="color"
                  value={cfg.darkBg}
                  onChange={(e) => setCfg({ ...cfg, darkBg: e.target.value })}
                />
                <code>{cfg.darkBg}</code>
              </div>
            </label>
            <label className="ts-color-cell">
              <span>圆角尺度 ({cfg.radiusPx}px)</span>
              <input
                type="range"
                min={0}
                max={20}
                value={cfg.radiusPx}
                onChange={(e) => setCfg({ ...cfg, radiusPx: Number(e.target.value) })}
              />
            </label>
          </div>

          <div className="ts-choice-row-2">
            <div className="ts-choice-group">
              <div className="ts-choice-label">
                <Type size={14} aria-hidden="true" /> 展示字体气质
              </div>
              <div className="ts-seg-wrap">
                {(
                  [
                    ["inter", "无衬线"],
                    ["space", "几何工程"],
                    ["serif", "书刊衬线"],
                    ["mono", "等宽终端"]
                  ] as const
                ).map(([val, label]) => (
                  <button
                    key={val}
                    type="button"
                    onClick={() => setCfg({ ...cfg, fontVoice: val })}
                    className={`ts-seg-btn ${cfg.fontVoice === val ? "active" : ""}`}
                  >
                    {label}
                  </button>
                ))}
              </div>
            </div>

            <div className="ts-choice-group">
              <div className="ts-choice-label">
                <Sliders size={14} aria-hidden="true" /> 排版密度与对话宽度
              </div>
              <div className="ts-seg-wrap">
                {(
                  [
                    ["narrow", "窄栏阅读"],
                    ["standard", "标准"],
                    ["wide", "宽幅工程"]
                  ] as const
                ).map(([val, label]) => (
                  <button
                    key={val}
                    type="button"
                    onClick={() => setCfg({ ...cfg, chatWidth: val })}
                    className={`ts-seg-btn ${cfg.chatWidth === val ? "active" : ""}`}
                  >
                    {label}
                  </button>
                ))}
              </div>
            </div>
          </div>
        </div>

        <div className="ts-panel-block">
          <div className="ts-block-head">
            <span className="specimen-index">03 / SHELL, HEADER &amp; SURFACE</span>
            <h3>工作台壳层、顶栏组件与材质（原主题中心全套设置）</h3>
          </div>

          <div className="ts-choice-group">
            <div className="ts-choice-label">
              <Layout size={14} aria-hidden="true" /> 主布局形态
            </div>
            <div className="ts-seg-wrap">
              {(
                [
                  ["left-rail", "经典侧栏"],
                  ["topbar", "顶栏壳层"],
                  ["dock", "悬浮 Dock"],
                  ["zen-focus", "专注无界"],
                  ["command-split", "指令分栏"]
                ] as const
              ).map(([val, label]) => (
                <button
                  key={val}
                  type="button"
                  onClick={() => setCfg({ ...cfg, layoutMode: val })}
                  className={`ts-seg-btn ${cfg.layoutMode === val ? "active" : ""}`}
                >
                  {label}
                </button>
              ))}
            </div>
          </div>

          <div className="ts-choice-row-2">
            <div className="ts-choice-group">
              <div className="ts-choice-label">
                <Sliders size={14} aria-hidden="true" /> 侧栏材质
              </div>
              <div className="ts-seg-wrap">
                {(
                  [
                    ["glass", "通透玻璃"],
                    ["flat", "哑光平面"],
                    ["tinted", "微着色"]
                  ] as const
                ).map(([val, label]) => (
                  <button
                    key={val}
                    type="button"
                    onClick={() => setCfg({ ...cfg, sidebarSurface: val })}
                    className={`ts-seg-btn ${cfg.sidebarSurface === val ? "active" : ""}`}
                  >
                    {label}
                  </button>
                ))}
              </div>
            </div>

            <div className="ts-choice-group">
              <div className="ts-choice-label">
                <Palette size={14} aria-hidden="true" /> 输入台风格
              </div>
              <div className="ts-seg-wrap">
                {(
                  [
                    ["floating", "悬浮指令舱"],
                    ["docked", "贴底通栏"],
                    ["minimal", "极简细线"]
                  ] as const
                ).map(([val, label]) => (
                  <button
                    key={val}
                    type="button"
                    onClick={() => setCfg({ ...cfg, composerStyle: val })}
                    className={`ts-seg-btn ${cfg.composerStyle === val ? "active" : ""}`}
                  >
                    {label}
                  </button>
                ))}
              </div>
            </div>
          </div>

          {/* Header Customizer */}
          <div className="ts-choice-group">
            <div className="ts-choice-label">
              顶栏预设与显隐组件（已启用 {enabledHeaderWidgetsCount}/{HEADER_WIDGET_META.length}）
            </div>
            <div className="ts-seg-wrap">
              {(
                [
                  ["theme-auto", "跟随主题"],
                  ["strip", "高效直达"],
                  ["adaptive", "经典自适应"],
                  ["minimal", "极简聚焦"],
                  ["telemetry", "极客监控"]
                ] as const
              ).map(([val, label]) => (
                <button
                  key={val}
                  type="button"
                  onClick={() => setCfg({ ...cfg, headerPreset: val })}
                  className={`ts-seg-btn ${cfg.headerPreset === val ? "active" : ""}`}
                >
                  {label}
                </button>
              ))}
            </div>
            <div className="ts-widget-grid">
              {HEADER_WIDGET_META.map((w) => {
                const on = cfg.headerWidgets[w.id];
                return (
                  <button
                    key={w.id}
                    type="button"
                    aria-pressed={on}
                    onClick={() =>
                      setCfg({
                        ...cfg,
                        headerWidgets: { ...cfg.headerWidgets, [w.id]: !on }
                      })
                    }
                    className={`ts-widget-toggle ${on ? "on" : ""}`}
                  >
                    <span className="ts-widget-dot" aria-hidden="true" />
                    <span>{w.label}</span>
                  </button>
                );
              })}
            </div>
          </div>
        </div>

        <div className="ts-panel-block">
          <div className="ts-block-head">
            <span className="specimen-index">04 / 3D WEBGL SHADERS &amp; BACKDROP</span>
            <h3>8 套真 3D 电影着色器与自定义背景图</h3>
          </div>

          <div className="ts-seg-wrap">
            {(
              [
                ["shader", "真 3D WebGL 着色器 (8 套)"],
                ["image", "自定义图片 / 本地上传"],
                ["none", "纯净无动画（省电）"]
              ] as const
            ).map(([val, label]) => (
              <button
                key={val}
                type="button"
                onClick={() => setCfg({ ...cfg, bgKind: val })}
                className={`ts-seg-btn ${cfg.bgKind === val ? "active" : ""}`}
              >
                {label}
              </button>
            ))}
          </div>

          {cfg.bgKind === "shader" ? (
            <div className="ts-shader-grid">
              {OFFICIAL_3D_SHADERS_CATALOG.map((sh) => {
                const active = cfg.shaderKey === sh.key;
                return (
                  <button
                    key={sh.id}
                    type="button"
                    onClick={() => setCfg({ ...cfg, shaderKey: sh.key })}
                    className={`ts-shader-card ${active ? "active" : ""}`}
                  >
                    <span
                      className="ts-shader-swatch"
                      style={{
                        background: `linear-gradient(135deg, ${sh.swatch[0]}, ${sh.swatch[1]})`
                      }}
                      aria-hidden="true"
                    />
                    <span className="ts-shader-copy">
                      <strong>{sh.name}</strong>
                      <span>{sh.enName}</span>
                    </span>
                  </button>
                );
              })}
            </div>
          ) : null}

          {cfg.bgKind === "image" ? (
            <div className="ts-upload-box">
              <div className="ts-upload-row">
                <input
                  ref={fileInputRef}
                  type="file"
                  accept="image/*"
                  style={{ display: "none" }}
                  onChange={(e) => handleLocalImageUpload(e.target.files?.[0])}
                />
                <button
                  type="button"
                  className="btn-outline-ink sm"
                  onClick={() => fileInputRef.current?.click()}
                >
                  <Upload size={14} />
                  <span>上传本地图片（自动压缩嵌入包内）</span>
                </button>
                {uploadNotice ? <span className="ts-upload-note">{uploadNotice}</span> : null}
              </div>

              <label className="ts-field">
                <span>
                  <ImageIcon size={13} style={{ display: "inline", verticalAlign: "-2px" }} /> 或输入
                  HTTPS 图片链接
                </span>
                <input
                  type="url"
                  value={cfg.customBgImageUrl.startsWith("data:") ? "" : cfg.customBgImageUrl}
                  onChange={(e) => {
                    setUploadNotice(null);
                    setCfg({ ...cfg, customBgImageUrl: e.target.value });
                  }}
                  placeholder="https://images.unsplash.com/..."
                />
              </label>

              <div className="ts-color-grid">
                <label className="ts-color-cell">
                  <span>背景不透明度 ({cfg.bgOpacity}%)</span>
                  <input
                    type="range"
                    min={10}
                    max={90}
                    value={cfg.bgOpacity}
                    onChange={(e) => setCfg({ ...cfg, bgOpacity: Number(e.target.value) })}
                  />
                </label>
                <label className="ts-color-cell">
                  <span>高斯模糊 ({cfg.bgBlurPx}px)</span>
                  <input
                    type="range"
                    min={0}
                    max={20}
                    value={cfg.bgBlurPx}
                    onChange={(e) => setCfg({ ...cfg, bgBlurPx: Number(e.target.value) })}
                  />
                </label>
              </div>
            </div>
          ) : null}

          {cfg.bgKind !== "none" ? (
            <div className="ts-choice-group">
              <div className="ts-choice-label">
                <Sparkles size={14} aria-hidden="true" /> 背景视觉强度
              </div>
              <div className="ts-seg-wrap">
                {(
                  [
                    ["subtle", "克制通透"],
                    ["balanced", "均衡"],
                    ["vivid", "电影高表现"]
                  ] as const
                ).map(([val, label]) => (
                  <button
                    key={val}
                    type="button"
                    onClick={() => setCfg({ ...cfg, sceneIntensity: val })}
                    className={`ts-seg-btn ${cfg.sceneIntensity === val ? "active" : ""}`}
                  >
                    {label}
                  </button>
                ))}
              </div>
            </div>
          ) : null}
        </div>
      </div>

      {/* Right: Live Specimen Preview + Publish */}
      <div className="ts-preview-col">
        <div className="ts-preview-card">
          <div className="ts-preview-toolbar">
            <div>
              <span className="specimen-index">LIVE SPECIMEN</span>
              <div className="ts-preview-title">{cfg.name}</div>
            </div>
            <div className="ts-preview-toggles">
              <button
                type="button"
                className={`icon-pill-btn ${previewPolarity === "light" ? "active" : ""}`}
                onClick={() => setPreviewPolarity("light")}
                aria-label="亮色预览"
              >
                <Sun size={15} />
                <span>亮色</span>
              </button>
              <button
                type="button"
                className={`icon-pill-btn ${previewPolarity === "dark" ? "active" : ""}`}
                onClick={() => setPreviewPolarity("dark")}
                aria-label="暗色预览"
              >
                <Moon size={15} />
                <span>暗色</span>
              </button>
              <button
                type="button"
                className={`icon-pill-btn ${previewViewport === "desktop" ? "active" : ""}`}
                onClick={() => setPreviewViewport("desktop")}
                aria-label="桌面端视口"
              >
                <Monitor size={15} />
              </button>
              <button
                type="button"
                className={`icon-pill-btn ${previewViewport === "mobile" ? "active" : ""}`}
                onClick={() => setPreviewViewport("mobile")}
                aria-label="手机端视口"
              >
                <Smartphone size={15} />
              </button>
            </div>
          </div>

          <div
            className={`ts-stage-viewport ${previewViewport === "mobile" ? "is-mobile" : ""}`}
            style={{
              backgroundColor: activeBg,
              color: activeInk,
              fontFamily: fontStackForVoice(cfg.fontVoice),
              borderRadius: `${Math.min(18, cfg.radiusPx + 4)}px`
            }}
          >
            {cfg.bgKind === "shader" ? (
              <SpecimenShaderCanvas
                glslSource={BUILTIN_SPECIMEN_SHADERS[cfg.shaderKey]}
                isDark={previewPolarity === "dark"}
                className={`ts-bg-shader intensity-${cfg.sceneIntensity}`}
              />
            ) : null}
            {cfg.bgKind === "image" && cfg.customBgImageUrl.trim() ? (
              <div
                className="ts-bg-image"
                style={{
                  backgroundImage: `url(${cfg.customBgImageUrl.trim()})`,
                  opacity: cfg.bgOpacity / 100,
                  filter: cfg.bgBlurPx > 0 ? `blur(${cfg.bgBlurPx}px)` : "none"
                }}
              />
            ) : null}

            <div className={`ts-mock-shell layout-${cfg.layoutMode}`}>
              {cfg.layoutMode !== "zen-focus" &&
              cfg.layoutMode !== "topbar" &&
              previewViewport === "desktop" ? (
                <aside
                  className="ts-mock-sidebar"
                  style={{
                    background: surfaceAlpha,
                    borderRadius: `${cfg.radiusPx}px`,
                    borderColor:
                      previewPolarity === "dark"
                        ? "rgba(255,255,255,0.12)"
                        : "rgba(15,23,42,0.1)"
                  }}
                >
                  <div className="ts-mock-brand">
                    <span className="ts-mock-dot" style={{ background: cfg.accent }} />
                    <strong>CODEX OMNI</strong>
                  </div>
                  <div className="ts-mock-nav-item active" style={{ borderColor: cfg.accent }}>
                    codex-omni
                  </div>
                  <div className="ts-mock-nav-item">omni-studio</div>
                  <div className="ts-mock-nav-item">agent-harness</div>
                </aside>
              ) : null}

              <div className="ts-mock-main">
                <header
                  className="ts-mock-header"
                  style={{
                    background: cfg.headerSurface === "glass" ? surfaceAlpha : activeSurface,
                    borderRadius: `${cfg.radiusPx}px`,
                    borderColor:
                      previewPolarity === "dark"
                        ? "rgba(255,255,255,0.12)"
                        : "rgba(15,23,42,0.1)"
                  }}
                >
                  <span className="ts-mock-crumb">
                    {cfg.layoutMode} · {cfg.headerPreset}
                  </span>
                  <div style={{ display: "flex", gap: 4, alignItems: "center" }}>
                    {cfg.headerWidgets["host-metrics"] ? (
                      <span className="ts-mock-pill-soft">CPU 12%</span>
                    ) : null}
                    {cfg.headerWidgets["live-pulse"] ? (
                      <span className="ts-mock-pill" style={{ background: cfg.accent, color: "#fff" }}>
                        LIVE
                      </span>
                    ) : null}
                  </div>
                </header>

                <div className="ts-mock-chat">
                  <div
                    className="ts-mock-user-bubble"
                    style={{
                      background: activeSurface,
                      borderRadius: `${cfg.radiusPx}px`,
                      borderColor:
                        previewPolarity === "dark"
                          ? "rgba(255,255,255,0.14)"
                          : "rgba(15,23,42,0.1)"
                    }}
                  >
                    将所有主题、3D 着色器与顶栏设置打包为 .omni-pkg 热加载生效
                  </div>
                  <div className="ts-mock-ai-block">
                    <div className="ts-mock-rail" style={{ borderLeftColor: cfg.accent }}>
                      <span>
                        双极性 CSS 令牌 +{" "}
                        {cfg.bgKind === "shader" ? `真 3D 着色器 (${cfg.shaderKey})` : cfg.bgKind}
                      </span>
                    </div>
                    <p>
                      壳层 <strong>{cfg.layoutMode}</strong> · 顶栏{" "}
                      <strong>{cfg.headerPreset}</strong> ({enabledHeaderWidgetsCount} 组件) · 宽度{" "}
                      <strong>{cfg.chatWidth}</strong>。发布后在 Codex Omni「微内核插件中心」一键应用。
                    </p>
                  </div>
                </div>

                <div
                  className={`ts-mock-composer style-${cfg.composerStyle}`}
                  style={{
                    background: surfaceAlpha,
                    borderRadius: `${cfg.radiusPx}px`,
                    borderColor:
                      previewPolarity === "dark"
                        ? "rgba(255,255,255,0.16)"
                        : "rgba(15,23,42,0.12)"
                  }}
                >
                  <span style={{ opacity: 0.65 }}>在 codex-omni 中输入指令...</span>
                  <span className="ts-mock-send" style={{ background: cfg.accent }}>
                    发送
                  </span>
                </div>
              </div>
            </div>
          </div>

          <div className="ts-action-bar">
            <button
              type="button"
              disabled={publishing}
              onClick={() => void handlePublish()}
              className="btn-solid-primary"
            >
              <Rocket size={16} />
              <span>{publishing ? "正在打包发布..." : "一键打包并发布到插件广场"}</span>
            </button>
            <button
              type="button"
              onClick={() =>
                void onOpenInIde({
                  manifest: artifacts.manifest,
                  clientTsx: artifacts.clientTsx,
                  shaderGlsl: artifacts.shaderGlsl,
                  styleCss: artifacts.styleCss
                })
              }
              className="btn-outline-ink"
            >
              <Code2 size={16} />
              <span>转为代码在创作台精修</span>
            </button>
          </div>
        </div>
      </div>
    </section>
  );
}
