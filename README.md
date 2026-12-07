# Auto Sync on Open (`auto-sync-on-open`)

一个极简的 Obsidian 社区插件：每次打开 Obsidian 且工作区布局加载完成后，自动触发已安装的 **Fit** 插件同步，无需每次手动点击同步按钮。

插件仅使用纯前端 Obsidian API（不依赖本地 Git 或 `child_process` 等 Node.js 桌面端专属模块），`manifest.json` 中 `isDesktopOnly: false`，同时兼容 **桌面端与移动端**。

## 目录结构

```text
.
├── .github/
│   └── workflows/
│       └── ci.yml          # 远端 CI：类型检查、esbuild 打包、单元测试、Actions 产物上传与 Releases 发布
├── tests/
│   └── plugin.test.mjs     # 针对编译产物 main.js 的自动化测试
├── .gitignore
├── esbuild.config.mjs      # esbuild 打包配置（产物为 main.js）
├── main.ts                 # 插件主入口、命令查找与设置面板
├── manifest.json           # Obsidian 插件清单（isDesktopOnly: false）
├── package.json            # 依赖与构建脚本
├── tsconfig.json           # TypeScript 严格编译配置
└── README.md
```

## 功能说明

1. **非阻塞启动触发**：在 `onload()` 中通过 `this.app.workspace.onLayoutReady(...)` 等待工作区与第三方插件加载就绪后再调度同步，并在 `onunload()` 中清理未触发的定时器。
2. **Fit 命令自动查找**：
   - 优先精确匹配命令 ID `fit:fit-sync`。
   - 若未找到，遍历已注册命令，匹配 ID 包含 `fit`（不区分大小写）且名称包含 `Sync` 的命令。
   - 调用 `executeCommandById` 触发同步。
3. **设置项（持久化保存）**：
   - **打开时自动同步**：布尔开关，默认开启（`true`）。
   - **启动后延迟执行时间（秒）**：数字输入，默认 `1.5` 秒（校验为大于等于 `0` 的合法数字），避免 Fit 尚未完成初始化或网络未就绪。
4. **轻量提示与容错**：
   - 触发同步前弹出 2 秒提示：`正在自动同步 Fit...`。
   - 未检测到 Fit 插件或同步命令时，友好提示 `未检测到 Fit 同步命令，请确认已启用 Fit 插件`，不抛出未捕获异常。

## 安装依赖与编译

需要 Node.js 18+（推荐 Node.js 22）：

```bash
# 1. 安装依赖
npm install

# 2. 类型检查并编译生产产物 main.js
npm run build
```

执行完成后，仓库根目录会生成编译产物 `main.js`。开发调试时可运行 `npm run dev` 开启 watch 模式。

## CI 自动产出与发布

仓库通过 `.github/workflows/ci.yml` 自动构建并产出插件文件，无需将编译产物 `main.js` 提交进 Git：

- **Actions Artifacts**：每次推送分支（`main`、`feat/**`）、提交 PR 或手动触发 `workflow_dispatch`，CI 在类型检查、打包与单元测试全部通过后，都会上传 `auto-sync-on-open-artifacts`（包含 `main.js`、`manifest.json` 和 `auto-sync-on-open.zip`）。
- **GitHub Releases**：
  - 合并或推送到 `main` 时，自动按 `manifest.json` 中的 `version` 创建或更新对应 GitHub Release，并上传 `main.js`、`manifest.json`（及可选 `styles.css`）和 `auto-sync-on-open.zip`。
  - 推送版本 tag（如 `1.0.0`）或在 Actions 页面手动运行 `workflow_dispatch`（可选指定 `tag`）同样会触发发布。

## 在 Obsidian 中安装并启用

方式一（推荐，直接从 GitHub Releases 下载）：

1. 打开本仓库的 **Releases** 页面，下载以下任一产物：
   - 直接下载 `auto-sync-on-open.zip` 并解压到 `<你的库>/.obsidian/plugins/`（解压后即得到 `auto-sync-on-open/` 目录）；
   - 或下载 `main.js` 与 `manifest.json`，放入 `<你的库>/.obsidian/plugins/auto-sync-on-open/`。
2. 也可在 Obsidian 中使用 **BRAT** 插件直接添加本仓库地址进行安装与更新。
3. 移动端可将上述 `auto-sync-on-open/` 文件夹同步到移动设备对应的 `.obsidian/plugins/` 目录。
4. 在 Obsidian 中打开 **设置 -> 第三方插件**：
   - 关闭安全模式（如尚未关闭）。
   - 点击刷新插件列表，找到 **Auto Sync on Open** 并启用。
   - 确认 **Fit** 插件已安装并启用。
5. 可在 **设置 -> Auto Sync on Open** 中调整开关与启动延迟时间。

方式二（本地源码编译）：

1. 按上一节运行 `npm install && npm run build` 生成 `main.js`。
2. 将根目录的 `manifest.json` 和 `main.js` 复制到 `<你的库>/.obsidian/plugins/auto-sync-on-open/`，然后按上述步骤启用。

## 开源参考项目

- [obsidianmd/obsidian-sample-plugin](https://github.com/obsidianmd/obsidian-sample-plugin)（0BSD License）：参考官方插件仓库结构、`manifest.json`、`tsconfig.json`、`esbuild.config.mjs`、`.gitignore` 与 `.github/workflows/release.yml` 标准发布产物（`main.js`、`manifest.json`、可选 `styles.css`）。
- [joshuakto/fit](https://github.com/joshuakto/fit)（MIT License）：核实 Fit 插件真实注册的同步命令 ID（`fit:fit-sync`）与命令名称（`Fit Sync`）、其他命令（`fit:fit-explain-status` / `Explain sync status`），并参考 `.github/workflows/release-assets.yml` 使用 `gh release upload --clobber` 与 `workflow_dispatch` 的发布流程。
