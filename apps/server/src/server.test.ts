import { mkdtempSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import path from "node:path";
import { gzipSync } from "node:zlib";
import { buildOmniPackage, unpackOmniPackage } from "@omni-studio/packager";
import { StudioDatabaseStore } from "./store.js";
import { OFFICIAL_SEED_PLUGINS, OFFICIAL_THEME_CATALOG_PACKAGES } from "./seeds.js";
import { afterEach, describe, expect, it } from "vitest";
import { createStudioServer } from "./index.js";

let tempDirs: string[] = [];

afterEach(() => {
  for (const dir of tempDirs) {
    rmSync(dir, { recursive: true, force: true });
  }
  tempDirs = [];
});

async function bootstrapAdmin(app: Awaited<ReturnType<typeof createStudioServer>>["app"]) {
  const res = await app.inject({
    method: "POST",
    url: "/api/auth/bootstrap",
    payload: {
      username: "admin",
      displayName: "系统管理员",
      password: "AdminPassword123!"
    }
  });
  expect(res.statusCode).toBe(200);
  const body = res.json() as { token: string; user: { id: string; role: string } };
  expect(body.user.role).toBe("admin");
  return body.token;
}

describe("codex-omni-studio standalone server, RBAC & security hardening", () => {
  it("preserves publication order, downloads and drafts when retiring official themes", async () => {
    const dir = mkdtempSync(path.join(tmpdir(), "studio-upgrade-"));
    tempDirs.push(dir);
    const store = new StudioDatabaseStore(dir);
    const rain = OFFICIAL_THEME_CATALOG_PACKAGES.find(s => s.manifest.id === "official.theme.rain-pond")!;
    const publish = (id: string, version: string) => store.publishArchive(buildOmniPackage({
      manifest: { ...rain.manifest, id, version }, files: {}
    }).archiveBuffer);
    try {
      const first = publish(rain.manifest.id, "1.0.0");
      store.readPackageArchive(first.id, undefined, true);
      publish("official.theme.crt-amber", "1.0.0");
      publish("custom.test", "1.0.0");
      publish("custom.test", "2.0.0");
      await store.ensureSeeded();
      const workspaces = store.listWorkspaces();
      await store.ensureSeeded();
      expect(store.listWorkspaces()).toEqual(workspaces);
      expect(store.getMarketplacePackage(first.id)).toMatchObject({ publishedAt: first.publishedAt, downloads: 1 });
      expect(store.readPackageArchive(first.id, "1.0.0")).toBeNull();
      expect(store.listPackageVersions(first.id)).toHaveLength(1);
      expect(store.getMarketplacePackage("official.theme.crt-amber")).toBeNull();
      expect(store.listPackageVersions("custom.test")).toHaveLength(2);
      expect(store.listMarketplacePackages().at(-1)?.id).toBe(first.id);

      // Hot-publishing a newer official theme version must never be downgraded by ensureSeeded() on restart
      const hotSvg = '<svg xmlns="http://www.w3.org/2000/svg"><circle r="10"/></svg>';
      store.publishArchive(
        buildOmniPackage({
          manifest: { ...rain.manifest, version: "9.9.0" },
          files: { "illustrations/rain-vista.svg": { encoding: "utf8", content: hotSvg } }
        }).archiveBuffer
      );
      await store.ensureSeeded();
      expect(store.getMarketplacePackage(rain.manifest.id)?.version).toBe("9.9.0");
      expect(store.readPackageAsset(rain.manifest.id, undefined, "illustrations/rain-vista.svg")?.buffer.toString("utf8")).toBe(hotSvg);
    } finally {
      store.close();
    }
  });
  it("allows public marketplace browsing while requiring login for all dev/write APIs", async () => {
    const tmp = mkdtempSync(path.join(tmpdir(), "omni-studio-test-"));
    tempDirs.push(tmp);

    const { app } = await createStudioServer({ dataDir: tmp });

    const health = await app.inject({ method: "GET", url: "/api/health" });
    expect(health.statusCode).toBe(200);
    const catalog = (await app.inject("/api/registry/packages")).json().packages as {id:string;downloadUrl:string}[];
    expect(health.json().packagesCount).toBe(catalog.length);
    expect(catalog.some(pkg => pkg.id === "official.theme.crt-amber")).toBe(false);
    for (const id of ["official.glacier-cyber-3d-suite", "official.theme.tide-post", "official.theme.meadow-rail", "official.theme.lunar-radio",
      "official.theme.rain-pond", "official.theme.wind-meadow", "official.theme.wild-bend"]) {
      const pkg = catalog.find(item => item.id === id)!;
      const pack = unpackOmniPackage((await app.inject(pkg.downloadUrl)).rawPayload);
      const asset = String(pack.manifest.contributes.themes[0]?.layoutConfig?.canvasBgMedia).slice(8);
      expect(pack.files[asset]?.content).toContain("<svg");
      if (id === "official.glacier-cyber-3d-suite") {
        expect(pack.files["dist/client.mjs"]?.content).toContain("LiDAR");
        expect(pack.files["src/client.tsx"]?.content).toContain("巡航");
        const art = pack.files[asset]?.content;
        expect(art).toContain("@keyframes traverse");
        expect(art).toContain("prefers-reduced-motion:no-preference");
        expect(art).not.toMatch(/REST_POSE|ROUTE_PATH|ROUTE_FRAMES/);
        expect(pack.manifest.contributes.themes[0]?.scene).toBe("none");
      }
    }
    expect(health.json().workspacesCount).toBe(OFFICIAL_SEED_PLUGINS.length);
    const recent = catalog.find(pkg => pkg.id === "official.recent-sessions-pro")!;
    const recentBundle = unpackOmniPackage((await app.inject(recent.downloadUrl)).rawPayload);
    expect(recentBundle.manifest.permissions).toEqual(["ui:theme"]);
    expect(recentBundle.manifest.inject).toEqual(["omni.theme"]);
    expect(recentBundle.manifest.overrides).toEqual([]);
    expect(Object.fromEntries(recentBundle.manifest.contributes.configuration.map(f => [f.key, f.default])))
      .toEqual({ side: "right", width: 420, opacity: 80, blur: 12, radius: 16, theme: "auto", shadow: true, mobile: true });
    expect(recentBundle.files["dist/client.mjs"]?.content).toContain("injectCss");
    expect(recentBundle.files["src/client.tsx"]?.content).toContain("settings.onChange");
    const radar = catalog.find(pkg => pkg.id === "official.session-radar")!;
    const bundle = unpackOmniPackage((await app.inject(radar.downloadUrl)).rawPayload);
    expect(bundle.manifest.permissions).toEqual(["workspace:read", "ui:workbench", "ui:statusbar"]);
    expect(bundle.manifest.overrides).toEqual([]);
    expect(bundle.files["dist/client.mjs"]?.content).toContain("registerView");
    expect(bundle.files["src/client.tsx"]?.content).toContain("registerStatusbarItem");
    const tuner = catalog.find(pkg => pkg.id === "official.background-tuner")!;
    const tunerBundle = unpackOmniPackage((await app.inject(tuner.downloadUrl)).rawPayload);
    expect(tunerBundle.manifest.permissions).toEqual(["ui:theme", "ui:statusbar", "ui:workbench"]);
    expect(tunerBundle.files["dist/client.mjs"]?.content).toContain("header/more");
    expect(tunerBundle.files["dist/client.mjs"]?.content).toContain("sliders-horizontal");
    expect(tunerBundle.manifest.inject).toEqual(["omni.theme"]);
    expect(tunerBundle.manifest.overrides).toEqual([]);
    expect(tunerBundle.files["dist/client.mjs"]?.content).toContain("injectCss");
    expect(tunerBundle.files["src/client.tsx"]?.content).toContain("createPortal");
    expect(health.json().setupRequired).toBe(true);
    expect(health.headers["x-content-type-options"]).toBe("nosniff");
    expect(health.headers["x-frame-options"]).toBe("DENY");

    // Public read marketplace works anonymously and allows cross-origin reads from Codex Omni hosts
    const listRes = await app.inject({
      method: "GET",
      url: "/api/registry/packages?category=layout-sidebar",
      headers: { origin: "https://codex.lvyrix.com" }
    });
    expect(listRes.statusCode).toBe(200);
    expect(listRes.headers["access-control-allow-origin"]).toBe("*");
    expect(listRes.headers["access-control-allow-credentials"]).toBeUndefined();
    const listJson = listRes.json() as { packages: Array<{ id: string; overrides: string[] }> };
    expect(listJson.packages[0]?.id).toBe("official.arc-spaces-sidebar");
    expect(listJson.packages[0]?.overrides).toContain("@omni-builtin/sidebar");

    // Private/write endpoints stay strictly closed to cross-origin requests
    const privateRes = await app.inject({
      method: "GET",
      url: "/api/workspaces",
      headers: { origin: "https://codex.lvyrix.com" }
    });
    expect(privateRes.statusCode).toBe(401);
    expect(privateRes.headers["access-control-allow-origin"]).toBeUndefined();

    // Unauthenticated dev/write calls must be rejected with 401
    expect((await app.inject({ method: "GET", url: "/api/workspaces" })).statusCode).toBe(401);
    expect((await app.inject({ method: "POST", url: "/api/compile", payload: {} })).statusCode).toBe(401);
    expect((await app.inject({ method: "POST", url: "/api/workspaces", payload: {} })).statusCode).toBe(401);
    expect((await app.inject({ method: "POST", url: "/api/registry/publish", payload: {} })).statusCode).toBe(401);
    expect(
      (await app.inject({ method: "POST", url: "/api/workspaces/official.arc-spaces-sidebar/dev-push", payload: { hostUrl: "https://omni.example.com" } })).statusCode
    ).toBe(401);

    // Bootstrap admin and verify second bootstrap is blocked
    const adminToken = await bootstrapAdmin(app);
    const secondBootstrap = await app.inject({
      method: "POST",
      url: "/api/auth/bootstrap",
      payload: { username: "evil", password: "EvilPassword123!" }
    });
    expect(secondBootstrap.statusCode).toBe(409);

    const adminAuth = { authorization: `Bearer ${adminToken}` };

    // Fork official sidebar plugin into a new workspace, publish to Marketplace
    const forkRes = await app.inject({
      method: "POST",
      url: "/api/workspaces/fork",
      headers: adminAuth,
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
      headers: adminAuth,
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

    // Hot-upload a binary .omni-pkg wallpaper theme and verify dynamic package asset serving
    const customSvg = '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 100 100"><rect width="100" height="100" fill="#234"/></svg>';
    const rainSeed = OFFICIAL_THEME_CATALOG_PACKAGES.find((s) => s.manifest.id === "official.theme.rain-pond")!;
    const hotPkg = buildOmniPackage({
      manifest: {
        ...rainSeed.manifest,
        id: "community.hot-wallpaper-theme",
        name: "热更新壁纸主题",
        version: "1.0.0",
        contributes: {
          ...rainSeed.manifest.contributes,
          themes: [
            {
              ...rainSeed.manifest.contributes.themes[0]!,
              id: "community-hot-wallpaper",
              name: "热更新壁纸主题",
              layoutConfig: {
                ...rainSeed.manifest.contributes.themes[0]!.layoutConfig,
                canvasBgMedia: "asset://illustrations/hot-sky.svg"
              }
            }
          ]
        }
      },
      files: {
        "src/client.tsx": { encoding: "utf8", content: rainSeed.clientTsx },
        "illustrations/hot-sky.svg": { encoding: "utf8", content: customSvg }
      }
    });
    const hotUpload = await app.inject({
      method: "POST",
      url: "/api/registry/publish",
      headers: { ...adminAuth, "content-type": "application/octet-stream" },
      payload: hotPkg.archiveBuffer
    });
    expect(hotUpload.statusCode).toBe(200);
    const assetRes = await app.inject({
      method: "GET",
      url: "/api/registry/packages/community.hot-wallpaper-theme/1.0.0/assets/illustrations/hot-sky.svg",
      headers: { origin: "https://codex.lvyrix.com" }
    });
    expect(assetRes.statusCode).toBe(200);
    expect(assetRes.headers["content-type"]).toContain("image/svg+xml");
    expect(assetRes.headers["content-security-policy"]).toContain("default-src 'none'");
    expect(assetRes.headers["cache-control"]).toContain("immutable");
    expect(assetRes.headers["access-control-allow-origin"]).toBe("*");
    expect(assetRes.body).toBe(customSvg);

    const notModified = await app.inject({
      method: "GET",
      url: "/api/registry/packages/community.hot-wallpaper-theme/assets/illustrations/hot-sky.svg",
      headers: { "if-none-match": String(assetRes.headers.etag) }
    });
    expect(notModified.statusCode).toBe(304);

    // Must never serve executable plugin source/code via the media asset endpoint
    const blockedCode = await app.inject({
      method: "GET",
      url: "/api/registry/packages/community.hot-wallpaper-theme/1.0.0/assets/src/client.tsx"
    });
    expect(blockedCode.statusCode).toBe(404);

    // Create workspace from template and delete it
    const createWsRes = await app.inject({
      method: "POST",
      url: "/api/workspaces",
      headers: adminAuth,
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
      url: "/api/workspaces/custom.aurora-test-theme",
      headers: adminAuth
    });
    expect(delWsRes.statusCode).toBe(200);

    // Invalid template returns 400
    const badWsRes = await app.inject({
      method: "POST",
      url: "/api/workspaces",
      headers: adminAuth,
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

  it("enforces RBAC roles, official namespace lock, resource ownership, and SSRF protection on dev-push", async () => {
    const tmp = mkdtempSync(path.join(tmpdir(), "omni-studio-rbac-"));
    tempDirs.push(tmp);

    const { app } = await createStudioServer({ dataDir: tmp });
    const adminToken = await bootstrapAdmin(app);
    const adminAuth = { authorization: `Bearer ${adminToken}` };

    // Create developer alice, developer bob, viewer guest
    for (const u of [
      { username: "alice", password: "AlicePassword123!", role: "developer" },
      { username: "bob", password: "BobPassword123!", role: "developer" },
      { username: "guest", password: "GuestPassword123!", role: "viewer" }
    ]) {
      const r = await app.inject({ method: "POST", url: "/api/admin/users", headers: adminAuth, payload: u });
      expect(r.statusCode).toBe(200);
    }

    const login = async (username: string, password: string) => {
      const r = await app.inject({ method: "POST", url: "/api/auth/login", payload: { username, password } });
      expect(r.statusCode).toBe(200);
      return { authorization: `Bearer ${r.json().token as string}` };
    };
    const aliceAuth = await login("alice", "AlicePassword123!");
    const bobAuth = await login("bob", "BobPassword123!");
    const guestAuth = await login("guest", "GuestPassword123!");

    // Self-registration is closed by default
    const closedReg = await app.inject({
      method: "POST",
      url: "/api/auth/register",
      payload: { username: "charlie", password: "CharliePassword123!" }
    });
    expect(closedReg.statusCode).toBe(403);

    // Viewer cannot create workspace, compile, or hit admin endpoints
    expect((await app.inject({ method: "POST", url: "/api/workspaces", headers: guestAuth, payload: { template: "theme-3d-shader" } })).statusCode).toBe(403);
    expect((await app.inject({ method: "POST", url: "/api/compile", headers: guestAuth, payload: {} })).statusCode).toBe(403);
    expect((await app.inject({ method: "GET", url: "/api/admin/users", headers: aliceAuth })).statusCode).toBe(403);

    // Developer cannot touch official.* namespace
    expect(
      (await app.inject({ method: "DELETE", url: "/api/registry/packages/official.arc-spaces-sidebar", headers: aliceAuth })).statusCode
    ).toBe(403);
    expect(
      (await app.inject({
        method: "POST",
        url: "/api/workspaces/fork",
        headers: aliceAuth,
        payload: { sourcePackageId: "official.arc-spaces-sidebar", newId: "official.hijack", newName: "Hijack" }
      })).statusCode
    ).toBe(403);

    // Alice creates and publishes her own plugin
    const aliceWsRes = await app.inject({
      method: "POST",
      url: "/api/workspaces",
      headers: aliceAuth,
      payload: { template: "sidebar-override", id: "community.alice-bar", name: "Alice 侧栏" }
    });
    expect(aliceWsRes.statusCode).toBe(200);
    const aliceWs = aliceWsRes.json().workspace;

    const alicePub = await app.inject({
      method: "POST",
      url: "/api/registry/publish",
      headers: aliceAuth,
      payload: { manifest: aliceWs.manifest, clientTsx: aliceWs.clientTsx }
    });
    expect(alicePub.statusCode).toBe(200);

    // Bob cannot modify, delete, build-archive, or overwrite Alice's plugin/workspace
    expect((await app.inject({ method: "DELETE", url: "/api/workspaces/community.alice-bar", headers: bobAuth })).statusCode).toBe(403);
    expect((await app.inject({ method: "POST", url: "/api/workspaces/community.alice-bar/build-archive", headers: bobAuth })).statusCode).toBe(403);
    expect((await app.inject({ method: "DELETE", url: "/api/registry/packages/community.alice-bar", headers: bobAuth })).statusCode).toBe(403);
    expect(
      (await app.inject({
        method: "POST",
        url: "/api/registry/publish",
        headers: bobAuth,
        payload: { manifest: aliceWs.manifest, clientTsx: aliceWs.clientTsx }
      })).statusCode
    ).toBe(403);

    // Alice can build-archive her own workspace for direct browser push
    const buildRes = await app.inject({
      method: "POST",
      url: "/api/workspaces/community.alice-bar/build-archive",
      headers: aliceAuth
    });
    expect(buildRes.statusCode).toBe(200);
    const archiveBuf = Buffer.from(buildRes.json().archiveBase64 as string, "base64");
    expect(unpackOmniPackage(archiveBuf).manifest.id).toBe("community.alice-bar");

    // SSRF targets must be blocked on dev-push
    for (const badUrl of [
      "http://127.0.0.1:8791",
      "http://localhost:8791",
      "http://169.254.169.254/latest/meta-data",
      "http://10.0.0.5:8791",
      "http://192.168.1.2:8791",
      "http://[::ffff:127.0.0.1]:8791",
      "file:///etc/passwd"
    ]) {
      const r = await app.inject({
        method: "POST",
        url: "/api/workspaces/community.alice-bar/dev-push",
        headers: aliceAuth,
        payload: { hostUrl: badUrl }
      });
      expect(r.statusCode).toBe(400);
    }

    // Audit log captured events without leaking secrets
    const auditRes = await app.inject({ method: "GET", url: "/api/admin/audit-logs", headers: adminAuth });
    expect(auditRes.statusCode).toBe(200);
    const actions = (auditRes.json().logs as Array<{ action: string }>).map((l) => l.action);
    expect(actions).toContain("dev_push.blocked");
    expect(actions).toContain("marketplace.publish");

    await app.close();
  });

  it("blocks oversized gzip bombs and supports backward-compatible OMNI_STUDIO_PUBLISH_TOKEN", async () => {
    const bomb = gzipSync(Buffer.alloc(65 * 1024 * 1024, 0x61));
    expect(() => unpackOmniPackage(bomb)).toThrow(/64 MB/);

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
