import { existsSync } from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import cors from "@fastify/cors";
import fastifyStatic from "@fastify/static";
import {
  validateOmniPluginManifest,
  type OmniPluginManifest
} from "@codex-omni/plugin-sdk";
import { buildOmniPackage, unpackOmniPackage, type OmniPackageFileEntry } from "@omni-studio/packager";
import Fastify, { type FastifyInstance, type FastifyReply, type FastifyRequest } from "fastify";
import { compilePluginSources } from "./compiler.js";
import {
  assertSafeDevPushTarget,
  isOfficialPackageId,
  parseCookies,
  scanPluginRiskSignals,
  SESSION_COOKIE_NAME,
  SESSION_TTL_MS,
  SlidingWindowRateLimiter,
  timingSafeTokenEqual,
  validatePasswordStrength,
  validateUsername,
  verifyPassword,
  type StudioRole
} from "./security.js";
import { OFFICIAL_SEED_PLUGINS } from "./seeds.js";
import { StudioDatabaseStore, type StudioUserRecord } from "./store.js";

const WORKSPACE_TEMPLATE_MAP: Record<string, string> = {
  "sidebar-override": "official.arc-spaces-sidebar",
  "statusbar-fullstack": "official.pro-gpu-statusbar",
  "workbench-tab": "official.sql-api-workbench",
  "theme-3d-shader": "official.glacier-cyber-3d-suite",
  "megacity-3d-theme": "official.cyber-megacity-3d",
  "alpine-3d-theme": "official.alpine-cathedral-3d",
  "kyoto-minimal-theme": "official.kyoto-editorial-suite"
};

const MAX_SOURCE_CHARS = 512 * 1024;
const VALID_ROLES = new Set<StudioRole>(["admin", "developer", "viewer"]);

export interface StudioServerOptions {
  dataDir?: string | undefined;
  dbFilePath?: string | undefined;
  publishToken?: string | undefined;
  staticDir?: string | undefined;
  adminUsername?: string | undefined;
  adminPassword?: string | undefined;
  allowPrivateDevPush?: boolean | undefined;
  corsOrigins?: string[] | undefined;
}

interface AuthPrincipal {
  user: StudioUserRecord | null;
  role: StudioRole;
  userId: string;
  username: string;
  isTokenAdmin: boolean;
  sessionToken?: string;
}

export async function createStudioServer(
  options: StudioServerOptions = {}
): Promise<{ app: FastifyInstance; store: StudioDatabaseStore }> {
  const dataDir = options.dataDir ?? process.env.OMNI_STUDIO_DATA_DIR ?? "./data";
  const publishToken = (options.publishToken ?? process.env.OMNI_STUDIO_PUBLISH_TOKEN ?? "").trim();
  const allowPrivateDevPush =
    options.allowPrivateDevPush ?? process.env.OMNI_STUDIO_ALLOW_PRIVATE_DEV_PUSH === "1";
  const configuredCorsOrigins = (
    options.corsOrigins ??
    (process.env.OMNI_STUDIO_CORS_ORIGINS ?? "")
      .split(",")
      .map((s) => s.trim())
      .filter(Boolean)
  );

  const store = new StudioDatabaseStore(dataDir, options.dbFilePath);
  await store.ensureSeeded();

  // Optional env-driven admin bootstrap for headless/Docker deployments
  const envAdminPassword = (options.adminPassword ?? process.env.OMNI_STUDIO_ADMIN_PASSWORD ?? "").trim();
  const envAdminUsername = (options.adminUsername ?? process.env.OMNI_STUDIO_ADMIN_USERNAME ?? "admin").trim().toLowerCase();
  if (store.countUsers() === 0 && envAdminPassword) {
    const safeUser = validateUsername(envAdminUsername) ?? "admin";
    const pwErr = validatePasswordStrength(envAdminPassword);
    if (pwErr) {
      throw new Error(`OMNI_STUDIO_ADMIN_PASSWORD invalid: ${pwErr}`);
    }
    const created = store.createUser({
      username: safeUser,
      displayName: "管理员",
      password: envAdminPassword,
      role: "admin"
    });
    store.appendAuditLog({
      actorId: created.id,
      actorUsername: created.username,
      action: "auth.bootstrap",
      target: created.username,
      detail: "Initialized via environment variable"
    });
  }

  const app = Fastify({
    logger: false,
    bodyLimit: 8 * 1024 * 1024,
    trustProxy: true
  });

  const loginLimiter = new SlidingWindowRateLimiter();
  const compileLimiter = new SlidingWindowRateLimiter();
  const pushLimiter = new SlidingWindowRateLimiter();

  // Security headers + public read-only CORS for marketplace registry GET/HEAD
  // (keeps strict CORS + CSRF + credentials on all auth/workspace/mutating endpoints).
  app.addHook("onSend", async (req, reply, payload) => {
    reply.header("x-content-type-options", "nosniff");
    reply.header("x-frame-options", "DENY");
    reply.header("referrer-policy", "same-origin");
    reply.header("permissions-policy", "camera=(), microphone=(), geolocation=()");
    const urlPath = (req.url ?? "").split("?")[0] ?? "";
    const isPublicRegistryRead =
      (req.method === "GET" || req.method === "HEAD") &&
      (urlPath === "/api/health" ||
        urlPath === "/api/registry/packages" ||
        urlPath.startsWith("/api/registry/packages/"));
    if (isPublicRegistryRead && !reply.getHeader("access-control-allow-origin")) {
      reply.header("access-control-allow-origin", "*");
      reply.removeHeader("access-control-allow-credentials");
    }
    return payload;
  });

  // Strict CORS: allow same-origin + explicitly configured origins only
  await app.register(cors, {
    origin: (origin, cb) => {
      if (!origin) {
        cb(null, true);
        return;
      }
      if (configuredCorsOrigins.includes(origin)) {
        cb(null, true);
        return;
      }
      cb(null, false);
    },
    credentials: true,
    methods: ["GET", "POST", "PUT", "PATCH", "DELETE", "OPTIONS"]
  });

  app.addContentTypeParser(
    ["application/octet-stream", "application/gzip", "application/x-gzip"],
    { parseAs: "buffer" },
    (_req, body, done) => {
      done(null, body);
    }
  );

  function isHttpsRequest(req: FastifyRequest): boolean {
    const xfProto = String(req.headers["x-forwarded-proto"] ?? "").toLowerCase();
    return req.protocol === "https" || xfProto.split(",")[0]?.trim() === "https";
  }

  function setSessionCookie(req: FastifyRequest, reply: FastifyReply, token: string): void {
    const maxAgeSec = Math.floor(SESSION_TTL_MS / 1000);
    const parts = [
      `${SESSION_COOKIE_NAME}=${encodeURIComponent(token)}`,
      "Path=/",
      "HttpOnly",
      "SameSite=Lax",
      `Max-Age=${maxAgeSec}`
    ];
    if (isHttpsRequest(req)) parts.push("Secure");
    reply.header("set-cookie", parts.join("; "));
  }

  function clearSessionCookie(req: FastifyRequest, reply: FastifyReply): void {
    const parts = [
      `${SESSION_COOKIE_NAME}=`,
      "Path=/",
      "HttpOnly",
      "SameSite=Lax",
      "Max-Age=0"
    ];
    if (isHttpsRequest(req)) parts.push("Secure");
    reply.header("set-cookie", parts.join("; "));
  }

  function resolvePrincipal(req: FastifyRequest): AuthPrincipal | null {
    const authHeader = String(req.headers.authorization ?? "").trim();
    if (authHeader.toLowerCase().startsWith("bearer ")) {
      const token = authHeader.slice(7).trim();
      if (publishToken && token && timingSafeTokenEqual(token, publishToken)) {
        return {
          user: null,
          role: "admin",
          userId: "system:publish-token",
          username: "publish-token",
          isTokenAdmin: true
        };
      }
      if (token) {
        const user = store.getUserBySessionToken(token);
        if (user) {
          return {
            user,
            role: user.role,
            userId: user.id,
            username: user.username,
            isTokenAdmin: false,
            sessionToken: token
          };
        }
      }
    }

    const cookies = parseCookies(req.headers.cookie);
    const cookieToken = cookies[SESSION_COOKIE_NAME];
    if (cookieToken) {
      const user = store.getUserBySessionToken(cookieToken);
      if (user) {
        return {
          user,
          role: user.role,
          userId: user.id,
          username: user.username,
          isTokenAdmin: false,
          sessionToken: cookieToken
        };
      }
    }

    return null;
  }

  function assertSameOriginIfCookieAuth(req: FastifyRequest, principal: AuthPrincipal): boolean {
    // Only needed when browser sends cookie automatically without explicit Bearer header
    if (String(req.headers.authorization ?? "").trim()) return true;
    if (!principal.sessionToken) return true;
    const origin = String(req.headers.origin ?? "").trim();
    if (!origin) return true;
    if (configuredCorsOrigins.includes(origin)) return true;
    const host = String(req.headers["x-forwarded-host"] ?? req.headers.host ?? "").split(",")[0]?.trim();
    if (!host) return false;
    try {
      const originUrl = new URL(origin);
      return originUrl.host === host;
    } catch {
      return false;
    }
  }

  function requireAuth(
    req: FastifyRequest,
    reply: FastifyReply,
    opts?: { roles?: StudioRole[]; checkCsrf?: boolean }
  ): AuthPrincipal | null {
    const principal = resolvePrincipal(req);
    if (!principal) {
      void reply.code(401).send({ error: "请先登录账号后再执行该操作" });
      return null;
    }
    const checkCsrf = opts?.checkCsrf ?? (req.method !== "GET" && req.method !== "HEAD");
    if (checkCsrf && !assertSameOriginIfCookieAuth(req, principal)) {
      void reply.code(403).send({ error: "跨站请求来源未通过校验 (CSRF)" });
      return null;
    }
    if (opts?.roles && !opts.roles.includes(principal.role)) {
      void reply.code(403).send({
        error: `权限不足：当前角色 (${principal.role}) 无法执行该操作`
      });
      return null;
    }
    return principal;
  }

  function canManageResource(principal: AuthPrincipal, resourceId: string, ownerUserId: string | null): boolean {
    if (principal.role === "admin") return true;
    if (isOfficialPackageId(resourceId)) return false;
    if (!ownerUserId) return false;
    return ownerUserId === principal.userId;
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

  function clientIp(req: FastifyRequest): string {
    return String(req.headers["cf-connecting-ip"] ?? req.ip ?? "unknown").trim();
  }

  // --- Health & Service Metadata (Public) ---
  app.get("/api/health", async () => ({
    ok: true,
    service: "codex-omni-studio",
    sdkVersion: "0.3.0",
    writeProtected: true,
    setupRequired: store.countUsers() === 0,
    packagesCount: store.listMarketplacePackages().length,
    workspacesCount: store.listWorkspaces().length
  }));

  // --- Authentication & Self-Account APIs ---
  app.get("/api/auth/status", async (req) => {
    const principal = resolvePrincipal(req);
    const settings = store.getSettings();
    return {
      setupRequired: store.countUsers() === 0,
      allowRegistration: settings.allowRegistration,
      defaultRegisterRole: settings.defaultRegisterRole,
      user: principal?.user ?? null,
      isTokenAdmin: principal?.isTokenAdmin ?? false
    };
  });

  app.post("/api/auth/bootstrap", async (req, reply) => {
    if (store.countUsers() > 0) {
      return reply.code(409).send({ error: "系统已完成初始化，请直接登录" });
    }
    const body = (req.body ?? {}) as { username?: string; displayName?: string; password?: string };
    const username = validateUsername(body.username ?? "");
    if (!username) {
      return reply.code(400).send({ error: "用户名需以字母开头，3-32 位（小写字母/数字/._-）" });
    }
    const pwErr = validatePasswordStrength(body.password ?? "");
    if (pwErr) return reply.code(400).send({ error: pwErr });

    const user = store.createUser({
      username,
      displayName: body.displayName || "管理员",
      password: body.password!,
      role: "admin"
    });
    const session = store.createSession(user.id);
    store.touchUserLogin(user.id);
    setSessionCookie(req, reply, session.token);
    store.appendAuditLog({
      actorId: user.id,
      actorUsername: user.username,
      action: "auth.bootstrap",
      target: user.username,
      detail: "First admin account created"
    });
    return { ok: true, user: store.getUserById(user.id), token: session.token };
  });

  app.post("/api/auth/login", async (req, reply) => {
    const body = (req.body ?? {}) as { username?: string; password?: string };
    const username = (body.username ?? "").trim().toLowerCase();
    const password = body.password ?? "";
    const key = `login:${clientIp(req)}:${username || "empty"}`;
    if (!loginLimiter.check(key, 10, 15 * 60 * 1000)) {
      return reply.code(429).send({ error: "尝试次数过多，请 15 分钟后再试" });
    }
    if (!username || !password) {
      return reply.code(400).send({ error: "请输入用户名和密码" });
    }
    const userAuth = store.getUserAuthByUsername(username);
    if (!userAuth || userAuth.disabled || !verifyPassword(password, userAuth.passwordHash)) {
      store.appendAuditLog({
        actorId: userAuth?.id ?? null,
        actorUsername: username || "anonymous",
        action: "auth.login_failed",
        target: username,
        detail: userAuth?.disabled ? "Account disabled" : "Invalid credentials"
      });
      return reply.code(401).send({ error: "用户名或密码错误" });
    }
    loginLimiter.reset(key);
    const session = store.createSession(userAuth.id);
    store.touchUserLogin(userAuth.id);
    setSessionCookie(req, reply, session.token);
    store.appendAuditLog({
      actorId: userAuth.id,
      actorUsername: userAuth.username,
      action: "auth.login",
      target: userAuth.username,
      detail: `role=${userAuth.role}`
    });
    return { ok: true, user: store.getUserById(userAuth.id), token: session.token };
  });

  app.post("/api/auth/register", async (req, reply) => {
    const settings = store.getSettings();
    if (store.countUsers() === 0) {
      return reply.code(409).send({ error: "系统尚未初始化管理员账号" });
    }
    if (!settings.allowRegistration) {
      return reply.code(403).send({ error: "当前已关闭自助注册，请联系管理员创建账号" });
    }
    const regKey = `reg:${clientIp(req)}`;
    if (!loginLimiter.check(regKey, 10, 60 * 60 * 1000)) {
      return reply.code(429).send({ error: "注册请求过于频繁，请稍后再试" });
    }
    const body = (req.body ?? {}) as { username?: string; displayName?: string; password?: string };
    const username = validateUsername(body.username ?? "");
    if (!username) {
      return reply.code(400).send({ error: "用户名需以字母开头，3-32 位（小写字母/数字/._-）" });
    }
    const pwErr = validatePasswordStrength(body.password ?? "");
    if (pwErr) return reply.code(400).send({ error: pwErr });
    if (store.getUserAuthByUsername(username)) {
      return reply.code(409).send({ error: "该用户名已被占用" });
    }
    const user = store.createUser({
      username,
      displayName: body.displayName || username,
      password: body.password!,
      role: settings.defaultRegisterRole
    });
    const session = store.createSession(user.id);
    store.touchUserLogin(user.id);
    setSessionCookie(req, reply, session.token);
    store.appendAuditLog({
      actorId: user.id,
      actorUsername: user.username,
      action: "auth.register",
      target: user.username,
      detail: `role=${user.role}`
    });
    return { ok: true, user: store.getUserById(user.id), token: session.token };
  });

  app.post("/api/auth/logout", async (req, reply) => {
    const principal = resolvePrincipal(req);
    if (principal?.sessionToken) {
      store.revokeSessionToken(principal.sessionToken);
    }
    clearSessionCookie(req, reply);
    return { ok: true };
  });

  app.post("/api/auth/change-password", async (req, reply) => {
    const principal = requireAuth(req, reply);
    if (!principal || !principal.user) {
      if (principal?.isTokenAdmin) {
        return reply.code(400).send({ error: "令牌管理员不支持修改密码" });
      }
      return;
    }
    const body = (req.body ?? {}) as { currentPassword?: string; newPassword?: string };
    const pwErr = validatePasswordStrength(body.newPassword ?? "");
    if (pwErr) return reply.code(400).send({ error: pwErr });

    const userAuth = store.getUserAuthById(principal.user.id);
    if (!userAuth || !verifyPassword(body.currentPassword ?? "", userAuth.passwordHash)) {
      return reply.code(400).send({ error: "当前密码不正确" });
    }
    store.updateUser(principal.user.id, { password: body.newPassword! });
    store.revokeUserSessions(principal.user.id, principal.sessionToken);
    store.appendAuditLog({
      actorId: principal.user.id,
      actorUsername: principal.user.username,
      action: "auth.change_password",
      target: principal.user.username
    });
    return { ok: true };
  });

  // --- Admin RBAC User Management, Settings & Audit Logs ---
  app.get("/api/admin/users", async (req, reply) => {
    const principal = requireAuth(req, reply, { roles: ["admin"] });
    if (!principal) return;
    return { users: store.listUsers() };
  });

  app.post("/api/admin/users", async (req, reply) => {
    const principal = requireAuth(req, reply, { roles: ["admin"] });
    if (!principal) return;
    const body = (req.body ?? {}) as {
      username?: string;
      displayName?: string;
      password?: string;
      role?: StudioRole;
    };
    const username = validateUsername(body.username ?? "");
    if (!username) {
      return reply.code(400).send({ error: "用户名需以字母开头，3-32 位（小写字母/数字/._-）" });
    }
    const pwErr = validatePasswordStrength(body.password ?? "");
    if (pwErr) return reply.code(400).send({ error: pwErr });
    const role: StudioRole = body.role && VALID_ROLES.has(body.role) ? body.role : "developer";
    if (store.getUserAuthByUsername(username)) {
      return reply.code(409).send({ error: "该用户名已存在" });
    }
    const created = store.createUser({
      username,
      displayName: body.displayName || username,
      password: body.password!,
      role
    });
    store.appendAuditLog({
      actorId: principal.userId,
      actorUsername: principal.username,
      action: "admin.user_create",
      target: created.username,
      detail: `role=${created.role}`
    });
    return { ok: true, user: created };
  });

  app.patch("/api/admin/users/:id", async (req, reply) => {
    const principal = requireAuth(req, reply, { roles: ["admin"] });
    if (!principal) return;
    const { id } = req.params as { id: string };
    const target = store.getUserById(id);
    if (!target) return reply.code(404).send({ error: "用户不存在" });

    const body = (req.body ?? {}) as {
      displayName?: string;
      role?: StudioRole;
      disabled?: boolean;
      password?: string;
    };
    if (body.role !== undefined && !VALID_ROLES.has(body.role)) {
      return reply.code(400).send({ error: "无效的角色类型" });
    }
    if (body.password !== undefined) {
      const pwErr = validatePasswordStrength(body.password);
      if (pwErr) return reply.code(400).send({ error: pwErr });
    }
    if (id === principal.userId && (body.disabled === true || (body.role && body.role !== "admin"))) {
      return reply.code(400).send({ error: "不能禁用或降级当前登录的管理员账号" });
    }
    const wouldRemoveAdmin =
      target.role === "admin" &&
      !target.disabled &&
      ((body.role && body.role !== "admin") || body.disabled === true);
    if (wouldRemoveAdmin && store.countActiveAdmins() <= 1) {
      return reply.code(400).send({ error: "至少需要保留一个启用的管理员账号" });
    }

    const updated = store.updateUser(id, {
      displayName: body.displayName,
      role: body.role,
      disabled: body.disabled,
      password: body.password
    });
    store.appendAuditLog({
      actorId: principal.userId,
      actorUsername: principal.username,
      action: "admin.user_update",
      target: target.username,
      detail: `role=${updated?.role}, disabled=${String(updated?.disabled)}${body.password ? ", password_reset" : ""}`
    });
    return { ok: true, user: updated };
  });

  app.delete("/api/admin/users/:id", async (req, reply) => {
    const principal = requireAuth(req, reply, { roles: ["admin"] });
    if (!principal) return;
    const { id } = req.params as { id: string };
    const target = store.getUserById(id);
    if (!target) return reply.code(404).send({ error: "用户不存在" });
    if (id === principal.userId) {
      return reply.code(400).send({ error: "不能删除当前登录的管理员账号" });
    }
    if (target.role === "admin" && !target.disabled && store.countActiveAdmins() <= 1) {
      return reply.code(400).send({ error: "至少需要保留一个启用的管理员账号" });
    }
    store.deleteUser(id);
    store.appendAuditLog({
      actorId: principal.userId,
      actorUsername: principal.username,
      action: "admin.user_delete",
      target: target.username
    });
    return { ok: true, id };
  });

  app.get("/api/admin/settings", async (req, reply) => {
    const principal = requireAuth(req, reply, { roles: ["admin"] });
    if (!principal) return;
    return { settings: store.getSettings() };
  });

  app.put("/api/admin/settings", async (req, reply) => {
    const principal = requireAuth(req, reply, { roles: ["admin"] });
    if (!principal) return;
    const body = (req.body ?? {}) as {
      allowRegistration?: boolean;
      defaultRegisterRole?: "viewer" | "developer";
    };
    const patch: {
      allowRegistration?: boolean;
      defaultRegisterRole?: "viewer" | "developer";
    } = {};
    if (typeof body.allowRegistration === "boolean") {
      patch.allowRegistration = body.allowRegistration;
    }
    if (body.defaultRegisterRole === "developer" || body.defaultRegisterRole === "viewer") {
      patch.defaultRegisterRole = body.defaultRegisterRole;
    }
    const next = store.updateSettings(patch);
    store.appendAuditLog({
      actorId: principal.userId,
      actorUsername: principal.username,
      action: "admin.settings_update",
      target: "studio_settings",
      detail: JSON.stringify(next)
    });
    return { ok: true, settings: next };
  });

  app.get("/api/admin/audit-logs", async (req, reply) => {
    const principal = requireAuth(req, reply, { roles: ["admin"] });
    if (!principal) return;
    const q = req.query as { limit?: string };
    const limit = Number.parseInt(q.limit ?? "80", 10);
    return { logs: store.listAuditLogs(Number.isFinite(limit) ? limit : 80) };
  });

  // --- Public Marketplace Registry Read APIs (广场免登录浏览) ---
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
    const clientSource = bundle?.files["src/client.tsx"]?.content ?? "";
    const serverSource = bundle?.files["src/server.ts"]?.content ?? "";
    return {
      package: pkg,
      clientSource,
      serverSource,
      styleCss: bundle?.files["dist/client.css"]?.content ?? "",
      clientMjs: bundle?.files["dist/client.mjs"]?.content ?? "",
      securityWarnings: scanPluginRiskSignals({ clientTsx: clientSource, serverTs: serverSource })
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

  const servePackageAsset = (
    req: FastifyRequest,
    reply: FastifyReply,
    id: string,
    version: string | undefined,
    assetPath: string,
    immutable: boolean
  ) => {
    const asset = store.readPackageAsset(id, version, assetPath);
    if (!asset) return reply.code(404).send({ error: "Package asset not found" });
    reply.header("etag", asset.etag);
    reply.header(
      "cache-control",
      immutable ? "public, max-age=31536000, immutable" : "public, max-age=60, must-revalidate"
    );
    if (req.headers["if-none-match"] === asset.etag) {
      return reply.code(304).send();
    }
    reply.header("content-type", asset.contentType);
    if (asset.isSvg) {
      reply.header("content-security-policy", "default-src 'none'; style-src 'unsafe-inline'; img-src data:");
    }
    return reply.send(asset.buffer);
  };

  app.get("/api/registry/packages/:id/:version/assets/*", async (req, reply) => {
    const params = req.params as { id: string; version: string; "*": string };
    return servePackageAsset(req, reply, params.id, params.version, params["*"] ?? "", true);
  });

  app.get("/api/registry/packages/:id/assets/*", async (req, reply) => {
    const params = req.params as { id: string; "*": string };
    return servePackageAsset(req, reply, params.id, undefined, params["*"] ?? "", false);
  });

  // --- Protected Marketplace Write APIs (developer / admin + ownership + official lock) ---
  app.delete("/api/registry/packages/:id", async (req, reply) => {
    const principal = requireAuth(req, reply, { roles: ["admin", "developer"] });
    if (!principal) return;
    const { id } = req.params as { id: string };
    const existing = store.getMarketplacePackage(id);
    if (!existing) return reply.code(404).send({ error: `Package "${id}" not found` });
    if (!canManageResource(principal, existing.id, existing.ownerUserId)) {
      return reply.code(403).send({ error: "无权下架官方包或其他开发者的插件" });
    }
    store.deletePackage(id);
    store.appendAuditLog({
      actorId: principal.userId,
      actorUsername: principal.username,
      action: "marketplace.delete",
      target: id
    });
    return { ok: true, id };
  });

  app.post("/api/registry/publish", { bodyLimit: 50 * 1024 * 1024 }, async (req, reply) => {
    const principal = requireAuth(req, reply, { roles: ["admin", "developer"] });
    if (!principal) return;
    try {
      let targetManifest: OmniPluginManifest;
      let archiveBuffer: Buffer;
      let securityWarnings: ReturnType<typeof scanPluginRiskSignals> = [];

      if (Buffer.isBuffer(req.body)) {
        const unpacked = unpackOmniPackage(req.body);
        targetManifest = unpacked.manifest;
        archiveBuffer = req.body;
        securityWarnings = scanPluginRiskSignals({
          clientTsx: unpacked.files["src/client.tsx"]?.content ?? unpacked.files["dist/client.mjs"]?.content,
          serverTs: unpacked.files["src/server.ts"]?.content ?? unpacked.files["dist/server.mjs"]?.content
        });
      } else {
        const body = (req.body ?? {}) as {
          manifest?: unknown;
          clientTsx?: string;
          serverTs?: string;
          shaderGlsl?: string;
          styleCss?: string;
        };
        if ((body.clientTsx?.length ?? 0) > MAX_SOURCE_CHARS || (body.serverTs?.length ?? 0) > MAX_SOURCE_CHARS) {
          return reply.code(413).send({ error: "源码体积超过 512 KB 上限" });
        }
        const check = validateOmniPluginManifest(body.manifest);
        if (!check.ok) return reply.code(400).send({ error: check.error });
        const finalManifest = mergeShaderIntoManifest(check.manifest, body.shaderGlsl);

        const existing = store.getMarketplacePackage(finalManifest.id);
        if (isOfficialPackageId(finalManifest.id) && principal.role !== "admin") {
          return reply.code(403).send({ error: "普通开发者不能使用 official.* 官方命名空间发布插件" });
        }
        if (existing && !canManageResource(principal, existing.id, existing.ownerUserId)) {
          return reply.code(403).send({ error: `插件 "${existing.id}" 归属其他开发者，无权覆盖发布` });
        }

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

        const built = buildOmniPackage({ manifest: finalManifest, files });
        archiveBuffer = built.archiveBuffer;
        targetManifest = finalManifest;
        securityWarnings = scanPluginRiskSignals({
          clientTsx: body.clientTsx,
          serverTs: body.serverTs
        });
      }

      const existingPkg = store.getMarketplacePackage(targetManifest.id);
      if (isOfficialPackageId(targetManifest.id) && principal.role !== "admin") {
        return reply.code(403).send({ error: "普通开发者不能使用 official.* 官方命名空间发布插件" });
      }
      if (existingPkg && !canManageResource(principal, existingPkg.id, existingPkg.ownerUserId)) {
        return reply.code(403).send({ error: `插件 "${existingPkg.id}" 归属其他开发者，无权覆盖发布` });
      }

      const ownerUserId = principal.isTokenAdmin ? null : principal.userId;
      const published = store.publishArchive(archiveBuffer, existingPkg?.ownerUserId ?? ownerUserId);
      store.appendAuditLog({
        actorId: principal.userId,
        actorUsername: principal.username,
        action: "marketplace.publish",
        target: `${published.id}@${published.version}`,
        detail: securityWarnings.length > 0 ? `warnings=${securityWarnings.length}` : "clean"
      });
      return { ok: true, package: published, securityWarnings };
    } catch (err) {
      return reply.code(400).send({ error: err instanceof Error ? err.message : String(err) });
    }
  });

  // --- Creator Studio Workspaces, Compiler & SSRF-Safe Dev-Link Push APIs (需要登录) ---
  app.get("/api/workspaces", async (req, reply) => {
    const principal = requireAuth(req, reply);
    if (!principal) return;
    return {
      workspaces: store.listWorkspaces({
        userId: principal.userId,
        isAdmin: principal.role === "admin"
      })
    };
  });

  app.post("/api/workspaces", async (req, reply) => {
    const principal = requireAuth(req, reply, { roles: ["admin", "developer"] });
    if (!principal) return;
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
    if (isOfficialPackageId(nextId) && principal.role !== "admin") {
      return reply.code(403).send({ error: "普通开发者不能创建 official.* 命名空间工程" });
    }
    const existing = store.getWorkspace(nextId);
    if (existing && !canManageResource(principal, existing.id, existing.ownerUserId)) {
      return reply.code(403).send({ error: "该工程 ID 已被占用" });
    }

    const nextName = body.name?.trim() || `${seed.manifest.name} · 新工程`;
    const nextManifest = {
      ...structuredClone(seed.manifest),
      id: nextId,
      name: nextName,
      author: body.author?.trim() || principal.user?.displayName || principal.username,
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
      styleCss: seed.styleCss ?? "",
      ownerUserId: principal.isTokenAdmin ? null : principal.userId
    });
    store.appendAuditLog({
      actorId: principal.userId,
      actorUsername: principal.username,
      action: "workspace.create",
      target: ws.id
    });
    return { ok: true, workspace: ws };
  });

  app.delete("/api/workspaces/:id", async (req, reply) => {
    const principal = requireAuth(req, reply, { roles: ["admin", "developer"] });
    if (!principal) return;
    const { id } = req.params as { id: string };
    const existing = store.getWorkspace(id);
    if (!existing) return reply.code(404).send({ error: "Workspace not found" });
    if (!canManageResource(principal, existing.id, existing.ownerUserId)) {
      return reply.code(403).send({ error: "无权删除官方示例或其他开发者的工程" });
    }
    store.deleteWorkspace(id);
    store.appendAuditLog({
      actorId: principal.userId,
      actorUsername: principal.username,
      action: "workspace.delete",
      target: id
    });
    return { ok: true, id };
  });

  app.post("/api/workspaces/restore-defaults", async (req, reply) => {
    const principal = requireAuth(req, reply, { roles: ["admin"] });
    if (!principal) return;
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
        styleCss: seed.styleCss ?? "",
        ownerUserId: null
      });
      restored += 1;
    }
    store.appendAuditLog({
      actorId: principal.userId,
      actorUsername: principal.username,
      action: "workspace.restore_defaults",
      target: "official",
      detail: `restored=${restored}`
    });
    return { ok: true, restored, workspaces: store.listWorkspaces() };
  });

  app.post("/api/workspaces/fork", async (req, reply) => {
    const principal = requireAuth(req, reply, { roles: ["admin", "developer"] });
    if (!principal) return;
    const body = req.body as { sourcePackageId: string; newId: string; newName: string; author?: string };
    const bundle = store.readUnpackedBundle(body.sourcePackageId);
    if (!bundle) return reply.code(404).send({ error: "Source package not found" });

    const newId = body.newId.trim().toLowerCase();
    if (isOfficialPackageId(newId) && principal.role !== "admin") {
      return reply.code(403).send({ error: "派生工程不能使用 official.* 官方命名空间" });
    }
    const existing = store.getWorkspace(newId);
    if (existing && !canManageResource(principal, existing.id, existing.ownerUserId)) {
      return reply.code(403).send({ error: "该工程 ID 已被占用" });
    }

    const forkedManifest = {
      ...bundle.manifest,
      id: newId,
      name: body.newName.trim(),
      author: body.author?.trim() || principal.user?.displayName || principal.username,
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
      styleCss: bundle.files["dist/client.css"]?.content ?? "",
      ownerUserId: principal.isTokenAdmin ? null : principal.userId
    });
    store.appendAuditLog({
      actorId: principal.userId,
      actorUsername: principal.username,
      action: "workspace.fork",
      target: `${body.sourcePackageId} -> ${ws.id}`
    });
    return { ok: true, workspace: ws };
  });

  app.put("/api/workspaces/:id", async (req, reply) => {
    const principal = requireAuth(req, reply, { roles: ["admin", "developer"] });
    if (!principal) return;
    const { id } = req.params as { id: string };
    const existing = store.getWorkspace(id);
    if (existing && !canManageResource(principal, existing.id, existing.ownerUserId)) {
      return reply.code(403).send({ error: "无权修改官方示例或其他开发者的工程（请先派生二开）" });
    }
    if (!existing && isOfficialPackageId(id) && principal.role !== "admin") {
      return reply.code(403).send({ error: "普通开发者不能创建 official.* 命名空间工程" });
    }

    const body = req.body as {
      manifest: unknown;
      clientTsx?: string;
      serverTs?: string;
      shaderGlsl?: string;
      styleCss?: string;
    };
    if ((body.clientTsx?.length ?? 0) > MAX_SOURCE_CHARS || (body.serverTs?.length ?? 0) > MAX_SOURCE_CHARS) {
      return reply.code(413).send({ error: "源码体积超过 512 KB 上限" });
    }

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
      styleCss: body.styleCss ?? "",
      ownerUserId: existing?.ownerUserId ?? (principal.isTokenAdmin ? null : principal.userId)
    });

    const securityWarnings = scanPluginRiskSignals({
      clientTsx: body.clientTsx,
      serverTs: body.serverTs
    });
    return {
      ok: compiled.ok,
      workspace: saved,
      compiled,
      securityWarnings
    };
  });

  app.post("/api/compile", async (req, reply) => {
    const principal = requireAuth(req, reply, { roles: ["admin", "developer"] });
    if (!principal) return;
    if (!compileLimiter.check(`compile:${principal.userId}`, 60, 60 * 1000)) {
      return reply.code(429).send({ error: "编译请求过于频繁，请稍候" });
    }
    const body = (req.body ?? {}) as { clientTsx?: string; serverTs?: string };
    if ((body.clientTsx?.length ?? 0) > MAX_SOURCE_CHARS || (body.serverTs?.length ?? 0) > MAX_SOURCE_CHARS) {
      return reply.code(413).send({ error: "源码体积超过 512 KB 上限" });
    }
    const res = await compilePluginSources(body);
    return {
      ...res,
      securityWarnings: scanPluginRiskSignals({
        clientTsx: body.clientTsx,
        serverTs: body.serverTs
      })
    };
  });

  app.post("/api/workspaces/:id/build-archive", async (req, reply) => {
    const principal = requireAuth(req, reply, { roles: ["admin", "developer"] });
    if (!principal) return;
    if (!pushLimiter.check(`build:${principal.userId}`, 30, 60 * 1000)) {
      return reply.code(429).send({ error: "打包操作过于频繁，请稍候" });
    }
    const { id } = req.params as { id: string };
    const ws = store.getWorkspace(id);
    if (!ws) return reply.code(404).send({ error: "Workspace not found" });
    if (!canManageResource(principal, ws.id, ws.ownerUserId)) {
      return reply.code(403).send({ error: "无权打包他人工程，请先派生为自己的工程" });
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
    store.appendAuditLog({
      actorId: principal.userId,
      actorUsername: principal.username,
      action: "dev_push.build_archive",
      target: id,
      detail: `sha256=${bundle.sha256.slice(0, 12)}`
    });
    return {
      ok: true,
      pluginId: finalManifest.id,
      sha256: bundle.sha256,
      archiveBase64: archiveBuffer.toString("base64"),
      securityWarnings: scanPluginRiskSignals({ clientTsx: ws.clientTsx, serverTs: ws.serverTs })
    };
  });

  app.post("/api/workspaces/:id/dev-push", async (req, reply) => {
    const principal = requireAuth(req, reply, { roles: ["admin", "developer"] });
    if (!principal) return;
    if (!pushLimiter.check(`push:${principal.userId}`, 20, 60 * 1000)) {
      return reply.code(429).send({ error: "热推操作过于频繁，请 1 分钟后再试" });
    }

    const { id } = req.params as { id: string };
    const body = (req.body ?? {}) as { hostUrl?: string; devToken?: string };
    const ws = store.getWorkspace(id);
    if (!ws) return reply.code(404).send({ error: "Workspace not found" });
    if (!canManageResource(principal, ws.id, ws.ownerUserId)) {
      return reply.code(403).send({ error: "无权推送他人工程，请先派生为自己的工程" });
    }

    let safeHostUrl: string;
    try {
      safeHostUrl = await assertSafeDevPushTarget(body.hostUrl ?? "", {
        allowPrivate: allowPrivateDevPush && principal.role === "admin"
      });
    } catch (err) {
      const msg = err instanceof Error ? err.message : "目标宿主地址校验未通过";
      store.appendAuditLog({
        actorId: principal.userId,
        actorUsername: principal.username,
        action: "dev_push.blocked",
        target: id,
        detail: `${body.hostUrl ?? ""} (${msg})`
      });
      return reply.code(400).send({ error: msg });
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
        redirect: "manual",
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
      let msg = `连接目标宿主失败 (${code}): ${e?.cause?.message ?? e?.message ?? "网络异常"}`;
      if (code === "ECONNREFUSED") {
        msg = `无法连接目标宿主 ${safeHostUrl} (ECONNREFUSED)，请确认宿主已启动并开放端口。`;
      } else if (code === "TimeoutError" || code === "AbortError") {
        msg = `连接目标宿主超时 (10s)：请检查 ${safeHostUrl} 是否可达。`;
      } else if (code === "ENOTFOUND" || code === "EAI_AGAIN") {
        msg = `目标宿主域名无法解析 (${code})：请核对 ${safeHostUrl}。`;
      }
      store.appendAuditLog({
        actorId: principal.userId,
        actorUsername: principal.username,
        action: "dev_push.failed",
        target: id,
        detail: `${safeHostUrl} -> ${code}`
      });
      return reply.code(422).send({ error: msg });
    }

    if (upstream.status >= 300 && upstream.status < 400) {
      store.appendAuditLog({
        actorId: principal.userId,
        actorUsername: principal.username,
        action: "dev_push.redirect_blocked",
        target: id,
        detail: `${safeHostUrl} -> HTTP ${upstream.status}`
      });
      return reply.code(422).send({
        error: `目标宿主返回重定向 (HTTP ${upstream.status})，出于防 SSRF 安全策略已拦截，请直接填写最终 HTTPS 地址。`
      });
    }

    if (!upstream.ok) {
      const text = await upstream.text().catch(() => "");
      store.appendAuditLog({
        actorId: principal.userId,
        actorUsername: principal.username,
        action: "dev_push.rejected",
        target: id,
        detail: `${safeHostUrl} -> HTTP ${upstream.status}`
      });
      if (upstream.status === 401 || upstream.status === 403) {
        return reply.code(422).send({
          error: `宿主拒绝认证 (${upstream.status})：请填写有效的宿主 Dev Token / 登录凭证。${text ? ` (${text.slice(0, 120)})` : ""}`
        });
      }
      return reply
        .code(422)
        .send({ error: `宿主拒绝热推 (${upstream.status}): ${text.slice(0, 200) || upstream.statusText}` });
    }

    const upstreamJson = (await upstream.json().catch(() => ({}))) as { pluginId?: string };
    store.appendAuditLog({
      actorId: principal.userId,
      actorUsername: principal.username,
      action: "dev_push.ok",
      target: id,
      detail: `${safeHostUrl} sha256=${bundle.sha256.slice(0, 12)}`
    });
    return {
      ok: true,
      pluginId: upstreamJson.pluginId ?? finalManifest.id,
      sha256: bundle.sha256,
      securityWarnings: scanPluginRiskSignals({ clientTsx: ws.clientTsx, serverTs: ws.serverTs })
    };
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
