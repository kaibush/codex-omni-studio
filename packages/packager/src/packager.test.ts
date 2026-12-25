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
