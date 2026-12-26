/**
 * True-3D Raymarched Cinema WebGL GLSL Shaders (AAA Sci-Fi & Nature Worlds)
 *
 * Visually verified in Chromium WebGL across both Dark & Light polarities:
 * 1. Glacier Recon   — True 3D chase-cam icy canyon + articulated 6-wheel cyber rover + 3D LiDAR sphere scan
 * 2. Hellfire Rider  — Ghost Rider VFX charred obsidian skull + roaring volumetric blackbody hellfire + blazing chain
 * 3. Cyber Megacity  — Blade Runner 2049 cell-exact 3D skyscraper canyon + volumetric searchlights + spinner traffic
 * 4. Quantum Wormhole— Interstellar curved relativistic spacetime vortex + high-energy light ribbons
 * 5. Tron Horizon    — Tron: Legacy infinite reflective grid + floating monolith + floor mirror reflection
 * 6. Golden Ocean    — Seascape 3D multi-octave wave normals + Fresnel reflections + glittering sunset path
 * 7. Alpine Cathedral— High-altitude 3D Himalayan snow peaks piercing a rolling sea of clouds
 * 8. Abyssal Trench  — 3D volumetric underwater Tyndall light shafts + bioluminescent deep-sea plankton
 */

export const GLSL_3D_COMMON = `
precision highp float;

varying vec2 v_uv;
uniform vec2 u_resolution;
uniform float u_time;
uniform float u_dark;
uniform float u_energy;
uniform vec2 u_pointer;

mat2 rot2(float a) {
  float s = sin(a);
  float c = cos(a);
  return mat2(c, -s, s, c);
}

float hash12(vec2 p) {
  vec3 p3 = fract(vec3(p.xyx) * 0.1031);
  p3 += dot(p3, p3.yzx + 33.33);
  return fract((p3.x + p3.y) * p3.z);
}

float hash13(vec3 p3) {
  p3 = fract(p3 * 0.1031);
  p3 += dot(p3, p3.zyx + 31.32);
  return fract((p3.x + p3.y) * p3.z);
}

vec2 hash22(vec2 p) {
  vec3 p3 = fract(vec3(p.xyx) * vec3(0.1031, 0.1030, 0.0973));
  p3 += dot(p3, p3.yzx + 33.33);
  return fract((p3.xx + p3.yz) * p3.zy);
}

float vnoise2(vec2 p) {
  vec2 i = floor(p);
  vec2 f = fract(p);
  f = f * f * (3.0 - 2.0 * f);
  return mix(
    mix(hash12(i + vec2(0.0, 0.0)), hash12(i + vec2(1.0, 0.0)), f.x),
    mix(hash12(i + vec2(0.0, 1.0)), hash12(i + vec2(1.0, 1.0)), f.x),
    f.y
  );
}

float vnoise3(vec3 p) {
  vec3 i = floor(p);
  vec3 f = fract(p);
  f = f * f * (3.0 - 2.0 * f);
  return mix(
    mix(
      mix(hash13(i + vec3(0.0, 0.0, 0.0)), hash13(i + vec3(1.0, 0.0, 0.0)), f.x),
      mix(hash13(i + vec3(0.0, 1.0, 0.0)), hash13(i + vec3(1.0, 1.0, 0.0)), f.x),
      f.y
    ),
    mix(
      mix(hash13(i + vec3(0.0, 0.0, 1.0)), hash13(i + vec3(1.0, 0.0, 1.0)), f.x),
      mix(hash13(i + vec3(0.0, 1.0, 1.0)), hash13(i + vec3(1.0, 1.0, 1.0)), f.x),
      f.y
    ),
    f.z
  );
}

float fbm2(vec2 p) {
  float s = 0.0;
  float a = 0.5;
  mat2 m = mat2(0.80, 0.60, -0.60, 0.80);
  for (int i = 0; i < 4; i++) {
    s += a * vnoise2(p);
    p = m * p * 2.04 + vec2(1.7, 9.2);
    a *= 0.5;
  }
  return s;
}

float fbm3d(vec3 p) {
  float s = 0.0;
  float a = 0.5;
  for (int i = 0; i < 4; i++) {
    s += a * vnoise3(p);
    p = p * 2.03 + vec3(3.1, 1.7, 5.3);
    a *= 0.5;
  }
  return s;
}

float smin(float a, float b, float k) {
  float h = clamp(0.5 + 0.5 * (b - a) / k, 0.0, 1.0);
  return mix(b, a, h) - k * h * (1.0 - h);
}

float sdBox3(vec3 p, vec3 b) {
  vec3 q = abs(p) - b;
  return length(max(q, 0.0)) + min(max(q.x, max(q.y, q.z)), 0.0);
}

float sdRoundBox3(vec3 p, vec3 b, float r) {
  vec3 q = abs(p) - b + r;
  return length(max(q, 0.0)) + min(max(q.x, max(q.y, q.z)), 0.0) - r;
}

float ign(vec2 fragCoord) {
  vec3 magic = vec3(0.06711056, 0.00583715, 52.9829189);
  return fract(magic.z * fract(dot(fragCoord, magic.xy)));
}

vec2 aspectUv(vec2 uv) {
  vec2 p = uv - 0.5;
  p.x *= u_resolution.x / max(1.0, u_resolution.y);
  return p;
}

vec3 acesFilm(vec3 x) {
  const float a = 2.51;
  const float b = 0.03;
  const float c = 2.43;
  const float d = 0.59;
  const float e = 0.14;
  return clamp((x * (a * x + b)) / (x * (c * x + d) + e), 0.0, 1.0);
}
`;

/**
 * 1. TRUE-3D GLACIER RECON (冰原行者 2.0 · 明亮极地冰晶大片：Simplex 棱面冰川峡谷 + 六轮装甲探测车 + 全息 LiDAR 扫描 + 极光与冰巨星)
 */
export const FRAG_3D_GLACIER_RECON = `
${GLSL_3D_COMMON}

// Exact piecewise-linear simplex barycentric noise -> razor-sharp flat triangular crystal facets!
float triNoise(vec2 p) {
  const float F2 = 0.36602540378; // 0.5*(sqrt(3)-1)
  const float G2 = 0.21132486540; // (3-sqrt(3))/6
  float s = (p.x + p.y) * F2;
  vec2 i = floor(p + s);
  float t = (i.x + i.y) * G2;
  vec2 x0 = p - (i - t);
  float m = step(x0.y, x0.x);
  vec2 i1 = vec2(m, 1.0 - m);
  vec2 x1 = x0 - i1 + G2;
  vec2 x2 = x0 - 1.0 + 2.0 * G2;
  vec3 w = vec3(0.0, 0.0, 0.0);
  w.x = max(0.5 - dot(x0, x0), 0.0);
  w.y = max(0.5 - dot(x1, x1), 0.0);
  w.z = max(0.5 - dot(x2, x2), 0.0);
  // Linear weight blend normalized -> piecewise linear barycentric interpolation on simplex triangles
  vec3 h = vec3(hash12(i), hash12(i + i1), hash12(i + 1.0));
  vec3 wn = w / max(w.x + w.y + w.z, 1e-5);
  return dot(h, wn);
}

float crystalOct(vec2 p) {
  return 1.0 - abs(triNoise(p) * 2.0 - 1.0);
}

vec2 voronoiFacet(vec2 x) {
  vec2 n = floor(x);
  vec2 f = fract(x);
  vec2 mg = vec2(0.0);
  vec2 mr = vec2(0.0);
  float md = 8.0;
  for (int j = -1; j <= 1; j++) {
    for (int i = -1; i <= 1; i++) {
      vec2 g = vec2(float(i), float(j));
      vec2 o = hash22(n + g);
      vec2 r = g + (0.15 + 0.7 * o) - f;
      float d = dot(r, r);
      if (d < md) { md = d; mg = g; mr = r; }
    }
  }
  float edgeD = 8.0;
  for (int j = -1; j <= 1; j++) {
    for (int i = -1; i <= 1; i++) {
      vec2 g = mg + vec2(float(i), float(j));
      vec2 o = hash22(n + g);
      vec2 r = g + (0.15 + 0.7 * o) - f;
      if (dot(r - mr, r - mr) > 0.00001) {
        float d = dot(0.5 * (mr + r), normalize(r - mr));
        edgeD = min(edgeD, d);
      }
    }
  }
  return vec2(hash12(n + mg), edgeD);
}

float roadCenterX(float z) {
  return sin(z * 0.032) * 5.0 + sin(z * 0.085 + 1.3) * 1.3;
}

float iceTerrainH(vec2 xz) {
  float dx = abs(xz.x - roadCenterX(xz.y));
  float corridor = smoothstep(20.0, 68.0, dx);

  mat2 r1m = mat2(0.80, -0.60, 0.60, 0.80);
  mat2 r2m = mat2(0.60, 0.80, -0.80, 0.60);
  float c1 = crystalOct(xz * 0.030);
  float c2 = crystalOct(r1m * xz * 0.068 + vec2(3.7, 1.2));
  float c3 = crystalOct(r2m * xz * 0.14 + vec2(8.1, 5.4));
  float ridge = pow(c1, 1.35) * 30.0 + pow(c2, 1.4) * 9.5 + pow(c3, 1.3) * 2.2;

  // Far horizon peaks far ahead down the valley
  float duneM = smoothstep(45.0, 140.0, xz.y) * (1.0 - corridor * 0.85);
  float dunes = duneM * (0.8 + 2.6 * crystalOct(xz * vec2(0.016, 0.02) + vec2(1.7, 4.2)));
  float farM = smoothstep(170.0, 320.0, xz.y);
  float farPeak = pow(crystalOct(xz * vec2(0.011, 0.013) + vec2(2.3, 0.0)), 1.3);
  float farH = farM * (10.0 + farPeak * 36.0);

  float floorH = (vnoise2(xz * vec2(0.6, 0.4)) - 0.5) * 0.04;
  return floorH + corridor * ridge + dunes + farH;
}

vec2 sdRover3D(vec3 p) {
  vec3 s = vec3(abs(p.x), p.y, p.z);
  float best = 1e5;
  float id = 1.0;

  vec3 hp = p - vec3(0.0, 0.66, 0.02);
  float hull = sdRoundBox3(hp, vec3(0.78, 0.19, 1.36), 0.05);
  hull = max(hull, dot(hp - vec3(0.0, -0.06, 1.26), normalize(vec3(0.0, 0.62, 0.78))));
  hull = max(hull, dot(hp - vec3(0.0, 0.08, -1.28), normalize(vec3(0.0, 0.66, -0.75))));
  best = hull; id = 1.0;

  float skid = sdRoundBox3(p - vec3(0.0, 0.46, 0.05), vec3(0.70, 0.07, 1.18), 0.03);
  if (skid < best) { best = skid; id = 2.0; }

  for (int i = -1; i <= 1; i++) {
    float wz = float(i) * 0.94;
    vec3 fp = s - vec3(0.80, 0.83, wz);
    // Curved fender lip following wheel arch radius (~0.47)
    float rW = length(vec2(fp.y * 1.05, fp.z));
    float fl = max(abs(rW - 0.47) - 0.035, abs(fp.x - 0.04) - 0.165);
    fl = max(fl, -fp.y + 0.0);
    fl = max(fl, abs(fp.z) - 0.48);
    if (fl < best) { best = fl; id = 1.0; }
  }

  vec3 cp = p - vec3(0.0, 0.98, -0.18);
  cp.z += cp.y * 0.45;
  float cab = sdRoundBox3(cp, vec3(0.60, 0.21, 0.72), 0.04);
  cab = max(cab, abs(cp.x) - (0.61 - max(0.0, cp.y + 0.18) * 0.38));
  cab = max(cab, dot(cp - vec3(0.0, 0.08, 0.62), normalize(vec3(0.0, 0.72, 0.69))));
  cab = max(cab, dot(cp - vec3(0.0, 0.08, -0.62), normalize(vec3(0.0, 0.78, -0.62))));
  if (cab < best) { best = cab; id = 1.0; }

  vec3 gp = cp - vec3(0.0, 0.045, 0.03);
  float glass = sdRoundBox3(gp, vec3(0.615, 0.14, 0.56), 0.035);
  glass = max(glass, abs(gp.x) - (0.63 - max(0.0, gp.y + 0.14) * 0.42));
  if (glass < best) { best = glass; id = 5.0; }

  float wing = sdRoundBox3(p - vec3(0.0, 1.02, -1.26), vec3(0.70, 0.03, 0.14), 0.015);
  float wingLeg = sdBox3(s - vec3(0.52, 0.96, -1.24), vec3(0.025, 0.06, 0.05));
  if (min(wing, wingLeg) < best) { best = min(wing, wingLeg); id = 1.0; }

  float stripe = sdBox3(p - vec3(0.0, 0.78, 0.0), vec3(0.785, 0.018, 1.18));
  float rail = sdBox3(s - vec3(0.34, 1.205, -0.22), vec3(0.014, 0.012, 0.34));
  if (stripe < best) { best = stripe; id = 7.0; }
  if (rail < best) { best = rail; id = 2.0; }

  float tireD = 1e5;
  float hubD = 1e5;
  for (int i = -1; i <= 1; i++) {
    float wz = float(i) * 0.94;
    vec3 wp = s - vec3(0.84, 0.40, wz);
    vec2 cp2 = vec2(length(wp.yz) - 0.40, abs(wp.x) - 0.135);
    float tire = min(max(cp2.x, cp2.y), 0.0) + length(max(cp2, 0.0)) - 0.025;
    tireD = min(tireD, tire);

    vec2 rp = vec2(abs(length(wp.yz) - 0.25) - 0.018, abs(wp.x - 0.14) - 0.012);
    hubD = min(hubD, min(max(rp.x, rp.y), 0.0) + length(max(rp, 0.0)));
  }
  if (tireD < best) { best = tireD; id = 2.0; }
  if (hubD < best) { best = hubD; id = 6.0; }

  float capD = 1e5;
  for (int i = -1; i <= 1; i++) {
    vec3 wp = s - vec3(0.84, 0.40, float(i) * 0.94);
    capD = min(capD, max(length(wp.yz) - 0.215, abs(wp.x - 0.14) - 0.008));
  }
  if (capD < best) { best = capD; id = 2.0; }

  float mast = sdBox3(p - vec3(0.0, 1.21, 0.38), vec3(0.04, 0.05, 0.04));
  vec3 lp = p - vec3(0.0, 1.31, 0.38);
  float puck = sdRoundBox3(lp, vec3(0.115, 0.065, 0.115), 0.03);
  if (min(mast, puck) < best) { best = min(mast, puck); id = 1.0; }
  if (lp.y > -0.018 && lp.y < 0.022 && puck < best + 0.004) { best = puck; id = 3.0; }

  float tail = sdRoundBox3(p - vec3(0.0, 0.74, -1.355), vec3(0.62, 0.028, 0.025), 0.01);
  if (tail < best) { best = tail; id = 4.0; }
  float head = sdRoundBox3(s - vec3(0.48, 0.64, 1.335), vec3(0.19, 0.035, 0.04), 0.012);
  if (head < best) { best = head; id = 8.0; }

  return vec2(best, id);
}

vec2 mapScene(vec3 pos, vec3 roverPos, float roverYaw, float roverPitch) {
  float h = iceTerrainH(pos.xz);
  float dTerr = (pos.y - h) * 0.42;
  vec3 toR = pos - roverPos;
  float dRover = 1e4;
  float partId = 0.0;
  if (dot(toR, toR) < 11.0) {
    vec3 lp = toR;
    lp.xz = rot2(-roverYaw) * lp.xz;
    lp.yz = rot2(roverPitch) * lp.yz;
    vec2 r = sdRover3D(lp);
    dRover = r.x;
    partId = r.y;
  }
  return dRover < dTerr ? vec2(dRover, 10.0 + partId) : vec2(dTerr, 1.0);
}

vec3 terrainNormal(vec2 xz, float t) {
  float e = clamp(t * 0.0015, 0.02, 0.08);
  float hL = iceTerrainH(xz - vec2(e, 0.0));
  float hR = iceTerrainH(xz + vec2(e, 0.0));
  float hD = iceTerrainH(xz - vec2(0.0, e));
  float hU = iceTerrainH(xz + vec2(0.0, e));
  return normalize(vec3(hL - hR, 2.0 * e, hD - hU));
}

void main() {
  float aspect = u_resolution.x / max(1.0, u_resolution.y);
  vec2 p = (v_uv - 0.5) * vec2(aspect, 1.0);
  float portrait = clamp((1.30 - aspect) / 0.85, 0.0, 1.0);

  float speed = 2.8 + u_energy * 1.0;
  float travelZ = u_time * speed;

  float roverZ = travelZ + 18.0;
  float roverX = roadCenterX(roverZ);
  float roverY = iceTerrainH(vec2(roverX, roverZ));
  float aheadX = roadCenterX(roverZ + 1.8);
  float aheadY = iceTerrainH(vec2(aheadX, roverZ + 1.8));
  vec3 roverPos = vec3(roverX, roverY, roverZ);
  float roverYaw = atan(aheadX - roverX, 1.8);
  float roverPitch = -atan(aheadY - roverY, 1.8) * 0.6;

  // Camera strictly above road corridor, analytic exact 2-axis aim at rover
  vec2 ptr = (u_pointer - 0.5) * 0.06;
  float camBack = mix(8.2, 12.2, portrait);
  float camSide = mix(-7.8, 0.0, portrait);
  vec3 ro = vec3(
    roverX + camSide + ptr.x * 2.0,
    roverY + mix(2.45, 3.1, portrait) + ptr.y * 1.5,
    roverZ - camBack
  );
  float targetU = mix(0.31, 0.50, portrait);
  float targetV = mix(0.21, 0.20, portrait);
  float focal = mix(1.30, 1.42, portrait);

  vec3 vRover = normalize(roverPos + vec3(0.0, 0.70, 0.0) - ro);
  // Start from rover direction, rotate in azimuth/elevation to place rover at target UV
  vec3 fw = vRover;
  {
    vec3 rt0 = normalize(cross(fw, vec3(0.0, 1.0, 0.0)));
    vec3 up0 = cross(rt0, fw);
    float z0 = dot(vRover, fw);
    float curU = 0.5 + (dot(vRover, rt0) / z0) * focal / aspect;
    float curV = 0.5 + (dot(vRover, up0) / z0) * focal;
    // Rotate around Y (azimuth) and local right axis (elevation)
    float yawAng = atan((targetU - curU) * aspect / focal, 1.0);
    fw = normalize(vec3(fw.x * cos(yawAng) + fw.z * sin(yawAng), fw.y, -fw.x * sin(yawAng) + fw.z * cos(yawAng)));
    vec3 rt1 = normalize(cross(fw, vec3(0.0, 1.0, 0.0)));
    float pitchAng = -atan((targetV - curV) / focal, 1.0);
    // Pitch up/down around rt1: y increases => target lower means pitch down (pitchAng negative? check: if curV > targetV, rover too high, pitch camera up => up increases curV)
    float pAng = atan((curV - targetV) / focal, 1.0);
    float cp = cos(pAng), sp = sin(pAng);
    vec3 up1 = cross(rt1, fw);
    fw = normalize(fw * cp + up1 * sp);
  }
  vec3 rt = normalize(cross(fw, vec3(0.0, 1.0, 0.0)));
  vec3 up = cross(rt, fw);
  vec3 rd = normalize(fw * focal + rt * p.x + up * p.y);

  // Sun placed in upper sky ahead-left so it's visible in the valley opening
  vec3 sunDir = normalize(mix(vec3(0.05, 0.28, 0.96), vec3(0.02, 0.36, 0.93), portrait));
  float sunAmt = max(dot(rd, sunDir), 0.0);

  // Sky: luminous azure day vs vivid polar blue-hour (not dark!)
  vec3 skyTopL = vec3(0.03, 0.30, 0.74);
  vec3 skyHorL = vec3(0.52, 0.80, 0.98);
  vec3 skyTopD = vec3(0.03, 0.14, 0.38);
  vec3 skyHorD = vec3(0.17, 0.46, 0.76);
  float skyT = clamp(rd.y * 2.6, 0.0, 1.0);
  vec3 skyL = mix(skyHorL, skyTopL, pow(skyT, 0.70));
  vec3 skyD = mix(skyHorD, skyTopD, pow(skyT, 0.68));
  vec3 skyCol = mix(skyL, skyD, u_dark);

  skyCol += mix(vec3(1.0, 0.95, 0.82), vec3(1.0, 0.88, 0.68), u_dark) * (
    smoothstep(0.99972, 0.99986, sunAmt) * 1.35 + pow(sunAmt, 140.0) * 0.32 + pow(sunAmt, 18.0) * 0.18 + pow(sunAmt, 4.0) * 0.07
  );

  // Wispy high cirrus
  if (rd.y > 0.01) {
    vec2 cp = rd.xz / (rd.y + 0.22);
    float cl = fbm2(cp * vec2(1.2, 4.5) + vec2(u_time * 0.01, 0.0));
    float cloud = smoothstep(0.56, 0.85, cl) * smoothstep(0.01, 0.18, rd.y);
    skyCol = mix(skyCol, mix(vec3(1.0), vec3(0.72, 0.90, 1.0), u_dark), cloud * 0.48);
  }

  // Aurora curtains sweeping across upper sky
  if (rd.y > 0.02) {
    vec2 au = rd.xz / (rd.y + 0.48);
    float w = fbm2(au * vec2(0.85, 1.8) + vec2(u_time * 0.04, u_time * 0.02)) * 2.2;
    float b1 = exp(-pow((au.y - 0.82 + w * 0.22 - sin(au.x * 1.5 + u_time * 0.15) * 0.18) * 5.6, 2.0));
    float b2 = exp(-pow((au.y - 1.26 + w * 0.20 + sin(au.x * 1.1 - u_time * 0.12) * 0.20) * 6.8, 2.0));
    float rays = pow(0.5 + 0.5 * sin(au.x * 56.0 + w * 7.0), 2.0) * 0.6 + 0.4;
    vec3 aurCol = mix(vec3(0.06, 0.88, 0.62), vec3(0.36, 0.44, 0.98), clamp(au.y - 0.65, 0.0, 1.0));
    skyCol += aurCol * (b1 + b2 * 0.65) * rays * smoothstep(0.02, 0.24, rd.y) * mix(0.32, 0.95, u_dark);
  }

  // Ringed ice giant
  vec3 moonDir = normalize(mix(vec3(0.16, 0.20, 0.96), vec3(0.24, 0.28, 0.93), portrait));
  if (dot(rd, moonDir) > 0.955) {
    vec3 mRt = normalize(cross(moonDir, vec3(0.0, 1.0, 0.0)));
    vec3 mUp = cross(mRt, moonDir);
    vec2 mLocal = vec2(dot(rd, mRt), dot(rd, mUp));
    float mr = length(mLocal);
    float mDisc = smoothstep(0.046, 0.0435, mr);
    float bands = 0.5 + 0.5 * sin(mLocal.y * 230.0 + sin(mLocal.x * 60.0) * 0.8);
    float lit = clamp(0.68 - mLocal.x * 11.0 + mLocal.y * 4.0, 0.20, 1.0);
    vec2 rp = rot2(-0.32) * mLocal;
    float ringR = length(vec2(rp.x, rp.y * 4.5));
    float ringBand = exp(-abs(ringR - 0.078) * 170.0) * 0.75 + exp(-abs(ringR - 0.095) * 200.0) * 0.45;
    float ringFront = max(step(0.0, rp.y), 1.0 - mDisc);
    vec3 lMoon = mix(vec3(0.20, 0.54, 0.90), vec3(0.96, 0.99, 1.0), bands) * lit;
    vec3 dMoon = mix(vec3(0.38, 0.72, 1.0), vec3(0.96, 0.99, 1.0), bands) * lit;
    skyCol = mix(skyCol, mix(lMoon, dMoon, u_dark), mDisc * 0.96);
    skyCol += mix(vec3(0.38, 0.72, 0.98), vec3(0.70, 0.94, 1.0), u_dark) * ringBand * ringFront * 0.7;
  }

  // Raymarch
  float t = 0.5;
  float maxT = 320.0;
  float hitId = 0.0;
  for (int i = 0; i < 116; i++) {
    vec3 pos = ro + rd * t;
    vec2 dm = mapScene(pos, roverPos, roverYaw, roverPitch);
    float eps = 0.0025 + t * 0.00075;
    if (dm.x < eps) { hitId = dm.y; break; }
    t += clamp(dm.x * 0.76, 0.018 + t * 0.0028, 1.45);
    if (t > maxT) break;
  }

  float scanPhase = fract(u_time / 3.8 + 0.18);
  float scanRadius = 2.5 + scanPhase * 52.0;
  float scanFade = pow(1.0 - scanPhase, 1.2) * smoothstep(0.0, 0.03, scanPhase);
  vec3 scanCyan = mix(vec3(0.0, 0.42, 0.94), vec3(0.16, 0.92, 1.0), u_dark);
  vec3 col = skyCol;

  if (hitId > 9.5) {
    float pid = hitId - 10.0;
    vec3 lp = (ro + rd * t) - roverPos;
    lp.xz = rot2(-roverYaw) * lp.xz;
    lp.yz = rot2(roverPitch) * lp.yz;
    vec2 e = vec2(0.004, 0.0);
    vec3 nL = normalize(vec3(
      sdRover3D(lp + e.xyy).x - sdRover3D(lp - e.xyy).x,
      sdRover3D(lp + e.yxy).x - sdRover3D(lp - e.yxy).x,
      sdRover3D(lp + e.yyx).x - sdRover3D(lp - e.yyx).x
    ));
    vec3 n = nL;
    n.xz = rot2(roverYaw) * n.xz;
    n.yz = rot2(-roverPitch) * n.yz;
    float ndl = max(dot(n, sunDir), 0.0);
    float skyAmb = 0.45 + 0.55 * clamp(n.y * 0.5 + 0.5, 0.0, 1.0);
    float fres = pow(1.0 - max(dot(n, -rd), 0.0), 3.0);
    float spec = pow(max(dot(reflect(-sunDir, n), -rd), 0.0), 48.0);
    vec3 skyRefl = mix(vec3(0.72, 0.90, 1.0), vec3(0.24, 0.56, 0.90), u_dark);

    if (pid > 7.5) {
      col = vec3(1.0, 0.97, 0.86) * 1.9;
    } else if (pid > 6.5) {
      col = vec3(0.96, 0.32, 0.06) * (0.65 + 0.5 * ndl) + vec3(0.5, 0.2, 0.0) * spec;
    } else if (pid > 5.5) {
      col = mix(vec3(0.06, 0.60, 1.0), vec3(0.20, 0.95, 1.0), u_dark) * 1.2;
    } else if (pid > 4.5) {
      col = mix(vec3(0.03, 0.11, 0.22), vec3(0.05, 0.20, 0.34), u_dark) + skyRefl * (0.24 + fres * 0.7) + vec3(1.0) * spec * 0.85;
    } else if (pid > 3.5) {
      col = vec3(0.95, 0.06, 0.08) * 1.35;
    } else if (pid > 2.5) {
      col = vec3(0.12, 0.90, 1.0) * 1.6;
    } else if (pid > 1.5) {
      col = vec3(0.06, 0.08, 0.12) * (0.55 + 0.85 * ndl) + scanCyan * fres * 0.3;
    } else {
      // Deep arctic cobalt-blue metallic body -> crisp dark-blue contrast on snow!
      vec3 paint = mix(vec3(0.07, 0.26, 0.60), vec3(0.14, 0.46, 0.86), ndl);
      col = paint * (0.55 * skyAmb + 0.65 * ndl) + skyRefl * fres * 0.35 + vec3(1.0) * spec * 0.55;
      // Pearl white roof plate highlight + cyan LED strip
      col = mix(col, (mix(vec3(0.94,0.98,1.0), vec3(0.68,0.88,1.0), u_dark)), smoothstep(0.88, 0.96, n.y) * 0.8);
      float ledLine = exp(-abs(lp.y - 0.83) * 150.0) * smoothstep(0.78, 0.82, abs(lp.x));
      col += scanCyan * ledLine * 1.2;
    }
  } else if (hitId > 0.5) {
    vec3 hp = ro + rd * t;
    vec3 n = terrainNormal(hp.xz, t);
    float ndl = max(dot(n, sunDir), 0.0);
    float skyAmb = 0.35 + 0.65 * clamp(n.y, 0.0, 1.0);
    float fres = pow(1.0 - max(dot(n, -rd), 0.0), 4.0);
    float spec = pow(max(dot(reflect(-sunDir, n), -rd), 0.0), 72.0);
    float distRoad = abs(hp.x - roadCenterX(hp.z));

    vec2 vf = voronoiFacet(rot2(0.42) * hp.xz * 0.10);
    // Flat-shaded crystal facets: strong contrast between sapphire-blue shadow facets and snow-white sunlit facets!
    vec3 shadowL = mix(vec3(0.06, 0.32, 0.68), vec3(0.16, 0.52, 0.84), vf.x);
    vec3 litSnowL = vec3(0.97, 0.99, 1.0);
    vec3 iceL = mix(shadowL, litSnowL, smoothstep(0.34, 0.66, ndl));
    // Turquoise subsurface scattering on shaded steep faces
    iceL += vec3(0.02, 0.42, 0.52) * (1.0 - n.y) * 0.20;

    vec3 shadowD = mix(vec3(0.04, 0.14, 0.32), vec3(0.07, 0.26, 0.50), vf.x);
    vec3 litD = vec3(0.32, 0.64, 0.92);
    vec3 iceD = mix(shadowD, litD, smoothstep(0.28, 0.74, ndl));
    iceD += vec3(0.02, 0.40, 0.52) * (1.0 - n.y) * 0.18;

    vec3 iceCol = mix(iceL, iceD, u_dark);

    iceCol += mix(vec3(1.0, 0.97, 0.9), vec3(0.62, 0.92, 1.0), u_dark) * (spec * 0.42 + fres * 0.18);
    float sparkle = pow(hash12(floor(hp.xz * 26.0)), 36.0) * ndl * smoothstep(0.85, 0.98, n.y) * exp(-t * 0.02);
    iceCol += vec3(1.0) * sparkle * 0.8;

    vec3 toR = hp - (roverPos + vec3(0.0, 0.05, 0.0));
    toR.xz = rot2(-roverYaw) * toR.xz;
    float roverAO = exp(-(toR.x * toR.x / 1.9 + toR.z * toR.z / 3.6));
    iceCol *= (1.0 - roverAO * 0.65);

    vec2 tailP = (hp - roverPos).xz - vec2(0.0, -2.1);
    iceCol += vec3(1.0, 0.18, 0.22) * exp(-dot(tailP, tailP) * 1.2) * mix(0.22, 0.5, u_dark);
    vec2 headP = (hp - roverPos).xz - vec2(0.3, 3.6);
    iceCol += vec3(1.0, 0.95, 0.80) * exp(-dot(headP, headP) * 0.09) * mix(0.12, 0.42, u_dark);

    vec2 rel = hp.xz - roverPos.xz;
    float rDist = length(rel);
    float ringWave = exp(-abs(rDist - scanRadius) * 2.8) * scanFade;
    float ringHalo = exp(-abs(rDist - scanRadius) * 0.55) * scanFade * 0.25;
    float secondRing = exp(-abs(rDist - scanRadius * 0.84) * 4.0) * scanFade * 0.6;
    float ang = atan(rel.y, rel.x);
    float spokes = exp(-abs(fract(ang * 4.77 + 0.5) - 0.5) * 140.0) * smoothstep(scanRadius - 10.0, scanRadius, rDist) * step(rDist, scanRadius) * scanFade * 0.42;
    vec3 holoInk = mix(vec3(0.0, 0.28, 0.86), vec3(0.14, 0.92, 1.0), u_dark);
    float scanAmt = ringWave * 1.2 + ringHalo + secondRing + spokes;
    iceCol = mix(iceCol, holoInk, clamp(scanAmt * mix(0.88, 0.95, u_dark), 0.0, 0.95));

    vec3 hazeCol = mix(vec3(0.56, 0.80, 0.98), vec3(0.18, 0.44, 0.70), u_dark);
    float fog = 1.0 - exp(-max(0.0, t - 40.0) * 0.0058);
    col = mix(iceCol, hazeCol, clamp(fog, 0.0, 0.72));
  }

  // Diamond ice dust motes
  for (int k = 1; k <= 2; k++) {
    float fk = float(k);
    vec2 uvLayer = p * (7.0 + fk * 5.0) + vec2(fk * 13.7 - u_time * (0.22 + fk * 0.1), -u_time * 0.36);
    vec2 cell = floor(uvLayer);
    vec2 gv = fract(uvLayer) - 0.5;
    float h = hash12(cell + fk * 31.0);
    if (h > 0.93) {
      vec2 off = (hash22(cell + fk) - 0.5) * 0.5;
      float d = length(gv - off);
      float mote = exp(-d * d * 220.0) * (0.55 + 0.45 * sin(u_time * 3.0 + h * 40.0));
      col += mix(vec3(1.0, 0.98, 0.92), vec3(0.45, 0.95, 1.0), u_dark) * mote * 0.4;
    }
  }

  float vig = 1.0 - dot(p * 0.42, p * 0.42) * 0.18;
  col *= vig;
  col = acesFilm(col * 1.15);
  col += (ign(gl_FragCoord.xy + fract(u_time) * 17.0) - 0.5) * 0.01;
  gl_FragColor = vec4(clamp(col, 0.0, 1.0), 1.0);
}

`;

/**
 * 2. HELLFIRE RIDER (恶灵骑士 · 电影级 3D 灼黑骸骨 + 狂暴卷腾体积地狱烈焰 + 熔融锁链!)
 */
export const FRAG_3D_HELLFIRE_RIDER = `
${GLSL_3D_COMMON}

float sdHellSkull(vec3 p) {
  p.y -= sin(u_time * 1.6) * 0.03;
  p.xz = rot2(sin(u_time * 0.45) * 0.26) * p.xz;

  // Classic anatomical Ghost Rider skull: smooth dome cranium + sharp cheekbones + sculpted jaw
  vec3 cP = p - vec3(0.0, 0.24, -0.05);
  float cranium = (length(cP / vec3(0.84, 0.94, 0.96)) - 0.58) * 0.84;

  // Fierce overhanging brow ridge
  float brow = sdRoundBox3(p - vec3(0.0, 0.24, 0.36), vec3(0.32, 0.065, 0.14), 0.055);

  // Prominent flaring cheekbones (zygomatic arches)
  vec3 cheekP = vec3(abs(p.x) - 0.31, p.y - 0.01, p.z - 0.26);
  float cheeks = sdRoundBox3(cheekP, vec3(0.095, 0.095, 0.15), 0.065);

  // Sculpted upper maxilla + tapered lower jawbone (mandible)
  vec3 maxP = p - vec3(0.0, -0.17, 0.24);
  float maxilla = sdRoundBox3(maxP, vec3(0.22, 0.13, 0.20), 0.08);
  vec3 jawP = p - vec3(0.0, -0.37, 0.14);
  jawP.x *= 1.0 + max(0.0, -jawP.y) * 0.7;
  float mandible = sdRoundBox3(jawP, vec3(0.19, 0.14, 0.21), 0.075);

  float skull = smin(cranium, brow, 0.10);
  skull = smin(skull, cheeks, 0.12);
  skull = smin(skull, maxilla, 0.10);
  skull = smin(skull, mandible, 0.10);

  // Deep hollowed eye sockets (clean CSG subtraction!)
  vec3 eyeP = vec3(abs(p.x) - 0.185, p.y - 0.08, p.z - 0.44);
  float eyes = length(eyeP * vec3(1.0, 1.15, 0.78)) - 0.155;
  skull = max(skull, -eyes);

  // Hollow temple/cheek indents under cheekbones for gaunt skeletal silhouette
  vec3 gauntP = vec3(abs(p.x) - 0.39, p.y + 0.19, p.z - 0.18);
  float gaunt = length(gauntP * vec3(1.0, 0.85, 0.9)) - 0.16;
  skull = max(skull, -gaunt);

  // Classic inverted-V skeletal nasal cavity
  vec3 noseP = p - vec3(0.0, -0.09, 0.48);
  noseP.x *= 1.0 + max(0.0, noseP.y + 0.09) * 3.0;
  float nose = length(noseP * vec3(1.45, 0.95, 0.75)) - 0.11;
  skull = max(skull, -nose);

  // Fierce clenched jaw seam + subtle tooth grooves (strictly localized to front teeth!)
  float mouthGap = sdBox3(p - vec3(0.0, -0.295, 0.41), vec3(0.17, 0.018, 0.10));
  skull = max(skull, -mouthGap);
  if (p.z > 0.25 && abs(p.y + 0.28) < 0.10 && abs(p.x) < 0.20) {
    skull += sin(p.x * 58.0) * 0.008;
  }

  return skull;
}

vec3 hellfireBlackbody(float heat) {
  vec3 c0 = vec3(0.18, 0.01, 0.005);
  vec3 c1 = vec3(0.94, 0.14, 0.01);
  vec3 c2 = vec3(1.00, 0.52, 0.04);
  vec3 c3 = vec3(1.00, 0.95, 0.78);
  vec3 col = mix(c0, c1, smoothstep(0.05, 0.34, heat));
  col = mix(col, c2, smoothstep(0.30, 0.68, heat));
  col = mix(col, c3, smoothstep(0.66, 1.12, heat));
  return col;
}

void main() {
  vec2 p = aspectUv(v_uv);
  float t = u_time * (1.75 + u_energy * 0.85);
  vec2 ptr = (u_pointer - 0.5) * 0.22;

  vec2 screenP = p - vec2(0.16, -0.07);
  vec3 ro = vec3(ptr.x * 0.6, ptr.y * 0.30 - 0.02, 2.75);
  vec3 rd = normalize(vec3(screenP, -1.55));

  // Pass 1: Crisp 3D SDF raymarch for the iconic Ghost Rider skull!
  float skullT = 0.8;
  bool hitSkull = false;
  vec3 hitPos = vec3(0.0);
  for (int i = 0; i < 52; i++) {
    vec3 pos = ro + rd * skullT;
    float d = sdHellSkull(pos);
    if (d < 0.005) {
      hitSkull = true;
      hitPos = pos;
      break;
    }
    skullT += d * 0.78;
    if (skullT > 4.2) break;
  }

  // Pass 2: Volumetric roaring hellfire tongues wrapping the cranium and whipping skyward!
  vec3 fireAccum = vec3(0.0);
  float fireTrans = 1.0;
  float maxFireT = hitSkull ? (skullT + 0.08) : 4.2;
  float ft = 1.15;
  for (int i = 0; i < 34; i++) {
    if (ft > maxFireT || fireTrans < 0.04) break;
    vec3 pos = ro + rd * ft;

    // Dramatic upward-billowing turbulent flame mane streaming behind and above the skull
    float hUp = max(0.0, pos.y + 0.25);
    vec3 fp = pos;
    fp.x += sin(pos.y * 4.5 - t * 3.1 + pos.z * 2.0) * 0.13 * hUp;
    fp.z += 0.12 * hUp;
    // Domain-warped 3D noise creates sharp licking fire wisps (not a smooth egg!)
    vec3 q = fp * vec3(2.5, 1.45, 2.5) - vec3(0.0, t * 2.8, 0.0);
    float w = fbm3d(q);
    float tongues = fbm3d(q * 1.9 + vec3(w * 1.6, -t * 2.2, w * 1.4));

    // Crown flame plume + cheek/collar fire lick
    vec3 plumeP = (pos - vec3(0.0, 0.56, -0.14)) / vec3(0.68 - hUp * 0.16, 1.12, 0.65);
    float plumeMask = exp(-dot(plumeP, plumeP) * 2.2) * smoothstep(-0.32, 0.22, pos.y);
    float rHead = length((pos - vec3(0.0, 0.12, -0.05)) / vec3(0.62, 0.74, 0.62));
    float haloMask = exp(-abs(rHead - 0.92) * 5.2) * smoothstep(-0.42, 0.08, pos.y);

    float rawFlame = (plumeMask * 1.35 + haloMask * 0.92) * (0.45 + 1.05 * tongues);
    float density = max(0.0, rawFlame - 0.42);
    if (density > 0.005) {
      float heat = clamp(density * 2.6 + haloMask * 0.45 - hUp * 0.30, 0.0, 1.35);
      vec3 fc = hellfireBlackbody(heat);
      float stepA = clamp(density * 0.34, 0.0, 0.58);
      fireAccum += fc * stepA * fireTrans * 1.95;
      fireTrans *= (1.0 - stepA * 0.80);
    }
    ft += 0.085;
  }

  // Charred volcanic obsidian skull + glowing magma cracks + BLAZING HOLLOW EMBER EYES!
  vec3 skullCol = vec3(0.0);
  if (hitSkull) {
    vec2 e = vec2(0.008, 0.0);
    vec3 n = normalize(vec3(
      sdHellSkull(hitPos + e.xyy) - sdHellSkull(hitPos - e.xyy),
      sdHellSkull(hitPos + e.yxy) - sdHellSkull(hitPos - e.yxy),
      sdHellSkull(hitPos + e.yyx) - sdHellSkull(hitPos - e.yyx)
    ));
    vec3 rotHit = hitPos;
    rotHit.y -= sin(u_time * 1.6) * 0.03;
    rotHit.xz = rot2(sin(u_time * 0.45) * 0.26) * rotHit.xz;

    float fresnel = pow(1.0 - max(dot(n, -rd), 0.0), 2.1);
    float topFire = max(dot(n, normalize(vec3(0.0, 1.0, 0.35))), 0.0);
    float sideKey = max(dot(n, normalize(vec3(-0.6, 0.5, 0.6))), 0.0);

    // Pitch-dark hollow sockets + intense pinpoint hellfire iris inside each eye!
    vec3 eyeSym = vec3(abs(rotHit.x) - 0.185, rotHit.y - 0.08, rotHit.z - 0.32);
    float inSocket = smoothstep(0.18, 0.09, length(eyeSym.xy * vec2(1.0, 1.18)));
    float emberEye = exp(-length(eyeSym.xy) * 26.0) * (1.35 + 0.45 * sin(t * 6.5));
    float inNose = smoothstep(0.11, 0.05, length((rotHit.xy - vec2(0.0, -0.09)) * vec2(1.4, 1.0)));

    vec3 scorchedBone = mix(vec3(0.12, 0.09, 0.08), vec3(0.055, 0.042, 0.038), u_dark) * (1.0 - max(inSocket, inNose) * 0.90);
    float crack = pow(1.0 - abs(vnoise3(rotHit * 10.5) - 0.5) * 2.0, 10.0) * (1.0 - inSocket);

    skullCol = scorchedBone * (0.45 + 0.65 * sideKey)
      + vec3(1.0, 0.36, 0.03) * (fresnel * 1.55 + topFire * 0.85) * (1.0 - inSocket * 0.72)
      + vec3(1.0, 0.66, 0.12) * crack * 0.72
      + vec3(1.0, 0.72, 0.14) * emberEye * 2.8;
  }

  // Sweeping molten Hellfire Chain (interlocking glowing steel links across lower frame!)
  float chainCurveY = -0.35 + sin(p.x * 2.2 - u_time * 0.75) * 0.085;
  float cy = p.y - chainCurveY;
  float cx = fract(p.x * 11.0 - u_time * 1.35) - 0.5;
  float linkOuter = abs(length(vec2(cx * 0.75, cy * 13.0)) - 0.30);
  float linkGlow = exp(-linkOuter * 11.5) * smoothstep(0.075, 0.0, abs(cy));
  float chainCore = exp(-abs(cy) * 52.0) * (0.45 + 0.55 * sin(p.x * 22.0 - u_time * 2.7));
  vec3 chainCol = hellfireBlackbody(0.76 + linkGlow * 0.50) * (linkGlow * 0.85 + chainCore * 0.42);

  // Blazing upward-drifting spark embers (2 parallax depths)
  float sparks = 0.0;
  for (int s = 0; s < 2; s++) {
    float fs = float(s);
    vec2 spUv = p * (8.5 + fs * 7.0) + vec2(sin(p.y * 2.8 + u_time * 1.2 + fs) * 0.4, -u_time * (1.8 + fs * 0.9));
    vec2 spId = floor(spUv);
    vec2 spGv = fract(spUv) - 0.5;
    vec2 sh = hash22(spId + fs * 17.0);
    if (sh.x > 0.78) {
      sparks += exp(-length(spGv - (sh - 0.5) * 0.65) * 24.0) * (0.55 + 0.45 * sin(u_time * 8.0 + sh.y * 40.0));
    }
  }

  vec3 col = fireAccum + skullCol * fireTrans + chainCol + vec3(1.0, 0.64, 0.18) * sparks * 1.35;
  float heatAura = exp(-length(screenP * vec2(0.85, 0.85)) * 1.85);
  col += vec3(0.42, 0.08, 0.01) * heatAura * mix(0.14, 0.42, u_dark);

  col = acesFilm(col);
  col += (ign(gl_FragCoord.xy + fract(u_time) * 19.0) - 0.5) * 0.018;

  float lum = max(col.r, max(col.g, col.b));
  float alpha = clamp((lum * 1.15 + (hitSkull ? 0.96 : 0.0) + heatAura * 0.24) * mix(0.76, 0.96, u_dark), 0.0, 0.96);
  gl_FragColor = vec4(col * alpha, alpha);
}
`;

/**
 * 3. CYBER MEGACITY (赛博巨构 · 银翼杀手 2049 风格 · 严格网格 DDA 零伪影 3D 摩天楼峡谷 + 飞车流光!)
 */
export const FRAG_3D_CYBER_MEGACITY = `
${GLSL_3D_COMMON}

float towerH(vec2 id) {
  // Open central Blade Runner grand skyway along x = 0 & x = -1
  float avenue = smoothstep(0.5, 1.5, abs(id.x + 0.5));
  float h = hash12(id);
  return avenue * (2.2 + pow(h, 1.25) * 8.5);
}

void main() {
  vec2 p = aspectUv(v_uv);
  float flyZ = u_time * (2.4 + u_energy * 1.5);
  vec2 ptr = (u_pointer - 0.5) * 0.28;

  // Smooth drone flight gliding through the misty Blade Runner canyon
  vec3 ro = vec3(sin(u_time * 0.20) * 0.45 + ptr.x * 0.9, 3.6 + cos(u_time * 0.25) * 0.22 + ptr.y * 0.6, flyZ);
  vec3 rd = normalize(vec3(p.x, p.y - 0.06, 1.35));
  rd.xy = rot2(sin(u_time * 0.20) * 0.025) * rd.xy;

  // Blade Runner 2049 rain-smog sky: deep slate cyan + warm dusty amber horizon haze
  vec3 dSky = mix(vec3(0.08, 0.16, 0.24), vec3(0.015, 0.025, 0.055), clamp(rd.y * 2.2 + 0.22, 0.0, 1.0));
  dSky += vec3(0.82, 0.34, 0.16) * exp(-abs(rd.y - 0.02) * 8.0) * 0.48;
  vec3 lSky = mix(vec3(0.68, 0.78, 0.88), vec3(0.90, 0.94, 0.98), clamp(rd.y * 2.0 + 0.20, 0.0, 1.0));
  vec3 skyCol = mix(lSky, dSky, u_dark);

  // Sweeping atmospheric searchlights slicing across the rain smog
  for (int k = 0; k < 2; k++) {
    float fk = float(k);
    float beamX = (fk == 0.0 ? -0.34 : 0.36) + sin(u_time * (0.32 + fk * 0.15) + fk * 2.1) * 0.22;
    float slant = (p.x - beamX) - (p.y + 0.42) * (fk == 0.0 ? 0.34 : -0.32);
    float beam = exp(-abs(slant) * 19.0) * smoothstep(-0.22, 0.65, p.y);
    skyCol += (fk == 0.0 ? vec3(0.14, 0.78, 0.94) : vec3(0.96, 0.48, 0.22)) * beam * mix(0.16, 0.34, u_dark);
  }

  // Exact 2D Grid DDA Traversal -> 100% RAZOR-SHARP vertical skyscraper walls with ZERO marching artifacts!
  float cellScale = 2.6;
  vec2 posXZ = ro.xz / cellScale;
  vec2 dirXZ = rd.xz / cellScale;
  vec2 mapPos = floor(posXZ);
  vec2 deltaDist = abs(1.0 / (dirXZ + sign(dirXZ) * 0.00001 + vec2(0.00001)));
  vec2 stepDir = sign(dirXZ);
  vec2 sideDist = (stepDir * (mapPos - posXZ) + (stepDir * 0.5) + 0.5) * deltaDist;

  float hitT = 1e5;
  vec2 hitCell = vec2(0.0);
  float hitH = 0.0;
  vec3 hitNorm = vec3(0.0, 1.0, 0.0);
  bool hitBldg = false;

  float curT = 0.0;
  for (int i = 0; i < 28; i++) {
    float nextT = min(sideDist.x, sideDist.y);
    float bh = towerH(mapPos);
    if (bh > 0.2) {
      // Check if ray enters this tower column below its roof height
      float entryY = ro.y + rd.y * curT;
      if (entryY <= bh) {
        hitT = curT;
        hitCell = mapPos;
        hitH = bh;
        hitBldg = true;
        break;
      }
      // Or check if ray descends onto the tower roof inside this cell
      float exitY = ro.y + rd.y * nextT;
      if (exitY <= bh && rd.y < -0.001) {
        hitT = (bh - ro.y) / rd.y;
        hitCell = mapPos;
        hitH = bh;
        hitNorm = vec3(0.0, 1.0, 0.0);
        hitBldg = true;
        break;
      }
    }
    if (sideDist.x < sideDist.y) {
      curT = sideDist.x;
      sideDist.x += deltaDist.x;
      mapPos.x += stepDir.x;
      hitNorm = vec3(-stepDir.x, 0.0, 0.0);
    } else {
      curT = sideDist.y;
      sideDist.y += deltaDist.y;
      mapPos.y += stepDir.y;
      hitNorm = vec3(0.0, 0.0, -stepDir.y);
    }
    if (curT > 46.0) break;
  }

  // Check ground plane y = 0 intersection
  float groundT = (rd.y < -0.002) ? (-ro.y / rd.y) : 1e5;
  vec3 col = skyCol;

  if (hitBldg && hitT < groundT && hitT < 46.0) {
    vec3 hitPos = ro + rd * hitT;
    vec3 wallBase = mix(vec3(0.24, 0.30, 0.40), vec3(0.025, 0.04, 0.07), u_dark);
    if (hitNorm.y > 0.5) {
      // Clean dark architectural rooftop with subtle cyan/amber beacon pad
      vec2 rUv = fract(hitPos.xz / cellScale) - 0.5;
      float pad = exp(-abs(length(rUv) - 0.22) * 32.0);
      float beacon = exp(-length(rUv) * 14.0) * (0.5 + 0.5 * sin(u_time * 3.0 + hash12(hitCell) * 20.0));
      col = wallBase * 1.15 + vec3(0.16, 0.84, 0.98) * pad * 0.35 + vec3(1.0, 0.28, 0.16) * beacon * 0.9;
    } else {
      // Crisp horizontal cyberpunk glass-curtain office floor bands & warm/cyan architectural lighting!
      float faceCoord = abs(hitNorm.x) > 0.5 ? hitPos.z : hitPos.x;
      vec2 winGrid = vec2(faceCoord * 2.2, hitPos.y * 2.8);
      vec2 winId = floor(winGrid);
      vec2 winUv = fract(winGrid);
      float floorLit = step(0.48, hash12(vec2(winId.y, hitCell.x * 13.0 + hitCell.y * 7.0)));
      float paneOn = step(0.35, hash12(winId + hitCell * 5.1)) * floorLit;
      float paneMask = step(0.14, winUv.x) * step(winUv.x, 0.86) * step(0.26, winUv.y) * step(winUv.y, 0.72);

      float sideShade = abs(hitNorm.x) > 0.5 ? 0.85 : 1.05;
      float huePick = hash12(hitCell + 2.9);
      vec3 winCol = huePick > 0.55
        ? vec3(0.22, 0.84, 0.98)
        : (huePick > 0.22 ? vec3(1.00, 0.64, 0.28) : vec3(0.95, 0.38, 0.58));
      // Sleek glowing rooftop neon cornice trim
      float cornice = exp(-abs(hitPos.y - hitH) * 16.0);
      col = wallBase * sideShade + winCol * (paneOn * paneMask * 0.85 + cornice * 1.1);
    }
    float fog = 1.0 - exp(-hitT * hitT * 0.0014);
    col = mix(col, skyCol, clamp(fog, 0.0, 1.0));
  } else if (groundT < 46.0) {
    vec3 gp = ro + rd * groundT;
    float lane = exp(-abs(fract(gp.x * 0.75) - 0.5) * 28.0);
    vec3 wetRoad = mix(vec3(0.32, 0.38, 0.46), vec3(0.02, 0.035, 0.06), u_dark);
    wetRoad += vec3(0.14, 0.76, 0.94) * lane * 0.45;
    float fog = 1.0 - exp(-groundT * groundT * 0.0016);
    col = mix(wetRoad, skyCol, clamp(fog, 0.0, 1.0));
  }

  // Flying Blade Runner spinner traffic light streaks cruising down the misty skyway!
  for (int s = 0; s < 5; s++) {
    float fs = float(s);
    float laneY = -0.18 + fs * 0.075;
    float dir = mod(fs, 2.0) == 0.0 ? 1.0 : -1.0;
    float carX = fract(u_time * (0.24 + fs * 0.07) * dir + fs * 0.41) * 2.4 - 1.2;
    vec2 dp = p - vec2(carX, laneY);
    float streak = exp(-abs(dp.y) * 95.0) * exp(-max(0.0, -dp.x * dir) * 8.5) * smoothstep(0.025, 0.0, dp.x * dir);
    vec3 trailC = dir > 0.0 ? vec3(1.0, 0.24, 0.14) : vec3(0.20, 0.92, 1.0);
    col += trailC * streak * 1.35;
  }

  col = acesFilm(col);
  col += (ign(gl_FragCoord.xy + fract(u_time) * 17.0) - 0.5) * 0.016;
  float alpha = clamp(mix(0.72, 0.94, u_dark), 0.0, 0.94);
  gl_FragColor = vec4(col * alpha, alpha);
}
`;

/**
 * 4. QUANTUM WORMHOLE (曲率虫洞 · 星际穿越风高能 3D 弯曲时空折跃隧道!)
 */
export const FRAG_3D_QUANTUM_WORMHOLE = `
${GLSL_3D_COMMON}

vec2 tunnelCenter(float z) {
  return vec2(sin(z * 0.26) * 0.82, cos(z * 0.21) * 0.52);
}

void main() {
  vec2 p = aspectUv(v_uv);
  float t = u_time * (2.2 + u_energy * 1.8);
  vec2 ptr = (u_pointer - 0.5) * 0.35;

  vec2 camXY = tunnelCenter(t) + ptr * 0.35;
  vec2 aheadXY = tunnelCenter(t + 2.4);
  vec3 ro = vec3(camXY, t);
  vec3 fw = normalize(vec3(aheadXY - camXY, 2.4));
  vec3 rt = normalize(cross(fw, vec3(0.0, 1.0, 0.0)));
  vec3 up = cross(rt, fw);
  vec3 rd = normalize(fw * 1.18 + rt * p.x + up * p.y);

  // High-contrast volumetric relativistic spacetime vortex
  vec3 accum = vec3(0.0);
  float rayT = 0.5;
  for (int i = 0; i < 38; i++) {
    vec3 pos = ro + rd * rayT;
    vec2 center = tunnelCenter(pos.z);
    vec2 rel = pos.xy - center;
    float r = length(rel);
    float ang = atan(rel.y, rel.x);

    float twist = ang + pos.z * 0.34 - u_time * 0.45;
    float wallDist = abs(r - 1.42 - 0.16 * sin(twist * 3.0 + pos.z * 0.6));
    float shell = exp(-wallDist * 7.5);

    // Crisp luminous spacetime plasma veins & racing relativistic rings!
    float veins = pow(1.0 - abs(vnoise2(vec2(twist * 3.0, pos.z * 0.55 - u_time * 1.1)) - 0.5) * 2.0, 3.2);
    float rings = exp(-abs(fract(pos.z * 0.42) - 0.5) * 16.0) * 0.85;

    float depthFade = exp(-rayT * 0.075);
    vec3 cCyan   = mix(vec3(0.06, 0.44, 0.92), vec3(0.14, 0.82, 1.00), u_dark);
    vec3 cViolet = mix(vec3(0.56, 0.24, 0.88), vec3(0.68, 0.30, 0.98), u_dark);
    vec3 cGold   = mix(vec3(0.95, 0.52, 0.18), vec3(1.00, 0.72, 0.32), u_dark);

    vec3 layerC = mix(cCyan, cViolet, 0.5 + 0.5 * sin(twist * 2.0 + pos.z * 0.2));
    layerC = mix(layerC, cGold, smoothstep(0.45, 0.95, veins));
    accum += layerC * (veins * 1.45 + rings * 0.95 + 0.15) * shell * depthFade * 0.26;
    rayT += 0.42;
  }

  // Radiant warp exit horizon at the core of the curving tunnel
  vec2 coreOff = p - ptr * 0.14;
  float exitCore = exp(-length(coreOff) * 3.8) * (0.95 + u_energy * 0.35);
  vec3 exitCol = mix(vec3(0.28, 0.48, 0.96), vec3(0.92, 0.94, 1.00), u_dark);
  vec3 col = accum + exitCol * exitCore * 0.95;

  col = acesFilm(col);
  col += (ign(gl_FragCoord.xy + fract(u_time) * 13.0) - 0.5) * 0.016;

  float lum = max(col.r, max(col.g, col.b));
  float alpha = clamp((0.18 + lum * 0.95) * mix(0.72, 0.94, u_dark), 0.0, 0.94);
  gl_FragColor = vec4(col * alpha, alpha);
}
`;

/**
 * 5. TRON HORIZON (创界地平线 · 创战纪 Tron: Legacy 3D 镜面反光网格 + 悬浮发光巨构!)
 */
export const FRAG_3D_TRON_HORIZON = `
${GLSL_3D_COMMON}

float sdOctahedron(vec3 p, float s) {
  p = abs(p);
  return (p.x + p.y + p.z - s) * 0.57735027;
}

float sdMonolith(vec3 p) {
  vec3 mp = p - vec3(0.0, 2.35 + sin(u_time * 0.9) * 0.18, 9.5);
  mp.xz = rot2(u_time * 0.38) * mp.xz;
  mp.xy = rot2(0.22 * sin(u_time * 0.5)) * mp.xy;
  float core = sdOctahedron(mp, 1.45);
  vec3 rp = p - vec3(0.0, 2.35 + sin(u_time * 0.9) * 0.18, 9.5);
  rp.yz = rot2(0.45) * rp.yz;
  rp.xz = rot2(-u_time * 0.55) * rp.xz;
  float ring = length(vec2(length(rp.xz) - 2.05, rp.y)) - 0.045;
  return min(core, ring);
}

void main() {
  vec2 p = aspectUv(v_uv);
  float moveZ = u_time * (3.2 + u_energy * 2.0);
  vec2 ptr = (u_pointer - 0.5) * 0.25;

  vec3 ro = vec3(ptr.x * 1.4, 1.55 + ptr.y * 0.4, 0.0);
  vec3 rd = normalize(vec3(p.x, p.y - 0.05, 1.38));

  vec3 cyan = mix(vec3(0.02, 0.52, 0.88), vec3(0.10, 0.90, 1.00), u_dark);
  vec3 amber = mix(vec3(0.92, 0.42, 0.12), vec3(1.00, 0.52, 0.14), u_dark);

  vec3 dSky = mix(vec3(0.03, 0.09, 0.16), vec3(0.01, 0.02, 0.05), clamp(rd.y * 2.6 + 0.15, 0.0, 1.0));
  vec3 lSky = mix(vec3(0.82, 0.91, 0.98), vec3(0.95, 0.98, 1.00), clamp(rd.y * 2.4 + 0.15, 0.0, 1.0));
  vec3 col = mix(lSky, dSky, u_dark);

  float horGlow = exp(-abs(rd.y) * 14.0);
  col += cyan * horGlow * mix(0.28, 0.55, u_dark);

  if (rd.y < -0.002) {
    float floorT = -ro.y / rd.y;
    vec3 fp = ro + rd * floorT;
    vec2 gUv = vec2(fp.x, fp.z + moveZ);
    float fade = exp(-floorT * 0.048);
    float gx = exp(-abs(fract(gUv.x * 0.65) - 0.5) * 32.0);
    float gz = exp(-abs(fract(gUv.y * 0.65) - 0.5) * 32.0);
    float grid = max(gx, gz);
    float pulse = exp(-abs(fract((fp.z - u_time * 9.0) * 0.08) - 0.5) * 28.0) * exp(-abs(fp.x) * 0.35);

    vec3 floorBase = mix(vec3(0.84, 0.90, 0.96), vec3(0.015, 0.03, 0.06), u_dark);
    vec3 floorCol = floorBase + cyan * grid * fade * 0.88 + amber * pulse * fade * 1.1;

    vec3 refRd = reflect(rd, vec3(0.0, 1.0, 0.0));
    float rt = 0.5;
    for (int j = 0; j < 24; j++) {
      vec3 rp = fp + refRd * rt;
      float dr = sdMonolith(rp);
      if (dr < 0.04) {
        floorCol += (cyan * 0.55 + amber * 0.25) * fade * 0.65;
        break;
      }
      rt += max(dr * 0.8, 0.12);
      if (rt > 22.0) break;
    }
    col = mix(col, floorCol, clamp(fade * 1.4, 0.0, 1.0));
  }

  float mt = 1.0;
  float minGlow = 1e5;
  for (int i = 0; i < 42; i++) {
    vec3 mp = ro + rd * mt;
    float dm = sdMonolith(mp);
    minGlow = min(minGlow, dm);
    if (dm < 0.008) {
      vec2 e = vec2(0.010, 0.0);
      vec3 n = normalize(vec3(
        sdMonolith(mp + e.xyy) - sdMonolith(mp - e.xyy),
        sdMonolith(mp + e.yxy) - sdMonolith(mp - e.yxy),
        sdMonolith(mp + e.yyx) - sdMonolith(mp - e.yyx)
      ));
      float fres = pow(1.0 - max(dot(n, -rd), 0.0), 2.4);
      float edgeWire = smoothstep(0.16, 0.0, abs(n.x) * abs(n.y) + abs(n.y) * abs(n.z));
      vec3 shellC = mix(vec3(0.16, 0.34, 0.52), vec3(0.02, 0.04, 0.08), u_dark);
      col = shellC + cyan * (fres * 1.25 + edgeWire * 0.68) + amber * pow(fres, 3.0) * 0.65;
      break;
    }
    mt += max(dm * 0.72, 0.04);
    if (mt > 22.0) break;
  }
  col += cyan * exp(-minGlow * 4.2) * 0.42;

  col = acesFilm(col);
  col += (ign(gl_FragCoord.xy + fract(u_time) * 17.0) - 0.5) * 0.016;
  float alpha = clamp(mix(0.70, 0.92, u_dark), 0.0, 0.92);
  gl_FragColor = vec4(col * alpha, alpha);
}
`;

/**
 * 6. GOLDEN OCEAN HORIZON (落日沧海 · Seascape 电影级 3D 物理海浪 + 菲涅尔反射 + 落日金光!)
 */
export const FRAG_3D_GOLDEN_OCEAN = `
${GLSL_3D_COMMON}

float waveHeight(vec2 p, float t) {
  float h = 0.0;
  float amp = 0.22;
  vec2 q = p;
  for (int i = 0; i < 5; i++) {
    float w1 = sin(q.x * 1.25 + t * 1.35 + vnoise2(q * 0.75) * 2.0);
    float w2 = cos(q.y * 1.05 - t * 1.10 + q.x * 0.55);
    h += (1.0 - abs(w1)) * 0.55 * amp + w2 * 0.45 * amp;
    q = mat2(0.80, 0.60, -0.60, 0.80) * q * 1.82 + vec2(t * 0.20, -t * 0.14);
    amp *= 0.48;
  }
  return h;
}

void main() {
  vec2 p = aspectUv(v_uv);
  float t = u_time * (0.78 + u_energy * 0.35);
  vec2 ptr = (u_pointer - 0.5) * 0.18;

  vec3 ro = vec3(ptr.x * 1.2, 2.5 + sin(t * 0.45) * 0.10, t * 1.5);
  vec3 rd = normalize(vec3(p.x, p.y - 0.10 + ptr.y * 0.12, 1.38));

  vec3 sunDir = normalize(vec3(0.16 + ptr.x * 0.2, 0.085, 0.98));
  float sunCos = max(dot(rd, sunDir), 0.0);

  float skyY = clamp(rd.y * 2.4, 0.0, 1.0);
  vec3 dSky = mix(vec3(0.88, 0.36, 0.18), vec3(0.04, 0.07, 0.18), pow(skyY, 0.50));
  vec3 lSky = mix(vec3(0.98, 0.72, 0.50), vec3(0.46, 0.70, 0.94), pow(skyY, 0.56));
  vec3 skyCol = mix(lSky, dSky, u_dark);
  skyCol += vec3(1.0, 0.74, 0.34) * pow(sunCos, 16.0) * 0.68;
  skyCol += vec3(1.0, 0.96, 0.84) * smoothstep(0.9975, 0.9992, sunCos) * 1.85;

  if (rd.y > 0.02) {
    vec2 cloudUv = rd.xz / (rd.y + 0.14) * 0.45 + vec2(t * 0.04, 0.0);
    float cl = smoothstep(0.42, 0.78, fbm2(cloudUv));
    vec3 clCol = mix(vec3(1.0, 0.88, 0.78), vec3(0.96, 0.50, 0.28), u_dark);
    skyCol = mix(skyCol, clCol, cl * smoothstep(0.02, 0.22, rd.y) * 0.45);
  }

  vec3 col = skyCol;
  if (rd.y < 0.02) {
    float seaT = max(0.5, -(ro.y - 0.45) / min(-0.025, rd.y));
    vec3 sp = ro + rd * seaT;
    for (int k = 0; k < 3; k++) {
      float wh = waveHeight(sp.xz * 0.48, t);
      seaT += (sp.y - wh) / max(0.06, -rd.y);
      sp = ro + rd * seaT;
    }

    float eps = 0.045 + seaT * 0.0035;
    float hC = waveHeight(sp.xz * 0.48, t);
    float hX = waveHeight((sp.xz + vec2(eps, 0.0)) * 0.48, t);
    float hZ = waveHeight((sp.xz + vec2(0.0, eps)) * 0.48, t);
    vec3 n = normalize(vec3(hC - hX, eps * 0.72, hC - hZ));

    float fresnel = pow(1.0 - max(dot(n, -rd), 0.0), 3.8);
    fresnel = clamp(0.05 + fresnel * 0.92, 0.0, 1.0);

    vec3 refDir = reflect(rd, n);
    float refSun = max(dot(refDir, sunDir), 0.0);
    vec3 refSky = mix(
      mix(vec3(0.98, 0.68, 0.46), vec3(0.36, 0.64, 0.90), clamp(refDir.y * 2.0, 0.0, 1.0)),
      mix(vec3(0.84, 0.34, 0.16), vec3(0.04, 0.09, 0.22), clamp(refDir.y * 2.0, 0.0, 1.0)),
      u_dark
    );
    vec3 sunGlint = vec3(1.0, 0.80, 0.38) * (pow(refSun, 140.0) * 4.5 + pow(refSun, 20.0) * 0.65);

    vec3 deepSea = mix(vec3(0.04, 0.26, 0.44), vec3(0.01, 0.05, 0.11), u_dark);
    vec3 crestScatter = vec3(0.04, 0.32, 0.42) * clamp(hC * 1.4, 0.0, 1.0) * 0.42;
    vec3 seaCol = mix(deepSea + crestScatter, refSky, fresnel * 0.82) + sunGlint;

    float fog = 1.0 - exp(-seaT * 0.022);
    col = mix(seaCol, skyCol, clamp(fog, 0.0, 1.0));
  }

  col = acesFilm(col);
  col += (ign(gl_FragCoord.xy + fract(u_time) * 17.0) - 0.5) * 0.016;
  float alpha = clamp(mix(0.74, 0.92, u_dark), 0.0, 0.92);
  gl_FragColor = vec4(col * alpha, alpha);
}
`;

/**
 * 7. ALPINE CATHEDRAL (圣山云海 · 3D 高空航拍喜马拉雅雪山巅峰 + 翻涌云海 + 日照金山/月照银峰!)
 */
export const FRAG_3D_ALPINE_CATHEDRAL = `
${GLSL_3D_COMMON}

float alpineH(vec2 xz) {
  // Open central glacial valley along x = 0 so the aerial camera NEVER flies into a cliff!
  float valleyClear = smoothstep(0.6, 5.2, abs(xz.x - sin(xz.y * 0.08) * 3.0));
  float ridge1 = 1.0 - abs(vnoise2(xz * 0.12) - 0.5) * 2.0;
  float ridge2 = 1.0 - abs(vnoise2(xz * 0.28 + vec2(4.1, 2.3)) - 0.5) * 2.0;
  float detail = vnoise2(xz * 0.72) * 0.32;
  float peaks = (pow(ridge1, 1.65) * 5.6 + pow(ridge2, 1.4) * 1.9) * (0.28 + 0.72 * valleyClear);
  return peaks + detail;
}

vec3 alpineNormal(vec2 xz) {
  vec2 e = vec2(0.08, 0.0);
  float h = alpineH(xz);
  return normalize(vec3(h - alpineH(xz + e.xy), 0.16, h - alpineH(xz + e.yx)));
}

void main() {
  vec2 p = aspectUv(v_uv);
  float drift = u_time * (1.2 + u_energy * 0.55);
  vec2 ptr = (u_pointer - 0.5) * 0.22;

  // Safe high-altitude aerial flyover above the valley corridor gazing across panoramic snow peaks!
  float camX = sin(drift * 0.08) * 3.0 + ptr.x * 1.6;
  float safeY = max(5.6, alpineH(vec2(camX, drift)) + 2.8);
  vec3 ro = vec3(camX, safeY + ptr.y * 0.6, drift);
  vec3 rd = normalize(vec3(p.x, p.y - 0.16, 1.42));

  vec3 sunDir = normalize(vec3(0.65, 0.22, 0.72));
  float sunAmt = max(dot(rd, sunDir), 0.0);

  vec3 dSky = mix(vec3(0.08, 0.15, 0.26), vec3(0.015, 0.025, 0.065), clamp(rd.y * 2.2 + 0.22, 0.0, 1.0));
  vec3 lSky = mix(vec3(0.98, 0.80, 0.66), vec3(0.52, 0.74, 0.96), clamp(rd.y * 2.0 + 0.20, 0.0, 1.0));
  vec3 skyCol = mix(lSky, dSky, u_dark);
  skyCol += mix(vec3(1.0, 0.80, 0.54), vec3(0.36, 0.62, 0.94), u_dark) * pow(sunAmt, 10.0) * 0.55;

  // Starfield in upper dark alpine sky
  if (u_dark > 0.5 && rd.y > 0.05) {
    vec2 sUv = rd.xz / max(0.2, rd.y + 0.2) * 14.0;
    vec2 sh = hash22(floor(sUv));
    if (sh.x > 0.92) {
      float sd = length(fract(sUv) - 0.5 - (sh - 0.5) * 0.6);
      skyCol += vec3(0.9, 0.95, 1.0) * exp(-sd * 24.0) * smoothstep(0.05, 0.35, rd.y) * 0.85;
    }
  }

  float t = 1.0;
  float prevT = 1.0;
  float maxT = 56.0;
  bool hit = false;
  vec3 hitPos = vec3(0.0);

  for (int i = 0; i < 62; i++) {
    vec3 pos = ro + rd * t;
    float h = alpineH(pos.xz);
    float d = (pos.y - h) * 0.34;
    if (d < 0.016 + t * 0.004) {
      // 4-step bisection removes all ridge stair-stepping
      float lo = prevT;
      float hi = t;
      for (int b = 0; b < 4; b++) {
        float mid = 0.5 * (lo + hi);
        vec3 mp = ro + rd * mid;
        if (mp.y - alpineH(mp.xz) < 0.0) hi = mid;
        else lo = mid;
      }
      t = 0.5 * (lo + hi);
      hit = true;
      hitPos = ro + rd * t;
      break;
    }
    prevT = t;
    t += clamp(d, 0.07 + t * 0.011, 0.82);
    if (t > maxT) break;
  }

  vec3 col = skyCol;
  if (hit) {
    vec3 n = alpineNormal(hitPos.xz);
    float diff = max(dot(n, sunDir), 0.0);
    float snowMask = smoothstep(0.42, 0.70, n.y + smoothstep(2.2, 4.8, hitPos.y) * 0.34);

    vec3 dRock = vec3(0.055, 0.085, 0.15);
    vec3 dSnow = vec3(0.60, 0.78, 0.96);
    vec3 lRock = vec3(0.20, 0.24, 0.38);
    vec3 lSnow = vec3(1.00, 0.94, 0.88);

    vec3 surf = mix(mix(lRock, lSnow, snowMask), mix(dRock, dSnow, snowMask), u_dark);
    // Golden Alpenglow (日照金山) in light mode, crisp moonlit silver-blue in dark mode!
    vec3 sunTint = mix(vec3(1.18, 0.72, 0.42), vec3(0.66, 0.86, 1.08), u_dark);
    vec3 ambTint = mix(vec3(0.36, 0.54, 0.82), vec3(0.11, 0.19, 0.32), u_dark);
    vec3 mtnCol = surf * (ambTint * 0.52 + sunTint * diff * 1.30);

    // Dreamy rolling sea of clouds filling the valleys below altitude y = 2.6
    float cloudBand = smoothstep(2.9, 1.4, hitPos.y);
    float cloudTex = fbm2(hitPos.xz * 0.24 + vec2(u_time * 0.09, -u_time * 0.05));
    vec3 cloudCol = mix(vec3(1.00, 0.93, 0.88), vec3(0.18, 0.28, 0.42), u_dark);
    mtnCol = mix(mtnCol, cloudCol, clamp(cloudBand * (0.58 + 0.52 * cloudTex), 0.0, 0.92));

    float fog = 1.0 - exp(-t * t * mix(0.00058, 0.00088, u_dark));
    col = mix(mtnCol, skyCol, clamp(fog, 0.0, 1.0));
  }

  col = acesFilm(col);
  col += (ign(gl_FragCoord.xy + fract(u_time) * 13.0) - 0.5) * 0.016;
  float alpha = clamp(mix(0.76, 0.92, u_dark), 0.0, 0.92);
  gl_FragColor = vec4(col * alpha, alpha);
}
`;

/**
 * 8. ABYSSAL TRENCH (深渊神光 · 3D 体积水下丁达尔神光柱 + 荧光深海微尘 + 幽蓝海底山脊!)
 */
export const FRAG_3D_ABYSSAL_TRENCH = `
${GLSL_3D_COMMON}

void main() {
  vec2 uv = v_uv;
  vec2 p = aspectUv(uv);
  float t = u_time * (0.45 + u_energy * 0.22);
  vec2 ptr = (u_pointer - 0.5) * 0.14;

  float depthY = clamp(uv.y, 0.0, 1.0);
  vec3 dWater = mix(vec3(0.01, 0.04, 0.09), vec3(0.04, 0.26, 0.38), pow(depthY, 1.35));
  vec3 lWater = mix(vec3(0.36, 0.64, 0.82), vec3(0.76, 0.92, 0.98), pow(depthY, 1.25));
  vec3 col = mix(lWater, dWater, u_dark);

  // Volumetric 3D underwater Tyndall light shafts piercing from rippled surface above!
  vec2 sunApex = vec2(0.08 + ptr.x * 0.4, 0.92);
  vec2 rel = p - sunApex;
  float rayAng = atan(rel.x, -rel.y);
  float rayDist = length(rel);

  float shafts1 = fbm2(vec2(rayAng * 4.8 + sin(t * 0.4) * 0.35, t * 0.32));
  float shafts2 = fbm2(vec2(rayAng * 9.2 - t * 0.22, rayDist * 0.8 - t * 0.25));
  float godRays = pow(clamp(shafts1 * 0.65 + shafts2 * 0.5, 0.0, 1.0), 1.75)
    * exp(-rayDist * 0.95)
    * smoothstep(-0.15, 0.55, uv.y);

  // Vivid turquoise-cyan god rays in dark mode, luminous sunlit azure-white beams in light mode
  vec3 dShaft = vec3(0.24, 0.90, 0.98) * godRays * 0.98;
  vec3 lShaft = vec3(0.38, 0.72, 0.84) * godRays * 0.95;
  col += mix(lShaft, dShaft, u_dark);

  float surfaceShimmer = exp(-pow((1.0 - uv.y) * 9.0, 2.0)) * (0.6 + 0.4 * fbm2(vec2(p.x * 5.0 + t * 0.8, t * 0.5)));
  col += mix(vec3(0.18, 0.62, 0.84), vec3(0.68, 0.96, 1.0), u_dark) * surfaceShimmer * mix(0.42, 0.68, u_dark);

  float floorH = -0.36 + fbm2(vec2(p.x * 1.6 + u_time * 0.05, 1.4)) * 0.16;
  float floorMask = smoothstep(floorH + 0.02, floorH - 0.02, p.y);
  vec3 trenchCol = mix(vec3(0.26, 0.48, 0.62), vec3(0.015, 0.05, 0.09), u_dark);
  col = mix(col, trenchCol, floorMask * 0.84);

  for (int layer = 0; layer < 2; layer++) {
    float fl = float(layer);
    vec2 bUv = p * (7.5 + fl * 5.5) + vec2(sin(p.y * 2.5 + t + fl) * 0.28, -t * (0.45 + fl * 0.25));
    vec2 bId = floor(bUv);
    vec2 bGv = fract(bUv) - 0.5;
    vec2 bh = hash22(bId + fl * 13.0);
    if (bh.x > 0.78) {
      float bd = length(bGv - (bh - 0.5) * 0.65);
      float pulse = 0.5 + 0.5 * sin(t * 3.0 + bh.y * 40.0);
      vec3 dBio = bh.y > 0.5 ? vec3(0.22, 0.98, 0.86) : vec3(0.34, 0.78, 1.0);
      vec3 lBio = bh.y > 0.5 ? vec3(0.02, 0.56, 0.68) : vec3(0.08, 0.44, 0.78);
      col += mix(lBio, dBio, u_dark) * exp(-bd * 18.0) * pulse * mix(0.62, 0.88, u_dark);
    }
  }

  col = acesFilm(col);
  col += (ign(gl_FragCoord.xy + fract(u_time) * 15.0) - 0.5) * 0.016;
  float alpha = clamp(mix(0.72, 0.92, u_dark), 0.0, 0.92);
  gl_FragColor = vec4(col * alpha, alpha);
}
`;

export interface Official3DShaderSpec {
  id: string;
  key:
    | "glacier"
    | "hellfire"
    | "megacity"
    | "wormhole"
    | "tron"
    | "ocean"
    | "alpine"
    | "abyssal";
  name: string;
  enName: string;
  category: "scifi" | "nature" | "cosmic";
  vibe: string;
  swatch: [string, string];
  fragmentShader: string;
}

export const OFFICIAL_3D_SHADERS_CATALOG: readonly Official3DShaderSpec[] = [
  {
    id: "shader-glacier-recon-3d",
    key: "glacier",
    name: "冰原行者 · 3D 极地侦察",
    enName: "Glacier Recon 3D",
    category: "scifi",
    vibe: "3D 冰川峡谷追焦、六轮机械车与 3D 激光雷达球形扫描",
    swatch: ["#082032", "#38bdf8"],
    fragmentShader: FRAG_3D_GLACIER_RECON
  },
  {
    id: "shader-cyber-megacity-3d",
    key: "megacity",
    name: "赛博深城 2049 · 3D 摩天峡谷",
    enName: "Cyber Megacity 3D",
    category: "scifi",
    vibe: "银翼杀手式 3D 摩天楼群、体积探照灯与穿梭车流",
    swatch: ["#090f24", "#6366f1"],
    fragmentShader: FRAG_3D_CYBER_MEGACITY
  },
  {
    id: "shader-quantum-wormhole-3d",
    key: "wormhole",
    name: "星际虫洞 · 3D 时空曲率",
    enName: "Quantum Wormhole 3D",
    category: "cosmic",
    vibe: "星际穿越式相对论时空隧道与高能引力光带",
    swatch: ["#0a071e", "#818cf8"],
    fragmentShader: FRAG_3D_QUANTUM_WORMHOLE
  },
  {
    id: "shader-tron-horizon-3d",
    key: "tron",
    name: "创战纪 · 3D 无限反射网格",
    enName: "Tron Horizon 3D",
    category: "scifi",
    vibe: "无限延伸镜面发光网格与悬浮黑曜石方碑",
    swatch: ["#040b18", "#06b6d4"],
    fragmentShader: FRAG_3D_TRON_HORIZON
  },
  {
    id: "shader-golden-ocean-3d",
    key: "ocean",
    name: "鎏金沧海 · 3D 菲涅尔浪涌",
    enName: "Golden Ocean 3D",
    category: "nature",
    vibe: "多倍频 3D 海浪法线、菲涅尔镜面反光与落日金路",
    swatch: ["#1e1b33", "#f59e0b"],
    fragmentShader: FRAG_3D_GOLDEN_OCEAN
  },
  {
    id: "shader-alpine-cathedral-3d",
    key: "alpine",
    name: "雪峰云海 · 3D 高原圣殿",
    enName: "Alpine Cathedral 3D",
    category: "nature",
    vibe: "高海拔 3D 喜马拉雅雪峰刺破翻涌云海与晨昏光照",
    swatch: ["#142438", "#93c5fd"],
    fragmentShader: FRAG_3D_ALPINE_CATHEDRAL
  },
  {
    id: "shader-abyssal-trench-3d",
    key: "abyssal",
    name: "深海海沟 · 3D 丁达尔光柱",
    enName: "Abyssal Trench 3D",
    category: "nature",
    vibe: "深海体积丁达尔光束与生物荧光浮游微粒",
    swatch: ["#041824", "#2dd4bf"],
    fragmentShader: FRAG_3D_ABYSSAL_TRENCH
  }
];

