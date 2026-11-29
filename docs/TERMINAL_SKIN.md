# 终端风格

终端风格是叠加在日间、夜间主题之上的外观层。它不改动数据和交互流程，只改变颜色、形状和装饰。经典风格保持原样，两种风格可随时切换对比。

## 意图

- 给学习助手一套更有辨识度的界面，方向参考工业感的游戏界面：硬朗的直角、强调色角标、信号条和等宽数字。
- 只借用设计语言，不复刻任何游戏的布局、图标或素材。
- 不影响已有页面的结构、测试和 Codex 正在维护的功能。

不在本次范围：页面布局重排、新增组件、知识网络画布的节点配色。

## 验收条件

1. 侧栏底部在主题按钮上方提供「切换到终端风格」/「切换到经典风格」。文字和图标显示将要切换到的风格，与主题按钮的约定一致。
2. 风格与明暗主题分别保存。终端风格 × 日间、终端风格 × 夜间各有一套配色，刷新后保留。个人工作区和测试工作区共用此设置。
3. 首次绘制前读取风格，刷新时不闪回经典风格。
4. 经典风格下根节点不带 `data-skin`，原有样式和测试不受影响。
5. 正文、次要文字、强调色文字和按钮文字对背景的对比度不低于 4.5:1。
6. 窄屏（390 px）、悬停展开的侧栏、抽屉导航和弹窗在两种明暗主题下都能正常显示。
7. 系统强制配色时隐藏纯装饰元素。减少动态效果时不加过渡。

## 实现

| 部分 | 位置 |
| --- | --- |
| 风格状态与持久化 | [`useInterfaceSkin`](../src/components/common/useInterfaceSkin.ts)，键 `learning-assistant:skin`，值 `classic` / `terminal` |
| 首次绘制 | [`index.html`](../index.html) 与主题一起读取 |
| 切换入口 | [侧栏导航](../src/components/common/WorkspaceNavigation.tsx) |
| 样式 | [`terminal-skin.css`](../src/styles/terminal-skin.css)，在 `index.css` 之后引入 |

样式分两层：

- **变量层**。在 `:root[data-skin="terminal"][data-theme="light|dark"]` 改写 `--app-*`，组件自动跟随。另有 `--skin-*` 变量：`--skin-on-accent`（强调色上的文字）、`--skin-raised` / `--skin-on-raised`（深色次要按钮）、`--skin-signal`（橙色信号条，只做装饰）、`--skin-font-mono`（等宽数字）。
- **形状层**。所有规则以 `:root[data-skin="terminal"]` 开头，只覆盖外壳、板块、按钮、输入框、分段控件、弹窗和计时器。

## 视觉规则

- **圆角**统一为 `--skin-radius`（2px），主按钮为直角并带右下切角。
- **板块**：左上角强调色角标，右上角橙色信号条，右下角切角；`h2` 左侧有强调色竖条。
- **主按钮**：强调色底、`--skin-on-accent` 文字，切角用渐变绘制，焦点描边不会被裁掉。次要按钮用 `--skin-raised` 深色底。
- **数字**：计时器、打卡数据和顶栏计时状态使用 Fira Code。
- **导航**：当前页用左侧 3px 强调色内描边。

## 维护注意

- 新组件优先使用 `--app-*` 变量和 `.note-button`、`.workspace-button` 等共享类，终端风格会自动适配；只有需要特殊形状时才在 `terminal-skin.css` 补充规则。
- 在强调色上放文字时用 `--skin-on-accent`，不要写死 `white`。夜间终端风格的强调色较亮，白字对比度不足。
- 顶栏 `.app-header` 不能加 `backdrop-filter`、`transform` 或 `filter`。导航固定定位在顶栏内部，这些属性会让顶栏成为参照，导航被压扁。
- 板块用 `::before`、`::after` 画角标。给 `.module-card` 新增伪元素前先检查是否冲突。板块默认 `position: relative`（零优先级）；某个板块在窄屏改回 `static` 时，需要在终端风格里补 `relative`，否则角标会跑到页面左上角。

## 验证记录

- 2026-11-29：`tsc -b` 通过。在开发服务中检查今日学习、成长记录（测试工作区）在 1440 px 与 375 px 下的两种明暗主题。用脚本核对主要颜色对比度：日间最低 5.10（强调色按钮文字），夜间最低 7.19（次要文字）。
- 已在 `tests/navigation.spec.ts` 新增切换、持久化与背景色的用例，尚未运行。
- 未运行：`vite build`、`oxlint`、Playwright。当前开发环境缺少对应平台的原生依赖，需在 Windows 上运行 `npm run build`、`npm run lint` 和 `npx playwright test tests/navigation.spec.ts`。
