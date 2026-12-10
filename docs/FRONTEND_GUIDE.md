# 前端样式与交互约定

页面和浮层沿用应用的明暗主题。颜色、边框和交互动效从 `--app-*` 变量取值。通用输入框和操作按钮使用 `.workspace-input` 与 `.workspace-button`。输入和按钮并排时，对齐控件底边，由同一处定义控件高度，并在窄屏检查长文本和禁用状态。[全局样式](../src/index.css)

## 界面外观与风格

### 四种风格与明暗切换

应用支持 **经典（`classic`）**、**终端（`terminal`）**、**引力（`gravity`）**、**墨码（`codex`）** 四种界面风格，每种风格均提供日间与夜间两套配色：

- **经典（默认）**：根节点不设 `data-skin`，由 [全局样式](../src/index.css) 定义基准明暗配色、圆角与视觉层级。
- **终端（`data-skin="terminal"`）**：工业感硬朗界面，使用小圆角（`--skin-radius: 2px`）、板块角标、橙色信号条（仅装饰）与等宽计时数字。
- **引力（`data-skin="gravity"`）**：柔和色彩层级与大圆角浮卡、药丸胶囊导航及按钮、Google Blue 强调色，仅在外观预览卡与智能体悬浮按钮处保留克制微光。
- **墨码（`data-skin="codex"`）**：纯黑白灰无彩色层级、发丝细边框与利落圆角，强调色按钮高对比反白（日间墨黑底白字、夜间柔白底墨字），计时器、统计数字、日期输入与编号刻度使用等宽字体。

首次打开默认「跟随系统 + 经典」。桌面侧栏与窄屏抽屉底部共用同一个「外观」入口（避开参考路径中的「主题」概念），点击在侧栏旁打开可滚动的二级外观面板：面板顶部提供太阳/月亮明暗快切图标，下方提供「跟随系统 / 日间 / 夜间」明暗模式单选组，风格列表只展示当前明暗模式对应的四张预览卡（例如日间模式下展示经典日间、终端日间、引力日间、墨码日间）。桌面宽屏（`≥ 1120px`）下，面板推开主内容区及全屏编辑浮层而不遮挡页面，且切换功能页时保持打开，方便跨页对比；较窄窗口与手机端自动退化为覆盖面板。明暗模式组支持左右方向键切换焦点，风格列表支持上下方向键与 Home/End，Esc 关闭并将焦点还给触发按钮。

外观设置由 [主题状态](../src/components/common/useAppTheme.ts) 统一管理，并在 [index.html](../index.html) 首次绘制前写入根节点的 `data-theme`（`light` / `dark`）与 `data-skin`（经典风格省略）防止闪屏，持久化键与旧配置兼容约定见 [架构说明](./ARCHITECTURE.md)。

### 共享样式与各风格专属样式的边界

样式按「全局共享 → 模块专属 → 风格覆写」三层组织，引入顺序由 [应用入口](../src/main.tsx) 保证：

- **全局共享样式（[src/index.css](../src/index.css)）**：定义基准明暗变量（`--app-*`）、应用壳与导航布局、通用控件（`.workspace-input`、`.workspace-button`、`.note-button`、`.workspace-dialog`、`.workspace-editor-overlay` / `.workspace-editor-sheet` 等）、聚焦与键盘反馈、滚动条以及全局动效变量（`--app-motion-duration`、`--app-motion-ease`）。
- **模块专属样式（[学习安排](../src/styles/study-plan.css)、[日志小节](../src/styles/log-sections.css)、[日期选择器](../src/styles/date-picker.css)）**：按功能模块维护自身布局、交互状态和模块语义色（如学习安排的高/中/低优先级标签）。基础底色、文字、边框与圆角优先读取 `--app-*` 和 `--skin-radius`，不写死某一风格的固定色值。
- **风格专属样式（[终端](../src/styles/terminal-skin.css)、[引力](../src/styles/gravity-skin.css)、[墨码](../src/styles/codex-skin.css)）**：在 `index.css` 之后加载，只调整配色、圆角、阴影、字体气质和装饰细节，不改动页面结构、数据流或交互逻辑。所有规则必须以 `:root[data-skin="<id>"]` 为前缀，先在 `:root[data-skin="<id>"][data-theme="light|dark"]` 覆写 `--app-*` 与 `--skin-*` 变量，再按需补充少量容器或控件外观，互不干扰。

跨风格开发与维护约定：

- 新组件和模块样式优先复用 `--app-*` 变量与共享类名；在强调色背景上放文字时一律使用 `var(--skin-on-accent, #ffffff)`，不可写死白色（夜间终端、引力与墨码的强调色均为浅色）。
- 带圆角的折叠容器（如词条分类目录、可参考的主题、关联资料列表）加 `overflow: hidden`，防止内部悬停底色或边框溢出圆角。
- 顶栏 `.app-header` 不能加 `backdrop-filter`、`transform` 或 `filter`，否则固定定位的侧栏参照失效。
- 终端风格的装饰约束：切角仅用于无边框实底按钮，覆写悬停底色时须同时配对文字颜色；顶栏橙色信号条绘制在内侧底边，避免被固定侧栏遮挡；`.module-card` 通过 `::before` / `::after` 绘制角标，窄屏改回 `static` 时须在 `terminal-skin.css` 补回 `position: relative`。
- 新增风格时，须同步注册到 [主题状态](../src/components/common/useAppTheme.ts)、[index.html](../index.html) 首次绘制脚本、[应用入口](../src/main.tsx) 与对应的 `src/styles/<skin>-skin.css`。验收时在同一页面往返切换四种风格与明暗模式，检查文字对比度、边框、输入框、下拉框、滚动条与刷新持久化。[侧栏导航](../src/components/common/WorkspaceNavigation.tsx)

## 滚动条

页面、编辑框和选项列表里的滚动区域沿用全局细滚动条、透明轨道和 `--app-scrollbar-thumb`。四种风格在各自的明暗变量块中按自身色调覆写 `--app-scrollbar-thumb`（经典偏冷灰蓝、终端偏工业青灰、引力偏云蓝浅灰、墨码偏极简中性灰）。长选项列表在弹层内滚动。系统强制配色时沿用系统滚动条。[全局样式](../src/index.css)

## 聚焦与键盘操作

文本框、下拉框和多行输入聚焦时用主题强调色边框和浅色光晕。标签要与控件关联。词条列表、知识网络目录及智能体建议卡片在悬停或键盘聚焦时用主题强调色标出标题。[全局样式](../src/index.css)

- **独立筛选按钮、工具栏图标和描边操作链接**。悬停及 `:focus-visible` 使用内侧细描边，保留控件原有底色和文字颜色。用原生下拉打开卡组时，触发控件的悬停、聚焦与展开状态也使用细描边。选中状态用固定底色表示，禁用按钮沿用禁用样式。
- **连在一起的文字切换入口**。Markdown 源码和预览、实践记录和想尝试、回收站分类共用 `SegmentedControl`。选中底色在组内平滑移动，Tab 焦点用文字下划线提示。路由入口使用链接和 `aria-current`，同页模式用按钮和 `aria-pressed`。减少动态效果时立即更新选中位置。[分段控件](../src/components/common/SegmentedControl.tsx)
- **原位辅助按钮**。导入 Markdown、选择任务等 `.workspace-button` 用底色和文字颜色反馈悬停及键盘聚焦，保留静态边框。系统强制配色下使用可见的焦点轮廓。
- **实底主次按钮**。`.note-button` 保留操作层级的实底配色，键盘聚焦时用高对比细描边。
- **详情操作行**。日志、词条和代码版本的主按钮、描边操作链接及同栏辅助/删除按钮共用 `--app-detail-action-height`，按行居中，窄屏允许换行。日志的「写日志」与「添加小节」按当天状态切换。只有一节时在顶部显示「编辑」，多节时在每个标题旁常驻带可访问名称的铅笔。空白日期直接显示「导入 Markdown」，已有内容时从当天的「⋯」进入。小节标题行支持右键，触屏和键盘可直接使用行内操作。

分别检查悬停、Tab 聚焦、选中与禁用状态，并在有裁切的区域检查焦点提示是否完整。[全局样式](../src/index.css)

日志标签支持双击原位编辑，触屏轻点或键盘激活也可进入。Enter 保存，Esc 或点开其他区域取消，保存或按 Esc 后焦点回到标签。[日志标签](../src/components/StudyLog/LogMetadataField.tsx)

## 展开与收起

普通折叠区可用 `details` 和 `summary`，沿用全局双向过渡。添加、编辑任务和项目代码等原位表单复用 `InlineReveal`，用 `aria-expanded` 表示状态。收起时立即让内部控件退出键盘焦点顺序，并把焦点交还触发按钮，过渡结束后卸载表单。时长和缓动使用 `--app-motion-duration` 与 `--app-motion-ease`。系统开启减少动态效果时，时长为零。实践记录/练习、知识词条及今日/历史日志编辑页共用覆盖原页面的模糊浮层（`.workspace-editor-overlay` / `.workspace-editor-sheet`），与 `.workspace-dialog` 统一背板模糊和淡入动效，保留背景上下文且允许继续切换侧栏和打开智能体。[通用展开组件](../src/components/common/InlineReveal.tsx) · [全局样式](../src/index.css)

今日和历史日志的「选择任务」在关联列表下原位展开。多选列表沿用关键词筛选。新建时可搜索所属主题，提交后同时保存新任务与当前勾选的关联。保存失败保留输入，取消或收起丢弃本次未保存的更改。[日志任务关联](../src/components/StudyLog/LogTaskLinks.tsx)

成长记录的卡组封面、「卡组」下拉和检索共用卡组弹窗。看板上等高的「卡组」下拉和「新建卡组」排在领域筛选之后。组内卡片详情用带组名的返回链接，组内筛选和建卡收在「组内操作」。只有同时展示两种状态时才显示「实践记录」与「想尝试」分组标题。[卡组弹窗](../src/components/Growth/GrowthFolder.tsx)

成长记录的卡片和卡组封面在同一网格内保持等高。卡面标题一行，说明每段最多两行，超出部分用省略号。封面显示组内总张数，与打开后可查看的卡片一致。窄屏随网格宽度重新排版。[卡片网格](../src/components/Growth/GrowthCardGrid.tsx)

并排的次要操作需要横向展开时，将触发按钮放在这一组操作的末尾，展开面板与按钮等高对齐。组内「添加练习」的横向面板以边框划分，悬停展开，移开后收起。点击、轻点和键盘激活可打开同一组选项，空间不足时向下显示。Esc 先关闭选项，焦点回到触发按钮。动效沿用主题设置。[添加练习控件](../src/components/Growth/GrowthExerciseActions.tsx)

智能体工具将生成、采用和确认直接放在操作行。主要操作沿用 `.note-button`，同一行的返回、停止和重新生成沿用 `.note-button.secondary`。已有可用结果时，把使用结果放在前面。操作行复用 `.code-actions` 和统一的按钮高度，窄屏可换行，快捷提示沿用聊天输入区的横向布局。

折叠入口用实际操作命名。日志整理在有草稿可编辑或勾选时显示「管理建议」，默认收起，展开后可编辑卡片字段、选择并保存建议。生成和返回日志在折叠区外。

智能体的初始引导和能力问答共用带简短说明的整行卡片，激活卡片即进入对应工具或编辑表单。[智能体引导](../src/components/Assistant/AssistantGuide.tsx)

资料问答使用当前筛选时，主按钮显示「按结果回答」，回复带上提交时的筛选和引用数量。「复盘」用 `InlineReveal` 在对应实践结果下方展开。再次点按钮或在该结果内按 Esc 可收起，焦点回到原位。[查找资料](../src/components/Assistant/AssistantSearch.tsx)

## 下拉列表与关键词筛选

- **固定选项**用原生 `select`。支持 `::picker(select)` 的浏览器用全局主题装饰列表，保留原生键盘和选择行为。其余浏览器与系统强制配色模式使用原生下拉面板。[Chrome 开发文档](https://developer.chrome.com/docs/modern-web-guidance/guides/forms/branded-select-styling)
- **可筛选或可新增的选项**用 `SearchableSelect`，例如词条分类筛选和参考主题领域。打开候选时可逐条浏览，输入后即时筛选。支持鼠标选择、方向键移动、Enter 确认和 Esc 关闭。固定候选的筛选文字和已选项分开保存。自填模式适合需要新增分类或领域的表单。
- **浮层样式**。面板靠近触发控件展开。关键词筛选列表与控件同宽，紧凑的固定选项菜单可以按文字宽度加宽，空间不足时调整展开方向。用视口约束菜单尺寸，给长名称留出换行空间和选中标记位置。浮层使用主题表面、圆角、限高和细滚动条。Esc 优先关闭最内层浮层。验收覆盖明暗主题、窄屏、弹窗和全屏画布。
- **文字筛选**。实时搜索和筛选输入设 `autoComplete="off"`。应用需要展示候选时使用同一套带定位和键盘操作的列表。
- **多选资料**用 `ReferenceChoices`。筛选只影响当前显示的选项，其他已勾选的选项继续保留。
- **卡片领域**复用 `GrowthDomainFields`。常用领域用复选框，自定义领域用文本框。Enter 或「添加」将名称加入当前选择，直接保存也会录入已填写的领域。长名称可以换行，领域筛选和卡组封面同步使用保存后的名称。[卡片领域](../src/components/Growth/GrowthDomainFields.tsx)
- 复用 `searchWords` 和 `matchesWords`。空格分隔的词须全部匹配，可分布在不同搜索字段。日志可按日期、标题、标签、知识点或正文筛选。测试时覆盖空输入、无匹配、键盘确认以及选择后执行操作。

[单选组件](../src/components/common/SearchableSelect.tsx) · [多选组件](../src/components/common/ReferenceChoices.tsx) · [检索规则](../src/utils/resourceSearch.ts)

## Markdown 编辑与代码显示

日志和词条共用 `MarkdownFields`。仅显示图标的工具按钮提供可访问名称和悬停提示。格式按钮应用到当前选区或光标所在行，预览时为禁用状态。插入引用后回到源码和插入位置。格式操作在浏览器支持时进入原生撤销栈。[Markdown 编辑组件](../src/components/common/MarkdownFields.tsx) · [浏览器编辑历史](https://developer.mozilla.org/en-US/docs/Web/API/Document/execCommand)

今日和历史日志、词条详情和知识网络中的词条编辑器共用「插入」面板，可从源码工具栏「＋」或编辑区右键打开（词条编辑的「引用学习日志」也在同一面板内完成）。面板紧邻图标或右键位置，靠近视口边缘时调整位置和高度。在原面板内切换插入选项和搜索，候选复用 `SearchableSelect` 的行内列表。选中文字用作初始关键词，Esc 恢复原选区和编辑焦点。Shift 加右键可打开浏览器菜单。正文词条引用继承正文颜色并用虚线下划线标识，仍可通过 Tab 聚焦和激活。关联区单独管理资料关联。[插入选项](../src/components/common/MarkdownInsertOptions.tsx)

本地图片和表格在同一面板完成选择与插入，分隔线直接插入。三者在光标或选区末尾生成独立的 Markdown 块。图片选择支持多选，先进入当前草稿，随后随正文保存。表格选择正文行数和列数，插入后选中第一个表头，方便直接填写。

「查看示例文本」图标放在「源码 / 预览」旁，右键正文也可进入。示例沿用当前编辑区与视图切换，独立显示只读示例。工具栏图标和右键菜单均可返回，恢复草稿的原视图、光标、滚动位置和撤销历史。

H2 位于格式工具末尾。空白足够时，鼠标悬停或 Tab 聚焦可向右展开其他标题级别，鼠标移出整组后收起。桌面可直接点 H2 应用二级标题。触屏点按展开，空间不足时在原工具栏内选择 H1～H6。键盘焦点在标题组内时，Esc 收起并将焦点交还给 H2。选择级别会应用到光标所在行或选中的行，重复选择同一级别可恢复正文。横向展开沿用全局动效设置。[Markdown 工具栏](../src/components/common/MarkdownToolbar.tsx)

「源码」和「预览」在同一编辑区切换，各自记住滚动位置，源码保留选区。预览图按比例限宽限高，普通图片可点击查看原图。编辑区域右下角的拖动手柄与滚动条分开，支持鼠标和触屏拖动、方向键调整以及 Enter 恢复默认高度。两种模式共用高度，宽度跟随页面布局。验收时检查长文、截图、模式切换和窄屏。[Markdown 编辑组件](../src/components/common/MarkdownFields.tsx)

源码的高亮层跟随原生文本框的字体、换行、滚动和尺寸。Markdown 语法按原文位置配色，带语言标记的代码块沿用现有高亮。输入法组字、系统强制配色和超长文档使用原生文本显示。预览与阅读中的行内代码沿用正文文字颜色，配以中性色背景与细边框，两种主题使用各自的颜色变量。[源码高亮](../src/components/common/MarkdownSourceHighlight.tsx)

词条引用和代码引用共用轻量的预览浮层。鼠标悬停或 Tab 聚焦时打开，Esc 收起，激活原链接查看详情。词条预览展示标题、分类和正文摘录。浮层使用应用的主题表面，贴近链接并避开视口边缘。[引用预览](../src/components/common/CitationPreviewLink.tsx)

Markdown 代码块、项目快照与代码引用预览共用语法高亮、行号和定位颜色变量。日间在原有色相内调整明度，让语法颜色和普通正文更容易区分。夜间使用基于 [One Monokai](https://github.com/azemoh/vscode-one-monokai) 的配色。两种主题共用本地打包的 [Fira Code](https://github.com/tonsky/FiraCode) 字体。验收时切换明暗主题，检查 Markdown 源码、代码片段、行号与引用范围。[全局样式](../src/index.css)

C# 在各处共用扩充后的 Highlight.js 语法规则。规则按片段内的写法区分命名空间、类型、属性、成员访问和成员方法调用。未匹配的写法由原有语法规则处理。新增标记沿用主题中现有的颜色。[高亮配置](../src/utils/codeHighlight.ts)
