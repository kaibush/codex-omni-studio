/**
 * 1:1 `OmniKernel` Host Simulator (`LiveKernelSimulator`).
 *
 * Boots a fresh `OmniKernel` instance per configuration/plugin change with:
 * - Live `omni.projects`, `omni.sessions`, `omni.router`, `omni.theme` IoC services
 * - Real `@omni-builtin/*` baseline modules (`shell.sidebar`, `shell.composer`, `shell.statusbar`)
 * - Hot-mounts any Marketplace or Creator Draft plugin LIVE with cohesive Light/Dark
 *   and Desktop/Mobile (390px) host emulation.
 */

import {
  ALL_26_FRAGMENT_SHADERS,
  defineOmniPlugin,
  GLSL_3D_COMMON,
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
import {
  Activity,
  AlertTriangle,
  Command,
  Cpu,
  Crosshair,
  FileCode2,
  Folder,
  FolderKanban,
  GitBranch,
  Home,
  Menu,
  MessageSquare,
  Monitor,
  Moon,
  PanelRight,
  Pause,
  Play,
  Send,
  Smartphone,
  Sparkles,
  Sun,
  Terminal,
  X,
  Zap
} from "lucide-react";
import React, { useEffect, useRef, useState } from "react";
import { loadCompiledClientPluginModule } from "./runtime-loader";
import { defaultLiveAnimation, isSoftwareWebGL } from "./SpecimenStage";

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
  live,
  onCompileError
}: {
  glslSource: string;
  isDark: boolean;
  live: boolean;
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
      antialias: false,
      preserveDrawingBuffer: false
    });
    if (!gl) return;

    const handleContextLost = (e: Event) => {
      e.preventDefault();
    };
    canvas.addEventListener("webglcontextlost", handleContextLost, false);

    const raw = glslSource.trim();
    const hasHeader =
      /uniform\s+float\s+u_time\b/.test(raw) ||
      /precision\s+(lowp|mediump|highp)\s+float/.test(raw);
    const fragSrc = hasHeader ? raw : `${GLSL_3D_COMMON}\n${raw}`;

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

    const isSoftGl = typeof window !== "undefined" && isSoftwareWebGL();
    const shouldAnimate = live;

    let disposed = false;
    let rafId = 0;
    let lastDraw = 0;
    const startMs = performance.now();
    const targetPtr = { x: 0.5, y: 0.5 };
    const smoothPtr = { x: 0.5, y: 0.5 };
    const parentEl = canvas.parentElement;
    const onPointerMove = (e: PointerEvent) => {
      const rect = parentEl?.getBoundingClientRect();
      if (!rect || rect.width < 10 || rect.height < 10) return;
      targetPtr.x = Math.max(0, Math.min(1, (e.clientX - rect.left) / rect.width));
      targetPtr.y = Math.max(0, Math.min(1, 1 - (e.clientY - rect.top) / rect.height));
    };
    const onPointerLeave = () => {
      targetPtr.x = 0.5;
      targetPtr.y = 0.5;
    };
    parentEl?.addEventListener("pointermove", onPointerMove, { passive: true });
    parentEl?.addEventListener("pointerleave", onPointerLeave, { passive: true });
    // Cap software-rendered live preview gently at 12fps so cloud desktops stay responsive
    const minIntervalMs = isSoftGl ? 1000 / 12 : 1000 / 24;
    const render = (now = performance.now()) => {
      if (disposed || gl.isContextLost()) return;
      if (shouldAnimate) {
        rafId = window.requestAnimationFrame(render);
        if (document.hidden) return;
        if (now - lastDraw < minIntervalMs && lastDraw !== 0) return;
      }
      lastDraw = now;
      smoothPtr.x += (targetPtr.x - smoothPtr.x) * 0.08;
      smoothPtr.y += (targetPtr.y - smoothPtr.y) * 0.08;
      const cssW = canvas.clientWidth || 360;
      const cssH = canvas.clientHeight || 260;
      const isNarrow = cssW < 620;
      const scale = isSoftGl ? (isNarrow ? 0.8 : 0.62) : 0.85;
      const maxW = isSoftGl ? 640 : isNarrow ? 640 : 960;
      const maxH = isSoftGl ? 960 : isNarrow ? 1100 : 640;
      const w = Math.max(220, Math.min(maxW, Math.round(cssW * scale)));
      const h = Math.max(180, Math.min(maxH, Math.round(cssH * scale)));
      if (canvas.width !== w || canvas.height !== h) {
        canvas.width = w;
        canvas.height = h;
      }
      gl.viewport(0, 0, canvas.width, canvas.height);
      gl.clearColor(0, 0, 0, 0);
      gl.clear(gl.COLOR_BUFFER_BIT);
      gl.uniform2f(uRes, canvas.width, canvas.height);
      gl.uniform1f(uTime, shouldAnimate ? (now - startMs) * 0.001 + 4.2 : 4.2);
      gl.uniform1f(uDark, isDark ? 1.0 : 0.0);
      gl.uniform1f(uEnergy, 0.45);
      gl.uniform2f(uPtr, smoothPtr.x, smoothPtr.y);
      gl.drawArrays(gl.TRIANGLES, 0, 3);
    };
    render();

    return () => {
      disposed = true;
      window.cancelAnimationFrame(rafId);
      canvas.removeEventListener("webglcontextlost", handleContextLost);
      parentEl?.removeEventListener("pointermove", onPointerMove);
      parentEl?.removeEventListener("pointerleave", onPointerLeave);
      gl.deleteBuffer(buf);
      gl.deleteProgram(prog);
    };
  }, [glslSource, isDark, live, onCompileError]);

  return <canvas ref={canvasRef} className="sim-shader-canvas" aria-hidden="true" />;
}

interface SimulatorProps {
  manifest: OmniPluginManifest;
  compiledClientMjs: string;
  styleCss?: string | undefined;
  shaderGlsl?: string | undefined;
  initialDark?: boolean | undefined;
  onSelectRegionForXRay?: ((regionId: string) => void) | undefined;
}

function scopeAndSanitizeCss(rawCss: string, scopeId: string): string {
  // Strip comments and obviously dangerous directives/values
  let css = rawCss
    .replace(/\/\*[\s\S]*?\*\//g, "")
    .replace(/@(?:import|charset|namespace)\b[^;]*;?/gi, "")
    .replace(/expression\s*\(/gi, "invalid(")
    .replace(/url\s*\(\s*(['"]?)\s*(?:javascript|vbscript|data\s*:\s*text\/html)/gi, "url($1about:blank");

  // Brace-aware selector scoping so plugin CSS cannot break out of .scopeId
  let out = "";
  let i = 0;
  let depth = 0;
  while (i < css.length) {
    const nextOpen = css.indexOf("{", i);
    const nextClose = css.indexOf("}", i);
    if (nextOpen === -1 && nextClose === -1) {
      break;
    }
    if (nextClose !== -1 && (nextOpen === -1 || nextClose < nextOpen)) {
      if (depth > 0) {
        out += css.slice(i, nextClose + 1);
        depth -= 1;
      }
      i = nextClose + 1;
      continue;
    }
    const prelude = css.slice(i, nextOpen).trim();
    if (!prelude) {
      i = nextOpen + 1;
      depth += 1;
      out += "{";
      continue;
    }
    if (prelude.startsWith("@")) {
      // Allow safe conditional group rules (@media/@supports/@keyframes), drop others
      if (/^@(media|supports|container|keyframes|-webkit-keyframes)\b/i.test(prelude)) {
        out += `${prelude} {`;
        depth += 1;
      } else {
        // Skip entire unknown at-rule block
        let skipDepth = 1;
        let j = nextOpen + 1;
        while (j < css.length && skipDepth > 0) {
          if (css[j] === "{") skipDepth += 1;
          else if (css[j] === "}") skipDepth -= 1;
          j += 1;
        }
        i = j;
        continue;
      }
    } else {
      const scoped = prelude
        .split(",")
        .map((sel) => sel.trim())
        .filter((sel) => sel && !sel.startsWith(":root") && sel !== "html" && sel !== "body")
        .map((sel) => (sel.startsWith(`.${scopeId}`) ? sel : `.${scopeId} ${sel}`))
        .join(", ");
      out += `${scoped || `.${scopeId} __blocked__`} {`;
      depth += 1;
    }
    i = nextOpen + 1;
  }
  while (depth > 0) {
    out += "}";
    depth -= 1;
  }
  return out;
}

function pickContrastInk(hexOrColor: string | undefined): string {
  if (!hexOrColor) return "#ffffff";
  const m = hexOrColor.trim().match(/^#([0-9a-f]{3}|[0-9a-f]{6})$/i);
  if (!m) return "#ffffff";
  const raw = m[1]!;
  const hex = raw.length === 3 ? raw.split("").map((c) => c + c).join("") : raw;
  const r = parseInt(hex.slice(0, 2), 16);
  const g = parseInt(hex.slice(2, 4), 16);
  const b = parseInt(hex.slice(4, 6), 16);
  const lum = (0.299 * r + 0.587 * g + 0.114 * b) / 255;
  return lum > 0.62 ? "#111215" : "#ffffff";
}

function isColorDark(hexOrColor: string | undefined): boolean | null {
  if (!hexOrColor) return null;
  const m = hexOrColor.trim().match(/^#([0-9a-f]{3}|[0-9a-f]{6})/i);
  if (!m) return null;
  const raw = m[1]!;
  const hex = raw.length === 3 ? raw.split("").map((c) => c + c).join("") : raw;
  const r = parseInt(hex.slice(0, 2), 16);
  const g = parseInt(hex.slice(2, 4), 16);
  const b = parseInt(hex.slice(4, 6), 16);
  return (0.299 * r + 0.587 * g + 0.114 * b) / 255 < 0.5;
}

export function LiveKernelSimulator({
  manifest,
  compiledClientMjs,
  styleCss,
  shaderGlsl,
  initialDark = false,
  onSelectRegionForXRay
}: SimulatorProps) {
  const declarativeTheme = manifest.contributes.themes?.[0] ?? null;
  const nativeThemeDark =
    declarativeTheme?.preview?.isDarkBias ?? isColorDark(declarativeTheme?.preview?.canvas) ?? initialDark;

  const hostFrameRef = useRef<HTMLDivElement | null>(null);
  const isDarkRef = useRef(declarativeTheme ? Boolean(nativeThemeDark) : initialDark);
  const [pluginEnabled, setPluginEnabled] = useState(true);
  const [isDark, setIsDark] = useState<boolean>(() =>
    declarativeTheme ? Boolean(nativeThemeDark) : initialDark
  );
  const [simSurface, setSimSurface] = useState<"workbench" | "home">("workbench");
  const [liveAnim, setLiveAnim] = useState<boolean>(() => defaultLiveAnimation());
  const [pureScene, setPureScene] = useState(false);
  const [drawerOpen, setDrawerOpen] = useState(false);
  const [dockExpanded, setDockExpanded] = useState(false);
  const [workbenchOverride, setWorkbenchOverride] = useState<boolean | null>(null);
  isDarkRef.current = isDark;
  const [viewport, setViewport] = useState<"desktop" | "mobile">(() =>
    typeof window !== "undefined" && window.innerWidth <= 767 ? "mobile" : "desktop"
  );
  const [mobileSimPane, setMobileSimPane] = useState<"chat" | "sidebar" | "workbench">("chat");
  const [xray, setXray] = useState(false);
  const [activeWorkbenchTab, setActiveWorkbenchTab] = useState("terminal");
  const [activeProjectId, setActiveProjectId] = useState("proj-omni");
  const [activeSessionId, setActiveSessionId] = useState("sess-1");
  const [customTheme, setCustomTheme] = useState<OmniThemeContribution | null>(null);
  const [runtimeError, setRuntimeError] = useState<string | null>(null);
  const [shaderError, setShaderError] = useState<string | null>(null);
  const [kernel, setKernel] = useState<OmniKernel | null>(null);
  const [tick, setTick] = useState(0);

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

  // Boot a fresh OmniKernel whenever simulated data, plugin code, or enabled toggle changes
  useEffect(() => {
    let cancelled = false;
    const nextKernel = new OmniKernel({ enforcePermissions: true });
    setRuntimeError(null);
    setCustomTheme(null);

    const boot = async () => {
      // 1. Provide real interactive IoC Services
      nextKernel.provideCoreService(OmniServices.Projects, {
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

      nextKernel.provideCoreService(OmniServices.JobsSessions, {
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

      nextKernel.provideCoreService(OmniServices.Router, {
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

      nextKernel.provideCoreService(OmniServices.Theme, {
        resolvedPolarity: isDarkRef.current ? "dark" : "light",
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

      // 2. Register Default `@omni-builtin/*` Plugins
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

      nextKernel.registerPlugin({
        manifest: mkBuiltin("@omni-builtin/sidebar", "默认工程树侧边栏"),
        loader: () =>
          defineOmniPlugin({
            activate(ctx) {
              ctx.ui.mountBuiltinRegion("shell.sidebar", () => (
                <aside className="sim-builtin-sidebar">
                  <div className="sim-sec-title">工程与对话 · BUILTIN</div>
                  {projects.map((proj) => (
                    <div key={proj.id} className="sim-proj-group">
                      <button
                        type="button"
                        onClick={() => setActiveProjectId(proj.id)}
                        className={`sim-proj-row ${proj.id === activeProjectId ? "active" : ""}`}
                      >
                        <Folder size={13} aria-hidden="true" />
                        <span>{proj.name}</span>
                      </button>
                      {proj.id === activeProjectId
                        ? sessions
                            .filter((s) => s.projectId === proj.id)
                            .map((s) => (
                              <button
                                key={s.id}
                                type="button"
                                onClick={() => setActiveSessionId(s.id)}
                                className={`sim-sess-row ${s.id === activeSessionId ? "active" : ""}`}
                              >
                                <span className="sim-sess-title">{s.title}</span>
                                {s.isRunning ? <span className="sim-dot" aria-label="运行中" /> : null}
                              </button>
                            ))
                        : null}
                    </div>
                  ))}
                </aside>
              ));
            }
          })
      });

      nextKernel.registerPlugin({
        manifest: mkBuiltin("@omni-builtin/composer", "默认悬浮指令舱"),
        loader: () =>
          defineOmniPlugin({
            activate(ctx) {
              ctx.ui.mountBuiltinRegion("shell.composer", () => (
                <div className="sim-builtin-composer">
                  <span className="sim-composer-placeholder">
                    向 Codex 发送指令，支持 /斜杠命令 与 @文件引用...
                  </span>
                  <span className="sim-send-btn">
                    <Send size={12} aria-hidden="true" />
                    <span>发送</span>
                  </span>
                </div>
              ));
            }
          })
      });

      nextKernel.registerPlugin({
        manifest: mkBuiltin("@omni-builtin/statusbar", "默认底部状态栏"),
        loader: () =>
          defineOmniPlugin({
            activate(ctx) {
              ctx.ui.registerStatusbarItem({
                id: "builtin-branch",
                alignment: "left",
                priority: 100,
                component: () => (
                  <span className="sim-sb-item">
                    <GitBranch size={12} aria-hidden="true" />
                    <span>master · WS 已连接</span>
                  </span>
                )
              });
              ctx.ui.registerStatusbarItem({
                id: "builtin-host",
                alignment: "right",
                priority: 10,
                component: () => <span className="sim-sb-item">CPU 12% · MEM 48%</span>
              });
            }
          })
      });

      // 3. Hot-mount external Marketplace / Studio plugin
      if (pluginEnabled && compiledClientMjs.trim()) {
        try {
          const clientDef = await loadCompiledClientPluginModule(compiledClientMjs);
          nextKernel.registerPlugin({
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

      await nextKernel.start();
      if (!cancelled) {
        setKernel((prev) => {
          if (prev && prev !== nextKernel) void prev.dispose();
          return nextKernel;
        });
        setTick((v) => v + 1);
      } else {
        await nextKernel.dispose();
      }
    };

    const unsub = nextKernel.subscribe(() => {
      if (!cancelled) setTick((v) => v + 1);
    });
    void boot();

    return () => {
      cancelled = true;
      unsub();
    };
  }, [manifest, compiledClientMjs, pluginEnabled, activeProjectId, activeSessionId, sessions, projects]);

  // Dispose active kernel only when simulator unmounts
  const kernelRef = useRef<OmniKernel | null>(null);
  kernelRef.current = kernel;
  useEffect(() => {
    return () => {
      if (kernelRef.current) {
        void kernelRef.current.dispose();
        kernelRef.current = null;
      }
    };
  }, []);

  // Auto-select plugin custom workbench tab when plugin contributes one
  useEffect(() => {
    if (!kernel) return;
    const views = kernel.regions.getSlotItems<OmniWorkbenchViewSpec>("views:workbench.right");
    if (views[0]) {
      setActiveWorkbenchTab(views[0].id);
    } else if (activeWorkbenchTab !== "terminal" && activeWorkbenchTab !== "files") {
      setActiveWorkbenchTab("terminal");
    }
  }, [kernel, tick]);

  // Inject plugin styleCss cleanly scoped to the simulator host frame
  useEffect(() => {
    const container = hostFrameRef.current;
    const css = pluginEnabled ? (styleCss ?? "").trim() : "";
    if (!container || !css) return;

    const styleEl = document.createElement("style");
    styleEl.setAttribute("data-omni-sim-style", manifest.id);
    const scopeId = `sim-scope-${manifest.id.replace(/[^a-zA-Z0-9_-]/g, "-")}`;
    styleEl.textContent = scopeAndSanitizeCss(css, scopeId);
    container.appendChild(styleEl);

    return () => {
      styleEl.remove();
    };
  }, [manifest.id, pluginEnabled, styleCss]);

  void tick;
  const scopeClass = `sim-scope-${manifest.id.replace(/[^a-zA-Z0-9_-]/g, "-")}`;
  // Fallback to declarative `manifest.contributes.themes[0]` so official theme packages render faithfully!
  const effectiveTheme = pluginEnabled ? (customTheme ?? declarativeTheme) : null;
  const themePreview = effectiveTheme?.preview ?? null;
  const themeSceneId = effectiveTheme?.scene ?? "";
  const effectiveShaderGlsl =
    (shaderGlsl ?? "").trim() ||
    manifest.contributes.shaders?.[0]?.fragmentShader?.trim() ||
    (themeSceneId && themeSceneId !== "none" ? (ALL_26_FRAGMENT_SHADERS[themeSceneId] ?? "") : "");
  const hasShaders = Boolean(effectiveShaderGlsl);

  const sidebarDesc = kernel?.regions.resolveRegion("shell.sidebar");
  const composerDesc = kernel?.regions.resolveRegion("shell.composer");
  const leftStatus = kernel?.regions.getSlotItems<OmniStatusbarItemSpec>("statusbar:left") ?? [];
  const rightStatus = kernel?.regions.getSlotItems<OmniStatusbarItemSpec>("statusbar:right") ?? [];
  const customViews = kernel?.regions.getSlotItems<OmniWorkbenchViewSpec>("views:workbench.right") ?? [];

  const SidebarComp = sidebarDesc?.component ?? null;
  const ComposerComp = composerDesc?.component ?? null;
  const activeSession = sessions.find((s) => s.id === activeSessionId) ?? sessions[0];

  const accentColor = themePreview?.accent ?? (isDark ? "#4aa3f5" : "#1f76cc");
  const accentInk = pickContrastInk(accentColor);
  const sidebarOwner = sidebarDesc?.activeOwnerPluginId ?? "@omni-builtin/sidebar";

  const layoutMode = effectiveTheme?.layoutMode ?? "left-rail";
  const chatStyle = effectiveTheme?.chatStyle ?? "editorial";
  const homeStyle = effectiveTheme?.homeStyle ?? "studio";
  const isOverlayLayout =
    layoutMode === "topbar" || layoutMode === "dock" || layoutMode === "zen-focus";
  const drawerSide: "left" | "right" | null =
    layoutMode === "topbar" ? "right" : layoutMode === "dock" || layoutMode === "zen-focus" ? "left" : null;
  const pluginStatusItems = [...leftStatus, ...rightStatus].filter(
    (entry) => entry.pluginId !== "@omni-builtin/statusbar"
  );
  const showPluginStatusbar =
    xray || pluginStatusItems.length > 0;
  const workbenchDefaultOpen = customViews.length > 0 || !isOverlayLayout;
  const desktopWorkbenchOpen = workbenchOverride ?? workbenchDefaultOpen;

  useEffect(() => {
    setDrawerOpen(false);
    setDockExpanded(false);
    setWorkbenchOverride(null);
  }, [manifest.id, layoutMode]);

  // Match theme preview tokens faithfully when polarity matches the theme's native bias;
  // flip cleanly to themeColorDark / themeColorLight when the user toggles polarity manually.
  const themeNativeIsDark = Boolean(themePreview?.isDarkBias ?? isColorDark(themePreview?.canvas));
  const useNativeTokens = Boolean(themePreview) && isDark === themeNativeIsDark;

  const simStyleVars = (
    themePreview
      ? {
          "--sim-accent": accentColor,
          "--sim-accent-ink": accentInk,
          "--sim-accent-soft": themePreview.accentSoft ?? (isDark ? "rgba(255,255,255,0.12)" : "rgba(24,24,27,0.08)"),
          ...(useNativeTokens
            ? {
                "--sim-bg": themePreview.canvas,
                "--sim-surface": themePreview.surface,
                "--sim-sidebar": themePreview.sidebar,
                "--sim-surface-2": themePreview.accentSoft ?? themePreview.sidebar,
                "--sim-ink": themePreview.text,
                "--sim-muted": themePreview.text,
                "--sim-border": themePreview.border
              }
            : isDark
              ? {
                  "--sim-bg": effectiveTheme?.tokens?.dark?.["--background"] ?? effectiveTheme?.themeColorDark ?? "#121316",
                  "--sim-surface": effectiveTheme?.tokens?.dark?.["--card"] ?? effectiveTheme?.themeColorDark ?? "#1c2433",
                  "--sim-sidebar": effectiveTheme?.tokens?.dark?.["--sidebar"] ?? effectiveTheme?.tokens?.dark?.["--card"] ?? "#172030",
                  "--sim-surface-2": effectiveTheme?.tokens?.dark?.["--accent"] ?? "rgba(255,255,255,0.10)",
                  "--sim-ink": effectiveTheme?.tokens?.dark?.["--foreground"] ?? "#f3f5f8",
                  "--sim-muted": effectiveTheme?.tokens?.dark?.["--muted-foreground"] ?? "#c5d3e8",
                  "--sim-border": effectiveTheme?.tokens?.dark?.["--border"] ?? "rgba(255,255,255,0.16)"
                }
              : {
                  "--sim-bg": effectiveTheme?.tokens?.light?.["--background"] ?? effectiveTheme?.themeColorLight ?? "#ffffff",
                  "--sim-surface": effectiveTheme?.tokens?.light?.["--card"] ?? "#ffffff",
                  "--sim-sidebar": effectiveTheme?.tokens?.light?.["--sidebar"] ?? "#f4f4f5",
                  "--sim-surface-2": effectiveTheme?.tokens?.light?.["--accent"] ?? "rgba(0,0,0,0.06)",
                  "--sim-ink": effectiveTheme?.tokens?.light?.["--foreground"] ?? "#18181b",
                  "--sim-muted": effectiveTheme?.tokens?.light?.["--muted-foreground"] ?? "#52525b",
                  "--sim-border": effectiveTheme?.tokens?.light?.["--border"] ?? "rgba(0,0,0,0.12)"
                })
        }
      : { "--sim-accent": accentColor, "--sim-accent-ink": accentInk }
  ) as unknown as React.CSSProperties;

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
      className={xray ? "sim-xray-box" : "sim-slot-fill"}
      style={xray ? { outlineColor: accentColor } : undefined}
    >
      {xray ? (
        <span className="sim-xray-tag" style={{ background: accentColor }}>
          {regionId} ← {owner ?? "builtin"}
        </span>
      ) : null}
      {children}
    </div>
  );

  const showSidebar =
    viewport === "mobile"
      ? mobileSimPane === "sidebar"
      : !isOverlayLayout;
  const showMain = viewport === "desktop" || mobileSimPane === "chat";
  const showWorkbench =
    viewport === "mobile" ? mobileSimPane === "workbench" : desktopWorkbenchOpen;
  const showOverlayDrawer = viewport === "desktop" && isOverlayLayout && drawerOpen && drawerSide !== null;

  return (
    <div className="sim-shell-wrapper">
      {/* Simulator Control Toolbar */}
      <div className="sim-toolbar">
        <div className="sim-toolbar-left">
          <div className="sim-surface-switch" role="tablist" aria-label="预览视图切换">
            <button
              type="button"
              role="tab"
              aria-selected={simSurface === "workbench"}
              className={simSurface === "workbench" ? "active" : ""}
              onClick={() => setSimSurface("workbench")}
            >
              <MessageSquare size={12} />
              <span>工作台</span>
            </button>
            <button
              type="button"
              role="tab"
              aria-selected={simSurface === "home"}
              className={simSurface === "home" ? "active" : ""}
              onClick={() => setSimSurface("home")}
            >
              <Home size={12} />
              <span>主页</span>
            </button>
          </div>

          <button
            type="button"
            onClick={() => setPluginEnabled((v) => !v)}
            className={pluginEnabled ? "active" : ""}
          >
            {pluginEnabled ? <Pause size={13} /> : <Play size={13} />}
            <span className="sim-lbl-full">
              {pluginEnabled ? "插件已挂载 · 对比原生" : "插件已挂起 · 原生态"}
            </span>
            <span className="sim-lbl-short">
              {pluginEnabled ? "插件态" : "原生态"}
            </span>
          </button>
          <button
            type="button"
            onClick={() => setXray((v) => !v)}
            className={xray ? "active" : ""}
          >
            <Crosshair size={13} />
            <span className="sim-lbl-full">透视</span>
            <span className="sim-lbl-short">透视</span>
          </button>
        </div>

        <div className="sim-toolbar-right">
          {hasShaders ? (
            <button
              type="button"
              onClick={() => setLiveAnim((v) => !v)}
              className={liveAnim ? "active" : ""}
              aria-pressed={liveAnim}
              title={liveAnim ? "切换为静态省电帧" : "开启动态着色器预览"}
            >
              {liveAnim ? <Pause size={13} /> : <Play size={13} />}
              <span className="sim-lbl-full">{liveAnim ? "动态中" : "静态帧"}</span>
              <span className="sim-lbl-short">{liveAnim ? "动态" : "静态"}</span>
            </button>
          ) : null}
          {hasShaders && pluginEnabled ? (
            <button
              type="button"
              onClick={() => setPureScene((v) => !v)}
              className={pureScene ? "active" : ""}
              aria-pressed={pureScene}
              title="隐藏所有界面卡片，全幅欣赏纯 3D 电影场景"
            >
              <Sparkles size={13} />
              <span className="sim-lbl-full">{pureScene ? "退出纯享" : "纯享 3D"}</span>
              <span className="sim-lbl-short">{pureScene ? "界面" : "纯享"}</span>
            </button>
          ) : null}
          <button type="button" onClick={() => setIsDark((v) => !v)}>
            {isDark ? <Moon size={13} /> : <Sun size={13} />}
            <span className="sim-lbl-full">{isDark ? "深色极性" : "浅色极性"}</span>
            <span className="sim-lbl-short">{isDark ? "深色" : "浅色"}</span>
          </button>
          <button
            type="button"
            onClick={() => setViewport((v) => (v === "desktop" ? "mobile" : "desktop"))}
            className="sim-viewport-btn"
          >
            {viewport === "desktop" ? <Monitor size={13} /> : <Smartphone size={13} />}
            <span className="sim-lbl-full">{viewport === "desktop" ? "桌面宽屏" : "手机 390px"}</span>
            <span className="sim-lbl-short">{viewport === "desktop" ? "桌面" : "手机"}</span>
          </button>
        </div>
      </div>

      {runtimeError || shaderError ? (
        <div className="sim-error-banner" role="alert">
          <AlertTriangle size={14} aria-hidden="true" />
          <span>插件沙箱捕获异常：{runtimeError ?? shaderError}</span>
        </div>
      ) : null}

      {/* Simulated 1:1 Codex Omni Host Frame */}
      <div className={`sim-stage-well ${viewport === "mobile" ? "is-mobile-well" : ""}`}>
        <div
          ref={hostFrameRef}
          className={`sim-host-frame ${isDark ? "sim-dark" : "sim-light"} ${
            viewport === "mobile" ? "sim-mobile-frame" : "sim-desktop-frame"
          } sim-layout-${layoutMode} sim-chat-${chatStyle} sim-home-${homeStyle} ${scopeClass} ${
            pluginEnabled && effectiveShaderGlsl ? "sim-has-3d-bg" : ""
          } ${pureScene ? "sim-pure-3d" : ""}`}
          style={simStyleVars}
        >
          {pluginEnabled && effectiveShaderGlsl ? (
            <ShaderPreviewLayer
              glslSource={effectiveShaderGlsl}
              isDark={isDark}
              live={liveAnim}
              onCompileError={setShaderError}
            />
          ) : null}
          {simSurface === "home" ? (
            <div className="sim-home-stage">
              <div className="sim-home-topbar">
                <div className="sim-home-brand">
                  <span className="sim-home-dot" />
                  <strong>{effectiveTheme?.name ?? "Codex Omni"}</strong>
                  <span className="sim-home-en">{effectiveTheme?.enName ?? "Swiss Studio"}</span>
                </div>
                <div className="sim-home-badges">
                  {effectiveTheme?.badge ? (
                    <span className="sim-home-badge">{effectiveTheme.badge}</span>
                  ) : null}
                  {effectiveTheme?.liveFxLabel ? (
                    <span className="sim-home-fx">{effectiveTheme.liveFxLabel}</span>
                  ) : null}
                </div>
              </div>

              <div className="sim-home-center">
                <span className="sim-home-kicker">
                  {effectiveTheme?.layoutHint ?? `${layoutMode} · ${chatStyle}`}
                </span>
                <h2 className="sim-home-title">
                  {effectiveTheme?.name ?? "极简工作室"}
                </h2>
                <p className="sim-home-desc">
                  {effectiveTheme?.description ?? "开启一个全新的编码、设计与多智能体协作对话。"}
                </p>

                <div className="sim-home-composer">
                  <span>向 {effectiveTheme?.name ?? "Codex"} 发送任务，开始新对话...</span>
                  <button
                    type="button"
                    className="sim-home-send"
                    onClick={() => setSimSurface("workbench")}
                  >
                    <Send size={13} />
                    <span>进入工作台</span>
                  </button>
                </div>

                <div className="sim-home-projects">
                  {projects.map((p) => (
                    <button
                      key={p.id}
                      type="button"
                      className="sim-home-proj-chip"
                      onClick={() => {
                        setActiveProjectId(p.id);
                        setSimSurface("workbench");
                      }}
                    >
                      <Folder size={13} />
                      <span>{p.name}</span>
                    </button>
                  ))}
                </div>
              </div>

              <div className="sim-home-foot">
                <span>布局：{layoutMode}</span>
                <span>首页：{homeStyle}</span>
                <span>对话：{chatStyle}</span>
              </div>

              {layoutMode === "dock" && viewport === "desktop" ? (
                <div className="sim-floating-dock-wrap sim-home-dock-wrap">
                  <div className="sim-floating-dock" role="toolbar" aria-label="悬浮 Dock 导航">
                    <button type="button" className="active" onClick={() => setSimSurface("home")}>
                      <Home size={13} />
                      <span>桌面</span>
                    </button>
                    <button
                      type="button"
                      onClick={() => {
                        setSimSurface("workbench");
                        setDrawerOpen(true);
                      }}
                    >
                      <FolderKanban size={13} />
                      <span>工程</span>
                    </button>
                    {projects.slice(0, 2).map((p) => (
                      <button
                        key={p.id}
                        type="button"
                        onClick={() => {
                          setActiveProjectId(p.id);
                          setSimSurface("workbench");
                        }}
                      >
                        <Folder size={13} />
                        <span>{p.name}</span>
                      </button>
                    ))}
                  </div>
                </div>
              ) : null}
            </div>
          ) : (
            <>
              {/* Mobile 390px Pane Switcher inside Phone Bezel */}
              {viewport === "mobile" ? (
                <div className="sim-mobile-bar" role="tablist" aria-label="手机沙箱面板切换">
                  <button
                    type="button"
                    className={mobileSimPane === "chat" ? "active" : ""}
                    onClick={() => setMobileSimPane("chat")}
                  >
                    对话区
                  </button>
                  <button
                    type="button"
                    className={mobileSimPane === "sidebar" ? "active" : ""}
                    onClick={() => setMobileSimPane("sidebar")}
                  >
                    侧边栏
                  </button>
                  <button
                    type="button"
                    className={mobileSimPane === "workbench" ? "active" : ""}
                    onClick={() => setMobileSimPane("workbench")}
                  >
                    工作台{customViews.length > 0 ? ` (${customViews.length})` : ""}
                  </button>
                </div>
              ) : null}

              {layoutMode === "topbar" && viewport === "desktop" ? (
                <div className="sim-theme-topbar" aria-label="顶部全局工作台导航">
                  <div className="sim-theme-topbar-left">
                    <button
                      type="button"
                      className="sim-topbar-brand"
                      onClick={() => {
                        setDrawerOpen(false);
                        setSimSurface("home");
                      }}
                      title="返回总览主页"
                    >
                      <span className="sim-home-dot" />
                      <strong>Omni</strong>
                    </button>
                    <span className="sim-topbar-sep" aria-hidden="true" />
                    <nav className="sim-theme-topbar-tabs" aria-label="工程标签">
                      <button
                        type="button"
                        onClick={() => {
                          setDrawerOpen(false);
                          setSimSurface("home");
                        }}
                      >
                        <Home size={12} />
                        <span>总览</span>
                      </button>
                      {projects.map((p) => (
                        <button
                          key={p.id}
                          type="button"
                          className={p.id === activeProjectId ? "active" : ""}
                          onClick={() => {
                            setActiveProjectId(p.id);
                            setDrawerOpen(false);
                          }}
                        >
                          {p.name}
                        </button>
                      ))}
                    </nav>
                  </div>
                  <div className="sim-theme-topbar-right">
                    <span className="sim-topbar-kbd" aria-hidden="true">
                      <Command size={11} />
                      <span>⌘K</span>
                    </span>
                    <span className="sim-topbar-icon-btn" title="运行中心" aria-label="运行中心">
                      <Activity size={13} />
                      <span className="sim-topbar-run-dot" />
                    </span>
                    <button
                      type="button"
                      className={`sim-topbar-drawer-btn ${drawerOpen ? "active" : ""}`}
                      onClick={() => setDrawerOpen((v) => !v)}
                      aria-label={drawerOpen ? "收起会话抽屉" : "打开右侧会话抽屉"}
                      title="切换右侧会话抽屉"
                    >
                      <PanelRight size={13} />
                    </button>
                  </div>
                </div>
              ) : null}

              <div
                className={`sim-body-grid ${viewport === "mobile" ? "sim-grid-mobile" : "sim-grid-desktop"} ${
                  !showSidebar ? "sim-no-sidebar" : ""
                } ${!showWorkbench ? "sim-no-workbench" : ""}`}
              >
                {/* Region 1: Primary Sidebar (permanent for left-rail / right-rail / command-split) */}
                {showSidebar ? (
                  <div className="sim-col-sidebar">
                    {xrayWrap("shell.sidebar", sidebarOwner, SidebarComp ? <SidebarComp /> : null)}
                  </div>
                ) : null}

                {/* Region 2: Header + Chat Timeline + Composer */}
                {showMain ? (
                  <div className="sim-col-main">
                    <header className="sim-header">
                      <div className="sim-header-left">
                        {viewport === "desktop" && (layoutMode === "zen-focus" || layoutMode === "dock") ? (
                          <button
                            type="button"
                            className={`sim-header-icon-btn ${drawerOpen ? "active" : ""}`}
                            onClick={() => setDrawerOpen((v) => !v)}
                            title="打开工程与对话抽屉"
                            aria-label="打开工程与对话抽屉"
                          >
                            <Menu size={13} />
                          </button>
                        ) : null}
                        <strong className="sim-header-title">
                          {activeSession?.title ?? "工作台会话"}
                        </strong>
                        <span className="sim-badge">{manifest.name}</span>
                      </div>
                      <div className="sim-header-meta">
                        {pluginEnabled && hasShaders ? (
                          <span className="sim-shader-tag">
                            <Sparkles size={11} aria-hidden="true" />
                            <span>GLSL 3D</span>
                          </span>
                        ) : null}
                        {viewport === "desktop" ? (
                          <button
                            type="button"
                            className={`sim-wb-toggle-btn ${desktopWorkbenchOpen ? "active" : ""}`}
                            onClick={() => setWorkbenchOverride(!desktopWorkbenchOpen)}
                            title={desktopWorkbenchOpen ? "收起工作台" : "打开右侧工作台"}
                            aria-pressed={desktopWorkbenchOpen}
                          >
                            <PanelRight size={12} aria-hidden="true" />
                            <span>工作台</span>
                          </button>
                        ) : null}
                        <span className="sim-meta-ver">OmniKernel v0.3</span>
                      </div>
                    </header>

                    <div className="sim-timeline">
                      <div className="sim-timeline-content">
                        <div className="sim-msg-user">
                          验证当前插件对微内核区域的接管、包装与状态栏实时扩展效果
                        </div>
                        <div className="sim-exec-rail" style={{ borderLeftColor: accentColor }}>
                          <Zap size={12} aria-hidden="true" style={{ color: accentColor }} />
                          <span>
                            Execution Rail · 已激活：{pluginEnabled ? manifest.id : "仅内置模块"}
                            {sidebarOwner !== "@omni-builtin/sidebar"
                              ? ` · 侧边栏已由 ${sidebarOwner} 接管`
                              : ""}
                            {(composerDesc?.activeWrapperPluginIds.length ?? 0) > 0
                              ? ` · 输入框已挂载包装器`
                              : ""}
                          </span>
                        </div>
                        <div className="sim-msg-ai">
                          当前运行在真实 <code>OmniKernel</code> 微内核容器中。点击上方{" "}
                          <strong>「插件已挂载」</strong> 可实时对比原生与插件态差异，或切换右上角{" "}
                          <strong>工作台 / 抽屉</strong> 验证真实布局拓扑。
                        </div>
                      </div>

                      {/* Authentic FloatingOsDock session capsule (bottom-left) inside dock layout */}
                      {layoutMode === "dock" && viewport === "desktop" ? (
                        dockExpanded ? (
                          <div className="sim-dock-session-expanded">
                            <div className="sim-floating-dock" role="toolbar" aria-label="展开的 Dock">
                              <button type="button" onClick={() => setSimSurface("home")}>
                                <Home size={12} />
                                <span>桌面</span>
                              </button>
                              <button
                                type="button"
                                className={drawerOpen ? "active" : ""}
                                onClick={() => setDrawerOpen((v) => !v)}
                              >
                                <FolderKanban size={12} />
                                <span>抽屉</span>
                              </button>
                              {projects.slice(0, 2).map((p) => (
                                <button
                                  key={p.id}
                                  type="button"
                                  className={p.id === activeProjectId ? "active" : ""}
                                  onClick={() => setActiveProjectId(p.id)}
                                >
                                  <Folder size={12} />
                                  <span>{p.name}</span>
                                </button>
                              ))}
                              <button
                                type="button"
                                onClick={() => setDockExpanded(false)}
                                aria-label="收起 Dock"
                                title="收起 Dock"
                              >
                                <X size={12} />
                              </button>
                            </div>
                          </div>
                        ) : (
                          <div className="sim-dock-capsule" role="toolbar" aria-label="Dock 快捷胶囊">
                            <button
                              type="button"
                              className={drawerOpen ? "active" : ""}
                              onClick={() => setDrawerOpen((v) => !v)}
                              title="展开工程与对话抽屉"
                            >
                              <FolderKanban size={13} />
                              <span>工程</span>
                            </button>
                            <button
                              type="button"
                              onClick={() => setSimSurface("home")}
                              title="返回浮岛桌面"
                              aria-label="返回浮岛桌面"
                            >
                              <Home size={13} />
                            </button>
                            <button
                              type="button"
                              onClick={() => setDockExpanded(true)}
                              title="展开灵动 Dock"
                              aria-label="展开灵动 Dock"
                            >
                              <Sparkles size={12} />
                            </button>
                          </div>
                        )
                      ) : null}
                    </div>

                    <div className="sim-composer-slot">
                      {xrayWrap(
                        "shell.composer",
                        composerDesc?.activeWrapperPluginIds[0] ??
                          composerDesc?.activeOwnerPluginId ??
                          "@omni-builtin/composer",
                        ComposerComp ? <ComposerComp /> : null
                      )}
                    </div>
                  </div>
                ) : null}

                {/* Region 3: LiveWorkbench (right side in left-rail/topbar/dock, middle in right-rail) */}
                {showWorkbench ? (
                  <div className="sim-col-workbench">
                    {xrayWrap(
                      "shell.workbench",
                      customViews[0]?.pluginId ?? "@omni-builtin/workbench",
                      <div className="sim-workbench-inner">
                        <div className="sim-wb-tabs">
                          <button
                            type="button"
                            onClick={() => setActiveWorkbenchTab("terminal")}
                            className={activeWorkbenchTab === "terminal" ? "active" : ""}
                          >
                            <Terminal size={12} aria-hidden="true" />
                            <span>终端</span>
                          </button>
                          <button
                            type="button"
                            onClick={() => setActiveWorkbenchTab("files")}
                            className={activeWorkbenchTab === "files" ? "active" : ""}
                          >
                            <FileCode2 size={12} aria-hidden="true" />
                            <span>文件</span>
                          </button>
                          {customViews.map((v) => (
                            <button
                              key={v.id}
                              type="button"
                              onClick={() => setActiveWorkbenchTab(v.id)}
                              className={`plugin-tab ${activeWorkbenchTab === v.id ? "active" : ""}`}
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
                                <ViewComp projectId={activeProjectId} sessionId={activeSessionId} />
                              );
                            }
                            if (activeWorkbenchTab === "files") {
                              return (
                                <div className="sim-file-tree">
                                  <div className="sim-file-row">
                                    <Folder size={13} /> packages/plugin-sdk/src
                                  </div>
                                  <div className="sim-file-row indent">
                                    <FileCode2 size={13} /> kernel.ts
                                  </div>
                                  <div className="sim-file-row indent">
                                    <FileCode2 size={13} /> regions.ts
                                  </div>
                                  <div className="sim-file-row indent">
                                    <FileCode2 size={13} /> hooks.ts
                                  </div>
                                </div>
                              );
                            }
                            return (
                              <div className="sim-term-output">
                                <div>$ omni-pkg check .</div>
                                <div className="ok">
                                  ✓ Valid Schema v3 ({manifest.id}@{manifest.version})
                                </div>
                                <div>
                                  {customViews.length > 0
                                    ? `→ 已自动展开扩展视图：${customViews[0]?.item.title}`
                                    : "$ Ready."}
                                </div>
                              </div>
                            );
                          })()}
                        </div>
                      </div>
                    )}
                  </div>
                ) : null}

                {/* Slide-over overlay drawer for topbar (right) / dock & zen-focus (left) */}
                {showOverlayDrawer ? (
                  <>
                    <button
                      type="button"
                      className="sim-drawer-scrim"
                      aria-label="收起会话抽屉"
                      onClick={() => setDrawerOpen(false)}
                    />
                    <div
                      className={`sim-drawer-panel ${drawerSide === "right" ? "is-right" : "is-left"}`}
                      role="dialog"
                      aria-label={drawerSide === "right" ? "右侧会话抽屉" : "左侧工程抽屉"}
                    >
                      <div className="sim-drawer-head">
                        <span>{drawerSide === "right" ? "会话抽屉" : "工程与对话"}</span>
                        <button
                          type="button"
                          onClick={() => setDrawerOpen(false)}
                          aria-label="关闭抽屉"
                        >
                          <X size={13} />
                        </button>
                      </div>
                      <div className="sim-drawer-body">
                        {xrayWrap("shell.sidebar", sidebarOwner, SidebarComp ? <SidebarComp /> : null)}
                      </div>
                    </div>
                  </>
                ) : null}
              </div>

              {/* Authentic 28px CommandStatusBar for layoutMode === "command-split" */}
              {layoutMode === "command-split" && viewport === "desktop" ? (
                <footer className="sim-command-statusbar" aria-label="底部指令状态栏">
                  <div className="sim-cmd-side">
                    <span className="sim-cmd-pill">
                      <span className="sim-cmd-dot" />
                      <span>{effectiveTheme?.enName ?? manifest.name}</span>
                    </span>
                    <span className="sim-cmd-proj">
                      WS:{projects.find((p) => p.id === activeProjectId)?.name ?? "codex-omni"}
                    </span>
                  </div>
                  <div className="sim-cmd-side">
                    <span className="sim-cmd-metric">
                      <Cpu size={11} />
                      <span>CPU 12% · MEM 48%</span>
                    </span>
                    <span className="sim-cmd-metric">
                      <Activity size={11} />
                      <span>RUN:{sessions.filter((s) => s.isRunning).length}</span>
                    </span>
                    <span className="sim-cmd-metric">
                      <Command size={11} />
                      <span>⌘K</span>
                    </span>
                  </div>
                </footer>
              ) : null}

              {/* Region 4: PluginStatusBar (shown only when a plugin contributes items or X-ray is on) */}
              {showPluginStatusbar ? (
                <footer className="sim-statusbar">
                  {xrayWrap(
                    "shell.statusbar",
                    pluginStatusItems[0]?.pluginId ?? "@omni-builtin/statusbar",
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
              ) : null}
            </>
          )}
          {pureScene && pluginEnabled && effectiveShaderGlsl ? (
            <div className="sim-pure-hud">
              <span>{effectiveTheme?.name ?? manifest.name} · 纯 3D 视效</span>
              <button type="button" onClick={() => setPureScene(false)}>
                恢复界面预览
              </button>
            </div>
          ) : null}
        </div>
      </div>
    </div>
  );
}
