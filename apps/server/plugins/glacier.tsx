import React from "react";
import { defineClientPlugin } from "@codex-omni/plugin-sdk";

type SceneProps = {
  embedded?: boolean;
  isDark: boolean;
  lowPower: boolean;
  reducedMotion: boolean;
};
const movement = ["w", "a", "s", "d"];
type Telemetry = {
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
    speed = 0,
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
  const ice = night
    ? ["#e3e5ff", "#9ebce7", "#607fb9", "#364f88"]
    : ["#f8fffd", "#abdef7", "#61addd", "#327ab4"];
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
    sky.addColorStop(0, night ? "#27376f" : "#298bd4");
    sky.addColorStop(1, night ? "#f6abc1" : "#e2fcff");
    ctx.fillStyle = sky;
    ctx.fillRect(0, 0, width, horizon + 1);
    // Two translucent curtains, built once per requested frame, not per column.
    for (const phase of [0, 0.48]) {
      const band = ctx.createLinearGradient(0, 0, 0, horizon * 0.6);
      band.addColorStop(0, "#30ffc000");
      band.addColorStop(0.75, "#66ffd580");
      band.addColorStop(1, "#adffd52b");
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
    const r = Math.min(width, height) * 0.095;
    ctx.save();
    ctx.translate(width * (0.66 - 0.17 * Math.sin(heading)), horizon * 0.43);
    ctx.rotate(-0.27);
    disc(0, 0, r, "#ffdf9d");
    ctx.strokeStyle = "#fff9da";
    ctx.lineWidth = r * 0.1;
    ctx.beginPath();
    ctx.ellipse(0, 0, r * 1.8, r * 0.24, 0, -0.97, 4.13);
    ctx.stroke();
    ctx.restore();
    for (let i = -1; i < 13; i++) {
      const offset = heading * 1.2;
      const u = (width * (i - (offset - Math.floor(offset)))) / 10;
      const v =
        horizon * (0.49 + 0.34 * Math.sin((i + Math.floor(offset)) * 4.1) ** 2);
      path(
        [
          [u - width * 0.2, horizon + 1],
          [u, v],
          [u + width * 0.14, horizon + 1],
        ],
        ice[1],
      );
      path(
        [
          [u, v],
          [u + width * 0.14, horizon + 1],
          [u + width * 0.035, horizon + 1],
        ],
        ice[2],
      );
      path(
        [
          [u - width * 0.07, v * 0.65 + horizon * 0.35],
          [u, v],
          [u + width * 0.05, v * 0.65 + horizon * 0.35],
          [u, v * 0.79 + horizon * 0.21],
        ],
        ice[0],
      );
    }
    const ground = ctx.createLinearGradient(0, horizon, 0, height);
    ground.addColorStop(0, ice[0]);
    ground.addColorStop(1, ice[1]);
    ctx.fillStyle = ground;
    ctx.fillRect(0, horizon, width, height);
    const c = Math.cos(heading),
      s = Math.sin(heading);
    const project = (a: number, b: number, d: number) => [
      width / 2 + (focal * a) / d,
      horizon + (focal * (3.45 - b)) / d,
    ];
    // Camera is 8 m behind the rover. Terrain repeats on a fixed world grid.
    const rocks = [];
    for (let i = Math.floor(x / 14) - 7; i <= Math.floor(x / 14) + 7; i++) {
      for (let j = Math.floor(z / 14) - 7; j <= Math.floor(z / 14) + 7; j++) {
        const dx = 14 * i - x,
          dz = 14 * j - z;
        const a = dx * c - dz * s,
          d = dx * s + dz * c + 8;
        if (d < 4 || Math.abs(a) > ((d * width) / focal) * 0.6 + 8) continue;
        const h = 3 + 9 * Math.sin(i * 30 + j * 17) ** 2;
        const [u, v] = project(a, 0, d);
        if (i % 4 === 0 && (j - 2) % 8 === 0)
          rocks.push({ a, d, h, arch: true });
        else if (i % 4 !== 0) rocks.push({ a, d, h, arch: false });
        else
          path(
            [
              [u, v],
              [u + (10 * focal) / d, v - 2],
              [u + (2 * focal) / d, v + (focal / d) * 0.18],
            ],
            ice[2] + "77",
          );
      }
    }
    for (const { a, d, h, arch } of rocks.sort((a, b) => b.d - a.d)) {
      const [u, v] = project(a, 0, d),
        k = focal / d;
      ctx.save();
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
          project(-1, 0, 10),
          project(-5, 0, 24),
          project(5, 0, 24),
          project(1, 0, 10),
        ],
        "#fff8aaac",
      );
    if (scanning || scan === 100) {
      const progress = scan / 100;
      const ring = (r: number, offset = 0) =>
        Array.from({ length: 81 }, (_, i) => {
          const t = (2 * Math.PI * i) / 80 + offset;
          return project(Math.cos(t) * r, 0.06, 8 + Math.sin(t) * r);
        });
      const radius = 1.9 + progress * 1.68;
      const points = ring(radius, progress * 4 * Math.PI);
      path(points, "#009dff33");
      path(points, "#0575ff", 3);
      path(ring(radius * 0.78), "#66edff", 2);
      if (scanning)
        path([project(0, 0.1, 8), ...points.slice(0, 9)], "#0065ff77");
    }
    const [u, v] = project(0, 0, 8);
    ctx.save();
    ctx.translate(u, v);
    const scale = Math.min(width * 0.00178, height * 0.00126);
    ctx.scale(scale, scale);
    disc(0, -6, 150, "#1b59985a", 0.16);
    for (const sign of [-1, 1]) {
      path(
        [
          [sign * 57, -4],
          [sign * 96, -4],
          [sign * 184, 196],
          [sign * 111, 196],
        ],
        "#4583a844",
      );
    }
    // Low-poly rear three-quarter view, three axles and independent wheel treads.
    const wheel = (a: number, b: number, k: number) => {
      ctx.save();
      ctx.translate(a, b);
      ctx.scale(k, k);
      ctx.fillStyle = "#122439";
      ctx.beginPath();
      ctx.roundRect(-20, -30, 40, 60, 10);
      ctx.fill();
      ctx.fillStyle = "#39516b";
      for (let n = 0; n < 6; n++)
        ctx.fillRect(-16, -26 + ((n * 9 + distance * 24) % 54), 29, 3);
      ctx.translate(14, 0);
      ctx.scale(0.54, 1);
      disc(0, 0, 30, "#163148");
      disc(0, 0, 19, "#7797ad");
      disc(0, 0, 14, "#1b3950");
      disc(0, 0, 7, "#ffce65");
      ctx.restore();
    };
    wheel(-95, -28, 1);
    wheel(-66, -52, 0.88);
    wheel(-38, -71, 0.77);
    path(
      [
        [-116, -43],
        [-83, -103],
        [40, -119],
        [111, -60],
        [37, -15],
        [-86, -19],
      ],
      "#12324a",
    );
    path(
      [
        [-104, -46],
        [-100, -96],
        [-66, -129],
        [24, -146],
        [82, -129],
        [118, -77],
        [38, -44],
      ],
      "#eb6127",
    );
    path(
      [
        [-100, -96],
        [-66, -129],
        [32, -130],
        [51, -93],
      ],
      "#ffbd51",
    );
    path(
      [
        [32, -130],
        [82, -129],
        [118, -77],
        [51, -93],
      ],
      "#ff9029",
    );
    path(
      [
        [-86, -101],
        [-62, -123],
        [22, -124],
        [38, -101],
      ],
      "#173d58",
    );
    path(
      [
        [-83, -102],
        [-60, -121],
        [-12, -122],
        [-47, -102],
      ],
      "#3881a2",
    );
    path(
      [
        [46, -123],
        [75, -123],
        [94, -99],
        [61, -97],
      ],
      "#235775",
    );
    path(
      [
        [51, -93],
        [118, -77],
        [124, -55],
        [31, -34],
      ],
      "#af4027",
    );
    path(
      [
        [-105, -56],
        [45, -58],
        [42, -32],
        [-104, -32],
      ],
      "#294158",
    );
    path(
      [
        [-109, -57],
        [48, -59],
        [52, -52],
        [-110, -48],
      ],
      "#b6ced1",
    );
    path(
      [
        [-105, -87],
        [43, -89],
        [44, -75],
        [-105, -73],
      ],
      "#902821",
    );
    path(
      [
        [-97, -84],
        [37, -86],
        [37, -79],
        [-97, -77],
      ],
      lights ? "#fff1b3" : "#ff5440",
    );
    ctx.fillStyle = "#193650";
    ctx.fillRect(-73, -138, 112, 9);
    ctx.fillRect(-58, -189, 4, 56);
    path(
      [
        [-55, -189],
        [-18, -182],
        [-55, -170],
      ],
      "#fd5c23",
    );
    ctx.fillStyle = "#194663";
    ctx.fillRect(-26, -147, 36, 10);
    ctx.fillStyle = scanning ? "#00f5ff" : "#efb348";
    ctx.fillRect(-22, -152, 28, 7);
    wheel(103, -69, 0.78);
    wheel(81, -47, 0.9);
    wheel(47, -24, 1.05);
    ctx.restore();
    report({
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
    const turn = Number(held.has("d")) - Number(held.has("a"));
    heading += turn * dt * 1.25;
    speed = (Number(held.has("w")) - Number(held.has("s"))) * 10;
    x += Math.sin(heading) * dt * speed;
    z += Math.cos(heading) * dt * speed;
    distance += Math.abs(speed) * dt;
    if (scanning) {
      scan = Math.min(100, scan + dt * 25);
      scanning = scan < 100;
    }
    draw();
    if (held.size || scanning) wake();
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
    if (movement.includes(key)) held.add(key);
    if (key === "l") lights = !lights;
    if (key === "e" && !scanning) {
      scanning = true;
      scan = 0;
    }
    if (key === "r") {
      x = z = heading = distance = scan = 0;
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
    distance: 0,
    scan: 0,
    lights: false,
    scanning: false,
  });
  React.useEffect(() => {
    if (!active || !canvas.current) return;
    const runtime = expedition(canvas.current, props, (next) =>
      setHud((prev) =>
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
      ![...movement, "l", "h", "e", "r"].includes(code) ||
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
