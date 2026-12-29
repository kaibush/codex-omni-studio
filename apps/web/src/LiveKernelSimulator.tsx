import { RecentSessionsPreview, RecentSettings } from "./RecentSessionsPreview";
import { createPreviewConversation } from "./preview-conversation";
import { PreviewViewport } from "./PreviewViewport";
import { MenuIcon } from "./MenuIcon";
import { PreviewComposer, PreviewConversation, WorkbenchPreview } from "./WorkbenchPreview";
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
  defineOmniPlugin,
  OmniKernel,
  OmniServices,
  validateOmniPluginManifest,
  type OmniPluginManifest,
  type OmniMenuContributionSpec,
  type OmniProjectSummary,
  type OmniSessionSummary,
  type OmniStatusbarItemSpec,
  type OmniThemeContribution,
  type OmniWorkbenchViewSpec
} from "@codex-omni/plugin-sdk";
import {
  illustrationFile, ALL_26_FRAGMENT_SHADERS
} from "@codex-omni/plugin-sdk/studio";
import {
  Activity,
  AlertTriangle,
  Command,
  Cpu,
  Crosshair,

  Folder,
  FolderKanban,
  GitBranch,
  History,
  Home,
  Menu,
  MessageSquare,
  Monitor,
  Moon,
  MoreHorizontal,
  PanelRight,
  Pause,
  Play,
  Send,
  Smartphone,
  Sparkles,
  Sun,

  X,

} from "lucide-react";
import React, { useEffect, useRef, useState } from "react";
import { loadCompiledClientPluginModule } from "./runtime-loader";
import { defaultLiveAnimation, Illustration, isSoftwareWebGL, packageAssetFile, type PackageAssetRef, useReducedMotion, SpecimenShaderCanvas } from "./SpecimenStage";

class PreviewBoundary extends React.Component<{
  children: React.ReactNode;
  onFault: (error: Error) => void;
}, { failed: boolean }> {
  state = { failed: false };
  static getDerivedStateFromError() { return { failed: true }; }
  componentDidCatch(error: Error) { this.props.onFault(error); }
  render() { return this.state.failed ? null : this.props.children; }
}

interface SimulatorProps {
  manifest: OmniPluginManifest;
  compiledClientMjs: string;
  styleCss?: string | undefined;
  shaderGlsl?: string | undefined;
  packageRef?: PackageAssetRef | undefined;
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

function attachStyle(container: HTMLElement, css: string, scopeClass: string, pluginId: string) {
  const style = document.createElement("style");
  style.dataset.omniSimStyle = pluginId;
  style.textContent = scopeAndSanitizeCss(css, scopeClass);
  container.appendChild(style);
  return () => style.remove();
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
  packageRef,
  initialDark = false,
  onSelectRegionForXRay
}: SimulatorProps) {
  const declarativeTheme = manifest.contributes.themes?.[0] ?? null;
  const hostFrameRef = useRef<HTMLDivElement | null>(null);
  const recentPreview = manifest.id === "official.recent-sessions-pro";
  const [recentOpen, setRecentOpen] = useState(true);
  const scopeClass = "sim-scope-" + React.useId().replace(/[^a-zA-Z0-9_-]/g, "-");
  const isDarkRef = useRef(initialDark);
  const [pluginEnabled, setPluginEnabled] = useState(true);
  const [isDark, setIsDark] = useState<boolean>(() =>
    initialDark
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
  const initialPane = manifest.contributes.views.some(view => view.container === "workbench.right") ? "workbench" : "chat";
  const [mobileSimPane, setMobileSimPane] = useState<"chat" | "sidebar" | "workbench">(initialPane);
  useEffect(() => { setMobileSimPane(initialPane); }, [manifest.id, initialPane]);
  const [xray, setXray] = useState(false);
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

  const model = useRef({ sessions, activeProjectId, activeSessionId });
  model.current = { sessions, activeProjectId, activeSessionId };
  const [conversation] = useState(() => createPreviewConversation(() => model.current));
  const listeners = useRef(new Set<() => void>());
  useEffect(() => {
    for (const notify of listeners.current) notify();
    conversation.notify();
  }, [sessions, activeProjectId, activeSessionId, conversation]);

  // Navigation updates service subscribers without remounting stateful plugin components.
  useEffect(() => {
    let cancelled = false;
    const nextKernel = new OmniKernel({ enforcePermissions: true, target: "client" });
    setKernel(null);
    setShaderError(null);
    if (pluginEnabled) setRuntimeError(null);
    setPureScene(false);
    const subscribe = (listener: () => void) => {
      listeners.current.add(listener);
      return () => { listeners.current.delete(listener); };
    };
    setCustomTheme(null);

    const boot = async () => {
      // 1. Provide real interactive IoC Services
      nextKernel.provideCoreService(OmniServices.Projects, {
        list: () => projects,
        getActive: () => projects.find((p) => p.id === model.current.activeProjectId) ?? projects[0] ?? null,
        create: async ({ name, path }) => ({
          id: `proj-${Date.now()}`,
          name,
          path,
          updatedAt: "刚刚"
        }),
        remove: async () => {},
        updatePath: async () => {},
        subscribe
      });

      nextKernel.provideCoreService(OmniServices.JobsSessions, {
        listByProject: (pid: string) => model.current.sessions.filter((s) => s.projectId === pid),
        getActive: () => model.current.sessions.find((s) => s.id === model.current.activeSessionId) ?? null,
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
        rename: async (sessionId: string, title: string) => setSessions(current => current.map(item => item.id === sessionId ? { ...item, title } : item)),
        setArchived: async (sessionId: string, archived: boolean) => setSessions(current => current.map(item => item.id === sessionId ? { ...item, archived } : item)),
        removeMany: async (sessionIds: string[]) => {
          setSessions(current => current.filter(item => !sessionIds.includes(item.id)));
          if (sessionIds.includes(model.current.activeSessionId)) {
            const next = model.current.sessions.find(item => !sessionIds.includes(item.id));
            if (next) { setActiveProjectId(next.projectId); setActiveSessionId(next.id); }
          }
        },
        rewindToTurn: async () => {},
        subscribe
      });

      nextKernel.provideCoreService(OmniServices.Conversation, conversation.service);

      nextKernel.provideCoreService(OmniServices.Router, {
        get currentPath() { return `/projects/${model.current.activeProjectId}/sessions/${model.current.activeSessionId}`; },
        get activeProjectId() { return model.current.activeProjectId; },
        get activeSessionId() { return model.current.activeSessionId; },
        navigate: (to: string) => {
          if (!to.startsWith("/projects/")) return;
          const [, , projectId, , sessionId] = to.split("/");
          if (projectId) setActiveProjectId(projectId);
          if (sessionId) setActiveSessionId(sessionId);
        },
        openHome: () => {},
        openProject: (pid: string) => {
          setActiveProjectId(pid);
          const first = model.current.sessions.find((s) => s.projectId === pid);
          if (first) setActiveSessionId(first.id);
        },
        openSession: (pid: string, sid: string) => {
          setActiveProjectId(pid);
          setActiveSessionId(sid);
        },
        openSettings: () => {},
        subscribe
      });

      const themeService = {
        get resolvedPolarity(): "dark" | "light" { return isDarkRef.current ? "dark" : "light"; },
        activeThemeId: "studio",
        setActiveTheme: () => {},
        registerTheme: (t: OmniThemeContribution) => {
          if (!cancelled) setCustomTheme(t);
          return () => {
            if (!cancelled) setCustomTheme(null);
          };
        },
        registerShader: () => () => {},
        injectCss(css: string) {
          const container = hostFrameRef.current;
          if (cancelled || !container) return () => {};
          return attachStyle(container, css, scopeClass, manifest.id);
        }
      };
      nextKernel.provideCoreService(OmniServices.Theme, themeService);
      nextKernel.provideScopedService(OmniServices.Theme, (_, scope) => ({
        ...themeService,
        get resolvedPolarity() { return themeService.resolvedPolarity; },
        injectCss: css => scope.onDispose(themeService.injectCss(css))
      }));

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
                  <div className="sim-sec-title">Omni　STUDIO</div>
                  {projects.map((proj) => (
                    <div key={proj.id} className="sim-proj-group">
                      <button
                        type="button"
                        onClick={() => setActiveProjectId(proj.id)}
                        className={`sim-proj-row ${proj.id === model.current.activeProjectId ? "active" : ""}`}
                      >
                        <Folder size={13} aria-hidden="true" />
                        <span>{proj.name}</span>
                      </button>
                      {proj.id === model.current.activeProjectId
                        ? model.current.sessions
                            .filter((s) => s.projectId === proj.id)
                            .map((s) => (
                              <button
                                key={s.id}
                                type="button"
                                onClick={() => setActiveSessionId(s.id)}
                                className={`sim-sess-row ${s.id === model.current.activeSessionId ? "active" : ""}`}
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
                <PreviewComposer conversation={conversation.service} />
              ));
            }
          })
      });

      nextKernel.registerPlugin({
        manifest: mkBuiltin("@omni-builtin/overlays", "默认浮层容器"),
        loader: () =>
          defineOmniPlugin({
            activate(ctx) {
              ctx.ui.mountBuiltinRegion("shell.overlays", () => null);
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

      if (pluginEnabled) {
        nextKernel.registerPlugin({
          manifest,
          loader: () => compiledClientMjs.trim()
            ? loadCompiledClientPluginModule(compiledClientMjs)
            : { activate() {} }
        });
      }
      await nextKernel.start();
      for (const region of ["shell.sidebar", "shell.header", "shell.timeline", "shell.message", "shell.code", "shell.execution", "shell.mobile", "shell.composer", "shell.statusbar", "shell.overlays"]) {
        if (cancelled) return;
        await nextKernel.triggerActivationEvent(`onRegion:${region}`);
      }
      if (!cancelled) {
        const plugin = nextKernel.listPlugins().find(p => p.id === manifest.id);
        if (plugin?.lastError) setRuntimeError(plugin.lastError);
        else if (plugin?.state === "registered") {
          const missing = nextKernel.diagnostics().find(item => item.id === manifest.id)?.missing ?? [];
          if (missing.length) setRuntimeError(`缺少服务：${missing.join("、")}`);
        }
        setKernel(nextKernel);
      }
    };

    const unsub = nextKernel.regions.subscribe(() => {
      if (!cancelled) setTick(v => v + 1);
    });
    void boot().catch(err => { if (!cancelled) setRuntimeError(String(err)); });
    return () => {
      cancelled = true;
      unsub();
      void nextKernel.dispose();
    };
  }, [manifest, compiledClientMjs, pluginEnabled, projects, scopeClass, conversation]);

  // Inject plugin styleCss cleanly scoped to the simulator host frame
  useEffect(() => {
    const container = hostFrameRef.current;
    const css = pluginEnabled && !runtimeError ? (styleCss ?? "").trim() : "";
    if (!container || !css) return;

    return attachStyle(container, css, scopeClass, manifest.id);
  }, [manifest.id, pluginEnabled, styleCss, runtimeError, scopeClass]);

  void tick;
  // Fallback to declarative `manifest.contributes.themes[0]` so official theme packages render faithfully!
  const effectiveTheme = pluginEnabled && !runtimeError ? (customTheme ?? declarativeTheme) : null;
  const themePreview = effectiveTheme?.preview ?? null;
  const themeSceneId = effectiveTheme?.scene ?? "";
  const themeArt =
    packageAssetFile(effectiveTheme?.layoutConfig?.canvasBgMedia) ??
    illustrationFile(effectiveTheme?.layoutConfig?.canvasBgMedia);
  const art =
    themeArt ??
    (manifest.id === "official.background-tuner" ? "illustrations/rain-vista.svg" : null);
  const reduced = useReducedMotion();
  const Explore = effectiveTheme && kernel?.regions.resolveRegion(`theme.explore:${effectiveTheme.id}`).component;
  const effectiveShaderGlsl = runtimeError || art ? "" :
    (shaderGlsl ?? "").trim() ||
    manifest.contributes.shaders?.[0]?.fragmentShader?.trim() ||
    (themeSceneId && themeSceneId !== "none" ? (ALL_26_FRAGMENT_SHADERS[themeSceneId] ?? "") : "");
  const hasShaders = Boolean(effectiveShaderGlsl || art);

  const sidebarDesc = kernel?.regions.resolveRegion("shell.sidebar");
  const composerDesc = kernel?.regions.resolveRegion("shell.composer");
  const overlaysDesc = kernel?.regions.resolveRegion("shell.overlays");
  const leftStatus = kernel?.regions.getSlotItems<OmniStatusbarItemSpec>("statusbar:left") ?? [];
  const rightStatus = kernel?.regions.getSlotItems<OmniStatusbarItemSpec>("statusbar:right") ?? [];
  const tools = kernel?.regions.getSlotItems<OmniMenuContributionSpec>("menu:header/more") ?? [];
  const customViews = kernel?.regions.getSlotItems<OmniWorkbenchViewSpec>("views:workbench.right") ?? [];

  const SidebarComp = sidebarDesc?.component ?? null;
  const ComposerComp = composerDesc?.component ?? null;
  const OverlaysComp = overlaysDesc?.component ?? null;
  const activeSession = sessions.find((s) => s.id === activeSessionId) ?? sessions[0];

  const accentColor = effectiveTheme?.tokens?.[isDark ? "dark" : "light"]?.["--live-accent"] ?? themePreview?.accent ?? (isDark ? "#4aa3f5" : "#1f76cc");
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
  const workbenchDefaultOpen = customViews.length > 0 || (!isOverlayLayout && !recentPreview);
  const desktopWorkbenchOpen = workbenchOverride ?? workbenchDefaultOpen;

  useEffect(() => {
    setDrawerOpen(false);
    setRecentOpen(true);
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
          "--sim-accent-soft": (useNativeTokens ? themePreview.accentSoft : undefined) ?? (isDark ? "rgba(255,255,255,0.12)" : "rgba(24,24,27,0.08)"),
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
            onClick={() => { setPureScene(false); setPluginEnabled((v) => !v); }}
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
              title={liveAnim ? "切换为静态省电帧" : "开启动效"}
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
              title="隐藏所有界面卡片，查看完整场景"
            >
              <Sparkles size={13} />
              <span className="sim-lbl-full">{pureScene ? "退出纯享" : "看场景"}</span>
              <span className="sim-lbl-short">{pureScene ? "界面" : "纯享"}</span>
            </button>
          ) : null}
          <button type="button" onClick={() => setIsDark((v) => !v)}>
            {isDark ? <Moon size={13} /> : <Sun size={13} />}
            <span className="sim-lbl-full">{isDark ? "深色模式" : "浅色模式"}</span>
            <span className="sim-lbl-short">{isDark ? "深色" : "浅色"}</span>
          </button>
          <button
            type="button"
            onClick={() => setViewport((v) => (v === "desktop" ? "mobile" : "desktop"))}
            className="sim-viewport-btn"
            title={viewport === "desktop" ? "切换到手机预览" : "切换到桌面预览"}
          >
            {viewport === "desktop" ? <Monitor size={13} /> : <Smartphone size={13} />}
            <span className="sim-lbl-full">{viewport === "desktop" ? "桌面宽屏" : "手机 390px"}</span>
            <span className="sim-lbl-short">{viewport === "desktop" ? "桌面" : "手机"}</span>
          </button>
        </div>
      </div>

      {recentPreview && <RecentSettings manifest={manifest} kernel={pluginEnabled ? kernel : null} />}
      {runtimeError || shaderError ? (
        <div className="sim-error-banner" role="alert">
          <AlertTriangle size={14} aria-hidden="true" />
          <span>插件沙箱捕获异常：{runtimeError ?? shaderError}</span>
        </div>
      ) : null}

      {/* Simulated 1:1 Codex Omni Host Frame */}
      <PreviewBoundary key={`${manifest.id}:${pluginEnabled}`} onFault={(error) => {
        setRuntimeError(error.message);
        setKernel(null);
        setPluginEnabled(false);
      }}>
      <PreviewViewport device={viewport} className="sim-stage-well">
        <div
          ref={hostFrameRef}
          className={`sim-host-frame ${isDark ? "sim-dark" : "sim-light"} ${
            viewport === "mobile" ? "sim-mobile-frame" : "sim-desktop-frame"
          } sim-layout-${layoutMode} sim-chat-${chatStyle} sim-home-${homeStyle} ${scopeClass} ${
            pluginEnabled && hasShaders ? "sim-has-3d-bg" : ""
          } ${art ? "sim-illustrated" : ""} ${pureScene ? "sim-pure-3d" : ""}`}
          style={simStyleVars}
        >
          {art && <Illustration file={art} packageRef={themeArt ? packageRef : undefined} live={liveAnim} dark={isDark} className="sim-shader-canvas" />}
          {Explore && <div className="sim-explore-action"><Explore embedded isDark={isDark} lowPower={isSoftwareWebGL()} reducedMotion={reduced} /></div>}
          {pluginEnabled && effectiveShaderGlsl ? (
            <SpecimenShaderCanvas
              className="sim-shader-canvas"
              trackPointer
              highRes
              glslSource={effectiveShaderGlsl}
              isDark={isDark}
              forceLive={liveAnim}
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
                } ${!showWorkbench ? "sim-no-workbench" : customViews.length ? "sim-custom-workbench" : ""}`}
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
                        {recentPreview && <button type="button" className="sim-recent-toggle" aria-label="最近对话"
                          aria-expanded={recentOpen} onClick={() => setRecentOpen(v => !v)}>
                          <History size={15} />最近
                        </button>}
                        <strong className="sim-header-title">
                          {activeSession?.title ?? "工作台会话"}
                        </strong>
                        <span className="sim-badge">{manifest.name}</span>
                      </div>
                      <div className="sim-header-meta">
                        {pluginEnabled && hasShaders ? (
                          <span className="sim-shader-tag">
                            <Sparkles size={11} aria-hidden="true" />
                            <span>{art ? "壁纸" : "GLSL 3D"}</span>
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
                        <span className="sim-meta-ver">对话</span>
                      </div>
                      {tools.length > 0 && (
                        <details
                          className="sim-plugin-tools"
                          onBlur={event => {
                            if (!event.currentTarget.contains(event.relatedTarget)) event.currentTarget.open = false;
                          }}
                          onKeyDown={event => {
                            if (event.key === "Escape") event.currentTarget.open = false;
                          }}
                        >
                          <summary aria-label="更多操作"><MoreHorizontal size={16} /></summary>
                          <div>
                            <strong>插件工具</strong>
                            {tools.map(({ pluginId, id, item }) => (
                              <button type="button" key={pluginId + ":" + id} onClick={event => {
                                const menu = event.currentTarget.closest("details");
                                if (menu) menu.open = false;
                                void kernel?.executeCommand(item.command, {
                                  projectId: activeProjectId, sessionId: activeSessionId
                                }).catch(error => setRuntimeError(String(error)));
                              }}><MenuIcon name={item.icon} />{item.label}</button>
                            ))}
                          </div>
                        </details>
                      )}
                    </header>

                    {recentPreview && recentOpen && <RecentSessionsPreview
                      sessions={sessions} projects={projects} currentId={activeSessionId}
                      onClose={() => setRecentOpen(false)}
                      onOpen={session => {
                        setActiveProjectId(session.projectId);
                        setActiveSessionId(session.id);
                        setRecentOpen(false);
                      }}
                    />}
                    <div className="sim-timeline">
                      <div className="sim-timeline-content">
                        <PreviewConversation title={activeSession?.title ?? manifest.name} />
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
                      <WorkbenchPreview key={customViews.map(v=>v.id).join(",")}
                        title={activeSession?.title ?? manifest.name}
                        onClose={() => viewport === "mobile" ? setMobileSimPane("chat") : setWorkbenchOverride(false)}
                        extensions={customViews.map(v => {
                          const View = v.item.component;
                          return { id: "plugin:" + v.pluginId + ":" + v.id, label: v.item.title,
                            view: <View projectId={activeProjectId} sessionId={activeSessionId} /> };
                        })} />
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
          {pureScene && pluginEnabled && hasShaders ? (
            <div className="sim-pure-hud">
              <span>{effectiveTheme?.name ?? manifest.name} · 场景预览</span>
              <button type="button" onClick={() => setPureScene(false)}>
                恢复界面预览
              </button>
            </div>
          ) : null}
          {OverlaysComp ? <OverlaysComp isDark={isDark} /> : null}
        </div>
      </PreviewViewport>
      </PreviewBoundary>
    </div>
  );
}
