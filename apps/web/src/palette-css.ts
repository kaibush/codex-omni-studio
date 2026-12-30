import { formatHex, formatRgb, parse, rgb } from "culori";
import parseCss from "postcss/lib/parse";
import { themeTokens, type Palettes } from "./palette";

export const MAX_CSS_SIZE = 128 * 1024;

function readColor(value: string) {
  const input = /^[-+\d.]+(?:deg)?\s+[\d.]+%\s+[\d.]+%/.test(value)
    ? "hsl(" + value + ")"
    : value;
  const color = parse(input);
  if (!color) return;
  const converted = rgb(color);
  if (
    ![converted.r, converted.g, converted.b, converted.alpha ?? 1].every(
      Number.isFinite,
    )
  )
    return;
  return (color.alpha ?? 1) < 1 ? formatRgb(converted) : formatHex(converted);
}

export function importPaletteCss(source: string, current: Palettes) {
  if (source.length > MAX_CSS_SIZE)
    throw new Error("请只粘贴配色部分，最多 128 KB。");
  let root;
  try {
    root = parseCss(source);
  } catch {
    throw new Error("CSS 语法有误，请检查花括号和分号。");
  }
  const colorKeys = new Set(Object.keys(themeTokens(current.light, false)));
  const palettes = { light: { ...current.light }, dark: { ...current.dark } };
  const counts = { light: 0, dark: 0 };
  let radiusPx: number | undefined;
  root.walkRules((rule) => {
    const mode =
      rule.selector === ":root"
        ? "light"
        : rule.selector === ".dark"
          ? "dark"
          : null;
    if (!mode) return;
    // Support Tailwind v3 @layer base while skipping conditional and nested selectors.
    const parent = rule.parent;
    if (
      parent !== root &&
      !(
        parent?.type === "atrule" &&
        parent.name === "layer" &&
        parent.parent === root
      )
    )
      return;
    for (const node of rule.nodes) {
      if (node.type !== "decl") continue;
      const key =
        node.prop === "--sidebar-background" ? "--sidebar" : node.prop;
      const value = node.value.trim();
      if (key === "--radius" && mode === "light") {
        const match = /^(\d*\.?\d+)(px|rem)$/.exec(value);
        if (value === "0") radiusPx = 0;
        else if (match)
          radiusPx = Math.min(
            24,
            Number(match[1]) * (match[2] === "rem" ? 16 : 1),
          );
      }
      if (!colorKeys.has(key)) continue;
      const color = readColor(value);
      if (!color)
        throw new Error(
          rule.selector +
            " 中的 " +
            key +
            " 需要具体颜色值，请检查第 " +
            node.source?.start?.line +
            " 行。",
        );
      palettes[mode][key] = color;
      counts[mode]++;
    }
  });
  if (!counts.light && !counts.dark)
    throw new Error("请粘贴包含 :root 或 .dark 配色变量的 CSS。");
  return { palettes, counts, radiusPx };
}

export function exportPaletteCss(palettes: Palettes, radiusPx: number) {
  const block = (selector: string, entries: Record<string, string>) => {
    const lines = Object.entries(entries).map(
      ([name, value]) => "  " + name + ": " + value + ";",
    );
    return [selector + " {", ...lines, "}"].join("\n");
  };
  return (
    block(":root", { ...palettes.light, "--radius": radiusPx + "px" }) +
    "\n\n" +
    block(".dark", palettes.dark) +
    "\n"
  );
}
