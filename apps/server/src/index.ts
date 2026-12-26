import { existsSync } from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import cors from "@fastify/cors";
import fastifyStatic from "@fastify/static";
import {
  validateOmniPluginManifest,
  type OmniPluginManifest
} from "@codex-omni/plugin-sdk";
import { buildOmniPackage, type OmniPackageFileEntry } from "@omni-studio/packager";
import Fastify, { type FastifyInstance } from "fastify";
import { compilePluginSources } from "./compiler.js";
import { OFFICIAL_SEED_PLUGINS } from "./seeds.js";
import { StudioDatabaseStore } from "./store.js";

const WORKSPACE_TEMPLATE_MAP: Record<string, string> = {
  "sidebar-override": "official.arc-spaces-sidebar",
  "statusbar-fullstack": "official.pro-gpu-statusbar",
  "workbench-tab": "official.sql-api-workbench",
  "theme-3d-shader": "official.glacier-cyber-3d-suite",
  "hellfire-3d-theme": "official.hellfire-rider-3d",
  "megacity-3d-theme": "official.cyber-megacity-3d",
  "alpine-3d-theme": "official.alpine-cathedral-3d",
  "kyoto-minimal-theme": "official.kyoto-editorial-suite"
};

export interface StudioServerOptions {
  dataDir?: string | undefined;
  dbFilePath?: string | undefined;
  publishToken?: string | undefined;
  staticDir?: string | undefined;
}

export async function createStudioServer(
  options: StudioServerOptions = {}
): Promise<{ app: FastifyInstance; store: StudioDatabaseStore }> {
  const dataDir = options.dataDir ?? process.env.OMNI_STUDIO_DATA_DIR ?? "./data";
  const publishToken = (options.publishToken ?? process.env.OMNI_STUDIO_PUBLISH_TOKEN ?? "").trim();
  const store = new StudioDatabaseStore(dataDir, options.dbFilePath);
  await store.ensureSeeded();

  const app = Fastify({
    logger: false,
    bodyLimit: 50 * 1024 * 1024
  });

  await app.register(cors, {
    origin: true,
    methods: ["GET", "POST", "PUT", "DELETE", "OPTIONS"]
  });

  app.addContentTypeParser(
    "application/octet-stream",
    { parseAs: "buffer" },
    (_req, body, done) => {
      done(null, body);
    }
  );

  function requireWriteAuth(req: { headers: Record<string, string | string[] | undefined> }, reply: { code(c: number): { send(b: unknown): unknown } }): boolean {
    if (!publishToken) return true;
    const authHeader = req.headers.authorization ?? "";
    if (authHeader !== `Bearer ${publishToken}`) {
      reply.code(401).send({ error: "Valid publish token required (Authorization: Bearer <token>)" });
      return false;
    }
    return true;
  }

  function assertSafeDevHostUrl(rawUrl: string): string {
    const parsed = new URL(rawUrl);
    if (parsed.protocol !== "http:" && parsed.protocol !== "https:") {
      throw new Error("Only http:// or https:// host URLs are allowed");
    }
    const host = parsed.hostname.toLowerCase();
    if (host === "169.254.169.254" || host === "metadata.google.internal" || host.startsWith("fe80:")) {
      throw new Error("Blocked metadata/link-local host address");
    }
    return parsed.toString().replace(/\/$/, "");
  }

  function mergeShaderIntoManifest(
    manifest: OmniPluginManifest,
    shaderGlsl?: string
  ): OmniPluginManifest {
    const trimmed = shaderGlsl?.trim();
    if (!trimmed) return manifest;
    const next = structuredClone(manifest);
    if (next.contributes.shaders.length > 0 && next.contributes.shaders[0]) {
      next.contributes.shaders[0].fragmentShader = trimmed;
    } else {
      next.contributes.shaders.push({
        id: `plugin-shader-${next.id.replace(/[^a-z0-9-]/g, "-")}`.slice(0, 44),
        name: `${next.name} 着色器`,
        category: "scifi",
        swatch: ["#0ea5e9", "#2dd4bf"],
        is3D: true,
        includeCommon: true,
        fragmentShader: trimmed
      });
    }
    return next;
  }

  // --- Health & Service Metadata ---
  app.get("/api/health", async () => ({
    ok: true,
    service: "codex-omni-studio",
    sdkVersion: "0.3.0",
    writeProtected: Boolean(publishToken),
    packagesCount: store.listMarketplacePackages().length,
    workspacesCount: store.listWorkspaces().length
  }));

  // --- Public / Team Plugin Marketplace Registry APIs ---
  app.get("/api/registry/packages", async (req) => {
    const q = req.query as { category?: string; q?: string };
    return {
      packages: store.listMarketplacePackages({
        category: q.category,
        query: q.q
      })
    };
  });

  app.get("/api/registry/packages/:id", async (req, reply) => {
    const { id } = req.params as { id: string };
    const pkg = store.getMarketplacePackage(id);
    if (!pkg) return reply.code(404).send({ error: `Package "${id}" not found` });
    const bundle = store.readUnpackedBundle(id, pkg.version);
    return {
      package: pkg,
      clientSource: bundle?.files["src/client.tsx"]?.content ?? "",
      serverSource: bundle?.files["src/server.ts"]?.content ?? "",
      styleCss: bundle?.files["dist/client.css"]?.content ?? "",
      clientMjs: bundle?.files["dist/client.mjs"]?.content ?? ""
    };
  });

  app.get("/api/registry/packages/:id/versions", async (req, reply) => {
    const { id } = req.params as { id: string };
    const pkg = store.getMarketplacePackage(id);
    if (!pkg) return reply.code(404).send({ error: `Package "${id}" not found` });
    return {
      packageId: id,
      latestVersion: pkg.version,
      versions: store.listPackageVersions(id)
    };
  });

  app.delete("/api/registry/packages/:id", async (req, reply) => {
    if (!requireWriteAuth(req, reply)) return;
    const { id } = req.params as { id: string };
    const deleted = store.deletePackage(id);
    if (!deleted) return reply.code(404).send({ error: `Package "${id}" not found` });
    return { ok: true, id };
  });

  app.get("/api/registry/packages/:id/:version/bundle", async (req, reply) => {
    const { id, version } = req.params as { id: string; version: string };
    const bundle = store.readUnpackedBundle(id, version);
    if (!bundle) return reply.code(404).send({ error: "Package version bundle not found" });
    return bundle;
  });

  app.get("/api/registry/packages/:id/:version/download", async (req, reply) => {
    const { id, version } = req.params as { id: string; version: string };
    const archive = store.readPackageArchive(id, version, true);
    if (!archive) return reply.code(404).send({ error: "Package archive not found" });
    const filename = `${id.replace(/[^a-zA-Z0-9._-]/g, "_")}-${version}.omni-pkg`;
    reply.header("content-type", "application/gzip");
    reply.header("content-disposition", `attachment; filename="${filename}"`);
    return reply.send(archive);
  });

  app.post("/api/registry/publish", async (req, reply) => {
    if (!requireWriteAuth(req, reply)) return;
    try {
      if (Buffer.isBuffer(req.body)) {
        const published = store.publishArchive(req.body);
        return { ok: true, package: published };
      }
      const body = req.body as {
        manifest?: unknown;
        clientTsx?: string;
        serverTs?: string;
        shaderGlsl?: string;
        styleCss?: string;
      };
      const check = validateOmniPluginManifest(body.manifest);
      if (!check.ok) return reply.code(400).send({ error: check.error });
      const finalManifest = mergeShaderIntoManifest(check.manifest, body.shaderGlsl);
      const compiled = await compilePluginSources({
        clientTsx: body.clientTsx,
        serverTs: body.serverTs
      });
      if (!compiled.ok) {
        return reply.code(400).send({ error: compiled.errors.join("\n") });
      }
      const files: Record<string, OmniPackageFileEntry> = {};
      if (body.clientTsx) files["src/client.tsx"] = { encoding: "utf8", content: body.clientTsx };
      if (compiled.clientMjs) files["dist/client.mjs"] = { encoding: "utf8", content: compiled.clientMjs };
      if (body.serverTs) files["src/server.ts"] = { encoding: "utf8", content: body.serverTs };
      if (compiled.serverMjs) files["dist/server.mjs"] = { encoding: "utf8", content: compiled.serverMjs };
      if (body.shaderGlsl?.trim()) files["shaders/main.glsl"] = { encoding: "utf8", content: body.shaderGlsl };
      if (body.styleCss) files["dist/client.css"] = { encoding: "utf8", content: body.styleCss };

      const { archiveBuffer } = buildOmniPackage({ manifest: finalManifest, files });
      const published = store.publishArchive(archiveBuffer);
      return { ok: true, package: published };
    } catch (err) {
      return reply.code(400).send({ error: err instanceof Error ? err.message : String(err) });
    }
  });

  // --- Creator Studio Workspaces, 15ms Compiler & Live Dev-Link Push APIs ---
  app.get("/api/workspaces", async () => ({
    workspaces: store.listWorkspaces()
  }));

  app.post("/api/workspaces", async (req, reply) => {
    if (!requireWriteAuth(req, reply)) return;
    const body = (req.body ?? {}) as {
      template?: string;
      id?: string;
      name?: string;
      author?: string;
    };
    const templateKind = body.template?.trim() || "sidebar-override";
    const seedId = WORKSPACE_TEMPLATE_MAP[templateKind];
    if (!seedId) {
      return reply.code(400).send({
        error: `Unsupported template "${templateKind}". Supported: ${Object.keys(WORKSPACE_TEMPLATE_MAP).join(", ")}`
      });
    }
    const seed = OFFICIAL_SEED_PLUGINS.find((item) => item.manifest.id === seedId);
    if (!seed) {
      return reply.code(500).send({ error: `Template seed "${seedId}" missing` });
    }

    const suffix = `${Date.now().toString(36).slice(-4)}${Math.floor(10 + Math.random() * 89)}`;
    const nextId = (body.id?.trim().toLowerCase() || `custom.${templateKind}-${suffix}`).replace(
      /[^a-z0-9._-]/g,
      "-"
    );
    const nextName = body.name?.trim() || `${seed.manifest.name} · 新工程`;
    const nextManifest = {
      ...structuredClone(seed.manifest),
      id: nextId,
      name: nextName,
      author: body.author?.trim() || "Studio Creator",
      version: "0.1.0"
    };
    const check = validateOmniPluginManifest(nextManifest);
    if (!check.ok) return reply.code(400).send({ error: check.error });

    const ws = store.saveWorkspace({
      id: check.manifest.id,
      name: check.manifest.name,
      manifest: check.manifest,
      clientTsx: seed.clientTsx,
      serverTs: seed.serverTs ?? "",
      shaderGlsl:
        seed.shaderGlsl ?? check.manifest.contributes.shaders[0]?.fragmentShader ?? "",
      styleCss: seed.styleCss ?? ""
    });
    return { ok: true, workspace: ws };
  });

  app.delete("/api/workspaces/:id", async (req, reply) => {
    if (!requireWriteAuth(req, reply)) return;
    const { id } = req.params as { id: string };
    const deleted = store.deleteWorkspace(id);
    if (!deleted) return reply.code(404).send({ error: "Workspace not found" });
    return { ok: true, id };
  });

  app.post("/api/workspaces/restore-defaults", async (req, reply) => {
    if (!requireWriteAuth(req, reply)) return;
    let restored = 0;
    const existingIds = new Set(store.listWorkspaces().map((w) => w.id));
    for (const seed of OFFICIAL_SEED_PLUGINS) {
      if (existingIds.has(seed.manifest.id)) continue;
      store.saveWorkspace({
        id: seed.manifest.id,
        name: seed.manifest.name,
        manifest: seed.manifest,
        clientTsx: seed.clientTsx,
        serverTs: seed.serverTs ?? "",
        shaderGlsl:
          seed.shaderGlsl ?? seed.manifest.contributes.shaders[0]?.fragmentShader ?? "",
        styleCss: seed.styleCss ?? ""
      });
      restored += 1;
    }
    return { ok: true, restored, workspaces: store.listWorkspaces() };
  });

  app.post("/api/workspaces/fork", async (req, reply) => {
    if (!requireWriteAuth(req, reply)) return;
    const body = req.body as { sourcePackageId: string; newId: string; newName: string; author?: string };
    const bundle = store.readUnpackedBundle(body.sourcePackageId);
    if (!bundle) return reply.code(404).send({ error: "Source package not found" });

    const forkedManifest = {
      ...bundle.manifest,
      id: body.newId.trim().toLowerCase(),
      name: body.newName.trim(),
      author: body.author?.trim() || bundle.manifest.author,
      version: "0.1.0"
    };
    const check = validateOmniPluginManifest(forkedManifest);
    if (!check.ok) return reply.code(400).send({ error: check.error });

    const ws = store.saveWorkspace({
      id: check.manifest.id,
      name: check.manifest.name,
      manifest: check.manifest,
      clientTsx: bundle.files["src/client.tsx"]?.content ?? "",
      serverTs: bundle.files["src/server.ts"]?.content ?? "",
      shaderGlsl: check.manifest.contributes.shaders[0]?.fragmentShader ?? "",
      styleCss: bundle.files["dist/client.css"]?.content ?? ""
    });
    return { ok: true, workspace: ws };
  });

  app.put("/api/workspaces/:id", async (req, reply) => {
    if (!requireWriteAuth(req, reply)) return;
    const { id } = req.params as { id: string };
    const body = req.body as {
      manifest: unknown;
      clientTsx?: string;
      serverTs?: string;
      shaderGlsl?: string;
      styleCss?: string;
    };
    const check = validateOmniPluginManifest(body.manifest);
    if (!check.ok) return reply.code(400).send({ error: check.error });
    const finalManifest = mergeShaderIntoManifest(check.manifest, body.shaderGlsl);

    const compiled = await compilePluginSources({
      clientTsx: body.clientTsx,
      serverTs: body.serverTs
    });

    const saved = store.saveWorkspace({
      id,
      name: finalManifest.name,
      manifest: finalManifest,
      clientTsx: body.clientTsx ?? "",
      serverTs: body.serverTs ?? "",
      shaderGlsl: body.shaderGlsl ?? "",
      styleCss: body.styleCss ?? ""
    });

    return {
      ok: compiled.ok,
      workspace: saved,
      compiled
    };
  });

  app.post("/api/compile", async (req) => {
    const body = req.body as { clientTsx?: string; serverTs?: string };
    return compilePluginSources(body);
  });

  app.post("/api/workspaces/:id/dev-push", async (req, reply) => {
    if (!requireWriteAuth(req, reply)) return;
    const { id } = req.params as { id: string };
    const body = req.body as { hostUrl: string; devToken?: string };
    const ws = store.getWorkspace(id);
    if (!ws) return reply.code(404).send({ error: "Workspace not found" });

    let safeHostUrl: string;
    try {
      safeHostUrl = assertSafeDevHostUrl(body.hostUrl);
    } catch (err) {
      return reply.code(400).send({ error: err instanceof Error ? err.message : "Invalid host URL" });
    }

    const compiled = await compilePluginSources({
      clientTsx: ws.clientTsx,
      serverTs: ws.serverTs
    });
    if (!compiled.ok) return reply.code(400).send({ error: compiled.errors.join("\n") });

    const finalManifest = mergeShaderIntoManifest(ws.manifest, ws.shaderGlsl);
    const files: Record<string, OmniPackageFileEntry> = {
      "src/client.tsx": { encoding: "utf8", content: ws.clientTsx }
    };
    if (compiled.clientMjs) files["dist/client.mjs"] = { encoding: "utf8", content: compiled.clientMjs };
    if (ws.serverTs) files["src/server.ts"] = { encoding: "utf8", content: ws.serverTs };
    if (compiled.serverMjs) files["dist/server.mjs"] = { encoding: "utf8", content: compiled.serverMjs };
    if (ws.shaderGlsl.trim()) files["shaders/main.glsl"] = { encoding: "utf8", content: ws.shaderGlsl };
    if (ws.styleCss) files["dist/client.css"] = { encoding: "utf8", content: ws.styleCss };

    const { archiveBuffer, bundle } = buildOmniPackage({ manifest: finalManifest, files });
    const targetUrl = `${safeHostUrl}/api/plugins/_dev/hot-push`;
    let upstream: Response;
    try {
      upstream = await fetch(targetUrl, {
        method: "PUT",
        headers: {
          "content-type": "application/octet-stream",
          ...(body.devToken ? { authorization: `Bearer ${body.devToken}` } : {})
        },
        body: new Uint8Array(archiveBuffer),
        signal: AbortSignal.timeout(10_000)
      });
    } catch (err) {
      const e = err as { name?: string; message?: string; cause?: { code?: string; message?: string } };
      const code = e?.cause?.code ?? e?.name ?? "NETWORK_ERROR";
      const isLoopback = /^https?:\/\/(127\.0\.0\.1|localhost|\[\:\:1\])(:|\/|$)/i.test(safeHostUrl);
      if (code === "ECONNREFUSED") {
        return reply.code(502).send({
          error: isLoopback
            ? "无法连接目标宿主 (ECONNREFUSED)：若 Studio 运行在 Docker/云端，127.0.0.1 指向容器本身，请改填宿主对外反代 HTTPS 地址。"
            : `无法连接目标宿主 ${safeHostUrl} (ECONNREFUSED)，请确认宿主已启动并开放端口。`
        });
      }
      if (code === "TimeoutError" || code === "AbortError") {
        return reply.code(502).send({
          error: `连接目标宿主超时 (10s)：请检查 ${safeHostUrl} 是否可达。`
        });
      }
      if (code === "ENOTFOUND" || code === "EAI_AGAIN") {
        return reply.code(502).send({
          error: `目标宿主域名无法解析 (${code})：请核对 ${safeHostUrl}。`
        });
      }
      return reply.code(502).send({
        error: `连接目标宿主失败 (${code}): ${e?.cause?.message ?? e?.message ?? "网络异常"}`
      });
    }

    if (!upstream.ok) {
      const text = await upstream.text().catch(() => "");
      if (upstream.status === 401 || upstream.status === 403) {
        return reply.code(502).send({
          error: `宿主拒绝认证 (${upstream.status})：请填写有效的宿主 Dev Token / 登录凭证。${text ? ` (${text.slice(0, 120)})` : ""}`
        });
      }
      return reply
        .code(502)
        .send({ error: `宿主拒绝热推 (${upstream.status}): ${text.slice(0, 200) || upstream.statusText}` });
    }
    return { ok: true, sha256: bundle.sha256 };
  });

  // --- Production Static Frontend Hosting (Self-Deployable Standalone Service) ---
  const __dirname = path.dirname(fileURLToPath(import.meta.url));
  const candidateStatic =
    options.staticDir ??
    ([
      path.resolve(__dirname, "../../web/dist"),
      path.resolve(__dirname, "../public")
    ].find((p) => existsSync(p)));

  if (candidateStatic && existsSync(candidateStatic)) {
    await app.register(fastifyStatic, {
      root: candidateStatic,
      prefix: "/"
    });
    app.setNotFoundHandler((req, reply) => {
      if (req.url.startsWith("/api/")) {
        return reply.code(404).send({ error: "API route not found" });
      }
      return reply.sendFile("index.html");
    });
  }

  app.addHook("onClose", async () => {
    store.close();
  });

  return { app, store };
}
