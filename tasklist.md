# 本文档为4象限的任务清单，全文书写大白话

## 想做：

- [1796527978] 推送分支、提 PR 关联 Closes #1，盯紧远端 GitHub Actions CI 全绿后合并 PR 并确认 issue #1 关闭。

## 做完：

- [1796527978] 克隆 `C0verSnow/Obsidian` 到本地并新建 `feat/auto-sync-on-open` 分支，读取 issue #1 评论确认完整需求。
- [1796527978] 在 GitHub 检索开源参考：`obsidianmd/obsidian-sample-plugin`（4831 stars，0BSD）和 `joshuakto/fit`（318 stars，MIT），核实 Fit 真实同步命令 ID 为 `fit:fit-sync`、名称为 `Fit Sync`，同时确认 `fit:fit-explain-status` 的名称是 `Explain sync status`（小写 sync），回退匹配用大写 `Sync` 可避免误触。
- [1796527978] 编写插件全套文件：`manifest.json`、`package.json`、`tsconfig.json`、`esbuild.config.mjs`、`.gitignore`、`main.ts`、`README.md`。
- [1796527978] 新增远端 CI 工作流 `.github/workflows/ci.yml` 和单元测试 `tests/plugin.test.mjs`，全程遵守不在本地编译构建的约定。

## 没做：

- [1796527978] 不在本地跑 `npm install`、`npm run build`、`tsc`、`esbuild` 或本地测试，全部交给远端 GitHub Actions CI 验证。

## 在做：

- [1796527978] 静态检查所有改动文件与 `git diff`，准备提交并推送到远端触发 CI。
