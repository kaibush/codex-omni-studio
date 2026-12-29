import type { OmniPluginManifest } from "@codex-omni/plugin-sdk";
import { studioArtwork } from "@codex-omni/plugin-sdk/studio";
import {
  FRAG_3D_ABYSSAL_TRENCH,
  FRAG_3D_ALPINE_CATHEDRAL,
  FRAG_3D_CYBER_MEGACITY,
  FRAG_3D_GLACIER_RECON,
  FRAG_3D_GOLDEN_OCEAN,
  FRAG_3D_QUANTUM_WORMHOLE,
  FRAG_3D_TRON_HORIZON,
  GLSL_3D_COMMON,
  BAKED_SCENES,
  hashShader
} from "@codex-omni/plugin-sdk/studio";
import React, { useEffect, useRef, useState } from "react";

export const SPECIMEN_GLSL_COMMON = GLSL_3D_COMMON;

const VERT_SRC = `
attribute vec2 a_pos;
varying vec2 v_uv;
void main() {
  v_uv = a_pos * 0.5 + 0.5;
  gl_Position = vec4(a_pos, 0.0, 1.0);
}
`;

export const BUILTIN_SPECIMEN_SHADERS = {
  glacier: FRAG_3D_GLACIER_RECON,
  megacity: FRAG_3D_CYBER_MEGACITY,
  wormhole: FRAG_3D_QUANTUM_WORMHOLE,
  tron: FRAG_3D_TRON_HORIZON,
  ocean: FRAG_3D_GOLDEN_OCEAN,
  alpine: FRAG_3D_ALPINE_CATHEDRAL,
  abyssal: FRAG_3D_ABYSSAL_TRENCH,
  cybergrid: FRAG_3D_TRON_HORIZON,
  kyoto: `
void main() {
  vec2 p = aspectUv(v_uv);
  float t = u_time * 0.2;
  float grain = fbm2(p * 3.0 + vec2(t * 0.1, -t * 0.08));
  float mist = fbm2(p * 1.6 - vec2(t * 0.15, 0.0));
  vec3 paper = mix(vec3(0.95, 0.94, 0.91), vec3(0.11, 0.12, 0.14), u_dark);
  vec3 ink = mix(vec3(0.76, 0.24, 0.18), vec3(0.88, 0.34, 0.26), u_dark);
  float orb = exp(-length(p - vec2(0.18, 0.04)) * 3.8);
  vec3 col = mix(paper, paper * 0.92, grain * 0.35);
  col = mix(col, ink, smoothstep(0.35, 0.95, orb + mist * 0.12) * 0.85);
  gl_FragColor = vec4(col, 1.0);
}`
};

// --- Shared WebGL static poster baker (keeps cloud desktops & mobile ultra-smooth) ---
let cachedIsSoftwareGl: boolean | null = null;
export function isSoftwareWebGL(): boolean {
  if (cachedIsSoftwareGl !== null) return cachedIsSoftwareGl;
  try {
    const c = document.createElement("canvas");
    const gl = c.getContext("webgl", { failIfMajorPerformanceCaveat: true });
    if (!gl) {
      cachedIsSoftwareGl = true;
      return true;
    }
    const ext = gl.getExtension("WEBGL_debug_renderer_info");
    const renderer = ext
      ? String(gl.getParameter(ext.UNMASKED_RENDERER_WEBGL) || "")
      : String(gl.getParameter(gl.RENDERER) || "");
    cachedIsSoftwareGl = /swiftshader|llvmpipe|softpipe|subzero|software|mesa offscreen|microsoft basic render|virtualbox|vmware/i.test(
      renderer
    );
    gl.getExtension("WEBGL_lose_context")?.loseContext();
    return cachedIsSoftwareGl;
  } catch {
    cachedIsSoftwareGl = true;
    return true;
  }
}

export function useReducedMotion() {
  const [reduced, setReduced] = useState(() => typeof window !== "undefined" &&
    Boolean(window.matchMedia?.("(prefers-reduced-motion: reduce)").matches));
  useEffect(() => {
    const query = window.matchMedia?.("(prefers-reduced-motion: reduce)");
    if (!query) return;
    const sync = () => setReduced(query.matches);
    sync();
    query.addEventListener?.("change", sync);
    return () => query.removeEventListener?.("change", sync);
  }, []);
  return reduced;
}

const bakedCache = new Map<string, string>();
let bakerCanvas: HTMLCanvasElement | null = null;
let bakerGl: WebGLRenderingContext | null = null;
const bakerQueue: Array<() => void> = [];
let bakerRunning = false;

function drainBakerQueue() {
  if (bakerRunning) return;
  bakerRunning = true;
  const next = () => {
    const job = bakerQueue.shift();
    if (!job) {
      bakerRunning = false;
      return;
    }
    try { job(); } catch (err) { console.warn("Preview bake failed", err); }
    // Yield to browser paint/input between heavy CPU/GPU frames
    window.setTimeout(next, 16);
  };
  window.setTimeout(next, 0);
}

function ensureBakerGl(): { canvas: HTMLCanvasElement; gl: WebGLRenderingContext } | null {
  if (typeof document === "undefined") return null;
  if (bakerCanvas && bakerGl && !bakerGl.isContextLost()) {
    return { canvas: bakerCanvas, gl: bakerGl };
  }
  bakerCanvas = document.createElement("canvas");
  bakerGl = bakerCanvas.getContext("webgl", {
    alpha: true,
    premultipliedAlpha: true,
    antialias: false,
    preserveDrawingBuffer: true
  });
  if (!bakerGl) return null;
  return { canvas: bakerCanvas, gl: bakerGl };
}

function bakeSingleShaderFrame(
  glslSource: string,
  isDark: boolean,
  width: number,
  height: number
): { dataUrl?: string; error?: string } {
  const ctx = ensureBakerGl();
  if (!ctx) return { error: "WebGL 不可用" };
  const { canvas, gl } = ctx;

  const raw = glslSource.trim();
  const hasHeader =
    /uniform\s+float\s+u_time\b/.test(raw) ||
    /precision\s+(lowp|mediump|highp)\s+float/.test(raw);
  const fragSrc = hasHeader ? raw : `${SPECIMEN_GLSL_COMMON}\n${raw}`;

  const vs = gl.createShader(gl.VERTEX_SHADER);
  const fs = gl.createShader(gl.FRAGMENT_SHADER);
  if (!vs || !fs) {
    gl.deleteShader(vs);
    gl.deleteShader(fs);
    return { error: "Shader 初始化失败" };
  }
  gl.shaderSource(vs, VERT_SRC);
  gl.compileShader(vs);
  gl.shaderSource(fs, fragSrc);
  gl.compileShader(fs);
  if (!gl.getShaderParameter(fs, gl.COMPILE_STATUS)) {
    const log = gl.getShaderInfoLog(fs) || "GLSL compile error";
    gl.deleteShader(vs);
    gl.deleteShader(fs);
    return { error: `GLSL 编译失败: ${log.trim()}` };
  }
  const prog = gl.createProgram();
  if (!prog) {
    gl.deleteShader(vs);
    gl.deleteShader(fs);
    return { error: "Program 创建失败" };
  }
  gl.attachShader(prog, vs);
  gl.attachShader(prog, fs);
  gl.linkProgram(prog);
  gl.deleteShader(vs);
  gl.deleteShader(fs);
  if (!gl.getProgramParameter(prog, gl.LINK_STATUS)) {
    const log = gl.getProgramInfoLog(prog) ?? "";
    gl.deleteProgram(prog);
    return { error: `GLSL 链接失败: ${log}` };
  }

  canvas.width = width;
  canvas.height = height;
  const buf = gl.createBuffer();
  gl.bindBuffer(gl.ARRAY_BUFFER, buf);
  gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 3, -1, -1, 3]), gl.STATIC_DRAW);
  gl.useProgram(prog);
  const aPos = gl.getAttribLocation(prog, "a_pos");
  gl.enableVertexAttribArray(aPos);
  gl.vertexAttribPointer(aPos, 2, gl.FLOAT, false, 0, 0);

  gl.viewport(0, 0, width, height);
  gl.clearColor(0, 0, 0, 0);
  gl.clear(gl.COLOR_BUFFER_BIT);
  gl.uniform2f(gl.getUniformLocation(prog, "u_resolution"), width, height);
  gl.uniform1f(gl.getUniformLocation(prog, "u_time"), 4.2);
  gl.uniform1f(gl.getUniformLocation(prog, "u_dark"), isDark ? 1.0 : 0.0);
  gl.uniform1f(gl.getUniformLocation(prog, "u_energy"), 0.45);
  gl.uniform2f(gl.getUniformLocation(prog, "u_pointer"), 0.5, 0.5);
  gl.drawArrays(gl.TRIANGLES, 0, 3);


  let dataUrl = "";
  try {
    dataUrl = canvas.toDataURL("image/jpeg", 0.88);
  } catch {
    dataUrl = "";
  }
  gl.deleteBuffer(buf);
  gl.deleteProgram(prog);
  return dataUrl ? { dataUrl } : { error: "无法导出预览帧" };
}

export function defaultLiveAnimation(): boolean {
  if (typeof window === "undefined") return false;
  const reduced = Boolean(window.matchMedia?.("(prefers-reduced-motion: reduce)").matches);
  return !reduced && !isSoftwareWebGL();
}

interface SpecimenShaderCanvasProps {
  glslSource: string;
  isDark?: boolean;
  pointer?: { x: number; y: number };
  className?: string;
  highRes?: boolean;
  lowPower?: boolean;
  trackPointer?: boolean;
  /** When true, renders one cached frame to an <img> via the shared baker (0 ongoing CPU/GPU cost). */
  staticMode?: boolean;
  /** Explicit user override: true forces live animation (12fps cap on software GPU), false forces static frame. */
  forceLive?: boolean | undefined;
  onCompileError?: (err: string | null) => void;
}

export function SpecimenShaderCanvas({
  glslSource,
  isDark = false,
  pointer = { x: 0.5, y: 0.5 },
  className = "",
  highRes = false,
  lowPower = false,
  trackPointer = false,
  staticMode = false,
  forceLive,
  onCompileError
}: SpecimenShaderCanvasProps) {
  const containerRef = useRef<HTMLDivElement | null>(null);
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const pointerRef = useRef(pointer);
  pointerRef.current = pointer;
  const [inView, setInView] = useState(!staticMode);
  const [failedKey, setFailedKey] = useState("");
  const [missingPoster, setMissingPoster] = useState("");
  const reduced = useReducedMotion();
  const isSoft = lowPower || (typeof window !== "undefined" && isSoftwareWebGL());
  const key = React.useMemo(() => hashShader(glslSource), [glslSource]);
  const poster = BAKED_SCENES.has(key) ? `./scenes/${key}-${isDark ? 1 : 0}.webp` : "";
  const useStaticImg = reduced || failedKey === key || !(forceLive ?? (!staticMode && !isSoft));
  const bakeW = isSoft ? 320 : highRes ? 720 : 520;
  const bakeH = isSoft ? 200 : highRes ? 460 : 325;
  const cacheKey = `${key}:${isDark ? 1 : 0}:${bakeW}x${bakeH}`;
  const [baked, setBaked] = useState<{ key: string; url: string }>();
  const bakedSrc = (poster !== missingPoster && poster) || (baked?.key === cacheKey && baked.url) || bakedCache.get(cacheKey);

  // Lazy-observe offscreen static cards so large catalogs (40+ themes) paint immediately
  useEffect(() => {
    if (!useStaticImg || inView || bakedSrc) return;
    const el = containerRef.current;
    if (!el || typeof IntersectionObserver === "undefined") {
      setInView(true);
      return;
    }
    const io = new IntersectionObserver(
      (entries) => {
        if (entries[0]?.isIntersecting) {
          setInView(true);
          io.disconnect();
        }
      },
      { rootMargin: "260px 0px" }
    );
    io.observe(el);
    return () => io.disconnect();
  }, [useStaticImg, inView, bakedSrc]);

  // Static single-context baking path (zero persistent WebGL contexts & zero idle CPU)
  useEffect(() => {
    if (!useStaticImg || !glslSource.trim()) return;
    if (bakedSrc) {
      onCompileError?.(null);
      return;
    }
    if (!inView) return;

    let cancelled = false;
    bakerQueue.push(() => {
      if (cancelled) return;
      const again = bakedCache.get(cacheKey);
      if (again) {
        setBaked({ key: cacheKey, url: again });
        onCompileError?.(null);
        return;
      }
      const res = bakeSingleShaderFrame(glslSource, isDark, bakeW, bakeH);
      if (cancelled) return;
      if (res.dataUrl) {
        if (bakedCache.size >= 32) bakedCache.delete(bakedCache.keys().next().value!);
        bakedCache.set(cacheKey, res.dataUrl);
        setBaked({ key: cacheKey, url: res.dataUrl });
        onCompileError?.(null);
      } else if (res.error) {
        onCompileError?.(res.error);
      }
    });
    drainBakerQueue();
    return () => {
      cancelled = true;
    };
  }, [useStaticImg, inView, glslSource, isDark, bakeW, bakeH, cacheKey, bakedSrc, onCompileError]);

  // Live throttled WebGL path (hardware GPU only, paused off-screen & when tab hidden)
  useEffect(() => {
    if (useStaticImg) return;
    const canvas = canvasRef.current;
    if (!canvas || !glslSource.trim()) {
      onCompileError?.(null);
      return;
    }

    const gl = canvas.getContext("webgl", {
      alpha: true,
      premultipliedAlpha: true,
      antialias: false,
      preserveDrawingBuffer: false
    });
    if (!gl) {
      setFailedKey(key);
      return;
    }

    const raw = glslSource.trim();
    const hasHeader =
      /uniform\s+float\s+u_time\b/.test(raw) ||
      /precision\s+(lowp|mediump|highp)\s+float/.test(raw);
    const fragSrc = hasHeader ? raw : `${SPECIMEN_GLSL_COMMON}\n${raw}`;

    const vs = gl.createShader(gl.VERTEX_SHADER);
    const fs = gl.createShader(gl.FRAGMENT_SHADER);
    if (!vs || !fs) {
      gl.deleteShader(vs);
      gl.deleteShader(fs);
      setFailedKey(key);
      return;
    }
    gl.shaderSource(vs, VERT_SRC);
    gl.compileShader(vs);
    gl.shaderSource(fs, fragSrc);
    gl.compileShader(fs);
    if (!gl.getShaderParameter(fs, gl.COMPILE_STATUS)) {
      const log = gl.getShaderInfoLog(fs) || "GLSL compile error";
      onCompileError?.(`GLSL 编译失败: ${log.trim()}`);
      gl.deleteShader(vs);
      gl.deleteShader(fs);
      return;
    }

    const prog = gl.createProgram();
    if (!prog) {
      gl.deleteShader(vs);
      gl.deleteShader(fs);
      setFailedKey(key);
      return;
    }
    gl.attachShader(prog, vs);
    gl.attachShader(prog, fs);
    gl.linkProgram(prog);
    gl.deleteShader(vs);
    gl.deleteShader(fs);
    if (!gl.getProgramParameter(prog, gl.LINK_STATUS)) {
      onCompileError?.(`GLSL 链接失败: ${gl.getProgramInfoLog(prog) ?? ""}`);
      gl.deleteProgram(prog);
      return;
    }
    onCompileError?.(null);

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
    let lastDraw = 0;
    const startMs = performance.now();
    let visible = typeof IntersectionObserver === "undefined";
    let slowFrames = 0;
    let budget = isSoft ? 320 * 200 : highRes ? 960 * 640 : 560 * 350;
    const minIntervalMs = 1000 / (isSoft ? 12 : 24);
    const parent = trackPointer ? canvas.parentElement : null;
    const pointerTarget = { x: 0.5, y: 0.5 };
    const move = (e: PointerEvent) => {
      const rect = canvas.getBoundingClientRect();
      if (!rect.width || !rect.height) return;
      pointerTarget.x = (e.clientX - rect.left) / rect.width;
      pointerTarget.y = 1 - (e.clientY - rect.top) / rect.height;
    };
    const reset = () => { pointerTarget.x = pointerTarget.y = 0.5; };
    parent?.addEventListener("pointermove", move, { passive: true });
    parent?.addEventListener("pointerleave", reset);
    const handleContextLost = (event: Event) => {
      event.preventDefault();
      setFailedKey(key);
    };
    canvas.addEventListener("webglcontextlost", handleContextLost);
    const drawFrame = (now: number) => {
      if (disposed || gl.isContextLost() || !visible || document.hidden) return;
      rafId = window.requestAnimationFrame(drawFrame);
      if (now - lastDraw < minIntervalMs && lastDraw !== 0) return;
      slowFrames = lastDraw && now - lastDraw > minIntervalMs * 1.8 ? slowFrames + 1 : 0;
      if (slowFrames >= 4) {
        if (budget <= 240 * 150) {
          setFailedKey(key);
          return;
        }
        budget = Math.max(240 * 150, budget / 2);
        slowFrames = 0;
      }
      lastDraw = now;
      const width = canvas.clientWidth || 480;
      const height = canvas.clientHeight || 300;
      const scale = Math.min(1, Math.sqrt(budget / (width * height)));
      const w = Math.max(1, Math.round(width * scale));
      const h = Math.max(1, Math.round(height * scale));
      if (canvas.width !== w || canvas.height !== h) {
        canvas.width = w;
        canvas.height = h;
      }
      gl.viewport(0, 0, canvas.width, canvas.height);
      gl.clearColor(0, 0, 0, 0);
      gl.clear(gl.COLOR_BUFFER_BIT);
      gl.uniform2f(uRes, canvas.width, canvas.height);
      gl.uniform1f(uTime, (now - startMs) * 0.001 + 4.2);
      gl.uniform1f(uDark, isDark ? 1.0 : 0.0);
      gl.uniform1f(uEnergy, 0.45);
      const pos = trackPointer ? pointerTarget : pointerRef.current;
      gl.uniform2f(uPtr, pos.x, pos.y);
      gl.drawArrays(gl.TRIANGLES, 0, 3);
    };

    const sync = () => {
      window.cancelAnimationFrame(rafId);
      lastDraw = 0;
      if (visible && !document.hidden) rafId = window.requestAnimationFrame(drawFrame);
    };
    const observer = typeof IntersectionObserver === "undefined" ? null : new IntersectionObserver(entries => {
      visible = entries[0]?.isIntersecting ?? false;
      sync();
    });
    observer?.observe(canvas);
    document.addEventListener("visibilitychange", sync);
    sync();

    return () => {
      disposed = true;
      window.cancelAnimationFrame(rafId);
      observer?.disconnect();
      document.removeEventListener("visibilitychange", sync);
      parent?.removeEventListener("pointermove", move);
      parent?.removeEventListener("pointerleave", reset);
      canvas.removeEventListener("webglcontextlost", handleContextLost);
      gl.deleteBuffer(buf);
      gl.deleteProgram(prog);
    };
  }, [useStaticImg, isSoft, glslSource, isDark, highRes, key, trackPointer, onCompileError]);

  if (useStaticImg) {
    return bakedSrc ? (
      <img
        width={bakeW}
        height={bakeH}
        src={bakedSrc}
        loading="lazy"
        onError={() => setMissingPoster(poster)}
        alt=""
        decoding="async"
        className={`specimen-gl-canvas specimen-baked-img ${className}`}
        aria-hidden="true"
      />
    ) : (
      <div
        ref={containerRef}
        className={`specimen-gl-canvas specimen-baked-placeholder ${className}`}
        aria-hidden="true"
      />
    );
  }

  return <canvas ref={canvasRef} className={`specimen-gl-canvas ${className}`} aria-hidden="true" />;
}

export interface PackageAssetRef {
  id: string;
  version: string;
  sha256?: string | undefined;
}

const SAFE_MEDIA_ASSET_RE =
  /^asset:\/\/([a-zA-Z0-9_-]+(?:\/[a-zA-Z0-9._-]+)*\.(?:svg|webp|png|jpe?g|gif|avif))$/i;

export function packageAssetFile(media: unknown): string | undefined {
  if (typeof media !== "string") return undefined;
  const match = media.match(SAFE_MEDIA_ASSET_RE);
  if (!match) return undefined;
  const rel = match[1]!;
  if (rel.includes("..")) return undefined;
  return rel;
}

export function packageCover(marketplace?: Pick<NonNullable<OmniPluginManifest["marketplace"]>, "coverAsset" | "screenshots">) {
  return packageAssetFile(marketplace?.coverAsset) ?? marketplace?.screenshots.map(packageAssetFile).find(Boolean);
}

// WebKit can repaint just the animated regions when only the SVG fragment
// changes. Keep the fragment for :target and isolate each decoded resource.
export function illustrationSrc(
  file: string,
  dark: boolean,
  animate: boolean,
  packageRef?: PackageAssetRef
) {
  const variant = dark ? (animate ? "night-live" : "night") : (animate ? "live" : "day");
  if (packageRef) {
    const clean = file.replace(/^\/+/, "");
    const base = `./api/registry/packages/${encodeURIComponent(packageRef.id)}/${encodeURIComponent(packageRef.version)}/assets/${clean}`;
    const hashParam = packageRef.sha256 ? `h=${encodeURIComponent(packageRef.sha256.slice(0, 8))}` : "";
    if (clean.toLowerCase().endsWith(".svg")) {
      const qs = hashParam ? `variant=${variant}&${hashParam}` : `variant=${variant}`;
      return `${base}?${qs}#${variant}`;
    }
    return hashParam ? `${base}?${hashParam}` : base;
  }
  return `./${studioArtwork(file)}?variant=${variant}#${variant}`;
}

export function Illustration({ file, dark, live, packageRef, className = "" }: {
  file: string; dark: boolean; live: boolean; packageRef?: PackageAssetRef | undefined; className?: string;
}) {
  const reduced = useReducedMotion();
  const [visible, setVisible] = useState(false);
  const [fallbackStatic, setFallbackStatic] = useState(false);
  useEffect(() => {
    setFallbackStatic(false);
  }, [file, packageRef?.id, packageRef?.version, packageRef?.sha256]);
  const activeRef = fallbackStatic ? undefined : packageRef;
  const src = illustrationSrc(file, dark, live && visible && !reduced, activeRef);
  const [loaded, setLoaded] = useState("");
  const displayed = loaded || src;
  const ref = useRef<HTMLImageElement>(null);
  useEffect(() => {
    if (!live || reduced || !ref.current) return;
    let inView = true;
    const sync = () => setVisible(!document.hidden && inView);
    const observer = typeof IntersectionObserver === "undefined" ? null : new IntersectionObserver(entries => {
      inView = Boolean(entries[0]?.isIntersecting);
      sync();
    });
    observer?.observe(ref.current);
    document.addEventListener("visibilitychange", sync);
    if (!observer) sync();
    return () => {
      observer?.disconnect();
      document.removeEventListener("visibilitychange", sync);
    };
  }, [live, reduced, displayed]);

  // Keep the last complete frame visible until its replacement is ready.
  const frames = displayed === src ? [src] : [displayed, src];
  return <>{frames.map(url => (
    <img key={url} ref={url === displayed ? ref : null} src={url}
      className={`specimen-gl-canvas ${className}`} width={1200} height={760}
      style={url === displayed ? undefined : { visibility: "hidden" }}
      onLoad={url === src ? () => setLoaded(url) : undefined}
      onError={url === src && activeRef ? () => setFallbackStatic(true) : undefined}
      loading={url !== displayed ? "eager" : "lazy"} alt="" />
  ))}</>;
}
