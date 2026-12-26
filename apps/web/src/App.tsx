import type {
  OmniMarketplacePackageSummary,
  OmniPluginManifest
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
  { id: "sidebar-override", label: "侧栏整块替换 (sidebar-override)" },
  { id: "statusbar-fullstack", label: "全栈状态栏探针 (statusbar-fullstack)" },
  { id: "workbench-tab", label: "右侧工作台视图 (workbench-tab)" },
  { id: "theme-3d-shader", label: "3D 着色器视觉主题 (theme-3d-shader)" }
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
    code: `// 在 manifest.json 中添加 "overrides": ["@omni-builtin/sidebar"]\nctx.ui.replaceRegion("shell.sidebar", () => (\n  <aside style={{ padding: 12 }}>自定义全功能侧边栏</aside>\n));`
  },
  "shell.statusbar": {
    label: "往底部状态栏注入挂件 (shell.statusbar)",
    code: `ctx.ui.registerStatusbarItem({\n  id: "my-metric",\n  alignment: "right",\n  priority: 100,\n  component: () => <span>自定义状态栏指标</span>\n});`
  },
  "shell.composer": {
    label: "包装增强底部输入框 (shell.composer)",
    code: `ctx.ui.wrapRegion("shell.composer", (Inner) => (props) => (\n  <div>\n    <div style={{ fontSize: 11, padding: "4px 8px" }}>自定义输入增强工具条</div>\n    <Inner {...props} />\n  </div>\n));`
  },
  "shell.workbench": {
    label: "新增右侧工作台业务视图 (workbench.right)",
    code: `ctx.ui.registerView({\n  id: "custom-panel",\n  container: "workbench.right",\n  title: "自定义业务面板",\n  component: () => <div style={{ padding: 12 }}>任意自定义业务面板</div>\n});`
  }
};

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
    return (
      <div className="pkg-specimen specimen-shader">
        <SpecimenShaderCanvas glslSource={resolvePackageShader(pkg)} isDark={isDark} />
        <div className="specimen-overlay-top">
          <span className="specimen-chip">SPECIMEN {num}</span>
          <span className="specimen-chip">WEBGL 3D</span>
        </div>
        <div className="specimen-overlay-bottom">
          <span>GLSL SHADER · DUAL POLARITY</span>
        </div>
      </div>
    );
  }

  if (pkg.kind === "ui-region" || pkg.category === "layout-sidebar") {
    return (
      <div className="pkg-specimen specimen-ui-wire">
        <div className="specimen-overlay-top">
          <span className="specimen-chip light">SPECIMEN {num}</span>
          <span className="specimen-chip accent">REGION OVERRIDE</span>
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
          <span className="specimen-chip">SPECIMEN {num}</span>
          <span className="specimen-chip">CLIENT + RPC</span>
        </div>
        <div className="telemetry-bars" aria-hidden="true">
          <div className="tel-metric">
            <span>VRAM</span>
            <strong>18.4 / 24 GB</strong>
            <div className="tel-track">
              <div className="tel-fill" style={{ width: "76%" }} />
            </div>
          </div>
          <div className="tel-metric">
            <span>THROUGHPUT</span>
            <strong>142 tok/s</strong>
            <div className="tel-track">
              <div className="tel-fill cyan" style={{ width: "84%" }} />
            </div>
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className="pkg-specimen specimen-workbench">
      <div className="specimen-overlay-top">
        <span className="specimen-chip light">SPECIMEN {num}</span>
        <span className="specimen-chip accent">WORKBENCH VIEW</span>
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

  // Sync light/dark polarity to document & theme-color meta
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
      meta.setAttribute("content", polarity === "dark" ? "#0f1217" : "#f4f5f7");
    }
  }, [polarity]);

  // Keyboard-first shortcuts (/, 1-4, T, Esc)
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
  }, [previewPkg, versionsModal]);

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

  const featuredPkg = useMemo(() => {
    if (packages.length === 0) return null;
    return packages[featuredIdx % packages.length] ?? packages[0];
  }, [packages, featuredIdx]);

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
      setEditorFile(template === "theme-3d-shader" ? "shader" : "client");
      setMobileIdePane("editor");
      showToast(`已创建工程 ${data.workspace.name}`);
    } else {
      showToast(`创建失败: ${data.error ?? "未知错误"}`);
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
      if (data.ok) showToast("已保存并完成 esbuild 编译");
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
      showToast(`已发布 ${payload.manifest.name} (v${payload.manifest.version}) 到插件广场`);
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

  return (
    <div className="studio-app">
      {/* Top Swiss Architectural Navigation Rail */}
      <header className="studio-topbar">
        <div className="topbar-inner">
          <div className="brand-block">
            <span className="brand-mark" aria-hidden="true">
              <span className="bm-cell" />
              <span className="bm-cell" />
              <span className="bm-cell" />
              <span className="bm-cell accent" />
            </span>
            <div className="brand-copy">
              <span className="brand-title">CODEX OMNI STUDIO</span>
              <span className="brand-sub">MICROKERNEL REGISTRY &amp; THEME LAB</span>
            </div>
          </div>

          <nav className="desktop-nav" aria-label="主导航">
            <button
              type="button"
              onClick={() => setNav("marketplace")}
              className={`nav-tab ${nav === "marketplace" ? "active" : ""}`}
            >
              <LayoutGrid size={15} aria-hidden="true" />
              <span>插件广场</span>
              <span className="nav-count">{packages.length}</span>
              <kbd className="keycap">1</kbd>
            </button>
            <button
              type="button"
              onClick={() => setNav("themes")}
              className={`nav-tab ${nav === "themes" ? "active" : ""}`}
            >
              <Palette size={15} aria-hidden="true" />
              <span>主题工坊</span>
              <kbd className="keycap">2</kbd>
            </button>
            <button
              type="button"
              onClick={() => setNav("studio")}
              className={`nav-tab ${nav === "studio" ? "active" : ""}`}
            >
              <Code2 size={15} aria-hidden="true" />
              <span>全栈创作台</span>
              <kbd className="keycap">3</kbd>
            </button>
            <button
              type="button"
              onClick={() => setNav("spec")}
              className={`nav-tab ${nav === "spec" ? "active" : ""}`}
            >
              <BookOpen size={15} aria-hidden="true" />
              <span>内核规范</span>
              <kbd className="keycap">4</kbd>
            </button>
          </nav>

          <div className="topbar-right">
            <button
              type="button"
              onClick={() => setPolarity((p) => (p === "light" ? "dark" : "light"))}
              className="polarity-toggle"
              aria-label={polarity === "light" ? "切换暗色画廊" : "切换亮色画廊"}
              title="切换明暗主题 (快捷键 T)"
            >
              {polarity === "light" ? <Moon size={16} /> : <Sun size={16} />}
              <span className="polarity-label">{polarity === "light" ? "暗色" : "亮色"}</span>
              <kbd className="keycap">T</kbd>
            </button>
          </div>
        </div>
      </header>

      {toast ? (
        <div className="studio-toast" role="status" aria-live="polite">
          <span>{toast}</span>
        </div>
      ) : null}

      {/* TAB 1: SWISS GALLERY MARKETPLACE */}
      {nav === "marketplace" ? (
        <main className="page-shell">
          {/* Monumental Centered Masthead */}
          <section className="masthead">
            <div className="masthead-eyebrow">
              <span>OMNIKERNEL SDK 0.3</span>
              <span className="eyebrow-sep">/</span>
              <span>SIGNED .OMNI-PKG ARCHIVE</span>
              <span className="eyebrow-sep">/</span>
              <span>HOT-SWAPPABLE HOST</span>
            </div>
            <h1 className="masthead-title">微内核插件广场与主题标本库</h1>
            <p className="masthead-lead">
              所有侧边栏壳层、状态栏探针、右侧工作台视图与真 3D WebGL 视觉主题，均在浏览器沙箱内真机可交互验证，一键导出
              <code>.omni-pkg</code> 热加载至任意 Codex Omni 实例。
            </p>

            {/* Primary Search CTA + Category Strip */}
            <div className="masthead-controls">
              <div className="search-shell">
                <Search size={17} className="search-ico" aria-hidden="true" />
                <input
                  ref={searchInputRef}
                  type="search"
                  value={query}
                  onChange={(e) => setQuery(e.target.value)}
                  placeholder="搜索 3D 着色器、Arc 侧栏、SQL 调试舱、GPU 状态栏..."
                  aria-label="搜索插件与主题"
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

              <div className="cat-scroll" role="tablist" aria-label="插件分类筛选">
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

          {/* Signature Centerpiece: Interactive Optical Crosshair Specimen Stage */}
          {featuredPkg ? (
            <section className="featured-stage" aria-label="精选活体标本舞台">
              <div
                className="stage-canvas-frame"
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
                {/* Optical Crosshair Reticle (pointer-fine desktop only) */}
                <div className="crosshair-layer" aria-hidden="true">
                  <div
                    className="crosshair-v"
                    style={{ left: `${(stagePointer.x * 100).toFixed(1)}%` }}
                  />
                  <div
                    className="crosshair-h"
                    style={{ top: `${((1 - stagePointer.y) * 100).toFixed(1)}%` }}
                  />
                  <span className="crosshair-coords">
                    X:{stagePointer.x.toFixed(2)} · Y:{stagePointer.y.toFixed(2)}
                  </span>
                </div>

                <div className="stage-hud-top">
                  <span className="hud-pill">FEATURED SPECIMEN · v{featuredPkg.version}</span>
                  <span className="hud-pill mono">{featuredPkg.id}</span>
                </div>

                <div className="stage-hud-bottom">
                  <div className="stage-caption">
                    <h2>{featuredPkg.name}</h2>
                    <p>{featuredPkg.description}</p>
                  </div>
                  <div className="stage-cta-row">
                    <button
                      type="button"
                      onClick={() => void openMarketplaceLivePreview(featuredPkg)}
                      className="btn-stage-primary"
                    >
                      <Play size={15} />
                      <span>启动真机沙箱预览</span>
                    </button>
                    <button
                      type="button"
                      onClick={() => setNav("themes")}
                      className="btn-stage-ghost"
                    >
                      <Palette size={15} />
                      <span>进入可视化主题工坊</span>
                    </button>
                  </div>
                </div>
              </div>

              {/* Horizontal Specimen Switcher Strip */}
              <div className="specimen-strip" role="list" aria-label="快速切换精选标本">
                {packages.map((pkg, idx) => (
                  <button
                    key={pkg.id}
                    type="button"
                    onClick={() => setFeaturedIdx(idx)}
                    className={`strip-cell ${featuredPkg.id === pkg.id ? "active" : ""}`}
                  >
                    <span className="strip-num">{String(idx + 1).padStart(2, "0")}</span>
                    <span className="strip-text">
                      <strong>{pkg.name}</strong>
                      <span>
                        {pkg.kind.toUpperCase()} · v{pkg.version}
                      </span>
                    </span>
                    <ArrowUpRight size={15} className="strip-arrow" aria-hidden="true" />
                  </button>
                ))}
              </div>
            </section>
          ) : null}

          {/* Modular Specimen Grid */}
          <section className="catalog-section" aria-label="扩展包目录">
            <div className="section-rule-head">
              <div>
                <span className="specimen-index">CATALOG INDEX</span>
                <h2>全部已签名扩展与视觉主题</h2>
              </div>
              <span className="catalog-counter">共 {packages.length} 项</span>
            </div>

            {packages.length === 0 ? (
              <div className="empty-well">
                <p>当前筛选条件下没有匹配的扩展包。</p>
                <button
                  type="button"
                  className="btn-outline-ink"
                  onClick={() => {
                    setCategory("all");
                    setQuery("");
                  }}
                >
                  重置筛选条件
                </button>
              </div>
            ) : (
              <div className="modular-grid">
                {packages.map((pkg, idx) => (
                  <article
                    key={pkg.id}
                    className={`pkg-card ${idx % 4 === 0 || idx % 4 === 3 ? "is-lead" : ""}`}
                  >
                    <PackageSpecimenBanner pkg={pkg} index={idx} isDark={polarity === "dark"} />

                    <div className="pkg-body">
                      <div className="pkg-meta-row">
                        <code className="pkg-id">{pkg.id}</code>
                        <span className="pkg-ver">v{pkg.version}</span>
                      </div>

                      <h3 className="pkg-title">{pkg.name}</h3>
                      <p className="pkg-desc">{pkg.description}</p>

                      <div className="pkg-chips">
                        {pkg.overrides.map((ov) => (
                          <span key={ov} className="chip-override">
                            <Layers size={12} aria-hidden="true" /> 接管 {ov}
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
                          <span>·</span>
                          <span>{pkg.downloads} 次下载</span>
                          <span>·</span>
                          <span>SHA256</span>
                        </div>
                        <div className="pkg-actions">
                          <button
                            type="button"
                            onClick={() => void openMarketplaceLivePreview(pkg)}
                            className="btn-solid-primary sm"
                          >
                            <Play size={14} />
                            <span>实时预览</span>
                          </button>
                          <button
                            type="button"
                            onClick={() => void handleForkFromMarketplace(pkg)}
                            className="btn-outline-ink sm"
                          >
                            <GitFork size={14} />
                            <span>二开</span>
                          </button>
                          <button
                            type="button"
                            onClick={() => void openVersionsModal(pkg)}
                            className="btn-ghost-ink sm"
                            aria-label={`查看 ${pkg.name} 版本历史`}
                          >
                            <History size={14} />
                            <span>版本</span>
                          </button>
                          <a
                            href={toRelativeUrl(pkg.downloadUrl)}
                            className="btn-ghost-ink sm"
                            aria-label={`下载 ${pkg.name}`}
                          >
                            <Download size={14} />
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
        </main>
      ) : null}

      {/* TAB 2: VISUAL THEME & APPEARANCE STUDIO (Migrated codex-omni Theme Center) */}
      {nav === "themes" ? (
        <main className="page-shell">
          <section className="subpage-head">
            <span className="specimen-index">VISUAL THEME &amp; APPEARANCE LAB</span>
            <h1>可视化主题与外观工坊</h1>
            <p>
              完整承接 Codex Omni 主题中心的配色、壳层布局（经典侧栏 / 顶栏 / Dock / 专注 / 指令分栏）、材质风格、自定义背景图与真 3D
              WebGL 着色器，所见即所得并一键发布为标准 <code>.omni-pkg</code>。
            </p>
          </section>
          <ThemeStudioPanel
            onPublishTheme={publishPayloadToMarketplace}
            onOpenInIde={handleOpenThemeInIde}
          />
        </main>
      ) : null}

      {/* TAB 3: FULL-STACK PLUGIN IDE + LIVE KERNEL SIMULATOR */}
      {nav === "studio" ? (
        <main className="ide-shell">
          {/* Mobile / Tablet Pane Switcher */}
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
            {/* Pane 1: Workspaces & Snippets */}
            <aside className={`ide-pane ide-sidebar ${mobileIdePane === "workspaces" ? "mobile-show" : ""}`}>
              <div className="ide-sec-head">本地创作工程 ({workspaces.length})</div>
              <div className="template-creator">
                <select
                  value={newTemplateKind}
                  onChange={(e) => setNewTemplateKind(e.target.value)}
                  className="studio-select"
                  aria-label="选择新建模板类型"
                >
                  {WORKSPACE_TEMPLATES.map((tpl) => (
                    <option key={tpl.id} value={tpl.id}>
                      {tpl.label}
                    </option>
                  ))}
                </select>
                <button
                  type="button"
                  onClick={() => void handleCreateFromTemplate(newTemplateKind)}
                  className="btn-solid-primary full"
                >
                  <Plus size={15} />
                  <span>新建模板工程</span>
                </button>
              </div>

              <div className="ws-list">
                {workspaces.map((ws) => (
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
                ))}
              </div>

              <div className="ide-sec-head" style={{ marginTop: 18 }}>
                一键注入微内核代码片段
              </div>
              <div className="snippet-list">
                {Object.entries(REGION_SNIPPETS).map(([key, snip]) => (
                  <button
                    key={key}
                    type="button"
                    disabled={!activeWs}
                    onClick={() => {
                      if (!activeWs) return;
                      const nextTsx = `${activeWs.clientTsx}\n\n// --- ${snip.label} ---\n${snip.code}\n`;
                      setActiveWs({ ...activeWs, clientTsx: nextTsx });
                      setEditorFile("client");
                      setMobileIdePane("editor");
                      showToast(`已插入 ${key} 代码模板`);
                    }}
                    className="snippet-btn"
                  >
                    <Plus size={13} />
                    <span>{snip.label}</span>
                  </button>
                ))}
              </div>
            </aside>

            {/* Pane 2: Code Editor + Dev-Link */}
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
                        className="btn-outline-ink sm"
                      >
                        <Terminal size={14} />
                        <span>保存编译</span>
                      </button>
                      <button
                        type="button"
                        onClick={() => void handlePublishToMarketplace()}
                        className="btn-solid-primary sm"
                      >
                        <Rocket size={14} />
                        <span>发布广场</span>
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
                      <Send size={14} aria-hidden="true" /> 真机热推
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
                      className="btn-solid-primary sm"
                    >
                      热推到真机
                    </button>
                  </div>
                </>
              ) : (
                <div className="empty-well">
                  <p>请先在左侧选择或新建一个插件工程。</p>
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
                    showToast(`已选中槽位 ${regionId}，可在工程栏一键插入代码`);
                  }}
                />
              ) : null}
            </section>
          </div>
        </main>
      ) : null}

      {/* TAB 4: MICROKERNEL SPECIFICATION */}
      {nav === "spec" ? (
        <main className="page-shell">
          <section className="subpage-head">
            <span className="specimen-index">ARCHITECTURE REFERENCE · SDK V0.3</span>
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
                原本内置在 Codex Omni 中的双极性配色、壳层布局、材质风格、自定义背景图与真 3D WebGL
                着色器均已通过「主题工坊」独立化创作；宿主端只保留轻量引擎与一键应用，后续新增主题无需重新构建宿主。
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

      {/* Live Sandbox Preview Modal (opens right in front of the user, zero scrolling!) */}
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
                <span className="specimen-index accent">LIVE SANDBOX ACTIVE</span>
                <h3>{previewPkg.pkg.name}</h3>
                <span className="drawer-meta">
                  <code>{previewPkg.pkg.id}</code> · v{previewPkg.pkg.version}
                </span>
              </div>
              <div className="drawer-actions">
                <button
                  type="button"
                  onClick={() => void handleForkFromMarketplace(previewPkg.pkg)}
                  className="btn-outline-ink sm"
                >
                  <GitFork size={14} />
                  <span>二开</span>
                </button>
                <a href={toRelativeUrl(previewPkg.pkg.downloadUrl)} className="btn-solid-primary sm">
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
                    <a href={toRelativeUrl(ver.downloadUrl)} className="btn-outline-ink sm">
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

      {/* Mobile Bottom Navigation Dock (< 768px, >= 44px touch targets, safe-area aware) */}
      <nav className="mobile-bottom-dock" aria-label="移动端底部导航">
        <button
          type="button"
          onClick={() => setNav("marketplace")}
          className={`dock-btn ${nav === "marketplace" ? "active" : ""}`}
        >
          <LayoutGrid size={19} aria-hidden="true" />
          <span>广场</span>
        </button>
        <button
          type="button"
          onClick={() => setNav("themes")}
          className={`dock-btn ${nav === "themes" ? "active" : ""}`}
        >
          <Palette size={19} aria-hidden="true" />
          <span>主题工坊</span>
        </button>
        <button
          type="button"
          onClick={() => setNav("studio")}
          className={`dock-btn ${nav === "studio" ? "active" : ""}`}
        >
          <Code2 size={19} aria-hidden="true" />
          <span>创作台</span>
        </button>
        <button
          type="button"
          onClick={() => setNav("spec")}
          className={`dock-btn ${nav === "spec" ? "active" : ""}`}
        >
          <BookOpen size={19} aria-hidden="true" />
          <span>规范</span>
        </button>
      </nav>
    </div>
  );
}
