import React from "react";
import { defineClientPlugin, OmniServices, type OmniSessionSummary } from "@codex-omni/plugin-sdk";

type Contact = OmniSessionSummary & { project: string };
type State = "running" | "pending" | "idle";
type Filter = "all" | "running" | "pending";
const labels = { all: "全部会话", running: "运行中", pending: "待查看", idle: "空闲" };
const positions = [[69, 27], [26, 55], [62, 74], [36, 22], [82, 52], [40, 80]] as const;

// A background stop is worth checking, but does not imply a successful run.
export function updateRadar(contacts: Contact[], active: string | null, previous = new Map<string, State>()) {
  const states = new Map<string, State>();
  const all = contacts.filter(s => !s.archived);
  for (const s of all) {
    const last = previous.get(s.id);
    const pending = s.id !== active && (last === "running" || last === "pending");
    states.set(s.id, s.isRunning ? "running" : pending ? "pending" : "idle");
  }
  const rank = { pending: 0, running: 1, idle: 2 };
  all.sort((a, b) => rank[states.get(a.id)!] - rank[states.get(b.id)!] ||
    (Date.parse(b.updatedAt) || 0) - (Date.parse(a.updatedAt) || 0));
  const pending = all.filter(s => states.get(s.id) === "pending");
  const running = all.filter(s => s.isRunning);
  const index = running.findIndex(s => s.id === active);
  const next = pending[0] ?? running[index + 1] ?? running[0];
  return { active, states, all, pending, running, next: next?.id === active ? undefined : next };
}

export default defineClientPlugin({
  activate(ctx) {
    const projects = ctx.get(OmniServices.Projects);
    const sessions = ctx.get(OmniServices.JobsSessions);
    const router = ctx.get(OmniServices.Router);
    function read(previous?: Map<string, State>) {
      const available = projects.list();
      const contacts = available.flatMap(p => sessions.listByProject(p.id).map(s => ({ ...s, project: p.name })));
      return { ...updateRadar(contacts, router.activeSessionId, previous), available, projectId: router.activeProjectId };
    }
    let snapshot = read();
    const current = () => snapshot;
    const listeners = new Set<() => void>();
    const subscribe = (notify: () => void) => {
      listeners.add(notify);
      return () => { listeners.delete(notify); };
    };
    function refresh() {
      snapshot = read(snapshot.states);
      for (const notify of listeners) notify();
    }
    for (const service of [projects, sessions, router]) ctx.onDispose(service.subscribe(refresh));
    const open = (s: Contact) => router.openSession(s.projectId, s.id);

    function Status() {
      const { pending, running, next } = React.useSyncExternalStore(subscribe, current, current);
      return <button type="button" disabled={!next} title={next ? "转到「" + next.title + "」" : "暂无其他运行或待查看的会话"}
        onClick={() => next && open(next)} style={{ color: "inherit", font: "inherit", whiteSpace: "nowrap",
          cursor: next ? "pointer" : "default", border: 0, background: "none", padding: 0 }}>
        ◎ 运行中 {running.length}{pending.length > 0 && " · 待查看 " + pending.length}
      </button>;
    }

    function Radar() {
      const data = React.useSyncExternalStore(subscribe, current, current);
      const [filter, setFilter] = React.useState<Filter>("all");
      const [query, setQuery] = React.useState("");
      const [limit, setLimit] = React.useState(30);
      const term = query.trim().toLowerCase();
      const matches = data[filter].filter(s => [s.project, s.title, s.client, s.model].some(v => v?.toLowerCase().includes(term)));
      return <section className="omni-radar" aria-label="会话雷达">
        <style>{styles}</style>
        <div className="scope">
          <span>仅统计已加载会话</span>
          <select aria-label="切换工程" value="" onChange={e => {
            setQuery("");
            setFilter("all");
            setLimit(30);
            router.openProject(e.target.value);
          }}>
            <option value="" disabled>切换工程</option>
            {data.available.map(p => <option key={p.id} value={p.id} disabled={p.id === data.projectId}>
              {p.name}{p.id === data.projectId ? "（当前）" : ""}
            </option>)}
          </select>
        </div>
        <div className="screen">
          <div className="filters">
            {(["all", "running", "pending"] as const).map(key => <button key={key} type="button"
              data-state={key} aria-pressed={filter === key} onClick={() => { setFilter(key); setLimit(30); }}>
              {labels[key]}<b>{data[key].length}</b>
            </button>)}
          </div>
          <div className={"dial" + (matches.some(s => s.isRunning) ? " scanning" : "")}>
            {matches.slice(0, positions.length).map((s, i) => <button type="button" className="point" key={s.id}
              aria-label={"打开 " + s.project + " · " + s.title} title={s.project + " · " + s.title}
              aria-current={data.active === s.id} data-state={data.states.get(s.id)} onClick={() => open(s)}
              style={{ left: positions[i]![0] + "%", top: positions[i]![1] + "%" }}><span>{i + 1}</span></button>)}
          </div>
        </div>
        <input type="search" value={query} aria-label="搜索会话、工程或模型" placeholder="搜索会话、工程或模型"
          onChange={e => { setQuery(e.target.value); setLimit(30); }} />
        {matches.slice(0, limit).map((s, i) => <button type="button" key={s.id} className="contact" title={s.title}
          data-state={data.states.get(s.id)} aria-current={data.active === s.id} onClick={() => open(s)}>
          <span className="index">{i < positions.length ? i + 1 : "·"}</span>
          <span className="detail"><strong>{s.title || "未命名会话"}</strong>
            <small>{labels[data.states.get(s.id)!]} · {s.project} · {s.model || s.client}</small></span>
          {data.active === s.id && <small>当前</small>}
        </button>)}
        {matches.length > limit && <button className="more" type="button" onClick={() => setLimit(limit + 30)}>显示更多</button>}
        {!matches.length && <p>{term ? "没有匹配的会话" : filter === "pending" ? "后台会话停止运行后会在这里提醒你。" :
          filter === "running" ? "当前没有运行中的会话" : "暂无未归档的会话"}</p>}
      </section>;
    }
    ctx.ui.registerView({ id: "session-radar", container: "workbench.right", title: "会话雷达", component: Radar });
    ctx.ui.registerStatusbarItem({ id: "radar-jump", alignment: "right", component: Status });
  }
});

const styles = `
.omni-radar {padding:10px; font:13px/1.5 system-ui,sans-serif; color:inherit; container-type:inline-size}
.omni-radar .scope {display:flex; align-items:center; justify-content:space-between; gap:5px; font-size:11px; margin-bottom:8px}
.omni-radar .scope span {opacity:.8}
.omni-radar select {width:82px; color:inherit; font:inherit; cursor:pointer; padding:4px; background:transparent;
  border:1px solid color-mix(in srgb,currentColor 18%,transparent); border-radius:6px}
.omni-radar option {color:CanvasText; background:Canvas}
.omni-radar * {box-sizing:border-box}
.omni-radar button {font:inherit; color:inherit; border:0; padding:0; background:none; cursor:pointer}
.omni-radar :focus-visible {outline:2px solid #28ac9d; outline-offset:1px}
.omni-radar .screen {display:flex; align-items:center; justify-content:space-around; gap:8px; padding:12px;
  border-radius:14px; color:#e8fffb; background:radial-gradient(ellipse at 75% 45%,#123f41,transparent 68%),#0b222b}
.omni-radar .filters {flex:1; min-width:0; display:grid; gap:2px}
.omni-radar .filters button {display:flex; align-items:center; justify-content:space-between; border-radius:7px;
  gap:5px; padding:6px 8px; white-space:nowrap; font-size:12px; color:#c5dada}
.omni-radar .filters button:is(:hover,[aria-pressed=true]) {background:#c4fff015; color:white}
.omni-radar b {font:600 15px/1.4 ui-monospace,monospace; color:var(--signal)}
.omni-radar .dial {position:relative; overflow:hidden; width:min(48%,156px); aspect-ratio:1; border-radius:50%;
  border:1px solid #589a9559; background:repeating-radial-gradient(circle,#7cdac81f 0 1px,transparent 1px 23%),
  linear-gradient(90deg,transparent 49.5%,#7cdac829 50%,transparent 50.5%),
  linear-gradient(transparent 49.5%,#7cdac829 50%,transparent 50.5%)}
.omni-radar .dial::before {position:absolute; inset:0; content:''; border-radius:50%;
  background:conic-gradient(transparent 75%,#55f8c42b 99.5%,#6bf2c799 100%)}
@media (prefers-reduced-motion:no-preference) {
  .omni-radar .dial.scanning::before {animation:omni-radar-sweep 7s linear infinite}
}
@keyframes omni-radar-sweep {to {transform:rotate(1turn)}}
.omni-radar .point {position:absolute; transform:translate(-50%,-50%); width:26px; height:26px;
  display:grid; place-items:center; border-radius:50%}
.omni-radar .point span {display:grid; place-items:center; width:18px; height:18px; font:bold 11px monospace;
  border-radius:50%; color:#0c2532; background:var(--signal); box-shadow:0 0 12px color-mix(in srgb,var(--signal) 45%,transparent)}
.omni-radar .point:is(:hover,[aria-current=true]) span {outline:1px solid white; outline-offset:2px}
.omni-radar [data-state=running] {--signal:#60efbd}
.omni-radar [data-state=pending] {--signal:#ffca70}
.omni-radar :is([data-state=all],[data-state=idle]) {--signal:#becfdf}
.omni-radar input {width:100%; padding:8px 10px; margin:12px 0 5px; font:inherit; font-size:12px; color:inherit;
  background:transparent; border:1px solid color-mix(in srgb,currentColor 18%,transparent); border-radius:8px}
.omni-radar .contact {display:flex; width:100%; align-items:center; gap:9px; text-align:left; border-radius:8px; padding:10px 7px}
.omni-radar .contact:is(:hover,[aria-current=true]) {background:color-mix(in srgb,currentColor 7%,transparent)}
.omni-radar .index {flex:none; width:21px; height:21px; display:grid; place-items:center; color:#112534;
  font:600 11px ui-monospace,monospace; background:var(--signal); border-radius:50%}
.omni-radar .detail {min-width:0; flex:1}
.omni-radar .detail>* {display:block; white-space:nowrap; text-overflow:ellipsis; overflow:hidden}
.omni-radar strong {font-weight:550}
.omni-radar small {font-size:11px; opacity:.75; margin-top:3px}
.omni-radar .more {width:100%; padding:9px; text-decoration:underline}
.omni-radar p {text-align:center; font-size:12px; margin:22px 8px}
@container (max-width:230px) {.omni-radar .screen {padding:7px} .omni-radar .dial {display:none}}
`;
