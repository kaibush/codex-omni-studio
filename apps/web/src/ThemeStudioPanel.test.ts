import { describe, expect, it } from "vitest";
import { importPaletteCss, exportPaletteCss } from "./palette-css";
import { STUDIO_PRESETS } from "@codex-omni/plugin-sdk/studio";
import {
  buildFullThemeArtifacts,
  configFromBuiltinTheme,
} from "./ThemeStudioPanel";

describe("Studio theme export", () => {
  it("exports all presets with scoped CSS and no startup changes to host preferences", () => {
    for (const preset of STUDIO_PRESETS) {
      const cfg = configFromBuiltinTheme(preset);
      cfg.mobileViewMode = "dropdown";
      cfg.workbenchDensity = "compact";
      const { manifest, styleCss, clientTsx } = buildFullThemeArtifacts(
        cfg,
        preset,
      );
      const theme = manifest.contributes.themes[0]!;
      expect(theme.headerConfig?.mobileViewMode).toBe("dropdown");
      expect(theme.layoutConfig?.workbenchDensity).toBe("compact");
      expect(theme.homeStyle).toBe(preset.homeStyle);
      expect(styleCss).toContain(`[data-ui-theme="${theme.id}"]`);
      expect(clientTsx).not.toMatch(/setActiveTheme|dispatchEvent/);
      if (manifest.contributes.shaders.length)
        expect(manifest.contributes.shaders[0]?.id).toBe(theme.scene);
    }
  });

  it("maps tweakcn variables to both theme polarities, preserving opacity and explicit Omni overrides", () => {
    const preset = STUDIO_PRESETS[0]!;
    const cfg = configFromBuiltinTheme(preset);
    const { palettes, radiusPx } = importPaletteCss(
      `
      @theme inline { --color-primary: var(--primary); }
      @layer base {
        :root { --primary: oklch(0.5 0 0); --card: rgb(255 255 255 / 78%); --radius: .625rem; }
        .dark { --primary: 210 100% 60%; --live-accent: #abc; --sidebar-background: #112233; }
      }
      .demo { --primary: red; }
    `,
      cfg.palettes,
    );
    const bundle = buildFullThemeArtifacts(
      { ...cfg, palettes, radiusPx: radiusPx! },
      preset,
    );
    const { tokens, preview } = bundle.manifest.contributes.themes[0]!;
    expect(tokens.light).toMatchObject({
      "--live-accent": "#636363",
      "--card": "rgba(255, 255, 255, 0.78)",
    });
    expect(tokens.dark).toMatchObject({
      "--primary": "#3399ff",
      "--live-accent": "#aabbcc",
      "--sidebar": "#112233",
    });
    expect(preview.accent).toBe("#aabbcc");
    expect(preview.sidebar).toBe("#112233");
    expect(bundle.styleCss).toContain("--radius: 10px");
    const copy = importPaletteCss(
      exportPaletteCss(palettes, radiusPx!),
      cfg.palettes,
    );
    expect(copy.palettes).toEqual(palettes);
  });

  it("keeps light-only overrides out of the dark theme and follows subsequent edits", () => {
    const preset = STUDIO_PRESETS[0]!;
    const cfg = configFromBuiltinTheme(preset);
    const { palettes } = importPaletteCss(
      ":root { --border: red; --primary: #a00; --font-sans: Arial; }",
      cfg.palettes,
    );
    palettes.light["--primary"] = "#234567";
    const tokens = buildFullThemeArtifacts({ ...cfg, palettes }, preset)
      .manifest.contributes.themes[0]!.tokens;
    expect(tokens.light["--live-accent"]).toBe("#234567");
    expect(tokens.light["--border"]).toBe("#ff0000");
    expect(tokens.light).not.toHaveProperty("--font-sans");
    expect(tokens.dark["--border"]).toBeDefined();
    expect(tokens.dark["--border"]).not.toEqual(tokens.light["--border"]);
    expect(palettes.dark).toEqual(cfg.palettes.dark);
  });

  it("rejects malformed input and unresolved values atomically", () => {
    const { palettes } = configFromBuiltinTheme(STUDIO_PRESETS[0]!);
    const before = structuredClone(palettes);
    for (const source of [
      ":root {",
      "body { --card: red }",
      ".dark { --primary: var(--x) }",
      ":root { --card: red; --background: url(test.png) }",
      ":root { --primary: #abc; --border: invalid }",
    ])
      expect(() => importPaletteCss(source, palettes)).toThrow();
    expect(palettes).toEqual(before);
  });
});
