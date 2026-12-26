import React from "react";
import { defineClientPlugin } from "@codex-omni/plugin-sdk";

type SceneProps = {
  embedded?: boolean;
  isDark: boolean;
  lowPower: boolean;
  reducedMotion: boolean;
};
const movement = ["w", "a", "s", "d"];
// Ice gates are 112 m apart, starting at 28 m. The trail crosses their centres.
const routeX = (z: number) => 3.4 * Math.sin((Math.PI * z) / 28);
const cruiseSpeed = 2.5; // metres per second
type Telemetry = {
  cruise: boolean;
  distance: number;
  scan: number;
  lights: boolean;
  scanning: boolean;
};
const directions: Record<string, string> = {
  ArrowUp: "w",
  ArrowDown: "s",
  ArrowLeft: "a",
  ArrowRight: "d",
};

// Project a small low-poly world onto Canvas2D. No GL context or per-pixel ray marching.
function expedition(
  canvas: HTMLCanvasElement,
  props: SceneProps,
  report: (state: Telemetry) => void,
) {
  const ctx = canvas.getContext("2d", { alpha: false })!;
  const held = new Set<string>();
  let x = 0,
    z = 0,
    heading = 0,
    cruise = false,
    distance = 0,
    lights = false;
  let scan = 0,
    scanning = false,
    frame = 0,
    last = 0,
    closed = false;
  let audio: AudioContext | undefined;
  let width = 0,
    height = 0,
    horizon = 0,
    focal = 0;
  const night = props.isDark;
  const chase = 18,
    elevation = 6.4;
  const ice = night
    ? ["#afc3de", "#657f9f", "#476487", "#2b4667"]
    : ["#f6faff", "#bdd5e5", "#94b3cb", "#6888a7"];
  function path(points: number[][], color: string, stroke = 0) {
    ctx.beginPath();
    for (const [u, v] of points) ctx.lineTo(u, v);
    if (stroke) {
      ctx.strokeStyle = color;
      ctx.lineWidth = stroke;
      ctx.stroke();
    } else {
      ctx.fillStyle = color;
      ctx.fill();
    }
  }
  function disc(u: number, v: number, r: number, color: string, ratio = 1) {
    ctx.fillStyle = color;
    ctx.beginPath();
    ctx.ellipse(u, v, r, r * ratio, 0, 0, Math.PI * 2);
    ctx.fill();
  }
  function draw() {
    const sky = ctx.createLinearGradient(0, 0, 0, horizon);
    sky.addColorStop(0, night ? "#172d50" : "#87afce");
    sky.addColorStop(1, night ? "#667e99" : "#ecf5f9");
    ctx.fillStyle = sky;
    ctx.fillRect(0, 0, width, horizon + 1);
    // Two translucent curtains, built once per requested frame, not per column.
    for (const phase of [0, 0.48]) {
      const band = ctx.createLinearGradient(0, 0, 0, horizon * 0.6);
      band.addColorStop(0, "#30ffc000");
      band.addColorStop(0.75, "#b0eddf55");
      band.addColorStop(1, "#cbebf311");
      ctx.beginPath();
      ctx.moveTo(0, 0);
      for (let i = 0; i <= 90; i++) {
        const t = i / 90;
        ctx.lineTo(
          t * width,
          horizon *
            (0.34 +
              phase * 0.25 +
              0.16 * Math.sin(t * 6 + heading + phase) +
              0.085 * Math.sin(t * 13 + phase)),
        );
      }
      ctx.lineTo(width, 0);
      ctx.fillStyle = band;
      ctx.fill();
    }
    const r = Math.min(width, height) * 0.055;
    ctx.save();
    ctx.translate(width * (0.66 - 0.17 * Math.sin(heading)), horizon * 0.43);
    ctx.rotate(-0.27);
    ctx.globalAlpha = 0.48;
    disc(0, 0, r, "#fff8e8");
    ctx.strokeStyle = "#fff9da";
    ctx.lineWidth = r * 0.05;
    ctx.beginPath();
    ctx.ellipse(0, 0, r * 1.8, r * 0.24, 0, -0.97, 4.13);
    ctx.stroke();
    ctx.restore();
    // Layer distant ridges in the same cool haze as the wallpaper.
    for (let layer = 0; layer < 4; layer++) {
      const ridge = [[0, horizon + 1]];
      for (let i = 0; i <= 140; i++) {
        const t = i / 140 + 0.16 * Math.sin(heading) + 2.9 * layer;
        const relief =
          0.07 * Math.sin(t * 9) +
          0.042 * Math.cos(t * 26) +
          0.016 * Math.sin(t * 65) +
          0.008 * Math.cos(t * 124);
        ridge.push([
          (width * i) / 140,
          horizon * (0.55 + layer * 0.1 + relief),
        ]);
      }
      ridge.push([width, horizon + 1]);
      path(ridge, ice[3] + "45");
    }
    const fog = ctx.createLinearGradient(0, horizon * 0.62, 0, horizon);
    fog.addColorStop(0, ice[0] + "00");
    fog.addColorStop(1, ice[0]);
    ctx.fillStyle = fog;
    ctx.fillRect(0, horizon * 0.62, width, horizon * 0.38 + 1);
    const ground = ctx.createLinearGradient(0, horizon, 0, height);
    ground.addColorStop(0, ice[0]);
    ground.addColorStop(1, ice[1]);
    ctx.fillStyle = ground;
    ctx.fillRect(0, horizon, width, height);
    const c = Math.cos(heading),
      s = Math.sin(heading);
    const project = (a: number, b: number, d: number) => [
      width / 2 + (focal * a) / d,
      horizon + (focal * (elevation - b)) / d,
    ];
    // Keep the tracks and trail markers fixed in world space.
    const lane = Math.round(x / 56) * 56;
    const section = (at: number) => {
      const dx = lane + routeX(at) - x,
        dz = at - z;
      const a = dx * c - dz * s,
        d = dx * s + dz * c + chase;
      if (d < 3 || Math.abs(a) > (d * width) / (2 * focal) + 4) return null;
      const edge = (offset: number) =>
        project(a + offset * c, 0, d + offset * s);
      return [edge(-2.6), edge(-0.96), edge(0.96), edge(2.6)] as const;
    };
    let prev = null;
    for (let j = Math.floor(z) - 80; j <= Math.floor(z) + 80; j++) {
      const next = section(j);
      if (prev && next) {
        path(
          [prev[0], prev[3], next[3], next[0]],
          night ? "#a0c7ee35" : "#ffffff5c",
        );
        const k = (next[0][1] - horizon) / elevation;
        for (const i of [1, 2] as const)
          path([prev[i], next[i]], ice[3] + "72", Math.max(0.5, k * 0.08));
        if (j % 9 === 0) {
          for (const [u, v] of [next[0], next[3]]) {
            ctx.fillStyle = ice[3];
            ctx.fillRect(u - 0.04 * k, v - 0.65 * k, 0.08 * k, 0.65 * k);
            ctx.fillStyle = "#b28a64";
            ctx.fillRect(u - 0.055 * k, v - 0.75 * k, 0.11 * k, 0.17 * k);
          }
        }
      }
      prev = next;
    }
    const rocks = [];
    for (let i = Math.floor(x / 14) - 7; i <= Math.floor(x / 14) + 7; i++) {
      for (let j = Math.floor(z / 14) - 7; j <= Math.floor(z / 14) + 7; j++) {
        const dx = 14 * i - x,
          dz = 14 * j - z;
        const a = dx * c - dz * s,
          d = dx * s + dz * c + chase;
        if (d < 4 || Math.abs(a) > ((d * width) / focal) * 0.6 + 8) continue;
        const h = 1.8 + 5 * Math.sin(i * 30 + j * 17) ** 2;
        if (i % 4 === 0 && (j - 2) % 8 === 0)
          rocks.push({ a, d, h, arch: true });
        else if (i % 4 !== 0) rocks.push({ a, d, h, arch: false });
      }
    }
    for (const { a, d, h, arch } of rocks.sort((a, b) => b.d - a.d)) {
      const [u, v] = project(a, 0, d),
        k = focal / d;
      ctx.save();
      ctx.globalAlpha = Math.max(0, Math.min(1, (112 - d) / 80));
      ctx.translate(u, v);
      ctx.scale(k, k);
      if (arch) {
        path(
          [
            [-9, 0],
            [-8, -7],
            [-4, -10],
            [4, -10],
            [8, -7],
            [9, 0],
            [5, 0],
            [4, -5],
            [2, -7],
            [-2, -7],
            [-4, -5],
            [-5, 0],
          ],
          ice[2],
        );
        path(
          [
            [-9, 0],
            [-8, -7],
            [-4, -10],
            [4, -10],
            [8, -7],
            [3, -8],
            [-4, -8],
            [-6, -5],
          ],
          ice[0],
        );
        path(
          [
            [-5, 0],
            [-4, -5],
            [-2, -7],
            [2, -7],
            [-1, -6],
            [-3, -4],
            [-4, 0],
          ],
          ice[3],
        );
        path(
          [
            [4, -10],
            [8, -7],
            [9, 0],
            [6, -5],
          ],
          ice[1],
        );
      } else {
        path(
          [
            [-6, 0],
            [-4, -h * 0.73],
            [1, -h],
            [4, -h * 0.7],
            [6, 0],
          ],
          ice[2],
        );
        path(
          [
            [1, -h],
            [4, -h * 0.7],
            [6, 0],
            [2, 0],
          ],
          ice[3],
        );
        path(
          [
            [-5, -h * 0.34],
            [-4, -h * 0.73],
            [1, -h],
            [-1, 0],
          ],
          ice[1],
        );
        path(
          [
            [-4, -h * 0.73],
            [1, -h],
            [4, -h * 0.7],
            [0.4, -h * 0.83],
            [-2, -h * 0.54],
          ],
          ice[0],
        );
      }
      ctx.restore();
    }
    if (lights)
      path(
        [
          project(-1, 0, chase + 1),
          project(-5, 0, chase + 14),
          project(5, 0, chase + 14),
          project(1, 0, chase + 1),
        ],
        "#fff5ce88",
      );
    if (scanning || scan === 100) {
      const progress = scan / 100;
      const ring = (r: number, offset = 0) =>
        Array.from({ length: 81 }, (_, i) => {
          const t = (2 * Math.PI * i) / 80 + offset;
          return project(Math.cos(t) * r, 0.06, chase + Math.sin(t) * r);
        });
      const radius = 1.9 + progress * 1.68;
      const points = ring(radius, progress * 4 * Math.PI);
      path(points, "#009dff33");
      path(points, "#378cd0", 1.5);
      path(ring(radius * 0.78), "#93dcff", 1);
      if (scanning)
        path([project(0, 0.1, chase), ...points.slice(0, 9)], "#0065ff77");
    }
    // A distant survey vehicle in metres. Keep the wheels in contact with the
    // snow and let the suspension absorb small variations in terrain.
    const [u, v] = project(0, 0, chase);
    ctx.save();
    ctx.translate(u, v);
    ctx.globalAlpha = 0.88;
    const scale = focal / chase;
    ctx.scale(scale, scale);
    disc(-0.36, -0.05, 1.85, "#24406440", 0.17);
    for (const side of [-1, 1]) {
      for (let axle = 0; axle < 3; axle++) {
        disc(
          side * 0.94 + axle * 0.12,
          -0.34 - axle * 0.26,
          0.24,
          "#253849",
          1.42,
        );
      }
    }
    if (!props.reducedMotion) ctx.translate(0, 0.035 * Math.sin(distance * 4));
    const body = ctx.createLinearGradient(0, -2.1, 0, -0.42);
    body.addColorStop(0, "#e6eff5");
    body.addColorStop(1, "#526a7f");
    ctx.fillStyle = body;
    ctx.beginPath();
    ctx.roundRect(-1.1, -1.9, 2.2, 1.48, 0.15);
    ctx.fill();
    path(
      [
        [-1.04, -1.89],
        [-0.67, -2.22],
        [1.13, -2.22],
        [1.32, -2.02],
        [1.06, -1.86],
      ],
      "#d7e5ee",
    );
    path(
      [
        [1.06, -1.88],
        [1.32, -2.02],
        [1.43, -1.02],
        [1.06, -0.45],
      ],
      "#40596f",
    );
    ctx.fillStyle = "#253f55";
    ctx.fillRect(-0.93, -1.72, 1.86, 0.5);
    ctx.fillRect(-1.15, -0.63, 2.3, 0.2);
    ctx.fillRect(0.77, -2.66, 0.045, 0.52);
    ctx.fillStyle = scanning ? "#c3ffff" : "#526478";
    ctx.fillRect(-0.39, -2.35, 0.77, 0.15);
    ctx.fillStyle = lights ? "#fff4cc" : "#a6796c";
    for (const side of [-1, 1]) ctx.fillRect(side * 0.87 - 0.1, -0.9, 0.2, 0.1);
    ctx.restore();
    report({
      cruise,
      distance: Math.floor(distance),
      scan: Math.floor(scan),
      lights,
      scanning,
    });
  }
  function wake() {
    if (!closed && !frame && !document.hidden)
      frame = requestAnimationFrame(tick);
  }
  function tick(now: number) {
    frame = 0;
    if (closed || document.hidden) return;
    if (
      last &&
      now - last < (props.lowPower ? 48 : props.reducedMotion ? 40 : 16)
    )
      return wake();
    const dt = last ? Math.min(0.1, (now - last) / 1000) : 0.035;
    last = now;
    let step = 0;
    if (cruise) {
      // Steer towards the nearest lane, then track its tangent without snapping
      // the camera when cruise resumes after manual driving.
      const target = Math.round(x / 56) * 56 + routeX(z + 5);
      const delta = Math.atan2(target - x, 5) - heading;
      const turn = Math.atan2(Math.sin(delta), Math.cos(delta));
      heading += Math.max(-dt, Math.min(dt, turn * dt * 3));
      step = cruiseSpeed * dt * Math.max(0, Math.cos(turn));
    } else {
      const turn = Number(held.has("d")) - Number(held.has("a"));
      heading += turn * dt * 1.25;
      step = (Number(held.has("w")) - Number(held.has("s"))) * dt * 5;
    }
    x += Math.sin(heading) * step;
    z += Math.cos(heading) * step;
    distance += Math.abs(step);
    if (scanning) {
      scan = Math.min(100, scan + dt * 25);
      scanning = scan < 100;
    }
    draw();
    if (cruise || held.size || scanning) wake();
    else last = 0;
  }
  const resize = new ResizeObserver(() => {
    const w = canvas.clientWidth,
      h = canvas.clientHeight;
    if (!w || !h) return;
    const scale = Math.min(
      devicePixelRatio,
      Math.sqrt((props.lowPower ? 360000 : 1150000) / (w * h)),
    );
    width = canvas.width = Math.round(w * scale);
    height = canvas.height = Math.round(h * scale);
    horizon = Math.round(height * 0.44);
    focal = Math.min(width * 0.85, height * 0.69);
    wake();
  });
  resize.observe(canvas);
  function down(key: string) {
    if (movement.includes(key)) {
      cruise = false;
      held.add(key);
    }
    if (key === "c" && !held.size) cruise = !cruise;
    if (key === "l") lights = !lights;
    if (key === "e" && !scanning) {
      scanning = true;
      scan = 0;
    }
    if (key === "r") {
      x = z = heading = distance = scan = 0;
      cruise = false;
      scanning = false;
      held.clear();
    }
    if (key === "h" && window.AudioContext) {
      audio ??= new AudioContext();
      void audio.resume();
      const osc = audio.createOscillator(),
        gain = audio.createGain();
      osc.type = "triangle";
      osc.frequency.value = 330;
      gain.gain.value = 0.09;
      gain.gain.exponentialRampToValueAtTime(0.001, audio.currentTime + 0.25);
      osc.connect(gain).connect(audio.destination);
      osc.start();
      osc.stop(audio.currentTime + 0.26);
    }
    wake();
  }
  const stop = () => {
    cruise = false;
    held.clear();
    cancelAnimationFrame(frame);
    frame = last = 0;
    if (scanning || !document.hidden) wake();
  };
  window.addEventListener("blur", stop);
  document.addEventListener("visibilitychange", stop);
  return {
    down,
    up: (key: string) => held.delete(key),
    dispose() {
      closed = true;
      stop();
      resize.disconnect();
      void audio?.close();
      window.removeEventListener("blur", stop);
      document.removeEventListener("visibilitychange", stop);
    },
  };
}

function Glacier(props: SceneProps) {
  const dialog = React.useRef<HTMLDialogElement>(null);
  const canvas = React.useRef<HTMLCanvasElement>(null);
  const driver = React.useRef<ReturnType<typeof expedition> | null>(null);
  const [active, setActive] = React.useState(false);
  const [hud, setHud] = React.useState({
    cruise: false,
    distance: 0,
    scan: 0,
    lights: false,
    scanning: false,
  });
  React.useEffect(() => {
    if (!active || !canvas.current) return;
    const runtime = expedition(canvas.current, props, (next) =>
      setHud((prev) =>
        prev.cruise === next.cruise &&
        prev.distance === next.distance &&
        prev.scan === next.scan &&
        prev.lights === next.lights &&
        prev.scanning === next.scanning
          ? prev
          : next,
      ),
    );
    driver.current = runtime;
    return () => {
      runtime.dispose();
      driver.current = null;
    };
  }, [active, props.lowPower, props.isDark, props.reducedMotion]);
  const key = (event: React.KeyboardEvent, press: boolean) => {
    if (event.key === "Escape") {
      event.stopPropagation();
      return;
    }
    const code = directions[event.key] ?? event.key.toLowerCase();
    if (
      ![...movement, "c", "l", "h", "e", "r"].includes(code) ||
      event.metaKey ||
      event.ctrlKey
    )
      return;
    event.preventDefault();
    event.stopPropagation();
    if (!press) driver.current?.up(code);
    else if (!event.repeat) driver.current?.down(code);
  };
  const button = {
    borderRadius: 14,
    border: "1px solid #ffffff75",
    background: "#102b45ea",
    color: "white",
    minHeight: 44,
    minWidth: 44,
    padding: "0 11px",
    touchAction: "none",
    cursor: "pointer",
    fontSize: 13,
    fontWeight: 600,
  };
  return (
    <>
      <button
        type="button"
        aria-label="探索冰原"
        title="探索冰原"
        onClick={() => {
          dialog.current?.showModal();
          setActive(true);
        }}
        style={{
          background: "#ffffffeb",
          color: "#184975",
          border: "1px solid #468fbd55",
          width: props.embedded ? 106 : 32,
          height: props.embedded ? 40 : 32,
          borderRadius: 22,
          cursor: "pointer",
          display: "flex",
          gap: 6,
          alignItems: "center",
          justifyContent: "center",
          fontSize: 13,
          fontWeight: 600,
        }}
      >
        <svg
          width="19"
          height="19"
          viewBox="0 0 24 24"
          fill="none"
          stroke="currentColor"
          strokeWidth="1.7"
          strokeLinejoin="round"
        >
          <path d="M2 19 10 5l8 14zm12-6 3-5 5 11h-4M7 11l3 2 3-2" />
          <circle cx="18" cy="4" r="2" fill="#fc862e" stroke="none" />
        </svg>
        {props.embedded && "探索冰原"}
      </button>
      <dialog
        ref={dialog}
        aria-label="冰原行者"
        onClose={() => setActive(false)}
        onKeyDown={(e) => key(e, true)}
        onKeyUp={(e) => key(e, false)}
        style={{
          width: "min(1120px,96vw)",
          height: "min(740px,94dvh)",
          maxWidth: "none",
          maxHeight: "none",
          margin: "auto",
          padding: 0,
          border: "none",
          borderRadius: 22,
          background: "#b2dbef",
          overflow: "hidden",
          boxShadow: "0 24px 80px #172f5080",
        }}
      >
        {active && (
          <div
            style={{
              height: "100%",
              position: "relative",
              isolation: "isolate",
              userSelect: "none",
            }}
          >
            <canvas
              aria-label="六轮探测车"
              ref={canvas}
              style={{
                position: "absolute",
                inset: 0,
                width: "100%",
                height: "100%",
                zIndex: -1,
              }}
            />
            <div
              style={{
                position: "absolute",
                top: 12,
                left: 12,
                right: 12,
                display: "flex",
                alignItems: "start",
                justifyContent: "space-between",
              }}
            >
              <div
                style={{
                  padding: "11px 15px",
                  borderRadius: 16,
                  background: "#f5fcffeb",
                  color: "#143957",
                  fontSize: 13,
                }}
              >
                <strong>冰原行者　{hud.distance} m</strong>
                <div
                  style={{
                    marginTop: 4,
                    color: "#1261bb",
                    fontFamily: "monospace",
                  }}
                >
                  LiDAR　{hud.scan}% {hud.scan === 100 ? "完成" : ""}
                </div>
                <div style={{ marginTop: 6, height: 3, background: "#bfd7ea" }}>
                  <div
                    style={{
                      width: `${hud.scan}%`,
                      background: "#087aff",
                      height: 3,
                    }}
                  />
                </div>
              </div>
              <button
                style={{
                  ...button,
                  background: hud.cruise ? "#075dca" : button.background,
                }}
                aria-pressed={hud.cruise}
                title="沿雪道巡航，按方向键接管驾驶"
                onClick={() => driver.current?.down("c")}
              >
                {hud.cruise ? "暂停" : "巡航"} C
              </button>
              <button style={button} onClick={() => dialog.current?.close()}>
                退出
              </button>
            </div>
            <div
              style={{
                position: "absolute",
                bottom: 14,
                left: 12,
                right: 12,
                display: "flex",
                gap: 12,
                justifyContent: "space-between",
                alignItems: "end",
              }}
            >
              <div
                style={{
                  display: "grid",
                  gridTemplateColumns: "repeat(3,44px)",
                  gap: 4,
                }}
              >
                {movement.map((code, i) => (
                  <button
                    key={code}
                    style={{
                      ...button,
                      gridColumn: [2, 1, 2, 3][i],
                      gridRow: i ? 2 : 1,
                    }}
                    aria-label={["前进", "左转", "倒车", "右转"][i]}
                    onContextMenu={(e) => e.preventDefault()}
                    onPointerDown={(e) => {
                      e.currentTarget.setPointerCapture(e.pointerId);
                      driver.current?.down(code);
                    }}
                    onLostPointerCapture={() => driver.current?.up(code)}
                  >
                    {code.toUpperCase()}
                  </button>
                ))}
              </div>
              <div
                style={{
                  display: "flex",
                  gap: 5,
                  flexWrap: "wrap",
                  justifyContent: "end",
                  maxWidth: "55%",
                }}
              >
                {[
                  ["l", "车灯"],
                  ["h", "鸣笛"],
                  ["r", "复位"],
                  ["e", "扫描"],
                ].map(([code, label]) => (
                  <button
                    key={code}
                    style={{
                      ...button,
                      background:
                        code === "e" || (code === "l" && hud.lights)
                          ? "#075dca"
                          : "#102b45ea",
                    }}
                    onClick={() => driver.current?.down(code)}
                  >
                    {label} {code.toUpperCase()}
                  </button>
                ))}
              </div>
            </div>
          </div>
        )}
      </dialog>
    </>
  );
}

export default defineClientPlugin({
  activate(ctx) {
    ctx.ui.replaceRegion(
      `theme.explore:${ctx.manifest.contributes.themes[0].id}`,
      Glacier,
    );
  },
});
