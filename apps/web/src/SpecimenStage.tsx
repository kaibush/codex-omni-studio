import React, { useEffect, useRef } from "react";

export const SPECIMEN_GLSL_COMMON = `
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
  for (int i = 0; i < 4; i++) {
    s += a * vnoise2(p);
    p = m * p * 2.04 + vec2(1.7, 9.2);
    a *= 0.5;
  }
  return s;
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

const VERT_SRC = `
attribute vec2 a_pos;
varying vec2 v_uv;
void main() {
  v_uv = a_pos * 0.5 + 0.5;
  gl_Position = vec4(a_pos, 0.0, 1.0);
}
`;

export const BUILTIN_SPECIMEN_SHADERS = {
  glacier: `
void main() {
  vec2 p = aspectUv(v_uv);
  float t = u_time * 0.35;
  vec2 ptr = (u_pointer - 0.5) * 0.35;
  vec2 q = p + ptr;
  float ridge1 = fbm2(vec2(q.x * 2.2 + t * 0.18, q.y * 1.4 - t * 0.28));
  float ridge2 = fbm2(vec2(q.x * 4.5 - t * 0.25, q.y * 3.0 + ridge1 * 1.6));
  float horizon = smoothstep(-0.35, 0.45, q.y + (ridge1 - 0.5) * 0.26);
  float scanRing = exp(-abs(length(q - vec2(0.0, -0.08)) - fract(t * 0.35) * 1.15) * 32.0);
  vec3 deep = mix(vec3(0.04, 0.11, 0.22), vec3(0.02, 0.05, 0.11), u_dark);
  vec3 ice = mix(vec3(0.18, 0.55, 0.88), vec3(0.09, 0.42, 0.72), u_dark);
  vec3 frost = vec3(0.66, 0.90, 1.0);
  vec3 col = mix(deep, ice, smoothstep(0.18, 0.82, ridge2));
  col = mix(col, frost, pow(clamp(ridge1 * ridge2 * 1.7, 0.0, 1.0), 2.1) * 0.85);
  col += vec3(0.28, 0.86, 1.0) * scanRing * 0.7;
  col *= mix(0.85, 1.15, horizon);
  gl_FragColor = vec4(acesFilm(col), 1.0);
}`,
  hellfire: `
void main() {
  vec2 p = aspectUv(v_uv);
  float t = u_time * 0.55;
  vec2 q = p + (u_pointer - 0.5) * 0.25;
  float n1 = fbm2(vec2(q.x * 2.8, q.y * 2.4 - t * 0.9));
  float n2 = fbm2(vec2(q.x * 5.2 + n1 * 1.8, q.y * 4.4 - t * 1.4));
  float core = exp(-length(q * vec2(1.15, 0.95) - vec2(0.0, -0.05)) * 2.1);
  float flame = smoothstep(0.22, 0.92, core * 1.1 + n2 * 0.65 - q.y * 0.35);
  vec3 col = vec3(0.05, 0.02, 0.02);
  col = mix(col, vec3(0.68, 0.11, 0.03), smoothstep(0.1, 0.48, flame));
  col = mix(col, vec3(1.0, 0.46, 0.06), smoothstep(0.42, 0.78, flame));
  col = mix(col, vec3(1.0, 0.92, 0.68), smoothstep(0.75, 0.98, flame * n1 * 1.6));
  gl_FragColor = vec4(acesFilm(col), 1.0);
}`,
  cybergrid: `
void main() {
  vec2 p = aspectUv(v_uv);
  float t = u_time * 0.5;
  float horizon = p.y + 0.08;
  vec3 sky = mix(vec3(0.04, 0.07, 0.18), vec3(0.16, 0.28, 0.62), smoothstep(-0.1, 0.55, horizon));
  float sun = exp(-length(p - vec2(0.0, 0.16)) * 6.5);
  sky += vec3(0.35, 0.68, 1.0) * sun * 0.9;
  if (horizon < 0.0) {
    float z = 0.28 / max(0.02, -horizon);
    float x = p.x * z;
    vec2 g = abs(fract(vec2(x * 1.6, z * 0.9 - t * 1.4) - 0.5) - 0.5) / max(0.001, fwidth(x) + 0.035);
    float line = 1.0 - min(min(g.x, g.y), 1.0);
    float fade = exp(-z * 0.16);
    vec3 floorCol = vec3(0.03, 0.05, 0.12) + vec3(0.24, 0.62, 1.0) * line * fade * 1.4;
    gl_FragColor = vec4(acesFilm(floorCol), 1.0);
    return;
  }
  gl_FragColor = vec4(acesFilm(sky), 1.0);
}`,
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
  onCompileError?: (err: string | null) => void;
}

export function SpecimenShaderCanvas({
  glslSource,
  isDark = false,
  pointer = { x: 0.5, y: 0.5 },
  className = "",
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
        const w = Math.max(180, Math.min(640, Math.round((canvas.clientWidth || 360) * 0.75)));
        const h = Math.max(120, Math.min(400, Math.round((canvas.clientHeight || 220) * 0.75)));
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
  }, [glslSource, isDark, onCompileError]);

  return <canvas ref={canvasRef} className={`specimen-gl-canvas ${className}`} aria-hidden="true" />;
}
