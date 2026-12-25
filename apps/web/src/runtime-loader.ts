import * as PluginSdk from "@codex-omni/plugin-sdk";
import * as React from "react";
import * as JsxRuntime from "react/jsx-runtime";

declare global {
  interface Window {
    __OMNI_SHARED_RUNTIME__?: {
      React: typeof React;
      JsxRuntime: typeof JsxRuntime;
      PluginSdk: typeof PluginSdk;
    };
  }
}

export function installSharedPluginRuntime(): void {
  window.__OMNI_SHARED_RUNTIME__ = {
    React,
    JsxRuntime,
    PluginSdk
  };
}

/**
 * Rewrites esbuild ESM imports of `react`, `react/jsx-runtime`, and `@codex-omni/plugin-sdk`
 * to bind directly against `window.__OMNI_SHARED_RUNTIME__` so dynamically compiled plugins
 * share the exact same React 19 singleton and OmniKernel SDK in any browser.
 */
export async function loadCompiledClientPluginModule(
  compiledMjs: string
): Promise<PluginSdk.OmniPluginDefinition> {
  installSharedPluginRuntime();

  const preamble = `
const __R = window.__OMNI_SHARED_RUNTIME__.React;
const __JSX = window.__OMNI_SHARED_RUNTIME__.JsxRuntime;
const __SDK = window.__OMNI_SHARED_RUNTIME__.PluginSdk;
`;

  const rewritten = compiledMjs
    .replace(
      /import\s+\*\s+as\s+([A-Za-z0-9_$]+)\s+from\s+["']react["'];?/g,
      "const $1 = __R;"
    )
    .replace(
      /import\s+([A-Za-z0-9_$]+)\s*,\s*\{([^}]+)\}\s+from\s+["']react["'];?/g,
      "const $1 = __R; const {$2} = __R;"
    )
    .replace(
      /import\s+([A-Za-z0-9_$]+)\s+from\s+["']react["'];?/g,
      "const $1 = __R;"
    )
    .replace(
      /import\s+\{([^}]+)\}\s+from\s+["']react["'];?/g,
      "const {$1} = __R;"
    )
    .replace(
      /import\s+\{([^}]+)\}\s+from\s+["']react\/jsx-runtime["'];?/g,
      (_, spec: string) => `const {${spec.replace(/\bas\b/g, ":")}} = __JSX;`
    )
    .replace(
      /import\s+\{([^}]+)\}\s+from\s+["']@codex-omni\/plugin-sdk(?:\/client)?["'];?/g,
      (_, spec: string) => `const {${spec.replace(/\bas\b/g, ":")}} = __SDK;`
    );

  const blob = new Blob([`${preamble}\n${rewritten}`], {
    type: "text/javascript"
  });
  const url = URL.createObjectURL(blob);
  try {
    const mod = (await import(/* @vite-ignore */ url)) as {
      default?: PluginSdk.OmniPluginDefinition;
    };
    if (!mod.default || typeof mod.default.activate !== "function") {
      throw new Error("Plugin client module must default-export defineClientPlugin({ activate(ctx) {} })");
    }
    return mod.default;
  } finally {
    URL.revokeObjectURL(url);
  }
}
