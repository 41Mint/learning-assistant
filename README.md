# Mintry

[![CI](https://github.com/41Mint/mintry/actions/workflows/ci.yml/badge.svg)](https://github.com/41Mint/mintry/actions/workflows/ci.yml)
[![Online Demo](https://img.shields.io/badge/Online_Demo-GitHub_Pages-2563eb)](https://41mint.github.io/mintry/)
[![License: MIT](https://img.shields.io/badge/License-MIT-16a34a.svg)](./LICENSE)
[![Node.js 24](https://img.shields.io/badge/Node.js-24-475569)](./docs/SETUP.md)

面向游戏开发学习者的**本地优先**学习工作台——从每一次最小尝试（`min + try`）开始，用番茄钟与按日安排推进今天的学习，把图文笔记、知识词条、代码版本和实践记录串成一张随时可回查的学习网。

> **[立即在线体验（测试工作区）](https://41mint.github.io/mintry/)** · [本地安装与启动](#用样例上手) · [English Overview](#english-overview)

- **核心功能无需账号或 API Key**。安装后即可使用计时、安排、日志、词条和检索。学习资料保存在当前浏览器，支持导出和恢复完整备份。
- **按日安排 × 番茄钟联动**：按上午/下午/晚上规划任务与练习，当前安排和下一条队列直接显示在计时器中，随时标记完成或记录实践。
- **多维资料双向回链**：日志、知识词条、项目代码快照与成长实践彼此关联，复习时可一键回到当时的笔记上下文。
- **可选 AI 辅助**。在本机配置 DeepSeek 或 OpenAI 兼容服务后，可按需使用日志整理、资料问答、实践复盘与练习建议。[智能体配置](./docs/SETUP.md#配置学习智能体)

![今日学习总览](./docs/assets/overview-today.png)

## 用样例上手

### 方式一：直接在线预览（零安装）

打开 **[https://41mint.github.io/mintry/](https://41mint.github.io/mintry/)** 即可直接在浏览器体验内置的 Unity 预制体样例工作区（数据保存在当前浏览器，随时可从右下角开发者工具「恢复示例数据」）。在线智能体可以查找资料和回看实践。资料问答、日志整理、实践复盘和练习推荐需要在本机启动 Mintry 并配置模型服务。

### 方式二：本地启动

以下流程已在 Windows + Node.js 24 干净环境验证。

- **运行固定版本（推荐首次本地试用）**：从 [Releases](https://github.com/41Mint/mintry/releases) 下载 `Source code (zip)` 并解压，在目录中运行：

  ```bash
  npm ci
  npm run dev -- --port 5185 --strictPort --open
  ```

  详见 [安装与运行固定版本](./docs/SETUP.md#运行固定版本)。
- **跟进最新改动**：安装 Git 与 Node.js 24 后克隆仓库，双击 `start.bat`（Windows）或 `start.command`（macOS），或运行 `npm run dev:latest`。[安装、启动与智能体配置](./docs/SETUP.md)
- **进入本地测试工作区**：启动后访问 `http://localhost:5185/?workspace=knowledge-demo`（或点击右下角开发者工具 →「进入测试工作区」），与个人数据完全隔离。[进入测试工作区说明](./docs/SETUP.md#进入测试工作区)

### 首次体验路径（3 分钟）

进入测试工作区后，可以先试这三步：

1. **体验学习安排与计时**。从左侧「今日学习 → 学习安排」添加一项任务，勾选「设为目标」并保存。安排练习时可勾选「用作练习参考」。再添加一项较晚时段的安排，回到「今日学习」查看当前安排和下一条待做安排。
2. **体验日志与词条关联**：打开今日日志或历史回顾中的 `2026-10-05`，点开关联的「预制体」词条与 `PickupSpawner.cs` 代码快照，体验多天日志、词条和代码之间的双向跳转，也可在「知识网络」里查看整体关系。
3. **体验检索、备份与多套外观**：点侧栏「检索」用关键词查找样例；点底部「外观」在经典、终端、引力、墨码四种风格与日/夜模式之间边切页边对比；更多体验项见 [测试工作区体验步骤](./docs/TEST_WORKSPACE_ACCEPTANCE.md#验收顺序)。

## 功能演示

### 学习安排与计时

按上午、下午、晚上安排任务和练习。同一时段内按优先级排序，拖拽可将安排移到另一个时段。计时器里可以标记当前安排完成，当前是练习时可以记录实践。暂停计时后可切换上一条或下一条。

![按日学习安排与优先级队列](./docs/assets/study-plan.png)

### 日志与词条关联

日志支持按主题分小节记录与图文混排，正文和关联区均可引用知识词条与代码版本；进入词条可按分类检索、查看正文并回链所有相关学习记录和关联词条。

![知识词条与学习日志双向关联](./docs/assets/knowledge-links.png)

<details>
<summary>查看四种内置外观风格（经典 / 终端 / 引力 / 墨码，均支持日间与夜间）</summary>

<br />

![四种内置外观风格对比](./docs/assets/appearances.png)

</details>

## 反馈与参与

遇到问题或有使用建议，欢迎前往 [GitHub Issues](https://github.com/41Mint/mintry/issues/new/choose) 选择对应模板提交（支持 Bug 反馈与功能/体验建议）。如果想参与开发或提交 PR，可先阅读 [贡献指南](./CONTRIBUTING.md)。

## 文档入口

| 想做什么 | 查看 |
| --- | --- |
| 上手或体验样例 | [使用指南](./docs/USER_GUIDE.md) · [安装与启动](./docs/SETUP.md) · [测试工作区体验步骤](./docs/TEST_WORKSPACE_ACCEPTANCE.md) |
| 看最近改动 | [更新日志](./CHANGELOG.md) |
| 验证某个功能 | [图文日志](./docs/GRAPHIC_NOTES_ACCEPTANCE.md) · [知识词条与网络](./docs/KNOWLEDGE_ACCEPTANCE.md) · [成长记录](./docs/GROWTH_ACCEPTANCE.md) · [项目代码](./docs/PROJECT_CODE_ACCEPTANCE.md) · [学习智能体](./docs/LOG_REVIEW_ACCEPTANCE.md) |
| 继续开发 | [架构设计](./docs/ARCHITECTURE.md) · [开发验证](./docs/SETUP.md#开发验证) · [前端样式与交互约定](./docs/FRONTEND_GUIDE.md) · [工程协作约定](./docs/ENGINEERING_PLAYBOOK.md) · [待办事项](./docs/TODO.md) |

[早期开发资料](./docs/archive)保留了开发日志、功能清单和初版项目指南。

## English Overview

**Mintry** (*min + try*) is a **local-first study workbench** built for game development learners. Plan daily study blocks with a linked Pomodoro timer, write illustrated Markdown study logs, and connect knowledge entries, code snapshots, and hands-on practice records into a browsable personal knowledge network.

- **Try online without installing.** The built-in Unity sample workspace saves changes in your browser. The assistant can search resources and browse practice records. [Online demo](https://41mint.github.io/mintry/)
- **Core features work without an account or API key.** Plan study sessions, use the timer, write logs, explore the knowledge graph, search, and export full JSON backups. For model-powered assistance, run Mintry locally and configure DeepSeek or an OpenAI-compatible Chat Completions service.
- **Run locally (Node.js 24)**:

  ```bash
  npm ci
  npm run dev -- --port 5185 --strictPort --open
  ```

- **Themes**: Four built-in skins (*Classic*, *Terminal*, *Gravity*, *Codex*), each with light and dark modes.

## 许可证

本项目基于 [MIT 许可证](./LICENSE)开源。
