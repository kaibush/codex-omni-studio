# Codex Omni 全系统微内核与独立插件平台（`codex-omni-studio`）研发架构总纲

本仓库（`/root/project/github/kaibush/codex-omni-studio`）与同级宿主仓库（`/root/project/github/kaibush/codex-omni`）共同构成对标 **DeepSeek Harness (Cordis IoC 微内核)** 与 **VS Code Workbench** 的全系统插件化架构。

---

## 一、已完成落盘并验证通过的核心底座（可直接在此基础上继续迭代）

1. **通用平权微内核与 SDK（`packages/plugin-sdk` / `@codex-omni/plugin-sdk@0.3.0`）**：
   - `EffectScope`（`src/scope.ts`）：树形生命周期自动垃圾回收器，插件热重载、禁用或卸载时原子销毁全部 UI 区域、样式、着色器、命令、后端路由与定时器。
   - `HookRegistry`（`src/hooks.ts`）提供 `tap`、`waterfall`、`around` 三种机制。具体业务操作需要宿主在调用点显式触发。
   - `RegionRegistry`（`src/regions.ts`）：支持 UI 区域的**增量扩展（`contribute`）**、**洋葱圈组件包装（`wrap`）**与**整块禁用替换（`replace` + `overrides`）**，内置故障隔离自动回退（`quarantineFaultedContribution`）。
   - `OmniPluginManifest` Schema v3（`src/manifest.ts`）：融合 VS Code `contributes` / `activationEvents` 与 Cordis `inject` / `provides` / `overrides` 的 Zod 强校验清单规范。
   - `OmniKernel`（`src/kernel.ts`）与前后端及 AI 运行时服务契约（`src/services.ts`）：支持跨插件服务提供与装饰器包装、按需懒激活、冲突挂起与恢复、零停机 `hotReloadPlugin`。
2. **`.omni-pkg` 打包与 CLI 工具链（`packages/packager` / `omni-pkg` CLI）**：
   - 支持路径穿越防护、Gzip 高压缩归档、确定性 SHA-256 完整性签名校验，以及 `omni-pkg check | pack | publish | push` 命令行工作流。
3. **可独立部署的插件广场与创作编译服务端（`apps/server`，默认端口 `8799`）**：
   - 基于 Fastify 5 + `node:sqlite` + `esbuild`，内置官方插件种子（**背景调光台**、**最近对话增强**、**会话雷达**、**Arc 空间侧边栏整块替换包**、**全栈 GPU 状态栏探针**、**右侧工作台 SQL/API 调试舱**、**自然光影系列主题包**等）。
   - 提供完整的 `/api/registry/*` 插件市场订阅源、`.omni-pkg` 下载、**包内视觉资源热读取（`/api/registry/packages/:id/:version/assets/*` 与 `/api/registry/packages/:id/assets/*`，带 LRU 缓存、ETag 与 SVG CSP 隔离）**、二进制 `.omni-pkg` 热上传（重启时 `ensureSeeded()` 自动比对 Semver 防止热发布高版本被镜像种子降级）、15ms TSX/TS 实时编译、Fork 二开工作区管理与 `/api/workspaces/:id/dev-push` 真机热连调推送代理，并托管生产前端静态产物。
4. **插件广场（含在线微内核真机交互预览）+ 在线全栈创作 IDE 前端（`apps/web`）**：
   - 内置真实 `OmniKernel` 驱动的 `LiveKernelSimulator`：用户在插件广场点「实时预览效果」即可直接点击交互被替换后的侧边栏、状态栏、自定义工作台 Tab，并支持一键切换「启用插件 vs 原生默认」、深浅色极性、桌面/手机视口与 Region X-Ray 区域透视镜。

---

## 插件能用到哪些宿主能力

下表按 SDK v0.3.0 和当前同级宿主源码整理。开发时要同时检查服务注册、事件触发和界面挂载。只在 SDK 中声明服务或区域，插件运行时仍可能拿不到对应能力。

| 扩展点 | 当前宿主已接通 | 还需宿主提供 |
| --- | --- | --- |
| 工程、会话、路由 | 工程列表、切换工程、已加载会话摘要、打开会话、订阅变化 | 跨工程异步查询、后台状态订阅、真实未读、停止原因和等待审批状态 |
| 对话及开发工具 | 可包装输入区 | 注册已有的 `omni.conversation`、`omni.files`、`omni.git`、`omni.terminal` 服务，在真实操作中触发对应 Hook |
| 视图与命令 | 侧栏与输入区的包装和替换、右侧标签、状态栏条目、主题、着色器 | 消息卡片和代码块挂载点、命令面板、快捷键、右键菜单及斜杠命令与插件命令总线的连接 |
| 服务端 | 插件 RPC 路由、服务端推送、独立 KV HTTP 接口 | 注册 `server.db`、`server.cron` 和 `server.ai`，接通客户端消息回调和独立的外部 Webhook 路由 |
| 运行边界 | 插件启停、热重载、资源清理、部分 UI 权限检查和渲染错误回退 | 独立插件运行环境，按操作校验权限，支持取消、超时、故障重启和诊断 |

核对入口为宿主 `apps/web/src/features/workspace/{Workspace.tsx,project-sessions.ts,LiveWorkbench.tsx}`、`apps/web/src/kernel/PluginHostProvider.tsx` 及 `apps/server/src/plugin-host.ts`。Studio 的 `LiveKernelSimulator` 使用示例数据。它可以返回多个工程的会话，宿主的 `listByProject` 目前只在当前工程加载的会话中筛选，且 `unread` 固定为 `false`。

**会话雷达**（`official.session-radar`）通过 `omni.projects`、`omni.sessions`、`omni.router` 订阅已加载会话。在右侧工作台可按标题、工程、客户端或模型搜索。雷达编号对应前六条结果。底栏优先跳转到待查看会话，随后在运行中的会话之间轮换。插件只将观察到的非当前会话从运行到停止的变化标为待查看，无法判断成功、失败或取消。打开该会话、重新运行、移出加载范围、刷新或停用会清除相应提示。

## 二、后续开发团队双仓库并行推进清单（M2 ~ M5 实施指南）

### 任务组 A：宿主仓库 `../codex-omni` 微内核化改造（剥离内置编辑器 + 全功能接入 `OmniKernel`）

1. **后端接入（`codex-omni/apps/server`）**：
   - 在 `packages/db` 中新增 `installed_plugins` 与 `plugin_kv_storage` 表。
   - 新增 `apps/server/src/plugin-host.ts`：引入 `@codex-omni/plugin-sdk` 与 `@omni-studio/packager` 的 `unpackOmniPackage`，实现：
     - `GET /api/plugins`、`POST /api/plugins/install`（上传 `.omni-pkg`）、`POST /api/plugins/install-from-registry`（直接从 `codex-omni-studio` 的 `/api/registry/packages/:id/:ver/download` 拉包安装）；
     - `PUT /api/plugins/:id/state`（启停/切换）、`PUT /api/plugins/:id/settings`、`DELETE /api/plugins/:id`；
     - `GET /api/plugins/:id/entry.mjs`、`GET /api/plugins/:id/assets/*`（支持 HTTP 206 Range 视频流）；
     - `ALL /api/plugins/:id/rpc/*`（动态分发给服务端 `OmniKernel` 中该插件通过 `server.http` 注册的路由处理器，零重启热更新）；
     - `PUT /api/plugins/_dev/hot-push`（接收来自 `codex-omni-studio` 的开发期热推送并通过 `RealtimeHub` 广播 `{ type: "plugin:hot-reload", pluginId, sha256 }`）。
2. **前端巨石拆解为「13 大无 UI 服务 + `@omni-builtin/*` 内置插件」（`codex-omni/apps/web`）**：
   - 将 `Workspace.tsx` 中的工程、会话、对话流、文件、Git、终端逻辑封装为注册在客户端 `OmniKernel` 上的标准 IoC 服务（严格实现 `packages/plugin-sdk/src/services.ts` 中的接口）。
   - 将 `WorkspaceSidebar.tsx`、`WorkspaceHeader.tsx`、`WorkspaceComposer.tsx`、`LiveWorkbench.tsx`、`EventCard.tsx` 封装为 `@omni-builtin/*` 插件挂载到 `<OmniRegion name="..." />`，并新增底部 `@omni-builtin/statusbar` 状态栏区域。
   - 为每个 `<OmniRegion>` 包裹 `<RegionFaultBoundary>`（渲染异常时调用 `kernel.reportPluginRenderFault(pluginId, regionId, err)` 自动回退内置组件）并支持 `?safeMode=1` 紧急纯内置模式。
3. **彻底移除宿主内置创作器，上线「插件与模块管理中心」**：
   - 删除 `apps/web/src/themes/ThemePluginStudioPanel.tsx` 与 `PluginLivePreviewCanvas.tsx`。
   - 新增 `PluginManagerPage.tsx`：支持配置 `codex-omni-studio` 插件广场服务地址（在宿主内直接浏览远程广场并一键热安装）、本地上传 `.omni-pkg`、查看并仲裁 `overrides` 区域接管冲突、审查权限、自动渲染 `contributes.configuration` 配置表单、一键卸载。

### 任务组 B：创作与广场平台 `codex-omni-studio` 深化增强

1. **编辑器与多文件资源深化**：
   - 将代码编辑区升级为带完整 `@codex-omni/plugin-sdk` `.d.ts` 类型智能补全的 Monaco / CodeMirror 6 多文件树编辑器，支持拖拽上传图片/WebM 视频/GLSL 文件到工程 `assets/` 与 `shaders/` 目录。
2. **插件广场账号鉴权与多版本管理**：
   - 支持创作者 API Token / OAuth 登录发布、插件版本历史回滚、README Markdown 渲染、星标收藏与宿主实例一键订阅自动更新检查。
3. **内置模块一键逆向派生器（Builtin Module Forker）**：
   - 在 `codex-omni-studio` 同步一份 `@omni-builtin/*`（侧边栏、顶栏、输入框、状态栏）干净参考源码模板，创作者在透视镜点任意区域即可一键拉出完整官方实现进行局部魔改。

---

## 三、独立部署指南（`codex-omni-studio` 服务化上线）

### 方式 1：Systemd 裸机服务部署（推荐，与 `codex-omni` 同机或独立机器部署）

```bash
cd /root/project/github/kaibush/codex-omni-studio
pnpm install
pnpm build

cp deploy/omni-studio.service /etc/systemd/system/
systemctl daemon-reload
systemctl enable --now omni-studio.service
```

默认监听 `8799` 端口，配合 `deploy/Caddyfile.example` 即可绑定独立 HTTPS 域名对外提供插件广场与在线创作服务。

### 方式 2：Docker 容器化独立部署

```bash
docker build -t codex-omni-studio:latest .
docker run -d --name omni-studio -p 8799:8799 -v $(pwd)/data:/app/data codex-omni-studio:latest
```
