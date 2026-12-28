import { OmniKernel, OmniPluginManifestSchema } from "@codex-omni/plugin-sdk";
import { expect, it } from "vitest";
import plugin, {
  backgroundTunerCss,
  DEFAULT_TUNER_VALUES,
  normalizeTunerValues
} from "./background-tuner";

it("clamps settings safely and emits empty CSS when untouched", () => {
  expect(backgroundTunerCss(DEFAULT_TUNER_VALUES)).toBe("");
  expect(backgroundTunerCss({ opacity: 60, brightness: 120 }, { bypass: true })).toBe("");

  const normalized = normalizeTunerValues({
    opacity: -20,
    brightness: 999,
    contrast: 10,
    saturate: NaN,
    blur: "99; } body {" as unknown as number
  });
  expect(normalized).toEqual({
    opacity: 0,
    brightness: 160,
    contrast: 60,
    saturate: 100,
    blur: 0
  });

  const css = backgroundTunerCss({ opacity: 68, brightness: 112, contrast: 94, saturate: 120, blur: 8 });
  expect(css).toContain("[data-canvas-bg-media] > *");
  expect(css).toContain("[data-ambient-scene]");
  expect(css).toContain(".sim-shader-canvas");
  expect(css).toContain("opacity: 0.68 !important;");
  expect(css).toContain("brightness(1.12) contrast(0.94) saturate(1.20) blur(8px) !important;");
  expect(css).toContain("transform: scale(1.036) !important;");
  expect(css).not.toMatch(/body|NaN/);
});

it("registers statusbar trigger, slash command, live CSS injection and clean dispose", async () => {
  const kernel = new OmniKernel({ enforcePermissions: true });
  const manifest = OmniPluginManifestSchema.parse({
    schemaVersion: 3,
    id: "official.background-tuner",
    name: "背景调光台",
    author: "test",
    description: "test",
    version: "1.0.0",
    kind: "ui-region",
    permissions: ["ui:theme", "ui:statusbar", "ui:workbench"],
    inject: ["omni.theme"]
  });

  const styles: string[] = [];
  kernel.provideCoreService("omni.theme", {
    resolvedPolarity: "light",
    injectCss(css: string) {
      styles.push(css);
      return () => {
        const idx = styles.indexOf(css);
        if (idx >= 0) styles.splice(idx, 1);
      };
    }
  });

  kernel.registerPlugin({
    manifest,
    loader: () => plugin,
    settings: { opacity: 75, brightness: 110, contrast: 100, saturate: 100, blur: 4 }
  });
  await kernel.start();

  expect(styles).toHaveLength(1);
  expect(styles[0]).toContain("opacity: 0.75 !important;");
  expect(styles[0]).toContain("brightness(1.10)");
  expect(styles[0]).toContain("blur(4px)");
  expect(kernel.regions.getSlotItems("statusbar:right").some((item) => item.id === "bg-tuner-trigger")).toBe(true);

  const menu = () => kernel.regions.getSlotItems<{ command: string }>("menu:header/more");
  expect(menu().map(entry => entry.item)).toMatchObject([
    { command: "bg-tuner.toggle", label: "背景调光台", icon: "sliders-horizontal" }
  ]);
  const toggle1 = await kernel.executeCommand<{ open: boolean }>(menu()[0]!.item.command);
  expect(toggle1.open).toBe(true);
  const toggle2 = await kernel.executeSlashCommand<{ open: boolean }>("/bg-tune");
  expect(toggle2.open).toBe(false);

  kernel.updatePluginSettings(manifest.id, { opacity: 100, brightness: 100, contrast: 100, saturate: 100, blur: 0 });
  expect(styles).toHaveLength(0);

  kernel.updatePluginSettings(manifest.id, { opacity: 50, brightness: 85, contrast: 105, saturate: 90, blur: 0 });
  expect(styles).toHaveLength(1);
  expect(styles[0]).toContain("opacity: 0.50 !important;");

  await kernel.setPluginEnabled(manifest.id, false);
  expect(menu()).toHaveLength(0);
  expect(styles).toHaveLength(0);

  await kernel.setPluginEnabled(manifest.id, true);
  expect(menu()).toHaveLength(1);
  expect(styles).toHaveLength(1);

  await kernel.dispose();
  expect(styles).toHaveLength(0);
});
