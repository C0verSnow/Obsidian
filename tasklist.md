# 本文档为4象限的任务清单，全文书写大白话

## 问题1及解决模板：package.json 设为 ESM 后在 Node 测试中加载 Obsidian CJS 产物报错

- [1796528161] 遇到的问题：`package.json` 按 Obsidian 官方模板配置了 `"type": "module"`，但 `esbuild` 按 Obsidian 规范把 `main.js` 打包成 CommonJS，导致 Node.js 22 测试直接 `require("../main.js")` 时报 `ReferenceError: module is not defined in ES module scope`；通用解决步骤：测试中用 `fs.readFileSync` 读取 `main.js` 后通过 `new Function("require", "module", "exports", "window", bundleCode)` 传入受控 `require`（只放行 `"obsidian"`，其余模块直接抛错）来加载编译产物，既绕开 ESM/CJS 扩展名冲突，又能顺便校验插件不依赖任何 Node.js 桌面端模块。

## 想做：

- [1796645400] 等待 PR 的远端 CI 跑通并核对 Actions Artifacts 上传成功，然后合并 PR 到 `main`。
- [1796645400] 合并到 `main` 后等待远端 `release` job 跑通，核实仓库 Releases 页面自动产出 `1.0.0` 及对应附件，并确认 issue #3 关闭。

## 做完：

- [1796527978] 克隆 `C0verSnow/Obsidian` 到本地并新建 `feat/auto-sync-on-open` 分支，读取 issue #1 评论确认完整需求。
- [1796527978] 在 GitHub 检索开源参考：`obsidianmd/obsidian-sample-plugin`（0BSD）和 `joshuakto/fit`（MIT），核实 Fit 真实同步命令 ID 为 `fit:fit-sync`、名称为 `Fit Sync`。
- [1796528161] 完成插件首版实现、远端 CI、单元测试与文档，合并 PR #2 并关闭 issue #1。
- [1796645348] 读取 issue #3 正文与评论，对照 `obsidianmd/obsidian-sample-plugin` 的 `release.yml` 和 `joshuakto/fit` 的 `release-assets.yml` 与用户对齐方案：确定产出到 GitHub Releases + Actions Artifacts，且推送 `main` 自动按 `manifest.json` 版本号发布/更新 Release，同时支持 tag 与 `workflow_dispatch` 手动触发。
- [1796645400] 基于最新 `main` 新建 `feat/ci-release-artifacts` 分支，更新 `.github/workflows/ci.yml` 增加打包（`main.js`、`manifest.json`、`auto-sync-on-open.zip`）、上传 Actions Artifacts 及自动发布/更新 GitHub Release 的 `release` job；更新 `.gitignore`、`tests/plugin.test.mjs`（补充 `manifest.json` 版本号格式校验）与 `README.md`。

## 没做：

- [1796645400] 全程未在本地运行 `npm install`、`npm run build`、`tsc`、`esbuild` 或本地测试，严格遵守不在本地编译验证的约定。

## 在做：

- [1796645400] 检查改动差异、提交 `feat/ci-release-artifacts` 分支并创建关联 issue #3 的 PR，触发远端 CI 验证。
