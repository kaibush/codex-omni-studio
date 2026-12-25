import type {
  OmniMarketplacePackageSummary,
  OmniPluginManifest
} from "@codex-omni/plugin-sdk";
import React, { useCallback, useEffect, useState } from "react";
import { LiveKernelSimulator } from "./LiveKernelSimulator";

type MainNavTab = "marketplace" | "studio" | "spec";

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
  { id: "workbench-tab", label: "右侧工作台 Tab (workbench-tab)" },
  { id: "theme-3d-shader", label: "3D 着色器主题 (theme-3d-shader)" }
];

const toRelativeUrl = (url: string): string => {
  if (!url) return "#";
  if (url.startsWith("http://") || url.startsWith("https://") || url.startsWith("./")) return url;
  return url.startsWith("/") ? `.${url}` : `./${url}`;
};

const MARKET_CATEGORIES = [
  { id: "all", label: "全部插件" },
  { id: "layout-sidebar", label: "侧栏与壳层替换" },
  { id: "statusbar-widget", label: "状态栏与全栈探针" },
  { id: "workbench-tool", label: "工作台业务视图" },
  { id: "theme-shader", label: "3D 着色器与视觉主题" },
  { id: "ai-agent", label: "AI 工具与模型扩展" }
];

const REGION_SNIPPETS: Record<string, { label: string; code: string }> = {
  "shell.sidebar": {
    label: "整块替换左侧边栏 (shell.sidebar)",
    code: `// 在 manifest.json 中添加 "overrides": ["@omni-builtin/sidebar"]\nctx.ui.replaceRegion("shell.sidebar", () => (\n  <aside style={{ padding: 12 }}>自定义全功能侧边栏</aside>\n));`
  },
  "shell.statusbar": {
    label: "往底部状态栏注入实时挂件 (shell.statusbar)",
    code: `ctx.ui.registerStatusbarItem({\n  id: "my-metric",\n  alignment: "right",\n  priority: 100,\n  component: () => <span>⚡ 自定义状态栏指标</span>\n});`
  },
  "shell.composer": {
    label: "包装增强底部输入框 (shell.composer)",
    code: `ctx.ui.wrapRegion("shell.composer", (Inner) => (props) => (\n  <div>\n    <div style={{ fontSize: 11, padding: "4px 8px" }}>自定义输入增强工具条</div>\n    <Inner {...props} />\n  </div>\n));`
  },
  "shell.workbench": {
    label: "新增右侧工作台主业务 Tab (workbench.right)",
    code: `ctx.ui.registerView({\n  id: "custom-panel",\n  container: "workbench.right",\n  title: "✦ 业务新视图",\n  component: () => <div style={{ padding: 12 }}>任意自定义业务面板</div>\n});`
  }
};

export function App() {
  const [nav, setNav] = useState<MainNavTab>("marketplace");
  const [category, setCategory] = useState("all");
  const [query, setQuery] = useState("");
  const [packages, setPackages] = useState<OmniMarketplacePackageSummary[]>([]);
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

  const showToast = (msg: string) => {
    setToast(msg);
    window.setTimeout(() => setToast(null), 3600);
  };

  const fetchMarketplace = useCallback(async () => {
    const params = new URLSearchParams();
    if (category !== "all") params.set("category", category);
    if (query.trim()) params.set("q", query.trim());
    const res = await fetch(`./api/registry/packages?${params.toString()}`);
    const data = (await res.json()) as { packages: OmniMarketplacePackageSummary[] };
    setPackages(data.packages);
  }, [category, query]);

  const fetchWorkspaces = useCallback(async () => {
    const res = await fetch("./api/workspaces");
    const data = (await res.json()) as { workspaces: WorkspaceDto[] };
    setWorkspaces(data.workspaces);
    if (!activeWs && data.workspaces[0]) {
      selectWorkspace(data.workspaces[0]);
    }
  }, [activeWs]);

  useEffect(() => {
    void fetchMarketplace();
  }, [fetchMarketplace]);

  useEffect(() => {
    void fetchWorkspaces();
  }, [fetchWorkspaces]);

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
      showToast(`✓ 已创建模板工程 ${data.workspace.name}`);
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
      if (nextList[0]) {
        selectWorkspace(nextList[0]);
      } else {
        setActiveWs(null);
      }
    }
    showToast(`🗑 已删除本地工程 ${ws.id}`);
  };

  const selectWorkspace = (ws: WorkspaceDto) => {
    setActiveWs(ws);
    setManifestDraft(JSON.stringify(ws.manifest, null, 2));
    void compileDraft(ws.clientTsx, ws.serverTs);
  };

  const compileDraft = async (clientTsx: string, serverTs: string) => {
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
      showToast(`✓ 已派生工作区 ${data.workspace.id}，可直接修改代码并实时预览`);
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
      if (data.ok) showToast("✓ 已保存并通过 esbuild 毫秒级编译");
    } catch (err) {
      setCompileErrors([`manifest.json 语法错误: ${err instanceof Error ? err.message : String(err)}`]);
    }
  };

  const handlePublishToMarketplace = async () => {
    if (!activeWs) return;
    try {
      const parsedManifest = JSON.parse(manifestDraft) as OmniPluginManifest;
      const res = await fetch("./api/registry/publish", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({
          manifest: parsedManifest,
          clientTsx: activeWs.clientTsx,
          serverTs: activeWs.serverTs,
          shaderGlsl: activeWs.shaderGlsl,
          styleCss: activeWs.styleCss
        })
      });
      const data = (await res.json()) as { ok: boolean; error?: string };
      if (data.ok) {
        await fetchMarketplace();
        showToast(`🚀 已发布 ${parsedManifest.name} (${parsedManifest.version}) 到插件广场！`);
      } else {
        showToast(`发布失败: ${data.error ?? "校验未通过"}`);
      }
    } catch {
      showToast("请先修正 manifest.json JSON 语法");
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
      showToast(`⚡ 已热推送至宿主 ${hostUrl} (SHA256: ${data.sha256?.slice(0, 10)})`);
    } else {
      showToast(`真机热推提示: ${data.error ?? "请确认宿主已开启 /api/plugins/_dev/hot-push"}`);
    }
  };

  return (
    <div className="studio-app">
      {/* Top Global Navigation Bar */}
      <header className="studio-topbar">
        <div className="brand-block">
          <span className="brand-orb">✦</span>
          <div>
            <div className="brand-title">CODEX OMNI STUDIO</div>
            <div className="brand-sub">全系统微内核插件广场 · 在线真机预览 · 全栈创作分发平台</div>
          </div>
        </div>

        <nav className="top-tabs">
          <button
            type="button"
            onClick={() => setNav("marketplace")}
            className={`top-tab ${nav === "marketplace" ? "active" : ""}`}
          >
            🏪 插件广场 ({packages.length})
          </button>
          <button
            type="button"
            onClick={() => setNav("studio")}
            className={`top-tab ${nav === "studio" ? "active" : ""}`}
          >
            🛠️ 全栈插件创作台 (IDE + 实时内核)
          </button>
          <button
            type="button"
            onClick={() => setNav("spec")}
            className={`top-tab ${nav === "spec" ? "active" : ""}`}
          >
            📐 微内核架构规范 (SDK v0.3)
          </button>
        </nav>
      </header>

      {toast ? <div className="studio-toast">{toast}</div> : null}

      {/* TAB 1: INTERACTIVE PLUGIN MARKETPLACE */}
      {nav === "marketplace" ? (
        <main className="market-container">
          <div className="market-hero">
            <div>
              <h1>一切皆可插件化 · 在线真机级交互预览广场</h1>
              <p>
                无论是<strong>整块替换侧边栏</strong>、<strong>扩展全栈状态栏探针</strong>、<strong>新增右侧工作台业务视图</strong>还是<strong>真 3D WebGL 电影着色器</strong>，均可直接在浏览器微内核沙箱中实时体验交互效果，一键导出 <code>.omni-pkg</code> 导入任意 Codex Omni 实例热生效。
              </p>
            </div>
            <div className="market-filters">
              <div className="cat-pills">
                {MARKET_CATEGORIES.map((c) => (
                  <button
                    key={c.id}
                    type="button"
                    onClick={() => setCategory(c.id)}
                    className={`cat-pill ${category === c.id ? "active" : ""}`}
                  >
                    {c.label}
                  </button>
                ))}
              </div>
              <input
                type="search"
                value={query}
                onChange={(e) => setQuery(e.target.value)}
                placeholder="搜索侧边栏、状态栏、SQL、3D 着色器..."
                className="market-search"
              />
            </div>
          </div>

          {previewPkg ? (
            <section className="market-live-drawer">
              <div className="drawer-head">
                <div>
                  <span className="drawer-tag">实时微内核预览中</span>
                  <strong>{previewPkg.pkg.name}</strong>
                  <span className="muted">
                    v{previewPkg.pkg.version} · {previewPkg.pkg.id}
                  </span>
                </div>
                <div className="drawer-actions">
                  <button
                    type="button"
                    onClick={() => void handleForkFromMarketplace(previewPkg.pkg)}
                    className="btn-secondary"
                  >
                    Fork 到创作台二次开发
                  </button>
                  <a href={toRelativeUrl(previewPkg.pkg.downloadUrl)} className="btn-primary">
                    下载 .omni-pkg 分发包
                  </a>
                  <button
                    type="button"
                    onClick={() => setPreviewPkg(null)}
                    className="btn-ghost"
                  >
                    关闭预览 ✕
                  </button>
                </div>
              </div>
              <LiveKernelSimulator
                manifest={previewPkg.pkg.manifest}
                compiledClientMjs={previewPkg.clientMjs}
                styleCss={previewPkg.styleCss}
                shaderGlsl={previewPkg.shaderGlsl}
              />
            </section>
          ) : null}

          {versionsModal ? (
            <div className="modal-backdrop" onClick={() => setVersionsModal(null)}>
              <div className="modal-card" onClick={(e) => e.stopPropagation()}>
                <div className="drawer-head">
                  <div>
                    <strong>版本历史 · {versionsModal.pkg.name}</strong>
                    <span className="muted">{versionsModal.pkg.id}</span>
                  </div>
                  <button type="button" className="btn-ghost" onClick={() => setVersionsModal(null)}>
                    关闭 ✕
                  </button>
                </div>
                {versionsModal.loading ? (
                  <div className="muted" style={{ marginLeft: 0 }}>正在加载版本记录...</div>
                ) : versionsModal.versions.length === 0 ? (
                  <div className="muted" style={{ marginLeft: 0 }}>暂无历史版本</div>
                ) : (
                  <div className="version-list">
                    {versionsModal.versions.map((ver) => (
                      <div key={ver.version} className="version-row">
                        <div>
                          <div className="version-title">
                            v{ver.version}
                            {ver.version === versionsModal.pkg.version ? (
                              <span className="drawer-tag" style={{ marginLeft: 8, marginRight: 0 }}>
                                最新
                              </span>
                            ) : null}
                          </div>
                          <div className="version-meta">
                            SHA256: <code>{ver.sha256.slice(0, 16)}…</code> ·{" "}
                            {new Date(ver.createdAt).toLocaleString()}
                          </div>
                        </div>
                        <a href={toRelativeUrl(ver.downloadUrl)} className="btn-secondary">
                          下载
                        </a>
                      </div>
                    ))}
                  </div>
                )}
              </div>
            </div>
          ) : null}

          <div className="market-grid">
            {packages.map((pkg) => (
              <article key={pkg.id} className="pkg-card">
                <div className="pkg-card-head">
                  <div>
                    <div className="pkg-title">{pkg.name}</div>
                    <div className="pkg-meta">
                      <code>{pkg.id}</code> · v{pkg.version} · by {pkg.author}
                    </div>
                  </div>
                  <span className={`kind-badge kind-${pkg.kind}`}>{pkg.kind}</span>
                </div>

                <p className="pkg-desc">{pkg.description}</p>

                <div className="pkg-badges">
                  {pkg.overrides.map((ov) => (
                    <span key={ov} className="override-chip">
                      ⇄ 整块接管: {ov}
                    </span>
                  ))}
                  {pkg.permissions.map((perm) => (
                    <span key={perm} className="perm-chip">
                      {perm}
                    </span>
                  ))}
                </div>

                <div className="pkg-footer">
                  <span className="dl-count">⬇ {pkg.downloads} 次下载 · SHA256 已签名</span>
                  <div className="pkg-btns">
                    <button
                      type="button"
                      onClick={() => void openMarketplaceLivePreview(pkg)}
                      className="btn-preview"
                    >
                      ⚡ 实时预览效果
                    </button>
                    <button
                      type="button"
                      onClick={() => void openVersionsModal(pkg)}
                      className="btn-ghost"
                    >
                      版本
                    </button>
                    <button
                      type="button"
                      onClick={() => void handleForkFromMarketplace(pkg)}
                      className="btn-secondary"
                    >
                      二开
                    </button>
                    <a href={toRelativeUrl(pkg.downloadUrl)} className="btn-primary">
                      下载包
                    </a>
                  </div>
                </div>
              </article>
            ))}
          </div>
        </main>
      ) : null}

      {/* TAB 2: FULL-STACK CREATOR STUDIO IDE + LIVE KERNEL SIMULATOR */}
      {nav === "studio" && activeWs ? (
        <main className="ide-layout">
          <aside className="ide-sidebar">
            <div className="ide-sec-head">本地创作工程 ({workspaces.length})</div>
            <div className="template-creator">
              <select
                value={newTemplateKind}
                onChange={(e) => setNewTemplateKind(e.target.value)}
                className="template-select"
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
                className="btn-preview template-create-btn"
              >
                + 新建模板工程
              </button>
            </div>
            {workspaces.map((ws) => (
              <div
                key={ws.id}
                className={`ws-item-row ${ws.id === activeWs.id ? "active" : ""}`}
              >
                <button
                  type="button"
                  onClick={() => selectWorkspace(ws)}
                  className="ws-item-main"
                >
                  <div className="ws-name">{ws.name}</div>
                  <div className="ws-id">{ws.id}</div>
                </button>
                <button
                  type="button"
                  title="删除该本地工程"
                  onClick={() => void handleDeleteWorkspace(ws)}
                  className="ws-del-btn"
                >
                  ✕
                </button>
              </div>
            ))}

            <div className="ide-sec-head" style={{ marginTop: 16 }}>
              一键注入微内核代码片段
            </div>
            {Object.entries(REGION_SNIPPETS).map(([key, snip]) => (
              <button
                key={key}
                type="button"
                onClick={() => {
                  const nextTsx = `${activeWs.clientTsx}\n\n// --- ${snip.label} ---\n${snip.code}\n`;
                  const updated = { ...activeWs, clientTsx: nextTsx };
                  setActiveWs(updated);
                  setEditorFile("client");
                  showToast(`已插入 ${key} 代码模板，点「保存并编译」即可在右侧看效果`);
                }}
                className="snippet-btn"
              >
                + {snip.label}
              </button>
            ))}
          </aside>

          <section className="ide-editor-col">
            <div className="ide-file-bar">
              <div className="file-tabs">
                <button
                  type="button"
                  onClick={() => setEditorFile("client")}
                  className={`file-tab ${editorFile === "client" ? "active" : ""}`}
                >
                  src/client.tsx
                </button>
                <button
                  type="button"
                  onClick={() => setEditorFile("server")}
                  className={`file-tab ${editorFile === "server" ? "active" : ""}`}
                >
                  src/server.ts
                </button>
                <button
                  type="button"
                  onClick={() => setEditorFile("shader")}
                  className={`file-tab ${editorFile === "shader" ? "active" : ""}`}
                >
                  shader.glsl
                </button>
                <button
                  type="button"
                  onClick={() => setEditorFile("style")}
                  className={`file-tab ${editorFile === "style" ? "active" : ""}`}
                >
                  style.css
                </button>
                <button
                  type="button"
                  onClick={() => setEditorFile("manifest")}
                  className={`file-tab ${editorFile === "manifest" ? "active" : ""}`}
                >
                  manifest.json
                </button>
              </div>
              <div className="ide-actions">
                <button type="button" onClick={() => void handleSaveAndCompile()} className="btn-secondary">
                  ⚡ 保存并实时编译
                </button>
                <button type="button" onClick={() => void handlePublishToMarketplace()} className="btn-primary">
                  🚀 发布到插件广场
                </button>
              </div>
            </div>

            <textarea
              spellCheck={false}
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
              <div className="compile-err">{compileErrors.join("\n")}</div>
            ) : null}

            <div className="devlink-bar">
              <span>🔗 真机热连调 (Dev-Link):</span>
              <input
                type="url"
                value={hostUrl}
                onChange={(e) => setHostUrl(e.target.value)}
                placeholder="Codex Omni 地址 (如 http://127.0.0.1:8791)"
              />
              <input
                type="password"
                value={devToken}
                onChange={(e) => setDevToken(e.target.value)}
                placeholder="Dev Token (可选)"
              />
              <button type="button" onClick={() => void handleHotPushToHost()} className="btn-preview">
                一键热推到真机
              </button>
            </div>
          </section>

          <section className="ide-preview-col">
            <LiveKernelSimulator
              manifest={activeWs.manifest}
              compiledClientMjs={compiledMjs}
              styleCss={activeWs.styleCss}
              shaderGlsl={activeWs.shaderGlsl}
              onSelectRegionForXRay={(regionId) => {
                showToast(`已选中区域 ${regionId}，可在左侧一键插入接管/包装代码`);
              }}
            />
          </section>
        </main>
      ) : null}

      {/* TAB 3: UNIVERSAL MICROKERNEL SPECIFICATION */}
      {nav === "spec" ? (
        <main className="spec-container">
          <h2>OmniKernel v0.3 微内核与双项目接入规范</h2>
          <p>
            完整架构设计、16 大前后端 IoC 服务契约与 M1~M5 实施排期已同步写入本仓库根目录{" "}
            <code>ARCHITECTURE.md</code>，开发团队拉取仓库即可直接并行推进。
          </p>
          <div className="spec-cards">
            <div className="spec-card">
              <h3>1. 三级区域控制权 (增 · 包 · 换)</h3>
              <p>
                <code>ctx.ui.contributeSlot</code> 增量添加状态栏/Tab/菜单；
                <code>ctx.ui.wrapRegion</code> 洋葱圈装饰任意现有模块；
                <code>ctx.ui.replaceRegion</code> + <code>overrides</code> 彻底接管侧边栏、顶栏、输入框乃至整站根布局，崩溃或卸载毫秒级自动恢复内置模块。
              </p>
            </div>
            <div className="spec-card">
              <h3>2. 前后端 + AI 运行时全栈同构</h3>
              <p>
                单个 <code>.omni-pkg</code> 同时支持 <code>dist/client.mjs</code> 与{" "}
                <code>dist/server.mjs</code>，可动态注册 Fastify RPC/Webhook 路由、独立 SQLite 数据库、后台定时任务、全新 Codex/Claude Agent 工具及对话前后拦截中间件。
              </p>
            </div>
            <div className="spec-card">
              <h3>3. 独立服务部署与远程插件源订阅</h3>
              <p>
                本平台编译后通过 <code>pnpm start</code> 即可独立部署在任意服务器（默认端口 8799），对外提供标准{" "}
                <code>/api/registry/*</code> 插件市场订阅源与在线真机级交互预览服务。
              </p>
            </div>
          </div>
        </main>
      ) : null}
    </div>
  );
}
