import { OmniKernel, OmniPluginManifestSchema, type OmniStatusbarItemSpec } from "@codex-omni/plugin-sdk";
import { renderToStaticMarkup } from "react-dom/server";
import { expect, it } from "vitest";
import plugin, { updateRadar } from "./session-radar";

function contact(id: string, isRunning: boolean) {
  return { id, projectId: id, project: id, title: id, client: "codex", archived: false, unread: false, isRunning, updatedAt: "刚刚" };
}

it("cycles across projects and prioritizes newly stopped background sessions until visited", () => {
  const list = [contact("a", true), contact("b", true), contact("c", false)];
  const first = updateRadar(list, "a");
  expect(first.pending).toHaveLength(0);
  expect(first.next?.id).toBe("b");
  expect(updateRadar(list, "b").next?.id).toBe("a");
  const stopped = [contact("a", false), contact("b", false), contact("c", true)];
  const second = updateRadar(stopped, "a", first.states);
  expect(second.pending.map(s => s.id)).toEqual(["b"]);
  expect(updateRadar(stopped, "c", second.states).next?.id).toBe("b");
  expect(updateRadar(stopped, "b", second.states).next?.id).toBe("c");
  // B restarts while C stops. Only C should now need attention.
  expect(updateRadar(list, "a", second.states).pending.map(s => s.id)).toEqual(["c"]);
  expect(updateRadar([{ ...contact("b", false), archived: true }], "a", second.states).states.size).toBe(0);
  expect(updateRadar([], null, second.states).next).toBeUndefined();
});

it("tracks stops without an open panel and releases both slots and service subscriptions", async () => {
  const kernel = new OmniKernel();
  const manifest = OmniPluginManifestSchema.parse({
    schemaVersion: 3, id: "official.session-radar", name: "Radar", author: "test", description: "test",
    version: "1.0.0", kind: "workbench", permissions: ["workspace:read", "ui:workbench", "ui:statusbar"],
    inject: ["omni.projects", "omni.sessions", "omni.router"]
  });
  const listeners: (() => void)[] = [];
  function subscribe(fn: () => void) {
    listeners.push(fn);
    return () => { listeners.splice(listeners.indexOf(fn), 1); };
  }
  let running = true;
  kernel.provideCoreService("omni.projects", { subscribe, list: () => [{ id: "b", name: "B" }] });
  kernel.provideCoreService("omni.sessions", { subscribe, listByProject: () => [contact("b", running)] });
  kernel.provideCoreService("omni.router", { subscribe, activeSessionId: "a" });
  kernel.registerPlugin({ manifest, loader: () => plugin });
  await kernel.start();
  expect(kernel.regions.getSlotItems("views:workbench.right")).toHaveLength(1);
  expect(listeners).toHaveLength(3);
  const Status = kernel.regions.getSlotItems<OmniStatusbarItemSpec>("statusbar:right")[0]!.item.component;
  expect(renderToStaticMarkup(<Status isDark={false} />)).toContain("运行中 1");
  running = false;
  listeners.forEach(fn => fn());
  expect(renderToStaticMarkup(<Status isDark={false} />)).toContain("待查看 1");
  await kernel.setPluginEnabled(manifest.id, false);
  expect(listeners).toHaveLength(0);
  expect(kernel.regions.getSlotItems("statusbar:right")).toHaveLength(0);
  expect(kernel.regions.getSlotItems("views:workbench.right")).toHaveLength(0);
});
