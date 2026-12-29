import { Activity, ArrowUp, Check, ChevronDown, CircleDashed, Copy, PanelRightClose, Paperclip, SquareTerminal } from 'lucide-react';
import type { OmniConversationService } from '@codex-omni/plugin-sdk';
import { useState, useSyncExternalStore, type ReactNode } from 'react';


const tabs = [ ['live','实时'], ['changes','变更'], ['terminal','终端'], ['agents','子代理'], ['outline','大纲'] ] as const;
const steps = [
  ['读取工程', 'packages/plugin-sdk/src/kernel.ts'],
  ['检查插件清单', 'manifest.json · schema v3'],
  ['更新工作台布局', 'apps/web/src/Workspace.tsx'],
  ['运行类型检查', 'pnpm typecheck'],
  ['执行单元测试', 'pnpm test']
] as const;
const output = '$ pnpm test\n\n RUN  vitest\n ✓ kernel.test.ts (6 tests)\n ✓ layout.test.ts (4 tests)\n\n Test Files  2 passed (2)\n      Tests  10 passed (10)';

export function PreviewConversation({title}: {title: string}) {
  return <>
    <div className="sim-msg-user">{title}，并检查布局是否正常。</div>
    <div className="sim-msg-ai">
      <div className="sample-author"><Activity size={14}/> Codex <small>16:57</small></div>
      我会先核对工程结构和插件清单，再检查工作台的布局。
    </div>
    <details className="sample-call"><summary>执行命令　<code>pnpm typecheck</code></summary><pre>TypeScript · 0 errors</pre></details>
    <div className="sim-msg-ai">
      <div className="sample-author"><Activity size={14}/> Codex <small>16:58</small></div>
      侧栏和实时工作台已接入。输入框保持悬浮，收起右栏后对话区域会自动扩展。
    </div>
    <details className="sample-call"><summary>执行命令　<code>pnpm test</code></summary><pre>{output}</pre></details>
  </>;
}

const emptySubscription = () => () => {};
const uncontrolled = () => undefined;

export function PreviewComposer({ conversation }: { conversation?: OmniConversationService }) {
  const draft = useSyncExternalStore(conversation?.subscribe ?? emptySubscription,
    conversation?.getComposerDraft ?? uncontrolled);
  return <div className="sim-builtin-composer">
    <textarea rows={Math.min(5, draft?.split('\n').length ?? 1)} value={draft}
      onChange={event => conversation?.setComposerDraft(event.target.value)} aria-label="输入框预览" placeholder="在 codex-omni 中询问 Codex…" />
    <div className="sample-actions"><span>Codex　⌄</span><span>思考 高　⌄</span><Paperclip size={13}/><span>Execute　⌄</span><span className="sim-send-btn"><ArrowUp size={14}/></span></div>
  </div>;
}

export function WorkbenchPreview({title, onClose, extensions = []}: {
  title: string;
  onClose: () => void;
  extensions?: {id: string; label: string; view: ReactNode}[];
}) {
  const [selected, select] = useState(extensions[0]?.id ?? 'live');
  const [copied, setCopied] = useState(false);
  const extra = extensions.find(v => v.id === selected);
  const active = extra || tabs.some(([id]) => id === selected) ? selected : 'live';
  const options = [...extensions.map(v => [v.id, v.label] as const), ...tabs];
  return <div className="sim-workbench-inner">
    <div className="sample-heading"><span className="sim-dot"/>实时工作台 <small>示例数据</small><button aria-label="收起工作台" onClick={onClose}><PanelRightClose size={14}/></button></div>
    <div className="sim-wb-tabs" role="group" aria-label="实时工作台视图">
      {options.map(([id,label]) => <button type="button" key={id} aria-pressed={id===active} className={id===active?'active':''} onClick={()=>select(id)}>{label}</button>)}
    </div>
    <div className="sim-wb-body" key={active}>
      {extra?.view}
      {active === 'live' && <>
        <section className="sample-task"><div><CircleDashed size={24}/><strong>任务执行中<small>5 步骤 · 1 文件</small></strong><span>1分26秒</span></div>
          <div>{['思考','工具','改动','完成'].map(label => <span key={label}>{label}</span>)}</div>
        </section>
        <details open><summary><SquareTerminal size={13}/> 命令输出</summary>
          <button className="sample-copy" aria-label="复制命令输出" onClick={async()=>{try {await navigator.clipboard.writeText(output);setCopied(true);} catch {setCopied(false);}}}>{copied?<Check size={12}/>:<Copy size={12}/>}</button>
          <pre>{output}</pre>
        </details>
        <details open><summary>执行步骤 <small>共 {steps.length} 步</small></summary>
          {steps.toReversed().map(([label,code])=><details key={label}><summary><ChevronDown size={11}/>{label}</summary><pre>{code}</pre></details>)}
        </details>
      </>}
      {active === 'changes' && <details open><summary>Workspace.tsx　+1 −1</summary><pre>− &lt;Sidebar /&gt;{'\n'}+ &lt;SidebarRegion /&gt;</pre></details>}
      {active === 'terminal' && <pre>{output}</pre>}
      {active === 'agents' && <p>当前示例没有运行中的子代理。</p>}
      {active === 'outline' && <><strong>{title}</strong><ol>{steps.map(([label])=><li key={label}>{label}</li>)}</ol></>}
    </div>
  </div>;
}
