import autoAnimate from "@formkit/auto-animate";
import { catalog, type Order } from './catalog';
import {
  type OmniMarketplacePackageSummary,
  type OmniPluginManifest
} from "@codex-omni/plugin-sdk";
import { OFFICIAL_3D_SHADERS_CATALOG } from "@codex-omni/plugin-sdk/studio";
import {
  AlertTriangle,
  ArrowUpRight,
  BookOpen,
  Code2,
  Cpu,
  Download,
  FlaskConical,
  GitFork,
  History, Home, ChevronRight,
  Layers,
  LayoutGrid,
  Lock,
  Moon,
  Palette,
  Pause,
  PawPrint,
  Play,
  Plus,
  Rocket,
  RotateCcw,
  Search,
  Send,
  ShieldCheck,
  Sliders,
  Sparkles,
  Sun,
  Terminal,
  Timer,
  Trash2,
  Upload,
  User,
  X
} from "lucide-react";
import React, { useCallback, useEffect, useMemo, useRef, useState } from "react";
import {
  AdminRbacModal,
  AuthModal,
  ROLE_LABELS,
  type AuthStatusDto,
  type AuthUserDto
} from "./AuthPanel";
import { CodeEditor } from "./CodeEditor";
import { useReducedMotion, BUILTIN_SPECIMEN_SHADERS, defaultLiveAnimation, Illustration, illustrationSrc, packageAssetFile, packageCover, SpecimenShaderCanvas } from "./SpecimenStage";
import { ThemeShowcase } from "./ThemeShowcase";
import { ThemeShowcasePlaceholder } from "./ThemeShowcasePlaceholder";

const ThemeStudioPanel = React.lazy(() =>
  import("./ThemeStudioPanel").then(({ ThemeStudioPanel }) => ({ default: ThemeStudioPanel }))
);
const LiveKernelSimulator = React.lazy(() =>
  import("./LiveKernelSimulator").then(({ LiveKernelSimulator }) => ({ default: LiveKernelSimulator }))
);

type MainNavTab = "home" | "marketplace" | "themes" | "studio" | "spec";
type MobileIdePane = "workspaces" | "editor" | "preview";
type Polarity = "light" | "dark";

interface SecurityWarningDto {
  scope: "client" | "server";
  pattern: string;
  label: string;
}

interface MarketplacePackageDto extends OmniMarketplacePackageSummary {
  publishedAt?: string;
  ownerUserId?: string | null;
  ownerUsername?: string | null;
  isOfficial?: boolean;
}

interface WorkspaceDto {
  id: string;
  name: string;
  manifest: OmniPluginManifest;
  clientTsx: string;
  serverTs: string;
  shaderGlsl: string;
  styleCss: string;
  ownerUserId?: string | null;
  ownerUsername?: string | null;
  isOfficial?: boolean;
  updatedAt: string;
}

interface PackageVersionDto {
  packageId: string;
  version: string;
  sha256: string;
  createdAt: string;
  downloadUrl: string;
}

const WORKSPACE_TEMPLATES = [
  {
    id: "sidebar-override",
    tag: "UI REGION",
    label: "Arc 空间侧边栏整块替换",
    desc: "接管 shell.sidebar，演示如何读取工程与会话服务并重塑主导航"
  },
  {
    id: "statusbar-fullstack",
    tag: "FULL-STACK",
    label: "全栈 GPU 状态栏 + RPC 探针",
    desc: "前后端同构：服务端动态挂载 RPC 路由，前端向底部状态栏注入实时胶囊"
  },
  {
    id: "workbench-tab",
    tag: "WORKBENCH",
    label: "右侧工作台面板 + 输入框增强",
    desc: "新增右侧工作台主视图，并以洋葱模式包装底部输入框快捷芯片"
  },
  {
    id: "theme-3d-shader",
    tag: "3D GLSL",
    label: "冰原行者 · 六轮探测车",
    desc: "雪道动态壁纸，支持沿路巡航、手动驾驶与 LiDAR 扫描"
  },
  {
    id: "megacity-3d-theme",
    tag: "2049 3D",
    label: "赛博深城 2049 · 摩天峡谷主题",
    desc: "3D 摩天楼群与探照灯着色器，默认顶栏壳层布局"
  },
  {
    id: "alpine-3d-theme",
    tag: "NATURE 3D",
    label: "雪峰云海 · 高原圣殿 视觉主题",
    desc: "高海拔 3D 雪峰与云海自然着色器，亮色通透友好"
  },
  {
    id: "kyoto-minimal-theme",
    tag: "MINIMAL",
    label: "京都纸本 · 极简零动效主题",
    desc: "极速省电无 WebGL，专注无界排版与和纸印刷色彩"
  }
];

const MARKET_CATEGORIES = [
  { id: "all", label: "全部" },
  { id: "theme-shader", label: "视觉主题" },
  { id: "layout-sidebar", label: "侧栏壳层" },
  { id: "statusbar-widget", label: "状态栏" },
  { id: "workbench-tool", label: "工作台" },
  { id: "ai-agent", label: "AI 扩展" }
];

const CATEGORY_LABELS: Record<string, string> = {
  "theme-shader": "视觉主题",
  "layout-sidebar": "侧栏壳层",
  "statusbar-widget": "状态栏",
  "workbench-tool": "工作台",
  "ai-agent": "AI 扩展"
};

function moveCardLight(event: React.PointerEvent<HTMLButtonElement>) {
  if (event.pointerType !== "mouse" || window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;
  const card = event.currentTarget;
  const rect = card.getBoundingClientRect();
  const x = Math.max(0, Math.min(1, (event.clientX - rect.left) / rect.width));
  const y = Math.max(0, Math.min(1, (event.clientY - rect.top) / rect.height));
  card.style.setProperty("--card-x", `${x * 100}%`);
  card.style.setProperty("--card-y", `${y * 100}%`);
  card.style.setProperty("--card-rotate-x", `${(0.5 - y) * 4}deg`);
  card.style.setProperty("--card-rotate-y", `${(x - 0.5) * 4}deg`);
}

function resetCardLight(event: React.PointerEvent<HTMLButtonElement>) {
  event.currentTarget.style.setProperty("--card-rotate-x", "0deg");
  event.currentTarget.style.setProperty("--card-rotate-y", "0deg");
}

const REGION_SNIPPETS: Record<string, { label: string; code: string }> = {
  "shell.sidebar": {
    label: "整块替换左侧边栏 (shell.sidebar)",
    code: `ctx.ui.replaceRegion("shell.sidebar", () => (\n  <aside style={{ padding: 14, display: "flex", flexDirection: "column", gap: 8 }}>\n    <strong style={{ fontSize: 12, letterSpacing: "0.08em" }}>CUSTOM SIDEBAR</strong>\n    <div style={{ fontSize: 12, opacity: 0.72 }}>已由当前插件接管左侧边栏区域</div>\n  </aside>\n), { priority: 120 });`
  },
  "shell.statusbar": {
    label: "往底部状态栏注入挂件 (shell.statusbar)",
    code: `ctx.ui.registerStatusbarItem({\n  id: "custom-status-pill",\n  alignment: "right",\n  priority: 110,\n  component: () => (\n    <span style={{ padding: "1px 8px", borderRadius: 999, border: "1px solid currentColor", fontSize: 11 }}>\n      LIVE · 自定义指标\n    </span>\n  )\n});`
  },
  "shell.composer": {
    label: "包装增强底部输入框 (shell.composer)",
    code: `ctx.ui.wrapRegion("shell.composer", (Inner) => (props) => (\n  <div style={{ display: "flex", flexDirection: "column", gap: 6 }}>\n    <div style={{ fontSize: 11, opacity: 0.75, padding: "2px 6px" }}>快捷指令条 · /review · /test · /deploy</div>\n    <Inner {...props} />\n  </div>\n));`
  },
  "shell.workbench": {
    label: "新增右侧工作台业务视图 (workbench.right)",
    code: `ctx.ui.registerView({\n  id: "custom-panel",\n  container: "workbench.right",\n  title: "自定义面板",\n  component: () => <div style={{ padding: 14, fontSize: 12 }}>实时挂载的右侧工作台自定义业务面板</div>\n});`
  }
};

function injectSnippetIntoActivate(source: string, label: string, snippetCode: string): string {
  const indented = snippetCode
    .split("\n")
    .map((line) => `    ${line}`)
    .join("\n");
  const block = `\n    // --- ${label} ---\n${indented}\n`;

  const closingMatch = source.match(/\n(\s*\}\s*\n\s*\}\s*\)\s*;?\s*)$/);
  if (closingMatch && closingMatch.index !== undefined) {
    const insertAt = closingMatch.index;
    return `${source.slice(0, insertAt)}${block}${source.slice(insertAt)}`;
  }

  const activateIdx = source.indexOf("activate(");
  if (activateIdx >= 0) {
    const lastBrace = source.lastIndexOf("}");
    const prevBrace = lastBrace > 0 ? source.lastIndexOf("}", lastBrace - 1) : -1;
    if (prevBrace > activateIdx) {
      return `${source.slice(0, prevBrace)}${block}  ${source.slice(prevBrace)}`;
    }
  }

  return `import React from "react";\nimport { defineClientPlugin } from "@codex-omni/plugin-sdk";\n\nexport default defineClientPlugin({\n  activate(ctx) {${block}  }\n});\n`;
}

const toRelativeUrl = (url: string): string => {
  if (!url) return "#";
  if (url.startsWith("http://") || url.startsWith("https://") || url.startsWith("./")) return url;
  return url.startsWith("/") ? `.${url}` : `./${url}`;
};

function readInitialPolarity(): Polarity {
  try {
    const saved = localStorage.getItem("omni-studio-theme");
    return saved === "dark" ? "dark" : "light";
  } catch {
    return "light";
  }
}

function resolvePackageShader(pkg: OmniMarketplacePackageSummary): string {
  const inline = pkg.manifest.contributes.shaders?.[0]?.fragmentShader?.trim();
  if (inline && inline.length > 260) return inline;
  if (pkg.id.includes("kyoto") || (pkg.kind === "theme" && pkg.manifest.contributes.shaders.length === 0)) {
    return BUILTIN_SPECIMEN_SHADERS.kyoto;
  }
  if (pkg.category === "theme-shader" || pkg.kind === "theme") {
    return BUILTIN_SPECIMEN_SHADERS.glacier;
  }
  if (pkg.category === "statusbar-widget" || pkg.kind === "fullstack") {
    return BUILTIN_SPECIMEN_SHADERS.cybergrid;
  }
  if (pkg.category === "layout-sidebar" || pkg.kind === "ui-region") {
    return BUILTIN_SPECIMEN_SHADERS.kyoto;
  }
  return BUILTIN_SPECIMEN_SHADERS.glacier;
}

function PackageArtPreview({
  pkg,
  isDark,
  highRes = false,
  forceLive
}: {
  pkg: OmniMarketplacePackageSummary;
  isDark: boolean;
  highRes?: boolean;
  forceLive?: boolean | undefined;
}) {
  const cover = packageCover(pkg.manifest.marketplace);
  const [brokenCover, setBrokenCover] = useState("");
  const coverKey = [pkg.id, pkg.version, pkg.sha256, cover].join(":");
  if (cover && brokenCover !== coverKey) {
    return <img className="specimen-gl-canvas" loading="lazy" decoding="async" alt=""
      src={illustrationSrc(cover, isDark, false, pkg)} onError={() => setBrokenCover(coverKey)} />;
  }

  const art = packageAssetFile(pkg.manifest.contributes.themes[0]?.layoutConfig?.canvasBgMedia);
  if (art) {
    return (
      <Illustration
        file={art}
        packageRef={{ id: pkg.id, version: pkg.version, sha256: pkg.sha256 }}
        live={Boolean(highRes && forceLive)}
        dark={isDark}
      />
    );
  }
  // Real 3D WebGL Shader Themes (grid cards use instant cached baked posters for 60fps scrolling)
  if ((pkg.kind === "theme" || pkg.category === "theme-shader") && pkg.manifest.contributes.shaders.length > 0) {
    return (
      <SpecimenShaderCanvas
        glslSource={resolvePackageShader(pkg)}
        isDark={isDark}
        trackPointer={highRes}
        highRes={highRes}
        staticMode={!highRes}
        forceLive={forceLive}
      />
    );
  }

  // Official / Custom Theme Package Preview (renders true layoutMode topology & theme palette)
  if (pkg.kind === "theme") {
    const t = pkg.manifest.contributes.themes[0];
    if (t && !pkg.id.includes("kyoto-editorial-suite")) {
      const mode = t.layoutMode ?? "left-rail";
      const headerRow = (
        <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between", gap: "6px" }}>
          <span
            style={{
              fontSize: "12px",
              fontWeight: 700,
              color: t.preview.text,
              whiteSpace: "nowrap",
              overflow: "hidden",
              textOverflow: "ellipsis"
            }}
          >
            {t.name}
          </span>
          <span
            style={{
              fontSize: "9.5px",
              fontWeight: 700,
              padding: "2px 7px",
              borderRadius: "999px",
              background: t.preview.accentSoft,
              color: t.preview.accent,
              whiteSpace: "nowrap",
              flexShrink: 0
            }}
          >
            {t.badge ?? mode}
          </span>
        </div>
      );
      const sidebarBlock = (
        <div
          style={{
            width: mode === "command-split" ? "24%" : "28%",
            borderRadius: mode === "command-split" ? "6px" : "10px",
            background: t.preview.sidebar,
            border: `1px solid ${t.preview.border}`,
            padding: "8px",
            display: "flex",
            flexDirection: "column",
            gap: "6px",
            flexShrink: 0
          }}
        >
          <span style={{ height: "7px", width: "70%", borderRadius: "999px", background: t.preview.accent }} />
          <span style={{ height: "5px", width: "85%", borderRadius: "999px", background: t.preview.text, opacity: 0.25 }} />
          <span style={{ height: "5px", width: "60%", borderRadius: "999px", background: t.preview.text, opacity: 0.18 }} />
          <span style={{ marginTop: "auto", height: "5px", width: "48%", borderRadius: "999px", background: t.preview.text, opacity: 0.16 }} />
        </div>
      );
      const composerPill = (
        <div
          style={{
            height: "20px",
            borderRadius: mode === "command-split" ? "6px" : "999px",
            border: `1px solid ${t.preview.border}`,
            background: t.preview.accentSoft,
            display: "flex",
            alignItems: "center",
            justifyContent: "flex-end",
            padding: "3px"
          }}
        >
          <span
            style={{
              height: "12px",
              width: "26px",
              borderRadius: mode === "command-split" ? "4px" : "999px",
              background: t.preview.accent
            }}
          />
        </div>
      );
      const mainBlock = (
        <div
          style={{
            flex: 1,
            minWidth: 0,
            display: "flex",
            flexDirection: "column",
            justifyContent: "space-between",
            gap: "8px",
            padding: "2px 4px"
          }}
        >
          {headerRow}
          <div style={{ display: "flex", flexDirection: "column", gap: "5px" }}>
            <span style={{ height: "6px", width: "82%", borderRadius: "999px", background: t.preview.text, opacity: 0.28 }} />
            <span style={{ height: "6px", width: "64%", borderRadius: "999px", background: t.preview.text, opacity: 0.18 }} />
          </div>
          {composerPill}
        </div>
      );

      return (
        <div
          className="mock-art-inner"
          aria-hidden="true"
          style={{
            background: t.preview.canvas,
            padding: "14px",
            display: "flex",
            alignItems: "stretch",
            justifyContent: "center"
          }}
        >
          <div
            style={{
              width: "100%",
              borderRadius: mode === "command-split" ? "8px" : "14px",
              border: `1px solid ${t.preview.border}`,
              background: t.preview.surface,
              display: "flex",
              flexDirection:
                mode === "topbar" || mode === "dock" || mode === "zen-focus" ? "column" : "row",
              gap: "8px",
              padding: "9px",
              overflow: "hidden",
              boxShadow: "0 10px 26px -14px rgba(0,0,0,0.35)"
            }}
          >
            {mode === "right-rail" ? (
              <>
                {mainBlock}
                {sidebarBlock}
              </>
            ) : mode === "topbar" ? (
              <>
                <div
                  style={{
                    height: "24px",
                    borderRadius: "8px",
                    background: t.preview.sidebar,
                    border: `1px solid ${t.preview.border}`,
                    padding: "0 8px",
                    display: "flex",
                    alignItems: "center",
                    justifyContent: "space-between",
                    gap: "6px",
                    flexShrink: 0
                  }}
                >
                  <div style={{ display: "flex", alignItems: "center", gap: "5px" }}>
                    <span style={{ width: "8px", height: "8px", borderRadius: "999px", background: t.preview.accent }} />
                    <span style={{ width: "30px", height: "5px", borderRadius: "999px", background: t.preview.text, opacity: 0.4 }} />
                    <span style={{ width: "22px", height: "5px", borderRadius: "999px", background: t.preview.text, opacity: 0.2 }} />
                  </div>
                  <span style={{ width: "24px", height: "10px", borderRadius: "999px", background: t.preview.accentSoft }} />
                </div>
                {mainBlock}
              </>
            ) : mode === "dock" ? (
              <>
                <div style={{ flex: 1, display: "flex", flexDirection: "column", justifyContent: "space-between", padding: "2px 4px", gap: "6px" }}>
                  {headerRow}
                  <div style={{ display: "flex", flexDirection: "column", gap: "5px", alignItems: "center" }}>
                    <span style={{ height: "6px", width: "68%", borderRadius: "999px", background: t.preview.text, opacity: 0.26 }} />
                    <span style={{ height: "5px", width: "48%", borderRadius: "999px", background: t.preview.text, opacity: 0.16 }} />
                  </div>
                  <div style={{ display: "flex", justifyContent: "center" }}>
                    <div
                      style={{
                        display: "inline-flex",
                        alignItems: "center",
                        gap: "6px",
                        padding: "5px 10px",
                        borderRadius: "999px",
                        background: t.preview.sidebar,
                        border: `1px solid ${t.preview.border}`,
                        boxShadow: "0 6px 16px -6px rgba(0,0,0,0.28)"
                      }}
                    >
                      <span style={{ width: "12px", height: "12px", borderRadius: "999px", background: t.preview.accent }} />
                      <span style={{ width: "10px", height: "10px", borderRadius: "999px", background: t.preview.text, opacity: 0.25 }} />
                      <span style={{ width: "10px", height: "10px", borderRadius: "999px", background: t.preview.text, opacity: 0.2 }} />
                      <span style={{ width: "10px", height: "10px", borderRadius: "999px", background: t.preview.text, opacity: 0.2 }} />
                    </div>
                  </div>
                </div>
              </>
            ) : mode === "zen-focus" ? (
              <div
                style={{
                  flex: 1,
                  display: "flex",
                  flexDirection: "column",
                  alignItems: "center",
                  justifyContent: "space-between",
                  textAlign: "center",
                  padding: "4px 12px",
                  gap: "6px"
                }}
              >
                <span
                  style={{
                    fontSize: "9px",
                    fontWeight: 700,
                    padding: "2px 8px",
                    borderRadius: "999px",
                    background: t.preview.accentSoft,
                    color: t.preview.accent
                  }}
                >
                  {t.badge ?? "ZEN"}
                </span>
                <div style={{ display: "flex", flexDirection: "column", alignItems: "center", gap: "5px", width: "100%" }}>
                  <span style={{ fontSize: "14px", fontWeight: 700, color: t.preview.text, letterSpacing: "0.02em" }}>
                    {t.name}
                  </span>
                  <span style={{ height: "4px", width: "44%", borderRadius: "999px", background: t.preview.accent, opacity: 0.55 }} />
                  <span style={{ height: "4px", width: "62%", borderRadius: "999px", background: t.preview.text, opacity: 0.16 }} />
                </div>
                <div style={{ width: "78%" }}>{composerPill}</div>
              </div>
            ) : mode === "command-split" ? (
              <>
                {sidebarBlock}
                {mainBlock}
                <div
                  style={{
                    width: "24%",
                    borderRadius: "6px",
                    background: t.preview.sidebar,
                    border: `1px solid ${t.preview.border}`,
                    padding: "7px",
                    display: "flex",
                    flexDirection: "column",
                    gap: "5px",
                    flexShrink: 0
                  }}
                >
                  <span style={{ height: "5px", width: "60%", borderRadius: "2px", background: t.preview.accent, opacity: 0.85 }} />
                  <span style={{ height: "4px", width: "90%", borderRadius: "2px", background: t.preview.text, opacity: 0.2 }} />
                  <span style={{ height: "4px", width: "75%", borderRadius: "2px", background: t.preview.text, opacity: 0.16 }} />
                  <span style={{ height: "4px", width: "80%", borderRadius: "2px", background: t.preview.text, opacity: 0.14 }} />
                </div>
              </>
            ) : (
              <>
                {sidebarBlock}
                {mainBlock}
              </>
            )}
          </div>
        </div>
      );
    }
    return (
      <div className="mock-art-inner art-kyoto" aria-hidden="true">
        <div className="kyoto-sheet">
          <div className="kyoto-head">
            <span className="kyoto-eyebrow">KYOTO EDITORIAL</span>
            <span className="kyoto-seal">京</span>
          </div>
          <div className="kyoto-title">京都纸本</div>
          <div className="kyoto-lines">
            <span />
            <span />
            <span />
          </div>
        </div>
      </div>
    );
  }

  if (pkg.id === "official.recent-sessions-pro") {
    return <div className="mock-art-inner art-recent" aria-hidden="true">
      <div>
        <strong><History size={14} />最近对话</strong>
        <span>重构微内核 <small>运行中</small></span>
        <span>设计评审 <small>5 分钟前</small></span>
        <span>发布记录 <small>昨天</small></span>
      </div>
    </div>;
  }

  if (pkg.id === "official.background-tuner") {
    return <div className="mock-art-inner art-tuner" aria-hidden="true">
      <div>
        <strong><Sliders size={13} />背景调光台 <small>浅色</small></strong>
        <div className="tuner-row"><span>透明度</span><small>78%</small></div>
        <div className="tuner-track"><i style={{ width: "78%" }} /></div>
        <div className="tuner-row"><span>明亮度</span><small>105%</small></div>
        <div className="tuner-track"><i style={{ width: "62%" }} /></div>
        <div className="tuner-row"><span>柔焦模糊</span><small>4px</small></div>
        <div className="tuner-track"><i style={{ width: "26%" }} /></div>
      </div>
    </div>;
  }

  // Arc Spaces Sidebar UI Kit Preview
  if (pkg.kind === "ui-region" || pkg.category === "layout-sidebar") {
    return (
      <div className="mock-art-inner art-arc" aria-hidden="true">
        <div className="arc-window">
          <div className="arc-rail">
            <div className="arc-spaces">
              <i style={{ background: "#3b82f6" }} />
              <i style={{ background: "#f59e0b" }} />
              <i style={{ background: "#10b981" }} />
            </div>
            <div className="arc-item is-active">核心重构</div>
            <div className="arc-item">设计评审</div>
            <div className="arc-item">发布记录</div>
          </div>
          <div className="arc-main">
            <div className="arc-chat-bubble">重塑主侧边栏</div>
            <div className="arc-ai-lines">
              <span />
              <span />
              <span />
            </div>
            <div className="arc-composer">
              <span>Ask anything...</span>
              <b />
            </div>
          </div>
        </div>
      </div>
    );
  }

  // GPU Statusbar & Telemetry Preview
  if (pkg.kind === "fullstack" || pkg.category === "statusbar-widget") {
    return (
      <div className="mock-art-inner art-telemetry" aria-hidden="true">
        <div className="tel-top-row">
          <div className="tel-mini-card">
            <span>VRAM</span>
            <strong>18.4 <small>GB</small></strong>
            <div className="tel-track">
              <div className="tel-fill" style={{ width: "76%" }} />
            </div>
          </div>
          <div className="tel-mini-card">
            <span>THROUGHPUT</span>
            <strong>142 <small>tok/s</small></strong>
            <svg className="tel-spark" viewBox="0 0 100 24" preserveAspectRatio="none">
              <path
                d="M0,18 L14,15 L28,17 L42,9 L58,12 L72,5 L86,8 L100,4"
                fill="none"
                stroke="#34d399"
                strokeWidth="2"
                strokeLinecap="round"
                strokeLinejoin="round"
              />
            </svg>
          </div>
        </div>
        <div className="tel-bar-strip">
          <span><i className="tel-dot-ok" />CUDA · 62°C</span>
          <span>RPC 4.1ms</span>
        </div>
      </div>
    );
  }

  // Older packages may have no artwork. Use their own view and command metadata.
  if (pkg.id !== "official.sql-api-workbench") {
    const { commands, views } = pkg.manifest.contributes;
    const Icon = ({
      "official.focus-ritual": Timer,
      "official.prompt-alchemy": FlaskConical,
      "official.code-pet": PawPrint
    })[pkg.id] ?? Layers;
    return <div className="mock-art-inner art-extension" aria-hidden="true">
      <Icon size={32} strokeWidth={1.6} />
      <strong>{views[0]?.title ?? pkg.name}</strong>
      <small>{commands[0]?.slash ?? pkg.tags.slice(0, 2).join(" · ")}</small>
    </div>;
  }

  // SQL & HTTP Workbench Preview
  return (
    <div className="mock-art-inner art-workbench" aria-hidden="true">
      <div className="wb-mini-win">
        <div className="wb-mini-tabs">
          <div className="wb-mini-tab-group">
            <span>文件</span>
            <span className="active">SQL</span>
            <span>HTTP</span>
          </div>
          <span className="wb-ok-pill">200 OK · 4.2ms</span>
        </div>
        <div className="wb-sql-box">
          <b>SELECT</b> id, name, status <b>FROM</b> plugins <b>LIMIT</b> 3;
        </div>
        <div className="wb-mini-rows">
          <div className="wb-mini-row"><strong>#01</strong><span>glacier-3d</span><span>active</span></div>
          <div className="wb-mini-row"><strong>#02</strong><span>arc-sidebar</span><span>active</span></div>
        </div>
      </div>
    </div>
  );
}

export function App() {
  const reducedMotion = useReducedMotion();
  const animateCatalog = useCallback((grid: HTMLDivElement | null) => {
    if (!grid || reducedMotion) return;
    const controller = autoAnimate(grid, { duration: 180, easing: "ease-out" });
    return () => controller.destroy?.();
  }, [reducedMotion]);
  const [polarity, setPolarity] = useState<Polarity>(readInitialPolarity);
  const readPage = (): MainNavTab => {
    const hash = location.hash.slice(1);
    return hash === 'marketplace' || hash === 'studio' || hash === 'themes' || hash === 'spec' ? hash : 'home';
  };
  const [nav, changePage] = useState<MainNavTab>(readPage);
  const setNav = (page: MainNavTab) => { location.hash = page; changePage(page); };
  useEffect(() => {
    const sync = () => changePage(readPage());
    window.addEventListener('hashchange', sync);
    return () => window.removeEventListener('hashchange', sync);
  }, []);
  const [order,setOrder] = useState<Order>('published');
  const [catalogState, setCatalogState] = useState<'loading'|'ready'|'error'>('loading');
  const [themeId, setThemeId] = useState('');
  const [workspaceFilter, setWorkspaceFilter] = useState('');
  const [ideLayout, setIdeLayout] = useState('split');
  const compileRevision = useRef(0);
  const draftRef = useRef<WorkspaceDto | null>(null);
  const [mobileIdePane, setMobileIdePane] = useState<MobileIdePane>("editor");
  const [category, setCategory] = useState("all");
  const [query, setQuery] = useState("");
  const [detailLive, setDetailLive] = useState<boolean>(() => defaultLiveAnimation());
  const [toyShaderIdx, setToyShaderIdx] = useState(0);
  const [toyLive, setToyLive] = useState(false);
  const [toyPointer, setToyPointer] = useState({ x: 0.5, y: 0.5 });
  const [templateDrawerOpen, setTemplateDrawerOpen] = useState(false);

  const [packages, setPackages] = useState<MarketplacePackageDto[]>([]);
  const [detailPkg, setDetailPkg] = useState<MarketplacePackageDto | null>(null);
  const [previewPkg, setPreviewPkg] = useState<{
    pkg: MarketplacePackageDto;
    clientMjs: string;
    styleCss?: string | undefined;
    shaderGlsl?: string | undefined;
    securityWarnings?: SecurityWarningDto[];
  } | null>(null);
  const [versionsModal, setVersionsModal] = useState<{
    pkg: MarketplacePackageDto;
    versions: PackageVersionDto[];
    loading: boolean;
  } | null>(null);

  // Auth & RBAC states
  const [authStatus, setAuthStatus] = useState<AuthStatusDto>({
    setupRequired: false,
    allowRegistration: false,
    defaultRegisterRole: "viewer",
    user: null,
    isTokenAdmin: false
  });
  const [authModalOpen, setAuthModalOpen] = useState(false);
  const [authModalHint, setAuthModalHint] = useState<string | null>(null);
  const [adminModalOpen, setAdminModalOpen] = useState(false);
  const currentUser = authStatus.user;
  const canDevelop = currentUser?.role === "admin" || currentUser?.role === "developer";
  const isAdmin = currentUser?.role === "admin";

  // Studio IDE states
  const [workspaces, setWorkspaces] = useState<WorkspaceDto[]>([]);
  const [activeWs, setActiveWs] = useState<WorkspaceDto | null>(null);
  draftRef.current = activeWs;
  const [editorFile, setEditorFile] = useState<"client" | "server" | "shader" | "style" | "manifest">("client");
  const [newTemplateKind, setNewTemplateKind] = useState("sidebar-override");
  const [manifestDraft, setManifestDraft] = useState("");
  const [compiledMjs, setCompiledMjs] = useState("");
  const [compileErrors, setCompileErrors] = useState<string[]>([]);
  const [securityWarnings, setSecurityWarnings] = useState<SecurityWarningDto[]>([]);
  const [pushMode, setPushMode] = useState<"proxy" | "direct">(() => {
    try {
      return localStorage.getItem("omni-studio-push-mode") === "direct" ? "direct" : "proxy";
    } catch {
      return "proxy";
    }
  });
  const [hostUrl, setHostUrl] = useState(() => {
    try {
      return localStorage.getItem("omni-studio-host-url") || "https://omni.example.com";
    } catch {
      return "https://omni.example.com";
    }
  });
  const [devToken, setDevToken] = useState(() => {
    try {
      return sessionStorage.getItem("omni-studio-dev-token") || "";
    } catch {
      return "";
    }
  });
  const [toast, setToast] = useState<string | null>(null);
  const [uploadingPkg, setUploadingPkg] = useState(false);

  const searchInputRef = useRef<HTMLInputElement | null>(null);
  const uploadInputRef = useRef<HTMLInputElement | null>(null);

  const showToast = useCallback((msg: string) => {
    setToast(msg);
    window.setTimeout(() => setToast(null), 3600);
  }, []);

  useEffect(() => {
    window.scrollTo({ top: 0 });
  }, [nav]);

  useEffect(() => {
    document.documentElement.dataset.theme = polarity;
    document.documentElement.style.colorScheme = polarity;
    try {
      localStorage.setItem("omni-studio-theme", polarity);
    } catch {
      // ignore
    }
    const meta = document.querySelector('meta[name="theme-color"]');
    if (meta) {
      meta.setAttribute("content", polarity === "dark" ? "#0e0e10" : "#ffffff");
    }
  }, [polarity]);

  useEffect(() => {
    try {
      localStorage.setItem("omni-studio-push-mode", pushMode);
      localStorage.setItem("omni-studio-host-url", hostUrl);
    } catch {
      // ignore
    }
  }, [pushMode, hostUrl]);

  useEffect(() => {
    try {
      if (devToken) sessionStorage.setItem("omni-studio-dev-token", devToken);
      else sessionStorage.removeItem("omni-studio-dev-token");
    } catch {
      // ignore
    }
  }, [devToken]);

  useEffect(() => {
    const anyModalOpen = Boolean(
      previewPkg || detailPkg || versionsModal || templateDrawerOpen || authModalOpen || adminModalOpen
    );
    if (!anyModalOpen) return;
    const prevOverflow = document.body.style.overflow;
    const prevOverscroll = document.body.style.overscrollBehavior;
    document.body.style.overflow = "hidden";
    document.body.style.overscrollBehavior = "none";
    return () => {
      document.body.style.overflow = prevOverflow;
      document.body.style.overscrollBehavior = prevOverscroll;
    };
  }, [previewPkg, detailPkg, versionsModal, templateDrawerOpen, authModalOpen, adminModalOpen]);

  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      const target = e.target as HTMLElement | null;
      if (target?.closest("dialog[open]")) return;
      const isEditing =
        target?.tagName === "INPUT" ||
        target?.tagName === "TEXTAREA" ||
        target?.tagName === "SELECT" ||
        target?.isContentEditable;

      if (e.key === "Escape") {
        if (previewPkg) setPreviewPkg(null);
        else if (versionsModal) setVersionsModal(null);
        else if (detailPkg) setDetailPkg(null);
        else if (templateDrawerOpen) setTemplateDrawerOpen(false);
        else if (authModalOpen) setAuthModalOpen(false);
        else if (adminModalOpen) setAdminModalOpen(false);
        return;
      }
      if (isEditing || e.metaKey || e.ctrlKey || e.altKey) return;

      if (e.key === "/") {
        e.preventDefault();
        setNav("marketplace");
        window.setTimeout(() => searchInputRef.current?.focus(), 30);
      } else if (e.key === "1") {
        setNav("marketplace");
      } else if (e.key === "2") {
        setNav("themes");
      } else if (e.key === "3") {
        setNav("studio");
      } else if (e.key === "4") {
        setNav("spec");
      } else if (e.key.toLowerCase() === "t") {
        setPolarity((p) => (p === "light" ? "dark" : "light"));
      }
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [previewPkg, versionsModal, detailPkg, templateDrawerOpen, authModalOpen, adminModalOpen]);

  const fetchAuthStatus = useCallback(async () => {
    try {
      const res = await fetch("./api/auth/status", { credentials: "include" });
      if (!res.ok) return;
      const data = (await res.json()) as AuthStatusDto;
      setAuthStatus(data);
    } catch {
      // ignore transient network errors
    }
  }, []);

  const promptLogin = useCallback((hint: string) => {
    setAuthModalHint(hint);
    setAuthModalOpen(true);
  }, []);

  const ensureCanDevelop = useCallback(
    (actionLabel: string): boolean => {
      if (!currentUser) {
        promptLogin(`请先登录开发者或管理员账号后再执行「${actionLabel}」。`);
        return false;
      }
      if (!canDevelop) {
        showToast(`当前角色为「访客（只读）」，无法执行「${actionLabel}」，请联系管理员升级为开发者。`);
        return false;
      }
      return true;
    },
    [currentUser, canDevelop, promptLogin, showToast]
  );

  const canManagePackage = useCallback(
    (pkg: MarketplacePackageDto): boolean => {
      if (!currentUser) return false;
      if (currentUser.role === "admin") return true;
      if (pkg.isOfficial || pkg.id.toLowerCase().startsWith("official.")) return false;
      return pkg.ownerUserId === currentUser.id;
    },
    [currentUser]
  );

  const canManageWorkspace = useCallback(
    (ws: WorkspaceDto): boolean => {
      if (!currentUser) return false;
      if (currentUser.role === "admin") return true;
      if (ws.isOfficial || ws.id.toLowerCase().startsWith("official.")) return false;
      return ws.ownerUserId === currentUser.id;
    },
    [currentUser]
  );

  const fetchMarketplace = useCallback(async () => {
    setCatalogState('loading');
    try {
      const res = await fetch('./api/registry/packages');
      if (!res.ok) throw Error();
      setPackages((await res.json()).packages);
      setCatalogState('ready');
    } catch { setCatalogState('error'); }
  }, []);

  const compileDraft = useCallback(async (clientTsx: string, serverTs: string) => {
    if (!canDevelop) return;
    const revision = ++compileRevision.current;
    const res = await fetch("./api/compile", {
      method: "POST",
      credentials: "include",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({ clientTsx, serverTs })
    });
    if (res.status === 401) {
      await fetchAuthStatus();
      return;
    }
    const data = (await res.json().catch(() => ({}))) as {
      ok?: boolean;
      clientMjs?: string;
      errors?: string[];
      securityWarnings?: SecurityWarningDto[];
    };
    if (revision !== compileRevision.current) return;
    if (data.ok) {
      setCompiledMjs(data.clientMjs ?? "");
      setCompileErrors([]);
      setSecurityWarnings(data.securityWarnings ?? []);
    } else {
      setCompileErrors(data.errors ?? ["编译失败"]);
    }
  }, [canDevelop, fetchAuthStatus]);

  const selectWorkspace = useCallback(
    (ws: WorkspaceDto) => {
      setCompiledMjs("");
      setCompileErrors([]);
      setActiveWs(ws);
      setManifestDraft(JSON.stringify(ws.manifest, null, 2));
      setSecurityWarnings([]);
      void compileDraft(ws.clientTsx, ws.serverTs);
    },
    [compileDraft]
  );

  const fetchWorkspaces = useCallback(async () => {
    if (!currentUser) {
      setWorkspaces([]);
      setActiveWs(null);
      return;
    }
    const res = await fetch("./api/workspaces", { credentials: "include" });
    if (res.status === 401) {
      setWorkspaces([]);
      setActiveWs(null);
      return;
    }
    const data = (await res.json()) as { workspaces: WorkspaceDto[] };
    setWorkspaces(data.workspaces ?? []);
    if (!draftRef.current && data.workspaces?.[0]) {
      selectWorkspace(data.workspaces[0]);
    }
  }, [currentUser, selectWorkspace]);

  useEffect(() => {
    void fetchAuthStatus();
  }, [fetchAuthStatus]);

  useEffect(() => {
    void fetchMarketplace();
  }, [fetchMarketplace]);

  useEffect(() => {
    void fetchWorkspaces();
  }, [fetchWorkspaces]);

  const orderedPackages = useMemo(() => catalog(packages, category, query, order), [packages, category, query, order]);
  const newcomers = useMemo(() => catalog(packages,'all','','published'), [packages]);
  const newestListingIds = useMemo(() => new Set(newcomers.slice(0, 3).map((pkg) => pkg.id)), [newcomers]);
  const collection = useMemo(() => newcomers.flatMap(pkg => {
    const file = packageAssetFile(pkg.manifest.contributes.themes[0]?.layoutConfig?.canvasBgMedia);
    return file ? [{ id: pkg.id, name: pkg.name, file, pkg }] : [];
  }), [newcomers]);
  const featuredPlugins = useMemo(() => newcomers.filter(pkg => pkg.kind !== "theme").slice(0, 3), [newcomers]);
  const openMarket = () => { setQuery(''); setCategory('all'); setOrder('published'); setNav('marketplace'); };
  const openWorkshop = (pkg: MarketplacePackageDto) => {
    setThemeId(pkg.manifest.contributes.themes[0]?.id ?? '');
    setDetailPkg(null);
    setNav('themes');
  };

  const openMarketplaceLivePreview = async (pkg: MarketplacePackageDto) => {
    setDetailPkg(null);
    const res = await fetch(`./api/registry/packages/${encodeURIComponent(pkg.id)}`);
    const data = (await res.json()) as {
      clientMjs: string;
      styleCss?: string;
      securityWarnings?: SecurityWarningDto[];
    };
    setPreviewPkg({
      pkg,
      clientMjs: data.clientMjs,
      styleCss: data.styleCss,
      shaderGlsl: pkg.manifest.contributes.shaders[0]?.fragmentShader ?? "",
      securityWarnings: data.securityWarnings ?? []
    });
  };

  const openVersionsModal = async (pkg: MarketplacePackageDto) => {
    setDetailPkg(null);
    setVersionsModal({ pkg, versions: [], loading: true });
    try {
      const res = await fetch(`./api/registry/packages/${encodeURIComponent(pkg.id)}/versions`);
      const data = (await res.json()) as { versions?: PackageVersionDto[] };
      setVersionsModal({ pkg, versions: data.versions ?? [], loading: false });
    } catch {
      setVersionsModal({ pkg, versions: [], loading: false });
      showToast("获取版本历史失败");
    }
  };

  const handleDeleteMarketplacePackage = async (pkg: MarketplacePackageDto) => {
    if (!ensureCanDevelop("下架插件")) return;
    if (!window.confirm(`确定从广场下架「${pkg.name}」(${pkg.id}) 吗？`)) return;
    const res = await fetch(`./api/registry/packages/${encodeURIComponent(pkg.id)}`, {
      method: "DELETE",
      credentials: "include"
    });
    const data = (await res.json().catch(() => ({}))) as { ok?: boolean; error?: string };
    if (res.status === 401) {
      await fetchAuthStatus();
      promptLogin("登录已过期，请重新登录。");
      return;
    }
    if (!res.ok || !data.ok) {
      showToast(`下架失败: ${data.error ?? `HTTP ${res.status}`}`);
      return;
    }
    setDetailPkg(null);
    await fetchMarketplace();
    showToast(`已下架 ${pkg.id}`);
  };

  const handleCreateFromTemplate = async (template: string) => {
    if (!ensureCanDevelop("新建工程")) return;
    const res = await fetch("./api/workspaces", {
      method: "POST",
      credentials: "include",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({ template })
    });
    if (res.status === 401) {
      await fetchAuthStatus();
      promptLogin("请先登录后新建工程。");
      return;
    }
    const data = (await res.json()) as { ok: boolean; workspace?: WorkspaceDto; error?: string };
    if (data.ok && data.workspace) {
      await fetchWorkspaces();
      selectWorkspace(data.workspace);
      setEditorFile(template.includes("theme") ? "shader" : "client");
      setMobileIdePane("editor");
      setTemplateDrawerOpen(false);
      showToast(`已从模板创建工程：${data.workspace.name}`);
    } else {
      showToast(`创建失败: ${data.error ?? "未知错误"}`);
    }
  };

  const handleRestoreOfficialWorkspaces = async () => {
    if (!currentUser || !isAdmin) {
      showToast("仅管理员可恢复官方示例工程");
      return;
    }
    const res = await fetch("./api/workspaces/restore-defaults", {
      method: "POST",
      credentials: "include"
    });
    const data = (await res.json().catch(() => ({}))) as {
      ok?: boolean;
      restored?: number;
      workspaces?: WorkspaceDto[];
      error?: string;
    };
    if (data.ok) {
      const next = data.workspaces ?? [];
      setWorkspaces(next);
      if (!activeWs && next[0]) selectWorkspace(next[0]);
      showToast(
        data.restored && data.restored > 0
          ? `已恢复 ${data.restored} 个官方示例工程`
          : "官方示例工程均已存在"
      );
    } else {
      showToast(`恢复官方示例工程失败：${data.error ?? "权限不足"}`);
    }
  };

  const handleDeleteWorkspace = async (ws: WorkspaceDto) => {
    if (!ensureCanDevelop("删除工程")) return;
    const res = await fetch(`./api/workspaces/${encodeURIComponent(ws.id)}`, {
      method: "DELETE",
      credentials: "include"
    });
    const data = (await res.json().catch(() => ({}))) as { error?: string };
    if (!res.ok) {
      showToast(`删除失败: ${data.error ?? ws.id}`);
      return;
    }
    const nextList = workspaces.filter((item) => item.id !== ws.id);
    setWorkspaces(nextList);
    if (activeWs?.id === ws.id) {
      if (nextList[0]) selectWorkspace(nextList[0]);
      else setActiveWs(null);
    }
    showToast(`已删除工程 ${ws.id}`);
  };

  const handleForkFromMarketplace = async (pkg: MarketplacePackageDto) => {
    if (!ensureCanDevelop("派生二开")) return;
    const suffix = Math.floor(100 + Math.random() * 899);
    const newId = `custom.${pkg.id.split(".").pop() ?? "plugin"}-${suffix}`;
    const res = await fetch("./api/workspaces/fork", {
      method: "POST",
      credentials: "include",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({
        sourcePackageId: pkg.id,
        newId,
        newName: `${pkg.name} · 二开版`,
        author: currentUser?.displayName || currentUser?.username || "Developer"
      })
    });
    if (res.status === 401) {
      await fetchAuthStatus();
      promptLogin("请先登录后再派生二开。");
      return;
    }
    const data = (await res.json()) as { ok: boolean; workspace?: WorkspaceDto; error?: string };
    if (data.ok && data.workspace) {
      await fetchWorkspaces();
      selectWorkspace(data.workspace);
      setPreviewPkg(null);
      setDetailPkg(null);
      setNav("studio");
      setMobileIdePane("editor");
      showToast(`已派生工程 ${data.workspace.id}`);
    } else {
      showToast(`派生失败: ${data.error ?? "未知错误"}`);
    }
  };

  const handleSaveAndCompile = async (): Promise<boolean> => {
    if (!activeWs) return false;
    if (!ensureCanDevelop("保存编译")) return false;
    try {
      const parsedManifest = JSON.parse(manifestDraft) as OmniPluginManifest;
      const res = await fetch(`./api/workspaces/${encodeURIComponent(activeWs.id)}`, {
        method: "PUT",
        credentials: "include",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({
          manifest: parsedManifest,
          clientTsx: activeWs.clientTsx,
          serverTs: activeWs.serverTs,
          shaderGlsl: activeWs.shaderGlsl,
          styleCss: activeWs.styleCss
        })
      });
      if (res.status === 401) {
        await fetchAuthStatus();
        promptLogin("登录已过期，请重新登录后保存。");
        return false;
      }
      const data = (await res.json()) as {
        ok: boolean;
        workspace?: WorkspaceDto;
        compiled?: { clientMjs?: string; errors: string[] };
        securityWarnings?: SecurityWarningDto[];
        error?: string;
      };
      if (data.workspace) setWorkspaces(list=>list.map(ws=>ws.id===data.workspace!.id?data.workspace!:ws));
      if (draftRef.current !== activeWs) return false;
      if (data.workspace) {
        ++compileRevision.current;
        setActiveWs(data.workspace);
        setManifestDraft(JSON.stringify(data.workspace.manifest, null, 2));
      }
      if (data.compiled?.clientMjs) setCompiledMjs(data.compiled.clientMjs);
      if (data.securityWarnings) setSecurityWarnings(data.securityWarnings);
      setCompileErrors(data.compiled?.errors ?? (data.error ? [data.error] : []));
      if (res.ok && data.ok) {
        showToast("已保存并完成实时编译");
        return true;
      }
      if (!res.ok) showToast(`保存失败：${data.error ?? `HTTP ${res.status}`}`);
      return false;
    } catch (err) {
      setCompileErrors([`manifest.json 语法错误: ${err instanceof Error ? err.message : String(err)}`]);
      return false;
    }
  };

  const publishPayloadToMarketplace = async (payload: {
    manifest: OmniPluginManifest;
    clientTsx: string;
    serverTs: string;
    shaderGlsl: string;
    styleCss: string;
  }) => {
    if (!ensureCanDevelop("发布到广场")) return;
    const res = await fetch("./api/registry/publish", {
      method: "POST",
      credentials: "include",
      headers: { "content-type": "application/json" },
      body: JSON.stringify(payload)
    });
    if (res.status === 401) {
      await fetchAuthStatus();
      promptLogin("登录已过期，请重新登录后发布。");
      return;
    }
    const data = (await res.json().catch(() => ({}))) as {
      ok?: boolean;
      error?: string;
      securityWarnings?: SecurityWarningDto[];
    };
    if (res.ok && data.ok) {
      if (data.securityWarnings) setSecurityWarnings(data.securityWarnings);
      await fetchMarketplace();
      const warnSuffix =
        data.securityWarnings && data.securityWarnings.length > 0
          ? `（检测到 ${data.securityWarnings.length} 项敏感 API 提示）`
          : "";
      showToast(`已发布 ${payload.manifest.name} (v${payload.manifest.version}) 到插件市场${warnSuffix}`);
    } else {
      showToast(`发布失败: ${data.error ?? "校验未通过"}`);
    }
  };

  const handlePublishToMarketplace = async () => {
    if (!activeWs) return;
    try {
      const parsedManifest = JSON.parse(manifestDraft) as OmniPluginManifest;
      await publishPayloadToMarketplace({
        manifest: parsedManifest,
        clientTsx: activeWs.clientTsx,
        serverTs: activeWs.serverTs,
        shaderGlsl: activeWs.shaderGlsl,
        styleCss: activeWs.styleCss
      });
    } catch {
      showToast("请先修正 manifest.json JSON 语法");
    }
  };

  const triggerUploadOmniPkg = () => {
    if (!ensureCanDevelop("上传 .omni-pkg 发布")) return;
    uploadInputRef.current?.click();
  };

  const handleUploadOmniPkg = async (event: React.ChangeEvent<HTMLInputElement>) => {
    const file = event.target.files?.[0];
    event.target.value = "";
    if (!file) return;
    if (!ensureCanDevelop("上传 .omni-pkg 发布")) return;
    setUploadingPkg(true);
    try {
      const buffer = await file.arrayBuffer();
      const res = await fetch("./api/registry/publish", {
        method: "POST",
        credentials: "include",
        headers: { "content-type": "application/octet-stream" },
        body: buffer
      });
      if (res.status === 401) {
        await fetchAuthStatus();
        promptLogin("登录已过期，请重新登录后上传。");
        return;
      }
      const data = (await res.json().catch(() => ({}))) as {
        ok?: boolean;
        error?: string;
        package?: { id: string; name: string; version: string };
      };
      if (res.ok && data.ok && data.package) {
        await fetchMarketplace();
        showToast(`已热发布 ${data.package.name} (v${data.package.version})，资源与下载包已实时生效`);
      } else {
        showToast(`上传发布失败: ${data.error ?? "包体校验未通过"}`);
      }
    } catch (err) {
      showToast(`上传失败: ${err instanceof Error ? err.message : String(err)}`);
    } finally {
      setUploadingPkg(false);
    }
  };

  const handleOpenThemeInIde = async (payload: {
    manifest: OmniPluginManifest;
    clientTsx: string;
    shaderGlsl: string;
    styleCss: string;
  }) => {
    if (!ensureCanDevelop("转为代码工程")) return;
    const res = await fetch("./api/workspaces", {
      method: "POST",
      credentials: "include",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({ template: "theme-3d-shader" })
    });
    const created = (await res.json()) as { ok: boolean; workspace?: WorkspaceDto; error?: string };
    if (res.ok && created.ok && created.workspace) {
      const savedRes = await fetch(`./api/workspaces/${encodeURIComponent(created.workspace.id)}`, {
        method: "PUT",
        credentials: "include",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({
          manifest: { ...payload.manifest, id: created.workspace.id },
          clientTsx: payload.clientTsx,
          serverTs: "",
          shaderGlsl: payload.shaderGlsl,
          styleCss: payload.styleCss
        })
      });
      const saved = (await savedRes.json()) as { workspace?: WorkspaceDto };
      await fetchWorkspaces();
      if (saved.workspace) selectWorkspace(saved.workspace);
      setNav("studio");
      setEditorFile("style");
      setMobileIdePane("editor");
      showToast("已将可视化主题转为完整代码工程");
    } else {
      showToast(`转换失败：${created.error ?? `HTTP ${res.status}`}`);
    }
  };

  const handleHotPushToHost = async () => {
    if (!activeWs) return;
    if (!ensureCanDevelop("热推到真机")) return;
    const savedOk = await handleSaveAndCompile();
    if (!savedOk) return;
    const trimmedHost = hostUrl.trim().replace(/\/$/, "");
    if (!trimmedHost) {
      showToast("请填写目标 Codex Omni 宿主地址");
      return;
    }

    try {
      if (pushMode === "direct") {
        // Direct browser push: server compiles & signs .omni-pkg, browser PUTs directly to local/LAN host
        const buildRes = await fetch(
          `./api/workspaces/${encodeURIComponent(activeWs.id)}/build-archive`,
          {
            method: "POST",
            credentials: "include"
          }
        );
        const buildData = (await buildRes.json().catch(() => ({}))) as {
          ok?: boolean;
          sha256?: string;
          archiveBase64?: string;
          error?: string;
        };
        if (!buildRes.ok || !buildData.ok || !buildData.archiveBase64) {
          showToast(`打包失败：${buildData.error ?? `HTTP ${buildRes.status}`}`);
          return;
        }
        const binStr = atob(buildData.archiveBase64);
        const bytes = new Uint8Array(binStr.length);
        for (let i = 0; i < binStr.length; i++) bytes[i] = binStr.charCodeAt(i);
        const pushRes = await fetch(`${trimmedHost}/api/plugins/_dev/hot-push`, {
          method: "PUT",
          headers: {
            "content-type": "application/octet-stream",
            ...(devToken.trim() ? { authorization: `Bearer ${devToken.trim()}` } : {})
          },
          body: bytes
        });
        if (!pushRes.ok) {
          const text = await pushRes.text().catch(() => "");
          showToast(
            `浏览器直推被宿主拒绝 (${pushRes.status})：${text.slice(0, 120) || pushRes.statusText}`
          );
          return;
        }
        showToast(`已通过浏览器直推至 ${trimmedHost} (SHA256: ${buildData.sha256?.slice(0, 10)})`);
        return;
      }

      const res = await fetch(`./api/workspaces/${encodeURIComponent(activeWs.id)}/dev-push`, {
        method: "POST",
        credentials: "include",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ hostUrl: trimmedHost, devToken: devToken.trim() })
      });
      if (res.status === 401) {
        await fetchAuthStatus();
        promptLogin("登录已过期，请重新登录后热推。");
        return;
      }
      const data = (await res.json().catch(() => ({}))) as {
        ok?: boolean;
        sha256?: string;
        error?: string;
        message?: string;
      };
      if (res.ok && data.ok) {
        showToast(`已热推送至宿主 ${trimmedHost} (SHA256: ${data.sha256?.slice(0, 10)})`);
      } else {
        showToast(`热推失败：${data.error ?? data.message ?? `HTTP ${res.status}`}`);
      }
    } catch (err) {
      showToast(
        pushMode === "direct"
          ? `浏览器直推失败：目标宿主可能未启动或未放行 CORS (${err instanceof Error ? err.message : "网络异常"})`
          : `热推请求失败：${err instanceof Error ? err.message : "网络异常"}`
      );
    }
  };

  const renderCard = (pkg: MarketplacePackageDto) => {
                  const has3d =
                    (pkg.kind === "theme" || pkg.category === "theme-shader") &&
                    pkg.manifest.contributes.shaders.length > 0;
                  const isDarkPreview = has3d || pkg.category === "statusbar-widget" || pkg.kind === "fullstack";
                  const publishedAt = Date.parse(pkg.publishedAt ?? pkg.updatedAt);
                  const isNewListing = newestListingIds.has(pkg.id) && Number.isFinite(publishedAt) && Date.now() - publishedAt < 30 * 24 * 60 * 60 * 1000;

                  return (
                    <article key={pkg.id} className="market-card">
                      <button
                        type="button"
                        className={`card-media ${isDarkPreview ? "is-dark" : ""}`}
                        onClick={() => setDetailPkg(pkg)}
                        onPointerMove={moveCardLight}
                        onPointerLeave={resetCardLight}
                        aria-label={`查看 ${pkg.name} 详情`}
                      >
                        <PackageArtPreview pkg={pkg} isDark={polarity === "dark"} />
                        {isNewListing && <span className="card-new-badge">新上架</span>}
                        <span className="card-format-badge" aria-hidden="true">
                          {pkg.kind === "theme" ? <Sparkles size={12} /> : <Layers size={12} />}
                          {CATEGORY_LABELS[pkg.category] ?? "扩展插件"}
                        </span>
                        <span className="card-hover-pill" aria-hidden="true">
                          探索作品 <ArrowUpRight size={13} />
                        </span>
                      </button>

                      <div className="card-body">
                        <button
                          type="button"
                          className="card-title-btn"
                          onClick={() => setDetailPkg(pkg)}
                        >
                          {pkg.name}
                        </button>
                        <p className="card-desc">{pkg.description.split("（")[0]}</p>
                      </div>

                      <div className="card-footer">
                        <div className="card-meta-left">
                          <span title={pkg.publishedAt ?? pkg.updatedAt}>{nav==='marketplace' && order==='downloads'? pkg.downloads+' 次下载' : nav==='marketplace' && order==='updated'?pkg.updatedAt.slice(0,10)+' 更新':(pkg.publishedAt ?? pkg.updatedAt).slice(0,10)+' 上架'}</span>
                          <span>·</span>
                          <span>v{pkg.version}</span>
                        </div>
                        <a href={toRelativeUrl(pkg.downloadUrl)} aria-label={'下载 '+pkg.name} className="card-download"><Download size={15}/></a>
                        <button
                          type="button"
                          onClick={() => void openMarketplaceLivePreview(pkg)}
                          className="btn-quiet sm"
                        >
                          <Play size={12} />
                          <span>预览</span>
                        </button>
                      </div>
                    </article>
                  );
                };

  const activeToyShader = OFFICIAL_3D_SHADERS_CATALOG[toyShaderIdx % OFFICIAL_3D_SHADERS_CATALOG.length]!;

  return (
    <div className="studio-app">
      {/* Full-Width Flat Sticky Pure-White Topbar */}
      <header className="studio-topbar">
        <div className="topbar-inner">
          <button type="button" className="brand-block" onClick={() => setNav("home")}>
            <span className="brand-mark" aria-hidden="true" />
            <span className="brand-title">Codex Omni Studio</span>
          </button>

          <nav className="desktop-nav" aria-label="主导航">
            <button onClick={() => setNav('home')} className={nav === 'home' ? 'nav-tab active':'nav-tab'}>首页</button>
            <button
              type="button"
              onClick={() => setNav("marketplace")}
              className={`nav-tab ${nav === "marketplace" ? "active" : ""}`}
            >
              <span>插件市场</span>
              <span className="nav-count">{packages.length}</span>
            </button>
            <button
              type="button"
              onClick={() => setNav("themes")}
              className={`nav-tab ${nav === "themes" ? "active" : ""}`}
            >
              <span>主题工坊</span>
            </button>
            <button
              type="button"
              onClick={() => setNav("studio")}
              className={`nav-tab ${nav === "studio" ? "active" : ""}`}
            >
              <span>创作台</span>
            </button>
            <button
              type="button"
              onClick={() => setNav("spec")}
              className={`nav-tab ${nav === "spec" ? "active" : ""}`}
            >
              <span>规范</span>
            </button>
          </nav>

          <div className="topbar-right">
            <button
              type="button"
              onClick={() => setPolarity((p) => (p === "light" ? "dark" : "light"))}
              className="polarity-toggle"
              aria-label={polarity === "light" ? "切换暗色模式" : "切换亮色模式"}
              title="切换明暗主题 (快捷键 T)"
            >
              {polarity === "light" ? <Moon size={16} /> : <Sun size={16} />}
            </button>
            {currentUser ? (
              <button
                type="button"
                className="btn-hairline sm auth-user-btn"
                onClick={() => {
                  setAuthModalHint(null);
                  setAuthModalOpen(true);
                }}
                title={`${currentUser.displayName} (@${currentUser.username}) · ${ROLE_LABELS[currentUser.role]}`}
              >
                <ShieldCheck size={14} aria-hidden="true" />
                <span className="sim-lbl-full">{currentUser.displayName}</span>
                <span className={`role-mini role-${currentUser.role}`}>
                  {ROLE_LABELS[currentUser.role]}
                </span>
              </button>
            ) : (
              <button
                type="button"
                className="btn-hairline sm"
                onClick={() => {
                  setAuthModalHint(null);
                  setAuthModalOpen(true);
                }}
              >
                <User size={14} aria-hidden="true" />
                <span>{authStatus.setupRequired ? "初始化" : "登录"}</span>
              </button>
            )}
            <button
              type="button"
              onClick={() => setNav("themes")}
              className="btn-obsidian sm topbar-cta"
            >
              <Plus size={14}/> <span>创建主题</span>
            </button>
          </div>
        </div>
      </header>

      {toast ? (
        <div className="studio-toast" role="status" aria-live="polite">
          <span className="live-signal-dot" aria-hidden="true" />
          <span>{toast}</span>
        </div>
      ) : null}

      {nav==='home' && <main className="page-shell discovery">
        {catalogState === "loading" ? <ThemeShowcasePlaceholder /> : collection.length > 0 &&
          <ThemeShowcase items={collection} dark={polarity === "dark"} blocked={Boolean(previewPkg || detailPkg)}
            onPreview={pkg => void openMarketplaceLivePreview(pkg)} onCustomize={openWorkshop} />}
        <section className="catalog-section"><div className="section-rule-head"><h2>最新上架</h2><button className="btn-quiet" onClick={openMarket}>全部作品 <ChevronRight size={15}/></button></div>
          {catalogState==='error' ? <button className="btn-hairline" onClick={()=>void fetchMarketplace()}>加载失败，重新加载</button> : catalogState==='loading'?<p>正在加载作品…</p>:<div className="market-grid">{newcomers.slice(0,4).map(renderCard)}</div>}
        </section>
        <section className="catalog-section"><div className="section-rule-head"><h2>工作台插件</h2><button className="btn-quiet" onClick={()=>setNav('studio')}>进入创作台 <ChevronRight size={15}/></button></div>
          <div className="plugin-row">{newcomers.filter(p=>p.kind!=='theme').slice(0,3).map(pkg=><button key={pkg.id} onClick={()=>setDetailPkg(pkg)}><span><PackageArtPreview pkg={pkg} isDark={polarity==='dark'}/></span><strong>{pkg.name}<small>{CATEGORY_LABELS[pkg.category]} · v{pkg.version}</small></strong><ChevronRight size={16}/></button>)}</div>
        </section>
      </main>}
      {nav === "marketplace" ? (
        <main className="page-shell catalog-page">
          <input
            ref={uploadInputRef}
            type="file"
            accept=".omni-pkg,application/gzip,application/octet-stream"
            onChange={(e) => void handleUploadOmniPkg(e)}
            style={{ display: "none" }}
          />
          <section className="market-hero">
            <div className="catalog-title">
              <div className="catalog-title-copy">
                <span className="catalog-eyebrow"><span /> THE EXTENSION GALLERY</span>
                <h1>插件市场<span className="catalog-total">{catalogState === "ready" ? packages.length : "—"}</span></h1>
                <p>换一种视觉，打开更多可能。发现可即刻体验的主题与插件。</p>
              </div>
              <div className="catalog-tools">
                <div className="search-shell">
                  <Search size={15} className="search-ico" aria-hidden="true" />
                  <input
                    ref={searchInputRef}
                    type="search"
                    value={query}
                    onChange={(e) => setQuery(e.target.value)}
                    placeholder="搜索主题、3D 着色器、侧栏或工具..."
                    aria-label="检索插件与主题"
                  />
                  {query ? (
                    <button
                      type="button"
                      className="search-clear"
                      onClick={() => setQuery("")}
                      aria-label="清空搜索"
                    >
                      <X size={13} />
                    </button>
                  ) : null}
                </div>
                <button
                  type="button"
                  className="btn-hairline sm"
                  disabled={uploadingPkg}
                  onClick={triggerUploadOmniPkg}
                  title="直接上传 .omni-pkg 热发布主题或插件，无需重启或重建镜像"
                >
                  <Upload size={14} aria-hidden="true" />
                  <span>{uploadingPkg ? "上传中..." : "上传 .omni-pkg"}</span>
                </button>
              </div>

            </div>
            {catalogState === "ready" && category === "all" && !query.trim() && collection.length > 0 &&
              <div className="market-spotlight-grid">
                <ThemeShowcase items={collection} dark={polarity === "dark"} compact
                  blocked={Boolean(previewPkg || detailPkg)}
                  onPreview={pkg => void openMarketplaceLivePreview(pkg)} onCustomize={openWorkshop} />
                {featuredPlugins.length > 0 && <section className="market-lab" aria-label="功能插件精选">
                  <div className="market-lab-eyebrow"><Layers size={14} /> BEYOND THE SURFACE <ArrowUpRight size={16} /></div>
                  <h2>不止于好看。<br />更有好用的可能。</h2>
                  <p>从会话管理到工作台工具，<br />为你的工作流添一点超能力。</p>
                  <div className="market-lab-deck">{featuredPlugins.map((pkg, index) =>
                    <button key={pkg.id} type="button" className={`market-lab-card market-lab-card-${index}`}
                      aria-label={`探索 ${pkg.name}`} onClick={() => setDetailPkg(pkg)}>
                      <PackageArtPreview pkg={pkg} isDark={false} />
                      <span>{pkg.name}<ArrowUpRight size={13} /></span>
                    </button>
                  )}</div>
                  <button type="button" className="market-lab-link" onClick={() => setCategory(featuredPlugins[0]!.category)}>
                    探索功能插件 <ArrowUpRight size={16} />
                  </button>
                </section>}
              </div>}
            <div className="market-filter-tray">
              <div className="cat-scroll" role="tablist" aria-label="插件分类">
                {MARKET_CATEGORIES.map((c) => (
                  <button
                    key={c.id}
                    type="button"
                    role="tab"
                    aria-selected={category === c.id}
                    onClick={() => setCategory(c.id)}
                    className={`cat-pill ${category === c.id ? "active" : ""}`}
                  >
                    {c.label}
                    <span className="cat-count">{catalogState === "ready" ? c.id === "all" ? packages.length : packages.filter(pkg => pkg.category === c.id).length : "—"}</span>
                  </button>
                ))}
              </div>
              <label className="market-order"><span>{orderedPackages.length} 个作品</span><select aria-label="排序方式" value={order} onChange={e=>setOrder(e.target.value as Order)}><option value="published">最新上架</option><option value="updated">最近更新</option><option value="downloads">下载最多</option></select></label>
            </div>
          </section>

          <section className="catalog-section" aria-label="全部扩展与主题">
            {catalogState === 'error' ? <button className="btn-hairline" onClick={()=>void fetchMarketplace()}>加载失败，重新加载</button> : catalogState === 'loading' ? <p>正在加载作品…</p> :
            orderedPackages.length === 0 ? (
              <div className="empty-well">
                <p>当前检索条件下没有匹配的作品。</p>
                <button
                  type="button"
                  className="btn-hairline sm"
                  onClick={() => {
                    setCategory("all");
                    setQuery("");
                  }}
                >
                  重置筛选
                </button>
              </div>
            ) : (
              <div ref={animateCatalog} className="market-grid">
                {orderedPackages.map(renderCard)}
              </div>
            )}
          </section>

          {/* Compact Playable Shader Footer */}
          <footer className="playable-colophon" aria-label="互动光场展台">
            <div
              className="toy-canvas-band"
              onPointerMove={(e) => {
                const rect = e.currentTarget.getBoundingClientRect();
                setToyPointer({
                  x: Math.max(0, Math.min(1, (e.clientX - rect.left) / Math.max(1, rect.width))),
                  y: Math.max(0, Math.min(1, 1 - (e.clientY - rect.top) / Math.max(1, rect.height)))
                });
              }}
              onClick={() => setToyShaderIdx((i) => (i + 1) % OFFICIAL_3D_SHADERS_CATALOG.length)}
            >
              <SpecimenShaderCanvas
                glslSource={activeToyShader.fragmentShader}
                isDark={polarity === "dark"}
                pointer={toyPointer}
                staticMode
                forceLive={toyLive}
              />
              <div className="toy-hud">
                <div>
                  <span className="toy-eyebrow">点击切换实时着色器</span>
                  <strong>
                    {activeToyShader.name} · {activeToyShader.enName}
                  </strong>
                </div>
                <div className="toy-dots" role="group" aria-label="切换互动着色器">
                  <button
                    type="button"
                    className={`toy-dot-btn toy-live-btn ${toyLive ? "active" : ""}`}
                    onClick={(e) => {
                      e.stopPropagation();
                      setToyLive((v) => !v);
                    }}
                    aria-pressed={toyLive}
                    aria-label={toyLive ? "暂停页脚动画" : "播放页脚动画"}
                  >
                    {toyLive ? <Pause size={12} /> : <Play size={12} />}
                    <span>{toyLive ? "动态" : "静态"}</span>
                  </button>
                  {OFFICIAL_3D_SHADERS_CATALOG.map((sh, i) => (
                    <button
                      key={sh.id}
                      type="button"
                      className={`toy-dot-btn ${i === toyShaderIdx ? "active" : ""}`}
                      onClick={(e) => {
                        e.stopPropagation();
                        setToyShaderIdx(i);
                      }}
                      aria-label={`切换至 ${sh.name}`}
                    >
                      {String(i + 1).padStart(2, "0")}
                    </button>
                  ))}
                </div>
              </div>
            </div>
            <div className="colophon-meta">
              <span>Codex Omni Studio · OmniKernel SDK v0.3</span>
              <span>快捷键：/ 搜索 · 1–4 切换视图 · T 切换明暗</span>
            </div>
          </footer>
        </main>
      ) : null}

      {/* TAB 2: VISUAL THEME & APPEARANCE STUDIO */}
      {nav === "themes" ? (
        <main className="page-shell workshop">
          <React.Suspense fallback={<div className="empty-well" role="status">正在加载主题工坊…</div>}>
            <ThemeStudioPanel initialThemeId={themeId} initialPolarity={polarity}
              onPublishTheme={publishPayloadToMarketplace}
              onOpenInIde={handleOpenThemeInIde}
            />
          </React.Suspense>
        </main>
      ) : null}

      {/* TAB 3: FULL-STACK PLUGIN IDE (requires login) */}
      {nav === "studio" ? (
        <main className="ide-shell">
          {!currentUser ? (
            <div className="ide-auth-gate">
              <div className="ide-auth-card">
                <div className="spec-card-ico">
                  <Lock size={20} aria-hidden="true" />
                </div>
                <h2>插件创作台</h2>
                <p>
                  登录后从模板开始创作，编写代码、实时预览并发布到市场。
                </p>
                <div className="auth-actions" style={{ justifyContent: "center" }}>
                  <button
                    type="button"
                    className="btn-obsidian"
                    onClick={() => {
                      setAuthModalHint(null);
                      setAuthModalOpen(true);
                    }}
                  >
                    <User size={15} />
                    <span>{authStatus.setupRequired ? "初始化管理员账号" : "立即登录"}</span>
                  </button>
                  <button
                    type="button"
                    className="btn-hairline"
                    onClick={() => setNav("marketplace")}
                  >
                    返回插件广场
                  </button>
                </div>
              </div>
            </div>
          ) : (
            <>
              <div className="mobile-ide-bar" role="tablist" aria-label="创作台视图切换">
            <button
              type="button"
              role="tab"
              aria-selected={mobileIdePane === "workspaces"}
              onClick={() => setMobileIdePane("workspaces")}
              className={`mobile-ide-tab ${mobileIdePane === "workspaces" ? "active" : ""}`}
            >
              <Layers size={15} />
              <span>工程 ({workspaces.length})</span>
            </button>
            <button
              type="button"
              role="tab"
              aria-selected={mobileIdePane === "editor"}
              onClick={() => setMobileIdePane("editor")}
              className={`mobile-ide-tab ${mobileIdePane === "editor" ? "active" : ""}`}
            >
              <Code2 size={15} />
              <span>代码</span>
            </button>
            <button
              type="button"
              role="tab"
              aria-selected={mobileIdePane === "preview"}
              onClick={() => setMobileIdePane("preview")}
              className={`mobile-ide-tab ${mobileIdePane === "preview" ? "active" : ""}`}
            >
              <Play size={15} />
              <span>预览</span>
            </button>
          </div>

          <div className="ide-banner">
            <h1>创作台</h1><span>{activeWs?.name ?? '选择工程'}</span>
            <div>{[['editor','代码'],['split','分栏'],['preview','预览']].map(([mode,label])=><button key={mode} aria-pressed={ideLayout===mode} onClick={()=>setIdeLayout(mode!)}>{label}</button>)}</div>
          </div>
          <div className="ide-grid" data-layout={ideLayout}>
            <aside className={`ide-pane ide-sidebar ${mobileIdePane === "workspaces" ? "mobile-show" : ""}`}>
              <div className="ide-sec-row">
                <span className="ide-sec-head">本地工程 ({workspaces.length})</span>
                <button
                  type="button"
                  onClick={() => void handleRestoreOfficialWorkspaces()}
                  className="ide-mini-link"
                  title={isAdmin ? "恢复已删除的官方示例工程" : "仅管理员可恢复官方示例"}
                  disabled={!isAdmin}
                >
                  <RotateCcw size={12} />
                  <span>恢复官方</span>
                </button>
              </div>

              <div className="template-creator">
                <select
                  value={newTemplateKind}
                  onChange={(e) => setNewTemplateKind(e.target.value)}
                  className="studio-select"
                  aria-label="选择新建模板类型"
                >
                  {WORKSPACE_TEMPLATES.map((tpl) => (
                    <option key={tpl.id} value={tpl.id}>
                      [{tpl.tag}] {tpl.label}
                    </option>
                  ))}
                </select>
                <div className="template-btn-pair">
                  <button
                    type="button"
                    onClick={() => void handleCreateFromTemplate(newTemplateKind)}
                    className="btn-obsidian sm"
                  >
                    <Plus size={14} />
                    <span>新建工程</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => setTemplateDrawerOpen(true)}
                    className="btn-hairline sm"
                  >
                    <span>全部模板</span>
                  </button>
                </div>
              </div>

              <input type="search" aria-label="搜索工程" placeholder="搜索工程" className="ws-filter" value={workspaceFilter} onChange={e=>setWorkspaceFilter(e.target.value)}/>
              <div className="ws-list">
                {workspaces.length === 0 ? (
                  <div className="ws-empty-note">
                    暂无本地工程，可随时从上方 7 套内置模板新建或一键恢复官方示例。
                  </div>
                ) : (
                  workspaces.filter(ws=>(ws.name+ws.id).toLowerCase().includes(workspaceFilter.toLowerCase())).map((ws) => (
                    <div
                      key={ws.id}
                      className={`ws-item-row ${ws.id === activeWs?.id ? "active" : ""}`}
                    >
                      <button
                        type="button"
                        onClick={() => {
                          selectWorkspace(ws);
                          setMobileIdePane("editor");
                        }}
                        className="ws-item-main"
                      >
                        <div className="ws-name">{ws.name}</div>
                        <div className="ws-id">
                          {ws.id}
                          {ws.isOfficial ? " · 官方只读" : ws.ownerUsername ? ` · @${ws.ownerUsername}` : ""}
                        </div>
                      </button>
                      {canManageWorkspace(ws) ? (
                        <button
                          type="button"
                          aria-label={`删除工程 ${ws.name}`}
                          onClick={() => void handleDeleteWorkspace(ws)}
                          className="ws-del-btn"
                        >
                          <Trash2 size={14} />
                        </button>
                      ) : null}
                    </div>
                  ))
                )}
              </div>

              <div className="ide-sec-head" style={{ marginTop: 18 }}>
                常用代码片段
              </div>
              <div className="snippet-list">
                {Object.entries(REGION_SNIPPETS).map(([key, snip]) => (
                  <button
                    key={key}
                    type="button"
                    disabled={!activeWs}
                    onClick={() => {
                      if (!activeWs) return;
                      const nextTsx = injectSnippetIntoActivate(
                        activeWs.clientTsx,
                        snip.label,
                        snip.code
                      );
                      setActiveWs({ ...activeWs, clientTsx: nextTsx });
                      setEditorFile("client");
                      setMobileIdePane("editor");
                      void compileDraft(nextTsx, activeWs.serverTs);
                      showToast(`已安全注入 ${key} 至 activate(ctx) 并实时编译`);
                    }}
                    className="snippet-btn"
                  >
                    <Plus size={13} />
                    <span>{snip.label}</span>
                  </button>
                ))}
              </div>
            </aside>

            <section className={`ide-pane ide-editor ${mobileIdePane === "editor" ? "mobile-show" : ""}`}>
              {activeWs ? (
                <>
                  <div className="ide-toolbar">
                    <div className="file-tabs" role="tablist">
                      {(
                        [
                          ["client", "client.tsx"],
                          ["server", "server.ts"],
                          ["shader", "shader.glsl"],
                          ["style", "style.css"],
                          ["manifest", "manifest.json"]
                        ] as const
                      ).map(([id, label]) => (
                        <button
                          key={id}
                          type="button"
                          role="tab"
                          aria-selected={editorFile === id}
                          onClick={() => setEditorFile(id)}
                          className={`file-tab ${editorFile === id ? "active" : ""}`}
                        >
                          {label}
                        </button>
                      ))}
                    </div>

                    <div className="ide-action-row">
                      {!canManageWorkspace(activeWs) ? (
                        <button
                          type="button"
                          onClick={() => {
                            const pkg = packages.find((p) => p.id === activeWs.id);
                            if (pkg) void handleForkFromMarketplace(pkg);
                            else showToast("请先从市场派生该官方工程再编辑");
                          }}
                          className="btn-hairline sm"
                          title="官方示例或其他开发者工程只读，点击派生为自己的可编辑副本"
                        >
                          <GitFork size={14} />
                          <span>派生编辑</span>
                        </button>
                      ) : null}
                      <button
                        type="button"
                        onClick={() => void handleSaveAndCompile()}
                        disabled={!canDevelop || !canManageWorkspace(activeWs)}
                        className="btn-hairline sm"
                      >
                        <Terminal size={14} />
                        <span>保存编译</span>
                      </button>
                      <button
                        type="button"
                        onClick={() => void handlePublishToMarketplace()}
                        disabled={!canDevelop || !canManageWorkspace(activeWs)}
                        className="btn-obsidian sm"
                      >
                        <Rocket size={14} />
                        <span>发布</span>
                      </button>
                    </div>
                  </div>

                  <CodeEditor
                    ariaLabel="插件源代码编辑器"
                    language={
                      editorFile === "client"
                        ? "tsx"
                        : editorFile === "server"
                          ? "ts"
                          : editorFile === "shader"
                            ? "glsl"
                            : editorFile === "style"
                              ? "css"
                              : "json"
                    }
                    value={
                      editorFile === "client"
                        ? activeWs.clientTsx
                        : editorFile === "server"
                          ? activeWs.serverTs
                          : editorFile === "shader"
                            ? activeWs.shaderGlsl
                            : editorFile === "style"
                              ? activeWs.styleCss
                              : manifestDraft
                    }
                    onChange={(val) => {
                      if (editorFile === "client") {
                        setActiveWs({ ...activeWs, clientTsx: val });
                        void compileDraft(val, activeWs.serverTs);
                      } else if (editorFile === "server") {
                        setActiveWs({ ...activeWs, serverTs: val });
                        void compileDraft(activeWs.clientTsx, val);
                      } else if (editorFile === "shader") {
                        setActiveWs({ ...activeWs, shaderGlsl: val });
                      } else if (editorFile === "style") {
                        setActiveWs({ ...activeWs, styleCss: val });
                      } else {
                        setManifestDraft(val);
                      }
                    }}
                    onSaveShortcut={() => void handleSaveAndCompile()}
                    onCopy={() => showToast("已复制当前文件代码")}
                  />

                  {compileErrors.length > 0 ? (
                    <div className="compile-err" role="alert">
                      {compileErrors.join("\n")}
                    </div>
                  ) : null}

                  {securityWarnings.length > 0 ? (
                    <div className="security-warn-banner" role="status">
                      <AlertTriangle size={14} aria-hidden="true" />
                      <span>
                        安全提示：当前代码包含敏感能力（
                        {securityWarnings.map((w) => `${w.scope}:${w.label}`).join("、")}
                        ），请确认来源可信。
                      </span>
                    </div>
                  ) : null}

                  <details className="dev-tools"><summary>Dev-Link · 真机联调</summary><div className="devlink-bar">
                    <div className="push-mode-switch" role="tablist" aria-label="热推模式">
                      <button
                        type="button"
                        role="tab"
                        aria-selected={pushMode === "proxy"}
                        className={pushMode === "proxy" ? "active" : ""}
                        onClick={() => setPushMode("proxy")}
                        title="通过 Studio 服务端安全代理推送到公网 HTTPS 宿主（防 SSRF + 审计）"
                      >
                        服务端代理
                      </button>
                      <button
                        type="button"
                        role="tab"
                        aria-selected={pushMode === "direct"}
                        className={pushMode === "direct" ? "active" : ""}
                        onClick={() => setPushMode("direct")}
                        title="服务端打包签名后，由当前浏览器直连你的本机 127.0.0.1:8791"
                      >
                        浏览器直推
                      </button>
                    </div>
                    <input
                      type="url"
                      value={hostUrl}
                      onChange={(e) => setHostUrl(e.target.value)}
                      placeholder={
                        pushMode === "direct"
                          ? "本机宿主地址 (如 http://127.0.0.1:8791)"
                          : "公网 HTTPS 宿主地址 (如 https://omni.example.com)"
                      }
                      aria-label="目标宿主地址"
                    />
                    <input
                      type="password"
                      value={devToken}
                      onChange={(e) => setDevToken(e.target.value)}
                      placeholder="宿主 Dev Token（必填）"
                      aria-label="热推令牌"
                    />
                    <button
                      type="button"
                      disabled={!canDevelop || !canManageWorkspace(activeWs)}
                      onClick={() => void handleHotPushToHost()}
                      className="btn-obsidian sm"
                    >
                      <Send size={13} aria-hidden="true" />
                      <span>热推到真机</span>
                    </button>
                  </div></details>
                </>
              ) : (
                <div className="ide-starter-stage">
                  <div className="ide-starter-head">
                    <span className="specimen-index">快速启动模板</span>
                    <h2>选择任意官方模板开始创作</h2>
                    <p>即使清空了全部本地工程，内置 7 套全栈模板也永久可用，亦可一键恢复全部官方示例。</p>
                    <button
                      type="button"
                      onClick={() => void handleRestoreOfficialWorkspaces()}
                      className="btn-obsidian sm"
                    >
                      <RotateCcw size={14} />
                      <span>一键恢复全部官方示例</span>
                    </button>
                  </div>
                  <div className="tpl-card-grid">
                    {WORKSPACE_TEMPLATES.map((tpl) => (
                      <button
                        key={tpl.id}
                        type="button"
                        onClick={() => void handleCreateFromTemplate(tpl.id)}
                        className="tpl-launch-card"
                      >
                        <span className="specimen-index">{tpl.tag}</span>
                        <strong>{tpl.label}</strong>
                        <span>{tpl.desc}</span>
                      </button>
                    ))}
                  </div>
                </div>
              )}
            </section>

            <section className={`ide-pane ide-preview ${mobileIdePane === "preview" ? "mobile-show" : ""}`}>
              {activeWs ? (
                <React.Suspense fallback={<div className="empty-well" role="status">正在加载交互预览…</div>}>
                  <LiveKernelSimulator
                    manifest={activeWs.manifest}
                    compiledClientMjs={compiledMjs}
                    styleCss={activeWs.styleCss}
                    shaderGlsl={activeWs.shaderGlsl}
                    initialDark={polarity === "dark"}
                    onSelectRegionForXRay={(regionId) => {
                      showToast(`已选中槽位 ${regionId}，可在左侧一键注入代码`);
                    }}
                  />
                </React.Suspense>
              ) : (
                <div className="empty-well">
                  <p>新建或恢复任意模板工程后，右侧将立即启动真机微内核沙箱预览。</p>
                </div>
              )}
            </section>
          </div>
            </>
          )}
        </main>
      ) : null}

      {/* TAB 4: MICROKERNEL SPECIFICATION */}
      {nav === "spec" ? (
        <main className="page-shell">
          <section className="subpage-head">
            <span className="specimen-index">SDK V0.3</span>
            <h1>OmniKernel 全栈微内核接入规范</h1>
            <p>
              宿主仅保留稳定内核与扩展槽位，所有主题、壳层布局、侧边栏形态、状态栏探针与服务端 RPC 均以标准{" "}
              <code>.omni-pkg</code> 包热插拔交付，免重启、免重新发布宿主。
            </p>
          </section>

          <div className="spec-grid">
            <article className="spec-card">
              <div className="spec-card-ico">
                <Layers size={18} />
              </div>
              <span className="specimen-index">01 / UI REGIONS</span>
              <h2>三级界面控制权（增 · 包 · 换）</h2>
              <p>
                <code>ctx.ui.contributeSlot</code> 增量添加状态栏/工作台 Tab/菜单；
                <code>ctx.ui.wrapRegion</code> 洋葱包裹现有模块（如增强输入框）；
                <code>ctx.ui.replaceRegion</code> 配合 <code>overrides</code> 整块接管侧边栏、顶栏乃至主壳层，异常熔断或停用毫秒级自动回退。
              </p>
            </article>

            <article className="spec-card">
              <div className="spec-card-ico">
                <Cpu size={18} />
              </div>
              <span className="specimen-index">02 / FULL-STACK ISOMORPHIC</span>
              <h2>前后端 + 3D 着色器同包分发</h2>
              <p>
                单个 <code>.omni-pkg</code>（SHA256 完整性校验）可同时打包 <code>dist/client.mjs</code>、
                <code>dist/server.mjs</code>、<code>dist/client.css</code> 与 <code>shaders/main.glsl</code>，宿主后端自动挂载{" "}
                <code>/api/plugins/:id/rpc/*</code> 动态路由，零重启热加载。
              </p>
            </article>

            <article className="spec-card">
              <div className="spec-card-ico">
                <Sliders size={18} />
              </div>
              <span className="specimen-index">03 / THEME MIGRATION</span>
              <h2>主题中心完整解耦迁移</h2>
              <p>
                原本内置在 Codex Omni 中的双极性配色、壳层布局、材质风格、顶栏组件、本地背景图上传与 8 套真 3D WebGL
                着色器均已通过「主题工坊」独立化创作；宿主端只保留轻量引擎与一键应用。
              </p>
            </article>

            <article className="spec-card">
              <div className="spec-card-ico">
                <Sparkles size={18} />
              </div>
              <span className="specimen-index">04 / SAFE MODE &amp; RECOVERY</span>
              <h2>熔断隔离与安全模式</h2>
              <p>
                每个插件区域均受 <code>RegionFaultBoundary</code> 保护；宿主 URL 附加 <code>?safeMode=1</code>{" "}
                可绕过全部外部插件并瞬间恢复原生工作台，确保任何第三方扩展都无法锁死主站。
              </p>
            </article>
          </div>
        </main>
      ) : null}

      {/* Package Detail Modal (keeps cards ultra-clean without losing any metadata or action) */}
      {detailPkg ? (
        <div
          className="modal-backdrop"
          role="dialog"
          aria-modal="true"
          aria-label={`${detailPkg.name} 详情`}
          onClick={() => setDetailPkg(null)}
        >
          <div className="modal-card" onClick={(e) => e.stopPropagation()}>
            <div className="drawer-head">
              <div className="drawer-title-group">
                <span className="soft-tag" style={{ width: "fit-content" }}>
                  {CATEGORY_LABELS[detailPkg.category] ?? detailPkg.kind}
                </span>
                <h3>{detailPkg.name}</h3>
                <span className="drawer-meta">
                  <code>{detailPkg.id}</code>
                </span>
              </div>
              <button
                type="button"
                className="btn-icon-close"
                aria-label="关闭详情"
                onClick={() => setDetailPkg(null)}
              >
                <X size={17} />
              </button>
            </div>

            <div className="detail-preview-frame">
              <PackageArtPreview pkg={detailPkg} isDark={polarity === "dark"} highRes forceLive={detailLive} />
              {!packageCover(detailPkg.manifest.marketplace) && (detailPkg.kind === "theme" || detailPkg.category === "theme-shader") &&
              (detailPkg.manifest.contributes.shaders.length > 0 ||
                packageAssetFile(detailPkg.manifest.contributes.themes[0]?.layoutConfig?.canvasBgMedia)?.endsWith(".svg")) ? (
                <button
                  type="button"
                  className="motion-toggle-pill"
                  onClick={() => setDetailLive((v) => !v)}
                  aria-pressed={detailLive}
                >
                  {detailLive ? <Pause size={12} /> : <Play size={12} />}
                  <span>{detailLive ? "动态" : "静态"}</span>
                </button>
              ) : null}
            </div>

            <p className="plate-desc">{detailPkg.description}</p>

            <div className="detail-kv-grid">
              <div className="detail-kv">
                <span>作者</span>
                <strong>{detailPkg.author}</strong>
              </div>
              <div className="detail-kv">
                <span>版本</span>
                <strong>v{detailPkg.version}</strong>
              </div>
              <div className="detail-kv">
                <span>下载次数</span>
                <strong>{detailPkg.downloads}</strong>
              </div>
            </div>

            {detailPkg.overrides.length > 0 || detailPkg.permissions.length > 0 ? (
              <div className="pkg-chips">
                {detailPkg.overrides.map((ov) => (
                  <span key={ov} className="chip-override">
                    <Layers size={11} aria-hidden="true" /> 接管 {ov}
                  </span>
                ))}
                {detailPkg.permissions.map((perm) => (
                  <span key={perm} className="chip-perm">
                    {perm}
                  </span>
                ))}
              </div>
            ) : null}

            <div className="detail-action-bar">
              <button
                type="button"
                onClick={() => void openMarketplaceLivePreview(detailPkg)}
                className="btn-obsidian"
              >
                <Play size={14} />
                <span>打开沙箱预览</span>
              </button>
              <button
                type="button"
                onClick={() => void handleForkFromMarketplace(detailPkg)}
                className="btn-hairline sm"
              >
                <GitFork size={14} />
                <span>二开</span>
              </button>
              <button
                type="button"
                onClick={() => void openVersionsModal(detailPkg)}
                className="btn-quiet sm"
              >
                <History size={14} />
                <span>版本</span>
              </button>
              <a
                href={toRelativeUrl(detailPkg.downloadUrl)}
                className="btn-quiet sm"
              >
                <Download size={14} />
                <span>下载</span>
              </a>
              {canManagePackage(detailPkg) ? (
                <button
                  type="button"
                  onClick={() => void handleDeleteMarketplacePackage(detailPkg)}
                  className="btn-quiet sm danger-ghost"
                >
                  <Trash2 size={14} />
                  <span>下架</span>
                </button>
              ) : null}
            </div>
          </div>
        </div>
      ) : null}

      {/* Starter Template Library Modal */}
      {templateDrawerOpen ? (
        <div
          className="modal-backdrop"
          role="dialog"
          aria-modal="true"
          aria-label="内置全栈创作模板库"
          onClick={() => setTemplateDrawerOpen(false)}
        >
          <div className="modal-card wide" onClick={(e) => e.stopPropagation()}>
            <div className="drawer-head">
              <div>
                <span className="specimen-index">7 套内置模板</span>
                <h3>选择模板一键新建全栈工程</h3>
              </div>
              <button
                type="button"
                className="btn-icon-close"
                aria-label="关闭模板库"
                onClick={() => setTemplateDrawerOpen(false)}
              >
                <X size={17} />
              </button>
            </div>
            <div className="tpl-card-grid">
              {WORKSPACE_TEMPLATES.map((tpl) => (
                <button
                  key={tpl.id}
                  type="button"
                  onClick={() => void handleCreateFromTemplate(tpl.id)}
                  className="tpl-launch-card"
                >
                  <span className="specimen-index">{tpl.tag}</span>
                  <strong>{tpl.label}</strong>
                  <span>{tpl.desc}</span>
                </button>
              ))}
            </div>
          </div>
        </div>
      ) : null}

      {/* Live Sandbox Preview Modal (Clean White Elevated Window, Zero Fake Traffic Lights) */}
      {previewPkg ? (
        <div
          className="modal-backdrop sandbox-modal-backdrop"
          role="dialog"
          aria-modal="true"
          aria-label={`实时预览 ${previewPkg.pkg.name}`}
          onClick={() => setPreviewPkg(null)}
        >
          <div className="sandbox-modal-card" onClick={(e) => e.stopPropagation()}>
            <div className="drawer-head sandbox-drawer-head">
              <div className="sandbox-top-row">
                <span className="soft-tag">
                  <span className="live-signal-dot" aria-hidden="true" />
                  实时微内核沙箱
                </span>
                <div className="drawer-actions">
                  <button
                    type="button"
                    onClick={() => void handleForkFromMarketplace(previewPkg.pkg)}
                    className="btn-hairline sm"
                  >
                    <GitFork size={14} />
                    <span>二开</span>
                  </button>
                  <a href={toRelativeUrl(previewPkg.pkg.downloadUrl)} className="btn-obsidian sm">
                    <Download size={14} />
                    <span className="sim-lbl-full">下载 .omni-pkg</span>
                    <span className="sim-lbl-short">下载</span>
                  </a>
                  <button
                    type="button"
                    onClick={() => setPreviewPkg(null)}
                    className="btn-icon-close"
                    aria-label="关闭沙箱预览"
                  >
                    <X size={17} />
                  </button>
                </div>
              </div>
              <div className="drawer-title-group">
                <h3>{previewPkg.pkg.name}</h3>
                <span className="drawer-meta">
                  <code>{previewPkg.pkg.id}</code> · v{previewPkg.pkg.version}
                </span>
              </div>
            </div>
            {previewPkg.securityWarnings && previewPkg.securityWarnings.length > 0 ? (
              <div className="security-warn-banner" role="status" style={{ marginBottom: 8 }}>
                <AlertTriangle size={14} aria-hidden="true" />
                <span>
                  该插件包含敏感 API（
                  {previewPkg.securityWarnings.map((w) => `${w.scope}:${w.label}`).join("、")}
                  ）。
                  {!previewPkg.pkg.isOfficial && !previewPkg.pkg.id.startsWith("official.")
                    ? " 第三方插件代码会在当前浏览器预览上下文运行，请确认可信。"
                    : ""}
                </span>
              </div>
            ) : null}
            <React.Suspense fallback={<div className="empty-well" role="status">正在加载交互预览…</div>}>
              <LiveKernelSimulator
                manifest={previewPkg.pkg.manifest}
                compiledClientMjs={previewPkg.clientMjs}
                styleCss={previewPkg.styleCss}
                shaderGlsl={previewPkg.shaderGlsl}
                packageRef={{ id: previewPkg.pkg.id, version: previewPkg.pkg.version, sha256: previewPkg.pkg.sha256 }}
                initialDark={polarity === "dark"}
              />
            </React.Suspense>
          </div>
        </div>
      ) : null}

      {/* Version History Modal */}
      {versionsModal ? (
        <div
          className="modal-backdrop"
          role="dialog"
          aria-modal="true"
          aria-label="插件版本历史"
          onClick={() => setVersionsModal(null)}
        >
          <div className="modal-card" onClick={(e) => e.stopPropagation()}>
            <div className="drawer-head">
              <div>
                <span className="specimen-index">版本历史</span>
                <h3>{versionsModal.pkg.name}</h3>
              </div>
              <button
                type="button"
                className="btn-icon-close"
                aria-label="关闭版本弹窗"
                onClick={() => setVersionsModal(null)}
              >
                <X size={17} />
              </button>
            </div>
            {versionsModal.loading ? (
              <p className="muted-copy">正在加载历史版本...</p>
            ) : versionsModal.versions.length === 0 ? (
              <p className="muted-copy">暂无历史版本记录</p>
            ) : (
              <div className="version-list">
                {versionsModal.versions.map((ver) => (
                  <div key={ver.version} className="version-row">
                    <div>
                      <div className="version-title">
                        v{ver.version}
                        {ver.version === versionsModal.pkg.version ? (
                          <span className="chip-override" style={{ marginLeft: 8 }}>
                            最新
                          </span>
                        ) : null}
                      </div>
                      <div className="version-meta">
                        <code>{ver.sha256.slice(0, 16)}…</code> ·{" "}
                        {new Date(ver.createdAt).toLocaleString()}
                      </div>
                    </div>
                    <a href={toRelativeUrl(ver.downloadUrl)} className="btn-hairline sm">
                      <Download size={14} />
                      <span>下载</span>
                    </a>
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>
      ) : null}

      {/* Auth & Account Modal */}
      {authModalOpen ? (
        <AuthModal
          status={authStatus}
          initialMessage={authModalHint}
          onClose={() => setAuthModalOpen(false)}
          onAuthenticated={async (user) => {
            await fetchAuthStatus();
            await fetchWorkspaces();
            showToast(`欢迎，${user.displayName}（${ROLE_LABELS[user.role]}）`);
          }}
          onLogout={async () => {
            await fetch("./api/auth/logout", { method: "POST", credentials: "include" });
            await fetchAuthStatus();
            setWorkspaces([]);
            setActiveWs(null);
            setAuthModalOpen(false);
            showToast("已退出登录");
          }}
          onOpenAdmin={() => setAdminModalOpen(true)}
        />
      ) : null}

      {/* Admin RBAC & Audit Logs Modal */}
      {adminModalOpen && currentUser?.role === "admin" ? (
        <AdminRbacModal
          currentUserId={currentUser.id}
          onClose={() => setAdminModalOpen(false)}
          onSettingsChanged={fetchAuthStatus}
          onToast={showToast}
        />
      ) : null}

      {/* Mobile Bottom Navigation Bar */}
      <nav className="mobile-bottom-dock" aria-label="移动端底部导航">
        <button onClick={()=>setNav('home')} className={nav==='home'?'dock-btn active':'dock-btn'}><Home size={18}/>首页</button>
        <button
          type="button"
          onClick={() => setNav("marketplace")}
          className={`dock-btn ${nav === "marketplace" ? "active" : ""}`}
        >
          <LayoutGrid size={18} aria-hidden="true" />
          <span>市场</span>
        </button>
        <button
          type="button"
          onClick={() => setNav("themes")}
          className={`dock-btn ${nav === "themes" ? "active" : ""}`}
        >
          <Palette size={18} aria-hidden="true" />
          <span>主题</span>
        </button>
        <button
          type="button"
          onClick={() => setNav("studio")}
          className={`dock-btn ${nav === "studio" ? "active" : ""}`}
        >
          <Code2 size={18} aria-hidden="true" />
          <span>创作</span>
        </button>
        <button
          type="button"
          onClick={() => setNav("spec")}
          className={`dock-btn ${nav === "spec" ? "active" : ""}`}
        >
          <BookOpen size={18} aria-hidden="true" />
          <span>规范</span>
        </button>
      </nav>
    </div>
  );
}
