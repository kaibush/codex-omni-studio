import type { OmniPluginManifest } from "@codex-omni/plugin-sdk";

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
      version: "1.1.0",
      kind: "ui-region",
      author: "Omni Core Team",
      description:
        "彻底替换默认左侧工程树，改造成 Arc 浏览器风格顶部空间胶囊轨 + 置顶高频对话卡片 + 悬浮新建指令舱，停用自动无损恢复原侧栏。",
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
      const projects = projectsSvc ? projectsSvc.list() : [];
      const activeProj = projectsSvc ? projectsSvc.getActive() : projects[0];
      const sessions = activeProj && sessionsSvc ? sessionsSvc.listByProject(activeProj.id) : [];

      return (
        <aside className="arc-sidebar-preview" style={{
          display: "flex", flexDirection: "column", height: "100%", padding: "12px",
          background: "linear-gradient(180deg, rgba(56,189,248,0.12), rgba(99,102,241,0.06))",
          borderRight: "1px solid rgba(56,189,248,0.28)", gap: "10px"
        }}>
          <div style={{ fontSize: "10px", fontWeight: 700, letterSpacing: "0.08em", opacity: 0.7 }}>
            ARC SPACES · 空间切换轨
          </div>
          <div style={{ display: "flex", gap: "6px", flexWrap: "wrap" }}>
            {projects.map((p) => (
              <button
                key={p.id}
                onClick={() => routerSvc && routerSvc.openProject(p.id)}
                style={{
                  padding: "5px 10px", borderRadius: "999px", fontSize: "11px", fontWeight: 600,
                  border: "1px solid rgba(56,189,248,0.4)",
                  background: activeProj && activeProj.id === p.id ? "#0ea5e9" : "rgba(15,23,42,0.25)",
                  color: activeProj && activeProj.id === p.id ? "#fff" : "inherit",
                  cursor: "pointer"
                }}
              >
                ✦ {p.name}
              </button>
            ))}
          </div>
          <div style={{ flex: 1, overflowY: "auto", display: "flex", flexDirection: "column", gap: "6px", marginTop: "4px" }}>
            {sessions.map((s) => (
              <div
                key={s.id}
                onClick={() => routerSvc && routerSvc.openSession(s.projectId, s.id)}
                style={{
                  padding: "8px 10px", borderRadius: "10px", fontSize: "12px", cursor: "pointer",
                  background: "rgba(56,189,248,0.10)", border: "1px solid rgba(56,189,248,0.22)",
                  display: "flex", justifyContent: "space-between", alignItems: "center"
                }}
              >
                <span>{s.title}</span>
                {s.isRunning ? <span style={{ color: "#34d399", fontSize: "10px" }}>● RUN</span> : null}
              </div>
            ))}
          </div>
          <button
            onClick={() => activeProj && sessionsSvc && sessionsSvc.create(activeProj.id, { title: "Arc 极速新会话" })}
            style={{
              padding: "8px", borderRadius: "10px", fontSize: "12px", fontWeight: 600,
              background: "#0ea5e9", color: "#fff", border: "none", cursor: "pointer"
            }}
          >
            + 新建 Arc 空间对话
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
      version: "2.0.0",
      kind: "theme",
      author: "Omni Core Team",
      description:
        "包含真 3D 极地冰川激光雷达着色器与高通透冰晶暗夜/极昼双极性配色令牌，零代码冲突，一键热切全站质感。",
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
            category: "scifi",
            badge: "3D GLSL",
            layoutMode: "left-rail",
            chatStyle: "editorial",
            scene: "plugin-shader-glacier-3d",
            themeColorLight: "#eef8ff",
            themeColorDark: "#06101c",
            preview: {
              canvas: "#06101c",
              surface: "#0c1c2e",
              sidebar: "#081423",
              accent: "#22d3ee",
              accentSoft: "rgba(34,211,238,0.18)",
              text: "#e2f3ff",
              border: "rgba(34,211,238,0.28)",
              isDarkBias: true
            },
            tokens: {
              light: {
                "--background": "#eef8ff",
                "--foreground": "#0c1b2a",
                "--live-accent": "#0284c7"
              },
              dark: {
                "--background": "#06101c",
                "--foreground": "#e2f3ff",
                "--live-accent": "#22d3ee"
              }
            }
          }
        ],
        shaders: [
          {
            id: "plugin-shader-glacier-3d",
            name: "冰原雷达扫描 · 3D",
            category: "scifi",
            swatch: ["#0ea5e9", "#2dd4bf"],
            is3D: true,
            includeCommon: true,
            fragmentShader:
              "void main() { vec2 uv = v_uv; float scan = exp(-abs(fract(uv.y * 8.0 - u_time * 0.6) - 0.5) * 18.0); vec3 col = mix(vec3(0.03,0.09,0.18), vec3(0.12,0.92,0.96), scan * 0.65); gl_FragColor = vec4(col * 0.85, 0.85); }"
          }
        ],
        configuration: []
      },
      marketplace: {
        category: "theme-shader",
        tags: ["3D着色器", "WebGL", "冰川科幻", "双极性主题"],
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
