import { expect, it, vi } from "vitest";
import { createPreviewConversation } from "./preview-conversation";

it("shares draft edits with plugins and keeps them isolated by session and simulator", () => {
  const model = { activeSessionId: "a", sessions: [] };
  const { service, notify } = createPreviewConversation(() => model);
  const listener = vi.fn();
  const dispose = service.subscribe(listener);
  service.setComposerDraft("草稿");
  service.setComposerDraft("草稿", "a");
  expect(listener).toHaveBeenCalledTimes(1);
  expect(service.getComposerDraft("a")).toBe("草稿");
  model.activeSessionId = "b";
  notify();
  expect(service.getComposerDraft()).toBe("");
  service.setComposerDraft("配方", "a");
  expect(service.getComposerDraft("a")).toBe("配方");
  expect(createPreviewConversation(() => model).service.getComposerDraft("a")).toBe("");
  dispose();
  service.setComposerDraft("其他会话");
  expect(listener).toHaveBeenCalledTimes(3);
});
