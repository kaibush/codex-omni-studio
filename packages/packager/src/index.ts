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

import { existsSync, readFileSync } from "node:fs";
import { BAKED_SCENES, hashShader, illustrationFile, studioArtwork } from "@codex-omni/plugin-sdk/studio";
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
const MAX_ARCHIVE_BYTES = 48 * 1024 * 1024;
const MAX_UNZIPPED_BYTES = 64 * 1024 * 1024;
const MAX_PACKAGE_FILES = 200;
const MAX_REL_PATH_LENGTH = 240;

export function sanitizePackageRelativePath(relPath: string): string {
  const norm = relPath.replace(/\\/g, "/").replace(/^\/+/, "").trim();
  if (
    !norm ||
    norm.length > MAX_REL_PATH_LENGTH ||
    norm.includes("..") ||
    norm.startsWith(".") ||
    !SAFE_REL_PATH.test(norm)
  ) {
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
  const files = { ...input.files };
  for (const theme of check.manifest.contributes.themes) {
    const name = illustrationFile(theme.layoutConfig?.canvasBgMedia);
    if (name && !files[name]) {
      const url = new URL(`../artwork/${studioArtwork(name)}`, import.meta.url);
      if (existsSync(url)) {
        files[name] = { encoding: "utf8", content: readFileSync(url, "utf8") };
      }
    }
  }
  // Only embed matching renders, never reuse the previous poster after a GLSL edit.
  for (const shader of check.manifest.contributes.shaders) {
    if (!shader.fragmentShader) continue;
    const key = hashShader(shader.fragmentShader);
    if (shader.posters?.light.startsWith("assets/scenes/")) delete shader.posters;
    if (!BAKED_SCENES.has(key) || shader.posters) continue;
    const posters = { light: `assets/scenes/${key}-0.webp`, dark: `assets/scenes/${key}-1.webp` };
    for (const name of Object.values(posters)) {
      const url = new URL(`../artwork/${name.slice(7)}`, import.meta.url);
      files[name] = { encoding: "base64", content: readFileSync(url).toString("base64") };
    }
    shader.posters = posters;
  }
  const entries = Object.entries(files);
  if (entries.length > MAX_PACKAGE_FILES) {
    throw new Error(`Package exceeds maximum file count (${MAX_PACKAGE_FILES})`);
  }
  const cleanFiles: Record<string, OmniPackageFileEntry> = {};
  for (const [rawPath, entry] of entries) {
    const safePath = sanitizePackageRelativePath(rawPath);
    cleanFiles[safePath] = {
      encoding: entry.encoding,
      content: entry.content
    };
  }
  // Asset enrichment can change insertion order. Serialize exactly the SDK schema
  // representation the host will reconstruct when it validates the archive.
  const normalized = validateOmniPluginManifest(check.manifest);
  if (!normalized.ok) throw new Error(normalized.error);
  const sha256 = computeBundleSha256(normalized.manifest, cleanFiles);
  const bundle: OmniPackageBundle = {
    format: "omni-pkg-v1",
    manifest: normalized.manifest,
    files: cleanFiles,
    sha256,
    builtAt: new Date().toISOString()
  };
  const archiveBuffer = gzipSync(Buffer.from(JSON.stringify(bundle), "utf8"), { level: 9 });
  return { archiveBuffer, bundle };
}

export function unpackOmniPackage(archiveBuffer: Buffer): OmniPackageBundle {
  if (archiveBuffer.byteLength > MAX_ARCHIVE_BYTES) {
    throw new Error("Package exceeds 48 MB maximum archive limit");
  }
  let jsonText: string;
  if (archiveBuffer[0] === 0x1f && archiveBuffer[1] === 0x8b) {
    try {
      jsonText = gunzipSync(archiveBuffer, { maxOutputLength: MAX_UNZIPPED_BYTES }).toString("utf8");
    } catch {
      throw new Error("Package decompression failed or exceeded 64 MB safety limit");
    }
  } else {
    jsonText = archiveBuffer.toString("utf8");
  }
  const raw = JSON.parse(jsonText) as Partial<OmniPackageBundle>;
  if (raw.format !== "omni-pkg-v1" || !raw.files || typeof raw.files !== "object") {
    throw new Error("Invalid .omni-pkg archive header");
  }
  const check = validateOmniPluginManifest(raw.manifest);
  if (!check.ok) {
    throw new Error(`Invalid package manifest: ${check.error}`);
  }
  const rawEntries = Object.entries(raw.files);
  if (rawEntries.length > MAX_PACKAGE_FILES) {
    throw new Error(`Package exceeds maximum file count (${MAX_PACKAGE_FILES})`);
  }
  const cleanFiles: Record<string, OmniPackageFileEntry> = {};
  for (const [k, v] of rawEntries) {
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
