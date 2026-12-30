# Codex Omni Studio (`codex-omni-studio`)

独立部署的 **Codex Omni** 全系统微内核插件广场（在线真机级交互预览）、全栈插件创作台（IDE + `esbuild` 毫秒级编译 + Dev-Link 热连调）与 `.omni-pkg` 分发注册中心。

## 核心能力

- **平权微内核架构（`@codex-omni/plugin-sdk`）**：基于 `OmniKernel`（IoC 依赖注入 + `EffectScope` 自动回收 + `HookRegistry` 洋葱圈拦截器 + `RegionRegistry` 区域增/包/换三级控制），插件停用或卸载即无损还原。
- **在线真机级微内核沙箱（`LiveKernelSimulator`）**：市场中每款插件与主题均可直接在浏览器内热挂载体验，支持「启用插件 vs 原生模块」一键对比、浅/深色切换、桌面/移动端视口与区域透视。
- **零重启热发布与包内资源直出（无需重建 Docker 镜像）**：
  - 主题壁纸（SVG 动态四态 `#day` / `#live` / `#night` / `#night-live`、WebP/PNG/JPG 等）直接打入 `.omni-pkg`，服务端通过 `/api/registry/packages/:id/:version/assets/*` 热读取并缓存。
  - 上传新版本 `.omni-pkg` 后，首页 Hero 轮播、市场卡片、在线预览与下载源**秒级全局生效**；容器重启时内置 Semver 版本保护会自动保留已热发布的更高版本，绝不降级覆盖。
- **官方内置代表作品**：
  - **自然光影系列主题**：冰原行者、潮汐邮局、山间小站、月面电台、听雨小池（柔焦散景微雨窗）、风过草甸、旷野回湾等。
  - **工作台与视觉增强插件**：**背景调光台**（`official.background-tuner`，悬浮实时调节背景透明度/明亮度/对比度/饱和度/柔焦模糊，浅/深色分套记忆）、**最近对话增强**（`official.recent-sessions-pro`）、**会话雷达**（`official.session-radar`）、**Arc 空间侧边栏**（`official.arc-spaces-sidebar`）等。

## 快速开始

### 本地开发与验证

```bash
pnpm install
pnpm build
pnpm typecheck
pnpm test
pnpm start
```

默认监听 `http://127.0.0.1:8799`。

### Docker Compose 独立部署（推荐）

将敏感环境变量持久化到宿主机 `/var/lib/codex-omni-studio/omni-studio.env`（`chmod 600`，不进 Git）：

```env
OMNI_STUDIO_CORS_ORIGINS=https://cloud.lvyrix.com
OMNI_STUDIO_PUBLISH_TOKEN=replace-with-strong-token
```

根目录的 `docker-compose.yml` 默认使用 GitHub Actions 构建并发布到 GHCR 的镜像，挂载原有数据目录，并加载上述环境文件。更新时先拉取镜像，再重建服务容器：

```bash
docker compose --env-file /var/lib/codex-omni-studio/omni-studio.env pull
docker compose --env-file /var/lib/codex-omni-studio/omni-studio.env up -d --no-build
```

可在环境文件中设置 `OMNI_STUDIO_IMAGE=ghcr.io/kaibush/codex-omni-studio:sha-<提交短哈希>` 固定镜像版本。通过 `OMNI_STUDIO_HOST_DATA_DIR` 和 `OMNI_STUDIO_ENV_FILE` 可分别指定宿主机数据目录及容器环境文件；缺少环境文件时 Compose 会报错，避免遗漏配置。

本地构建时执行 `docker build -t codex-omni-studio:local .`，随后用 `OMNI_STUDIO_IMAGE=codex-omni-studio:local docker compose --env-file /var/lib/codex-omni-studio/omni-studio.env up -d --no-build` 启动。

常用环境变量（前缀统一为 `OMNI_STUDIO_*`）：

| 变量名 | 默认值 | 说明 |
| --- | --- | --- |
| `OMNI_STUDIO_HOST` | `0.0.0.0` | 服务端监听地址 |
| `OMNI_STUDIO_PORT` | `8799` | 服务端监听端口 |
| `OMNI_STUDIO_DATA_DIR` | `./data`（容器内 `/app/data`） | SQLite 数据库与 `.omni-pkg` 归档持久化目录 |
| `OMNI_STUDIO_CORS_ORIGINS` | 空 | 允许带凭证访问写接口的来源白名单（逗号分隔） |
| `OMNI_STUDIO_PUBLISH_TOKEN` | 空 | 自动化发布用的管理员 Bearer Token（用于 CI / CLI 免登录热发布） |
| `OMNI_STUDIO_ADMIN_USERNAME` | `admin` | 首次无头初始化管理员用户名 |
| `OMNI_STUDIO_ADMIN_PASSWORD` | 空 | 首次无头初始化管理员密码 |
| `OMNI_STUDIO_ALLOW_PRIVATE_DEV_PUSH` | `0` | 设为 `1` 允许 Dev-Link 推送到内网宿主地址 |

## 在主题工坊导入配色

1. 打开「主题工坊 → 主题」，先选基底主题，再到「包信息与明暗配色」设置新名称和唯一包 ID。重新选择基底会重置编辑值。
2. 展开「导入或导出 tweakcn / shadcn 配色」，粘贴 CSS 或载入 `.css` 文件。可从 [tweakcn](https://tweakcn.com/) 导出，或在扩展仓执行 `pnpm ext:palette themes/ios27-halo`。
3. 点击「应用配色」，切换亮色与暗色，检查画布、卡片、侧栏、正文、主色和实时强调色。颜色选择器保留原透明度。手机上点「预览与发布」查看效果。
4. 「下载当前 CSS」保存可再编辑的明暗配色和圆角。「发布到市场」使用当前登录账号发布主题包。安装后在工作台的主题设置切换明暗，检查运行效果。

```css
:root {
  --primary: oklch(0.5 0.11 185);
  --card: rgb(255 255 255 / 82%);
  --sidebar: #ecf7f6;
  --radius: 0.875rem;
}
.dark {
  --primary: #78dfcf;
  --card: rgba(15, 35, 48, 0.82);
  --sidebar: #0a1d2a;
}
```

支持顶层或 `@layer` 内的 `:root` 与 `.dark`，可以单独导入其中一组。省略的颜色沿用当前值。`--live-accent` 缺省时跟随 `--primary`。支持十六进制、RGB、HSL、旧式空格 HSL 和 OKLCH，统一转为 sRGB。`:root` 的 `--radius` 以 16px 换算 1rem，上限 24px。已识别变量需要具体颜色值，遇到 `var()`、`url()` 等间接值会提示位置并保留导入前的配置。字体、阴影和 `@theme inline` 中的映射会被跳过。

市场网格按作品 ID 追踪搜索、分类和排序产生的位置变化。系统开启「减少动态效果」后停用换位动画。可运行 `pnpm --filter @omni-studio/web test ThemeStudioPanel` 复查配色解析和主题产物。

## 主题与插件热发布（无需重建镜像）

Studio 服务端与数据卷持久化后，日常**修改主题壁纸、升级插件或上架新主题**无需修改 Studio 源码，也无需重建 Docker 镜像，任选以下三种方式之一即可热生效：

### 方式 1：网页端一键上传 `.omni-pkg`

1. 登录管理员（可发布 `official.*` 与社区包）或开发者账号；
2. 进入「插件市场」，点击右上角 **「上传 `.omni-pkg`」** 选择包文件；
3. 上传成功后，首页 Hero、市场列表、在线模拟器与 `.omni-pkg` 下载地址立即切换为新版本。

### 方式 2：使用 `omni-pkg` CLI（适合独立主题/插件仓库与 GitHub Actions）

```bash
# 校验清单与目录结构
omni-pkg check ./my-theme

# 打包离线 .omni-pkg
omni-pkg pack ./my-theme

# 直接热发布到线上 Studio 市场（支持通过 OMNI_STUDIO_PUBLISH_TOKEN 鉴权）
omni-pkg publish ./my-theme \
  --registry https://your-studio.example.com \
  --token "$OMNI_STUDIO_PUBLISH_TOKEN"

# 开发期直接热推到运行中的 Codex Omni 宿主
omni-pkg push ./my-theme \
  --host https://your-omni.example.com \
  --token "$CODEX_OMNI_PLUGIN_DEV_TOKEN"
```

### 方式 3：通过 HTTP API 直接上传二进制 `.omni-pkg`

```bash
curl -fsS -X POST "https://your-studio.example.com/api/registry/publish" \
  -H "Authorization: Bearer ${OMNI_STUDIO_PUBLISH_TOKEN}" \
  -H "Content-Type: application/octet-stream" \
  --data-binary "@official.theme.rain-pond-1.3.3.omni-pkg"
```

> **提示**：更新主题壁纸时建议递增 `manifest.json` 中的 `version`；即使以同版本号重传覆盖，前端资源链接会自动附加包体 `sha256` 哈希参数穿透浏览器缓存。

## 核心注册中心接口

插件菜单图标在运行时注册，`icon` 使用 Lucide 名称（支持 `sliders-horizontal` 或 `SlidersHorizontal`）。宿主与在线模拟器统一显示 16px 图标，未填写或名称无效时显示拼图图标。

```tsx
ctx.ui.registerMenu({
  id: "bg-tuner-menu",
  menuId: "header/more",
  label: "背景调光台",
  icon: "sliders-horizontal",
  command: "bg-tuner.toggle"
});
```

| 接口 | 说明 |
| --- | --- |
| `GET /api/health` | 服务健康状态、包总数与初始化状态 |
| `GET /api/registry/packages` | 公开市场列表（支持 `category`、`q` 筛选，允许跨域只读） |
| `GET /api/registry/packages/:id/versions` | 查看指定包的历史版本与 SHA-256 校验值 |
| `GET /api/registry/packages/:id/:version/download` | 下载 `.omni-pkg` 归档包 |
| `GET /api/registry/packages/:id/:version/assets/*` | 热读取包内视觉资源（SVG/WebP/PNG/JPG/GIF/AVIF/CSS），带 LRU 缓存、`ETag`、不可变缓存头与 SVG CSP 隔离 |
| `GET /api/registry/packages/:id/assets/*` | 自动解析最新版包内视觉资源（支持 `If-None-Match` / `304`） |
| `POST /api/registry/publish` | 鉴权发布接口，支持 JSON 源码在线编译发布或二进制 `.omni-pkg` 直接热上传 |

## 仓库结构

- `packages/plugin-sdk`：微内核 `OmniKernel`、Manifest Schema v3、服务契约与工作室预设定义
- `packages/packager`：`.omni-pkg` 打包/解包内核与 `omni-pkg` CLI 工具链
- `apps/server`：Fastify 5 + `node:sqlite` + `esbuild` 市场注册中心、编译与静态托管服务
- `apps/web`：React 19 + Vite 7 插件市场、主题工坊、创作台与 `LiveKernelSimulator`
- `releases/`：离线归档包与 `SHA256SUMS` 校验清单

官方主题与插件独立研发仓库（支持 GitHub Actions 自动打包并免重启热发布到本服务）：[`codex-omni-extensions`](https://github.com/kaibush/codex-omni-extensions)。

更多架构细节与双仓库扩展点对照见 [ARCHITECTURE.md](./ARCHITECTURE.md)。
