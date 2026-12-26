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
import React, { useEffect, useRef } from "react";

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

interface SpecimenShaderCanvasProps {
  glslSource: string;
  isDark?: boolean;
  pointer?: { x: number; y: number };
  className?: string;
  highRes?: boolean;
  onCompileError?: (err: string | null) => void;
}

export function SpecimenShaderCanvas({
  glslSource,
  isDark = false,
  pointer = { x: 0.5, y: 0.5 },
  className = "",
  highRes = false,
  onCompileError
}: SpecimenShaderCanvasProps) {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const pointerRef = useRef(pointer);
  pointerRef.current = pointer;
  const visibleRef = useRef(true);

  useEffect(() => {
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
      antialias: false
    });
    if (!gl) {
      observer?.disconnect();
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

    const prefersReduced =
      typeof window !== "undefined" &&
      window.matchMedia?.("(prefers-reduced-motion: reduce)").matches;

    let disposed = false;
    let rafId = 0;
    const startMs = performance.now();

    const drawFrame = (now: number) => {
      if (disposed) return;
      if (visibleRef.current) {
        const dpr = Math.min(window.devicePixelRatio || 1, highRes ? 1.2 : 1.0);
        const maxW = highRes ? 800 : 640;
        const maxH = highRes ? 520 : 400;
        const w = Math.max(320, Math.min(maxW, Math.round((canvas.clientWidth || 480) * dpr)));
        const h = Math.max(200, Math.min(maxH, Math.round((canvas.clientHeight || 300) * dpr)));
        if (canvas.width !== w || canvas.height !== h) {
          canvas.width = w;
          canvas.height = h;
        }
        gl.viewport(0, 0, canvas.width, canvas.height);
        gl.clearColor(0, 0, 0, 0);
        gl.clear(gl.COLOR_BUFFER_BIT);
        gl.uniform2f(uRes, canvas.width, canvas.height);
        gl.uniform1f(uTime, prefersReduced ? 4.2 : (now - startMs) * 0.001 + 4.2);
        gl.uniform1f(uDark, isDark ? 1.0 : 0.0);
        gl.uniform1f(uEnergy, 0.45);
        gl.uniform2f(uPtr, pointerRef.current.x, pointerRef.current.y);
        gl.drawArrays(gl.TRIANGLES, 0, 3);
      }
      if (!prefersReduced) {
        rafId = window.requestAnimationFrame(drawFrame);
      }
    };

    drawFrame(performance.now());

    return () => {
      disposed = true;
      window.cancelAnimationFrame(rafId);
      observer?.disconnect();
      gl.deleteBuffer(buf);
      gl.deleteProgram(prog);
    };
  }, [glslSource, isDark, highRes, onCompileError]);

  return <canvas ref={canvasRef} className={`specimen-gl-canvas ${className}`} aria-hidden="true" />;
}
