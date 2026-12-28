import { existsSync, readFileSync } from "node:fs";
import { describe, it, expect } from "vitest";

// Studio must also build in isolation. When both repos are present, guard the
// vendored runtime and the schema field order used in .omni-pkg digests.
const host = new URL("../../../../codex-omni/packages/plugin-sdk/src/", import.meta.url);
describe.skipIf(!existsSync(host))("host SDK compatibility", () => {
  it.each(["index", "manifest", "services", "hooks", "scope", "kernel", "regions", "policy", "cron"])("%s matches host", file => {
    expect(readFileSync(new URL(`./${file}.ts`, import.meta.url), "utf8"))
      .toBe(readFileSync(new URL(`${file}.ts`, host), "utf8"));
  });
});
