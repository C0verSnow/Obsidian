# 本文档为4象限的任务清单，全文书写大白话

## 问题1及解决模板：package.json 设为 ESM 后在 Node 测试中加载 Obsidian CJS 产物报错

- [1796528161] 遇到的问题：`package.json` 按 Obsidian 官方模板配置了 `"type": "module"`，但 `esbuild` 按 Obsidian 规范把 `main.js` 打包成 CommonJS，导致 Node.js 22 测试直接 `require("../main.js")` 时报 `ReferenceError: module is not defined in ES module scope`；通用解决步骤：测试中用 `fs.readFileSync` 读取 `main.js` 后通过 `new Function("require", "module", "exports", "window", bundleCode)` 传入受控 `require`（只放行 `"obsidian"`，其余模块直接抛错）来加载编译产物，既绕开 ESM/CJS 扩展名冲突，又能顺便校验插件不依赖任何 Node.js 桌面端模块。

## 想做：

- [1796528161] 等远端 CI 全绿后，合并 PR #2 到 `main` 并确认 issue #1 关闭。

## 做完：

- [1796527978] 克隆 `C0verSnow/Obsidian` 到本地并新建 `feat/auto-sync-on-open` 分支，读取 issue #1 评论确认完整需求。
- [1796527978] 在 GitHub 检索开源参考：`obsidianmd/obsidian-sample-plugin`（4831 stars，0BSD）和 `joshuakto/fit`（318 stars，MIT），核实 Fit 真实同步命令 ID 为 `fit:fit-sync`、名称为 `Fit Sync`，确认回退匹配用大写 `Sync` 可避免误触 `fit:fit-explain-status`（`Explain sync status`）。
- [1796527978] 完成插件代码、配置与文档：`manifest.json`、`package.json`、`tsconfig.json`、`esbuild.config.mjs`、`.gitignore`、`main.ts`、`README.md`，以及远端 CI 工作流 `.github/workflows/ci.yml` 和单元测试 `tests/plugin.test.mjs`。
- [1796528161] 推送分支并创建 PR #2，远端 CI 的 `npm install`、`tsc --noEmit`、`npm run build` 和 `main.js` 产物检查一次通过；定位并修复 `tests/plugin.test.mjs` 加载 CJS 产物的 ESM 冲突问题。

## 没做：

- [1796527978] 全程未在本地运行 `npm install`、`npm run build`、`tsc`、`esbuild` 或本地测试，严格遵守不在本地编译验证的约定。

## 在做：

- [1796528161] 推送测试修复与整理后的 `tasklist.md`，等待远端 GitHub Actions CI 全绿。
