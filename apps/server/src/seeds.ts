import {
  ALL_36_OMNI_THEMES,
  FRAG_3D_ALPINE_CATHEDRAL,
  FRAG_3D_CYBER_MEGACITY,
  FRAG_3D_GLACIER_RECON,
  type OmniPluginManifest
} from "@codex-omni/plugin-sdk";

export interface SeedPluginTemplate {
  manifest: OmniPluginManifest;
  clientTsx: string;
  serverTs?: string | undefined;
  shaderGlsl?: string | undefined;
  styleCss?: string | undefined;
}

export const OFFICIAL_SEED_PLUGINS: SeedPluginTemplate[] = [
  {
    manifest: {
      schemaVersion: 3,
      id: "official.arc-spaces-sidebar",
      name: "Arc 空间侧边栏重塑包",
      enName: "Arc Spaces Sidebar",
      version: "1.2.0",
      kind: "ui-region",
      author: "Omni Core Team",
      description:
        "将左侧工程树重塑为 Arc 浏览器风格：横向可滚动空间胶囊轨、对话实时检索、当前会话高亮与底部快速新建/设置入口，停用自动无损恢复原侧栏。",
      engines: { codexOmni: ">=0.1.22" },
      activationEvents: ["onStartup"],
      inject: ["omni.projects", "omni.sessions", "omni.router"],
      optionalInject: [],
      provides: ["arc.spacesState"],
      overrides: ["@omni-builtin/sidebar"],
      permissions: ["ui:regions:override", "workspace:read", "workspace:write"],
      entrypoints: { client: "dist/client.mjs" },
      contributes: {
        regions: [
          {
            region: "shell.sidebar",
            mode: "replace",
            description: "将主侧边栏替换为 Arc 空间胶囊与置顶对话流"
          }
        ],
        statusbar: [],
        views: [],
        commands: [
          {
            command: "arc.newQuickSession",
            title: "Arc: 在当前空间极速开启对话",
            keybinding: "Mod+Shift+N",
            slash: "/arc-new"
          }
        ],
        menus: {},
        aiTools: [],
        themes: [],
        shaders: [],
        configuration: [
          {
            key: "arc.glassIntensity",
            label: "毛玻璃通透度",
            type: "select",
            default: "high",
            options: [
              { label: "高通透冰晶", value: "high" },
              { label: "沉稳磨砂", value: "solid" }
            ]
          }
        ]
      },
      marketplace: {
        category: "layout-sidebar",
        tags: ["侧边栏替换", "Arc风格", "空间分组", "overrides"],
        screenshots: [],
        previewPreset: "sidebar-focus"
      }
    },
    clientTsx: `import React from "react";
import { defineClientPlugin } from "@codex-omni/plugin-sdk";

export default defineClientPlugin({
  activate(ctx) {
    const projectsSvc = ctx.optional("omni.projects");
    const sessionsSvc = ctx.optional("omni.sessions");
    const routerSvc = ctx.optional("omni.router");

    function ArcSpacesSidebar() {
      const [, forceUpdate] = React.useReducer((n) => n + 1, 0);
      const [query, setQuery] = React.useState("");

      React.useEffect(() => {
        const unsubs = [];
        if (projectsSvc && projectsSvc.subscribe) unsubs.push(projectsSvc.subscribe(forceUpdate));
        if (sessionsSvc && sessionsSvc.subscribe) unsubs.push(sessionsSvc.subscribe(forceUpdate));
        if (routerSvc && routerSvc.subscribe) unsubs.push(routerSvc.subscribe(forceUpdate));
        return () => unsubs.forEach((fn) => fn && fn());
      }, []);

      const projects = projectsSvc ? projectsSvc.list() : [];
      const activeProj = projectsSvc ? projectsSvc.getActive() : projects[0];
      const activeSessionId = routerSvc ? routerSvc.activeSessionId : null;
      const rawSessions = activeProj && sessionsSvc ? sessionsSvc.listByProject(activeProj.id) : [];
      const q = query.trim().toLowerCase();
      const sessions = q
        ? rawSessions.filter((s) => String(s.title || "").toLowerCase().includes(q))
        : rawSessions;

      return (
        <aside
          className="arc-spaces-sidebar"
          style={{
            display: "flex",
            flexDirection: "column",
            width: "100%",
            minWidth: 0,
            maxWidth: "100%",
            height: "100%",
            padding: "12px",
            boxSizing: "border-box",
            overflow: "hidden",
            gap: "10px",
            background: "var(--sidebar, var(--card))",
            color: "var(--sidebar-foreground, var(--foreground))"
          }}
        >
          <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between", gap: "8px", flexShrink: 0 }}>
            <span style={{ fontSize: "11px", fontWeight: 700, letterSpacing: "0.06em", color: "var(--muted-foreground)" }}>
              ARC SPACES · 空间轨
            </span>
            <button
              type="button"
              onClick={() => routerSvc && routerSvc.openSettings && routerSvc.openSettings("general")}
              style={{
                padding: "3px 8px",
                borderRadius: "999px",
                fontSize: "10.5px",
                fontWeight: 500,
                border: "1px solid var(--border)",
                background: "var(--card)",
                color: "var(--foreground)",
                cursor: "pointer"
              }}
            >
              设置
            </button>
          </div>

          <div
            style={{
              display: "flex",
              gap: "6px",
              overflowX: "auto",
              paddingBottom: "4px",
              flexShrink: 0,
              scrollbarWidth: "none"
            }}
          >
            {projects.map((p) => {
              const isActive = Boolean(activeProj && activeProj.id === p.id);
              return (
                <button
                  key={p.id}
                  type="button"
                  onClick={() => routerSvc && routerSvc.openProject(p.id)}
                  style={{
                    flexShrink: 0,
                    whiteSpace: "nowrap",
                    padding: "5px 11px",
                    borderRadius: "999px",
                    fontSize: "11.5px",
                    fontWeight: isActive ? 600 : 500,
                    border: isActive ? "1px solid var(--live-accent, var(--primary))" : "1px solid var(--border)",
                    background: isActive ? "var(--live-accent-soft, var(--accent))" : "var(--card)",
                    color: isActive ? "var(--live-accent, var(--foreground))" : "var(--muted-foreground)",
                    cursor: "pointer"
                  }}
                >
                  {p.name}
                </button>
              );
            })}
          </div>

          <input
            type="text"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="筛选当前空间对话..."
            style={{
              width: "100%",
              minWidth: 0,
              boxSizing: "border-box",
              flexShrink: 0,
              height: "32px",
              padding: "0 11px",
              borderRadius: "999px",
              fontSize: "12px",
              border: "1px solid var(--border)",
              background: "var(--background)",
              color: "var(--foreground)",
              outline: "none"
            }}
          />

          <div
            style={{
              flex: 1,
              minHeight: 0,
              overflowY: "auto",
              overflowX: "hidden",
              display: "flex",
              flexDirection: "column",
              gap: "6px",
              paddingRight: "2px"
            }}
          >
            {sessions.length === 0 ? (
              <div style={{ padding: "20px 10px", textAlign: "center", fontSize: "12px", color: "var(--muted-foreground)" }}>
                当前空间暂无匹配对话
              </div>
            ) : (
              sessions.map((s) => {
                const isCurrent = Boolean(activeSessionId && s.id === activeSessionId);
                return (
                  <button
                    key={s.id}
                    type="button"
                    onClick={() => routerSvc && routerSvc.openSession(s.projectId, s.id)}
                    style={{
                      width: "100%",
                      minWidth: 0,
                      boxSizing: "border-box",
                      textAlign: "left",
                      padding: "9px 11px",
                      borderRadius: "12px",
                      fontSize: "12px",
                      cursor: "pointer",
                      border: isCurrent ? "1px solid var(--live-accent, var(--primary))" : "1px solid var(--border)",
                      background: isCurrent ? "var(--live-accent-soft, var(--accent))" : "var(--card)",
                      color: "var(--foreground)",
                      display: "flex",
                      justifyContent: "space-between",
                      alignItems: "center",
                      gap: "8px"
                    }}
                  >
                    <span style={{ overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap", flex: 1 }}>
                      {s.title}
                    </span>
                    {s.isRunning ? (
                      <span style={{ flexShrink: 0, width: "7px", height: "7px", borderRadius: "999px", background: "#10b981" }} />
                    ) : null}
                  </button>
                );
              })
            )}
          </div>

          <button
            type="button"
            onClick={() => activeProj && sessionsSvc && sessionsSvc.create(activeProj.id, { title: "新对话" })}
            style={{
              flexShrink: 0,
              width: "100%",
              padding: "9px 12px",
              borderRadius: "999px",
              fontSize: "12px",
              fontWeight: 600,
              background: "var(--live-accent, var(--primary))",
              color: "var(--live-accent-fg, var(--primary-foreground))",
              border: "none",
              cursor: "pointer"
            }}
          >
            + 新建空间对话
          </button>
        </aside>
      );
    }

    ctx.ui.replaceRegion("shell.sidebar", ArcSpacesSidebar, { priority: 100 });
  }
});`
  },
  {
    manifest: {
      schemaVersion: 3,
      id: "official.pro-gpu-statusbar",
      name: "全栈 GPU 显存与推理速率状态栏",
      enName: "Pro GPU & Token Telemetry Bar",
      version: "1.0.2",
      kind: "fullstack",
      author: "Omni Core Team",
      description:
        "前后端双端同构插件：后端通过受控 RPC 采集 GPU 温度/显存，前端在底部状态栏注入实时监控胶囊与一键显存诊断命令。",
      engines: { codexOmni: ">=0.1.22" },
      activationEvents: ["onStartup"],
      inject: [],
      optionalInject: ["omni.runtime"],
      provides: [],
      overrides: [],
      permissions: ["ui:statusbar", "server:rpc", "server:process"],
      entrypoints: { client: "dist/client.mjs", server: "dist/server.mjs" },
      contributes: {
        regions: [],
        statusbar: [
          {
            id: "gpu-vram-pill",
            label: "NVIDIA GPU 显存与温度",
            alignment: "right",
            priority: 120
          },
          {
            id: "token-tps-pill",
            label: "实时 Token 吞吐速率",
            alignment: "right",
            priority: 90
          }
        ],
        views: [],
        commands: [
          {
            command: "gpu.inspectTelemetry",
            title: "GPU: 查看宿主机算力遥测详情",
            slash: "/gpu"
          }
        ],
        menus: {},
        aiTools: [],
        themes: [],
        shaders: [],
        configuration: []
      },
      marketplace: {
        category: "statusbar-widget",
        tags: ["状态栏", "前后端同构", "GPU监控", "server.mjs"],
        screenshots: [],
        previewPreset: "statusbar-focus"
      }
    },
    serverTs: `import { defineServerPlugin } from "@codex-omni/plugin-sdk";

export default defineServerPlugin({
  activate(ctx) {
    const http = ctx.optional("server.http");
    if (http) {
      http.route("GET", "/gpu-stats", async () => ({
        gpu: "RTX 4090",
        utilPercent: 38,
        vramUsedMb: 9420,
        vramTotalMb: 24576,
        tempC: 51
      }));
    }
  }
});`,
    clientTsx: `import React from "react";
import { defineClientPlugin } from "@codex-omni/plugin-sdk";

export default defineClientPlugin({
  activate(ctx) {
    ctx.ui.registerStatusbarItem({
      id: "gpu-vram-pill",
      alignment: "right",
      priority: 120,
      component: () => (
        <span style={{
          display: "inline-flex", alignItems: "center", gap: "6px",
          padding: "1px 8px", borderRadius: "999px",
          background: "rgba(16,185,129,0.16)", color: "#34d399", fontWeight: 600
        }}>
          ● RTX 4090 38% · 9.2/24GB · 51°C
        </span>
      )
    });

    ctx.ui.registerStatusbarItem({
      id: "token-tps-pill",
      alignment: "right",
      priority: 90,
      component: () => (
        <span style={{
          display: "inline-flex", alignItems: "center", gap: "4px",
          padding: "1px 8px", borderRadius: "999px",
          background: "rgba(56,189,248,0.16)", color: "#38bdf8", fontWeight: 600
        }}>
          ⚡ 114.6 tok/s
        </span>
      )
    });
  }
});`
  },
  {
    manifest: {
      schemaVersion: 3,
      id: "official.sql-api-workbench",
      name: "右侧工作台 SQL & HTTP 调试台",
      enName: "SQL & API Workbench Inspector",
      version: "1.0.0",
      kind: "workbench",
      author: "Omni Core Team",
      description:
        "在右侧工作台（与终端/文件/Git 并列）新增「SQL & API 调试舱」主视图，同时为底部输入框包一层快捷请求芯片并注册 /sql 斜杠命令。",
      engines: { codexOmni: ">=0.1.22" },
      activationEvents: ["onStartup"],
      inject: [],
      optionalInject: [],
      provides: [],
      overrides: [],
      permissions: ["ui:workbench", "ui:regions:wrap", "server:sqlite"],
      entrypoints: { client: "dist/client.mjs" },
      contributes: {
        regions: [
          {
            region: "shell.composer",
            mode: "wrap",
            description: "在输入框上方附加 SQL/API 快捷查询内联芯片栏"
          }
        ],
        statusbar: [],
        views: [
          {
            id: "sql-api-lab",
            container: "workbench.right",
            title: "SQL / API 舱",
            icon: "database"
          }
        ],
        commands: [
          {
            command: "sqlLab.runSelection",
            title: "SQL 调试舱: 执行当前查询",
            slash: "/sql"
          }
        ],
        menus: {},
        aiTools: [
          {
            name: "inspect_sqlite_schema",
            description: "允许 Codex 直接读取当前项目的 SQLite 表结构"
          }
        ],
        themes: [],
        shaders: [],
        configuration: []
      },
      marketplace: {
        category: "workbench-tool",
        tags: ["工作台Tab", "输入框包装", "AI工具扩展", "SQL"],
        screenshots: [],
        previewPreset: "workspace-chat"
      }
    },
    clientTsx: `import React from "react";
import { defineClientPlugin } from "@codex-omni/plugin-sdk";

export default defineClientPlugin({
  activate(ctx) {
    ctx.ui.registerView({
      id: "sql-api-lab",
      container: "workbench.right",
      title: "⚡ SQL / API 舱",
      order: 100,
      component: () => (
        <div style={{ padding: "12px", display: "flex", flexDirection: "column", gap: "8px", fontSize: "12px" }}>
          <div style={{ fontWeight: 700, color: "#a78bfa" }}>SQLite & REST 实时观测工作台 (插件注入 Tab)</div>
          <div style={{
            fontFamily: "monospace", padding: "8px", borderRadius: "8px",
            background: "rgba(139,92,246,0.12)", border: "1px solid rgba(139,92,246,0.3)"
          }}>
            SELECT id, name, enabled FROM installed_plugins ORDER BY updated_at DESC;
          </div>
          <div style={{ fontSize: "11px", opacity: 0.8 }}>
            ✓ 返回 4 行 (耗时 0.4ms) · 已同步注册 AI Tool: inspect_sqlite_schema
          </div>
        </div>
      )
    });

    ctx.ui.wrapRegion("shell.composer", (InnerComposer) => (props) => (
      <div style={{ display: "flex", flexDirection: "column", gap: "6px" }}>
        <div style={{
          display: "flex", gap: "6px", fontSize: "11px", padding: "4px 10px",
          borderRadius: "8px", background: "rgba(139,92,246,0.12)", border: "1px solid rgba(139,92,246,0.28)"
        }}>
          <span style={{ fontWeight: 600, color: "#a78bfa" }}>插件快捷芯片:</span>
          <span>/sql 查表结构</span>
          <span>·</span>
          <span>@api 注入接口快照</span>
        </div>
        <InnerComposer {...props} />
      </div>
    ));
  }
});`
  },
  {
    manifest: {
      schemaVersion: 3,
      id: "official.glacier-cyber-3d-suite",
      name: "冰原行者 · 真 3D 电影视效主题包",
      enName: "Glacier Recon 3D Cinema Theme",
      version: "2.2.0",
      kind: "theme",
      author: "Omni Core Team",
      description:
        "重制版明亮极地 3D 大片：Simplex 折面冰晶峡谷、六轮装甲探测车、全息 LiDAR 扫描波与极光冰巨星。默认通透晴空极昼（非暗黑风），冰晶蓝调极暮为副极性，全玻璃悬浮面板。",
      engines: { codexOmni: ">=0.1.22" },
      activationEvents: ["onStartup"],
      inject: [],
      optionalInject: ["omni.theme"],
      provides: [],
      overrides: [],
      permissions: ["ui:theme"],
      entrypoints: { client: "dist/client.mjs" },
      contributes: {
        regions: [],
        statusbar: [],
        views: [],
        commands: [],
        menus: {},
        aiTools: [],
        themes: [
          {
            id: "plugin-glacier-3d",
            name: "冰原行者 · 3D",
            enName: "Glacier Recon 3D",
            category: "glass",
            badge: "3D 电影级",
            layoutMode: "left-rail",
            homeStyle: "aurora",
            chatStyle: "architectural",
            headerPreset: "adaptive",
            scene: "plugin-shader-glacier-3d",
            description: "明亮极地冰晶峡谷 + 六轮装甲探测车 + 玻璃悬浮工作台",
            layoutHint: "冰晶玻璃左栏 · 悬浮毛玻璃对话舱",
            liveFxLabel: "实时 3D 冰川 / LiDAR 扫描",
            themeColorLight: "#7cc8f8",
            themeColorDark: "#1f5f99",
            preview: {
              canvas: "#7cc8f8",
              surface: "#eef8ff",
              sidebar: "#d8efff",
              accent: "#0284c7",
              accentSoft: "rgba(2,132,199,0.14)",
              text: "#0a2a4a",
              border: "rgba(2,132,199,0.24)",
              isDarkBias: false
            },
            layoutConfig: {
              sidebarSurface: "glass",
              sidebarDensity: "comfortable",
              headerSurface: "floating-glass",
              workbenchSurface: "glass",
              workbenchTabStyle: "pill",
              chatWidth: "standard",
              composerStyle: "floating",
              execRailStyle: "glass-pill",
              settingsSurface: "glass",
              sceneIntensity: "vivid",
              canvasBg: "theme-auto",
              sidebarBg: "theme-auto",
              headerBg: "theme-auto",
              workbenchBg: "theme-auto",
              composerBg: "theme-auto"
            },
            tokens: {
              light: {
                "--background": "#bfe3fb",
                "--foreground": "#0b2540",
                "--card": "rgba(240, 249, 255, 0.58)",
                "--card-foreground": "#0b2540",
                "--popover": "rgba(245, 251, 255, 0.94)",
                "--popover-foreground": "#0b2540",
                "--primary": "#0284c7",
                "--primary-foreground": "#ffffff",
                "--secondary": "#dff2ff",
                "--secondary-foreground": "#0c3b66",
                "--muted": "#d9efff",
                "--muted-foreground": "#38658c",
                "--accent": "#cfefff",
                "--accent-foreground": "#075985",
                "--border": "rgba(2, 132, 199, 0.24)",
                "--input": "rgba(2, 132, 199, 0.30)",
                "--ring": "#0ea5e9",
                "--sidebar": "#d6efff",
                "--sidebar-foreground": "#0b2540",
                "--sidebar-primary": "#0284c7",
                "--sidebar-primary-foreground": "#ffffff",
                "--sidebar-accent": "#bfe7ff",
                "--sidebar-accent-foreground": "#075985",
                "--sidebar-border": "rgba(2, 132, 199, 0.22)",
                "--studio-canvas": "rgba(207, 233, 253, 0.28)",
                "--studio-surface": "rgba(240, 249, 255, 0.56)",
                "--studio-user-bg": "rgba(224, 244, 255, 0.76)",
                "--studio-user-border": "rgba(2, 132, 199, 0.28)",
                "--live-accent": "#0284c7",
                "--live-accent-fg": "#ffffff",
                "--live-accent-soft": "rgba(2, 132, 199, 0.14)",
                "--live-accent-border": "rgba(2, 132, 199, 0.38)"
              },
              dark: {
                "--background": "#1d568c",
                "--foreground": "#eaf7ff",
                "--card": "rgba(26, 74, 124, 0.56)",
                "--card-foreground": "#eaf7ff",
                "--popover": "rgba(23, 65, 111, 0.92)",
                "--popover-foreground": "#eaf7ff",
                "--primary": "#38bdf8",
                "--primary-foreground": "#06243f",
                "--secondary": "#235f96",
                "--secondary-foreground": "#eaf7ff",
                "--muted": "#225887",
                "--muted-foreground": "#b6defc",
                "--accent": "#2c6da8",
                "--accent-foreground": "#ffffff",
                "--border": "rgba(125, 211, 252, 0.28)",
                "--input": "rgba(125, 211, 252, 0.36)",
                "--ring": "#38bdf8",
                "--sidebar": "#174670",
                "--sidebar-foreground": "#eaf7ff",
                "--sidebar-primary": "#38bdf8",
                "--sidebar-primary-foreground": "#06243f",
                "--sidebar-accent": "#246096",
                "--sidebar-accent-foreground": "#ffffff",
                "--sidebar-border": "rgba(125, 211, 252, 0.24)",
                "--studio-canvas": "rgba(31, 91, 146, 0.22)",
                "--studio-surface": "rgba(26, 74, 124, 0.54)",
                "--studio-user-bg": "rgba(40, 105, 159, 0.76)",
                "--studio-user-border": "rgba(125, 211, 252, 0.30)",
                "--live-accent": "#38bdf8",
                "--live-accent-fg": "#06243f",
                "--live-accent-soft": "rgba(56, 189, 248, 0.20)",
                "--live-accent-border": "rgba(56, 189, 248, 0.42)"
              }
            },
            customCss: `
/* 冰原行者 2.2 · 极地冰晶玻璃外壳（仅作用于本主题） */
html[data-ui-theme="plugin-glacier-3d"] #root {
  position: relative;
  z-index: 1;
}
@media (max-width: 767px) {
  html[data-ui-theme="plugin-glacier-3d"] #root {
    position: fixed;
  }
}
html[data-ui-theme="plugin-glacier-3d"] body {
  background: linear-gradient(180deg, #0c5cb5 0%, #7cc8f8 45%, #dff3ff 100%);
}
html.dark[data-ui-theme="plugin-glacier-3d"] body {
  background: linear-gradient(180deg, #10427d 0%, #2f7bb8 55%, #4aa4dc 100%);
}

/* 覆盖宿主「动态场景强制 93% 不透明 + 禁用毛玻璃」的兜底规则，恢复通透冰晶玻璃面板 */
html[data-ui-theme="plugin-glacier-3d"][data-ui-ambient-scene]:not([data-ui-ambient-scene="none"]) .workspace-sidebar {
  background: rgba(228, 245, 255, 0.62) !important;
  border-right: 1px solid rgba(2, 132, 199, 0.22) !important;
  backdrop-filter: blur(14px) saturate(150%) !important;
  -webkit-backdrop-filter: blur(14px) saturate(150%) !important;
}
html.dark[data-ui-theme="plugin-glacier-3d"][data-ui-ambient-scene]:not([data-ui-ambient-scene="none"]) .workspace-sidebar {
  background: rgba(16, 62, 106, 0.56) !important;
  border-right-color: rgba(125, 211, 252, 0.24) !important;
}

html[data-ui-theme="plugin-glacier-3d"][data-ui-ambient-scene]:not([data-ui-ambient-scene="none"]) .workspace-header {
  background: rgba(244, 251, 255, 0.66) !important;
  border: 1px solid rgba(255, 255, 255, 0.55) !important;
  box-shadow: 0 10px 30px -18px rgba(2, 60, 120, 0.35), inset 0 1px 0 rgba(255,255,255,0.6) !important;
  backdrop-filter: blur(14px) saturate(140%) !important;
  -webkit-backdrop-filter: blur(14px) saturate(140%) !important;
}
html.dark[data-ui-theme="plugin-glacier-3d"][data-ui-ambient-scene]:not([data-ui-ambient-scene="none"]) .workspace-header {
  background: rgba(20, 72, 118, 0.60) !important;
  border-color: rgba(125, 211, 252, 0.28) !important;
}

html[data-ui-theme="plugin-glacier-3d"][data-ui-ambient-scene]:not([data-ui-ambient-scene="none"]) .live-workbench-panel {
  background: rgba(232, 246, 255, 0.74) !important;
  border-left: 1px solid rgba(2, 132, 199, 0.22) !important;
  backdrop-filter: blur(14px) saturate(140%) !important;
  -webkit-backdrop-filter: blur(14px) saturate(140%) !important;
}
html.dark[data-ui-theme="plugin-glacier-3d"][data-ui-ambient-scene]:not([data-ui-ambient-scene="none"]) .live-workbench-panel {
  background: rgba(16, 60, 104, 0.68) !important;
  border-left-color: rgba(125, 211, 252, 0.24) !important;
}

html[data-ui-theme="plugin-glacier-3d"][data-ui-ambient-scene]:not([data-ui-ambient-scene="none"]) .composer-shell {
  background: rgba(246, 252, 255, 0.82) !important;
  border: 1px solid rgba(2, 132, 199, 0.26) !important;
  box-shadow: 0 18px 38px -22px rgba(2, 60, 120, 0.38), inset 0 1px 0 rgba(255,255,255,0.7) !important;
}
html.dark[data-ui-theme="plugin-glacier-3d"][data-ui-ambient-scene]:not([data-ui-ambient-scene="none"]) .composer-shell {
  background: rgba(18, 66, 110, 0.80) !important;
  border-color: rgba(125, 211, 252, 0.32) !important;
}

/* 低功耗模式（宿主 eco tier / 软件 WebGL）下移除 backdrop-filter 但保留通透渐变填充 */
html[data-ui-theme="plugin-glacier-3d"][data-omni-perf-tier="eco"][data-ui-ambient-scene]:not([data-ui-ambient-scene="none"]) .workspace-sidebar,
html[data-ui-theme="plugin-glacier-3d"][data-omni-perf-tier="eco"][data-ui-ambient-scene]:not([data-ui-ambient-scene="none"]) .workspace-header {
  background: rgba(226, 244, 255, 0.86) !important;
}
html.dark[data-ui-theme="plugin-glacier-3d"][data-omni-perf-tier="eco"][data-ui-ambient-scene]:not([data-ui-ambient-scene="none"]) .workspace-sidebar,
html.dark[data-ui-theme="plugin-glacier-3d"][data-omni-perf-tier="eco"][data-ui-ambient-scene]:not([data-ui-ambient-scene="none"]) .workspace-header {
  background: rgba(18, 66, 110, 0.84) !important;
}

/* 首页与对话区玻璃卡片在动态背景下的通透度增强 */
html[data-ui-theme="plugin-glacier-3d"][data-ui-ambient-scene]:not([data-ui-ambient-scene="none"]) .bg-card,
html[data-ui-theme="plugin-glacier-3d"][data-ui-ambient-scene]:not([data-ui-ambient-scene="none"]) .bg-card\/75 {
  background-color: color-mix(in srgb, var(--card) 78%, transparent) !important;
  border-color: rgba(255, 255, 255, 0.48) !important;
}
html.dark[data-ui-theme="plugin-glacier-3d"][data-ui-ambient-scene]:not([data-ui-ambient-scene="none"]) .bg-card,
html.dark[data-ui-theme="plugin-glacier-3d"][data-ui-ambient-scene]:not([data-ui-ambient-scene="none"]) .bg-card\/75 {
  border-color: rgba(125, 211, 252, 0.28) !important;
}

/* 首页/空态大字在明亮冰雪上的可读性 */
html[data-ui-theme="plugin-glacier-3d"] .empty-stage-title,
html[data-ui-theme="plugin-glacier-3d"] .home-hero-title {
  text-shadow: 0 2px 18px rgba(255, 255, 255, 0.65);
}
html.dark[data-ui-theme="plugin-glacier-3d"] .empty-stage-title,
html.dark[data-ui-theme="plugin-glacier-3d"] .home-hero-title {
  text-shadow: 0 2px 18px rgba(6, 40, 80, 0.55);
}
`
          }
        ],
        shaders: [
          {
            id: "plugin-shader-glacier-3d",
            name: "冰原极光扫描 · 3D",
            enName: "Glacier Aurora Recon 3D",
            category: "scifi",
            swatch: ["#0c5cb5", "#7cc8f8"],
            is3D: true,
            includeCommon: true,
            fragmentShader: FRAG_3D_GLACIER_RECON
          }
        ],
        configuration: []
      },
      marketplace: {
        category: "theme-shader",
        tags: ["3D着色器", "明亮冰川", "极光冰巨星", "玻璃拟态"],
        screenshots: [],
        previewPreset: "workspace-chat"
      }
    },
    clientTsx: `import { defineClientPlugin } from "@codex-omni/plugin-sdk";

const COMPANION_GLSL = ${JSON.stringify(FRAG_3D_GLACIER_RECON)};
const VERT_SRC = "attribute vec2 a_pos; varying vec2 v_uv; void main(){ v_uv = a_pos * 0.5 + 0.5; gl_Position = vec4(a_pos, 0.0, 1.0); }";

export default defineClientPlugin({
  activate(ctx) {
    // Host PluginHostProvider declaratively registers contributes.themes & contributes.shaders.
    // We do NOT call setActiveTheme on activation so user theme choice is never overridden.

    const THEME_ID = "plugin-glacier-3d";
    const SCENE_ID = "plugin-shader-glacier-3d";
    const CANVAS_ID = "omni-glacier-companion-3d";
    let rafId = 0;
    let activeCanvas: HTMLCanvasElement | null = null;
    let activeGl: WebGLRenderingContext | null = null;
    let activeProg: WebGLProgram | null = null;
    let activeBuf: WebGLBuffer | null = null;
    let disposed = false;

    function isExplicitStaticMode(): boolean {
      try {
        for (let i = 0; i < localStorage.length; i++) {
          const k = localStorage.key(i) || "";
          if (k.indexOf("codex-omni-local-render-mode-v1") === 0) {
            const raw = localStorage.getItem(k) || "";
            if (raw.indexOf("static") !== -1) return true;
          }
        }
      } catch (e) {}
      return false;
    }

    function isThemeActive(): boolean {
      const root = document.documentElement;
      return (
        root.dataset.uiTheme === THEME_ID &&
        root.dataset.uiAmbientScene === SCENE_ID &&
        !isExplicitStaticMode()
      );
    }

    function hostHasLiveWebGL(): boolean {
      const canvases = Array.from(document.querySelectorAll("canvas")) as HTMLCanvasElement[];
      for (const c of canvases) {
        if (c.id === CANVAS_ID) continue;
        const style = window.getComputedStyle(c);
        if (style.position === "fixed" && c.clientWidth >= window.innerWidth * 0.5) {
          // If canvas already bound to 2D context (host static fallback), getContext("webgl") returns null
          if (c.getContext("webgl")) return true;
        }
      }
      return false;
    }

    function mountCanvas() {
      if (activeCanvas) return;
      const c = document.createElement("canvas");
      c.id = CANVAS_ID;
      c.setAttribute("aria-hidden", "true");
      c.style.cssText =
        "position:fixed;inset:0;width:100vw;height:100vh;z-index:0;pointer-events:none;transition:opacity .4s ease;";
      document.body.insertBefore(c, document.body.firstChild);
      const gl = c.getContext("webgl", { alpha: false, antialias: false, preserveDrawingBuffer: false });
      if (!gl) { c.remove(); return; }
      const compile = (type: number, src: string) => {
        const sh = gl.createShader(type);
        if (!sh) return null;
        gl.shaderSource(sh, src);
        gl.compileShader(sh);
        if (!gl.getShaderParameter(sh, gl.COMPILE_STATUS)) { gl.deleteShader(sh); return null; }
        return sh;
      };
      const vs = compile(gl.VERTEX_SHADER, VERT_SRC);
      const fs = compile(gl.FRAGMENT_SHADER, COMPANION_GLSL);
      if (!vs || !fs) { c.remove(); return; }
      const prog = gl.createProgram();
      if (!prog) { c.remove(); return; }
      gl.attachShader(prog, vs);
      gl.attachShader(prog, fs);
      gl.linkProgram(prog);
      gl.deleteShader(vs);
      gl.deleteShader(fs);
      if (!gl.getProgramParameter(prog, gl.LINK_STATUS)) { c.remove(); return; }
      gl.useProgram(prog);
      const buf = gl.createBuffer();
      gl.bindBuffer(gl.ARRAY_BUFFER, buf);
      gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 3, -1, -1, 3]), gl.STATIC_DRAW);
      const aPos = gl.getAttribLocation(prog, "a_pos");
      gl.enableVertexAttribArray(aPos);
      gl.vertexAttribPointer(aPos, 2, gl.FLOAT, false, 0, 0);
      activeCanvas = c;
      activeGl = gl;
      activeProg = prog;
      activeBuf = buf;
    }

    function unmountCanvas() {
      if (rafId) cancelAnimationFrame(rafId);
      rafId = 0;
      if (activeGl) {
        if (activeBuf) activeGl.deleteBuffer(activeBuf);
        if (activeProg) activeGl.deleteProgram(activeProg);
      }
      activeCanvas?.remove();
      activeCanvas = null;
      activeGl = null;
      activeProg = null;
      activeBuf = null;
    }

    let startMs = performance.now();
    let lastDraw = 0;
    let fpsInterval = 1000 / 16;
    let qualityScale = 0.46;
    const loop = (now: number) => {
      if (disposed || !activeCanvas || !activeGl || !activeProg) return;
      rafId = requestAnimationFrame(loop);
      const gl = activeGl;
      if (document.hidden || now - lastDraw < fpsInterval) return;
      const delta = lastDraw === 0 ? 60 : now - lastDraw;
      lastDraw = now;
      // Adaptive software-GPU governor: relax framerate & pixel budget when frames are heavy
      if (delta > 190 && fpsInterval < 110) {
        fpsInterval = 1000 / 9;
        qualityScale = Math.max(0.28, qualityScale * 0.72);
      } else if (delta > 115 && fpsInterval < 80) {
        fpsInterval = 1000 / 12;
        qualityScale = Math.max(0.32, qualityScale * 0.82);
      }
      const cssW = window.innerWidth || 1280;
      const cssH = window.innerHeight || 800;
      const scale = qualityScale * (cssW < 768 ? 1.25 : cssW > 1600 ? 0.9 : 1.0);
      const w = Math.max(200, Math.min(560, Math.round(cssW * scale)));
      const h = Math.max(160, Math.min(560, Math.round(cssH * scale)));
      if (activeCanvas.width !== w || activeCanvas.height !== h) {
        activeCanvas.width = w;
        activeCanvas.height = h;
      }
      gl.viewport(0, 0, w, h);
      gl.uniform2f(gl.getUniformLocation(activeProg, "u_resolution"), w, h);
      gl.uniform1f(gl.getUniformLocation(activeProg, "u_time"), (now - startMs) * 0.001 + 6.0);
      gl.uniform1f(gl.getUniformLocation(activeProg, "u_dark"), document.documentElement.classList.contains("dark") ? 1.0 : 0.0);
      gl.uniform1f(gl.getUniformLocation(activeProg, "u_energy"), 0.45);
      gl.uniform2f(gl.getUniformLocation(activeProg, "u_pointer"), 0.5, 0.5);
      gl.drawArrays(gl.TRIANGLES, 0, 3);
    };

    const sync = () => {
      if (disposed) return;
      if (isThemeActive() && !hostHasLiveWebGL()) {
        if (!activeCanvas) {
          startMs = performance.now();
          lastDraw = 0;
          mountCanvas();
          if (activeCanvas) rafId = requestAnimationFrame(loop);
        }
      } else if (activeCanvas) {
        unmountCanvas();
      }
    };

    const timer = window.setInterval(sync, 1500);
    const observer = new MutationObserver(() => sync());
    observer.observe(document.documentElement, {
      attributes: true,
      attributeFilter: ["data-ui-theme", "data-ui-ambient-scene", "class"]
    });
    window.addEventListener("resize", sync, { passive: true });
    sync();

    ctx.onDispose(() => {
      disposed = true;
      window.clearInterval(timer);
      observer.disconnect();
      window.removeEventListener("resize", sync);
      unmountCanvas();
    });
  }
});`
  },
  {
    manifest: {
      schemaVersion: 3,
      id: "official.cyber-megacity-3d",
      name: "赛博深城 2049 · 真 3D 摩天峡谷",
      enName: "Cyber Megacity 3D Theme",
      version: "1.0.0",
      kind: "theme",
      author: "Omni Core Team",
      description:
        "银翼杀手风格 3D 细胞精确摩天楼峡谷、体积探照灯与穿梭飞车流光，默认启用顶栏壳层与玻璃材质。",
      engines: { codexOmni: ">=0.1.22" },
      activationEvents: ["onStartup"],
      inject: [],
      optionalInject: ["omni.theme"],
      provides: [],
      overrides: [],
      permissions: ["ui:theme"],
      entrypoints: { client: "dist/client.mjs" },
      contributes: {
        regions: [],
        statusbar: [],
        views: [],
        commands: [],
        menus: {},
        aiTools: [],
        themes: [
          {
            id: "plugin-cyber-megacity-3d",
            name: "赛博深城 · 3D",
            enName: "Cyber Megacity 3D",
            category: "scifi",
            badge: "2049 3D",
            layoutMode: "topbar",
            chatStyle: "cyber-hud",
            scene: "plugin-shader-cyber-megacity-3d",
            themeColorLight: "#eff4ff",
            themeColorDark: "#080d1e",
            preview: {
              canvas: "#080d1e",
              surface: "#111a34",
              sidebar: "#0c1327",
              accent: "#6366f1",
              accentSoft: "rgba(99,102,241,0.2)",
              text: "#e6eeff",
              border: "rgba(99,102,241,0.3)",
              isDarkBias: true
            },
            tokens: {
              light: {
                "--background": "#eff4ff",
                "--foreground": "#0f172a",
                "--live-accent": "#4f46e5"
              },
              dark: {
                "--background": "#080d1e",
                "--foreground": "#e6eeff",
                "--live-accent": "#818cf8"
              }
            }
          }
        ],
        shaders: [
          {
            id: "plugin-shader-cyber-megacity-3d",
            name: "赛博摩天峡谷 · 3D",
            enName: "Cyber Megacity 3D",
            category: "scifi",
            swatch: ["#090f24", "#6366f1"],
            is3D: true,
            includeCommon: true,
            fragmentShader: FRAG_3D_CYBER_MEGACITY
          }
        ],
        configuration: []
      },
      marketplace: {
        category: "theme-shader",
        tags: ["赛博朋克", "2049", "3D建筑", "顶栏壳层"],
        screenshots: [],
        previewPreset: "workspace-chat"
      }
    },
    clientTsx: `import { defineClientPlugin } from "@codex-omni/plugin-sdk";

export default defineClientPlugin({
  activate(ctx) {
    const themeSvc = ctx.optional("omni.theme");
    if (themeSvc && ctx.manifest.contributes.themes[0]) {
      themeSvc.registerTheme(ctx.manifest.contributes.themes[0]);
      themeSvc.setActiveTheme(ctx.manifest.contributes.themes[0].id);
    }
  }
});`
  },
  {
    manifest: {
      schemaVersion: 3,
      id: "official.alpine-cathedral-3d",
      name: "雪峰云海 · 真 3D 高原圣殿主题",
      enName: "Alpine Cathedral 3D Theme",
      version: "1.0.0",
      kind: "theme",
      author: "Omni Core Team",
      description:
        "高海拔 3D 喜马拉雅雪峰刺破翻涌云海，亮色极昼清冽通透、暗色月夜冷峻，适配长时间专注编码与阅读。",
      engines: { codexOmni: ">=0.1.22" },
      activationEvents: ["onStartup"],
      inject: [],
      optionalInject: ["omni.theme"],
      provides: [],
      overrides: [],
      permissions: ["ui:theme"],
      entrypoints: { client: "dist/client.mjs" },
      contributes: {
        regions: [],
        statusbar: [],
        views: [],
        commands: [],
        menus: {},
        aiTools: [],
        themes: [
          {
            id: "plugin-alpine-cathedral-3d",
            name: "雪峰云海 · 3D",
            enName: "Alpine Cathedral 3D",
            category: "glass",
            badge: "NATURE 3D",
            layoutMode: "left-rail",
            chatStyle: "editorial",
            scene: "plugin-shader-alpine-3d",
            themeColorLight: "#f1f6fb",
            themeColorDark: "#0b1622",
            preview: {
              canvas: "#f1f6fb",
              surface: "#ffffff",
              sidebar: "#e7f0f8",
              accent: "#2563eb",
              accentSoft: "rgba(37,99,235,0.14)",
              text: "#0f172a",
              border: "rgba(37,99,235,0.22)",
              isDarkBias: false
            },
            tokens: {
              light: {
                "--background": "#f1f6fb",
                "--foreground": "#0f172a",
                "--live-accent": "#2563eb"
              },
              dark: {
                "--background": "#0b1622",
                "--foreground": "#edf5ff",
                "--live-accent": "#60a5fa"
              }
            }
          }
        ],
        shaders: [
          {
            id: "plugin-shader-alpine-3d",
            name: "高原雪峰云海 · 3D",
            enName: "Alpine Cathedral 3D",
            category: "nature",
            swatch: ["#142438", "#93c5fd"],
            is3D: true,
            includeCommon: true,
            fragmentShader: FRAG_3D_ALPINE_CATHEDRAL
          }
        ],
        configuration: []
      },
      marketplace: {
        category: "theme-shader",
        tags: ["自然景观", "雪峰云海", "3D着色器", "亮色友好"],
        screenshots: [],
        previewPreset: "workspace-chat"
      }
    },
    clientTsx: `import { defineClientPlugin } from "@codex-omni/plugin-sdk";

export default defineClientPlugin({
  activate(ctx) {
    const themeSvc = ctx.optional("omni.theme");
    if (themeSvc && ctx.manifest.contributes.themes[0]) {
      themeSvc.registerTheme(ctx.manifest.contributes.themes[0]);
      themeSvc.setActiveTheme(ctx.manifest.contributes.themes[0].id);
    }
  }
});`
  },
  {
    manifest: {
      schemaVersion: 3,
      id: "official.kyoto-editorial-suite",
      name: "京都纸本 · 静谧出版物主题包",
      enName: "Kyoto Editorial Theme",
      version: "1.0.0",
      kind: "theme",
      author: "Omni Core Team",
      description:
        "迁移自 Codex Omni 经典人文主题：零动效极速省电、和纸暖灰底色 + 朱印红重点 + 专注无界排版，适合深度长对话与文档写作。",
      engines: { codexOmni: ">=0.1.22" },
      activationEvents: ["onStartup"],
      inject: [],
      optionalInject: ["omni.theme"],
      provides: [],
      overrides: [],
      permissions: ["ui:theme"],
      entrypoints: { client: "dist/client.mjs" },
      contributes: {
        regions: [],
        statusbar: [],
        views: [],
        commands: [],
        menus: {},
        aiTools: [],
        themes: [
          {
            id: "plugin-kyoto-editorial",
            name: "京都纸本",
            enName: "Kyoto Editorial",
            category: "minimal",
            badge: "EDITORIAL",
            layoutMode: "zen-focus",
            chatStyle: "magazine",
            scene: "none",
            themeColorLight: "#f5f2eb",
            themeColorDark: "#161413",
            preview: {
              canvas: "#f5f2eb",
              surface: "#fdfcf9",
              sidebar: "#ede9df",
              accent: "#c23b2b",
              accentSoft: "rgba(194,59,43,0.12)",
              text: "#1c1917",
              border: "rgba(28,25,23,0.14)",
              isDarkBias: false
            },
            tokens: {
              light: {
                "--background": "#f5f2eb",
                "--foreground": "#1c1917",
                "--live-accent": "#c23b2b"
              },
              dark: {
                "--background": "#161413",
                "--foreground": "#f3efe8",
                "--live-accent": "#e05a47"
              }
            }
          }
        ],
        shaders: [],
        configuration: []
      },
      marketplace: {
        category: "theme-shader",
        tags: ["京都纸本", "极简出版", "省电无动画", "专注无界"],
        screenshots: [],
        previewPreset: "workspace-chat"
      }
    },
    clientTsx: `import { defineClientPlugin } from "@codex-omni/plugin-sdk";

export default defineClientPlugin({
  activate(ctx) {
    const themeSvc = ctx.optional("omni.theme");
    if (themeSvc && ctx.manifest.contributes.themes[0]) {
      themeSvc.registerTheme(ctx.manifest.contributes.themes[0]);
      themeSvc.setActiveTheme(ctx.manifest.contributes.themes[0].id);
    }
  }
});`
  }
];

/**
 * All 35 official Codex Omni theme suites (every theme beyond the 1 built-in fallback `studio`)
 * packaged as standalone, signed `.omni-pkg` packages in Studio Marketplace so `codex-omni`
 * stays microkernel-lean and users can install, manage, or delete any theme on demand.
 */
export const OFFICIAL_THEME_CATALOG_PACKAGES: SeedPluginTemplate[] = ALL_36_OMNI_THEMES.filter(
  (t) => t.id !== "studio"
).map((theme) => ({
  manifest: {
    schemaVersion: 3,
    id: `official.theme.${theme.id}`,
    name: `${theme.name} · 官方主题包`,
    enName: theme.enName,
    version: "1.0.0",
    kind: "theme",
    author: "Omni Core Team",
    description: `${theme.description}（${theme.layoutHint}）`,
    engines: { codexOmni: ">=0.1.22" },
    activationEvents: ["onStartup"],
    inject: [],
    optionalInject: ["omni.theme"],
    provides: [],
    overrides: [],
    permissions: ["ui:theme"],
    entrypoints: {},
    contributes: {
      regions: [],
      statusbar: [],
      views: [],
      commands: [],
      menus: {},
      aiTools: [],
      themes: [
        {
          id: theme.id,
          name: theme.name,
          enName: theme.enName,
          category: theme.category,
          badge: theme.badge,
          layoutMode: theme.layoutMode,
          homeStyle: theme.homeStyle,
          loginStyle: theme.loginStyle,
          emptyStageStyle: theme.emptyStageStyle,
          chatStyle: theme.chatStyle,
          headerPreset: theme.headerPreset,
          scene: theme.scene,
          layoutConfig: theme.layoutConfig,
          description: theme.description,
          layoutHint: theme.layoutHint,
          liveFxLabel: theme.liveFxLabel,
          themeColorLight: theme.themeColorLight,
          themeColorDark: theme.themeColorDark,
          preview: theme.preview,
          tokens: { light: {}, dark: {} }
        }
      ],
      shaders: [],
      configuration: []
    },
    marketplace: {
      category: "theme-shader",
      tags: ["官方主题包", theme.badge, theme.category, theme.id].filter(Boolean),
      screenshots: [],
      previewPreset: "workspace-chat"
    }
  },
  clientTsx: `import { defineClientPlugin } from "@codex-omni/plugin-sdk";

// Declarative official theme package: mounted cleanly by Codex Omni PluginHostProvider
export default defineClientPlugin({
  activate() {}
});`
}));
