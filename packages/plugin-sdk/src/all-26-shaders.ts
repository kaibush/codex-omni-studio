// Auto-migrated 1:1 from codex-omni (All 26 Ambient Background Modules + 23 WebGL GLSL Shaders + 3 Minimal GLSL Previewers)
import {
  FRAG_3D_ABYSSAL_TRENCH,
  FRAG_3D_ALPINE_CATHEDRAL,
  FRAG_3D_CYBER_MEGACITY,
  FRAG_3D_GLACIER_RECON,
  FRAG_3D_GOLDEN_OCEAN,
  FRAG_3D_HELLFIRE_RIDER,
  FRAG_3D_QUANTUM_WORMHOLE,
  FRAG_3D_TRON_HORIZON
} from "./shaders-3d.js";

export interface OmniAmbientSceneEntry {
  id: string;
  name: string;
  enName: string;
  category: "scifi" | "nature" | "cosmic" | "studio" | "minimal";
  vibe: string;
  swatch: [string, string];
  isNew?: boolean | undefined;
  isShader?: boolean | undefined;
  is3D?: boolean | undefined;
}

export const ALL_26_SCENE_CATEGORIES = [
  { id: "all", label: "全部 26" },
  { id: "scifi", label: "科幻视效 5" },
  { id: "nature", label: "自然光影 11" },
  { id: "cosmic", label: "宇宙深空 3" },
  { id: "studio", label: "质感流体 4" },
  { id: "minimal", label: "极简秩序 3" }
] as const;

export const ALL_26_AMBIENT_SCENES: readonly OmniAmbientSceneEntry[] = [
  // --- 1. 科幻视效 · True-3D Cinema Sci-Fi VFX (5 Raymarched WebGL GLSL) ---
  {
    id: "shader-glacier-recon",
    name: "冰原行者 · 3D",
    enName: "Glacier Recon 3D",
    category: "scifi",
    vibe: "真 3D 追尾视角晶簇冰川峡谷、6 轮装甲探测车前行与 3D 球面体积极光雷达扫描波",
    swatch: ["#0ea5e9", "#2dd4bf"],
    isShader: true,
    is3D: true,
    isNew: true
  },
  {
    id: "shader-hellfire-rider",
    name: "恶灵骑士",
    enName: "Hellfire Rider 3D",
    category: "scifi",
    vibe: "电影级 3D 灼黑骸骨、狂暴卷腾黑体体积地狱烈焰、熔融铁链与漫天火星",
    swatch: ["#ea580c", "#facc15"],
    isShader: true,
    is3D: true,
    isNew: true
  },
  {
    id: "shader-cyber-megacity",
    name: "赛博巨构 · 2049",
    enName: "Cyber Megacity 3D",
    category: "scifi",
    vibe: "银翼杀手风 3D 摩天大楼峡谷、体积探照光束与赛博霓虹飞车光轨",
    swatch: ["#ec4899", "#06b6d4"],
    isShader: true,
    is3D: true,
    isNew: true
  },
  {
    id: "shader-quantum-wormhole",
    name: "曲率虫洞",
    enName: "Quantum Wormhole 3D",
    category: "scifi",
    vibe: "星际穿越风 3D 弯曲相对论时空隧道与高能光丝流场",
    swatch: ["#6366f1", "#f59e0b"],
    isShader: true,
    is3D: true,
    isNew: true
  },
  {
    id: "shader-tron-horizon",
    name: "创界地平线",
    enName: "Tron Horizon 3D",
    category: "scifi",
    vibe: "创战纪风 3D 镜面光格大地、悬浮晶体巨碑与实时地面倒影",
    swatch: ["#06b6d4", "#f97316"],
    isShader: true,
    is3D: true,
    isNew: true
  },

  // --- 2. 自然光影 · Cinema 3D & Atmospheric Nature (11 WebGL GLSL) ---
  {
    id: "shader-golden-ocean",
    name: "落日沧海",
    enName: "Golden Ocean 3D",
    category: "nature",
    vibe: "Seascape 级 3D 多重物理海浪法线、菲涅尔天空反射与碎金落日光路",
    swatch: ["#f59e0b", "#0284c7"],
    isShader: true,
    is3D: true,
    isNew: true
  },
  {
    id: "shader-alpine-cathedral",
    name: "圣山云海",
    enName: "Alpine Cathedral 3D",
    category: "nature",
    vibe: "3D 高空航拍喜马拉雅雪山尖峰刺破翻涌云海（浅色日照金山 / 深色月照银峰）",
    swatch: ["#fb923c", "#38bdf8"],
    isShader: true,
    is3D: true,
    isNew: true
  },
  {
    id: "shader-abyssal-trench",
    name: "深渊神光",
    enName: "Abyssal Trench 3D",
    category: "nature",
    vibe: "3D 体积水下丁达尔神光柱穿透深海海沟与幽蓝荧光浮游微尘",
    swatch: ["#0891b2", "#2dd4bf"],
    isShader: true,
    is3D: true,
    isNew: true
  },
  {
    id: "shader-window-rain",
    name: "窗雨微澜",
    enName: "Window Rain",
    category: "nature",
    vibe: "新海诚风玻璃窗雨滴真实折射与水痕滑落，映出窗外朦胧暖琥珀与青蓝散景",
    swatch: ["#38bdf8", "#f59e0b"],
    isShader: true
  },
  {
    id: "shader-alpine-snow",
    name: "静夜初雪",
    enName: "Alpine Snowfall",
    category: "nature",
    vibe: "四层电影景深飘雪：前景虚焦大雪斑与中远景细雪随山风轻缓飞舞",
    swatch: ["#93c5fd", "#e2e8f0"],
    isShader: true
  },
  {
    id: "shader-autumn-drift",
    name: "疏林落叶",
    enName: "Autumn Drift",
    category: "nature",
    vibe: "京都暮色逆光林影与 3D 翻滚景深红枫银杏叶随风舒缓飘落",
    swatch: ["#f59e0b", "#ef4444"],
    isShader: true
  },
  {
    id: "shader-borealis-veil",
    name: "极光织幕",
    enName: "Borealis Veil",
    category: "nature",
    vibe: "三层体积大气极光幕帘，真实海拔光谱渐变与垂向磁场微纹",
    swatch: ["#14b8a6", "#6366f1"],
    isShader: true
  },
  {
    id: "shader-abyss-caustics",
    name: "光学焦散",
    enName: "Optical Caustics",
    category: "nature",
    vibe: "双层 Voronoi 水下折射光学焦散网，自带微弱 RGB 棱镜色散",
    swatch: ["#0891b2", "#67e8f9"],
    isShader: true
  },
  {
    id: "shader-sunset-clouds",
    name: "暖光暮云",
    enName: "Sunset Clouds",
    category: "nature",
    vibe: "高空舷窗外被低斜夕阳镶边的柔雾云海，暖杏与暮紫舒缓平流",
    swatch: ["#fb923c", "#818cf8"],
    isShader: true
  },
  {
    id: "shader-ink-mist",
    name: "墨韵流雾",
    enName: "Ink Mist",
    category: "nature",
    vibe: "宋画三叠远山墨韵与流动谷雾，配宣纸微颗粒质感",
    swatch: ["#0f766e", "#94a3b8"],
    isShader: true
  },
  {
    id: "shader-rain-bokeh",
    name: "雨夜散景",
    enName: "Rain Bokeh",
    category: "nature",
    vibe: "电影镜头浅景深散景光斑，暖琥珀与青蓝柔焦缓慢呼吸",
    swatch: ["#f59e0b", "#38bdf8"],
    isShader: true
  },

  // --- 2. 宇宙深空 · Cosmic & Relativistic (3 WebGL GLSL) ---
  {
    id: "shader-cosmic-nebula",
    name: "深空星雾",
    enName: "Cosmic Nebula",
    category: "cosmic",
    vibe: "斜贯屏幕的猎户座/银河云气带与极微远景星芒，留白克制",
    swatch: ["#312e81", "#a855f7"],
    isShader: true
  },
  {
    id: "shader-event-horizon",
    name: "视界光环",
    enName: "Event Horizon",
    category: "cosmic",
    vibe: "引力透镜弯曲的爱因斯坦光环与多普勒琥珀吸积盘，深空史诗感",
    swatch: ["#f59e0b", "#1e3a8a"],
    isShader: true
  },
  {
    id: "shader-solar-corona",
    name: "日冕曜辉",
    enName: "Solar Corona",
    category: "cosmic",
    vibe: "屏幕右上角半掩日蚀边缘，径向流动的炽金日冕等离子光流",
    swatch: ["#ea580c", "#fde047"],
    isShader: true
  },

  // --- 3. 质感流体 · Studio Material & Optics (4 WebGL GLSL) ---
  {
    id: "shader-silk-mesh",
    name: "液态丝绸",
    enName: "Liquid Silk Mesh",
    category: "studio",
    vibe: "大尺度 3D 法线光照缎面绸带，Apple / Stripe 级柔滑折光与胶片颗粒",
    swatch: ["#1e3a5f", "#b89f86"],
    isShader: true
  },
  {
    id: "shader-chromatic-prism",
    name: "棱镜色散",
    enName: "Chromatic Prism",
    category: "studio",
    vibe: "光学玻璃折射光带，青蓝、鸢尾紫与暖玫金清晰光谱色散",
    swatch: ["#06b6d4", "#ec4899"],
    isShader: true
  },
  {
    id: "shader-molten-gold",
    name: "熔金流体",
    enName: "Molten Gold",
    category: "studio",
    vibe: "深色为曜石熔金缎面、浅色为暖玉大理石金脉，奢华克制",
    swatch: ["#d97706", "#fde68a"],
    isShader: true
  },
  {
    id: "shader-darkroom-aura",
    name: "暗房呼吸光",
    enName: "Darkroom Aura",
    category: "studio",
    vibe: "Linear / Leica 暗房极简双主光与电影级水平变形镜头微光",
    swatch: ["#3b82f6", "#e11d48"],
    isShader: true
  },

  // --- 4. 极简秩序 · Minimal Precision (3) ---
  {
    id: "chrono-halo",
    name: "时仪呼吸环",
    enName: "Chrono Halo",
    category: "minimal",
    vibe: "极简星环呼吸表盘与低干扰氛围光",
    swatch: ["#334155", "#67e8f9"]
  },
  {
    id: "atelier-grid",
    name: "精工准星网",
    enName: "Atelier Grid",
    category: "minimal",
    vibe: "精密工程坐标刻度与微光扫描点",
    swatch: ["#3b82f6", "#64748b"]
  },
  {
    id: "matrix",
    name: "数字代码雨",
    enName: "Matrix Rain",
    category: "minimal",
    vibe: "经典绿光等宽字符瀑布流",
    swatch: ["#10b981", "#22c55e"]
  }
];


const GLSL_COMMON = `
precision highp float;

varying vec2 v_uv;
uniform vec2 u_resolution;
uniform float u_time;
uniform float u_dark;
uniform float u_energy;
uniform vec2 u_pointer;

vec3 mod289(vec3 x) { return x - floor(x * (1.0 / 289.0)) * 289.0; }
vec2 mod289(vec2 x) { return x - floor(x * (1.0 / 289.0)) * 289.0; }
vec3 permute(vec3 x) { return mod289(((x * 34.0) + 1.0) * x); }

float snoise(vec2 v) {
  const vec4 C = vec4(
    0.211324865405187,
    0.366025403784439,
    -0.577350269189626,
    0.024390243902439
  );
  vec2 i = floor(v + dot(v, C.yy));
  vec2 x0 = v - i + dot(i, C.xx);
  vec2 i1 = (x0.x > x0.y) ? vec2(1.0, 0.0) : vec2(0.0, 1.0);
  vec4 x12 = x0.xyxy + C.xxzz;
  x12.xy -= i1;
  i = mod289(i);
  vec3 p = permute(permute(i.y + vec3(0.0, i1.y, 1.0)) + i.x + vec3(0.0, i1.x, 1.0));
  vec3 m = max(0.5 - vec3(dot(x0, x0), dot(x12.xy, x12.xy), dot(x12.zw, x12.zw)), 0.0);
  m = m * m;
  m = m * m;
  vec3 x = 2.0 * fract(p * C.www) - 1.0;
  vec3 h = abs(x) - 0.5;
  vec3 ox = floor(x + 0.5);
  vec3 a0 = x - ox;
  m *= 1.79284291400159 - 0.85373472095314 * (a0 * a0 + h * h);
  vec3 g;
  g.x = a0.x * x0.x + h.x * x0.y;
  g.yz = a0.yz * x12.xz + h.yz * x12.yw;
  return 130.0 * dot(m, g);
}

mat2 rot2(float a) {
  float s = sin(a);
  float c = cos(a);
  return mat2(c, -s, s, c);
}

float fbm4(vec2 p) {
  float sum = 0.0;
  float amp = 0.5;
  mat2 m = mat2(0.80, 0.60, -0.60, 0.80);
  for (int i = 0; i < 4; i++) {
    sum += amp * snoise(p);
    p = m * p * 2.03 + vec2(1.7, 9.2);
    amp *= 0.5;
  }
  return sum;
}

float fbm3(vec2 p) {
  float sum = 0.0;
  float amp = 0.5;
  mat2 m = mat2(0.80, 0.60, -0.60, 0.80);
  for (int i = 0; i < 3; i++) {
    sum += amp * snoise(p);
    p = m * p * 2.04 + vec2(2.1, 7.4);
    amp *= 0.5;
  }
  return sum;
}

// Interleaved gradient noise for clean dithering & subtle analog film grain
float ign(vec2 fragCoord) {
  vec3 magic = vec3(0.06711056, 0.00583715, 52.9829189);
  return fract(magic.z * fract(dot(fragCoord, magic.xy)));
}

vec2 hash22(vec2 p) {
  vec3 p3 = fract(vec3(p.xyx) * vec3(0.1031, 0.1030, 0.0973));
  p3 += dot(p3, p3.yzx + 33.33);
  return fract((p3.xx + p3.yz) * p3.zy);
}

vec2 aspectUv(vec2 uv) {
  vec2 p = uv - 0.5;
  p.x *= u_resolution.x / max(1.0, u_resolution.y);
  return p;
}
`;

/** 1. Liquid Silk Mesh — Giant sweeping satin ribbons (Apple Sequoia / Stripe aesthetic) */


const FRAG_SILK_MESH = `
${GLSL_COMMON}

// Ultra-smooth broad satin ribbon heightfield (zero busy plastic wrinkles!)
float silkRibbon(vec2 p, float t, vec2 ptr) {
  vec2 q = vec2(
    snoise(p * 0.52 + vec2(t * 0.24, -t * 0.16) + ptr),
    snoise(p * 0.48 + vec2(-t * 0.18 + 3.1, t * 0.21 + 1.4))
  );
  vec2 wp = p * 0.62 + 0.52 * q;
  float wave1 = sin(wp.x * 2.1 - wp.y * 1.65 + t * 0.55);
  float wave2 = snoise(wp * 0.85 + vec2(t * 0.15, -t * 0.12)) * 0.75;
  return wave1 * 0.55 + wave2 * 0.45;
}

void main() {
  vec2 p = aspectUv(v_uv);
  float t = u_time * (0.22 + u_energy * 0.12);
  vec2 ptr = (u_pointer - 0.5) * 0.16;

  // Broad sculptural satin folds (large eps = velvety soft highlights, zero jitter)
  float eps = 0.045;
  float hC = silkRibbon(p, t, ptr);
  float hX = silkRibbon(p + vec2(eps, 0.0), t, ptr);
  float hY = silkRibbon(p + vec2(0.0, eps), t, ptr);
  vec3 N = normalize(vec3((hC - hX) / eps, (hC - hY) / eps, 3.6));

  vec3 L1 = normalize(vec3(0.45 + 0.22 * sin(t * 0.4), 0.65, 0.85));
  vec3 V = vec3(0.0, 0.0, 1.0);

  float shade = clamp(dot(N, L1) * 0.5 + 0.5, 0.0, 1.0);
  float sheen = pow(max(dot(N, normalize(L1 + V)), 0.0), 6.0);
  float band = clamp(hC * 0.5 + 0.5, 0.0, 1.0);

  // Diagonal luminous ribbon mask so calm negative space frames the sweeping silk
  float diag = p.y * 0.78 - p.x * 0.36 + hC * 0.28;
  float ribbonMask = exp(-pow(diag * 1.45, 2.0));

  // Dark palette: deep midnight indigo -> satin cobalt -> smoked teal -> warm rose-champagne crest
  vec3 dShadow = vec3(0.05, 0.08, 0.18);
  vec3 dBlue   = vec3(0.14, 0.30, 0.62);
  vec3 dTeal   = vec3(0.14, 0.54, 0.66);
  vec3 dRose   = vec3(0.56, 0.30, 0.56);
  vec3 dGold   = vec3(0.95, 0.84, 0.74);

  vec3 darkCol = mix(dShadow, dBlue, smoothstep(0.15, 0.85, shade));
  darkCol = mix(darkCol, dTeal, smoothstep(0.25, 0.90, band) * 0.55);
  darkCol = mix(darkCol, dRose, smoothstep(0.45, 0.95, 1.0 - shade) * 0.45);
  darkCol += dGold * sheen * (0.34 + 0.22 * ribbonMask);

  // Light palette: sculpted satin veil in sapphire-mist, lilac & warm rose-apricot clearly visible on white
  vec3 lBase  = vec3(0.72, 0.83, 0.98);
  vec3 lAzure = vec3(0.28, 0.54, 0.94);
  vec3 lLilac = vec3(0.62, 0.44, 0.88);
  vec3 lPeach = vec3(0.96, 0.62, 0.56);

  vec3 lightCol = mix(lBase, lAzure, smoothstep(0.14, 0.82, shade) * 0.84);
  lightCol = mix(lightCol, lLilac, smoothstep(0.28, 0.88, band) * 0.55);
  lightCol = mix(lightCol, lPeach, smoothstep(0.42, 0.92, sheen) * 0.72);

  vec3 col = mix(lightCol, darkCol, u_dark);

  float grain = (ign(gl_FragCoord.xy + fract(u_time) * 17.0) - 0.5) * mix(0.016, 0.024, u_dark);
  col += grain;

  // Sweeping silk presence: luminous across the diagonal ribbon, breathing softly into edges
  float alpha = clamp(
    (0.18 + 0.64 * ribbonMask + 0.22 * sheen) * mix(0.52, 0.78, u_dark),
    0.0,
    0.84
  );
  gl_FragColor = vec4(clamp(col, 0.0, 1.0) * alpha, alpha);
}
`;

/** 2. Borealis Veil — Volumetric atmospheric aurora curtains with altitude falloff */
const FRAG_BOREALIS_VEIL = `
${GLSL_COMMON}
void main() {
  vec2 uv = v_uv;
  vec2 p = aspectUv(uv);
  float t = u_time * (0.11 + u_energy * 0.055);
  vec2 ptr = (u_pointer - 0.5) * 0.1;

  vec3 accum = vec3(0.0);
  float density = 0.0;

  // 3 depth-layered volumetric aurora curtains
  for (int i = 0; i < 3; i++) {
    float fi = float(i);
    float depth = 1.0 + fi * 0.42;
    vec2 cp = vec2(p.x * (1.25 + fi * 0.35) + ptr.x * (1.2 - fi * 0.25), uv.y);

    float wave =
      sin(cp.x * 1.45 + t * (0.85 - fi * 0.18) + fi * 2.1) * 0.11 +
      snoise(vec2(cp.x * 0.95 - t * 0.22, fi * 3.7 + t * 0.12)) * 0.14;

    float horizon = 0.36 + fi * 0.11 + wave;
    float dy = uv.y - horizon;

    float lowerEdge = smoothstep(-0.08, 0.04, dy);
    float upperFade = exp(-max(0.0, dy) * (3.5 + fi * 0.75));
    float verticalMask = lowerEdge * upperFade;

    float rays = fbm4(vec2(cp.x * (4.6 + fi * 1.4) + t * 0.2, uv.y * 1.2 - t * 0.1));
    rays = smoothstep(-0.35, 0.72, rays);

    float curtain = verticalMask * (0.48 + 0.75 * rays) * (1.0 / depth);
    density += curtain;

    float alt = clamp(dy * 2.4, 0.0, 1.0);
    vec3 cDarkLow  = vec3(0.12, 0.80, 0.64);
    vec3 cDarkMid  = vec3(0.18, 0.58, 0.90);
    vec3 cDarkHigh = vec3(0.50, 0.30, 0.78);
    vec3 cDark = mix(mix(cDarkLow, cDarkMid, smoothstep(0.0, 0.48, alt)), cDarkHigh, smoothstep(0.38, 1.0, alt));

    vec3 cLightLow  = vec3(0.08, 0.62, 0.56);
    vec3 cLightMid  = vec3(0.18, 0.48, 0.86);
    vec3 cLightHigh = vec3(0.52, 0.36, 0.84);
    vec3 cLight = mix(mix(cLightLow, cLightMid, smoothstep(0.0, 0.5, alt)), cLightHigh, smoothstep(0.4, 1.0, alt));

    accum += mix(cLight, cDark, u_dark) * curtain;
  }

  float mist = exp(-pow((uv.y - 0.55) * 2.1, 2.0)) * 0.16;
  vec3 skyGlow = mix(vec3(0.66, 0.84, 0.95), vec3(0.05, 0.11, 0.20), u_dark);
  vec3 col = skyGlow * mist + accum * (0.72 + u_energy * 0.22);

  float grain = (ign(gl_FragCoord.xy + fract(u_time) * 13.0) - 0.5) * 0.024;
  col += grain;

  float alpha = clamp(density * mix(0.46, 0.72, u_dark) + mist * 0.48, 0.0, 0.88);
  gl_FragColor = vec4(clamp(col, 0.0, 1.0) * alpha, alpha);
}
`;

/** 3. Optical Caustics — True dual-layer Voronoi water-refraction web with chromatic dispersion */
const FRAG_ABYSS_CAUSTICS = `
${GLSL_COMMON}

// Returns crisp glowing cellular caustic web intensity via 2nd-minus-1st Voronoi distance
float voronoiCaustic(vec2 x, float t) {
  vec2 n = floor(x);
  vec2 f = fract(x);
  float d1 = 8.0;
  float d2 = 8.0;

  for (int j = -1; j <= 1; j++) {
    for (int i = -1; i <= 1; i++) {
      vec2 g = vec2(float(i), float(j));
      vec2 o = hash22(n + g);
      o = 0.5 + 0.42 * sin(t + 6.2831 * o);
      vec2 r = g + o - f;
      float d = dot(r, r);
      if (d < d1) {
        d2 = d1;
        d1 = d;
      } else if (d < d2) {
        d2 = d;
      }
    }
  }
  float edge = sqrt(d2) - sqrt(d1);
  // Delicate sunlit filament along cell boundaries (soft airy falloff, never chunky)
  return pow(1.0 - smoothstep(0.0, 0.24, edge), 3.4);
}

float causticField(vec2 p, float t) {
  vec2 w1 = p * 2.8 + vec2(t * 0.14, -t * 0.09);
  vec2 w2 = rot2(0.55) * p * 4.3 + vec2(-t * 0.12, t * 0.16);
  float c1 = voronoiCaustic(w1, t * 1.05);
  float c2 = voronoiCaustic(w2, t * 0.88 + 1.7);
  return clamp(c1 * 0.65 + c2 * 0.45 + c1 * c2 * 0.65, 0.0, 1.15);
}

void main() {
  vec2 p = aspectUv(v_uv);
  float t = u_time * (0.36 + u_energy * 0.16);
  vec2 ptr = (u_pointer - 0.5) * 0.16;

  vec2 swell = vec2(
    snoise(p * 1.1 + vec2(t * 0.12, 0.0)),
    snoise(p * 1.1 + vec2(4.2, t * 0.11))
  ) * 0.11;
  vec2 q = p + swell + ptr;

  // Subtle prism RGB dispersion
  float disp = 0.007;
  float cR = causticField(q + vec2(disp, 0.0), t);
  float cG = causticField(q, t);
  float cB = causticField(q - vec2(disp, disp * 0.4), t);
  vec3 web = vec3(cR, cG, cB);

  // Soft sunlit pool falloff from upper half into serene lower negative space
  float sunShaft = smoothstep(0.08, 0.96, v_uv.y) * smoothstep(1.28, 0.12, length(p * vec2(0.72, 0.88)));
  float webStrength = max(cG, max(cR, cB));

  // Dark abyssal teal with refined crystalline cyan filaments
  vec3 dWash = vec3(0.03, 0.16, 0.26) * (0.28 + 0.72 * sunShaft);
  vec3 dWeb  = vec3(0.26, 0.80, 0.92) * web * 0.88 + vec3(0.76, 0.94, 1.00) * pow(cG, 2.2) * 0.42;
  vec3 darkCol = dWash + dWeb * (0.35 + 0.65 * sunShaft);

  // Light sunlit shallow water: airy soft glacier-aqua light ribbons (no harsh outlines!)
  vec3 lightCol = mix(vec3(0.56, 0.84, 0.95), vec3(0.22, 0.68, 0.84), clamp(webStrength * 0.65, 0.0, 1.0));

  vec3 col = mix(lightCol, darkCol, u_dark);
  float grain = (ign(gl_FragCoord.xy + fract(u_time) * 11.0) - 0.5) * 0.016;
  col += grain;

  float alpha = clamp(
    mix(0.05 + webStrength * 0.34, 0.14 + webStrength * 0.56, u_dark) * (0.32 + 0.68 * sunShaft),
    0.0,
    0.72
  );
  gl_FragColor = vec4(clamp(col, 0.0, 1.0) * alpha, alpha);
}
`;

/** 4. Cosmic Nebula — Diagonal sweeping interstellar dust band & crisp deep-sky starlight */
const FRAG_COSMIC_NEBULA = `
${GLSL_COMMON}

float starField(vec2 uv, float scale, float threshold, float t) {
  vec2 gv = fract(uv * scale) - 0.5;
  vec2 id = floor(uv * scale);
  vec2 rnd = hash22(id);
  if (rnd.x < threshold) return 0.0;
  vec2 offs = (rnd - 0.5) * 0.68;
  vec2 d = gv - offs;
  float dist = length(d);
  float twinkle = 0.58 + 0.42 * sin(t * (1.5 + rnd.y * 2.6) + rnd.x * 60.0);
  float core = exp(-dist * 28.0);
  float spike = exp(-abs(d.x) * 42.0) * exp(-abs(d.y) * 11.0) + exp(-abs(d.y) * 42.0) * exp(-abs(d.x) * 11.0);
  return (core + spike * 0.2) * twinkle;
}

void main() {
  vec2 p = aspectUv(v_uv);
  float t = u_time * (0.11 + u_energy * 0.06);
  vec2 ptr = (u_pointer - 0.5) * 0.11;

  // Broad diagonal Milky Way / Orion nebula sweep from lower-left to upper-right
  vec2 sp = rot2(-0.42) * (p + ptr);
  vec2 warp = vec2(
    fbm3(sp * 0.85 + vec2(t * 0.25, -t * 0.16)),
    fbm3(sp * 0.85 + vec2(-t * 0.20 + 3.7, t * 0.22 + 1.9))
  );

  // Soft billowing volumetric cloud layers (smooth FBM, zero harsh lava squiggles)
  float cloudA = smoothstep(-0.32, 0.72, fbm4(sp * 1.05 + 0.95 * warp + vec2(t * 0.10, 0.0)));
  float cloudB = smoothstep(-0.20, 0.78, fbm3(sp * 1.65 - 0.85 * warp + vec2(-t * 0.12, t * 0.08)));

  // Soft diagonal galactic band envelope leaving calm dark/clean sky on opposite corners
  float bandDist = sp.y + warp.x * 0.22;
  float galacticBand = exp(-pow(bandDist * 2.15, 2.0));
  float dustCore = exp(-pow((sp.y + warp.y * 0.15) * 3.8, 2.0)) * cloudB;

  // Subtle off-center warm stellar nursery glow along the upper-right arm
  float nursery = exp(-length(p - vec2(0.32, 0.18) - ptr) * 2.2) * (0.55 + u_energy * 0.25);

  // Dark deep-space editorial palette: velvety indigo, cyan-sapphire haze, muted amethyst, warm starlight ochre
  vec3 dIndigo = vec3(0.14, 0.28, 0.74);
  vec3 dCyan   = vec3(0.14, 0.58, 0.82);
  vec3 dViolet = vec3(0.48, 0.24, 0.74);
  vec3 dGold   = vec3(0.95, 0.64, 0.36);

  vec3 darkNeb = mix(dIndigo, dViolet, smoothstep(0.2, 0.85, cloudA)) * galacticBand * (0.45 + 0.75 * cloudA);
  darkNeb += dCyan * dustCore * 0.48;
  darkNeb += dGold * (dustCore * nursery * 0.85 + nursery * 0.34);

  // Light serene astral watercolor haze
  vec3 lIndigo = vec3(0.36, 0.54, 0.92);
  vec3 lViolet = vec3(0.64, 0.48, 0.86);
  vec3 lGold   = vec3(0.92, 0.68, 0.46);

  vec3 lightNeb = mix(lIndigo, lViolet, smoothstep(0.2, 0.85, cloudA)) * galacticBand;
  lightNeb = mix(lightNeb, lGold, clamp(nursery * 0.68 + dustCore * 0.28, 0.0, 0.75));

  vec3 col = mix(lightNeb, darkNeb, u_dark);

  // Multi-depth crisp pinpoint starlight
  float stars =
    starField(p + ptr * 0.28, 15.0, 0.935, u_time) * 0.95 +
    starField(p + ptr * 0.14 + 4.7, 28.0, 0.96, u_time * 0.75) * 0.65;
  col += mix(vec3(0.34, 0.44, 0.78), vec3(0.95, 0.97, 1.0), u_dark) * stars * mix(0.28, 0.92, u_dark);

  float grain = (ign(gl_FragCoord.xy + fract(u_time) * 19.0) - 0.5) * mix(0.016, 0.024, u_dark);
  col += grain;

  float lum = clamp(galacticBand * (0.28 + 0.62 * cloudA) + nursery * 0.42 + stars * 0.78, 0.0, 1.0);
  float alpha = clamp(lum * mix(0.46, 0.84, u_dark), 0.0, 0.86);
  gl_FragColor = vec4(clamp(col, 0.0, 1.0) * alpha, alpha);
}
`;

/** 5. Sunset Clouds — High-altitude sunlit twilight cloud decks drifting over horizon */
const FRAG_SUNSET_CLOUDS = `
${GLSL_COMMON}
void main() {
  vec2 uv = v_uv;
  vec2 p = aspectUv(uv);
  float t = u_time * (0.14 + u_energy * 0.06);
  vec2 ptr = (u_pointer - 0.5) * 0.1;

  // Horizontally stretched cloud strata gliding smoothly across the sky
  vec2 cp = vec2(p.x * 0.75 + t * 0.22 + ptr.x, p.y * 1.95 + ptr.y * 0.4);
  vec2 w = vec2(
    fbm3(cp * 0.75 + vec2(t * 0.12, 0.0)),
    fbm3(cp * 0.75 + vec2(3.2, -t * 0.08))
  );
  float cloud1 = smoothstep(-0.22, 0.72, fbm4(cp * 1.05 + 0.75 * w));
  float cloud2 = smoothstep(-0.15, 0.78, fbm3(cp * 1.65 - 0.6 * w + vec2(t * 0.18, 1.5)));

  // Soft horizon glow band peaking around lower-middle sky
  float horizonGlow = exp(-pow((uv.y - 0.34) * 2.35, 2.0));
  float upperSky = smoothstep(0.15, 0.92, uv.y);

  // Cloud rim lighting from the low sunset horizon
  float sunRim = smoothstep(0.28, 0.85, cloud1 - cloud2 * 0.38) * (0.45 + 0.55 * horizonGlow);

  // Dark twilight palette: deep dusk slate-indigo -> dusty rose -> warm apricot-gold rim
  vec3 dSky   = vec3(0.08, 0.11, 0.24);
  vec3 dRose  = vec3(0.56, 0.28, 0.46);
  vec3 dPeach = vec3(0.96, 0.54, 0.34);
  vec3 dGold  = vec3(1.00, 0.80, 0.52);

  vec3 darkCol = mix(dSky, dRose, cloud1 * (0.55 + 0.45 * horizonGlow));
  darkCol = mix(darkCol, dPeach, smoothstep(0.2, 0.85, sunRim) * 0.78);
  darkCol += dGold * pow(sunRim, 2.0) * horizonGlow * 0.55;
  darkCol = mix(darkCol, dSky * 0.75, upperSky * 0.42);

  // Light dawn palette: soft warm rose-apricot & periwinkle clouds on airy white
  vec3 lPeriwinkle = vec3(0.56, 0.64, 0.90);
  vec3 lRose       = vec3(0.92, 0.62, 0.68);
  vec3 lApricot    = vec3(0.98, 0.72, 0.48);

  vec3 lightCol = mix(lPeriwinkle, lRose, smoothstep(0.2, 0.8, cloud1) * 0.72);
  lightCol = mix(lightCol, lApricot, clamp(horizonGlow * 0.65 + sunRim * 0.48, 0.0, 0.85));

  vec3 col = mix(lightCol, darkCol, u_dark);
  float grain = (ign(gl_FragCoord.xy + fract(u_time) * 15.0) - 0.5) * 0.018;
  col += grain;

  float presence = clamp(0.18 + cloud1 * 0.52 + horizonGlow * 0.34, 0.0, 1.0);
  float alpha = clamp(presence * mix(0.46, 0.78, u_dark), 0.0, 0.84);
  gl_FragColor = vec4(clamp(col, 0.0, 1.0) * alpha, alpha);
}
`;

/** 6. Molten Gold — Sculptural brushed liquid gold & champagne satin folds */
const FRAG_MOLTEN_GOLD = `
${GLSL_COMMON}

float goldSurface(vec2 p, float t, vec2 ptr) {
  vec2 q = vec2(
    snoise(p * 0.65 + vec2(t * 0.22, -t * 0.14) + ptr),
    snoise(p * 0.60 + vec2(-t * 0.16 + 2.7, t * 0.19 + 4.1))
  );
  vec2 wp = p * 0.72 + 0.58 * q;
  return sin(wp.x * 2.4 + wp.y * 1.5 - t * 0.45) * 0.52 + fbm3(wp * 0.95) * 0.48;
}

void main() {
  vec2 p = aspectUv(v_uv);
  float t = u_time * (0.20 + u_energy * 0.10);
  vec2 ptr = (u_pointer - 0.5) * 0.16;

  float eps = 0.038;
  float hC = goldSurface(p, t, ptr);
  float hX = goldSurface(p + vec2(eps, 0.0), t, ptr);
  float hY = goldSurface(p + vec2(0.0, eps), t, ptr);
  vec3 N = normalize(vec3((hC - hX) / eps, (hC - hY) / eps, 3.0));

  vec3 L1 = normalize(vec3(0.5 + 0.25 * cos(t * 0.4), 0.65, 0.82));
  vec3 V = vec3(0.0, 0.0, 1.0);
  float diff = clamp(dot(N, L1) * 0.5 + 0.5, 0.0, 1.0);
  float spec = pow(max(dot(N, normalize(L1 + V)), 0.0), 10.0);
  float vein = pow(clamp(1.0 - abs(hC * 1.65), 0.0, 1.0), 3.2);

  // Diagonal luxury band leaving quiet obsidian/ivory space
  float flowMask = exp(-pow((p.y * 0.72 + p.x * 0.34 + hC * 0.26) * 1.35, 2.0));

  // Dark obsidian + liquid bronze + champagne gold highlight
  vec3 dObsidian = vec3(0.07, 0.06, 0.05);
  vec3 dBronze   = vec3(0.46, 0.30, 0.14);
  vec3 dGold     = vec3(0.92, 0.72, 0.38);
  vec3 dChamp    = vec3(1.00, 0.92, 0.76);

  vec3 darkCol = mix(dObsidian, dBronze, smoothstep(0.18, 0.82, diff));
  darkCol = mix(darkCol, dGold, smoothstep(0.32, 0.92, vein * 0.75 + spec * 0.85));
  darkCol += dChamp * spec * 0.48;

  // Light warm marble ivory + translucent honey-gold leaf veining
  vec3 lSand = vec3(0.92, 0.87, 0.78);
  vec3 lGold = vec3(0.84, 0.60, 0.24);
  vec3 lGlow = vec3(0.98, 0.88, 0.68);

  vec3 lightCol = mix(lSand, lGold, smoothstep(0.22, 0.88, vein * 0.65 + (1.0 - diff) * 0.45));
  lightCol = mix(lightCol, lGlow, spec * 0.55);

  vec3 col = mix(lightCol, darkCol, u_dark);
  float grain = (ign(gl_FragCoord.xy + fract(u_time) * 17.0) - 0.5) * 0.02;
  col += grain;

  float alpha = clamp((0.18 + 0.58 * flowMask + 0.26 * vein + 0.22 * spec) * mix(0.46, 0.80, u_dark), 0.0, 0.86);
  gl_FragColor = vec4(clamp(col, 0.0, 1.0) * alpha, alpha);
}
`;

/** 7. Rain Bokeh — Cinematic out-of-focus wet-window bokeh circles with optical aperture rims */
const FRAG_RAIN_BOKEH = `
${GLSL_COMMON}

vec3 bokehLayer(vec2 uv, float scale, float t, float seedOff, float isDark) {
  vec2 gv = fract(uv * scale) - 0.5;
  vec2 id = floor(uv * scale);
  vec3 acc = vec3(0.0);

  for (int j = -1; j <= 1; j++) {
    for (int i = -1; i <= 1; i++) {
      vec2 nb = vec2(float(i), float(j));
      vec2 cid = id + nb;
      vec2 h = hash22(cid + seedOff);
      if (h.x < 0.58) continue;
      vec2 drift = vec2(
        sin(t * (0.28 + h.y * 0.22) + h.x * 20.0) * 0.14,
        cos(t * (0.22 + h.x * 0.20) + h.y * 20.0) * 0.14
      );
      vec2 pos = nb + (h - 0.5) * 0.72 + drift;
      float d = length(gv - pos);
      float rad = 0.18 + fract(h.x * 13.7) * 0.26;
      // Authentic cinema anamorphic lens bokeh: lush softly filled optical disc with gentle rim
      float disc = smoothstep(rad + 0.07, rad * 0.45, d);
      float rim = smoothstep(rad * 0.55, rad * 0.92, d) * smoothstep(rad + 0.04, rad * 0.88, d);
      float shape = disc * 0.82 + rim * 0.35;
      float breathe = 0.68 + 0.32 * sin(t * (0.55 + h.y * 0.6) + h.x * 31.0);

      float huePick = fract(h.y * 7.3);
      vec3 cDark = huePick < 0.42
        ? vec3(1.00, 0.66, 0.28)
        : (huePick < 0.76 ? vec3(0.22, 0.76, 0.94) : vec3(0.92, 0.44, 0.66));
      vec3 cLight = huePick < 0.42
        ? vec3(0.96, 0.62, 0.30)
        : (huePick < 0.76 ? vec3(0.26, 0.64, 0.90) : vec3(0.84, 0.50, 0.78));
      acc += mix(cLight, cDark, isDark) * shape * breathe * (0.48 + 0.52 * fract(h.x * 5.1));
    }
  }
  return acc;
}

void main() {
  vec2 p = aspectUv(v_uv);
  float t = u_time * (0.45 + u_energy * 0.2);
  vec2 ptr = (u_pointer - 0.5) * 0.08;

  // 2 focal depth planes (near lush bokeh + far dreamy bokeh)
  vec3 nearB = bokehLayer(p + ptr * 1.2 + vec2(0.0, t * 0.018), 2.3, t, 1.3, u_dark);
  vec3 midB  = bokehLayer(p + ptr * 0.6 - vec2(t * 0.014, 0.0), 3.9, t * 0.82, 7.1, u_dark) * 0.68;

  // Soft city-horizon ambient haze (no harsh vertical stripes!)
  float horizonHaze = exp(-pow((v_uv.y - 0.35) * 2.2, 2.0)) * 0.22;
  vec3 hazeCol = mix(vec3(0.76, 0.84, 0.94), vec3(0.10, 0.16, 0.28), u_dark);

  vec3 col = nearB * 0.92 + midB * 0.72 + hazeCol * horizonHaze;
  float grain = (ign(gl_FragCoord.xy + fract(u_time) * 13.0) - 0.5) * 0.018;
  col += grain;

  float lum = max(col.r, max(col.g, col.b));
  float alpha = clamp(lum * mix(0.56, 0.86, u_dark) + horizonHaze * 0.35, 0.0, 0.86);
  gl_FragColor = vec4(clamp(col, 0.0, 1.0) * alpha, alpha);
}
`;

/** 8. Darkroom Aura — Linear / Leica studio breathing rim-light & anamorphic glow */
const FRAG_DARKROOM_AURA = `
${GLSL_COMMON}
void main() {
  vec2 p = aspectUv(v_uv);
  float t = u_time * (0.28 + u_energy * 0.18);
  vec2 ptr = (u_pointer - 0.5) * 0.18;

  // Two large breathing studio key lights orbiting softly around opposite edges
  vec2 k1 = vec2(-0.42 + sin(t * 0.45) * 0.18, 0.26 + cos(t * 0.38) * 0.14) + ptr * 0.6;
  vec2 k2 = vec2(0.46 + cos(t * 0.42) * 0.16, -0.22 + sin(t * 0.34) * 0.14) - ptr * 0.4;

  // Anamorphic elliptical falloff (wider horizontally like cinema lens flare)
  float g1 = exp(-length((p - k1) * vec2(0.88, 1.42)) * 2.15);
  float g2 = exp(-length((p - k2) * vec2(0.92, 1.38)) * 2.25);

  // Subtle horizontal anamorphic studio light streak across upper horizon
  float streak = exp(-abs(p.y - 0.24 - sin(t * 0.35) * 0.05) * 11.0) * exp(-abs(p.x - k1.x * 0.5) * 1.4) * 0.38;

  // Subtle organic air drift modulation so it feels alive, never a static CSS gradient
  float breath = 0.86 + 0.14 * sin(t * 0.85) + 0.08 * snoise(p * 1.6 + vec2(t * 0.2, 0.0));

  vec3 dKey1 = vec3(0.32, 0.54, 0.96);
  vec3 dKey2 = vec3(0.88, 0.42, 0.34);
  vec3 dStreak = vec3(0.76, 0.86, 1.00);
  vec3 darkCol = (dKey1 * g1 + dKey2 * g2 * 0.82 + dStreak * streak) * breath;

  vec3 lKey1 = vec3(0.28, 0.52, 0.92);
  vec3 lKey2 = vec3(0.90, 0.48, 0.38);
  vec3 lightCol = (lKey1 * g1 * 0.85 + lKey2 * g2 * 0.72 + vec3(0.45, 0.64, 0.95) * streak) * breath;

  vec3 col = mix(lightCol, darkCol, u_dark);
  float grain = (ign(gl_FragCoord.xy + fract(u_time) * 11.0) - 0.5) * 0.022;
  col += grain;

  float energy = clamp((g1 + g2 * 0.85 + streak) * breath, 0.0, 1.0);
  float alpha = clamp(energy * mix(0.48, 0.78, u_dark), 0.0, 0.82);
  gl_FragColor = vec4(clamp(col, 0.0, 1.0) * alpha, alpha);
}
`;

/** 9. Ink Mist — Song-dynasty layered mountain ridges & drifting valley cloud vapor */
const FRAG_INK_MIST = `
${GLSL_COMMON}
void main() {
  vec2 uv = v_uv;
  vec2 p = aspectUv(uv);
  float t = u_time * (0.10 + u_energy * 0.04);
  vec2 ptr = (u_pointer - 0.5) * 0.08;

  vec3 inkAccum = vec3(0.0);
  float alphaAccum = 0.0;

  // 3 receding ink-wash mountain silhouettes with drifting mist separating each ridge
  for (int i = 0; i < 3; i++) {
    float fi = float(i);
    float baseH = 0.46 - fi * 0.13;
    float freq = 1.15 + fi * 0.55;
    float mx = p.x * freq + fi * 2.7 + ptr.x * (0.4 + fi * 0.25);

    // Smooth calligraphic mountain contour
    float ridge = baseH
      + snoise(vec2(mx * 0.75, fi * 1.9)) * (0.12 - fi * 0.02)
      + snoise(vec2(mx * 1.9 + 4.2, fi * 3.1)) * (0.045 - fi * 0.008);

    // Soft ink wash edge (slightly diffused like wet Xuan paper)
    float mtnMask = smoothstep(ridge + 0.024, ridge - 0.022, uv.y);

    // Drifting valley mist dissolving the lower base of each mountain range
    float valleyMist = smoothstep(ridge - 0.24, ridge - 0.02, uv.y);
    float cloudDrift = 0.55 + 0.45 * fbm3(vec2(p.x * 1.4 - t * (0.24 + fi * 0.08), uv.y * 2.8 + fi * 2.1));
    float wash = mtnMask * mix(0.32, 1.0, valleyMist * cloudDrift);

    // Receding ink tonal density: distant = moonlit jade-mist, near = deep pine-ink with faint rim light
    float shade = 0.36 + fi * 0.26;
    float ridgeRim = exp(-abs(uv.y - ridge) * 42.0) * (0.45 - fi * 0.1);
    vec3 dInk = mix(vec3(0.24, 0.42, 0.46), vec3(0.10, 0.20, 0.24), fi * 0.5) + vec3(0.42, 0.64, 0.66) * ridgeRim;
    vec3 lInk = mix(vec3(0.46, 0.56, 0.58), vec3(0.20, 0.28, 0.31), fi * 0.5);

    vec3 layerCol = mix(lInk, dInk, u_dark);
    float layerAlpha = clamp(wash * shade * mix(0.68, 0.90, u_dark) + ridgeRim * 0.45 * u_dark, 0.0, 0.92);

    // Painter's over-blending from back ridge to front ridge
    inkAccum = mix(inkAccum, layerCol, layerAlpha);
    alphaAccum = clamp(alphaAccum + layerAlpha * (1.0 - alphaAccum), 0.0, 0.88);
  }

  // Subtle drifting upper cloud veil
  float skyMist = smoothstep(0.1, 0.9, fbm3(vec2(p.x * 0.9 - t * 0.16, uv.y * 1.6))) * smoothstep(0.3, 0.95, uv.y) * 0.18;
  vec3 skyTint = mix(vec3(0.62, 0.72, 0.72), vec3(0.18, 0.30, 0.34), u_dark);
  vec3 col = mix(skyTint, inkAccum, clamp(alphaAccum * 1.25, 0.0, 1.0));

  // Fine Xuan paper grain texture
  float grain = (ign(gl_FragCoord.xy) - 0.5) * 0.026;
  col += grain;

  float finalAlpha = clamp(alphaAccum + skyMist * 0.5, 0.0, 0.82);
  gl_FragColor = vec4(clamp(col, 0.0, 1.0) * finalAlpha, finalAlpha);
}
`;

/** 10. Event Horizon — Interstellar-inspired gravitational lensing black hole & golden accretion disk */
const FRAG_EVENT_HORIZON = `
${GLSL_COMMON}

float bhStars(vec2 uv, float t) {
  vec2 gv = fract(uv * 18.0) - 0.5;
  vec2 id = floor(uv * 18.0);
  vec2 rnd = hash22(id);
  if (rnd.x < 0.945) return 0.0;
  float d = length(gv - (rnd - 0.5) * 0.65);
  return exp(-d * 28.0) * (0.6 + 0.4 * sin(t * 2.0 + rnd.y * 40.0));
}

void main() {
  vec2 p = aspectUv(v_uv);
  float t = u_time * (0.28 + u_energy * 0.14);
  vec2 ptr = (u_pointer - 0.5) * 0.09;

  // Off-center asymmetric composition in upper-right negative space
  vec2 bhPos = vec2(0.28, 0.08) + ptr;
  vec2 rel = rot2(-0.18) * (p - bhPos);
  float r = length(rel);
  float ang = atan(rel.y, rel.x);

  // Event horizon shadow radius
  float rs = 0.155;

  // 1. Razor-soft Einstein photon ring right outside the shadow sphere
  float photonRing = exp(-abs(r - rs * 1.06) * 42.0) * 1.15;

  // 2. Relativistic horizontal accretion disk (flat elliptical plane with orbiting plasma streaks)
  float diskY = abs(rel.y) / max(0.06, 0.16 + r * 0.12);
  float diskRadial = smoothstep(rs * 0.92, rs * 1.25, r) * exp(-max(0.0, r - rs * 1.15) * 3.4);
  float swirlNoise = 0.55 + 0.45 * fbm3(vec2(r * 10.0 - t * 0.65, ang * 2.5 - t * 1.1));
  float mainDisk = exp(-diskY * diskY * 4.5) * diskRadial * swirlNoise;

  // 3. Gravitationally lensed upper & lower light arches bending around the back of the shadow
  float lensedR = abs(r - rs * 1.24 - 0.04 * abs(sin(ang)));
  float lensedArch = exp(-lensedR * 18.0) * smoothstep(0.15, 0.85, abs(sin(ang))) * (0.55 + 0.45 * swirlNoise);

  // Doppler beaming: left approaching side slightly brighter & warmer-white, right side deeper amber
  float doppler = 0.78 + 0.34 * smoothstep(0.45, -0.45, rel.x);
  float glow = (photonRing * 0.85 + mainDisk * 1.35 + lensedArch * 0.82) * doppler;

  // Soft outer amber/sapphire scattering corona
  float halo = exp(-r * 2.4) * 0.32;

  // Event horizon shadow occludes background behind the black disc (but front disk passes in front!)
  float shadowMask = smoothstep(rs * 1.03, rs * 0.95, r);
  float frontDiskOcclusion = clamp(mainDisk * smoothstep(0.04, -0.02, rel.y) * 1.4, 0.0, 1.0);
  float blackHoleCore = shadowMask * (1.0 - frontDiskOcclusion);

  vec3 dAmber = vec3(1.00, 0.62, 0.24);
  vec3 dWhite = vec3(1.00, 0.93, 0.80);
  vec3 dBlue  = vec3(0.28, 0.54, 0.92);
  vec3 darkCol = dAmber * glow + dWhite * pow(clamp(glow, 0.0, 1.4), 2.4) * 0.55 + dBlue * halo;
  darkCol = mix(darkCol, vec3(0.015, 0.018, 0.03), blackHoleCore * 0.95);

  vec3 lAmber = vec3(0.90, 0.48, 0.14);
  vec3 lIndigo = vec3(0.26, 0.44, 0.82);
  vec3 lightCol = mix(lIndigo, lAmber, clamp(glow * 1.25, 0.0, 1.0));
  lightCol = mix(lightCol, vec3(0.12, 0.14, 0.20), blackHoleCore * 0.72);

  vec3 col = mix(lightCol, darkCol, u_dark);

  // Distant lensed starfield (occluded by event horizon)
  float stars = bhStars(p + ptr * 0.2, u_time) * (1.0 - shadowMask);
  col += mix(vec3(0.3, 0.38, 0.68), vec3(0.95, 0.97, 1.0), u_dark) * stars * mix(0.25, 0.85, u_dark);

  float grain = (ign(gl_FragCoord.xy + fract(u_time) * 17.0) - 0.5) * 0.018;
  col += grain;

  float presence = clamp(glow * 0.82 + halo + blackHoleCore * 0.88 + stars * 0.7, 0.0, 1.0);
  float alpha = clamp(presence * mix(0.58, 0.92, u_dark), 0.0, 0.92);
  gl_FragColor = vec4(clamp(col, 0.0, 1.0) * alpha, alpha);
}
`;

/** 11. Solar Corona — Corner-framed eclipsing solar limb with flowing radial plasma streamers */
const FRAG_SOLAR_CORONA = `
${GLSL_COMMON}
void main() {
  vec2 p = aspectUv(v_uv);
  float t = u_time * (0.22 + u_energy * 0.12);
  vec2 ptr = (u_pointer - 0.5) * 0.08;

  // Solar eclipse limb peeking gracefully from top-right corner
  vec2 sunPos = vec2(0.56, 0.36) + ptr * 0.6;
  vec2 rel = p - sunPos;
  float r = length(rel);
  float ang = atan(rel.y, rel.x);

  float limbR = 0.26;
  float dr = max(0.0, r - limbR);

  // Flowing radial corona rays modulated by polar noise
  float rays = fbm4(vec2(ang * 3.8 + sin(t * 0.25) * 0.3, r * 3.2 - t * 0.55));
  float fineRays = snoise(vec2(ang * 9.5, r * 4.5 - t * 0.85)) * 0.5 + 0.5;
  float corona = exp(-dr * 3.1) * (0.52 + 0.62 * smoothstep(-0.25, 0.75, rays) + 0.22 * fineRays);
  float rim = exp(-abs(r - limbR) * 34.0) * 1.15;
  float inside = smoothstep(limbR + 0.012, limbR - 0.015, r);

  float intensity = (corona + rim) * (1.0 - inside * 0.88);

  vec3 dDeep = vec3(0.68, 0.20, 0.12);
  vec3 dGold = vec3(1.00, 0.62, 0.22);
  vec3 dHot  = vec3(1.00, 0.94, 0.82);
  vec3 darkCol = mix(dDeep, dGold, smoothstep(0.08, 0.72, intensity)) + dHot * pow(clamp(intensity, 0.0, 1.3), 2.4) * 0.65;
  darkCol = mix(darkCol, vec3(0.02, 0.02, 0.03), inside * 0.92);

  vec3 lCoral = vec3(0.94, 0.44, 0.22);
  vec3 lGold  = vec3(0.98, 0.72, 0.30);
  vec3 lightCol = mix(lGold, lCoral, smoothstep(0.15, 0.85, intensity));

  vec3 col = mix(lightCol, darkCol, u_dark);
  float grain = (ign(gl_FragCoord.xy + fract(u_time) * 13.0) - 0.5) * 0.018;
  col += grain;

  float alpha = clamp((intensity * 0.88 + inside * 0.65 * u_dark) * mix(0.54, 0.90, u_dark), 0.0, 0.90);
  gl_FragColor = vec4(clamp(col, 0.0, 1.0) * alpha, alpha);
}
`;

/** 12. Chromatic Prism — Apple Vision glass dispersion light ribbon with crisp spectral edges */
const FRAG_CHROMATIC_PRISM = `
${GLSL_COMMON}

float prismWave(vec2 p, float t, float yOff, float phaseOff) {
  float curve =
    sin(p.x * 1.65 + t * 0.42 + phaseOff) * 0.20 +
    cos(p.x * 0.92 - t * 0.26 + phaseOff * 0.6) * 0.12 +
    snoise(vec2(p.x * 0.75 + t * 0.14, phaseOff)) * 0.07;
  float dist = abs((p.y - yOff) - curve);
  return exp(-dist * dist * 52.0);
}

void main() {
  vec2 p = aspectUv(v_uv);
  float t = u_time * (0.28 + u_energy * 0.16);
  vec2 ptr = (u_pointer - 0.5) * 0.15;
  vec2 q = rot2(0.26) * (p + ptr);

  // Clean vertical + phase spectral split so Amber / Cyan / Violet ribbons refract cleanly without washing to white
  float bandR = prismWave(q, t, -0.095, -0.28);
  float bandG = prismWave(q, t,  0.000,  0.00);
  float bandB = prismWave(q, t,  0.095,  0.28);

  // Secondary delicate counter-ribbon
  vec2 q2 = rot2(-0.30) * (p - ptr * 0.5) + vec2(0.0, 0.10);
  float secR = prismWave(q2 * 1.1, -t * 0.72, -0.08, -0.22) * 0.48;
  float secG = prismWave(q2 * 1.1, -t * 0.72,  0.00,  0.00) * 0.48;
  float secB = prismWave(q2 * 1.1, -t * 0.72,  0.08,  0.22) * 0.48;

  float rCh = clamp(bandR + secR, 0.0, 1.0);
  float gCh = clamp(bandG + secG, 0.0, 1.0);
  float bCh = clamp(bandB + secB, 0.0, 1.0);

  vec3 cWarm = vec3(0.98, 0.48, 0.46);
  vec3 cCyan = vec3(0.18, 0.80, 0.92);
  vec3 cIris = vec3(0.52, 0.38, 0.96);

  vec3 darkCol = cWarm * rCh * 0.85 + cCyan * gCh * 0.88 + cIris * bCh * 0.92;
  vec3 lightCol = vec3(0.94, 0.42, 0.46) * rCh + vec3(0.12, 0.66, 0.86) * gCh + vec3(0.46, 0.34, 0.90) * bCh;
  float normSum = max(1.0, (rCh + gCh + bCh) * 0.95);
  darkCol /= normSum;
  lightCol /= normSum;

  vec3 col = mix(lightCol, darkCol, u_dark);
  float grain = (ign(gl_FragCoord.xy + fract(u_time) * 17.0) - 0.5) * 0.018;
  col += grain;

  float energy = clamp(max(rCh, max(gCh, bCh)), 0.0, 1.0);
  float alpha = clamp(energy * mix(0.58, 0.86, u_dark), 0.0, 0.86);
  gl_FragColor = vec4(clamp(col, 0.0, 1.0) * alpha, alpha);
}
`;

/**
 * 13. Glacier Recon 3D — Imported from `ambient-shaders-3d.ts` (`FRAG_3D_GLACIER_RECON`).
 */

/**
 * 14. Window Rain — Shinkai-inspired glossy raindrop refraction sliding down glass
 * with soft out-of-focus twilight/emerald bokeh & trailing condensation tracks.
 */
const FRAG_WINDOW_RAIN = `
${GLSL_COMMON}

// Returns vec3(refractionOffset.xy, trailAndDropMask) for one glass raindrop layer
vec3 rainDropLayer(vec2 uv, float t, vec2 grid) {
  vec2 st = uv * grid;
  float colShift = fract(sin(floor(st.x) * 127.1) * 43758.5453);
  st.y += t * (0.42 + colShift * 0.25) + colShift * 12.0;

  vec2 id = floor(st);
  vec2 gv = fract(st) - 0.5;
  vec2 rnd = hash22(id);

  // Stop-and-slide realistic raindrop stick-slip gravity motion
  float phase = t * (0.55 + rnd.y * 0.35) + rnd.x * 6.2831;
  float w = (gv.x - (rnd.x - 0.5) * 0.65) + sin(st.y * 2.4 + rnd.y * 10.0) * 0.08 * (1.0 - abs(gv.y));
  float dropY = -sin(phase + sin(phase + sin(phase) * 0.5)) * 0.36;

  vec2 dropVec = vec2(w, (gv.y - dropY) * (grid.x / grid.y));
  float dropR = 0.095 + rnd.y * 0.045;
  float drop = smoothstep(dropR, dropR * 0.45, length(dropVec));

  // Fine trailing micro-beads clinging above the sliding drop
  vec2 trailVec = vec2(w, (fract(gv.y * 5.0) - 0.5) * 0.22);
  float trailMask = smoothstep(-0.02, 0.04, gv.y - dropY) * smoothstep(0.48, dropY, gv.y);
  float trailBeads = smoothstep(0.055, 0.015, length(trailVec)) * trailMask * 0.65;
  float wetTrack = smoothstep(0.06, 0.0, abs(w)) * trailMask * 0.35;

  vec2 normalOff = dropVec * drop * 2.8 + trailVec * trailBeads * 1.2;
  float mask = clamp(drop + trailBeads * 0.75 + wetTrack, 0.0, 1.0);
  return vec3(normalOff, mask);
}

void main() {
  vec2 uv = v_uv;
  vec2 p = aspectUv(uv);
  float t = u_time * (0.72 + u_energy * 0.35);
  vec2 ptr = (u_pointer - 0.5) * 0.05;

  // 2 multi-scale sliding glass raindrop layers (large foreground drops + fine droplets)
  vec3 r1 = rainDropLayer(p + ptr, t, vec2(8.5, 2.3));
  vec3 r2 = rainDropLayer(p * 1.35 + vec2(3.1, 1.7) + ptr * 0.5, t * 0.78, vec2(12.0, 3.4));
  vec2 refractOff = r1.xy * 0.85 + r2.xy * 0.45;
  float dropMask = clamp(r1.z + r2.z * 0.65, 0.0, 1.0);

  // Soft out-of-focus twilight / rainy garden backdrop refracted inside each glossy drop
  vec2 bgP = p + refractOff * 0.16;
  float bokehA = exp(-length((bgP - vec2(-0.34, 0.22)) * 1.65) * 2.2);
  float bokehB = exp(-length((bgP - vec2( 0.36, -0.10)) * 1.55) * 2.0);
  float bokehC = exp(-length((bgP - vec2( 0.08, 0.34)) * 1.85) * 2.4);

  vec3 dBg = vec3(0.04, 0.08, 0.14)
    + vec3(0.14, 0.46, 0.58) * bokehA * 0.85
    + vec3(0.88, 0.56, 0.28) * bokehB * 0.62
    + vec3(0.28, 0.56, 0.48) * bokehC * 0.55;
  vec3 lBg = vec3(0.76, 0.84, 0.90)
    + vec3(-0.22, 0.02, 0.08) * bokehA * 0.55
    + vec3(0.18, 0.04, -0.10) * bokehB * 0.45
    + vec3(-0.14, 0.04, 0.02) * bokehC * 0.45;

  vec3 col = mix(lBg, dBg, u_dark);

  // Crisp glossy specular highlight on top-left rim of each raindrop + deeper cool rim in light mode
  float spec1 = smoothstep(0.02, 0.18, dot(normalize(vec2(-0.6, 0.8)), r1.xy)) * r1.z;
  float spec2 = smoothstep(0.02, 0.16, dot(normalize(vec2(-0.6, 0.8)), r2.xy)) * r2.z;
  float edgeGlow = smoothstep(0.03, 0.20, length(refractOff));

  vec3 dropSpecCol = mix(vec3(0.10, 0.44, 0.72), vec3(0.82, 0.94, 1.00), u_dark);
  col += dropSpecCol * (spec1 * 0.82 + spec2 * 0.56 + edgeGlow * 0.36);

  // Crisp cool glass-bead refraction shadow around light-mode drops so droplets read clearly on white
  col -= vec3(0.28, 0.38, 0.48) * (edgeGlow * 0.65 + dropMask * 0.22) * (1.0 - u_dark);

  float grain = (ign(gl_FragCoord.xy + fract(u_time) * 13.0) - 0.5) * 0.016;
  col += grain;

  float ambient = clamp((bokehA + bokehB * 0.8 + bokehC * 0.7) * 0.42 + dropMask * 0.85 + edgeGlow * 0.52, 0.0, 1.0);
  float alpha = clamp(ambient * mix(0.68, 0.84, u_dark), 0.0, 0.86);
  gl_FragColor = vec4(clamp(col, 0.0, 1.0) * alpha, alpha);
}
`;

/**
 * 15. Alpine Snowfall — 4-plane depth-of-field cinema snowfall with soft foreground bokeh flakes,
 * gentle alpine wind gusts, and moonlit winter mist.
 */
const FRAG_ALPINE_SNOW = `
${GLSL_COMMON}

float snowPlane(vec2 p, float t, float scale, float fallSpeed, float wind, float softness, float seed) {
  vec2 uv = p * scale;
  uv.y += t * fallSpeed;
  uv.x -= t * wind + sin(uv.y * 0.45 + t * 0.65 + seed) * 0.42;

  vec2 id = floor(uv);
  vec2 gv = fract(uv) - 0.5;
  float acc = 0.0;

  for (int j = -1; j <= 1; j++) {
    for (int i = -1; i <= 1; i++) {
      vec2 nb = vec2(float(i), float(j));
      vec2 cid = id + nb;
      vec2 h = hash22(cid + seed);
      if (h.x < 0.62) continue;
      vec2 pos = nb + (h - 0.5) * 0.72 + vec2(sin(t * (0.9 + h.y) + h.x * 20.0) * 0.12, 0.0);
      float d = length(gv - pos);
      float r = 0.065 + fract(h.x * 13.3) * 0.085;
      float flake = smoothstep(r + softness, max(0.001, r - softness * 0.5), d);
      float shimmer = 0.65 + 0.35 * sin(t * 2.2 + h.y * 35.0);
      acc += flake * shimmer * (0.45 + 0.55 * fract(h.y * 7.1));
    }
  }
  return acc;
}

void main() {
  vec2 uv = v_uv;
  vec2 p = aspectUv(uv);
  float t = u_time * (0.58 + u_energy * 0.25);
  vec2 ptr = (u_pointer - 0.5) * 0.12;

  // Soft moonlit winter alpine twilight glow at upper edge
  float topMist = exp(-pow((1.0 - uv.y) * 2.1, 2.0)) * 0.32;
  float windGust = 0.28 + 0.14 * sin(t * 0.35);

  // 4 optical focal planes: far fine powder -> mid crisp flakes -> near large soft-bokeh flakes
  float sFar  = snowPlane(p + ptr * 0.2, t, 18.0, 0.65, windGust * 0.6, 0.035, 1.1) * 0.42;
  float sMid1 = snowPlane(p + ptr * 0.5, t, 11.0, 1.05, windGust * 0.9, 0.045, 4.7) * 0.72;
  float sMid2 = snowPlane(p + ptr * 0.8, t,  6.5, 1.45, windGust * 1.2, 0.065, 9.3) * 0.88;
  float sNear = snowPlane(p + ptr * 1.3, t,  3.2, 1.95, windGust * 1.5, 0.140, 15.8) * 0.62;

  float snow = clamp(sFar + sMid1 + sMid2 + sNear, 0.0, 1.35);

  // Dark: deep Nordic midnight indigo mist + luminous ice-white & glacier-blue snowflakes
  vec3 dMist = vec3(0.09, 0.17, 0.30) * topMist;
  vec3 dSnow = mix(vec3(0.76, 0.89, 1.00), vec3(0.98, 0.99, 1.00), clamp(sMid1 + sMid2, 0.0, 1.0));
  vec3 darkCol = dMist + dSnow * snow;

  // Light: crisp frosted winter sky tint + cool periwinkle-silver snow crystals clearly visible on white!
  vec3 lMist = vec3(0.74, 0.84, 0.95);
  vec3 lSnow = mix(vec3(0.32, 0.52, 0.78), vec3(0.18, 0.42, 0.72), clamp(sMid1 + sMid2, 0.0, 1.0));
  vec3 lightCol = mix(lMist, lSnow, clamp(snow * 0.85, 0.0, 1.0));

  vec3 col = mix(lightCol, darkCol, u_dark);
  float grain = (ign(gl_FragCoord.xy + fract(u_time) * 11.0) - 0.5) * 0.015;
  col += grain;

  float alpha = clamp(topMist * mix(0.45, 0.55, u_dark) + snow * mix(0.55, 0.88, u_dark), 0.0, 0.88);
  gl_FragColor = vec4(clamp(col, 0.0, 1.0) * alpha, alpha);
}
`;

/**
 * 16. Autumn Drift — Kyoto golden-hour sunlit canopy bokeh + 3D tumbling perspective autumn leaves
 * rendered analytically in GLSL with realistic foreshortening & focal-plane blur.
 */
const FRAG_AUTUMN_DRIFT = `
${GLSL_COMMON}

// Graceful pointed autumn leaf silhouette (tapered tip + delicate stem + 3D wind-roll foreshortening)
vec2 leafShape(vec2 p, float tilt, float size) {
  float scaleX = max(0.28, abs(cos(tilt)));
  vec2 q = vec2(p.x / scaleX, p.y) / max(0.001, size);
  // Subtle organic wind arch along the leaf spine
  q.x += q.y * q.y * 0.18;
  // Classic pointed ovate/maple-blade envelope: wide at base-mid, sharp tapered apex at +y
  float yNorm = clamp((q.y + 0.55) / 1.15, 0.0, 1.0);
  float halfWidth = sin(pow(yNorm, 0.72) * 3.14159) * 0.44;
  float edgeDist = abs(q.x) - halfWidth;
  float inY = smoothstep(-0.58, -0.50, q.y) * smoothstep(0.64, 0.56, q.y);
  float blade = smoothstep(0.045, -0.025, edgeDist) * inY;
  // Tiny delicate petiole stem at bottom
  float stem = smoothstep(0.025, 0.005, abs(q.x)) * smoothstep(-0.76, -0.70, q.y) * smoothstep(-0.48, -0.56, q.y);
  // Subtle backlit midrib vein highlight along center spine
  float vein = exp(-abs(q.x) * 18.0) * blade;
  return vec2(clamp(blade + stem * 0.85, 0.0, 1.0), vein);
}

vec4 autumnLayer(vec2 p, float t, float scale, float speed, float blur, float seed, float isDark) {
  vec2 uv = p * scale;
  uv.y += t * speed;
  uv.x -= t * speed * 0.65 + sin(uv.y * 0.35 + t * 0.5 + seed) * 0.55;

  vec2 id = floor(uv);
  vec2 gv = fract(uv) - 0.5;
  vec3 colAcc = vec3(0.0);
  float aAcc = 0.0;

  for (int j = -1; j <= 1; j++) {
    for (int i = -1; i <= 1; i++) {
      vec2 nb = vec2(float(i), float(j));
      vec2 cid = id + nb;
      vec2 h = hash22(cid + seed);
      if (h.x < 0.70) continue;

      float sway = sin(t * (1.1 + h.y * 0.7) + h.x * 25.0);
      vec2 pos = nb + (h - 0.5) * 0.65 + vec2(sway * 0.18, cos(t * 0.9 + h.y * 15.0) * 0.08);
      vec2 lp = gv - pos;
      float rotAng = t * (0.45 + h.y * 0.55) * (h.x > 0.85 ? 1.0 : -1.0) + h.x * 12.0;
      lp = rot2(rotAng) * lp;

      float tilt = t * (1.2 + h.y * 0.9) + h.x * 20.0;
      float sz = 0.22 + fract(h.x * 9.7) * 0.15;
      vec2 lv = leafShape(lp, tilt, sz);
      float m = lv.x;
      float vein = lv.y;
      // Soft optical depth-of-field bokeh halo on foreground/far planes
      if (blur > 0.01) {
        m = clamp(m * (1.0 - blur * 0.45) + exp(-length(lp) / (sz * 0.62)) * blur * 0.42, 0.0, 1.0);
      }

      // Rich Kyoto autumn palette: sunlit ginkgo gold -> warm maple amber -> deep crimson
      float tone = fract(h.y * 5.7);
      vec3 cGold    = mix(vec3(0.88, 0.58, 0.10), vec3(0.98, 0.78, 0.30), isDark);
      vec3 cAmber   = mix(vec3(0.84, 0.40, 0.12), vec3(0.96, 0.52, 0.20), isDark);
      vec3 cCrimson = mix(vec3(0.74, 0.22, 0.20), vec3(0.92, 0.34, 0.28), isDark);
      vec3 leafCol = tone < 0.42 ? cGold : (tone < 0.76 ? cAmber : cCrimson);
      // Warm golden-hour rim & midrib translucency
      leafCol += vec3(0.24, 0.16, 0.05) * (vein * 0.6 + abs(sin(tilt)) * 0.45);

      colAcc += leafCol * m;
      aAcc = clamp(aAcc + m * 0.88, 0.0, 1.0);
    }
  }
  return vec4(colAcc, aAcc);
}

void main() {
  vec2 uv = v_uv;
  vec2 p = aspectUv(uv);
  float t = u_time * (0.48 + u_energy * 0.20);
  vec2 ptr = (u_pointer - 0.5) * 0.10;

  // Golden-hour sunlit autumn canopy warmth softly illuminating upper-left sky
  float sunGlow = exp(-length((p - vec2(-0.38, 0.32)) * vec2(0.85, 1.15)) * 1.85);
  vec3 sunCol = mix(vec3(0.98, 0.80, 0.54), vec3(0.56, 0.32, 0.14), u_dark);

  // 3 parallax depth planes of tumbling autumn leaves
  vec4 lFar  = autumnLayer(p + ptr * 0.3, t, 6.2, 0.42, 0.20, 2.1, u_dark);
  vec4 lMid  = autumnLayer(p + ptr * 0.6, t, 3.8, 0.68, 0.00, 6.9, u_dark);
  vec4 lNear = autumnLayer(p + ptr * 1.1, t, 2.2, 0.96, 0.55, 13.4, u_dark);

  vec3 col = sunCol * sunGlow * mix(0.45, 0.52, u_dark);
  col = mix(col, lFar.rgb / max(0.001, lFar.a), lFar.a * 0.55);
  col = mix(col, lMid.rgb / max(0.001, lMid.a), lMid.a * 0.85);
  col = mix(col, lNear.rgb / max(0.001, lNear.a), lNear.a * 0.55);

  float grain = (ign(gl_FragCoord.xy + fract(u_time) * 17.0) - 0.5) * 0.016;
  col += grain;

  float leafAlpha = clamp(lFar.a * 0.42 + lMid.a * 0.78 + lNear.a * 0.48, 0.0, 1.0);
  float alpha = clamp(sunGlow * mix(0.28, 0.38, u_dark) + leafAlpha * mix(0.66, 0.84, u_dark), 0.0, 0.86);
  gl_FragColor = vec4(clamp(col, 0.0, 1.0) * alpha, alpha);
}
`;



const FRAG_CHRONO_HALO = `${GLSL_COMMON}
void main() {
  vec2 p = aspectUv(v_uv);
  float t = u_time * 0.45;
  float r = length(p - vec2(0.18, -0.10));
  float ring = exp(-abs(r - (0.32 + sin(t) * 0.015)) * 28.0);
  float halo = exp(-r * 2.4) * 0.45;
  vec3 bg = mix(vec3(0.96, 0.97, 0.99), vec3(0.05, 0.07, 0.11), u_dark);
  vec3 acc = mix(vec3(0.22, 0.48, 0.92), vec3(0.38, 0.68, 1.0), u_dark);
  vec3 col = bg + acc * (ring * 0.72 + halo * 0.35);
  gl_FragColor = vec4(clamp(col, 0.0, 1.0), 1.0);
}`;

const FRAG_ATELIER_GRID = `${GLSL_COMMON}
void main() {
  vec2 p = aspectUv(v_uv);
  float t = u_time * 0.35;
  vec2 g = abs(fract(p * 10.0) - 0.5);
  float line = smoothstep(0.47, 0.50, max(g.x, g.y));
  float pulse = exp(-length(p - vec2(sin(t) * 0.25, cos(t * 0.7) * 0.18)) * 5.0);
  vec3 bg = mix(vec3(0.97, 0.97, 0.98), vec3(0.07, 0.08, 0.10), u_dark);
  vec3 ink = mix(vec3(0.76, 0.79, 0.84), vec3(0.24, 0.29, 0.36), u_dark);
  vec3 acc = mix(vec3(0.08, 0.55, 0.50), vec3(0.20, 0.82, 0.74), u_dark);
  vec3 col = mix(bg, ink, line * 0.45) + acc * pulse * 0.28;
  gl_FragColor = vec4(clamp(col, 0.0, 1.0), 1.0);
}`;

const FRAG_MATRIX_RAIN = `${GLSL_COMMON}
void main() {
  vec2 uv = v_uv;
  float cols = 38.0;
  float colId = floor(uv.x * cols);
  float speed = 0.25 + hash12(vec2(colId, 1.0)) * 0.45;
  float offset = hash12(vec2(colId, 7.0));
  float y = fract(uv.y + u_time * speed + offset);
  float trail = smoothstep(0.0, 0.42, 1.0 - y) * step(0.18, fract(uv.x * cols));
  float head = exp(-abs(y - 0.04) * 55.0);
  vec3 bg = mix(vec3(0.94, 0.98, 0.96), vec3(0.02, 0.05, 0.04), u_dark);
  vec3 gCol = mix(vec3(0.05, 0.52, 0.32), vec3(0.16, 0.92, 0.48), u_dark);
  vec3 col = bg + gCol * (trail * 0.35 + head * 0.9);
  gl_FragColor = vec4(clamp(col, 0.0, 1.0), 1.0);
}`;

export const ALL_26_FRAGMENT_SHADERS: Record<string, string> = {
  "shader-silk-mesh": FRAG_SILK_MESH,
  "shader-borealis-veil": FRAG_BOREALIS_VEIL,
  "shader-abyss-caustics": FRAG_ABYSS_CAUSTICS,
  "shader-cosmic-nebula": FRAG_COSMIC_NEBULA,
  "shader-sunset-clouds": FRAG_SUNSET_CLOUDS,
  "shader-molten-gold": FRAG_MOLTEN_GOLD,
  "shader-rain-bokeh": FRAG_RAIN_BOKEH,
  "shader-darkroom-aura": FRAG_DARKROOM_AURA,
  "shader-ink-mist": FRAG_INK_MIST,
  "shader-event-horizon": FRAG_EVENT_HORIZON,
  "shader-solar-corona": FRAG_SOLAR_CORONA,
  "shader-chromatic-prism": FRAG_CHROMATIC_PRISM,
  "shader-glacier-recon": FRAG_3D_GLACIER_RECON,
  "shader-window-rain": FRAG_WINDOW_RAIN,
  "shader-alpine-snow": FRAG_ALPINE_SNOW,
  "shader-autumn-drift": FRAG_AUTUMN_DRIFT,
  "shader-hellfire-rider": FRAG_3D_HELLFIRE_RIDER,
  "shader-cyber-megacity": FRAG_3D_CYBER_MEGACITY,
  "shader-quantum-wormhole": FRAG_3D_QUANTUM_WORMHOLE,
  "shader-tron-horizon": FRAG_3D_TRON_HORIZON,
  "shader-golden-ocean": FRAG_3D_GOLDEN_OCEAN,
  "shader-alpine-cathedral": FRAG_3D_ALPINE_CATHEDRAL,
  "shader-abyssal-trench": FRAG_3D_ABYSSAL_TRENCH,
  "chrono-halo": FRAG_CHRONO_HALO,
  "atelier-grid": FRAG_ATELIER_GRID,
  "matrix": FRAG_MATRIX_RAIN
};
