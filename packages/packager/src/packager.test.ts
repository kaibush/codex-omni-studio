import { describe, expect, it } from "vitest";
import { buildOmniPackage, unpackOmniPackage } from "./index.js";

describe("@omni-studio/packager", () => {
  it("packs, compresses, verifies SHA-256 integrity, and rejects path traversal", () => {
    const { archiveBuffer, bundle } = buildOmniPackage({
      manifest: {
        schemaVersion: 3,
        id: "kaibush.arc-sidebar",
        name: "Arc 空间侧栏",
        version: "1.2.0",
        kind: "ui-region",
        author: "kaibush",
        description: "Replaces the default sidebar with Arc-style spaces",
        overrides: ["@omni-builtin/sidebar"],
        permissions: ["ui:regions:override"],
        entrypoints: { client: "dist/client.mjs" }
      },
      files: {
        "dist/client.mjs": {
          encoding: "utf8",
          content: "export default { activate(ctx) {} };"
        }
      }
    });

    expect(archiveBuffer.byteLength).toBeGreaterThan(50);
    const unpacked = unpackOmniPackage(archiveBuffer);
    expect(unpacked.manifest.id).toBe("kaibush.arc-sidebar");
    expect(unpacked.sha256).toBe(bundle.sha256);
    expect(unpacked.files["dist/client.mjs"]?.content).toContain("activate");

    expect(() =>
      buildOmniPackage({
        manifest: bundle.manifest,
        files: {
          "../etc/passwd": { encoding: "utf8", content: "bad" }
        }
      })
    ).toThrow(/Unsafe/);
  });
});

it("embeds both offline frames only when the shipped GLSL still matches", async () => {
  const { FRAG_3D_GLACIER_RECON } = await import("@codex-omni/plugin-sdk/studio");
  const { archiveBuffer } = buildOmniPackage({
    manifest: {
      schemaVersion: 3, id: "demo.glacier", name: "Glacier", version: "1.0.0",
      kind: "theme", author: "studio", description: "Offline scene",
      contributes: { shaders: [{ id: "scene", name: "Scene", fragmentShader: FRAG_3D_GLACIER_RECON.trim() }] }
    }, files: {}
  });
  const { manifest, files } = unpackOmniPackage(archiveBuffer);
  const shader = manifest.contributes.shaders[0]!;
  expect(shader.posters).toBeDefined();
  for (const path of Object.values(shader.posters!)) {
    expect(Buffer.from(files[path]!.content, "base64").toString("ascii", 8, 12)).toBe("WEBP");
  }
  shader.fragmentShader += "\n// edited";
  expect(buildOmniPackage({ manifest, files: {} }).bundle.manifest.contributes.shaders[0]?.posters).toBeUndefined();
});
