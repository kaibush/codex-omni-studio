# Codex Omni Studio (`codex-omni-studio`)

独立部署的全系统微内核插件广场（在线真机级交互预览）、全栈插件创作台（IDE + `esbuild` 毫秒级编译 + Dev-Link 热连调）与 `.omni-pkg` 分发注册中心。

## 核心架构约定

- **技术栈**：React 19 + Vite 7 前端，Fastify 5 + Node 24 原生 `node:sqlite` + `esbuild` 后端，与宿主仓库 `../codex-omni` 共享唯一微内核协议包 `@codex-omni/plugin-sdk`（v0.3+）。
- **独立部署能力**：生产环境由 `@omni-studio/server` 直接托管 `apps/web/dist` 静态前端及 `/api/registry/*` 插件市场源接口（默认端口 `8799`，环境变量前缀统一为 `OMNI_STUDIO_*`）。
- **平权微内核原则**：任何插件均通过 `OmniKernel`（IoC 依赖注入 + `EffectScope` 自动回收 + `HookRegistry` 洋葱圈拦截器 + `RegionRegistry` 区域增/包/换三级控制）运行，禁止耦合宿主私有内部实现。
- **在线交互预览**：插件广场中的每一款插件均支持在浏览器内的 `LiveKernelSimulator` 真实微内核容器中热挂载体验，并支持一键对比「启用插件 vs 原生内置模块」。

## 常用验证与构建命令

```bash
pnpm build
pnpm typecheck
pnpm test
pnpm start
```

## Git 规范

- 完成功能模块后及时本地 `git commit`，提交信息使用清晰的中文说明。
- 提交前必须执行 `pnpm typecheck` 与 `pnpm test` 确保零报错。
- 默认不执行 `git push`，除非用户明确要求推送远程仓库。
