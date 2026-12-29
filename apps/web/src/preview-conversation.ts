import type { OmniConversationService, OmniSessionSummary } from "@codex-omni/plugin-sdk";

// One draft per simulated session, shared by the composer and mounted plugins.
// No conversation content or commands leave the preview.
export function createPreviewConversation(current: () => {
  activeSessionId: string;
  sessions: OmniSessionSummary[];
}) {
  const drafts = new Map<string, string>();
  const listeners = new Set<() => void>();
  const notify = () => listeners.forEach(listener => listener());
  const service: OmniConversationService = {
    getPhase(id = current().activeSessionId) {
      return current().sessions.find(session => session.id === id)?.isRunning ? "thinking" : "idle";
    },
    getEvents: () => [],
    getComposerDraft(id = current().activeSessionId) {
      return drafts.get(id) ?? "";
    },
    setComposerDraft(text, id = current().activeSessionId) {
      if (text === service.getComposerDraft(id)) return;
      drafts.set(id, text);
      notify();
    },
    subscribe(listener) {
      listeners.add(listener);
      return () => { listeners.delete(listener); };
    },
    async sendPrompt() { throw new Error("预览中仅支持编辑草稿"); },
    async abortRun() { throw new Error("预览中无法中止真实任务"); },
    async resolveApproval() { throw new Error("预览中无法执行审批"); }
  };
  return { service, notify };
}
