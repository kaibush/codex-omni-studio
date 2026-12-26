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
    // 7 flagship plugins + 35 official Codex Omni theme packages = 42 marketplace packages; IDE keeps 7 workspaces
    expect(health.json().packagesCount).toBe(42);
    expect(health.json().workspacesCount).toBe(7);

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

    // Create workspace from template and delete it
    const createWsRes = await app.inject({
      method: "POST",
      url: "/api/workspaces",
      payload: {
        template: "theme-3d-shader",
        id: "custom.aurora-test-theme",
        name: "极光测试主题",
        author: "Tester"
      }
    });
    expect(createWsRes.statusCode).toBe(200);
    expect(createWsRes.json().workspace.id).toBe("custom.aurora-test-theme");
    expect(createWsRes.json().workspace.shaderGlsl).toContain("void main()");

    const delWsRes = await app.inject({
      method: "DELETE",
      url: "/api/workspaces/custom.aurora-test-theme"
    });
    expect(delWsRes.statusCode).toBe(200);

    // Invalid template returns 400
    const badWsRes = await app.inject({
      method: "POST",
      url: "/api/workspaces",
      payload: { template: "non-existent" }
    });
    expect(badWsRes.statusCode).toBe(400);

    // List version history
    const versionsRes = await app.inject({
      method: "GET",
      url: "/api/registry/packages/community.zen-floating-sidebar/versions"
    });
    expect(versionsRes.statusCode).toBe(200);
    const versionsJson = versionsRes.json() as {
      packageId: string;
      versions: Array<{ version: string; sha256: string; createdAt: string }>;
    };
    expect(versionsJson.packageId).toBe("community.zen-floating-sidebar");
    expect(versionsJson.versions.length).toBeGreaterThanOrEqual(1);
    expect(versionsJson.versions[0]?.version).toBe("0.1.0");
    expect(versionsJson.versions[0]?.sha256).toBeTruthy();

    await app.close();
  });

  it("protects DELETE /api/registry/packages/:id with OMNI_STUDIO_PUBLISH_TOKEN when configured", async () => {
    const tmp = mkdtempSync(path.join(tmpdir(), "omni-studio-auth-test-"));
    tempDirs.push(tmp);

    const { app } = await createStudioServer({ dataDir: tmp, publishToken: "secret-token-123" });

    const unauth = await app.inject({
      method: "DELETE",
      url: "/api/registry/packages/official.arc-spaces-sidebar"
    });
    expect(unauth.statusCode).toBe(401);

    const authed = await app.inject({
      method: "DELETE",
      url: "/api/registry/packages/official.arc-spaces-sidebar",
      headers: { authorization: "Bearer secret-token-123" }
    });
    expect(authed.statusCode).toBe(200);

    const missing = await app.inject({
      method: "GET",
      url: "/api/registry/packages/official.arc-spaces-sidebar"
    });
    expect(missing.statusCode).toBe(404);

    await app.close();
  });
});
