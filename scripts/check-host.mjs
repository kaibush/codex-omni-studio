// After building both repositories, exercise the actual HTTP contracts using disposable stores.
import assert from "node:assert/strict";
import { mkdtemp, rm } from "node:fs/promises";
import { createRequire } from "node:module";
import os from "node:os";
import path from "node:path";
import { createStudioServer } from "../apps/server/dist/index.js";
import { registerPluginHostRoutes } from "../../codex-omni/apps/server/dist/plugin-host.js";
import { RealtimeHub } from "../../codex-omni/apps/server/dist/realtime-hub.js";
import { Store } from "../../codex-omni/packages/db/dist/index.js";

const hostRequire = createRequire(new URL("../../codex-omni/apps/server/package.json", import.meta.url));
const host = hostRequire("fastify")();
const tmp = await mkdtemp(path.join(os.tmpdir(), "omni-host-check-"));
const { app: studio } = await createStudioServer({ dataDir: path.join(tmp, "studio") });
const store = new Store(path.join(tmp, "host.db"));
host.addContentTypeParser("application/octet-stream", { parseAs: "buffer" }, (_req, body, done) => done(null, body));
registerPluginHostRoutes(host, {
  pluginsDir: path.join(tmp, "plugins"), store, realtimeHub: new RealtimeHub(), auth: async () => {}
});
try {
  const { packages } = (await studio.inject("/api/registry/packages")).json();
  let entries = 0;
  let posters = 0;
  assert.ok(packages.length);
  for (const pkg of packages) {
    const download = await studio.inject(pkg.downloadUrl);
    assert.equal(download.statusCode, 200, pkg.id);
    const install = await host.inject({
      method: "POST", url: "/api/plugins/install", headers: { "content-type": "application/octet-stream" },
      payload: download.rawPayload
    });
    assert.equal(install.statusCode, 201, `${pkg.id}: ${install.body.slice(0, 140)}`);
    const { plugin } = install.json();
    assert.equal(plugin.sha256, pkg.sha256);
    if (plugin.entryUrl) {
      const res = await host.inject(plugin.entryUrl);
      assert.equal(res.statusCode, 200, pkg.id);
      assert.match(res.body, /activate/);
      entries++;
    }
    for (const theme of plugin.manifest.contributes.themes) {
      const media = theme.layoutConfig?.canvasBgMedia;
      if (media?.startsWith("asset://illustrations/")) {
        const res = await host.inject(`${plugin.assetBaseUrl}/${media.slice(8)}`);
        assert.equal(res.statusCode, 200, media);
        assert.match(res.headers["content-type"], /image\/svg/);
      }
    }
    for (const shader of plugin.manifest.contributes.shaders) {
      for (const name of Object.values(shader.posters ?? {})) {
        const res = await host.inject(`${plugin.assetBaseUrl}/${name}`);
        assert.equal(res.statusCode, 200, name);
        assert.equal(res.rawPayload.toString("ascii", 8, 12), "WEBP");
        posters++;
      }
    }
    if (pkg.id === "official.pro-gpu-statusbar") {
      assert.equal((await host.inject(`/api/plugins/${pkg.id}/rpc/gpu-stats`)).statusCode, 200);
    }
    assert.equal((await host.inject({ method: "DELETE", url: `/api/plugins/${pkg.id}` })).statusCode, 200);
  }
  assert.deepEqual((await host.inject("/api/plugins")).json().plugins, []);
  console.log(`Verified ${packages.length} packages, ${entries} client entries and ${posters} offline frames`);
} finally {
  await host.close();
  await studio.close();
  store.db.close();
  await rm(tmp, { recursive: true, force: true });
}
