import {
  OFFICIAL_3D_SHADERS_CATALOG,
  type OmniMarketplacePackageSummary,
  type OmniPluginManifest
} from "@codex-omni/plugin-sdk";
import {
  ArrowUpRight,
  BookOpen,
  Code2,
  Cpu,
  Download,
  GitFork,
  History,
  Layers,
  LayoutGrid,
  Moon,
  Palette,
  Play,
  Plus,
  Rocket,
  RotateCcw,
  Search,
  Send,
  Sliders,
  Sparkles,
  Sun,
  Terminal,
  Trash2,
  X
} from "lucide-react";
import React, { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { LiveKernelSimulator } from "./LiveKernelSimulator";
import { BUILTIN_SPECIMEN_SHADERS, SpecimenShaderCanvas } from "./SpecimenStage";
import { ThemeStudioPanel } from "./ThemeStudioPanel";

type MainNavTab = "marketplace" | "themes" | "studio" | "spec";
type MobileIdePane = "workspaces" | "editor" | "preview";
type Polarity = "light" | "dark";

interface WorkspaceDto {
  id: string;
  name: string;
  manifest: OmniPluginManifest;
  clientTsx: string;
  serverTs: string;
  shaderGlsl: string;
  styleCss: string;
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
    label: "冰原行者 · 真 3D 电影着色器主题",
    desc: "含完整光线步进 GLSL 着色器与亮/暗双极性配色令牌"
  },
  {
    id: "hellfire-3d-theme",
    tag: "3D VFX",
    label: "恶灵骑士 · 真 3D 熔岩烈焰主题",
    desc: "体积黑体火焰特效搭配高对比指令分栏壳层预设"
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
    label: "雪峰云海 · 高原圣殿 3D 主题",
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
  { id: "all", label: "全部标本" },
  { id: "theme-shader", label: "3D 主题与着色器" },
  { id: "layout-sidebar", label: "侧栏与壳层" },
  { id: "statusbar-widget", label: "状态栏探针" },
  { id: "workbench-tool", label: "工作台视图" },
  { id: "ai-agent", label: "AI 扩展" }
];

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

/**
 * Safely injects a `ctx.*` snippet INSIDE `activate(ctx) { ... }` instead of
 * appending it at EOF (which caused `ReferenceError: ctx is not defined`).
 */
function injectSnippetIntoActivate(source: string, label: string, snippetCode: string): string {
  const indented = snippetCode
    .split("\n")
    .map((line) => `    ${line}`)
    .join("\n");
  const block = `\n    // --- ${label} ---\n${indented}\n`;

  // Match the final closing of `activate(ctx) { ... }` right before `});`
  const closingMatch = source.match(/\n(\s*\}\s*\n\s*\}\s*\)\s*;?\s*)$/);
  if (closingMatch && closingMatch.index !== undefined) {
    const insertAt = closingMatch.index;
    return `${source.slice(0, insertAt)}${block}${source.slice(insertAt)}`;
  }

  // Fallback: insert right before the last `}` inside activate if formatted inline
  const activateIdx = source.indexOf("activate(");
  if (activateIdx >= 0) {
    const lastBrace = source.lastIndexOf("}");
    const prevBrace = lastBrace > 0 ? source.lastIndexOf("}", lastBrace - 1) : -1;
    if (prevBrace > activateIdx) {
      return `${source.slice(0, prevBrace)}${block}  ${source.slice(prevBrace)}`;
    }
  }

  // If the file is blank or malformed, scaffold a valid plugin wrapper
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
  return BUILTIN_SPECIMEN_SHADERS.hellfire;
}

function PackageSpecimenBanner({
  pkg,
  index,
  isDark
}: {
  pkg: OmniMarketplacePackageSummary;
  index: number;
  isDark: boolean;
}) {
  const num = String(index + 1).padStart(2, "0");

  if (pkg.kind === "theme" || pkg.category === "theme-shader") {
    const has3d = pkg.manifest.contributes.shaders.length > 0;
    return (
      <div className="pkg-specimen specimen-shader">
        <SpecimenShaderCanvas glslSource={resolvePackageShader(pkg)} isDark={isDark} />
        <div className="specimen-overlay-top">
          <span className="specimen-chip">PLATE {num}</span>
          <span className="specimen-chip">{has3d ? "REALTIME 3D GLSL" : "EDITORIAL THEME"}</span>
        </div>
        <div className="specimen-overlay-bottom">
          <span>{pkg.enName ?? pkg.id}</span>
        </div>
      </div>
    );
  }

  if (pkg.kind === "ui-region" || pkg.category === "layout-sidebar") {
    return (
      <div className="pkg-specimen specimen-ui-wire">
        <div className="specimen-overlay-top">
          <span className="specimen-chip light">PLATE {num}</span>
          <span className="specimen-chip ink">REGION OVERRIDE</span>
        </div>
        <div className="wire-shell" aria-hidden="true">
          <div className="wire-sidebar">
            <span className="wire-pill active" />
            <span className="wire-pill" />
            <span className="wire-pill" />
            <div className="wire-rail-lines">
              <span />
              <span />
              <span />
            </div>
          </div>
          <div className="wire-stage">
            <div className="wire-bar" />
            <div className="wire-card" />
            <div className="wire-input" />
          </div>
        </div>
      </div>
    );
  }

  if (pkg.kind === "fullstack" || pkg.category === "statusbar-widget") {
    return (
      <div className="pkg-specimen specimen-telemetry">
        <div className="specimen-overlay-top">
          <span className="specimen-chip">PLATE {num}</span>
          <span className="specimen-chip">CLIENT + SERVER RPC</span>
        </div>
        <div className="telemetry-bars" aria-hidden="true">
          <div className="tel-metric">
            <span>GPU VRAM</span>
            <strong>18.4 / 24 GB</strong>
            <div className="tel-track">
              <div className="tel-fill" style={{ width: "76%" }} />
            </div>
          </div>
          <div className="tel-metric">
            <span>INFERENCE</span>
            <strong>142 tok/s</strong>
            <div className="tel-track">
              <div className="tel-fill signal" style={{ width: "84%" }} />
            </div>
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className="pkg-specimen specimen-workbench">
      <div className="specimen-overlay-top">
        <span className="specimen-chip light">PLATE {num}</span>
        <span className="specimen-chip ink">WORKBENCH VIEW</span>
      </div>
      <div className="wb-diagram" aria-hidden="true">
        <div className="wb-tab-row">
          <span className="wb-tab">文件</span>
          <span className="wb-tab">终端</span>
          <span className="wb-tab active">SQL &amp; HTTP</span>
        </div>
        <div className="wb-code-lines">
          <span>SELECT id, status FROM sessions LIMIT 8;</span>
          <span className="ok">200 OK · 4.2ms · 8 rows</span>
        </div>
      </div>
    </div>
  );
}

export function App() {
  const [polarity, setPolarity] = useState<Polarity>(readInitialPolarity);
  const [nav, setNav] = useState<MainNavTab>("marketplace");
  const [mobileIdePane, setMobileIdePane] = useState<MobileIdePane>("editor");
  const [category, setCategory] = useState("all");
  const [query, setQuery] = useState("");
  const [packages, setPackages] = useState<OmniMarketplacePackageSummary[]>([]);
  const [featuredIdx, setFeaturedIdx] = useState(0);
  const [stagePointer, setStagePointer] = useState({ x: 0.5, y: 0.5 });
  const [toyShaderIdx, setToyShaderIdx] = useState(0);
  const [toyPointer, setToyPointer] = useState({ x: 0.5, y: 0.5 });
  const [templateDrawerOpen, setTemplateDrawerOpen] = useState(false);

  const [previewPkg, setPreviewPkg] = useState<{
    pkg: OmniMarketplacePackageSummary;
    clientMjs: string;
    styleCss?: string | undefined;
    shaderGlsl?: string | undefined;
  } | null>(null);
  const [versionsModal, setVersionsModal] = useState<{
    pkg: OmniMarketplacePackageSummary;
    versions: PackageVersionDto[];
    loading: boolean;
  } | null>(null);

  // Studio IDE states
  const [workspaces, setWorkspaces] = useState<WorkspaceDto[]>([]);
  const [activeWs, setActiveWs] = useState<WorkspaceDto | null>(null);
  const [editorFile, setEditorFile] = useState<"client" | "server" | "shader" | "style" | "manifest">("client");
  const [newTemplateKind, setNewTemplateKind] = useState("sidebar-override");
  const [manifestDraft, setManifestDraft] = useState("");
  const [compiledMjs, setCompiledMjs] = useState("");
  const [compileErrors, setCompileErrors] = useState<string[]>([]);
  const [hostUrl, setHostUrl] = useState("http://127.0.0.1:8791");
  const [devToken, setDevToken] = useState("");
  const [toast, setToast] = useState<string | null>(null);

  const searchInputRef = useRef<HTMLInputElement | null>(null);

  const showToast = useCallback((msg: string) => {
    setToast(msg);
    window.setTimeout(() => setToast(null), 3600);
  }, []);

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
      meta.setAttribute("content", polarity === "dark" ? "#0c0c0d" : "#ffffff");
    }
  }, [polarity]);

  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      const target = e.target as HTMLElement | null;
      const isEditing =
        target?.tagName === "INPUT" ||
        target?.tagName === "TEXTAREA" ||
        target?.tagName === "SELECT" ||
        target?.isContentEditable;

      if (e.key === "Escape") {
        if (previewPkg) setPreviewPkg(null);
        else if (versionsModal) setVersionsModal(null);
        else if (templateDrawerOpen) setTemplateDrawerOpen(false);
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
  }, [previewPkg, versionsModal, templateDrawerOpen]);

  const fetchMarketplace = useCallback(async () => {
    const params = new URLSearchParams();
    if (category !== "all") params.set("category", category);
    if (query.trim()) params.set("q", query.trim());
    const res = await fetch(`./api/registry/packages?${params.toString()}`);
    const data = (await res.json()) as { packages: OmniMarketplacePackageSummary[] };
    setPackages(data.packages ?? []);
  }, [category, query]);

  const compileDraft = useCallback(async (clientTsx: string, serverTs: string) => {
    const res = await fetch("./api/compile", {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({ clientTsx, serverTs })
    });
    const data = (await res.json()) as { ok: boolean; clientMjs?: string; errors: string[] };
    if (data.ok) {
      setCompiledMjs(data.clientMjs ?? "");
      setCompileErrors([]);
    } else {
      setCompileErrors(data.errors);
    }
  }, []);

  const selectWorkspace = useCallback(
    (ws: WorkspaceDto) => {
      setActiveWs(ws);
      setManifestDraft(JSON.stringify(ws.manifest, null, 2));
      void compileDraft(ws.clientTsx, ws.serverTs);
    },
    [compileDraft]
  );

  const fetchWorkspaces = useCallback(async () => {
    const res = await fetch("./api/workspaces");
    const data = (await res.json()) as { workspaces: WorkspaceDto[] };
    setWorkspaces(data.workspaces ?? []);
    if (!activeWs && data.workspaces?.[0]) {
      selectWorkspace(data.workspaces[0]);
    }
  }, [activeWs, selectWorkspace]);

  useEffect(() => {
    void fetchMarketplace();
  }, [fetchMarketplace]);

  useEffect(() => {
    void fetchWorkspaces();
  }, [fetchWorkspaces]);

  // Prefer showcasing a vivid 3D shader specimen first on the opening plate
  const orderedPackages = useMemo(() => {
    const copy = [...packages];
    copy.sort((a, b) => {
      const a3d = a.manifest.contributes.shaders.length > 0 ? 1 : 0;
      const b3d = b.manifest.contributes.shaders.length > 0 ? 1 : 0;
      return b3d - a3d;
    });
    return copy;
  }, [packages]);

  const featuredPkg = useMemo(() => {
    if (orderedPackages.length === 0) return null;
    return orderedPackages[featuredIdx % orderedPackages.length] ?? orderedPackages[0];
  }, [orderedPackages, featuredIdx]);

  const openMarketplaceLivePreview = async (pkg: OmniMarketplacePackageSummary) => {
    const res = await fetch(`./api/registry/packages/${encodeURIComponent(pkg.id)}`);
    const data = (await res.json()) as { clientMjs: string; styleCss?: string };
    setPreviewPkg({
      pkg,
      clientMjs: data.clientMjs,
      styleCss: data.styleCss,
      shaderGlsl: pkg.manifest.contributes.shaders[0]?.fragmentShader ?? ""
    });
  };

  const openVersionsModal = async (pkg: OmniMarketplacePackageSummary) => {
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

  const handleCreateFromTemplate = async (template: string) => {
    const res = await fetch("./api/workspaces", {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({ template })
    });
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
    const res = await fetch("./api/workspaces/restore-defaults", { method: "POST" });
    const data = (await res.json()) as {
      ok: boolean;
      restored?: number;
      workspaces?: WorkspaceDto[];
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
      showToast("恢复官方示例工程失败");
    }
  };

  const handleDeleteWorkspace = async (ws: WorkspaceDto) => {
    const res = await fetch(`./api/workspaces/${encodeURIComponent(ws.id)}`, {
      method: "DELETE"
    });
    if (!res.ok) {
      showToast(`删除失败: ${ws.id}`);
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

  const handleForkFromMarketplace = async (pkg: OmniMarketplacePackageSummary) => {
    const suffix = Math.floor(100 + Math.random() * 899);
    const newId = `custom.${pkg.id.split(".").pop() ?? "plugin"}-${suffix}`;
    const res = await fetch("./api/workspaces/fork", {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({
        sourcePackageId: pkg.id,
        newId,
        newName: `${pkg.name} · 二开版`,
        author: "Studio Creator"
      })
    });
    const data = (await res.json()) as { ok: boolean; workspace?: WorkspaceDto; error?: string };
    if (data.ok && data.workspace) {
      await fetchWorkspaces();
      selectWorkspace(data.workspace);
      setPreviewPkg(null);
      setNav("studio");
      setMobileIdePane("editor");
      showToast(`已派生工程 ${data.workspace.id}`);
    } else {
      showToast(`派生失败: ${data.error ?? "未知错误"}`);
    }
  };

  const handleSaveAndCompile = async () => {
    if (!activeWs) return;
    try {
      const parsedManifest = JSON.parse(manifestDraft) as OmniPluginManifest;
      const res = await fetch(`./api/workspaces/${encodeURIComponent(activeWs.id)}`, {
        method: "PUT",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({
          manifest: parsedManifest,
          clientTsx: activeWs.clientTsx,
          serverTs: activeWs.serverTs,
          shaderGlsl: activeWs.shaderGlsl,
          styleCss: activeWs.styleCss
        })
      });
      const data = (await res.json()) as {
        ok: boolean;
        workspace?: WorkspaceDto;
        compiled?: { clientMjs?: string; errors: string[] };
        error?: string;
      };
      if (data.workspace) {
        setActiveWs(data.workspace);
        setManifestDraft(JSON.stringify(data.workspace.manifest, null, 2));
      }
      if (data.compiled?.clientMjs) setCompiledMjs(data.compiled.clientMjs);
      setCompileErrors(data.compiled?.errors ?? (data.error ? [data.error] : []));
      if (data.ok) showToast("已保存并完成实时编译");
    } catch (err) {
      setCompileErrors([`manifest.json 语法错误: ${err instanceof Error ? err.message : String(err)}`]);
    }
  };

  const publishPayloadToMarketplace = async (payload: {
    manifest: OmniPluginManifest;
    clientTsx: string;
    serverTs: string;
    shaderGlsl: string;
    styleCss: string;
  }) => {
    const res = await fetch("./api/registry/publish", {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify(payload)
    });
    const data = (await res.json()) as { ok: boolean; error?: string };
    if (data.ok) {
      await fetchMarketplace();
      showToast(`已发布 ${payload.manifest.name} (v${payload.manifest.version}) 到标本展馆`);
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

  const handleOpenThemeInIde = async (payload: {
    manifest: OmniPluginManifest;
    clientTsx: string;
    shaderGlsl: string;
    styleCss: string;
  }) => {
    const res = await fetch("./api/workspaces", {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({ template: "theme-3d-shader" })
    });
    const created = (await res.json()) as { ok: boolean; workspace?: WorkspaceDto };
    if (created.ok && created.workspace) {
      const savedRes = await fetch(`./api/workspaces/${encodeURIComponent(created.workspace.id)}`, {
        method: "PUT",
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
    }
  };

  const handleHotPushToHost = async () => {
    if (!activeWs) return;
    await handleSaveAndCompile();
    const res = await fetch(`./api/workspaces/${encodeURIComponent(activeWs.id)}/dev-push`, {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({ hostUrl, devToken })
    });
    const data = (await res.json()) as { ok: boolean; sha256?: string; error?: string };
    if (data.ok) {
      showToast(`已热推送至宿主 ${hostUrl} (SHA256: ${data.sha256?.slice(0, 10)})`);
    } else {
      showToast(`真机热推提示: ${data.error ?? "请确认宿主已开启热推接口"}`);
    }
  };

  const activeToyShader = OFFICIAL_3D_SHADERS_CATALOG[toyShaderIdx % OFFICIAL_3D_SHADERS_CATALOG.length]!;

  return (
    <div className="studio-app">
      {/* Top Monochrome Monograph Rail */}
      <header className="studio-topbar">
        <div className="topbar-inner">
          <div className="brand-block">
            <span className="brand-mark" aria-hidden="true">
              <span className="bm-cell" />
              <span className="bm-cell" />
              <span className="bm-cell" />
              <span className="bm-dot" />
            </span>
            <div className="brand-copy">
              <span className="brand-title">Codex Omni Studio</span>
              <span className="brand-sub">36 主题 · 26 动效 · 微内核插件平台</span>
            </div>
          </div>

          <nav className="desktop-nav" aria-label="主导航">
            <button
              type="button"
              onClick={() => setNav("marketplace")}
              className={`nav-tab ${nav === "marketplace" ? "active" : ""}`}
            >
              <LayoutGrid size={14} aria-hidden="true" />
              <span>标本展馆</span>
              <span className="nav-count">{packages.length}</span>
              <kbd className="keycap">1</kbd>
            </button>
            <button
              type="button"
              onClick={() => setNav("themes")}
              className={`nav-tab ${nav === "themes" ? "active" : ""}`}
            >
              <Palette size={14} aria-hidden="true" />
              <span>主题工坊</span>
              <kbd className="keycap">2</kbd>
            </button>
            <button
              type="button"
              onClick={() => setNav("studio")}
              className={`nav-tab ${nav === "studio" ? "active" : ""}`}
            >
              <Code2 size={14} aria-hidden="true" />
              <span>全栈创作台</span>
              <kbd className="keycap">3</kbd>
            </button>
            <button
              type="button"
              onClick={() => setNav("spec")}
              className={`nav-tab ${nav === "spec" ? "active" : ""}`}
            >
              <BookOpen size={14} aria-hidden="true" />
              <span>内核规范</span>
              <kbd className="keycap">4</kbd>
            </button>
          </nav>

          <div className="topbar-right">
            <button
              type="button"
              onClick={() => setPolarity((p) => (p === "light" ? "dark" : "light"))}
              className="polarity-toggle"
              aria-label={polarity === "light" ? "切换磨砂暗色" : "切换柔和亮色"}
              title="切换明暗主题 (快捷键 T)"
            >
              {polarity === "light" ? <Moon size={15} /> : <Sun size={15} />}
              <span className="polarity-label">{polarity === "light" ? "暗色" : "亮色"}</span>
              <kbd className="keycap">T</kbd>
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

      {/* TAB 1: MONOCHROME EXHIBITION WALL MARKETPLACE */}
      {nav === "marketplace" ? (
        <main className="page-shell">
          {/* macOS Liquid Glass Masthead */}
          <section className="exhibition-masthead">
            <div className="masthead-ledger-top">
              <span className="glass-status-pill">
                <span className="live-signal-dot" aria-hidden="true" />
                <span>36 套视觉主题 · 26 套实时动效 · OmniKernel SDK 0.3</span>
              </span>
              <span className="masthead-hint">macOS Liquid Glass 交互沙箱</span>
            </div>

            <div className="masthead-headline-row">
              <div className="masthead-copy-col">
                <h1 className="masthead-title">一切皆可插件化的创作工坊</h1>
                <p className="masthead-lead">
                  完整集成 Codex Omni 全部 <strong>36 套主题</strong>、<strong>26 套 WebGL 电影动效</strong>、全套壳层与顶栏自定义以及全栈微内核插件创作，所见即所得并一键打包
                  <code>.omni-pkg</code> 热加载生效。
                </p>
              </div>
              <div className="masthead-quick-ctas">
                <button
                  type="button"
                  onClick={() => setNav("themes")}
                  className="btn-macos-primary"
                >
                  <Palette size={16} />
                  <span>打开 36 主题与布局工坊</span>
                </button>
                <button
                  type="button"
                  onClick={() => setNav("studio")}
                  className="btn-glass-soft"
                >
                  <Code2 size={16} />
                  <span>进入全栈插件 IDE</span>
                </button>
              </div>
            </div>

            {/* Integrated Ledger Filter Bar */}
            <div className="ledger-filter-bar">
              <div className="search-shell">
                <Search size={16} className="search-ico" aria-hidden="true" />
                <input
                  ref={searchInputRef}
                  type="search"
                  value={query}
                  onChange={(e) => setQuery(e.target.value)}
                  placeholder="检索标本名称、3D 着色器、Arc 侧栏、SQL 调试舱..."
                  aria-label="检索插件与主题标本"
                />
                {query ? (
                  <button
                    type="button"
                    className="search-clear"
                    onClick={() => setQuery("")}
                    aria-label="清空搜索"
                  >
                    <X size={15} />
                  </button>
                ) : (
                  <kbd className="keycap search-kbd">/</kbd>
                )}
              </div>

              <div className="cat-scroll" role="tablist" aria-label="标本分类">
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
                  </button>
                ))}
              </div>
            </div>
          </section>

          {/* Opening Plate: 62/38 Edge-to-Edge Architectural Specimen Stage */}
          {featuredPkg ? (
            <section className="opening-plate" aria-label="开幕主展品舞台">
              <div
                className="plate-visual-col"
                onPointerMove={(e) => {
                  const rect = e.currentTarget.getBoundingClientRect();
                  setStagePointer({
                    x: Math.max(0, Math.min(1, (e.clientX - rect.left) / Math.max(1, rect.width))),
                    y: Math.max(0, Math.min(1, 1 - (e.clientY - rect.top) / Math.max(1, rect.height)))
                  });
                }}
              >
                <SpecimenShaderCanvas
                  glslSource={resolvePackageShader(featuredPkg)}
                  isDark={polarity === "dark"}
                  pointer={stagePointer}
                />
                <div className="plate-optical-hud" aria-hidden="true">
                  <span>
                    SPECIMEN {String((featuredIdx % orderedPackages.length) + 1).padStart(2, "0")} /{" "}
                    {String(orderedPackages.length).padStart(2, "0")}
                  </span>
                  <span>
                    X {stagePointer.x.toFixed(2)} · Y {stagePointer.y.toFixed(2)}
                  </span>
                </div>
              </div>

              <div className="plate-ledger-col">
                <div className="ledger-meta-top">
                  <span className="specimen-index">CURATED PLATE · v{featuredPkg.version}</span>
                  <code>{featuredPkg.id}</code>
                </div>

                <h2 className="plate-title">{featuredPkg.name}</h2>
                <p className="plate-desc">{featuredPkg.description}</p>

                <div className="plate-spec-table">
                  <div className="spec-kv">
                    <span>TYPE</span>
                    <strong>{featuredPkg.kind.toUpperCase()}</strong>
                  </div>
                  <div className="spec-kv">
                    <span>AUTHOR</span>
                    <strong>{featuredPkg.author}</strong>
                  </div>
                  <div className="spec-kv">
                    <span>VERIFY</span>
                    <strong>SHA-256 SIGNED</strong>
                  </div>
                </div>

                <div className="plate-cta-stack">
                  <button
                    type="button"
                    onClick={() => void openMarketplaceLivePreview(featuredPkg)}
                    className="btn-macos-primary full"
                  >
                    <Play size={15} />
                    <span>原地启动真机沙箱预览</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => setNav("themes")}
                    className="btn-glass-soft full"
                  >
                    <Palette size={15} />
                    <span>进入 36 主题与 26 动效工坊</span>
                  </button>
                </div>

                {/* Compact Index Switcher inside Ledger */}
                <div className="plate-mini-index" aria-label="切换主展品">
                  {orderedPackages.slice(0, 6).map((pkg, idx) => (
                    <button
                      key={pkg.id}
                      type="button"
                      onClick={() => setFeaturedIdx(idx)}
                      className={`mini-idx-row ${featuredPkg.id === pkg.id ? "active" : ""}`}
                    >
                      <span className="mini-idx-num">{String(idx + 1).padStart(2, "0")}</span>
                      <span className="mini-idx-name">{pkg.name}</span>
                      <ArrowUpRight size={13} className="mini-idx-arrow" aria-hidden="true" />
                    </button>
                  ))}
                </div>
              </div>
            </section>
          ) : null}

          {/* Exhibition Wall Catalog */}
          <section className="catalog-section" aria-label="全部展品目录">
            <div className="section-rule-head">
              <div>
                <span className="specimen-index">EXHIBITION WALL / ALL ARCHIVES</span>
                <h2>全部已签名扩展与 3D 视觉主题</h2>
              </div>
              <span className="catalog-counter">{orderedPackages.length} SPECIMENS</span>
            </div>

            {orderedPackages.length === 0 ? (
              <div className="empty-well">
                <p>当前检索条件下没有匹配的展品。</p>
                <button
                  type="button"
                  className="btn-hairline"
                  onClick={() => {
                    setCategory("all");
                    setQuery("");
                  }}
                >
                  重置筛选条件
                </button>
              </div>
            ) : (
              <div className="exhibition-wall-grid">
                {orderedPackages.map((pkg, idx) => (
                  <article
                    key={pkg.id}
                    className={`pkg-card ${idx % 4 === 0 || idx % 4 === 3 ? "is-wide" : "is-narrow"}`}
                    onPointerMove={(e) => {
                      const rect = e.currentTarget.getBoundingClientRect();
                      e.currentTarget.style.setProperty("--mx", `${e.clientX - rect.left}px`);
                      e.currentTarget.style.setProperty("--my", `${e.clientY - rect.top}px`);
                    }}
                  >
                    <PackageSpecimenBanner pkg={pkg} index={idx} isDark={polarity === "dark"} />

                    <div className="pkg-body">
                      <div className="pkg-meta-row">
                        <span className="pkg-num">{String(idx + 1).padStart(2, "0")}</span>
                        <code className="pkg-id">{pkg.id}</code>
                        <span className="pkg-ver">v{pkg.version}</span>
                      </div>

                      <h3 className="pkg-title">{pkg.name}</h3>
                      <p className="pkg-desc">{pkg.description}</p>

                      <div className="pkg-chips">
                        {pkg.overrides.map((ov) => (
                          <span key={ov} className="chip-override">
                            <Layers size={11} aria-hidden="true" /> 接管 {ov}
                          </span>
                        ))}
                        {pkg.permissions.map((perm) => (
                          <span key={perm} className="chip-perm">
                            {perm}
                          </span>
                        ))}
                      </div>

                      <div className="pkg-footer">
                        <div className="pkg-stats">
                          <span>{pkg.author}</span>
                          <span>/</span>
                          <span>{pkg.downloads} 次下载</span>
                          <span>/</span>
                          <span>SHA256</span>
                        </div>
                        <div className="pkg-actions">
                          <button
                            type="button"
                            onClick={() => void openMarketplaceLivePreview(pkg)}
                            className="btn-obsidian sm"
                          >
                            <Play size={13} />
                            <span>实时预览</span>
                          </button>
                          <button
                            type="button"
                            onClick={() => void handleForkFromMarketplace(pkg)}
                            className="btn-hairline sm"
                          >
                            <GitFork size={13} />
                            <span>二开</span>
                          </button>
                          <button
                            type="button"
                            onClick={() => void openVersionsModal(pkg)}
                            className="btn-quiet sm"
                            aria-label={`查看 ${pkg.name} 版本历史`}
                          >
                            <History size={13} />
                            <span>版本</span>
                          </button>
                          <a
                            href={toRelativeUrl(pkg.downloadUrl)}
                            className="btn-quiet sm"
                            aria-label={`下载 ${pkg.name}`}
                          >
                            <Download size={13} />
                            <span>下载</span>
                          </a>
                        </div>
                      </div>
                    </div>
                  </article>
                ))}
              </div>
            )}
          </section>

          {/* Playable Optical Shader Toy Footer (`second-toy-footer`) */}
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
              />
              <div className="toy-hud">
                <div>
                  <span className="toy-eyebrow">INTERACTIVE SHADER PLAYGROUND · CLICK TO CYCLE</span>
                  <strong>
                    {String(toyShaderIdx + 1).padStart(2, "0")} · {activeToyShader.name} (
                    {activeToyShader.enName})
                  </strong>
                </div>
                <div className="toy-dots" role="group" aria-label="切换互动着色器">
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
              <span>CODEX OMNI STUDIO · OMNIKERNEL SDK v0.3</span>
              <span>快捷键：/ 检索 · 1-4 切馆 · T 切白馆/暗房 · ESC 关弹窗</span>
            </div>
          </footer>
        </main>
      ) : null}

      {/* TAB 2: VISUAL THEME & APPEARANCE STUDIO */}
      {nav === "themes" ? (
        <main className="page-shell">
          <section className="subpage-head">
            <span className="specimen-index">VISUAL THEME &amp; APPEARANCE LAB</span>
            <h1>可视化主题与外观工坊</h1>
            <p>
              完整迁入 Codex Omni 全部 36 套主题风格、26 套实时 WebGL 电影动效、7 套壳层拓扑与 12 套工程首页形态、5
              大区域独立配色、自定义图片/GIF/MP4 壁纸与顶栏 7 项组件开关，所见即所得并一键打包发布为{" "}
              <code>.omni-pkg</code>。
            </p>
          </section>
          <ThemeStudioPanel
            onPublishTheme={publishPayloadToMarketplace}
            onOpenInIde={handleOpenThemeInIde}
          />
        </main>
      ) : null}

      {/* TAB 3: FULL-STACK PLUGIN IDE + PERMANENT TEMPLATE GALLERY */}
      {nav === "studio" ? (
        <main className="ide-shell">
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
              <span>真机预览</span>
            </button>
          </div>

          <div className="ide-grid">
            {/* Pane 1: Workspaces, Permanent Templates & Smart Snippets */}
            <aside className={`ide-pane ide-sidebar ${mobileIdePane === "workspaces" ? "mobile-show" : ""}`}>
              <div className="ide-sec-row">
                <span className="ide-sec-head">本地工程 ({workspaces.length})</span>
                <button
                  type="button"
                  onClick={() => void handleRestoreOfficialWorkspaces()}
                  className="ide-mini-link"
                  title="恢复已删除的官方示例工程"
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
                    <span>新建模板工程</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => setTemplateDrawerOpen(true)}
                    className="btn-hairline sm"
                  >
                    <span>全部模板 (8)</span>
                  </button>
                </div>
              </div>

              <div className="ws-list">
                {workspaces.length === 0 ? (
                  <div className="ws-empty-note">
                    暂无本地工程，可随时从上方 8 套内置模板新建或一键恢复官方示例。
                  </div>
                ) : (
                  workspaces.map((ws) => (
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
                        <div className="ws-id">{ws.id}</div>
                      </button>
                      <button
                        type="button"
                        aria-label={`删除工程 ${ws.name}`}
                        onClick={() => void handleDeleteWorkspace(ws)}
                        className="ws-del-btn"
                      >
                        <Trash2 size={14} />
                      </button>
                    </div>
                  ))
                )}
              </div>

              <div className="ide-sec-head" style={{ marginTop: 18 }}>
                智能注入代码片段（自动插入 activate 内部）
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

            {/* Pane 2: Code Editor or Instant Template Picker if Empty */}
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
                      <button
                        type="button"
                        onClick={() => void handleSaveAndCompile()}
                        className="btn-hairline sm"
                      >
                        <Terminal size={14} />
                        <span>保存编译</span>
                      </button>
                      <button
                        type="button"
                        onClick={() => void handlePublishToMarketplace()}
                        className="btn-obsidian sm"
                      >
                        <Rocket size={14} />
                        <span>发布展馆</span>
                      </button>
                    </div>
                  </div>

                  <textarea
                    spellCheck={false}
                    aria-label="插件源代码编辑器"
                    className="code-textarea"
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
                    onChange={(e) => {
                      const val = e.target.value;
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
                  />

                  {compileErrors.length > 0 ? (
                    <div className="compile-err" role="alert">
                      {compileErrors.join("\n")}
                    </div>
                  ) : null}

                  <div className="devlink-bar">
                    <span className="devlink-label">
                      <Send size={13} aria-hidden="true" /> 真机热推
                    </span>
                    <input
                      type="url"
                      value={hostUrl}
                      onChange={(e) => setHostUrl(e.target.value)}
                      placeholder="Codex Omni 地址 (如 http://127.0.0.1:8791)"
                      aria-label="目标宿主地址"
                    />
                    <input
                      type="password"
                      value={devToken}
                      onChange={(e) => setDevToken(e.target.value)}
                      placeholder="Dev Token (可选)"
                      aria-label="热推令牌"
                    />
                    <button
                      type="button"
                      onClick={() => void handleHotPushToHost()}
                      className="btn-obsidian sm"
                    >
                      热推到真机
                    </button>
                  </div>
                </>
              ) : (
                <div className="ide-starter-stage">
                  <div className="ide-starter-head">
                    <span className="specimen-index">QUICK START TEMPLATES</span>
                    <h2>选择任意官方模板，1 秒起航创作</h2>
                    <p>即使清空了全部本地工程，内置 8 套全栈模板也永久可用，亦可一键恢复全部官方示例。</p>
                    <button
                      type="button"
                      onClick={() => void handleRestoreOfficialWorkspaces()}
                      className="btn-obsidian sm"
                    >
                      <RotateCcw size={14} />
                      <span>一键恢复全部官方示例工程</span>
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

            {/* Pane 3: Live Kernel Simulator */}
            <section className={`ide-pane ide-preview ${mobileIdePane === "preview" ? "mobile-show" : ""}`}>
              {activeWs ? (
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
              ) : (
                <div className="empty-well">
                  <p>新建或恢复任意模板工程后，右侧将立即启动真机微内核沙箱预览。</p>
                </div>
              )}
            </section>
          </div>
        </main>
      ) : null}

      {/* TAB 4: MICROKERNEL SPECIFICATION */}
      {nav === "spec" ? (
        <main className="page-shell">
          <section className="subpage-head">
            <span className="specimen-index">ARCHITECTURE MONOGRAPH · SDK V0.3</span>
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

      {/* Starter Template Library Modal (Always Accessible) */}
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
                <span className="specimen-index">PERMANENT STARTER TEMPLATES · 8 BLUEPRINTS</span>
                <h3>选择模板一键新建全栈工程</h3>
              </div>
              <button
                type="button"
                className="btn-icon-close"
                aria-label="关闭模板库"
                onClick={() => setTemplateDrawerOpen(false)}
              >
                <X size={18} />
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

      {/* Live Sandbox Preview Modal (macOS Floating Liquid Glass Window) */}
      {previewPkg ? (
        <div
          className="modal-backdrop sandbox-modal-backdrop"
          role="dialog"
          aria-modal="true"
          aria-label={`实时预览 ${previewPkg.pkg.name}`}
          onClick={() => setPreviewPkg(null)}
        >
          <div className="sandbox-modal-card" onClick={(e) => e.stopPropagation()}>
            <div className="drawer-head">
              <div className="drawer-title-group">
                <div className="sandbox-head-row">
                  <div className="macos-lights" aria-hidden="true">
                    <span className="tl-red" />
                    <span className="tl-yellow" />
                    <span className="tl-green" />
                  </div>
                  <span className="specimen-index">
                    <span className="live-signal-dot" aria-hidden="true" /> LIVE SANDBOX WINDOW
                  </span>
                </div>
                <h3>{previewPkg.pkg.name}</h3>
                <span className="drawer-meta">
                  <code>{previewPkg.pkg.id}</code> · v{previewPkg.pkg.version}
                </span>
              </div>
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
                  <span>下载 .omni-pkg</span>
                </a>
                <button
                  type="button"
                  onClick={() => setPreviewPkg(null)}
                  className="btn-icon-close"
                  aria-label="关闭沙箱预览"
                >
                  <X size={18} />
                </button>
              </div>
            </div>
            <LiveKernelSimulator
              manifest={previewPkg.pkg.manifest}
              compiledClientMjs={previewPkg.clientMjs}
              styleCss={previewPkg.styleCss}
              shaderGlsl={previewPkg.shaderGlsl}
              initialDark={polarity === "dark"}
            />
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
                <span className="specimen-index">VERSION ARCHIVE</span>
                <h3>{versionsModal.pkg.name}</h3>
              </div>
              <button
                type="button"
                className="btn-icon-close"
                aria-label="关闭版本弹窗"
                onClick={() => setVersionsModal(null)}
              >
                <X size={18} />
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

      {/* Mobile Bottom Navigation Dock */}
      <nav className="mobile-bottom-dock" aria-label="移动端底部导航">
        <button
          type="button"
          onClick={() => setNav("marketplace")}
          className={`dock-btn ${nav === "marketplace" ? "active" : ""}`}
        >
          <LayoutGrid size={18} aria-hidden="true" />
          <span>展馆</span>
        </button>
        <button
          type="button"
          onClick={() => setNav("themes")}
          className={`dock-btn ${nav === "themes" ? "active" : ""}`}
        >
          <Palette size={18} aria-hidden="true" />
          <span>主题工坊</span>
        </button>
        <button
          type="button"
          onClick={() => setNav("studio")}
          className={`dock-btn ${nav === "studio" ? "active" : ""}`}
        >
          <Code2 size={18} aria-hidden="true" />
          <span>创作台</span>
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
