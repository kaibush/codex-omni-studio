/**
 * Portable `.omni-pkg` Archive Builder, Validator & SHA-256 Integrity Engine.
 *
 * Package Format (`OmniPackageArchiveV1` serialized as gzip-compressed `.omni-pkg`):
 * - Self-contained, deterministic, path-traversal-safe archive containing:
 *   - `manifest`: validated `OmniPluginManifest` (Schema v3)
 *   - `files`: map of normalized relative POSIX paths (`dist/client.mjs`, `dist/server.mjs`,
 *     `dist/client.css`, `shaders/*.glsl`, `assets/*`, `src/*`) -> base64 or utf8 content
 *   - `sha256`: deterministic content digest verified by Codex Omni Host on import
 */

import { createHash } from "node:crypto";
import { gunzipSync, gzipSync } from "node:zlib";
import {
  validateOmniPluginManifest,
  type OmniPluginManifest
} from "@codex-omni/plugin-sdk";

export interface OmniPackageFileEntry {
  encoding: "utf8" | "base64";
  content: string;
}

export interface OmniPackageBundle {
  format: "omni-pkg-v1";
  manifest: OmniPluginManifest;
  files: Record<string, OmniPackageFileEntry>;
  sha256: string;
  builtAt: string;
}

const SAFE_REL_PATH = /^[A-Za-z0-9_.-]+(\/[A-Za-z0-9_.-]+)*$/;

export function sanitizePackageRelativePath(relPath: string): string {
  const norm = relPath.replace(/\\/g, "/").replace(/^\/+/, "").trim();
  if (!norm || norm.includes("..") || norm.startsWith(".") || !SAFE_REL_PATH.test(norm)) {
    throw new Error(`Unsafe or invalid package file path: "${relPath}"`);
  }
  return norm;
}

export function computeBundleSha256(
  manifest: OmniPluginManifest,
  files: Record<string, OmniPackageFileEntry>
): string {
  const hash = createHash("sha256");
  hash.update(JSON.stringify(manifest));
  for (const key of Object.keys(files).sort()) {
    const entry = files[key];
    if (!entry) continue;
    hash.update(`\n---FILE:${key}:${entry.encoding}---\n`);
    hash.update(entry.content);
  }
  return hash.digest("hex");
}

export function buildOmniPackage(input: {
  manifest: unknown;
  files: Record<string, OmniPackageFileEntry>;
}): { archiveBuffer: Buffer; bundle: OmniPackageBundle } {
  const check = validateOmniPluginManifest(input.manifest);
  if (!check.ok) {
    throw new Error(`Manifest validation failed: ${check.error}`);
  }
  const cleanFiles: Record<string, OmniPackageFileEntry> = {};
  for (const [rawPath, entry] of Object.entries(input.files)) {
    const safePath = sanitizePackageRelativePath(rawPath);
    cleanFiles[safePath] = {
      encoding: entry.encoding,
      content: entry.content
    };
  }
  const sha256 = computeBundleSha256(check.manifest, cleanFiles);
  const bundle: OmniPackageBundle = {
    format: "omni-pkg-v1",
    manifest: check.manifest,
    files: cleanFiles,
    sha256,
    builtAt: new Date().toISOString()
  };
  const archiveBuffer = gzipSync(Buffer.from(JSON.stringify(bundle), "utf8"), { level: 9 });
  return { archiveBuffer, bundle };
}

export function unpackOmniPackage(archiveBuffer: Buffer): OmniPackageBundle {
  if (archiveBuffer.byteLength > 48 * 1024 * 1024) {
    throw new Error("Package exceeds 48 MB maximum archive limit");
  }
  const jsonText =
    archiveBuffer[0] === 0x1f && archiveBuffer[1] === 0x8b
      ? gunzipSync(archiveBuffer).toString("utf8")
      : archiveBuffer.toString("utf8");
  const raw = JSON.parse(jsonText) as Partial<OmniPackageBundle>;
  if (raw.format !== "omni-pkg-v1" || !raw.files || typeof raw.files !== "object") {
    throw new Error("Invalid .omni-pkg archive header");
  }
  const check = validateOmniPluginManifest(raw.manifest);
  if (!check.ok) {
    throw new Error(`Invalid package manifest: ${check.error}`);
  }
  const cleanFiles: Record<string, OmniPackageFileEntry> = {};
  for (const [k, v] of Object.entries(raw.files)) {
    const safePath = sanitizePackageRelativePath(k);
    if (!v || (v.encoding !== "utf8" && v.encoding !== "base64") || typeof v.content !== "string") {
      throw new Error(`Corrupted file entry "${safePath}" in package`);
    }
    cleanFiles[safePath] = { encoding: v.encoding, content: v.content };
  }
  const expectedHash = computeBundleSha256(check.manifest, cleanFiles);
  if (raw.sha256 !== expectedHash) {
    throw new Error("Package SHA-256 integrity verification failed (tampered or corrupted archive)");
  }
  return {
    format: "omni-pkg-v1",
    manifest: check.manifest,
    files: cleanFiles,
    sha256: expectedHash,
    builtAt: typeof raw.builtAt === "string" ? raw.builtAt : new Date().toISOString()
  };
}
