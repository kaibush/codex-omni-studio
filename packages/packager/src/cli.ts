#!/usr/bin/env node
/**
 * `omni-pkg` — Official CLI Toolchain for Codex Omni Plugin Developers
 *
 * Commands:
 * - `omni-pkg check <dir>`   Validate manifest.json (Schema v3) & entrypoints
 * - `omni-pkg pack <dir>`    Package plugin directory into `<id>-<version>.omni-pkg`
 * - `omni-pkg push <dir> --host <url> [--token <devToken>]` Hot-push straight to a running Codex Omni instance
 * - `omni-pkg publish <dir> --registry <studioUrl>`         Publish package into Codex Omni Studio Marketplace
 */

import { existsSync, readdirSync, readFileSync, statSync, writeFileSync } from "node:fs";
import path from "node:path";
import { buildOmniPackage, type OmniPackageFileEntry } from "./index.js";

function collectDirFiles(rootDir: string, currentDir = rootDir): Record<string, OmniPackageFileEntry> {
  const out: Record<string, OmniPackageFileEntry> = {};
  for (const entry of readdirSync(currentDir)) {
    if (entry === "node_modules" || entry === ".git" || entry.endsWith(".omni-pkg")) continue;
    const abs = path.join(currentDir, entry);
    const rel = path.relative(rootDir, abs).replace(/\\/g, "/");
    const st = statSync(abs);
    if (st.isDirectory()) {
      Object.assign(out, collectDirFiles(rootDir, abs));
    } else if (st.isFile() && rel !== "manifest.json") {
      const isText = /\.(mjs|js|ts|tsx|css|glsl|json|md|svg|txt)$/i.test(entry);
      const buf = readFileSync(abs);
      out[rel] = isText
        ? { encoding: "utf8", content: buf.toString("utf8") }
        : { encoding: "base64", content: buf.toString("base64") };
    }
  }
  return out;
}

async function main(): Promise<void> {
  const [cmd = "help", targetArg = ".", ...rest] = process.argv.slice(2);
  if (cmd === "help" || cmd === "--help" || cmd === "-h") {
    console.log(
      [
        "omni-pkg — Codex Omni Universal Plugin CLI",
        "",
        "Usage:",
        "  omni-pkg check <plugin-dir>",
        "  omni-pkg pack <plugin-dir>",
        "  omni-pkg publish <plugin-dir> --registry http://127.0.0.1:8799",
        "  omni-pkg push <plugin-dir> --host http://127.0.0.1:8791 [--token <dev-token>]"
      ].join("\n")
    );
    return;
  }

  const rootDir = path.resolve(process.cwd(), targetArg);
  const manifestPath = path.join(rootDir, "manifest.json");
  if (!existsSync(manifestPath)) {
    throw new Error(`manifest.json not found in ${rootDir}`);
  }
  const manifestRaw = JSON.parse(readFileSync(manifestPath, "utf8")) as unknown;
  const files = collectDirFiles(rootDir);
  const { archiveBuffer, bundle } = buildOmniPackage({ manifest: manifestRaw, files });

  if (cmd === "check") {
    console.log(
      `✓ Valid Omni Plugin: ${bundle.manifest.id}@${bundle.manifest.version} (${Object.keys(files).length} files, sha256=${bundle.sha256.slice(0, 12)})`
    );
    return;
  }

  if (cmd === "pack") {
    const outName = `${bundle.manifest.id.replace(/[^a-z0-9.-]/gi, "_")}-${bundle.manifest.version}.omni-pkg`;
    const outPath = path.join(process.cwd(), outName);
    writeFileSync(outPath, archiveBuffer);
    console.log(`✓ Packed ${outPath} (${archiveBuffer.byteLength} bytes, sha256=${bundle.sha256})`);
    return;
  }

  const flagVal = (flag: string, fallback: string): string => {
    const idx = rest.indexOf(flag);
    return idx >= 0 && rest[idx + 1] ? rest[idx + 1]! : fallback;
  };

  if (cmd === "publish") {
    const registry = flagVal("--registry", "http://127.0.0.1:8799").replace(/\/$/, "");
    const token = flagVal("--token", process.env.OMNI_STUDIO_PUBLISH_TOKEN ?? "");
    const res = await fetch(`${registry}/api/registry/publish`, {
      method: "POST",
      headers: {
        "content-type": "application/octet-stream",
        ...(token ? { authorization: `Bearer ${token}` } : {})
      },
      body: new Uint8Array(archiveBuffer)
    });
    if (!res.ok) {
      throw new Error(`Publish failed (HTTP ${res.status}): ${await res.text()}`);
    }
    console.log(`✓ Published ${bundle.manifest.id}@${bundle.manifest.version} to ${registry}`);
    return;
  }

  if (cmd === "push") {
    const host = flagVal("--host", "http://127.0.0.1:8791").replace(/\/$/, "");
    const token = flagVal("--token", process.env.CODEX_OMNI_PLUGIN_DEV_TOKEN ?? "");
    const res = await fetch(`${host}/api/plugins/_dev/hot-push`, {
      method: "PUT",
      headers: {
        "content-type": "application/octet-stream",
        ...(token ? { authorization: `Bearer ${token}` } : {})
      },
      body: new Uint8Array(archiveBuffer)
    });
    if (!res.ok) {
      throw new Error(`Hot-push failed (HTTP ${res.status}): ${await res.text()}`);
    }
    console.log(`⚡ Hot-pushed ${bundle.manifest.id}@${bundle.manifest.version} -> ${host}`);
    return;
  }

  throw new Error(`Unknown command "${cmd}". Run omni-pkg --help.`);
}

void main().catch((err) => {
  console.error("omni-pkg error:", err instanceof Error ? err.message : err);
  process.exit(1);
});
