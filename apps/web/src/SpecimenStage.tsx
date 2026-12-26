import {
  FRAG_3D_ABYSSAL_TRENCH,
  FRAG_3D_ALPINE_CATHEDRAL,
  FRAG_3D_CYBER_MEGACITY,
  FRAG_3D_GLACIER_RECON,
  FRAG_3D_GOLDEN_OCEAN,
  FRAG_3D_HELLFIRE_RIDER,
  FRAG_3D_QUANTUM_WORMHOLE,
  FRAG_3D_TRON_HORIZON,
  GLSL_3D_COMMON
} from "@codex-omni/plugin-sdk";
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
  hellfire: FRAG_3D_HELLFIRE_RIDER,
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
    const gl = c.getContext("webgl");
    if (!gl) {
      cachedIsSoftwareGl = true;
      return true;
    }
    const ext = gl.getExtension("WEBGL_debug_renderer_info");
    const renderer = ext
      ? String(gl.getParameter(ext.UNMASKED_RENDERER_WEBGL) || "")
      : String(gl.getParameter(gl.RENDERER) || "");
    cachedIsSoftwareGl = /swiftshader|llvmpipe|software|mesa offscreen|microsoft basic render|virtualbox|vmware/i.test(
      renderer
    );
    gl.getExtension("WEBGL_lose_context")?.loseContext();
    return cachedIsSoftwareGl;
  } catch {
    cachedIsSoftwareGl = true;
    return true;
  }
}

function hashShader(src: string): string {
  let h = 2166136261 >>> 0;
  for (let i = 0; i < src.length; i++) {
    h ^= src.charCodeAt(i);
    h = Math.imul(h, 16777619) >>> 0;
  }
  return `${src.length}-${h.toString(36)}`;
}

const bakedCache = new Map<string, string>();
let bakerCanvas: HTMLCanvasElement | null = null;
let bakerGl: WebGLRenderingContext | null = null;
let bakerQueue: Array<() => void> = [];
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
    job();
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
  if (!vs || !fs) return { error: "Shader 初始化失败" };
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
  gl.finish();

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
  staticMode = false,
  forceLive,
  onCompileError
}: SpecimenShaderCanvasProps) {
  const containerRef = useRef<HTMLDivElement | null>(null);
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const pointerRef = useRef(pointer);
  pointerRef.current = pointer;
  const visibleRef = useRef(true);
  const [inView, setInView] = useState(!staticMode);

  const isSoft = typeof window !== "undefined" && isSoftwareWebGL();
  const prefersReduced =
    typeof window !== "undefined" &&
    Boolean(window.matchMedia?.("(prefers-reduced-motion: reduce)").matches);
  const useStaticImg =
    forceLive === true
      ? false
      : forceLive === false
        ? true
        : staticMode || prefersReduced || isSoft;

  const bakeW = highRes ? 720 : 520;
  const bakeH = highRes ? 460 : 325;
  const cacheKey = `${hashShader(glslSource)}:${isDark ? 1 : 0}:${bakeW}x${bakeH}`;
  const [bakedSrc, setBakedSrc] = useState<string | null>(() => bakedCache.get(cacheKey) ?? null);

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
    const hit = bakedCache.get(cacheKey);
    if (hit) {
      setBakedSrc(hit);
      onCompileError?.(null);
      return;
    }
    if (!inView) return;
    setBakedSrc(null);
    let cancelled = false;
    bakerQueue.push(() => {
      if (cancelled) return;
      const again = bakedCache.get(cacheKey);
      if (again) {
        setBakedSrc(again);
        onCompileError?.(null);
        return;
      }
      const res = bakeSingleShaderFrame(glslSource, isDark, bakeW, bakeH);
      if (cancelled) return;
      if (res.dataUrl) {
        bakedCache.set(cacheKey, res.dataUrl);
        setBakedSrc(res.dataUrl);
        onCompileError?.(null);
      } else if (res.error) {
        onCompileError?.(res.error);
      }
    });
    drainBakerQueue();
    return () => {
      cancelled = true;
    };
  }, [useStaticImg, inView, glslSource, isDark, bakeW, bakeH, cacheKey, onCompileError]);

  // Live throttled WebGL path (hardware GPU only, paused off-screen & when tab hidden)
  useEffect(() => {
    if (useStaticImg) return;
    const canvas = canvasRef.current;
    if (!canvas || !glslSource.trim()) {
      onCompileError?.(null);
      return;
    }

    const observer =
      typeof IntersectionObserver !== "undefined"
        ? new IntersectionObserver(
            (entries) => {
              visibleRef.current = entries[0]?.isIntersecting ?? true;
            },
            { threshold: 0.05 }
          )
        : null;
    observer?.observe(canvas);

    const gl = canvas.getContext("webgl", {
      alpha: true,
      premultipliedAlpha: true,
      antialias: false,
      preserveDrawingBuffer: false
    });
    if (!gl) {
      observer?.disconnect();
      return;
    }

    const handleContextLost = (e: Event) => e.preventDefault();
    canvas.addEventListener("webglcontextlost", handleContextLost, false);

    const raw = glslSource.trim();
    const hasHeader =
      /uniform\s+float\s+u_time\b/.test(raw) ||
      /precision\s+(lowp|mediump|highp)\s+float/.test(raw);
    const fragSrc = hasHeader ? raw : `${SPECIMEN_GLSL_COMMON}\n${raw}`;

    const vs = gl.createShader(gl.VERTEX_SHADER);
    const fs = gl.createShader(gl.FRAGMENT_SHADER);
    if (!vs || !fs) {
      observer?.disconnect();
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
      observer?.disconnect();
      return;
    }

    const prog = gl.createProgram();
    if (!prog) {
      observer?.disconnect();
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
      observer?.disconnect();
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
    // Cloud desktop software WebGL runs gently at 12fps when user enables live animation; hardware GPUs run 24fps.
    const minIntervalMs = isSoft ? 1000 / 12 : 1000 / 24;

    const drawFrame = (now: number) => {
      if (disposed || gl.isContextLost()) return;
      rafId = window.requestAnimationFrame(drawFrame);
      if (!visibleRef.current || document.hidden) return;
      if (now - lastDraw < minIntervalMs && lastDraw !== 0) return;
      lastDraw = now;

      const dpr = Math.min(window.devicePixelRatio || 1, isSoft ? 0.75 : highRes ? 1.1 : 0.9);
      const maxW = isSoft ? 480 : highRes ? 760 : 560;
      const maxH = isSoft ? 300 : highRes ? 480 : 350;
      const w = Math.max(240, Math.min(maxW, Math.round((canvas.clientWidth || 480) * dpr)));
      const h = Math.max(150, Math.min(maxH, Math.round((canvas.clientHeight || 300) * dpr)));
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
      gl.uniform2f(uPtr, pointerRef.current.x, pointerRef.current.y);
      gl.drawArrays(gl.TRIANGLES, 0, 3);
    };

    drawFrame(performance.now());

    return () => {
      disposed = true;
      window.cancelAnimationFrame(rafId);
      observer?.disconnect();
      canvas.removeEventListener("webglcontextlost", handleContextLost);
      gl.deleteBuffer(buf);
      gl.deleteProgram(prog);
    };
  }, [useStaticImg, isSoft, glslSource, isDark, highRes, onCompileError]);

  if (useStaticImg) {
    return bakedSrc ? (
      <img
        src={bakedSrc}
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
