import { RETIRED_PRESETS, studioArtwork } from "@codex-omni/plugin-sdk/studio";
import { randomUUID } from "node:crypto";
import { mkdirSync, readFileSync, rmSync, writeFileSync, existsSync } from "node:fs";
import path from "node:path";
import { DatabaseSync } from "node:sqlite";
import type {
  OmniMarketplacePackageSummary,
  OmniPluginManifest
} from "@codex-omni/plugin-sdk";
import {
  buildOmniPackage,
  unpackOmniPackage,
  type OmniPackageBundle,
  type OmniPackageFileEntry
} from "@omni-studio/packager";
import { compilePluginSources } from "./compiler.js";
import {
  generateSessionToken,
  hashPassword,
  hashSessionToken,
  SESSION_TTL_MS,
  type StudioRole
} from "./security.js";
import { OFFICIAL_SEED_PLUGINS, OFFICIAL_THEME_CATALOG_PACKAGES } from "./seeds.js";

export interface StudioUserRecord {
  id: string;
  username: string;
  displayName: string;
  role: StudioRole;
  disabled: boolean;
  createdAt: string;
  updatedAt: string;
  lastLoginAt: string | null;
}

export interface StudioAuditLogRecord {
  id: number;
  actorId: string | null;
  actorUsername: string;
  action: string;
  target: string;
  detail: string;
  createdAt: string;
}

export interface StudioSettingsRecord {
  allowRegistration: boolean;
  defaultRegisterRole: "viewer" | "developer";
}

export interface StudioMarketplacePackageDto extends OmniMarketplacePackageSummary {
  publishedAt: string;
  ownerUserId: string | null;
  ownerUsername: string | null;
  isOfficial: boolean;
}

export interface StudioWorkspaceRecord {
  id: string;
  name: string;
  manifest: OmniPluginManifest;
  clientTsx: string;
  serverTs: string;
  shaderGlsl: string;
  styleCss: string;
  ownerUserId: string | null;
  ownerUsername: string | null;
  isOfficial: boolean;
  updatedAt: string;
}

export interface MarketplaceVersionRecord {
  packageId: string;
  version: string;
  sha256: string;
  createdAt: string;
  downloadUrl: string;
}

const MAX_ASSET_CACHE_ENTRIES = 128;

export interface CachedPackageAsset {
  buffer: Buffer;
  contentType: string;
  etag: string;
  isSvg: boolean;
}

const ASSET_CONTENT_TYPES: Record<string, string> = {
  ".svg": "image/svg+xml; charset=utf-8",
  ".webp": "image/webp",
  ".png": "image/png",
  ".jpg": "image/jpeg",
  ".jpeg": "image/jpeg",
  ".gif": "image/gif",
  ".avif": "image/avif",
  ".css": "text/css; charset=utf-8"
};

export function compareSemver(a: string, b: string): number {
  const parse = (v: string) =>
    v
      .trim()
      .replace(/^v/i, "")
      .split("-")[0]!
      .split(".")
      .map((n) => Number.parseInt(n, 10) || 0);
  const pa = parse(a);
  const pb = parse(b);
  const len = Math.max(pa.length, pb.length, 3);
  for (let i = 0; i < len; i += 1) {
    const diff = (pa[i] ?? 0) - (pb[i] ?? 0);
    if (diff !== 0) return diff;
  }
  return 0;
}

function normalizeSafeAssetPath(rawPath: string): string | null {
  const clean = rawPath.replace(/^\/+/, "");
  if (!clean || clean.includes("..") || clean.includes("\\") || clean.includes("\0")) return null;
  if (!/^[a-zA-Z0-9._-]+(?:\/[a-zA-Z0-9._-]+)*$/.test(clean)) return null;
  return clean;
}

export class StudioDatabaseStore {
  readonly dataDir: string;
  readonly registryBlobDir: string;
  private readonly db: DatabaseSync;
  private readonly assetCache = new Map<string, CachedPackageAsset>();

  constructor(dataDir: string, dbFilePath?: string) {
    this.dataDir = path.resolve(dataDir);
    this.registryBlobDir = path.join(this.dataDir, "registry");
    mkdirSync(this.registryBlobDir, { recursive: true });
    const resolvedDb = dbFilePath ? path.resolve(dbFilePath) : path.join(this.dataDir, "omni-studio.db");
    mkdirSync(path.dirname(resolvedDb), { recursive: true });

    this.db = new DatabaseSync(resolvedDb);
    this.db.exec(`
      PRAGMA journal_mode = WAL;
      PRAGMA foreign_keys = ON;

      CREATE TABLE IF NOT EXISTS marketplace_packages (
        id TEXT PRIMARY KEY,
        name TEXT NOT NULL,
        en_name TEXT,
        latest_version TEXT NOT NULL,
        kind TEXT NOT NULL,
        category TEXT NOT NULL,
        author TEXT NOT NULL,
        description TEXT NOT NULL,
        tags_json TEXT NOT NULL,
        permissions_json TEXT NOT NULL,
        overrides_json TEXT NOT NULL,
        manifest_json TEXT NOT NULL,
        sha256 TEXT NOT NULL,
        downloads INTEGER NOT NULL DEFAULT 0,
        updated_at TEXT NOT NULL
      );

      CREATE TABLE IF NOT EXISTS marketplace_versions (
        package_id TEXT NOT NULL,
        version TEXT NOT NULL,
        sha256 TEXT NOT NULL,
        blob_rel_path TEXT NOT NULL,
        manifest_json TEXT NOT NULL,
        created_at TEXT NOT NULL,
        PRIMARY KEY (package_id, version),
        FOREIGN KEY (package_id) REFERENCES marketplace_packages(id) ON DELETE CASCADE
      );

      CREATE TABLE IF NOT EXISTS studio_workspaces (
        id TEXT PRIMARY KEY,
        name TEXT NOT NULL,
        manifest_json TEXT NOT NULL,
        client_tsx TEXT NOT NULL,
        server_ts TEXT NOT NULL,
        shader_glsl TEXT NOT NULL,
        style_css TEXT NOT NULL,
        owner_user_id TEXT,
        updated_at TEXT NOT NULL
      );

      CREATE TABLE IF NOT EXISTS studio_users (
        id TEXT PRIMARY KEY,
        username TEXT NOT NULL UNIQUE,
        display_name TEXT NOT NULL,
        password_hash TEXT NOT NULL,
        role TEXT NOT NULL CHECK (role IN ('admin', 'developer', 'viewer')),
        disabled INTEGER NOT NULL DEFAULT 0,
        created_at TEXT NOT NULL,
        updated_at TEXT NOT NULL,
        last_login_at TEXT
      );

      CREATE TABLE IF NOT EXISTS studio_sessions (
        token_hash TEXT PRIMARY KEY,
        user_id TEXT NOT NULL,
        expires_at TEXT NOT NULL,
        created_at TEXT NOT NULL,
        FOREIGN KEY (user_id) REFERENCES studio_users(id) ON DELETE CASCADE
      );

      CREATE TABLE IF NOT EXISTS studio_settings (
        key TEXT PRIMARY KEY,
        value TEXT NOT NULL,
        updated_at TEXT NOT NULL
      );

      CREATE TABLE IF NOT EXISTS studio_audit_logs (
        id INTEGER PRIMARY KEY AUTOINCREMENT,
        actor_id TEXT,
        actor_username TEXT NOT NULL,
        action TEXT NOT NULL,
        target TEXT NOT NULL,
        detail TEXT NOT NULL,
        created_at TEXT NOT NULL
      );
    `);

    this.ensureColumn("marketplace_packages", "owner_user_id", "TEXT");
    this.ensureColumn("studio_workspaces", "owner_user_id", "TEXT");
    this.ensureColumn("marketplace_packages", "published_at", "TEXT");
    // Recover first publication before removing obsolete version records.
    this.db.exec(`UPDATE marketplace_packages SET published_at = COALESCE(
      (SELECT MIN(created_at) FROM marketplace_versions WHERE package_id = marketplace_packages.id),
      updated_at) WHERE published_at IS NULL`);
  }

  private ensureColumn(table: string, column: string, definition: string): void {
    const cols = this.db.prepare(`PRAGMA table_info(${table})`).all() as Array<{ name: string }>;
    if (!cols.some((c) => c.name === column)) {
      this.db.exec(`ALTER TABLE ${table} ADD COLUMN ${column} ${definition}`);
    }
  }

  async ensureSeeded(): Promise<void> {
    for (const seed of OFFICIAL_SEED_PLUGINS) {
      const currentPkg = this.getMarketplacePackage(seed.manifest.id);
      const existingVersion = this.db
        .prepare("SELECT 1 FROM marketplace_versions WHERE package_id = ? AND version = ?")
        .get(seed.manifest.id, seed.manifest.version);
      const hasNewerPublished = Boolean(
        currentPkg && compareSemver(currentPkg.version, seed.manifest.version) > 0
      );
      if (!existingVersion && !hasNewerPublished) {
        const compiled = await compilePluginSources({
          clientTsx: seed.clientTsx,
          serverTs: seed.serverTs
        });
        if (!compiled.ok || !compiled.clientMjs) {
          throw new Error(
            `Official seed ${seed.manifest.id}@${seed.manifest.version} client compile failed: ${compiled.errors.join("; ")}`
          );
        }
        const files: Record<string, OmniPackageFileEntry> = {
          "src/client.tsx": { encoding: "utf8", content: seed.clientTsx }
        };
        if (compiled.clientMjs) {
          files["dist/client.mjs"] = { encoding: "utf8", content: compiled.clientMjs };
        }
        if (seed.serverTs) {
          files["src/server.ts"] = { encoding: "utf8", content: seed.serverTs };
        }
        if (compiled.serverMjs) {
          files["dist/server.mjs"] = { encoding: "utf8", content: compiled.serverMjs };
        }
        const shaderGlsl = seed.manifest.contributes.shaders[0]?.fragmentShader ?? seed.shaderGlsl ?? "";
        if (shaderGlsl.trim()) {
          files["shaders/main.glsl"] = { encoding: "utf8", content: shaderGlsl };
        }
        const { archiveBuffer } = buildOmniPackage({
          manifest: seed.manifest,
          files
        });
        this.publishArchive(archiveBuffer, null);
      }

      const existingWs = this.db
        .prepare("SELECT 1 FROM studio_workspaces WHERE id = ?")
        .get(seed.manifest.id);
      if (!existingWs) {
        this.saveWorkspace({
          id: seed.manifest.id,
          name: seed.manifest.name,
          manifest: seed.manifest,
          clientTsx: seed.clientTsx,
          serverTs: seed.serverTs ?? "",
          shaderGlsl: seed.manifest.contributes.shaders[0]?.fragmentShader ?? seed.shaderGlsl ?? "",
          styleCss: seed.styleCss ?? "",
          ownerUserId: null
        });
      }
    }

    // Declarative themes do not need their own IDE workspaces.
    // Seed older presets first on a fresh registry so new arrivals appear first.
    const hasWallpaper = (seed: typeof OFFICIAL_THEME_CATALOG_PACKAGES[number]) =>
      Boolean(seed.manifest.contributes.themes[0]?.layoutConfig?.canvasBgMedia);
    for (const themePkg of OFFICIAL_THEME_CATALOG_PACKAGES.toSorted((a, b) =>
      Number(hasWallpaper(a)) - Number(hasWallpaper(b)))) {
      const currentPkg = this.getMarketplacePackage(themePkg.manifest.id);
      const existingVersion = this.db
        .prepare("SELECT 1 FROM marketplace_versions WHERE package_id = ? AND version = ?")
        .get(themePkg.manifest.id, themePkg.manifest.version);
      const hasNewerPublished = Boolean(
        currentPkg && compareSemver(currentPkg.version, themePkg.manifest.version) > 0
      );
      if (!existingVersion && !hasNewerPublished) {
        const files: Record<string, OmniPackageFileEntry> = {
          "src/client.tsx": { encoding: "utf8", content: themePkg.clientTsx }
        };
        const { archiveBuffer } = buildOmniPackage({
          manifest: themePkg.manifest,
          files
        });
        this.publishArchive(archiveBuffer, null);
      }
    }
    this.pruneLegacyThemes();
  }

  private pruneLegacyThemes() {
    // Limit the migration to known official themes. Never touch user packages or IDE drafts.
    const retired = new Set([...RETIRED_PRESETS].map(id => 'official.theme.' + id));
    const seeds = [...OFFICIAL_SEED_PLUGINS, ...OFFICIAL_THEME_CATALOG_PACKAGES];
    const live = new Map(seeds.filter(s => s.manifest.kind === "theme").map(s => [s.manifest.id, s.manifest.version]));
    const rows = this.db.prepare(`SELECT id, latest_version FROM marketplace_packages
      WHERE owner_user_id IS NULL AND kind = 'theme'`).all() as {id: string; latest_version: string}[];
    for (const {id, latest_version} of rows) {
      if (retired.has(id)) {
        this.deletePackage(id);
      } else if (live.get(id) === latest_version && this.readPackageArchive(id)) {
        for (const {version} of this.listPackageVersions(id)) {
          if (version === latest_version || !/^[a-zA-Z0-9.+-]+$/.test(version)) continue;
          rmSync(path.join(this.registryBlobDir, id, version + ".omni-pkg"), {force: true});
          this.db.prepare("DELETE FROM marketplace_versions WHERE package_id = ? AND version = ?").run(id, version);
        }
      }
    }
  }

  publishArchive(archiveBuffer: Buffer, ownerUserId: string | null = null): StudioMarketplacePackageDto {
    const bundle = unpackOmniPackage(archiveBuffer);
    const { manifest, sha256 } = bundle;
    const now = new Date().toISOString();
    const pkgFolder = manifest.id.replace(/[^a-zA-Z0-9._-]/g, "_");
    const blobRel = path.posix.join(pkgFolder, `${manifest.version}.omni-pkg`);
    const blobAbs = path.join(this.registryBlobDir, blobRel);
    mkdirSync(path.dirname(blobAbs), { recursive: true });
    writeFileSync(blobAbs, archiveBuffer);

    const category = manifest.marketplace?.category ?? "workbench-tool";
    const tags = manifest.marketplace?.tags ?? [];

    this.db
      .prepare(
        `INSERT INTO marketplace_packages (
          id, name, en_name, latest_version, kind, category, author, description,
          tags_json, permissions_json, overrides_json, manifest_json, sha256, downloads, owner_user_id, published_at, updated_at
        ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, COALESCE((SELECT downloads FROM marketplace_packages WHERE id = ?), 0), ?, ?, ?)
        ON CONFLICT(id) DO UPDATE SET
          name = excluded.name,
          en_name = excluded.en_name,
          latest_version = excluded.latest_version,
          kind = excluded.kind,
          category = excluded.category,
          author = excluded.author,
          description = excluded.description,
          tags_json = excluded.tags_json,
          permissions_json = excluded.permissions_json,
          overrides_json = excluded.overrides_json,
          manifest_json = excluded.manifest_json,
          sha256 = excluded.sha256,
          owner_user_id = COALESCE(marketplace_packages.owner_user_id, excluded.owner_user_id),
          updated_at = excluded.updated_at`
      )
      .run(
        manifest.id,
        manifest.name,
        manifest.enName ?? null,
        manifest.version,
        manifest.kind,
        category,
        manifest.author,
        manifest.description,
        JSON.stringify(tags),
        JSON.stringify(manifest.permissions),
        JSON.stringify(manifest.overrides),
        JSON.stringify(manifest),
        sha256,
        manifest.id,
        ownerUserId,
        now,
        now
      );

    this.db
      .prepare(
        `INSERT OR REPLACE INTO marketplace_versions (
          package_id, version, sha256, blob_rel_path, manifest_json, created_at
        ) VALUES (?, ?, ?, ?, ?, ?)`
      )
      .run(manifest.id, manifest.version, sha256, blobRel, JSON.stringify(manifest), now);

    this.invalidateAssetCache(manifest.id);
    return this.getMarketplacePackage(manifest.id)!;
  }

  private invalidateAssetCache(packageId: string): void {
    const prefix = `${packageId}@`;
    for (const key of this.assetCache.keys()) {
      if (key.startsWith(prefix)) this.assetCache.delete(key);
    }
  }

  readPackageAsset(id: string, version: string | undefined, rawAssetPath: string): CachedPackageAsset | null {
    const safePath = normalizeSafeAssetPath(rawAssetPath);
    if (!safePath) return null;
    const ext = path.posix.extname(safePath).toLowerCase();
    const contentType = ASSET_CONTENT_TYPES[ext];
    if (!contentType) return null;

    const pkg = this.getMarketplacePackage(id);
    if (!pkg) return null;
    const targetVersion = version ?? pkg.version;
    const cacheKey = `${id}@${targetVersion}/${safePath}`;
    const cached = this.assetCache.get(cacheKey);
    if (cached) {
      this.assetCache.delete(cacheKey);
      this.assetCache.set(cacheKey, cached);
      return cached;
    }

    const bundle = this.readUnpackedBundle(id, targetVersion);
    if (!bundle) return null;
    const entry = bundle.files[safePath] ?? bundle.files[studioArtwork(safePath)];
    if (!entry) return null;

    const buffer =
      entry.encoding === "base64"
        ? Buffer.from(entry.content, "base64")
        : Buffer.from(entry.content, "utf8");
    const asset: CachedPackageAsset = {
      buffer,
      contentType,
      etag: `"${bundle.sha256.slice(0, 16)}-${buffer.length}"`,
      isSvg: ext === ".svg"
    };

    if (this.assetCache.size >= MAX_ASSET_CACHE_ENTRIES) {
      const oldestKey = this.assetCache.keys().next().value;
      if (oldestKey) this.assetCache.delete(oldestKey);
    }
    this.assetCache.set(cacheKey, asset);
    return asset;
  }

  listMarketplacePackages(filter?: {
    category?: string | undefined;
    query?: string | undefined;
  }): StudioMarketplacePackageDto[] {
    const rows = this.db
      .prepare(
        `SELECT p.*, u.username AS owner_username
         FROM marketplace_packages p
         LEFT JOIN studio_users u ON u.id = p.owner_user_id
         ORDER BY p.published_at DESC, p.rowid DESC`
      )
      .all() as Array<Record<string, unknown>>;

    const q = filter?.query?.trim().toLowerCase() ?? "";
    const cat = filter?.category?.trim() ?? "";

    return rows
      .filter(row => row.owner_user_id != null || !String(row.id).startsWith("official.theme.") ||
        !RETIRED_PRESETS.has(String(row.id).slice("official.theme.".length)))
      .map((row) => this.rowToSummary(row))
      .filter((item) => {
        if (cat && cat !== "all" && item.category !== cat) return false;
        if (!q) return true;
        return (
          item.id.toLowerCase().includes(q) ||
          item.name.toLowerCase().includes(q) ||
          item.description.toLowerCase().includes(q) ||
          item.tags.some((t) => t.toLowerCase().includes(q))
        );
      });
  }

  getMarketplacePackage(id: string): StudioMarketplacePackageDto | null {
    const row = this.db
      .prepare(
        `SELECT p.*, u.username AS owner_username
         FROM marketplace_packages p
         LEFT JOIN studio_users u ON u.id = p.owner_user_id
         WHERE p.id = ?`
      )
      .get(id) as Record<string, unknown> | undefined;
    return row ? this.rowToSummary(row) : null;
  }

  listPackageVersions(id: string): MarketplaceVersionRecord[] {
    const rows = this.db
      .prepare(
        `SELECT package_id, version, sha256, created_at
         FROM marketplace_versions
         WHERE package_id = ?
         ORDER BY created_at DESC`
      )
      .all(id) as Array<Record<string, unknown>>;
    return rows.map((row) => {
      const packageId = String(row.package_id);
      const version = String(row.version);
      return {
        packageId,
        version,
        sha256: String(row.sha256),
        createdAt: String(row.created_at),
        downloadUrl: `/api/registry/packages/${encodeURIComponent(packageId)}/${encodeURIComponent(version)}/download`
      };
    });
  }

  deletePackage(id: string): boolean {
    const existing = this.getMarketplacePackage(id);
    if (!existing) return false;
    this.db.prepare("DELETE FROM marketplace_versions WHERE package_id = ?").run(id);
    const result = this.db.prepare("DELETE FROM marketplace_packages WHERE id = ?").run(id);
    const pkgFolder = id.replace(/[^a-zA-Z0-9._-]/g, "_");
    const folderAbs = path.join(this.registryBlobDir, pkgFolder);
    if (existsSync(folderAbs)) {
      rmSync(folderAbs, { recursive: true, force: true });
    }
    this.invalidateAssetCache(id);
    return Number(result.changes) > 0;
  }

  readPackageArchive(id: string, version?: string, countDownload = false): Buffer | null {
    const verRow = version
      ? (this.db
          .prepare("SELECT blob_rel_path FROM marketplace_versions WHERE package_id = ? AND version = ?")
          .get(id, version) as { blob_rel_path: string } | undefined)
      : (this.db
          .prepare(
            `SELECT v.blob_rel_path FROM marketplace_versions v
             JOIN marketplace_packages p ON p.id = v.package_id AND p.latest_version = v.version
             WHERE p.id = ?`
          )
          .get(id) as { blob_rel_path: string } | undefined);
    if (!verRow) return null;
    const abs = path.join(this.registryBlobDir, verRow.blob_rel_path);
    if (!existsSync(abs)) return null;
    if (countDownload) {
      this.db
        .prepare("UPDATE marketplace_packages SET downloads = downloads + 1 WHERE id = ?")
        .run(id);
    }
    return readFileSync(abs);
  }

  readUnpackedBundle(id: string, version?: string): OmniPackageBundle | null {
    const buf = this.readPackageArchive(id, version, false);
    return buf ? unpackOmniPackage(buf) : null;
  }

  listWorkspaces(viewer?: { userId: string; isAdmin: boolean }): StudioWorkspaceRecord[] {
    const rows = (
      viewer && !viewer.isAdmin
        ? this.db
            .prepare(
              `SELECT w.*, u.username AS owner_username
               FROM studio_workspaces w
               LEFT JOIN studio_users u ON u.id = w.owner_user_id
               WHERE w.owner_user_id = ? OR w.owner_user_id IS NULL
               ORDER BY w.updated_at DESC`
            )
            .all(viewer.userId)
        : this.db
            .prepare(
              `SELECT w.*, u.username AS owner_username
               FROM studio_workspaces w
               LEFT JOIN studio_users u ON u.id = w.owner_user_id
               ORDER BY w.updated_at DESC`
            )
            .all()
    ) as Array<Record<string, unknown>>;
    return rows.map((r) => this.rowToWorkspace(r));
  }

  getWorkspace(id: string): StudioWorkspaceRecord | null {
    const r = this.db
      .prepare(
        `SELECT w.*, u.username AS owner_username
         FROM studio_workspaces w
         LEFT JOIN studio_users u ON u.id = w.owner_user_id
         WHERE w.id = ?`
      )
      .get(id) as Record<string, unknown> | undefined;
    return r ? this.rowToWorkspace(r) : null;
  }

  private rowToWorkspace(r: Record<string, unknown>): StudioWorkspaceRecord {
    const id = String(r.id);
    const ownerUserId = r.owner_user_id ? String(r.owner_user_id) : null;
    return {
      id,
      name: String(r.name),
      manifest: JSON.parse(String(r.manifest_json)) as OmniPluginManifest,
      clientTsx: String(r.client_tsx),
      serverTs: String(r.server_ts),
      shaderGlsl: String(r.shader_glsl),
      styleCss: String(r.style_css),
      ownerUserId,
      ownerUsername: r.owner_username ? String(r.owner_username) : null,
      isOfficial: id.toLowerCase().startsWith("official."),
      updatedAt: String(r.updated_at)
    };
  }

  saveWorkspace(
    input: Omit<StudioWorkspaceRecord, "updatedAt" | "ownerUsername" | "isOfficial">
  ): StudioWorkspaceRecord {
    const now = new Date().toISOString();
    this.db
      .prepare(
        `INSERT INTO studio_workspaces (
          id, name, manifest_json, client_tsx, server_ts, shader_glsl, style_css, owner_user_id, updated_at
        ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)
        ON CONFLICT(id) DO UPDATE SET
          name = excluded.name,
          manifest_json = excluded.manifest_json,
          client_tsx = excluded.client_tsx,
          server_ts = excluded.server_ts,
          shader_glsl = excluded.shader_glsl,
          style_css = excluded.style_css,
          owner_user_id = COALESCE(studio_workspaces.owner_user_id, excluded.owner_user_id),
          updated_at = excluded.updated_at`
      )
      .run(
        input.id,
        input.name,
        JSON.stringify(input.manifest),
        input.clientTsx,
        input.serverTs,
        input.shaderGlsl,
        input.styleCss,
        input.ownerUserId,
        now
      );
    return this.getWorkspace(input.id)!;
  }

  deleteWorkspace(id: string): boolean {
    const result = this.db.prepare("DELETE FROM studio_workspaces WHERE id = ?").run(id);
    return Number(result.changes) > 0;
  }

  // --- Users, Sessions, Settings & Audit Logs (RBAC) ---

  countUsers(): number {
    const row = this.db.prepare("SELECT COUNT(*) AS cnt FROM studio_users").get() as { cnt: number };
    return Number(row.cnt ?? 0);
  }

  countActiveAdmins(): number {
    const row = this.db
      .prepare("SELECT COUNT(*) AS cnt FROM studio_users WHERE role = 'admin' AND disabled = 0")
      .get() as { cnt: number };
    return Number(row.cnt ?? 0);
  }

  listUsers(): StudioUserRecord[] {
    const rows = this.db
      .prepare("SELECT id, username, display_name, role, disabled, created_at, updated_at, last_login_at FROM studio_users ORDER BY created_at ASC")
      .all() as Array<Record<string, unknown>>;
    return rows.map((r) => this.rowToUser(r));
  }

  getUserById(id: string): StudioUserRecord | null {
    const row = this.db
      .prepare("SELECT id, username, display_name, role, disabled, created_at, updated_at, last_login_at FROM studio_users WHERE id = ?")
      .get(id) as Record<string, unknown> | undefined;
    return row ? this.rowToUser(row) : null;
  }

  getUserAuthByUsername(username: string): (StudioUserRecord & { passwordHash: string }) | null {
    const row = this.db
      .prepare("SELECT * FROM studio_users WHERE username = ?")
      .get(username.trim().toLowerCase()) as Record<string, unknown> | undefined;
    if (!row) return null;
    return { ...this.rowToUser(row), passwordHash: String(row.password_hash) };
  }

  getUserAuthById(id: string): (StudioUserRecord & { passwordHash: string }) | null {
    const row = this.db
      .prepare("SELECT * FROM studio_users WHERE id = ?")
      .get(id) as Record<string, unknown> | undefined;
    if (!row) return null;
    return { ...this.rowToUser(row), passwordHash: String(row.password_hash) };
  }

  createUser(input: {
    username: string;
    displayName?: string | undefined;
    password: string;
    role: StudioRole;
  }): StudioUserRecord {
    const id = `usr_${randomUUID().replace(/-/g, "").slice(0, 16)}`;
    const now = new Date().toISOString();
    const username = input.username.trim().toLowerCase();
    const displayName = (input.displayName ?? "").trim() || username;
    const passwordHash = hashPassword(input.password);
    this.db
      .prepare(
        `INSERT INTO studio_users (id, username, display_name, password_hash, role, disabled, created_at, updated_at)
         VALUES (?, ?, ?, ?, ?, 0, ?, ?)`
      )
      .run(id, username, displayName, passwordHash, input.role, now, now);
    return this.getUserById(id)!;
  }

  updateUser(
    id: string,
    patch: {
      displayName?: string | undefined;
      role?: StudioRole | undefined;
      disabled?: boolean | undefined;
      password?: string | undefined;
    }
  ): StudioUserRecord | null {
    const existing = this.getUserById(id);
    if (!existing) return null;
    const now = new Date().toISOString();
    const nextDisplay = patch.displayName !== undefined ? patch.displayName.trim() || existing.username : existing.displayName;
    const nextRole = patch.role ?? existing.role;
    const nextDisabled = patch.disabled !== undefined ? (patch.disabled ? 1 : 0) : existing.disabled ? 1 : 0;
    if (patch.password !== undefined) {
      this.db
        .prepare(
          `UPDATE studio_users SET display_name = ?, role = ?, disabled = ?, password_hash = ?, updated_at = ? WHERE id = ?`
        )
        .run(nextDisplay, nextRole, nextDisabled, hashPassword(patch.password), now, id);
    } else {
      this.db
        .prepare(
          `UPDATE studio_users SET display_name = ?, role = ?, disabled = ?, updated_at = ? WHERE id = ?`
        )
        .run(nextDisplay, nextRole, nextDisabled, now, id);
    }
    if (nextDisabled === 1) {
      this.revokeUserSessions(id);
    }
    return this.getUserById(id);
  }

  deleteUser(id: string): boolean {
    const result = this.db.prepare("DELETE FROM studio_users WHERE id = ?").run(id);
    return Number(result.changes) > 0;
  }

  touchUserLogin(id: string): void {
    this.db
      .prepare("UPDATE studio_users SET last_login_at = ? WHERE id = ?")
      .run(new Date().toISOString(), id);
  }

  createSession(userId: string): { token: string; expiresAt: string } {
    // Opportunistically purge expired sessions
    this.db.prepare("DELETE FROM studio_sessions WHERE expires_at <= ?").run(new Date().toISOString());
    const token = generateSessionToken();
    const tokenHash = hashSessionToken(token);
    const now = new Date();
    const expiresAt = new Date(now.getTime() + SESSION_TTL_MS).toISOString();
    this.db
      .prepare("INSERT INTO studio_sessions (token_hash, user_id, expires_at, created_at) VALUES (?, ?, ?, ?)")
      .run(tokenHash, userId, expiresAt, now.toISOString());
    return { token, expiresAt };
  }

  getUserBySessionToken(token: string): StudioUserRecord | null {
    const tokenHash = hashSessionToken(token);
    const row = this.db
      .prepare(
        `SELECT u.id, u.username, u.display_name, u.role, u.disabled, u.created_at, u.updated_at, u.last_login_at, s.expires_at
         FROM studio_sessions s
         JOIN studio_users u ON u.id = s.user_id
         WHERE s.token_hash = ?`
      )
      .get(tokenHash) as (Record<string, unknown> & { expires_at: string }) | undefined;
    if (!row) return null;
    if (row.expires_at <= new Date().toISOString() || Number(row.disabled) === 1) {
      this.db.prepare("DELETE FROM studio_sessions WHERE token_hash = ?").run(tokenHash);
      return null;
    }
    return this.rowToUser(row);
  }

  revokeSessionToken(token: string): void {
    this.db.prepare("DELETE FROM studio_sessions WHERE token_hash = ?").run(hashSessionToken(token));
  }

  revokeUserSessions(userId: string, exceptToken?: string): void {
    if (exceptToken) {
      this.db
        .prepare("DELETE FROM studio_sessions WHERE user_id = ? AND token_hash != ?")
        .run(userId, hashSessionToken(exceptToken));
    } else {
      this.db.prepare("DELETE FROM studio_sessions WHERE user_id = ?").run(userId);
    }
  }

  getSettings(): StudioSettingsRecord {
    const rows = this.db.prepare("SELECT key, value FROM studio_settings").all() as Array<{
      key: string;
      value: string;
    }>;
    const map = new Map(rows.map((r) => [r.key, r.value]));
    return {
      allowRegistration: map.get("allow_registration") === "true",
      defaultRegisterRole: map.get("default_register_role") === "developer" ? "developer" : "viewer"
    };
  }

  updateSettings(patch: Partial<StudioSettingsRecord>): StudioSettingsRecord {
    const now = new Date().toISOString();
    const stmt = this.db.prepare(
      `INSERT INTO studio_settings (key, value, updated_at) VALUES (?, ?, ?)
       ON CONFLICT(key) DO UPDATE SET value = excluded.value, updated_at = excluded.updated_at`
    );
    if (patch.allowRegistration !== undefined) {
      stmt.run("allow_registration", patch.allowRegistration ? "true" : "false", now);
    }
    if (patch.defaultRegisterRole !== undefined) {
      stmt.run("default_register_role", patch.defaultRegisterRole, now);
    }
    return this.getSettings();
  }

  appendAuditLog(entry: {
    actorId: string | null;
    actorUsername: string;
    action: string;
    target: string;
    detail?: string;
  }): void {
    this.db
      .prepare(
        `INSERT INTO studio_audit_logs (actor_id, actor_username, action, target, detail, created_at)
         VALUES (?, ?, ?, ?, ?, ?)`
      )
      .run(
        entry.actorId,
        entry.actorUsername,
        entry.action,
        entry.target,
        (entry.detail ?? "").slice(0, 400),
        new Date().toISOString()
      );
  }

  listAuditLogs(limit = 100): StudioAuditLogRecord[] {
    const rows = this.db
      .prepare("SELECT * FROM studio_audit_logs ORDER BY id DESC LIMIT ?")
      .all(Math.max(1, Math.min(200, limit))) as Array<Record<string, unknown>>;
    return rows.map((r) => ({
      id: Number(r.id),
      actorId: r.actor_id ? String(r.actor_id) : null,
      actorUsername: String(r.actor_username),
      action: String(r.action),
      target: String(r.target),
      detail: String(r.detail),
      createdAt: String(r.created_at)
    }));
  }

  private rowToUser(row: Record<string, unknown>): StudioUserRecord {
    return {
      id: String(row.id),
      username: String(row.username),
      displayName: String(row.display_name),
      role: String(row.role) as StudioRole,
      disabled: Number(row.disabled) === 1,
      createdAt: String(row.created_at),
      updatedAt: String(row.updated_at),
      lastLoginAt: row.last_login_at ? String(row.last_login_at) : null
    };
  }

  private rowToSummary(row: Record<string, unknown>): StudioMarketplacePackageDto {
    const id = String(row.id);
    const version = String(row.latest_version);
    const manifest = JSON.parse(String(row.manifest_json)) as OmniPluginManifest;
    const ownerUserId = row.owner_user_id ? String(row.owner_user_id) : null;
    return {
      id,
      name: String(row.name),
      enName: row.en_name ? String(row.en_name) : undefined,
      version,
      kind: manifest.kind,
      author: String(row.author),
      description: String(row.description),
      category: String(row.category) as OmniMarketplacePackageSummary["category"],
      tags: JSON.parse(String(row.tags_json)) as string[],
      permissions: JSON.parse(String(row.permissions_json)) as OmniMarketplacePackageSummary["permissions"],
      overrides: JSON.parse(String(row.overrides_json)) as string[],
      previewBundleUrl: `/api/registry/packages/${encodeURIComponent(id)}/${encodeURIComponent(version)}/bundle`,
      downloadUrl: `/api/registry/packages/${encodeURIComponent(id)}/${encodeURIComponent(version)}/download`,
      sha256: String(row.sha256),
      downloads: Number(row.downloads ?? 0),
      publishedAt: String(row.published_at),
      updatedAt: String(row.updated_at),
      ownerUserId,
      ownerUsername: row.owner_username ? String(row.owner_username) : null,
      isOfficial: id.toLowerCase().startsWith("official."),
      manifest
    };
  }

  close(): void {
    this.db.close();
  }
}
