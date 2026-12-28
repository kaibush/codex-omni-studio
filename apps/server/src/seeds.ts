import { readFileSync } from "node:fs";
import {
  OmniPluginManifestSchema,
  type OmniPluginManifest
} from "@codex-omni/plugin-sdk";
import {
  POSTCARDS,
  STUDIO_PRESETS,
  RETIRED_PRESETS,
  postcardTokens,
  FRAG_3D_ALPINE_CATHEDRAL,
  FRAG_3D_CYBER_MEGACITY,
  FRAG_3D_GLACIER_RECON
} from "@codex-omni/plugin-sdk/studio";

export interface SeedPluginTemplate {
  manifest: OmniPluginManifest;
  clientTsx: string;
  serverTs?: string | undefined;
  shaderGlsl?: string | undefined;
  styleCss?: string | undefined;
}

// Themes declare their resources. Only the host decides when to select or draw them.
const DECLARATIVE_THEME_CLIENT = `import { defineClientPlugin } from "@codex-omni/plugin-sdk";
export default defineClientPlugin({ activate() {} });`;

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
      id: "official.cyber-megacity-3d",
      name: "赛博深城 2049 · 真 3D 摩天峡谷",
      enName: "Cyber Megacity 3D Theme",
      version: "1.0.1",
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
    clientTsx: DECLARATIVE_THEME_CLIENT
  },
  {
    manifest: {
      schemaVersion: 3,
      id: "official.alpine-cathedral-3d",
      name: "雪峰云海 · 真 3D 高原圣殿主题",
      enName: "Alpine Cathedral 3D Theme",
      version: "1.0.1",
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
    clientTsx: DECLARATIVE_THEME_CLIENT
  },
  {
    manifest: {
      schemaVersion: 3,
      id: "official.kyoto-editorial-suite",
      name: "京都纸本 · 静谧出版物主题包",
      enName: "Kyoto Editorial Theme",
      version: "1.0.1",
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
    clientTsx: DECLARATIVE_THEME_CLIENT
  }
];

/** The glacier package keeps its installed ID and its 3D scene as an opt-in alternative. */
const catalog: SeedPluginTemplate[] = STUDIO_PRESETS.filter(
  theme => theme.id !== "studio" && !RETIRED_PRESETS.has(theme.id)
).map(theme => ({
  manifest: {
    schemaVersion: 3,
    id: theme.id === "plugin-glacier-3d" ? "official.glacier-cyber-3d-suite" : `official.theme.${theme.id}`,
    name: POSTCARDS.includes(theme) ? theme.name : `${theme.name} · 官方主题包`,
    enName: theme.enName,
    version: theme.id === "plugin-glacier-3d" ? "3.3.0" : theme.id === "rain-pond" ? "1.3.2" : POSTCARDS.includes(theme) ? "1.2.0" : "1.0.0",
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
          tokens: postcardTokens(theme.id) ?? { light: {}, dark: {} }
        }
      ],
      shaders: theme.id === "plugin-glacier-3d" ? [{
        id: "plugin-shader-glacier-3d", name: "冰原 · 三维远征", category: "nature", is3D: true,
        swatch: ["#0c5cb5", "#7cc8f8"], includeCommon: true, fragmentShader: FRAG_3D_GLACIER_RECON
      }] : [],
      configuration: []
    },
    marketplace: {
      category: "theme-shader",
      tags: ["官方主题包", theme.badge, theme.category, theme.id].filter(Boolean),
      screenshots: [],
      previewPreset: "workspace-chat"
    }
  },
  clientTsx: DECLARATIVE_THEME_CLIENT
}));

const glacier = catalog.find(seed => seed.manifest.id === "official.glacier-cyber-3d-suite")!;
export const OFFICIAL_THEME_CATALOG_PACKAGES = catalog.filter(seed => seed !== glacier);
glacier.clientTsx = readFileSync(new URL("../plugins/glacier.tsx", import.meta.url), "utf8");
glacier.manifest.entrypoints = { client: "dist/client.mjs" };
glacier.manifest.permissions.push("ui:regions:override");
glacier.manifest.contributes.regions.push({ region: "theme.explore:plugin-glacier-3d", mode: "replace" });
OFFICIAL_SEED_PLUGINS.push(glacier);

OFFICIAL_SEED_PLUGINS.push({
  manifest: OmniPluginManifestSchema.parse({
    schemaVersion: 3,
    id: "official.session-radar",
    name: "会话雷达",
    enName: "Session Radar",
    version: "1.0.0",
    kind: "workbench",
    author: "Omni Core Team",
    description: "搜索已加载的会话，点雷达编号直接跳转，也可切换工程。底栏优先打开刚停止运行的后台会话，再轮换查看运行中的任务。仅跟踪当前加载的会话，刷新或停用即清空提醒。",
    inject: ["omni.projects", "omni.sessions", "omni.router"],
    permissions: ["workspace:read", "ui:workbench", "ui:statusbar"],
    entrypoints: { client: "dist/client.mjs" },
    contributes: {
      views: [{ id: "session-radar", container: "workbench.right", title: "会话雷达" }],
      statusbar: [{ id: "radar-jump", alignment: "right", label: "会话跳转" }]
    },
    marketplace: { category: "workbench-tool", tags: ["工程切换", "会话搜索", "运行提醒", "状态栏"] }
  }),
  clientTsx: readFileSync(new URL("../../web/src/plugins/session-radar.tsx", import.meta.url), "utf8")
});

OFFICIAL_SEED_PLUGINS.push({
  manifest: OmniPluginManifestSchema.parse({
    schemaVersion: 3,
    id: "official.recent-sessions-pro",
    name: "最近对话增强",
    enName: "Recent Sessions Pro",
    version: "1.0.0",
    kind: "ui-region",
    author: "Omni Core Team",
    description: "自定义顶栏「最近对话」的停靠位置、宽度、背景、模糊、圆角和阴影。安装后在插件设置中调整，保留原生排序、运行状态和跳转。仅修改外观，无需读取会话。",
    inject: ["omni.theme"],
    permissions: ["ui:theme"],
    entrypoints: { client: "dist/client.mjs" },
    contributes: {
      configuration: [
        { key: "side", label: "显示位置", type: "select", default: "right", options: [
          { label: "左侧", value: "left" }, { label: "右侧", value: "right" }
        ] },
        { key: "width", label: "面板宽度 (px)", type: "number", min: 280, max: 800, default: 420 },
        { key: "opacity", label: "背景不透明度 (%)", type: "number", min: 0, max: 100, default: 80 },
        { key: "blur", label: "背景模糊 (px)", description: "宿主启用动态背景时可能暂停模糊效果。", type: "number", min: 0, max: 40, default: 12 },
        { key: "radius", label: "面板圆角 (px)", type: "number", min: 0, max: 36, default: 16 },
        { key: "theme", label: "面板配色", type: "select", default: "auto", options: [
          { label: "跟随主题", value: "auto" }, { label: "浅色", value: "light" }, { label: "深色", value: "dark" }
        ] },
        { key: "shadow", label: "面板阴影", type: "boolean", default: true },
        { key: "mobile", label: "窄屏铺满", description: "窄屏下使用可用宽度，保留两侧安全间距。", type: "boolean", default: true }
      ]
    },
    marketplace: { category: "workbench-tool", tags: ["最近对话", "浮层", "毛玻璃", "左右停靠"] }
  }),
  clientTsx: readFileSync(new URL("../../web/src/plugins/recent-sessions-pro.tsx", import.meta.url), "utf8")
});

OFFICIAL_SEED_PLUGINS.push({
  manifest: OmniPluginManifestSchema.parse({
    schemaVersion: 3,
    id: "official.background-tuner",
    name: "背景调光台",
    enName: "Background Tuner",
    version: "1.1.1",
    kind: "ui-region",
    author: "Omni Core Team",
    description:
      "在工作台「更多 → 插件工具」或状态栏打开，手机和电脑均可拖动、折叠，实时调节壁纸与动态场景背景的透明度、明亮度、对比度、饱和度与柔焦模糊。支持按住对比原图、一键快捷预设与浅/深色分套记忆，不修改微内核，停用即无损还原。",
    inject: ["omni.theme"],
    permissions: ["ui:theme", "ui:statusbar", "ui:workbench"],
    entrypoints: { client: "dist/client.mjs" },
    contributes: {
      statusbar: [{ id: "bg-tuner-trigger", alignment: "right", label: "背景调光" }],
      commands: [
        {
          command: "bg-tuner.toggle",
          title: "背景调光台：打开 / 关闭悬浮面板",
          keybinding: "Mod+Shift+B",
          slash: "/bg-tune"
        }
      ],
      configuration: [
        { key: "opacity", label: "背景透明度 (%)", type: "number", min: 0, max: 100, default: 100 },
        { key: "brightness", label: "明亮度 (%)", type: "number", min: 40, max: 160, default: 100 },
        { key: "contrast", label: "对比度 (%)", type: "number", min: 60, max: 150, default: 100 },
        { key: "saturate", label: "饱和度 (%)", type: "number", min: 0, max: 180, default: 100 },
        { key: "blur", label: "柔焦模糊 (px)", type: "number", min: 0, max: 24, default: 0 },
        { key: "separatePolarity", label: "浅色 / 深色分别记忆", type: "boolean", default: true }
      ]
    },
    marketplace: {
      category: "workbench-tool",
      tags: ["背景调光", "悬浮窗", "透明度", "明亮度", "壁纸增强"]
    }
  }),
  clientTsx: readFileSync(new URL("../../web/src/plugins/background-tuner.tsx", import.meta.url), "utf8")
});
