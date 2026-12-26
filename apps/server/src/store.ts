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
import { OFFICIAL_SEED_PLUGINS, OFFICIAL_THEME_CATALOG_PACKAGES } from "./seeds.js";

export interface StudioWorkspaceRecord {
  id: string;
  name: string;
  manifest: OmniPluginManifest;
  clientTsx: string;
  serverTs: string;
  shaderGlsl: string;
  styleCss: string;
  updatedAt: string;
}

export interface MarketplaceVersionRecord {
  packageId: string;
  version: string;
  sha256: string;
  createdAt: string;
  downloadUrl: string;
}

export class StudioDatabaseStore {
  readonly dataDir: string;
  readonly registryBlobDir: string;
  private readonly db: DatabaseSync;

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
        updated_at TEXT NOT NULL
      );
    `);
  }

  async ensureSeeded(): Promise<void> {
    for (const seed of OFFICIAL_SEED_PLUGINS) {
      const existingVersion = this.db
        .prepare("SELECT 1 FROM marketplace_versions WHERE package_id = ? AND version = ?")
        .get(seed.manifest.id, seed.manifest.version);
      if (!existingVersion) {
        const compiled = await compilePluginSources({
          clientTsx: seed.clientTsx,
          serverTs: seed.serverTs
        });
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
        this.publishArchive(archiveBuffer);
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
          styleCss: seed.styleCss ?? ""
        });
      }
    }

    // Seed all 35 official theme suites into the Marketplace Registry (no IDE workspace clutter)
    for (const themePkg of OFFICIAL_THEME_CATALOG_PACKAGES) {
      const existingVersion = this.db
        .prepare("SELECT 1 FROM marketplace_versions WHERE package_id = ? AND version = ?")
        .get(themePkg.manifest.id, themePkg.manifest.version);
      if (!existingVersion) {
        const files: Record<string, OmniPackageFileEntry> = {
          "src/client.tsx": { encoding: "utf8", content: themePkg.clientTsx }
        };
        const { archiveBuffer } = buildOmniPackage({
          manifest: themePkg.manifest,
          files
        });
        this.publishArchive(archiveBuffer);
      }
    }
  }

  publishArchive(archiveBuffer: Buffer): OmniMarketplacePackageSummary {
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
          tags_json, permissions_json, overrides_json, manifest_json, sha256, downloads, updated_at
        ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, COALESCE((SELECT downloads FROM marketplace_packages WHERE id = ?), 0), ?)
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
        now
      );

    this.db
      .prepare(
        `INSERT OR REPLACE INTO marketplace_versions (
          package_id, version, sha256, blob_rel_path, manifest_json, created_at
        ) VALUES (?, ?, ?, ?, ?, ?)`
      )
      .run(manifest.id, manifest.version, sha256, blobRel, JSON.stringify(manifest), now);

    return this.getMarketplacePackage(manifest.id)!;
  }

  listMarketplacePackages(filter?: {
    category?: string | undefined;
    query?: string | undefined;
  }): OmniMarketplacePackageSummary[] {
    const rows = this.db
      .prepare("SELECT * FROM marketplace_packages ORDER BY downloads DESC, updated_at DESC")
      .all() as Array<Record<string, unknown>>;

    const q = filter?.query?.trim().toLowerCase() ?? "";
    const cat = filter?.category?.trim() ?? "";

    return rows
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

  getMarketplacePackage(id: string): OmniMarketplacePackageSummary | null {
    const row = this.db
      .prepare("SELECT * FROM marketplace_packages WHERE id = ?")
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

  listWorkspaces(): StudioWorkspaceRecord[] {
    const rows = this.db
      .prepare("SELECT * FROM studio_workspaces ORDER BY updated_at DESC")
      .all() as Array<Record<string, unknown>>;
    return rows.map((r) => ({
      id: String(r.id),
      name: String(r.name),
      manifest: JSON.parse(String(r.manifest_json)) as OmniPluginManifest,
      clientTsx: String(r.client_tsx),
      serverTs: String(r.server_ts),
      shaderGlsl: String(r.shader_glsl),
      styleCss: String(r.style_css),
      updatedAt: String(r.updated_at)
    }));
  }

  getWorkspace(id: string): StudioWorkspaceRecord | null {
    const r = this.db
      .prepare("SELECT * FROM studio_workspaces WHERE id = ?")
      .get(id) as Record<string, unknown> | undefined;
    if (!r) return null;
    return {
      id: String(r.id),
      name: String(r.name),
      manifest: JSON.parse(String(r.manifest_json)) as OmniPluginManifest,
      clientTsx: String(r.client_tsx),
      serverTs: String(r.server_ts),
      shaderGlsl: String(r.shader_glsl),
      styleCss: String(r.style_css),
      updatedAt: String(r.updated_at)
    };
  }

  saveWorkspace(input: Omit<StudioWorkspaceRecord, "updatedAt">): StudioWorkspaceRecord {
    const now = new Date().toISOString();
    this.db
      .prepare(
        `INSERT INTO studio_workspaces (
          id, name, manifest_json, client_tsx, server_ts, shader_glsl, style_css, updated_at
        ) VALUES (?, ?, ?, ?, ?, ?, ?, ?)
        ON CONFLICT(id) DO UPDATE SET
          name = excluded.name,
          manifest_json = excluded.manifest_json,
          client_tsx = excluded.client_tsx,
          server_ts = excluded.server_ts,
          shader_glsl = excluded.shader_glsl,
          style_css = excluded.style_css,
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
        now
      );
    return this.getWorkspace(input.id)!;
  }

  deleteWorkspace(id: string): boolean {
    const result = this.db.prepare("DELETE FROM studio_workspaces WHERE id = ?").run(id);
    return Number(result.changes) > 0;
  }

  private rowToSummary(row: Record<string, unknown>): OmniMarketplacePackageSummary {
    const id = String(row.id);
    const version = String(row.latest_version);
    const manifest = JSON.parse(String(row.manifest_json)) as OmniPluginManifest;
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
      updatedAt: String(row.updated_at),
      manifest
    };
  }

  close(): void {
    this.db.close();
  }
}
