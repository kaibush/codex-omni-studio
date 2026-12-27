import { OmniKernel, OmniPluginManifestSchema } from "@codex-omni/plugin-sdk";
import { expect, it } from "vitest";
import plugin, { recentPanelCss } from "./recent-sessions-pro";

it("bounds numeric settings and limits styling to the recent navigation landmark", () => {
  const css = recentPanelCss({ side: "invalid", width: -5, opacity: 999, blur: NaN, radius: "0; } body {", theme: "invalid" });
  expect(css).toContain('nav[aria-label="最近对话"]');
  expect(css).toContain("width: 280px");
  expect(css).toContain("right: var(--recent-right)");
  expect(css).toContain("var(--card) 100%");
  expect(css).toContain("blur(12px)");
  expect(css).toContain("border-radius: 16px");
  expect(css).not.toMatch(/body|NaN|--card:|invalid/);
  expect(recentPanelCss({ width: 900, mobile: false })).not.toContain("@media");
});

it("applies saved preferences and releases old styles on updates, suspension and unload", async () => {
  const kernel = new OmniKernel({ enforcePermissions: true });
  const manifest = OmniPluginManifestSchema.parse({
    schemaVersion: 3, id: "official.recent-sessions-pro", name: "Recent", author: "test", description: "test",
    version: "1.0.0", kind: "ui-region", permissions: ["ui:theme"], inject: ["omni.theme"]
  });
  const styles: string[] = [];
  kernel.provideCoreService("omni.theme", {
    injectCss(css: string) {
      styles.push(css);
      return () => { styles.splice(styles.indexOf(css), 1); };
    }
  });
  kernel.registerPlugin({ manifest, loader: () => plugin, settings: { width: 500, side: "left" } });
  await kernel.start();
  expect(styles).toHaveLength(1);
  expect(styles[0]).toContain("width: 500px");
  expect(styles[0]).toContain("left: var(--recent-left)");
  kernel.updatePluginSettings(manifest.id, { blur: 0, shadow: false, opacity: 55, theme: "dark" });
  expect(styles).toHaveLength(1);
  expect(styles[0]).toContain("blur(0px)");
  expect(styles[0]).toContain("box-shadow: none");
  expect(styles[0]).toContain("var(--card) 55%");
  expect(styles[0]).toContain("--card:#1d222c");
  await kernel.setPluginEnabled(manifest.id, false);
  kernel.updatePluginSettings(manifest.id, { width: 600 });
  expect(styles).toHaveLength(0);
  await kernel.setPluginEnabled(manifest.id, true);
  expect(styles).toHaveLength(1);
  expect(styles[0]).toContain("width: 600px");
  await kernel.dispose();
  expect(styles).toHaveLength(0);
});
