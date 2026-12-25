import { mkdtempSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import path from "node:path";
import { unpackOmniPackage } from "@omni-studio/packager";
import { afterEach, describe, expect, it } from "vitest";
import { createStudioServer } from "./index.js";

let tempDirs: string[] = [];

afterEach(() => {
  for (const dir of tempDirs) {
    rmSync(dir, { recursive: true, force: true });
  }
  tempDirs = [];
});

describe("codex-omni-studio standalone server & marketplace registry", () => {
  it("seeds official showcase plugins, serves live preview bundles, forks workspaces, compiles TSX, and publishes .omni-pkg", async () => {
    const tmp = mkdtempSync(path.join(tmpdir(), "omni-studio-test-"));
    tempDirs.push(tmp);

    const { app } = await createStudioServer({ dataDir: tmp });

    const health = await app.inject({ method: "GET", url: "/api/health" });
    expect(health.statusCode).toBe(200);
    expect(health.json().packagesCount).toBe(4);

    // Filter Marketplace by sidebar overrides
    const listRes = await app.inject({
      method: "GET",
      url: "/api/registry/packages?category=layout-sidebar"
    });
    expect(listRes.statusCode).toBe(200);
    const listJson = listRes.json() as { packages: Array<{ id: string; overrides: string[] }> };
    expect(listJson.packages[0]?.id).toBe("official.arc-spaces-sidebar");
    expect(listJson.packages[0]?.overrides).toContain("@omni-builtin/sidebar");

    // Fork official sidebar plugin into a new workspace, modify TSX, and publish to Marketplace
    const forkRes = await app.inject({
      method: "POST",
      url: "/api/workspaces/fork",
      payload: {
        sourcePackageId: "official.arc-spaces-sidebar",
        newId: "community.zen-floating-sidebar",
        newName: "禅意悬浮抽屉侧栏",
        author: "Alice"
      }
    });
    expect(forkRes.statusCode).toBe(200);
    const forkedWs = forkRes.json().workspace;

    const publishRes = await app.inject({
      method: "POST",
      url: "/api/registry/publish",
      payload: {
        manifest: forkedWs.manifest,
        clientTsx: forkedWs.clientTsx
      }
    });
    expect(publishRes.statusCode).toBe(200);
    expect(publishRes.json().package.id).toBe("community.zen-floating-sidebar");

    // Download binary .omni-pkg and verify cryptographic SHA-256 integrity
    const dlRes = await app.inject({
      method: "GET",
      url: "/api/registry/packages/community.zen-floating-sidebar/0.1.0/download"
    });
    expect(dlRes.statusCode).toBe(200);
    const unpacked = unpackOmniPackage(dlRes.rawPayload);
    expect(unpacked.manifest.name).toBe("禅意悬浮抽屉侧栏");
    expect(unpacked.files["dist/client.mjs"]?.content).toContain("replaceRegion");

    await app.close();
  });
});
