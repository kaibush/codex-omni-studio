import { describe, expect, it } from "vitest";
import { ALL_36_OMNI_THEMES } from "@codex-omni/plugin-sdk/studio";
import { buildFullThemeArtifacts, configFromBuiltinTheme } from "./ThemeStudioPanel";

describe("Studio theme export", () => {
  it("exports all presets with scoped CSS and no startup changes to host preferences", () => {
    for (const preset of ALL_36_OMNI_THEMES) {
      const cfg = configFromBuiltinTheme(preset);
      cfg.mobileViewMode = "dropdown";
      cfg.workbenchDensity = "compact";
      const { manifest, styleCss, clientTsx } = buildFullThemeArtifacts(cfg, preset);
      const theme = manifest.contributes.themes[0]!;
      expect(theme.headerConfig?.mobileViewMode).toBe("dropdown");
      expect(theme.layoutConfig?.workbenchDensity).toBe("compact");
      expect(theme.homeStyle).toBe(preset.homeStyle);
      expect(styleCss).toContain(`[data-ui-theme="${theme.id}"]`);
      expect(clientTsx).not.toMatch(/setActiveTheme|dispatchEvent/);
      if (manifest.contributes.shaders.length) expect(manifest.contributes.shaders[0]?.id).toBe(theme.scene);
    }
  });
});
