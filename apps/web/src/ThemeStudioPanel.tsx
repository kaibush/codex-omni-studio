import { PreviewViewport } from "./PreviewViewport";
import { PreviewComposer, PreviewConversation, WorkbenchPreview } from "./WorkbenchPreview";
import {
  OmniPluginManifestSchema,
  type OmniPluginManifest
} from "@codex-omni/plugin-sdk";
import {
  ALL_26_AMBIENT_SCENES,
  ALL_26_FRAGMENT_SHADERS,
  ALL_26_SCENE_CATEGORIES,
  STUDIO_PRESETS,
  OMNI_THEME_CATEGORIES, illustrationFile,
  type OmniBuiltinThemePreset
} from "@codex-omni/plugin-sdk/studio";
import {
  Code2,
  Cpu,
  Image as ImageIcon,
  Layout,
  Monitor,
  Moon,
  Palette,
  PanelTop, PanelRight,
  Pause,
  Play,
  Rocket,
  RotateCcw,
  Search,
  Shuffle,
  Sliders,
  Smartphone,
  Sparkles,
  Sun,
  Upload,
  X
} from "lucide-react";
import React, { useEffect, useMemo, useRef, useState } from "react";
import { defaultLiveAnimation, Illustration, SpecimenShaderCanvas } from "./SpecimenStage";

type StudioSubTab = "themes36" | "layout" | "header" | "backdrop26";

type HeaderWidgetId =
  | "view-switcher"
  | "live-pulse"
  | "recent-sessions"
  | "terminal-processes"
  | "agent-team"
  | "host-metrics"
  | "theme-studio";

const HEADER_WIDGET_LIST: ReadonlyArray<{ id: HeaderWidgetId; label: string; desc: string }> = [
  { id: "view-switcher", label: "工作区视图切换", desc: "对话 / 终端对话 / 文件 / Git / 桌面" },
  { id: "live-pulse", label: "灵动运行态脉冲", desc: "聚合显示活跃会话、子代理与后台进程" },
  { id: "recent-sessions", label: "最近对话速切", desc: "顶栏常驻最近对话图标" },
  { id: "terminal-processes", label: "终端进程管理", desc: "显示宿主机存活终端数量并可管理" },
  { id: "agent-team", label: "子代理与实时工作台", desc: "查看当前会话派生的多智能体协作" },
  { id: "host-metrics", label: "宿主机资源状态", desc: "实时显示 CPU / 内存 / 磁盘使用率" },
  { id: "theme-studio", label: "主题工坊与插件入口", desc: "快速呼出外观与插件切换" }
];

const REGION_BG_KEYS = [
  { key: "canvasBg", label: "主画布背景" },
  { key: "sidebarBg", label: "工程侧栏背景" },
  { key: "headerBg", label: "顶部导航栏背景" },
  { key: "workbenchBg", label: "右侧实时工作台背景" },
  { key: "composerBg", label: "底部输入框背景" }
] as const;

type RegionBgKey = (typeof REGION_BG_KEYS)[number]["key"];

export interface FullAppearanceConfig {
  id: string;
  baseThemeId: string;
  name: string;
  enName: string;
  author: string;
  version: string;
  description: string;
  // Dual-polarity color overrides
  accent: string;
  lightBg: string;
  lightSurface: string;
  lightInk: string;
  darkBg: string;
  darkSurface: string;
  darkInk: string;
  radiusPx: number;
  // 1. 整体壳层拓扑
  layoutMode: "theme-auto" | "left-rail" | "right-rail" | "dock" | "topbar" | "command-split" | "zen-focus";
  // 2. 全前端页面形态切换 (Theme Surface SDK)
  homeStyle: string;
  emptyStageStyle: "theme-auto" | "studio" | "kinetic-atelier";
  loginStyle: "theme-auto" | "studio" | "kinetic-atelier";
  settingsSurface: "theme-auto" | "classic" | "glass" | "console" | "editorial";
  dialSkin: "theme-auto" | "vernier" | "arc" | "orbit";
  // 3. 侧栏样式与密度
  sidebarSurface: "theme-auto" | "solid" | "contrast-dark" | "glass" | "minimal";
  sidebarDensity: "compact" | "comfortable" | "spacious";
  // 4. 顶栏样式 & 顶栏
  headerSurface: "theme-auto" | "flat" | "floating-glass" | "minimal" | "bordered";
  headerPreset: "theme-auto" | "strip" | "adaptive" | "minimal" | "telemetry";
  mobileViewMode: "auto" | "strip" | "dropdown";
  livePulseMode: "auto" | "active-only" | "always" | "off";
  headerWidgets: Record<HeaderWidgetId, boolean>;
  // 5. 右侧实时工作台
  workbenchSurface: "theme-auto" | "docked" | "floating" | "glass" | "console" | "brutal";
  workbenchTabStyle: "theme-auto" | "pill" | "underline" | "segmented" | "compact";
  workbenchDensity: "compact" | "comfortable";
  // 6. 对话舞台与输入框 & 13 套执行过程卡片
  chatStyle: "theme-auto" | "editorial" | "architectural" | "terminal" | "messenger" | "magazine" | "brutal-zine" | "cyber-hud";
  chatWidth: "narrow" | "standard" | "wide" | "full";
  composerStyle: "theme-auto" | "floating" | "docked" | "minimal" | "sharp";
  execRailStyle:
    | "theme-auto"
    | "minimal"
    | "capsule"
    | "left-rail"
    | "glass-pill"
    | "terminal"
    | "timeline-dot"
    | "soft-chip"
    | "outlined-clean"
    | "accent-ribbon"
    | "dashed-blueprint"
    | "elevated-float"
    | "compact-inline";
  // 7. 各区域独立背景 (5 regions)
  canvasBg: string;
  sidebarBg: string;
  headerBg: string;
  workbenchBg: string;
  composerBg: string;
  // 8. 自定义壁纸（图片 / GIF / MP4・WebM）
  canvasBgMedia: string;
  canvasBgMediaKind: "auto" | "image" | "video";
  canvasBgMediaFit: "cover" | "contain" | "tile";
  canvasBgMediaOpacity: "subtle" | "soft" | "balanced" | "vivid";
  canvasBgMediaBlur: "none" | "soft" | "deep";
  // 9. 主对话背景动画（26 套）
  ambientScene: string; // "theme-auto" | "none" | sceneId
  sceneIntensity: "subtle" | "balanced" | "vivid";
  localRenderMode: "auto" | "low" | "static";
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

export function configFromBuiltinTheme(theme: OmniBuiltinThemePreset): FullAppearanceConfig {
  return {
    id: `theme.${theme.id}-remix`,
    baseThemeId: theme.id,
    name: `${theme.name} · 定制版`,
    enName: theme.enName,
    author: "Omni Theme Studio",
    version: "1.0.0",
    description: theme.description,
    accent: theme.preview.accent,
    lightBg: theme.themeColorLight,
    lightSurface: "#ffffff",
    lightInk: "#1d1d1f",
    darkBg: theme.themeColorDark,
    darkSurface: theme.preview.isDarkBias ? theme.preview.surface : theme.themeColorDark,
    darkInk: theme.preview.isDarkBias ? theme.preview.text : "#f5f7fa",
    radiusPx: 14,
    layoutMode: "theme-auto",
    homeStyle: "theme-auto",
    emptyStageStyle: "theme-auto",
    loginStyle: "theme-auto",
    settingsSurface: "theme-auto",
    dialSkin: "theme-auto",
    sidebarSurface: "theme-auto",
    sidebarDensity: "comfortable",
    headerSurface: "theme-auto",
    headerPreset: theme.headerPreset ?? "theme-auto",
    mobileViewMode: "auto",
    livePulseMode: "auto",
    headerWidgets: { ...DEFAULT_HEADER_WIDGETS },
    workbenchSurface: "theme-auto",
    workbenchTabStyle: "theme-auto",
    workbenchDensity: "comfortable",
    chatStyle: "theme-auto",
    chatWidth: "standard",
    composerStyle: "theme-auto",
    execRailStyle: "theme-auto",
    canvasBg: "theme-auto",
    sidebarBg: "theme-auto",
    headerBg: "theme-auto",
    workbenchBg: "theme-auto",
    composerBg: "theme-auto",
    canvasBgMedia: typeof theme.layoutConfig?.canvasBgMedia === "string" ? theme.layoutConfig.canvasBgMedia : "none",
    canvasBgMediaKind: illustrationFile(theme.layoutConfig?.canvasBgMedia) ? "image" : "auto",
    canvasBgMediaFit: "cover",
    canvasBgMediaOpacity: illustrationFile(theme.layoutConfig?.canvasBgMedia) ? "vivid" : "soft",
    canvasBgMediaBlur: "none",
    ambientScene: theme.scene && theme.scene !== "none" ? theme.scene : "theme-auto",
    sceneIntensity: "balanced",
    localRenderMode: "auto"
  };
}

const OPACITY_MAP = { subtle: 0.16, soft: 0.28, balanced: 0.45, vivid: 0.68 } as const;
const BLUR_MAP = { none: 0, soft: 6, deep: 14 } as const;

export function buildFullThemeArtifacts(cfg: FullAppearanceConfig, baseTheme: OmniBuiltinThemePreset): {
  manifest: OmniPluginManifest;
  styleCss: string;
  shaderGlsl: string;
  clientTsx: string;
} {
  const effectiveSceneId =
    cfg.ambientScene === "theme-auto" ? baseTheme.scene : cfg.ambientScene;
  const shaderGlsl =
    effectiveSceneId && effectiveSceneId !== "none"
      ? ALL_26_FRAGMENT_SHADERS[effectiveSceneId] ?? ""
      : "";
  const matchedSceneMeta = ALL_26_AMBIENT_SCENES.find((s) => s.id === effectiveSceneId);
  const themeId = cfg.id.replace(/[^a-z0-9-]/g, "-").slice(0, 34).replace(/-+$/, "");
  const customShaderId = shaderGlsl ? `${themeId}-scene` : undefined;

  const layoutPayload = {
    layoutMode: cfg.layoutMode,
    homeStyle: cfg.homeStyle,
    emptyStageStyle: cfg.emptyStageStyle,
    loginStyle: cfg.loginStyle,
    settingsSurface: cfg.settingsSurface,
    dialSkin: cfg.dialSkin,
    sidebarSurface: cfg.sidebarSurface,
    sidebarDensity: cfg.sidebarDensity,
    headerSurface: cfg.headerSurface,
    workbenchSurface: cfg.workbenchSurface,
    workbenchTabStyle: cfg.workbenchTabStyle,
    workbenchDensity: cfg.workbenchDensity,
    chatStyle: cfg.chatStyle,
    chatWidth: cfg.chatWidth,
    composerStyle: cfg.composerStyle,
    execRailStyle: cfg.execRailStyle,
    ambientScene: customShaderId ?? effectiveSceneId ?? "none",
    sceneIntensity: cfg.sceneIntensity,
    canvasBg: cfg.canvasBg,
    sidebarBg: cfg.sidebarBg,
    headerBg: cfg.headerBg,
    workbenchBg: cfg.workbenchBg,
    composerBg: cfg.composerBg,
    canvasBgMedia: cfg.canvasBgMedia,
    canvasBgMediaKind: cfg.canvasBgMediaKind,
    canvasBgMediaFit: cfg.canvasBgMediaFit,
    canvasBgMediaOpacity: cfg.canvasBgMediaOpacity,
    canvasBgMediaBlur: cfg.canvasBgMediaBlur
  };

  const headerPayload = {
    preset: cfg.headerPreset,
    mobileViewMode: cfg.mobileViewMode,
    livePulseMode: cfg.livePulseMode,
    widgets: cfg.headerWidgets
  };

  // These are defaults, not user preferences. The host handles selection and cleanup.
  const styleCss = `html[data-ui-theme="${themeId}"] { --radius: ${cfg.radiusPx}px; }`;
  const clientTsx = `import { defineClientPlugin } from "@codex-omni/plugin-sdk";
export default defineClientPlugin({ activate() {} });`;

  const resolvedLayoutMode =
    cfg.layoutMode === "theme-auto" ? baseTheme.layoutMode : cfg.layoutMode;
  const resolvedChatStyle =
    cfg.chatStyle === "theme-auto" ? baseTheme.chatStyle : cfg.chatStyle;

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
          category: baseTheme.category,
          badge: matchedSceneMeta?.is3D ? "3D GLSL" : "STUDIO",
          layoutMode: resolvedLayoutMode,
          chatStyle: resolvedChatStyle,
          homeStyle: cfg.homeStyle === "theme-auto" ? baseTheme.homeStyle : cfg.homeStyle,
          emptyStageStyle: cfg.emptyStageStyle === "theme-auto" ? baseTheme.emptyStageStyle : cfg.emptyStageStyle,
          loginStyle: cfg.loginStyle === "theme-auto" ? baseTheme.loginStyle : cfg.loginStyle,
          headerPreset: cfg.headerPreset === "theme-auto" ? baseTheme.headerPreset : cfg.headerPreset,
          layoutConfig: {
            ...baseTheme.layoutConfig,
            ...Object.fromEntries(Object.entries(layoutPayload).filter(([, value]) => value !== "theme-auto"))
          },
          headerConfig: headerPayload,
          scene: customShaderId ?? (effectiveSceneId || "none"),
          themeColorLight: cfg.lightBg,
          themeColorDark: cfg.darkBg,
          preview: {
            ...baseTheme.preview,
            isDarkBias: true,
            canvas: cfg.darkBg,
            surface: cfg.darkSurface,
            accent: cfg.accent,
            text: cfg.darkInk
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
        customShaderId && shaderGlsl
          ? [
              {
                id: customShaderId,
                name: matchedSceneMeta?.name ?? cfg.name,
                enName: matchedSceneMeta?.enName ?? cfg.enName,
                category: matchedSceneMeta?.category ?? "scifi",
                vibe: matchedSceneMeta?.vibe ?? cfg.description,
                swatch: matchedSceneMeta?.swatch ?? [cfg.darkBg, cfg.accent],
                is3D: Boolean(matchedSceneMeta?.is3D),
                includeCommon: false,
                fragmentShader: shaderGlsl
              }
            ]
          : [],
      aiTools: [],
      configuration: []
    },
    marketplace: {
      category: "theme-shader",
      tags: ["theme-studio", resolvedLayoutMode, matchedSceneMeta?.name ?? "minimal"],
      screenshots: []
    }
  });

  return { manifest, styleCss, shaderGlsl, clientTsx };
}

function SegGroup<T extends string>({
  label,
  value,
  options,
  onChange
}: {
  label: string;
  value: T;
  options: ReadonlyArray<readonly [T, string]>;
  onChange: (next: T) => void;
}) {
  return (
    <div className="ts-choice-group">
      <div className="ts-choice-label">{label}</div>
      <div className="ts-seg-wrap">
        {options.map(([val, text]) => (
          <button
            key={val}
            type="button"
            onClick={() => onChange(val)}
            className={`ts-seg-btn ${value === val ? "active" : ""}`}
          >
            {text}
          </button>
        ))}
      </div>
    </div>
  );
}

interface ThemeStudioPanelProps {
  initialThemeId: string;
  initialPolarity: "light" | "dark";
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

export function ThemeStudioPanel({ initialThemeId, initialPolarity, onPublishTheme, onOpenInIde }: ThemeStudioPanelProps) {
  const defaultTheme = STUDIO_PRESETS.find(t=>t.id===initialThemeId) ?? STUDIO_PRESETS[0]!;
  const [workbenchOpen, toggleWorkbench] = useState(false);
  const [showPreview, setShowPreview] = useState(false);
  const [subTab, setSubTab] = useState<StudioSubTab>("themes36");
  const [themeCat, setThemeCat] = useState<string>("all");
  const [themeQuery, setThemeQuery] = useState("");
  const [sceneCat, setSceneCat] = useState<string>("all");
  const [sceneQuery, setSceneQuery] = useState("");
  const [wallpaperDraft, setWallpaperDraft] = useState("");
  const [uploadNote, setUploadNote] = useState<string | null>(null);
  const [cfg, setCfg] = useState<FullAppearanceConfig>(() => configFromBuiltinTheme(defaultTheme));
  const [previewPolarity, setPreviewPolarity] = useState<"light" | "dark">(initialPolarity);
  const [previewViewport, setPreviewViewport] = useState<"desktop" | "mobile">("desktop");
  const [previewLive, setPreviewLive] = useState<boolean>(() => defaultLiveAnimation());
  const [publishing, setPublishing] = useState(false);
  const fileInputRef = useRef<HTMLInputElement | null>(null);

  // The panel stays mounted while switching between a featured theme and the editor.
  // Follow the newly selected package without resetting unrelated preview controls.
  useEffect(() => {
    const nextTheme = STUDIO_PRESETS.find((theme) => theme.id === initialThemeId);
    if (!nextTheme || nextTheme.id === cfg.baseThemeId) return;
    setCfg(configFromBuiltinTheme(nextTheme));
  }, [initialThemeId]);

  useEffect(() => {
    setPreviewPolarity(initialPolarity);
  }, [initialPolarity]);

  const baseTheme = useMemo(
    () => STUDIO_PRESETS.find((t) => t.id === cfg.baseThemeId) ?? defaultTheme,
    [cfg.baseThemeId, defaultTheme]
  );

  const filteredThemes = useMemo(() => {
    const q = themeQuery.trim().toLowerCase();
    return STUDIO_PRESETS.filter((t) => {
      if (themeCat !== "all" && t.category !== themeCat) return false;
      if (!q) return true;
      return `${t.name} ${t.enName} ${t.description} ${t.badge}`.toLowerCase().includes(q);
    });
  }, [themeCat, themeQuery]);

  const filteredScenes = useMemo(() => {
    const q = sceneQuery.trim().toLowerCase();
    return ALL_26_AMBIENT_SCENES.filter((s) => {
      if (sceneCat !== "all" && s.category !== sceneCat) return false;
      if (!q) return true;
      return `${s.name} ${s.enName} ${s.vibe}`.toLowerCase().includes(q);
    });
  }, [sceneCat, sceneQuery]);

  const draft = useMemo(() => {
    try {
      if (cfg.id === "studio" || cfg.id.startsWith("@")) throw new Error();
      return buildFullThemeArtifacts(cfg, baseTheme);
    } catch {
      // Empty fields and partially typed IDs are normal while editing.
      return null;
    }
  }, [cfg, baseTheme]);

  const effectiveSceneId =
    cfg.ambientScene === "theme-auto" ? baseTheme.scene : cfg.ambientScene;
  const activeShaderSrc =
    cfg.localRenderMode === "static" || !effectiveSceneId || effectiveSceneId === "none"
      ? ""
      : ALL_26_FRAGMENT_SHADERS[effectiveSceneId] ?? "";
  const art = illustrationFile(cfg.canvasBgMedia);
  const activeSceneMeta = ALL_26_AMBIENT_SCENES.find((s) => s.id === effectiveSceneId);

  const effectiveLayoutMode =
    cfg.layoutMode === "theme-auto" ? baseTheme.layoutMode : cfg.layoutMode;
  const activeBg =
    cfg.canvasBg !== "theme-auto" && cfg.canvasBg !== "studio-default"
      ? cfg.canvasBg
      : previewPolarity === "dark"
        ? cfg.darkBg
        : cfg.lightBg;
  const activeSurface = previewPolarity === "dark" ? cfg.darkSurface : cfg.lightSurface;
  const activeInk = previewPolarity === "dark" ? cfg.darkInk : cfg.lightInk;
  const glassSurface =
    previewPolarity === "dark" ? "rgba(26, 28, 36, 0.74)" : "rgba(255, 255, 255, 0.80)";

  const isVideoWallpaper =
    cfg.canvasBgMedia !== "none" &&
    cfg.canvasBgMedia !== "theme-auto" &&
    (cfg.canvasBgMediaKind === "video" || /\.(mp4|webm)(\?|$)/i.test(cfg.canvasBgMedia));

  const handleUploadMedia = (file: File | undefined) => {
    if (!file) return;
    if (file.size > 12 * 1024 * 1024) {
      setUploadNote("文件超过 12MB 上限，请压缩后上传");
      return;
    }
    if (file.type.startsWith("video/")) {
      const url = URL.createObjectURL(file);
      setCfg((prev) => ({ ...prev, canvasBgMedia: url, canvasBgMediaKind: "video" }));
      setUploadNote(`已加载本地循环视频预览 (${(file.size / 1024 / 1024).toFixed(1)} MB)`);
      return;
    }
    if (file.type === "image/gif") {
      const reader = new FileReader();
      reader.onload = () => {
        const dataUrl = String(reader.result ?? "");
        setCfg((prev) => ({ ...prev, canvasBgMedia: dataUrl, canvasBgMediaKind: "image" }));
        setUploadNote(`已嵌入本地 GIF 动图 (${Math.round(dataUrl.length / 1024)} KB)`);
      };
      reader.readAsDataURL(file);
      return;
    }
    const reader = new FileReader();
    reader.onload = () => {
      const img = new window.Image();
      img.onload = () => {
        const maxSide = 1600;
        const scale = Math.min(1, maxSide / Math.max(img.width, img.height));
        const canvas = document.createElement("canvas");
        canvas.width = Math.max(1, Math.round(img.width * scale));
        canvas.height = Math.max(1, Math.round(img.height * scale));
        const ctx = canvas.getContext("2d");
        if (!ctx) return;
        ctx.drawImage(img, 0, 0, canvas.width, canvas.height);
        const dataUrl = canvas.toDataURL("image/webp", 0.82);
        setCfg((prev) => ({ ...prev, canvasBgMedia: dataUrl, canvasBgMediaKind: "image" }));
        setUploadNote(`已压缩嵌入本地图片 (${Math.round(dataUrl.length / 1024)} KB WebP)`);
      };
      img.src = String(reader.result ?? "");
    };
    reader.readAsDataURL(file);
  };

  const handlePublish = async () => {
    if (!draft) return;
    setPublishing(true);
    try {
      await onPublishTheme({
        manifest: draft.manifest,
        clientTsx: draft.clientTsx,
        serverTs: "",
        shaderGlsl: draft.shaderGlsl,
        styleCss: draft.styleCss
      });
    } finally {
      setPublishing(false);
    }
  };

  const resetAllFollowTheme = () => {
    setCfg(configFromBuiltinTheme(baseTheme));
    setUploadNote(null);
  };

  return (
    <section className={showPreview ? 'theme-studio-grid show-preview' : 'theme-studio-grid'} aria-label="主题工坊">
      <div className="workshop-heading"><h1>主题工坊</h1><button className="btn-hairline sm" onClick={()=>setShowPreview(!showPreview)}>{showPreview?'返回编辑':'预览与发布'}</button></div>
      {/* Left: Full 4-Module Studio Controls */}
      <div className="ts-controls-col">
        {/* macOS Rounded Segmented Sub-Tabs */}
        <div className="ts-subtab-bar" role="tablist" aria-label="主题工坊模块">
          <button
            type="button"
            role="tab"
            aria-selected={subTab === "themes36"}
            onClick={() => setSubTab("themes36")}
            className={`ts-subtab ${subTab === "themes36" ? "active" : ""}`}
          >
            <Palette size={15} />
            <span>主题</span>
          </button>
          <button
            type="button"
            role="tab"
            aria-selected={subTab === "layout"}
            onClick={() => setSubTab("layout")}
            className={`ts-subtab ${subTab === "layout" ? "active" : ""}`}
          >
            <Layout size={15} />
            <span>布局</span>
          </button>
          <button
            type="button"
            role="tab"
            aria-selected={subTab === "header"}
            onClick={() => setSubTab("header")}
            className={`ts-subtab ${subTab === "header" ? "active" : ""}`}
          >
            <PanelTop size={15} />
            <span>自定义顶栏</span>
          </button>
          <button
            type="button"
            role="tab"
            aria-selected={subTab === "backdrop26"}
            onClick={() => setSubTab("backdrop26")}
            className={`ts-subtab ${subTab === "backdrop26" ? "active" : ""}`}
          >
            <Sparkles size={15} />
            <span>背景</span>
          </button>
        </div>

        {/* SUB-TAB 1: ALL 36 BUILT-IN THEMES + TOKENS */}
        {subTab === "themes36" ? (
          <>
            <div className="ts-panel-block">
              <div className="ts-block-head-row">
                <div>
                  <span className="glass-eyebrow">THEME COLLECTION</span>
                  <h2>{STUDIO_PRESETS.length} 套精选主题</h2>
                </div>
                <div className="ts-head-actions">
                  <button
                    type="button"
                    className="btn-glass-soft sm"
                    onClick={() => {
                      const picked =
                        STUDIO_PRESETS[Math.floor(Math.random() * STUDIO_PRESETS.length)]!;
                      setCfg(configFromBuiltinTheme(picked));
                    }}
                  >
                    <Shuffle size={14} />
                    <span>随机一套</span>
                  </button>
                </div>
              </div>

              <div className="ts-filter-row">
                <div className="ts-search-pill">
                  <Search size={14} aria-hidden="true" />
                  <input
                    type="search"
                    value={themeQuery}
                    onChange={(e) => setThemeQuery(e.target.value)}
                    placeholder="搜索主题名称或氛围…"
                    aria-label="搜索主题"
                  />
                </div>
                <div className="ts-seg-wrap">
                  {OMNI_THEME_CATEGORIES.map((c) => (
                    <button
                      key={c.id}
                      type="button"
                      onClick={() => setThemeCat(c.id)}
                      className={`ts-seg-btn ${themeCat === c.id ? "active" : ""}`}
                    >
                      {c.label}
                    </button>
                  ))}
                </div>
              </div>

              <div className="ts-36-grid">
                {filteredThemes.map((t) => {
                  const selected = cfg.baseThemeId === t.id;
                  return (
                    <button
                      key={t.id}
                      type="button"
                      onClick={() => setCfg(configFromBuiltinTheme(t))}
                      className={`ts-theme-card ${selected ? "active" : ""}`}
                    >
                      {illustrationFile(t.layoutConfig?.canvasBgMedia) ? (
                        <img className="ts-mini-wire ts-mini-art" src={`./${illustrationFile(t.layoutConfig?.canvasBgMedia)}`} alt="" />
                      ) : <div
                        className="ts-mini-wire"
                        style={{
                          background: t.preview.canvas,
                          borderColor: t.preview.border
                        }}
                      >
                        <div
                          className="ts-mw-side"
                          style={{ background: t.preview.sidebar }}
                        />
                        <div className="ts-mw-main">
                          <span
                            className="ts-mw-pill"
                            style={{ background: t.preview.accent }}
                          />
                          <span
                            className="ts-mw-bar"
                            style={{ background: t.preview.surface }}
                          />
                        </div>
                      </div>}
                      <div className="ts-tc-meta">
                        <strong>{t.name}</strong>
                        <span className="ts-tc-badge">{t.badge}</span>
                      </div>
                      <p className="ts-tc-desc">{t.layoutHint}</p>
                    </button>
                  );
                })}
              </div>
            </div>

            <div className="ts-panel-block">
              <div className="ts-block-head">
                <span className="glass-eyebrow">IDENTITY &amp; COLOR TOKENS</span>
                <h3>包信息与明暗配色</h3>
              </div>
              <div className="ts-form-grid">
                <label className="ts-field">
                  <span>导出主题名称</span>
                  <input
                    type="text"
                    value={cfg.name}
                    onChange={(e) => setCfg({ ...cfg, name: e.target.value })}
                  />
                </label>
                <label className="ts-field">
                  <span>唯一包 ID</span>
                  <input
                    type="text"
                    value={cfg.id}
                    onChange={(e) => setCfg({ ...cfg, id: e.target.value })}
                  />
                </label>
              </div>
              {!draft && <p role="alert">请检查主题名称和包 ID。名称为 1–40 个字符，包 ID 请使用小写字母开头的分段，如 theme.my-studio。</p>}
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
                  <span>亮色画布底色</span>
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
                  <span>暗色画布底色</span>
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
                  <span>全局圆角 ({cfg.radiusPx}px)</span>
                  <input
                    type="range"
                    min={0}
                    max={24}
                    value={cfg.radiusPx}
                    onChange={(e) => setCfg({ ...cfg, radiusPx: Number(e.target.value) })}
                  />
                </label>
              </div>
            </div>
          </>
        ) : null}

        {/* SUB-TAB 2: COMPLETE LAYOUT & WORKBENCH CUSTOMIZER (100% PARITY) */}
        {subTab === "layout" ? (
          <>
            <div className="ts-panel-block">
              <div className="ts-block-head-row">
                <div>
                  <span className="glass-eyebrow">SHELL TOPOLOGY &amp; SURFACE SDK</span>
                  <h2>整体壳层拓扑与全前端页面形态</h2>
                </div>
                <button type="button" className="btn-glass-soft sm" onClick={resetAllFollowTheme}>
                  <RotateCcw size={13} />
                  <span>全部跟随主题</span>
                </button>
              </div>

              <SegGroup
                label="主导航结构（适用任意主题）"
                value={cfg.layoutMode}
                onChange={(v) => setCfg({ ...cfg, layoutMode: v })}
                options={[
                  ["theme-auto", "跟随主题"],
                  ["left-rail", "经典左栏"],
                  ["right-rail", "镜像右栏"],
                  ["dock", "底部 Dock"],
                  ["topbar", "顶部导航栏"],
                  ["command-split", "指令双栏"],
                  ["zen-focus", "禅意无框"]
                ]}
              />

              <SegGroup
                label="工程首页画布 (Theme Surface SDK · 12 套)"
                value={cfg.homeStyle}
                onChange={(v) => setCfg({ ...cfg, homeStyle: v })}
                options={[
                  ["theme-auto", "跟随主题"],
                  ["studio", "极简工作室"],
                  ["optical-prism", "曜镜 · 孤岛"],
                  ["monolith-lens", "玄台 · 单焦点"],
                  ["chrono-studio", "时仪 · 双栏舱"],
                  ["kinetic-draft", "光影星枢展台"],
                  ["atelier-noir", "银曜控制台"],
                  ["kyoto-editorial", "京都画报刊"],
                  ["canvas-spatial", "空间浮窗 OS"],
                  ["dock", "Spotlight 桌面"],
                  ["terminal-os", "终端指令台"],
                  ["gallery-magazine", "高定封面刊"]
                ]}
              />

              <div className="ts-choice-row-2">
                <SegGroup
                  label="工程与新会话启动台"
                  value={cfg.emptyStageStyle}
                  onChange={(v) => setCfg({ ...cfg, emptyStageStyle: v })}
                  options={[
                    ["theme-auto", "跟随主题"],
                    ["studio", "极简默认"],
                    ["kinetic-atelier", "光影蓝图舱"]
                  ]}
                />
                <SegGroup
                  label="登录页舞台"
                  value={cfg.loginStyle}
                  onChange={(v) => setCfg({ ...cfg, loginStyle: v })}
                  options={[
                    ["theme-auto", "跟随主题"],
                    ["studio", "极简双栏"],
                    ["kinetic-atelier", "光影展廊"]
                  ]}
                />
              </div>

              <div className="ts-choice-row-2">
                <SegGroup
                  label="系统设置面板质感"
                  value={cfg.settingsSurface}
                  onChange={(v) => setCfg({ ...cfg, settingsSurface: v })}
                  options={[
                    ["theme-auto", "跟随主题"],
                    ["classic", "极简经典"],
                    ["glass", "磨砂浮层"],
                    ["console", "精密边框"],
                    ["editorial", "画册双线"]
                  ]}
                />
                <SegGroup
                  label="时仪表盘皮肤（呼吸光环内核）"
                  value={cfg.dialSkin}
                  onChange={(v) => setCfg({ ...cfg, dialSkin: v })}
                  options={[
                    ["theme-auto", "跟随主题"],
                    ["vernier", "A 游标环"],
                    ["arc", "B 弧光环"],
                    ["orbit", "C 星轨环"]
                  ]}
                />
              </div>
            </div>

            <div className="ts-panel-block">
              <div className="ts-block-head-row">
                <div>
                  <span className="glass-eyebrow">SIDEBAR · HEADER · LIVE WORKBENCH</span>
                  <h3>侧栏、顶栏与右侧实时工作台</h3>
                </div>
                <button
                  type="button"
                  className="btn-glass-soft sm"
                  onClick={() => setSubTab("header")}
                >
                  <span>配置顶栏组件 →</span>
                </button>
              </div>

              <div className="ts-choice-row-2">
                <SegGroup
                  label="侧栏材质"
                  value={cfg.sidebarSurface}
                  onChange={(v) => setCfg({ ...cfg, sidebarSurface: v })}
                  options={[
                    ["theme-auto", "跟随主题"],
                    ["solid", "经典实体"],
                    ["contrast-dark", "深色高对比拼栏"],
                    ["glass", "磨砂玻璃"],
                    ["minimal", "极简隐线"]
                  ]}
                />
                <SegGroup
                  label="侧栏列表密度"
                  value={cfg.sidebarDensity}
                  onChange={(v) => setCfg({ ...cfg, sidebarDensity: v })}
                  options={[
                    ["compact", "紧凑"],
                    ["comfortable", "标准"],
                    ["spacious", "舒展"]
                  ]}
                />
              </div>

              <SegGroup
                label="顶栏外观"
                value={cfg.headerSurface}
                onChange={(v) => setCfg({ ...cfg, headerSurface: v })}
                options={[
                  ["theme-auto", "跟随主题"],
                  ["flat", "经典平面"],
                  ["floating-glass", "悬浮磨砂"],
                  ["minimal", "极简无边"],
                  ["bordered", "实线框架"]
                ]}
              />

              <SegGroup
                label="右侧实时工作台容器形态"
                value={cfg.workbenchSurface}
                onChange={(v) => setCfg({ ...cfg, workbenchSurface: v })}
                options={[
                  ["theme-auto", "跟随主题"],
                  ["docked", "贴边停靠"],
                  ["floating", "悬浮卡片岛"],
                  ["glass", "磨砂玻璃"],
                  ["console", "工业控制台"],
                  ["brutal", "先锋硬边"]
                ]}
              />

              <div className="ts-choice-row-2">
                <SegGroup
                  label="工作台页签栏风格"
                  value={cfg.workbenchTabStyle}
                  onChange={(v) => setCfg({ ...cfg, workbenchTabStyle: v })}
                  options={[
                    ["theme-auto", "跟随主题"],
                    ["pill", "胶囊分段"],
                    ["underline", "底部下划线"],
                    ["segmented", "方角分栏"],
                    ["compact", "超紧凑"]
                  ]}
                />
                <SegGroup
                  label="工作台卡片密度"
                  value={cfg.workbenchDensity}
                  onChange={(v) => setCfg({ ...cfg, workbenchDensity: v })}
                  options={[
                    ["compact", "紧凑高密"],
                    ["comfortable", "标准舒适"]
                  ]}
                />
              </div>
            </div>

            <div className="ts-panel-block">
              <div className="ts-block-head">
                <span className="glass-eyebrow">CHAT STAGE · COMPOSER · 13 EXEC RAILS</span>
                <h3>对话舞台、输入框与 13 套思考过程卡片</h3>
              </div>

              <SegGroup
                label="对话排版风格"
                value={cfg.chatStyle}
                onChange={(v) => setCfg({ ...cfg, chatStyle: v })}
                options={[
                  ["theme-auto", "跟随主题"],
                  ["editorial", "极简编辑"],
                  ["architectural", "建筑脊线"],
                  ["terminal", "终端指令"],
                  ["messenger", "气泡消息"],
                  ["magazine", "书册衬线"],
                  ["brutal-zine", "先锋海报"],
                  ["cyber-hud", "赛博 HUD"]
                ]}
              />

              <div className="ts-choice-row-2">
                <SegGroup
                  label="阅读内容列宽"
                  value={cfg.chatWidth}
                  onChange={(v) => setCfg({ ...cfg, chatWidth: v })}
                  options={[
                    ["narrow", "书册窄列"],
                    ["standard", "标准"],
                    ["wide", "宽屏"],
                    ["full", "全宽"]
                  ]}
                />
                <SegGroup
                  label="底部输入框形态"
                  value={cfg.composerStyle}
                  onChange={(v) => setCfg({ ...cfg, composerStyle: v })}
                  options={[
                    ["theme-auto", "跟随主题"],
                    ["floating", "悬浮圆角"],
                    ["docked", "贴底通栏"],
                    ["minimal", "极简细线"],
                    ["sharp", "硬朗直角"]
                  ]}
                />
              </div>

              <SegGroup
                label="执行过程与思考卡片样式（全部 13 套）"
                value={cfg.execRailStyle}
                onChange={(v) => setCfg({ ...cfg, execRailStyle: v })}
                options={[
                  ["theme-auto", "跟随主题"],
                  ["minimal", "极简无框"],
                  ["capsule", "柔和胶囊"],
                  ["left-rail", "左轨标线"],
                  ["glass-pill", "琉璃丸囊"],
                  ["terminal", "终端指令"],
                  ["timeline-dot", "时间轴节点"],
                  ["soft-chip", "柔和色块"],
                  ["outlined-clean", "建筑细框"],
                  ["accent-ribbon", "渐变丝带"],
                  ["dashed-blueprint", "蓝图虚框"],
                  ["elevated-float", "悬浮浮雕"],
                  ["compact-inline", "超紧凑行"]
                ]}
              />
            </div>

            <div className="ts-panel-block">
              <div className="ts-block-head">
                <span className="glass-eyebrow">PER-REGION BACKGROUNDS (5 ZONES)</span>
                <h3>各区域背景独立设置（随主题 / 极简默认 / 自选）</h3>
              </div>
              <div className="ts-region-bg-list">
                {REGION_BG_KEYS.map(({ key, label }) => {
                  const val = cfg[key];
                  const isCustom = val !== "theme-auto" && val !== "studio-default";
                  return (
                    <div key={key} className="ts-region-row">
                      <span className="ts-region-label">{label}</span>
                      <div className="ts-region-btns">
                        <button
                          type="button"
                          className={`ts-seg-btn ${val === "theme-auto" ? "active" : ""}`}
                          onClick={() => setCfg({ ...cfg, [key]: "theme-auto" })}
                        >
                          跟随主题
                        </button>
                        <button
                          type="button"
                          className={`ts-seg-btn ${val === "studio-default" ? "active" : ""}`}
                          onClick={() => setCfg({ ...cfg, [key]: "studio-default" })}
                        >
                          极简默认
                        </button>
                        <label className={`ts-color-pill-btn ${isCustom ? "active" : ""}`}>
                          <input
                            type="color"
                            value={isCustom ? val : "#f5f5f7"}
                            onChange={(e) =>
                              setCfg({ ...cfg, [key as RegionBgKey]: e.target.value })
                            }
                          />
                          <span>{isCustom ? val : "自选"}</span>
                        </label>
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>
          </>
        ) : null}

        {/* SUB-TAB 3: CUSTOM HEADER CONFIGURATOR */}
        {subTab === "header" ? (
          <div className="ts-panel-block">
            <div className="ts-block-head">
              <span className="glass-eyebrow">CUSTOM HEADER · 5 PRESETS &amp; 7 WIDGETS</span>
              <h2>自定义顶栏形态与组件</h2>
            </div>

            <SegGroup
              label="顶栏布局预设"
              value={cfg.headerPreset}
              onChange={(v) => setCfg({ ...cfg, headerPreset: v })}
              options={[
                ["theme-auto", "跟随主题推荐"],
                ["strip", "高效直达"],
                ["adaptive", "经典自适应"],
                ["minimal", "极简聚焦"],
                ["telemetry", "极客监控"]
              ]}
            />

            <div className="ts-choice-row-2">
              <SegGroup
                label="手机端视图切换形态"
                value={cfg.mobileViewMode}
                onChange={(v) => setCfg({ ...cfg, mobileViewMode: v })}
                options={[
                  ["auto", "自动"],
                  ["strip", "直达平铺胶囊"],
                  ["dropdown", "下拉菜单"]
                ]}
              />
              <SegGroup
                label="灵动运行态脉冲显示"
                value={cfg.livePulseMode}
                onChange={(v) => setCfg({ ...cfg, livePulseMode: v })}
                options={[
                  ["auto", "自动"],
                  ["active-only", "仅运行时"],
                  ["always", "常驻"],
                  ["off", "关闭"]
                ]}
              />
            </div>

            <div className="ts-choice-group">
              <div className="ts-choice-label">顶栏组件逐项显隐</div>
              <div className="ts-header-widget-cards">
                {HEADER_WIDGET_LIST.map((w) => {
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
                      className={`ts-hw-row ${on ? "on" : ""}`}
                    >
                      <div>
                        <strong>{w.label}</strong>
                        <span>{w.desc}</span>
                      </div>
                      <span className={`macos-switch ${on ? "on" : ""}`} aria-hidden="true" />
                    </button>
                  );
                })}
              </div>
            </div>
          </div>
        ) : null}

        {/* SUB-TAB 4: WALLPAPER (IMG/GIF/MP4) + ALL 26 ANIMATION SCENES */}
        {subTab === "backdrop26" ? (
          <>
            <div className="ts-panel-block">
              <div className="ts-block-head">
                <span className="glass-eyebrow">WALLPAPER · PNG / GIF / MP4・WEBM</span>
                <h2>自定义背景图片 / 动态壁纸（可与下方 25 动效叠加）</h2>
              </div>

              <div className="ts-upload-box">
                <div className="ts-upload-row">
                  <input
                    ref={fileInputRef}
                    type="file"
                    accept="image/png,image/jpeg,image/webp,image/gif,video/mp4,video/webm"
                    style={{ display: "none" }}
                    onChange={(e) => handleUploadMedia(e.target.files?.[0])}
                  />
                  <button
                    type="button"
                    className="btn-macos-primary sm"
                    onClick={() => fileInputRef.current?.click()}
                  >
                    <Upload size={14} />
                    <span>上传本地图片 / GIF / MP4・WebM (≤12MB)</span>
                  </button>
                  {cfg.canvasBgMedia !== "none" ? (
                    <button
                      type="button"
                      className="btn-glass-soft sm"
                      onClick={() => {
                        setCfg({ ...cfg, canvasBgMedia: "none" });
                        setUploadNote(null);
                      }}
                    >
                      <X size={13} />
                      <span>清除壁纸</span>
                    </button>
                  ) : null}
                </div>

                {uploadNote ? <div className="ts-upload-note">{uploadNote}</div> : null}

                <div className="ts-url-apply-row">
                  <input
                    type="url"
                    value={wallpaperDraft}
                    onChange={(e) => setWallpaperDraft(e.target.value)}
                    placeholder="粘贴 https:// 图片 / GIF / MP4 / WebM 外链..."
                    aria-label="自定义壁纸链接"
                  />
                  <button
                    type="button"
                    className="btn-glass-soft sm"
                    onClick={() => {
                      const clean = wallpaperDraft.trim();
                      if (!clean) return;
                      setCfg({
                        ...cfg,
                        canvasBgMedia: clean,
                        canvasBgMediaKind: /\.(mp4|webm)(\?|$)/i.test(clean) ? "video" : "image"
                      });
                      setUploadNote("已应用外链壁纸");
                    }}
                  >
                    <ImageIcon size={14} />
                    <span>应用链接</span>
                  </button>
                </div>

                <div className="ts-choice-row-2">
                  <SegGroup
                    label="显示方式"
                    value={cfg.canvasBgMediaFit}
                    onChange={(v) => setCfg({ ...cfg, canvasBgMediaFit: v })}
                    options={[
                      ["cover", "等比铺满"],
                      ["contain", "完整居中"],
                      ["tile", "平铺纹理"]
                    ]}
                  />
                  <SegGroup
                    label="柔化（省电自动关闭）"
                    value={cfg.canvasBgMediaBlur}
                    onChange={(v) => setCfg({ ...cfg, canvasBgMediaBlur: v })}
                    options={[
                      ["none", "无（省电）"],
                      ["soft", "轻柔"],
                      ["deep", "景深"]
                    ]}
                  />
                </div>

                <SegGroup
                  label="画面透明度（兼顾文字清晰）"
                  value={cfg.canvasBgMediaOpacity}
                  onChange={(v) => setCfg({ ...cfg, canvasBgMediaOpacity: v })}
                  options={[
                    ["subtle", "淡雅 16%"],
                    ["soft", "柔和 28%"],
                    ["balanced", "适中 45%"],
                    ["vivid", "鲜明 68%"]
                  ]}
                />
              </div>
            </div>

            <div className="ts-panel-block">
              <div className="ts-block-head-row">
                <div>
                  <span className="glass-eyebrow">AMBIENT SCENES</span>
                  <h3>背景动效（{ALL_26_AMBIENT_SCENES.length}）</h3>
                </div>
                <div className="ts-head-actions">
                  <button
                    type="button"
                    className={`ts-seg-btn ${cfg.ambientScene === "theme-auto" ? "active" : ""}`}
                    onClick={() => setCfg({ ...cfg, ambientScene: "theme-auto" })}
                  >
                    跟随主题
                  </button>
                  <button
                    type="button"
                    className={`ts-seg-btn ${cfg.ambientScene === "none" ? "active" : ""}`}
                    onClick={() => setCfg({ ...cfg, ambientScene: "none" })}
                  >
                    关闭动画
                  </button>
                  <button
                    type="button"
                    className="btn-glass-soft sm"
                    onClick={() => {
                      const picked =
                        ALL_26_AMBIENT_SCENES[
                          Math.floor(Math.random() * ALL_26_AMBIENT_SCENES.length)
                        ]!;
                      setCfg({ ...cfg, ambientScene: picked.id });
                    }}
                  >
                    <Shuffle size={13} />
                    <span>随机一款</span>
                  </button>
                </div>
              </div>

              <div className="ts-choice-row-2">
                <SegGroup
                  label="动画强度"
                  value={cfg.sceneIntensity}
                  onChange={(v) => setCfg({ ...cfg, sceneIntensity: v })}
                  options={[
                    ["subtle", "轻柔护眼"],
                    ["balanced", "平衡默认"],
                    ["vivid", "鲜明沉浸"]
                  ]}
                />
                <SegGroup
                  label="本机渲染模式（仅本机预览）"
                  value={cfg.localRenderMode}
                  onChange={(v) => setCfg({ ...cfg, localRenderMode: v })}
                  options={[
                    ["auto", "自动"],
                    ["low", "低负载"],
                    ["static", "静态"]
                  ]}
                />
              </div>

              <div className="ts-filter-row">
                <div className="ts-search-pill">
                  <Search size={14} aria-hidden="true" />
                  <input
                    type="search"
                    value={sceneQuery}
                    onChange={(e) => setSceneQuery(e.target.value)}
                    placeholder="搜索动画名称或氛围（如：雨滴、初雪、落叶、冰原、云海）..."
                    aria-label="搜索背景动画"
                  />
                </div>
                <div className="ts-seg-wrap">
                  {ALL_26_SCENE_CATEGORIES.map((c) => (
                    <button
                      key={c.id}
                      type="button"
                      onClick={() => setSceneCat(c.id)}
                      className={`ts-seg-btn ${sceneCat === c.id ? "active" : ""}`}
                    >
                      {c.label}
                    </button>
                  ))}
                </div>
              </div>

              <div className="ts-26-grid">
                {filteredScenes.map((sh) => {
                  const active = effectiveSceneId === sh.id && cfg.ambientScene !== "none";
                  return (
                    <button
                      key={sh.id}
                      type="button"
                      onClick={() => setCfg({ ...cfg, ambientScene: sh.id })}
                      className={`ts-scene-card ${active ? "active" : ""}`}
                    >
                      <div className="ts-scene-top">
                        <span
                          className="ts-scene-orb"
                          style={{
                            background: `linear-gradient(135deg, ${sh.swatch[0]}, ${sh.swatch[1]})`
                          }}
                          aria-hidden="true"
                        />
                        <div className="ts-scene-title-wrap">
                          <strong>{sh.name}</strong>
                          <span className="ts-scene-tag">
                            {sh.is3D ? "3D GLSL" : sh.isShader ? "GLSL" : "MINIMAL"}
                          </span>
                        </div>
                      </div>
                      <p className="ts-scene-vibe">{sh.vibe}</p>
                    </button>
                  );
                })}
              </div>
            </div>
          </>
        ) : null}
      </div>

      {/* Right: macOS Liquid Glass Live Specimen Window */}
      <div className="ts-preview-col">
        <div className="macos-window-card">
          <div className="macos-titlebar">
            <span className="live-signal-dot" aria-hidden="true" />
            <div className="macos-title-meta">
              <strong>{cfg.name}</strong>
              <span>
                {activeSceneMeta ? activeSceneMeta.name : art ? baseTheme.name : "纯净画布"} · {effectiveLayoutMode}
              </span>
            </div>
            <div className="ts-preview-toggles">
              <button className={workbenchOpen?'icon-pill-btn active':'icon-pill-btn'} aria-label="切换实时工作台" aria-pressed={workbenchOpen} onClick={()=>toggleWorkbench(!workbenchOpen)}><PanelRight size={14}/></button>
              {activeShaderSrc || art ? (
                <button
                  type="button"
                  className={`icon-pill-btn ${previewLive ? "active" : ""}`}
                  onClick={() => setPreviewLive((v) => !v)}
                  aria-label={previewLive ? "切换为静态帧" : "开启动态预览"}
                  aria-pressed={previewLive}
                  title={previewLive ? "暂停动画（省电/流畅）" : "开启动态着色器"}
                >
                  {previewLive ? <Pause size={13} /> : <Play size={13} />}
                </button>
              ) : null}
              <button
                type="button"
                className={`icon-pill-btn ${previewPolarity === "light" ? "active" : ""}`}
                onClick={() => setPreviewPolarity("light")}
                aria-label="亮色预览"
              >
                <Sun size={14} />
              </button>
              <button
                type="button"
                className={`icon-pill-btn ${previewPolarity === "dark" ? "active" : ""}`}
                onClick={() => setPreviewPolarity("dark")}
                aria-label="暗色预览"
              >
                <Moon size={14} />
              </button>
              <button
                type="button"
                className={`icon-pill-btn ${previewViewport === "desktop" ? "active" : ""}`}
                onClick={() => setPreviewViewport("desktop")}
                aria-label="桌面端视口"
                aria-pressed={previewViewport === "desktop"}
              >
                <Monitor size={14} />
              </button>
              <button
                type="button"
                className={`icon-pill-btn ${previewViewport === "mobile" ? "active" : ""}`}
                onClick={() => setPreviewViewport("mobile")}
                aria-label="手机端视口"
                aria-pressed={previewViewport === "mobile"}
              >
                <Smartphone size={14} />
              </button>
            </div>
          </div>

          <PreviewViewport device={previewViewport} className="ts-preview-well">
          <div
            className={`ts-stage-viewport ${previewViewport === "mobile" ? "is-mobile" : ""}`}
            style={{
              ...({ '--sim-surface':activeSurface, '--sim-ink':activeInk,'--sim-bg':activeBg, '--sim-muted':activeInk, '--sim-border':'#8883','--sim-surface-2':'#8882','--sim-accent':cfg.accent,'--sim-accent-ink':'white','--wallpaper-alpha':OPACITY_MAP[cfg.canvasBgMediaOpacity], '--wallpaper-blur':BLUR_MAP[cfg.canvasBgMediaBlur]+'px','--wallpaper-fit':cfg.canvasBgMediaFit } as React.CSSProperties),
              backgroundColor: activeBg,
              color: activeInk,
              borderRadius: `${Math.min(20, cfg.radiusPx + 4)}px`
            }}
          >
            {/* Wallpaper Layer (Image / GIF / Video) */}
            {cfg.canvasBgMedia !== "none" && cfg.canvasBgMedia !== "theme-auto" ? (
              art ? (
                <Illustration file={art} dark={previewPolarity === "dark"}
                  live={previewLive && cfg.localRenderMode === "auto"} className="ts-bg-image" />
              ) : isVideoWallpaper ? (
                <video
                  src={cfg.canvasBgMedia}
                  autoPlay={cfg.localRenderMode !== "static" && previewLive}
                  loop
                  muted
                  playsInline
                  className="ts-bg-video"
                  style={{
                    objectFit: cfg.canvasBgMediaFit === "contain" ? "contain" : "cover",
                    opacity: OPACITY_MAP[cfg.canvasBgMediaOpacity],
                    filter:
                      cfg.canvasBgMediaBlur !== "none"
                        ? `blur(${BLUR_MAP[cfg.canvasBgMediaBlur]}px)`
                        : "none"
                  }}
                />
              ) : (
                <div
                  className="ts-bg-image"
                  style={{
                    backgroundImage: `url(${cfg.canvasBgMedia})`,
                    backgroundSize:
                      cfg.canvasBgMediaFit === "tile"
                        ? "220px"
                        : cfg.canvasBgMediaFit,
                    backgroundRepeat: cfg.canvasBgMediaFit === "tile" ? "repeat" : "no-repeat",
                    opacity: OPACITY_MAP[cfg.canvasBgMediaOpacity],
                    filter:
                      cfg.canvasBgMediaBlur !== "none"
                        ? `blur(${BLUR_MAP[cfg.canvasBgMediaBlur]}px)`
                        : "none"
                  }}
                />
              )
            ) : null}

            {/* Live WebGL 26-Scene Shader Layer (overlays cleanly with wallpaper!) */}
            {activeShaderSrc ? (
              <SpecimenShaderCanvas
                glslSource={activeShaderSrc}
                isDark={previewPolarity === "dark"}
                forceLive={previewLive}
                lowPower={cfg.localRenderMode === "low"}
                className={`ts-bg-shader intensity-${cfg.sceneIntensity}`}
              />
            ) : null}

            {/* Mock Codex Omni Live Shell */}
            <div className={`ts-mock-shell layout-${effectiveLayoutMode}`}>
              {effectiveLayoutMode !== "zen-focus" &&
              effectiveLayoutMode !== "topbar" && effectiveLayoutMode !== "dock" &&
              previewViewport === "desktop" ? (
                <aside
                  className="ts-mock-sidebar"
                  style={{
                    background:
                      cfg.sidebarBg !== "theme-auto" && cfg.sidebarBg !== "studio-default"
                        ? cfg.sidebarBg
                        : cfg.sidebarSurface === "solid"
                          ? activeSurface
                          : glassSurface,
                    borderRadius: `${cfg.radiusPx}px`,
                    order: effectiveLayoutMode === "right-rail" ? 2 : 0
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
                    background:
                      cfg.headerBg !== "theme-auto" && cfg.headerBg !== "studio-default"
                        ? cfg.headerBg
                        : glassSurface,
                    borderRadius: `${cfg.radiusPx}px`
                  }}
                >
                  <span className="ts-mock-crumb">
                    {baseTheme.name} · 对话
                  </span>
                  <div className="ts-mock-header-pills">
                    {cfg.headerWidgets["host-metrics"] ? (
                      <span className="ts-mock-pill-soft">
                        <Cpu size={10} /> 12%
                      </span>
                    ) : null}
                    {cfg.headerWidgets["live-pulse"] ? (
                      <span className="ts-mock-pill" style={{ background: cfg.accent, color: "#fff" }}>
                        LIVE
                      </span>
                    ) : null}
                  </div>
                </header>

                <div className="ts-mock-chat"><PreviewConversation title="调整工作台布局" /></div>
                <div className="ts-composer" style={{'--sim-surface': cfg.composerBg.startsWith('#')?cfg.composerBg:activeSurface,'--composer-radius':cfg.composerStyle==='sharp'?'4px':cfg.radiusPx+'px'} as React.CSSProperties}><PreviewComposer/></div>
              </div>
              {workbenchOpen && <aside className="ts-workbench" style={{'--sim-surface':cfg.workbenchBg.startsWith('#')?cfg.workbenchBg:activeSurface} as React.CSSProperties}><WorkbenchPreview title="调整工作台布局" onClose={()=>toggleWorkbench(false)}/></aside>}
            </div>
          </div>
          </PreviewViewport>

          <div className="ts-summary-pills">
            <span>基底：{baseTheme.name}</span>
            <span>动效：{activeSceneMeta?.name ?? "无"}</span>
            <span>壳层：{effectiveLayoutMode}</span>
            <span>
              顶栏组件：{Object.values(cfg.headerWidgets).filter(Boolean).length}/7
            </span>
          </div>

          <div className="ts-action-bar">
            <button
              type="button"
              disabled={publishing || !draft}
              onClick={() => void handlePublish()}
              className="btn-macos-primary"
            >
              <Rocket size={16} />
              <span>{publishing ? "正在打包发布..." : "发布到市场"}</span>
            </button>
            <button
              type="button"
              disabled={!draft}
              onClick={() => draft &&
                void onOpenInIde({
                  manifest: draft.manifest,
                  clientTsx: draft.clientTsx,
                  shaderGlsl: draft.shaderGlsl,
                  styleCss: draft.styleCss
                })
              }
              className="btn-glass-soft"
            >
              <Code2 size={16} />
              <span>在创作台编辑</span>
            </button>
          </div>
        </div>
      </div>
    </section>
  );
}
