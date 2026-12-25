/**
 * 1:1 `OmniKernel` Host Simulator (`LiveKernelSimulator`).
 *
 * Boots a real `OmniKernel` instance with:
 * - Mock `omni.projects`, `omni.sessions`, `omni.router`, `omni.theme` IoC services
 * - Real `@omni-builtin/*` baseline modules (`shell.sidebar`, `shell.header`,
 *   `chat.timeline`, `shell.composer`, `shell.workbench`, `shell.statusbar`)
 * - Hot-mounts any Marketplace or Creator Draft plugin LIVE so users can interact
 *   with replaced sidebars, wrapped composers, custom workbench tabs, statusbar
 *   telemetry pills, and 3D themes before downloading or installing!
 */

import {
  defineOmniPlugin,
  OmniKernel,
  OmniServices,
  validateOmniPluginManifest,
  type OmniPluginManifest,
  type OmniProjectSummary,
  type OmniSessionSummary,
  type OmniStatusbarItemSpec,
  type OmniThemeContribution,
  type OmniWorkbenchViewSpec
} from "@codex-omni/plugin-sdk";
import React, { useEffect, useRef, useState } from "react";
import { loadCompiledClientPluginModule } from "./runtime-loader";

const STUDIO_GLSL_COMMON = `
precision highp float;
varying vec2 v_uv;
uniform vec2 u_resolution;
uniform float u_time;
uniform float u_dark;
uniform float u_energy;
uniform vec2 u_pointer;

mat2 rot2(float a) { float s = sin(a), c = cos(a); return mat2(c, -s, s, c); }
float hash12(vec2 p) {
  vec3 p3 = fract(vec3(p.xyx) * 0.1031);
  p3 += dot(p3, p3.yzx + 33.33);
  return fract((p3.x + p3.y) * p3.z);
}
float vnoise2(vec2 p) {
  vec2 i = floor(p), f = fract(p);
  f = f * f * (3.0 - 2.0 * f);
  return mix(
    mix(hash12(i), hash12(i + vec2(1.0, 0.0)), f.x),
    mix(hash12(i + vec2(0.0, 1.0)), hash12(i + vec2(1.0, 1.0)), f.x),
    f.y
  );
}
float fbm2(vec2 p) {
  float s = 0.0, a = 0.5;
  mat2 m = mat2(0.80, 0.60, -0.60, 0.80);
  for (int i = 0; i < 4; i++) { s += a * vnoise2(p); p = m * p * 2.04 + vec2(1.7, 9.2); a *= 0.5; }
  return s;
}
float ign(vec2 fc) {
  return fract(52.9829189 * fract(dot(fc, vec2(0.06711056, 0.00583715))));
}
vec2 aspectUv(vec2 uv) {
  vec2 p = uv - 0.5;
  p.x *= u_resolution.x / max(1.0, u_resolution.y);
  return p;
}
vec3 acesFilm(vec3 x) {
  return clamp((x * (2.51 * x + 0.03)) / (x * (2.43 * x + 0.59) + 0.14), 0.0, 1.0);
}
`;

const STUDIO_VERT_SRC = `
attribute vec2 a_pos;
varying vec2 v_uv;
void main() {
  v_uv = a_pos * 0.5 + 0.5;
  gl_Position = vec4(a_pos, 0.0, 1.0);
}
`;

function ShaderPreviewLayer({
  glslSource,
  isDark,
  onCompileError
}: {
  glslSource: string;
  isDark: boolean;
  onCompileError: (err: string | null) => void;
}) {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas || !glslSource.trim()) {
      onCompileError(null);
      return;
    }
    const gl = canvas.getContext("webgl", {
      alpha: true,
      premultipliedAlpha: true,
      antialias: false
    });
    if (!gl) return;

    const raw = glslSource.trim();
    const hasHeader =
      /uniform\s+float\s+u_time\b/.test(raw) || /precision\s+(lowp|mediump|highp)\s+float/.test(raw);
    const fragSrc = hasHeader ? raw : `${STUDIO_GLSL_COMMON}\n${raw}`;

    const vs = gl.createShader(gl.VERTEX_SHADER);
    const fs = gl.createShader(gl.FRAGMENT_SHADER);
    if (!vs || !fs) return;
    gl.shaderSource(vs, STUDIO_VERT_SRC);
    gl.compileShader(vs);
    gl.shaderSource(fs, fragSrc);
    gl.compileShader(fs);
    if (!gl.getShaderParameter(fs, gl.COMPILE_STATUS)) {
      const log = gl.getShaderInfoLog(fs) || "GLSL compile error";
      onCompileError(`GLSL 编译失败: ${log.trim()}`);
      gl.deleteShader(vs);
      gl.deleteShader(fs);
      return;
    }
    const prog = gl.createProgram();
    if (!prog) return;
    gl.attachShader(prog, vs);
    gl.attachShader(prog, fs);
    gl.linkProgram(prog);
    gl.deleteShader(vs);
    gl.deleteShader(fs);
    if (!gl.getProgramParameter(prog, gl.LINK_STATUS)) {
      onCompileError(`GLSL 链接失败: ${gl.getProgramInfoLog(prog) ?? ""}`);
      gl.deleteProgram(prog);
      return;
    }
    onCompileError(null);

    const buf = gl.createBuffer();
    gl.bindBuffer(gl.ARRAY_BUFFER, buf);
    gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 3, -1, -1, 3]), gl.STATIC_DRAW);
    gl.useProgram(prog);
    const aPos = gl.getAttribLocation(prog, "a_pos");
    gl.enableVertexAttribArray(aPos);
    gl.vertexAttribPointer(aPos, 2, gl.FLOAT, false, 0, 0);

    const uRes = gl.getUniformLocation(prog, "u_resolution");
    const uTime = gl.getUniformLocation(prog, "u_time");
    const uDark = gl.getUniformLocation(prog, "u_dark");
    const uEnergy = gl.getUniformLocation(prog, "u_energy");
    const uPtr = gl.getUniformLocation(prog, "u_pointer");

    let disposed = false;
    let rafId = 0;
    const startMs = performance.now();
    const render = (now = performance.now()) => {
      if (disposed) return;
      const w = Math.max(160, Math.min(480, Math.round((canvas.clientWidth || 360) * 0.7)));
      const h = Math.max(120, Math.min(360, Math.round((canvas.clientHeight || 280) * 0.7)));
      if (canvas.width !== w || canvas.height !== h) {
        canvas.width = w;
        canvas.height = h;
      }
      gl.viewport(0, 0, canvas.width, canvas.height);
      gl.clearColor(0, 0, 0, 0);
      gl.clear(gl.COLOR_BUFFER_BIT);
      gl.uniform2f(uRes, canvas.width, canvas.height);
      gl.uniform1f(uTime, (now - startMs) * 0.001 + 4.0);
      gl.uniform1f(uDark, isDark ? 1.0 : 0.0);
      gl.uniform1f(uEnergy, 0.4);
      gl.uniform2f(uPtr, 0.5, 0.5);
      gl.drawArrays(gl.TRIANGLES, 0, 3);
      rafId = window.requestAnimationFrame(render);
    };
    render();

    return () => {
      disposed = true;
      window.cancelAnimationFrame(rafId);
      gl.deleteBuffer(buf);
      gl.deleteProgram(prog);
    };
  }, [glslSource, isDark, onCompileError]);

  return <canvas ref={canvasRef} className="sim-shader-canvas" aria-hidden="true" />;
}

interface SimulatorProps {
  manifest: OmniPluginManifest;
  compiledClientMjs: string;
  styleCss?: string | undefined;
  shaderGlsl?: string | undefined;
  onSelectRegionForXRay?: ((regionId: string) => void) | undefined;
}

export function LiveKernelSimulator({
  manifest,
  compiledClientMjs,
  styleCss,
  shaderGlsl,
  onSelectRegionForXRay
}: SimulatorProps) {
  const hostFrameRef = useRef<HTMLDivElement | null>(null);
  const [pluginEnabled, setPluginEnabled] = useState(true);
  const [isDark, setIsDark] = useState(true);
  const [viewport, setViewport] = useState<"desktop" | "mobile">("desktop");
  const [xray, setXray] = useState(false);
  const [activeWorkbenchTab, setActiveWorkbenchTab] = useState("terminal");
  const [activeProjectId, setActiveProjectId] = useState("proj-omni");
  const [activeSessionId, setActiveSessionId] = useState("sess-1");
  const [customTheme, setCustomTheme] = useState<OmniThemeContribution | null>(null);
  const [tick, setTick] = useState(0);
  const [runtimeError, setRuntimeError] = useState<string | null>(null);
  const [shaderError, setShaderError] = useState<string | null>(null);

  const [projects] = useState<OmniProjectSummary[]>([
    { id: "proj-omni", name: "codex-omni", path: "/workspace/codex-omni", updatedAt: "刚刚" },
    { id: "proj-studio", name: "omni-studio", path: "/workspace/omni-studio", updatedAt: "5分钟前" },
    { id: "proj-kernel", name: "agent-harness", path: "/workspace/harness", updatedAt: "1小时前" }
  ]);

  const [sessions, setSessions] = useState<OmniSessionSummary[]>([
    {
      id: "sess-1",
      projectId: "proj-omni",
      title: "重构微内核插件化与侧边栏解耦",
      client: "codex",
      archived: false,
      isRunning: true,
      unread: false,
      updatedAt: "运行中"
    },
    {
      id: "sess-2",
      projectId: "proj-omni",
      title: "实现真 3D 冰原行者 WebGL 着色器",
      client: "codex",
      archived: false,
      isRunning: false,
      unread: false,
      updatedAt: "10分钟前"
    },
    {
      id: "sess-3",
      projectId: "proj-studio",
      title: "搭建插件广场与实时交互预览沙箱",
      client: "claude",
      archived: false,
      isRunning: true,
      unread: true,
      updatedAt: "运行中"
    }
  ]);

  const [kernel] = useState(() => new OmniKernel({ enforcePermissions: false }));

  // Re-build kernel state whenever simulated data, plugin code, or enabled toggle changes
  useEffect(() => {
    let cancelled = false;
    setRuntimeError(null);
    setCustomTheme(null);

    const boot = async () => {
      await kernel.dispose();

      // 1. Provide real interactive IoC Services to both Built-in & External Plugins!
      kernel.provideCoreService(OmniServices.Projects, {
        list: () => projects,
        getActive: () => projects.find((p) => p.id === activeProjectId) ?? projects[0] ?? null,
        create: async ({ name, path }) => ({
          id: `proj-${Date.now()}`,
          name,
          path,
          updatedAt: "刚刚"
        }),
        remove: async () => {},
        updatePath: async () => {},
        subscribe: () => () => {}
      });

      kernel.provideCoreService(OmniServices.JobsSessions, {
        listByProject: (pid: string) => sessions.filter((s) => s.projectId === pid),
        getActive: () => sessions.find((s) => s.id === activeSessionId) ?? null,
        create: async (pid: string, opts?: { title?: string }) => {
          const created: OmniSessionSummary = {
            id: `sess-${Date.now()}`,
            projectId: pid,
            title: opts?.title ?? "新建插件对话",
            client: "codex",
            archived: false,
            isRunning: false,
            unread: false,
            updatedAt: "刚刚"
          };
          setSessions((prev) => [created, ...prev]);
          setActiveSessionId(created.id);
          return created;
        },
        rename: async () => {},
        setArchived: async () => {},
        removeMany: async () => {},
        rewindToTurn: async () => {},
        subscribe: () => () => {}
      });

      kernel.provideCoreService(OmniServices.Router, {
        currentPath: `/projects/${activeProjectId}/sessions/${activeSessionId}`,
        activeProjectId,
        activeSessionId,
        navigate: () => {},
        openHome: () => {},
        openProject: (pid: string) => {
          setActiveProjectId(pid);
          const first = sessions.find((s) => s.projectId === pid);
          if (first) setActiveSessionId(first.id);
        },
        openSession: (pid: string, sid: string) => {
          setActiveProjectId(pid);
          setActiveSessionId(sid);
        },
        openSettings: () => {},
        subscribe: () => () => {}
      });

      kernel.provideCoreService(OmniServices.Theme, {
        resolvedPolarity: isDark ? "dark" : "light",
        activeThemeId: "studio",
        setActiveTheme: () => {},
        registerTheme: (t: OmniThemeContribution) => {
          if (!cancelled) setCustomTheme(t);
          return () => {
            if (!cancelled) setCustomTheme(null);
          };
        },
        registerShader: () => () => {},
        injectCss: () => () => {}
      });

      // 2. Register Default `@omni-builtin/*` Plugins (proving Built-ins ARE Plugins!)
      const mkBuiltin = (id: string, name: string): OmniPluginManifest => {
        const r = validateOmniPluginManifest({
          schemaVersion: 3,
          id,
          name,
          version: "1.0.0",
          kind: "builtin",
          author: "Omni Core",
          description: name
        });
        if (!r.ok) throw new Error(r.error);
        return r.manifest;
      };

      kernel.registerPlugin({
        manifest: mkBuiltin("@omni-builtin/sidebar", "默认工程树侧边栏"),
        loader: () =>
          defineOmniPlugin({
            activate(ctx) {
              ctx.ui.mountBuiltinRegion("shell.sidebar", () => (
                <aside className="sim-builtin-sidebar">
                  <div className="sim-sec-title">默认工程树 (@omni-builtin/sidebar)</div>
                  {projects.map((proj) => (
                    <div key={proj.id} className="sim-proj-group">
                      <div
                        onClick={() => setActiveProjectId(proj.id)}
                        className={`sim-proj-row ${proj.id === activeProjectId ? "active" : ""}`}
                      >
                        📁 {proj.name}
                      </div>
                      {proj.id === activeProjectId
                        ? sessions
                            .filter((s) => s.projectId === proj.id)
                            .map((s) => (
                              <div
                                key={s.id}
                                onClick={() => setActiveSessionId(s.id)}
                                className={`sim-sess-row ${s.id === activeSessionId ? "active" : ""}`}
                              >
                                <span>{s.title}</span>
                                {s.isRunning ? <span className="sim-dot" /> : null}
                              </div>
                            ))
                        : null}
                    </div>
                  ))}
                </aside>
              ));
            }
          })
      });

      kernel.registerPlugin({
        manifest: mkBuiltin("@omni-builtin/composer", "默认悬浮指令舱"),
        loader: () =>
          defineOmniPlugin({
            activate(ctx) {
              ctx.ui.mountBuiltinRegion("shell.composer", () => (
                <div className="sim-builtin-composer">
                  <span>向 Codex 发送指令，支持 /斜杠命令 与 @文件引用...</span>
                  <span className="sim-send-btn">发送 ↑</span>
                </div>
              ));
            }
          })
      });

      kernel.registerPlugin({
        manifest: mkBuiltin("@omni-builtin/statusbar", "默认底部状态栏"),
        loader: () =>
          defineOmniPlugin({
            activate(ctx) {
              ctx.ui.registerStatusbarItem({
                id: "builtin-branch",
                alignment: "left",
                priority: 100,
                component: () => <span>⎇ master · WS 已连接</span>
              });
              ctx.ui.registerStatusbarItem({
                id: "builtin-host",
                alignment: "right",
                priority: 10,
                component: () => <span>CPU 12% · MEM 48%</span>
              });
            }
          })
      });

      // 3. Hot-mount the external Marketplace / Studio plugin!
      if (pluginEnabled && compiledClientMjs.trim()) {
        try {
          const clientDef = await loadCompiledClientPluginModule(compiledClientMjs);
          kernel.registerPlugin({
            manifest,
            enabled: true,
            loader: () => clientDef
          });
        } catch (err) {
          if (!cancelled) {
            setRuntimeError(err instanceof Error ? err.message : String(err));
          }
        }
      }

      await kernel.start();
      if (!cancelled) setTick((v) => v + 1);
    };

    void boot();
    const unsub = kernel.subscribe(() => {
      if (!cancelled) setTick((v) => v + 1);
    });
    return () => {
      cancelled = true;
      unsub();
    };
  }, [kernel, manifest, compiledClientMjs, pluginEnabled, activeProjectId, activeSessionId, sessions, projects, isDark]);

  // Inject plugin styleCss cleanly scoped to the simulator host frame
  useEffect(() => {
    const container = hostFrameRef.current;
    const css = pluginEnabled ? (styleCss ?? "").trim() : "";
    if (!container || !css) return;

    const styleEl = document.createElement("style");
    styleEl.setAttribute("data-omni-sim-style", manifest.id);
    const scopeId = `sim-scope-${manifest.id.replace(/[^a-zA-Z0-9_-]/g, "-")}`;
    // Prefix simple selectors for universal browser compatibility alongside @scope
    const scopedCss = css.replace(
      /(^|\})\s*([^{}@]+)\{/g,
      (_, boundary: string, selectorList: string) => {
        const prefixed = selectorList
          .split(",")
          .map((sel) => `.${scopeId} ${sel.trim()}`)
          .join(", ");
        return `${boundary}\n${prefixed} {`;
      }
    );
    styleEl.textContent = scopedCss;
    container.appendChild(styleEl);

    return () => {
      styleEl.remove();
    };
  }, [manifest.id, pluginEnabled, styleCss]);

  void tick;
  const scopeClass = `sim-scope-${manifest.id.replace(/[^a-zA-Z0-9_-]/g, "-")}`;
  const effectiveShaderGlsl =
    (shaderGlsl ?? "").trim() || manifest.contributes.shaders?.[0]?.fragmentShader?.trim() || "";
  const hasShaders = Boolean(effectiveShaderGlsl);
  const sidebarDesc = kernel.regions.resolveRegion("shell.sidebar");
  const composerDesc = kernel.regions.resolveRegion("shell.composer");
  const leftStatus = kernel.regions.getSlotItems<OmniStatusbarItemSpec>("statusbar:left");
  const rightStatus = kernel.regions.getSlotItems<OmniStatusbarItemSpec>("statusbar:right");
  const customViews = kernel.regions.getSlotItems<OmniWorkbenchViewSpec>("views:workbench.right");

  const SidebarComp = sidebarDesc.component;
  const ComposerComp = composerDesc.component;
  const activeSession = sessions.find((s) => s.id === activeSessionId) ?? sessions[0];

  const themePreview = customTheme?.preview;
  const stageBg = themePreview
    ? isDark
      ? themePreview.canvas
      : customTheme?.themeColorLight ?? "#f8fafc"
    : isDark
      ? "#0b101d"
      : "#f8fafc";
  const stageFg = isDark ? "#e2e8f0" : "#0f172a";
  const accentColor = themePreview?.accent ?? "#38bdf8";

  const xrayWrap = (regionId: string, owner: string | null, children: React.ReactNode) => (
    <div
      onClick={
        xray && onSelectRegionForXRay
          ? (e) => {
              e.stopPropagation();
              onSelectRegionForXRay(regionId);
            }
          : undefined
      }
      style={{
        position: "relative",
        height: "100%",
        outline: xray ? `1.5px dashed ${accentColor}` : "none",
        cursor: xray && onSelectRegionForXRay ? "crosshair" : "default"
      }}
    >
      {xray ? (
        <span
          style={{
            position: "absolute",
            top: 4,
            right: 4,
            zIndex: 30,
            padding: "1px 6px",
            borderRadius: 4,
            fontSize: 10,
            fontFamily: "monospace",
            background: accentColor,
            color: "#041019",
            fontWeight: 700
          }}
        >
          {regionId} ← {owner ?? "builtin"}
        </span>
      ) : null}
      {children}
    </div>
  );

  return (
    <div className="sim-shell-wrapper">
      {/* Simulator Control Toolbar */}
      <div className="sim-toolbar">
        <div className="sim-toolbar-left">
          <button
            type="button"
            onClick={() => setPluginEnabled((v) => !v)}
            className={`sim-pill ${pluginEnabled ? "active-green" : ""}`}
          >
            {pluginEnabled ? "● 插件已热挂载 (点此对比原生)" : "○ 已挂起插件 (显示原生默认)"}
          </button>
          <button
            type="button"
            onClick={() => setXray((v) => !v)}
            className={`sim-pill ${xray ? "active-cyan" : ""}`}
          >
            ⌖ 区域透视镜 (X-Ray)
          </button>
        </div>
        <div className="sim-toolbar-right">
          <button type="button" onClick={() => setIsDark((v) => !v)} className="sim-pill">
            {isDark ? "🌙 深色极性" : "☀️ 浅色极性"}
          </button>
          <button
            type="button"
            onClick={() => setViewport((v) => (v === "desktop" ? "mobile" : "desktop"))}
            className="sim-pill"
          >
            {viewport === "desktop" ? "🖥️ 桌面宽屏" : "📱 手机 390px"}
          </button>
        </div>
      </div>

      {runtimeError || shaderError ? (
        <div className="sim-error-banner">
          ⚠ 插件沙箱捕获异常：{runtimeError ?? shaderError}
        </div>
      ) : null}

      {/* Simulated 1:1 Codex Omni Host Frame */}
      <div
        ref={hostFrameRef}
        className={`sim-host-frame ${scopeClass}`}
        style={{
          maxWidth: viewport === "mobile" ? 390 : "100%",
          margin: viewport === "mobile" ? "0 auto" : undefined,
          background: stageBg,
          color: stageFg,
          borderColor: themePreview?.border ?? "rgba(148,163,184,0.22)"
        }}
      >
        <div
          className="sim-body-grid"
          style={{
            gridTemplateColumns:
              viewport === "mobile" ? "1fr" : "230px minmax(0, 1fr) 260px"
          }}
        >
          {/* Region 1: Primary Sidebar */}
          {viewport === "desktop" ? (
            <div className="sim-col-sidebar">
              {xrayWrap(
                "shell.sidebar",
                sidebarDesc.activeOwnerPluginId,
                SidebarComp ? <SidebarComp /> : null
              )}
            </div>
          ) : null}

          {/* Region 2: Header + Chat Timeline + Composer */}
          <div className="sim-col-main">
            <header className="sim-header">
              <div>
                <strong>{activeSession?.title ?? "工作台会话"}</strong>
                <span className="sim-badge" style={{ borderColor: accentColor, color: accentColor }}>
                  {manifest.name}
                </span>
              </div>
              <div className="sim-header-meta">
                {pluginEnabled && hasShaders ? (
                  <span className="sim-shader-pill" title="该插件贡献了 WebGL / GLSL 着色器">
                    ✦ GLSL Shader Live
                  </span>
                ) : null}
                <span style={{ fontSize: 11, opacity: 0.7 }}>OmniKernel v0.3 · 零重启热插拔</span>
              </div>
            </header>

            <div className="sim-timeline">
              {pluginEnabled && effectiveShaderGlsl ? (
                <ShaderPreviewLayer
                  glslSource={effectiveShaderGlsl}
                  isDark={isDark}
                  onCompileError={setShaderError}
                />
              ) : null}
              <div className="sim-msg-user">
                帮我验证当前插件对微内核区域的接管、包装与状态栏实时扩展效果
              </div>
              <div className="sim-exec-rail" style={{ borderLeftColor: accentColor }}>
                ⚡ Execution Rail · 已激活插件：{pluginEnabled ? manifest.id : "仅内置插件"}
                {sidebarDesc.activeOwnerPluginId !== "@omni-builtin/sidebar"
                  ? ` · 侧边栏已由 ${sidebarDesc.activeOwnerPluginId} 整块接管`
                  : ""}
                {composerDesc.activeWrapperPluginIds.length > 0
                  ? ` · 输入框已挂载包装器 (${composerDesc.activeWrapperPluginIds.join(", ")})`
                  : ""}
              </div>
              <div className="sim-msg-ai">
                当前运行在真实 <code>OmniKernel</code> 微内核容器中。你可以点击上方{" "}
                <strong>「插件已热挂载」</strong> 按钮实时对比插件启用前后的界面结构变化，或点击左侧空间/会话验证数据服务联动。
              </div>
            </div>

            <div className="sim-composer-slot">
              {xrayWrap(
                "shell.composer",
                composerDesc.activeWrapperPluginIds[0] ?? composerDesc.activeOwnerPluginId,
                ComposerComp ? <ComposerComp /> : null
              )}
            </div>
          </div>

          {/* Region 3: Right LiveWorkbench (Built-in Tabs + Plugin-Contributed Views!) */}
          {viewport === "desktop" ? (
            <div className="sim-col-workbench">
              {xrayWrap(
                "shell.workbench",
                customViews[0]?.pluginId ?? "@omni-builtin/workbench",
                <div className="sim-workbench-inner">
                  <div className="sim-wb-tabs">
                    <button
                      type="button"
                      onClick={() => setActiveWorkbenchTab("terminal")}
                      className={`sim-wb-tab ${activeWorkbenchTab === "terminal" ? "active" : ""}`}
                    >
                      终端
                    </button>
                    <button
                      type="button"
                      onClick={() => setActiveWorkbenchTab("files")}
                      className={`sim-wb-tab ${activeWorkbenchTab === "files" ? "active" : ""}`}
                    >
                      文件
                    </button>
                    {customViews.map((v) => (
                      <button
                        key={v.id}
                        type="button"
                        onClick={() => setActiveWorkbenchTab(v.id)}
                        className={`sim-wb-tab plugin-tab ${activeWorkbenchTab === v.id ? "active" : ""}`}
                      >
                        {v.item.title}
                      </button>
                    ))}
                  </div>
                  <div className="sim-wb-body">
                    {(() => {
                      const matched = customViews.find((v) => v.id === activeWorkbenchTab);
                      if (matched) {
                        const ViewComp = matched.item.component;
                        return (
                          <ViewComp
                            projectId={activeProjectId}
                            sessionId={activeSessionId}
                          />
                        );
                      }
                      if (activeWorkbenchTab === "files") {
                        return (
                          <div style={{ padding: 12, fontSize: 12, opacity: 0.8 }}>
                            <div>📂 packages/plugin-sdk/src</div>
                            <div style={{ paddingLeft: 14 }}>📄 kernel.ts</div>
                            <div style={{ paddingLeft: 14 }}>📄 regions.ts</div>
                            <div style={{ paddingLeft: 14 }}>📄 hooks.ts</div>
                          </div>
                        );
                      }
                      return (
                        <div style={{ padding: 12, fontFamily: "monospace", fontSize: 11, opacity: 0.85 }}>
                          $ omni-pkg check .<br />
                          ✓ Valid Schema v3 ({manifest.id}@{manifest.version})<br />
                          {customViews.length > 0
                            ? `💡 提示：点击上方高亮插件 Tab「${customViews[0]?.item.title}」查看扩展视图！`
                            : "$ Ready."}
                        </div>
                      );
                    })()}
                  </div>
                </div>
              )}
            </div>
          ) : null}
        </div>

        {/* Region 4: Bottom Statusbar (`statusbar:left` + `statusbar:right`) */}
        <footer className="sim-statusbar">
          {xrayWrap(
            "shell.statusbar",
            rightStatus[0]?.pluginId ?? "@omni-builtin/statusbar",
            <div className="sim-statusbar-inner">
              <div className="sim-sb-side">
                {leftStatus.map((entry) => {
                  const Comp = entry.item.component;
                  return <Comp key={`${entry.pluginId}:${entry.id}`} isDark={isDark} />;
                })}
              </div>
              <div className="sim-sb-side">
                {rightStatus.map((entry) => {
                  const Comp = entry.item.component;
                  return <Comp key={`${entry.pluginId}:${entry.id}`} isDark={isDark} />;
                })}
              </div>
            </div>
          )}
        </footer>
      </div>
    </div>
  );
}
