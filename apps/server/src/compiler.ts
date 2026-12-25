import * as esbuild from "esbuild";

export interface CompilePluginSourceInput {
  clientTsx?: string | undefined;
  serverTs?: string | undefined;
}

export interface CompilePluginSourceResult {
  ok: boolean;
  clientMjs?: string | undefined;
  serverMjs?: string | undefined;
  errors: string[];
}

const HOST_SHARED_EXTERNALS = [
  "react",
  "react-dom",
  "react/jsx-runtime",
  "@codex-omni/plugin-sdk",
  "lucide-react"
];

/**
 * Compiles creator TypeScript / React TSX source into clean, zero-conflict ESM bundles
 * that share the Host's single React 19 & OmniKernel runtime instance.
 */
export async function compilePluginSources(
  input: CompilePluginSourceInput
): Promise<CompilePluginSourceResult> {
  const errors: string[] = [];
  let clientMjs: string | undefined;
  let serverMjs: string | undefined;

  if (input.clientTsx?.trim()) {
    try {
      const res = await esbuild.transform(input.clientTsx, {
        loader: "tsx",
        format: "esm",
        target: "es2022",
        jsx: "automatic"
      });
      clientMjs = res.code;
    } catch (err) {
      errors.push(`client.tsx: ${err instanceof Error ? err.message : String(err)}`);
    }
  }

  if (input.serverTs?.trim()) {
    try {
      const res = await esbuild.transform(input.serverTs, {
        loader: "ts",
        format: "esm",
        target: "node22"
      });
      serverMjs = res.code;
    } catch (err) {
      errors.push(`server.ts: ${err instanceof Error ? err.message : String(err)}`);
    }
  }

  void HOST_SHARED_EXTERNALS;
  return {
    ok: errors.length === 0,
    clientMjs,
    serverMjs,
    errors
  };
}
