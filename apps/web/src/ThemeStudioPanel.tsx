import {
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
  Sun
} from "lucide-react";
import React, { useMemo, useState } from "react";
import { BUILTIN_SPECIMEN_SHADERS, SpecimenShaderCanvas } from "./SpecimenStage";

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
  // Layout & Surface (1:1 with codex-omni layout engine)
  layoutMode: "left-rail" | "topbar" | "dock" | "zen-focus" | "command-split";
  sidebarSurface: "glass" | "flat" | "tinted";
  headerSurface: "flat" | "glass";
  composerStyle: "floating" | "docked" | "minimal";
  execRailStyle: "soft-chip" | "timeline" | "compact";
  chatWidth: "narrow" | "standard" | "wide";
  // Background / Shader
  bgKind: "shader" | "image" | "none";
  shaderPreset: "glacier" | "hellfire" | "cybergrid" | "kyoto";
  customBgImageUrl: string;
  sceneIntensity: "subtle" | "balanced" | "vivid";
}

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
      description: "极地冰川 3D 着色器搭配高通透玻璃侧栏与悬浮指令台，亮/暗双极性自适配。",
      accent: "#0ea5e9",
      lightBg: "#eef5fb",
      lightSurface: "#ffffff",
      lightInk: "#0c1929",
      darkBg: "#06111e",
      darkSurface: "#0d1c2e",
      darkInk: "#eaf4ff",
      radiusPx: 14,
      layoutMode: "left-rail",
      sidebarSurface: "glass",
      headerSurface: "glass",
      composerStyle: "floating",
      execRailStyle: "soft-chip",
      chatWidth: "standard",
      bgKind: "shader",
      shaderPreset: "glacier",
      customBgImageUrl: "",
      sceneIntensity: "vivid"
    }
  },
  {
    label: "恶灵烈焰 3D",
    tag: "CINEMA VFX",
    config: {
      id: "theme.hellfire-ember-3d",
      name: "恶灵烈焰 · 熔岩黑曜电影主题",
      enName: "Hellfire Rider 3D",
      author: "Omni Theme Studio",
      version: "1.4.0",
      description: "黑曜石暗夜基底叠加体积黑体烈焰着色器与高对比熔岩橙高亮。",
      accent: "#f97316",
      lightBg: "#faf4f0",
      lightSurface: "#ffffff",
      lightInk: "#1c1310",
      darkBg: "#120907",
      darkSurface: "#1e110d",
      darkInk: "#fff4ec",
      radiusPx: 12,
      layoutMode: "command-split",
      sidebarSurface: "glass",
      headerSurface: "flat",
      composerStyle: "floating",
      execRailStyle: "timeline",
      chatWidth: "wide",
      bgKind: "shader",
      shaderPreset: "hellfire",
      customBgImageUrl: "",
      sceneIntensity: "vivid"
    }
  },
  {
    label: "赛博视界 3D",
    tag: "NEON GRID",
    config: {
      id: "theme.cyber-horizon-3d",
      name: "赛博视界 · 无限反射地平线",
      enName: "Cyber Horizon 3D",
      author: "Omni Theme Studio",
      version: "1.2.0",
      description: "透视激光地平线 + 顶部导航壳层 + 悬浮 Dock，适合高密度工程指挥台。",
      accent: "#3b82f6",
      lightBg: "#f1f5fe",
      lightSurface: "#ffffff",
      lightInk: "#0f172a",
      darkBg: "#070c1a",
      darkSurface: "#10182b",
      darkInk: "#e6f0ff",
      radiusPx: 10,
      layoutMode: "topbar",
      sidebarSurface: "glass",
      headerSurface: "glass",
      composerStyle: "docked",
      execRailStyle: "compact",
      chatWidth: "wide",
      bgKind: "shader",
      shaderPreset: "cybergrid",
      customBgImageUrl: "",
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
      description: "灵感源自和纸印刷与朱印色点缀，极简无干扰专注阅读排版。",
      accent: "#c23b2b",
      lightBg: "#f5f2eb",
      lightSurface: "#fdfcf9",
      lightInk: "#1c1917",
      darkBg: "#161413",
      darkSurface: "#211e1c",
      darkInk: "#f3efe8",
      radiusPx: 6,
      layoutMode: "zen-focus",
      sidebarSurface: "flat",
      headerSurface: "flat",
      composerStyle: "minimal",
      execRailStyle: "timeline",
      chatWidth: "narrow",
      bgKind: "shader",
      shaderPreset: "kyoto",
      customBgImageUrl: "",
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
      layoutMode: "left-rail",
      sidebarSurface: "flat",
      headerSurface: "flat",
      composerStyle: "docked",
      execRailStyle: "compact",
      chatWidth: "standard",
      bgKind: "none",
      shaderPreset: "glacier",
      customBgImageUrl: "",
      sceneIntensity: "subtle"
    }
  }
];

function buildThemeArtifacts(cfg: ThemeBuilderConfig): {
  manifest: OmniPluginManifest;
  styleCss: string;
  shaderGlsl: string;
  clientTsx: string;
} {
  const shaderGlsl = cfg.bgKind === "shader" ? BUILTIN_SPECIMEN_SHADERS[cfg.shaderPreset] ?? "" : "";
  const shaderId = `${cfg.id.replace(/[^a-z0-9-]/gi, "-")}-shader`;

  const bgImageRule =
    cfg.bgKind === "image" && cfg.customBgImageUrl.trim()
      ? `\nbody::before {\n  content: "";\n  position: fixed;\n  inset: 0;\n  z-index: -1;\n  background-image: url(${JSON.stringify(cfg.customBgImageUrl.trim())});\n  background-size: cover;\n  background-position: center;\n  opacity: ${cfg.sceneIntensity === "vivid" ? "0.38" : cfg.sceneIntensity === "balanced" ? "0.24" : "0.14"};\n  pointer-events: none;\n}\n`
      : "";

  const styleCss = `:root {
  --live-accent: ${cfg.accent};
  --radius: ${cfg.radiusPx}px;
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
      headerSurface: root.dataset.uiHeaderSurface,
      composerStyle: root.dataset.uiComposerStyle,
      execRail: root.dataset.uiExecRail,
      chatWidth: root.dataset.uiChatWidth,
      sceneIntensity: root.dataset.uiSceneIntensity
    };

    root.dataset.uiLayout = ${JSON.stringify(cfg.layoutMode)};
    root.dataset.uiSidebarSurface = ${JSON.stringify(cfg.sidebarSurface)};
    root.dataset.uiHeaderSurface = ${JSON.stringify(cfg.headerSurface)};
    root.dataset.uiComposerStyle = ${JSON.stringify(cfg.composerStyle)};
    root.dataset.uiExecRail = ${JSON.stringify(cfg.execRailStyle)};
    root.dataset.uiChatWidth = ${JSON.stringify(cfg.chatWidth)};
    root.dataset.uiSceneIntensity = ${JSON.stringify(cfg.sceneIntensity)};

    ctx.onDispose(() => {
      if (prevAttrs.layout !== undefined) root.dataset.uiLayout = prevAttrs.layout;
      if (prevAttrs.sidebarSurface !== undefined) root.dataset.uiSidebarSurface = prevAttrs.sidebarSurface;
      if (prevAttrs.headerSurface !== undefined) root.dataset.uiHeaderSurface = prevAttrs.headerSurface;
      if (prevAttrs.composerStyle !== undefined) root.dataset.uiComposerStyle = prevAttrs.composerStyle;
      if (prevAttrs.execRail !== undefined) root.dataset.uiExecRail = prevAttrs.execRail;
      if (prevAttrs.chatWidth !== undefined) root.dataset.uiChatWidth = prevAttrs.chatWidth;
      if (prevAttrs.sceneIntensity !== undefined) root.dataset.uiSceneIntensity = prevAttrs.sceneIntensity;
    });
  }
});
`;

  const manifest: OmniPluginManifest = OmniPluginManifestSchema.parse({
    schemaVersion: 3,
    id: cfg.id,
    name: cfg.name,
    enName: cfg.enName,
    version: cfg.version,
    author: cfg.author,
    description: cfg.description,
    kind: "theme",
    category: "theme-shader",
    tags: ["theme", cfg.layoutMode, cfg.bgKind === "shader" ? "webgl-3d" : "minimal"],
    activationEvents: ["onStartup"],
    engines: { codexOmni: ">=0.2.0" },
    permissions: ["ui:theme"],
    requires: [],
    overrides: [],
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
          id: cfg.id,
          name: cfg.name,
          enName: cfg.enName,
          category: cfg.bgKind === "shader" ? "scifi" : "minimal",
          layoutMode: cfg.layoutMode,
          defaultScene: cfg.bgKind === "shader" ? shaderId : undefined,
          swatches: [cfg.lightBg, cfg.accent, cfg.darkBg]
        }
      ],
      shaders:
        cfg.bgKind === "shader"
          ? [
              {
                id: shaderId,
                name: cfg.name,
                enName: cfg.enName,
                category: "scifi",
                vibe: cfg.description,
                swatch: [cfg.darkBg, cfg.accent],
                is3D: true,
                includeCommon: true,
                fragmentShader: shaderGlsl
              }
            ]
          : [],
      aiTools: [],
      configuration: []
    },
    compatibility: {
      desktop: true,
      mobile: true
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

  const artifacts = useMemo(() => buildThemeArtifacts(cfg), [cfg]);

  const activeBg = previewPolarity === "dark" ? cfg.darkBg : cfg.lightBg;
  const activeSurface = previewPolarity === "dark" ? cfg.darkSurface : cfg.lightSurface;
  const activeInk = previewPolarity === "dark" ? cfg.darkInk : cfg.lightInk;
  const surfaceAlpha =
    cfg.sidebarSurface === "glass"
      ? previewPolarity === "dark"
        ? "rgba(15, 20, 30, 0.72)"
        : "rgba(255, 255, 255, 0.76)"
      : activeSurface;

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

  return (
    <section className="theme-studio-grid" aria-label="可视化主题与外观工坊">
      {/* Left: Visual Controls */}
      <div className="ts-controls-col">
        <div className="ts-panel-block">
          <div className="ts-block-head">
            <span className="specimen-index">01 / PRESET MATRIX</span>
            <h2>从 Codex Omni 预设快速起稿</h2>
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
            <span className="specimen-index">02 / IDENTITY &amp; TOKENS</span>
            <h3>主题标识与双极性配色</h3>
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
        </div>

        <div className="ts-panel-block">
          <div className="ts-block-head">
            <span className="specimen-index">03 / SHELL &amp; SURFACE</span>
            <h3>工作台壳层布局与材质（原主题中心全套设置）</h3>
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

          <div className="ts-choice-group">
            <div className="ts-choice-label">
              <Sparkles size={14} aria-hidden="true" /> 动态背景与 3D WebGL 着色器
            </div>
            <div className="ts-seg-wrap">
              {(
                [
                  ["shader", "真 3D WebGL 着色器"],
                  ["image", "自定义背景图片"],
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
              <div className="ts-seg-wrap" style={{ marginTop: 8 }}>
                {(
                  [
                    ["glacier", "冰原行者 3D"],
                    ["hellfire", "恶灵烈焰 3D"],
                    ["cybergrid", "赛博地平线 3D"],
                    ["kyoto", "京都和纸光晕"]
                  ] as const
                ).map(([val, label]) => (
                  <button
                    key={val}
                    type="button"
                    onClick={() => setCfg({ ...cfg, shaderPreset: val })}
                    className={`ts-seg-btn ${cfg.shaderPreset === val ? "active" : ""}`}
                  >
                    {label}
                  </button>
                ))}
              </div>
            ) : null}

            {cfg.bgKind === "image" ? (
              <label className="ts-field" style={{ marginTop: 8 }}>
                <span>
                  <ImageIcon size={13} style={{ display: "inline", verticalAlign: "-2px" }} /> 背景图
                  URL (HTTPS)
                </span>
                <input
                  type="url"
                  value={cfg.customBgImageUrl}
                  onChange={(e) => setCfg({ ...cfg, customBgImageUrl: e.target.value })}
                  placeholder="https://images.unsplash.com/..."
                />
              </label>
            ) : null}
          </div>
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
              borderRadius: `${Math.min(18, cfg.radiusPx + 4)}px`
            }}
          >
            {cfg.bgKind === "shader" ? (
              <SpecimenShaderCanvas
                glslSource={BUILTIN_SPECIMEN_SHADERS[cfg.shaderPreset]}
                isDark={previewPolarity === "dark"}
                className={`ts-bg-shader intensity-${cfg.sceneIntensity}`}
              />
            ) : null}
            {cfg.bgKind === "image" && cfg.customBgImageUrl.trim() ? (
              <div
                className={`ts-bg-image intensity-${cfg.sceneIntensity}`}
                style={{ backgroundImage: `url(${cfg.customBgImageUrl.trim()})` }}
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
                  <span className="ts-mock-crumb">codex-omni / {cfg.layoutMode}</span>
                  <span className="ts-mock-pill" style={{ background: cfg.accent, color: "#fff" }}>
                    LIVE
                  </span>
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
                    将所有视觉主题与布局参数打包为标准 .omni-pkg 插件热加载生效
                  </div>
                  <div className="ts-mock-ai-block">
                    <div className="ts-mock-rail" style={{ borderLeftColor: cfg.accent }}>
                      <span>已编译双极性 CSS 令牌 + WebGL 着色器 · 0ms 无刷新切换</span>
                    </div>
                    <p>
                      当前预览模式：<strong>{cfg.layoutMode}</strong> · 材质{" "}
                      <strong>{cfg.sidebarSurface}</strong> · 输入台{" "}
                      <strong>{cfg.composerStyle}</strong>。导出后在 Codex Omni 设置中一键应用。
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
