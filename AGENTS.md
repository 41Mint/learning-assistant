# 仓库协作

- 开工时阅读 [工程工作约定](docs/ENGINEERING_PLAYBOOK.md)，结合当前实现和验收证据确认涉及的模块。
- 多 Agent 并行时，各自在所属分支和工作树操作，开工前同步本地 `master` 基线。共享说明随行为变更更新，交接附提交号与验收结果。合并前核对 `master` 上的术语与更新日志，并由用户确认。[协作约定](docs/ENGINEERING_PLAYBOOK.md#协作约定)
- 改动模块边界、主要数据流、持久化结构或兼容性约定时，将对应的 [架构说明](docs/ARCHITECTURE.md) 纳入同一变更。交付前对照实现和文档，提交时核对暂存差异。
- 修改前端时参照 [前端交互约定](docs/FRONTEND_GUIDE.md)。日志和词条编辑器的通用 Markdown 功能在共享组件中维护。
