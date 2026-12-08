# 安装、在线样例与验证

## 在线样例

打开在线样例即可体验预填的学习安排、日志、词条和实践。修改保存在当前浏览器的站点数据中，与本机 Mintry 的记录隔离。要重新开始，可从右下角「开发者工具」选择「恢复示例数据」。[打开在线样例](https://41mint.github.io/mintry/)

在线样例的学习智能体可以查找资料和回看实践。需要问答、整理日志、复盘或生成练习建议时，请在本机启动 Mintry 并配置 DeepSeek。[本机 DeepSeek 配置](#配置-deepseek)

## 启动

跟进最新版本试用时，安装 Git 和 Node.js 24，从 GitHub 克隆项目，或下载最新 ZIP 并解压。在项目目录中双击 Windows 的 `start.bat` 或 macOS 的 `start.command`。启动器会检查 `origin/master`、按需安装依赖，并打开本机的 Mintry。使用时保持终端窗口运行。若 macOS 提示确认打开下载的文件，可核对来源后按系统提示操作。[打开 Mintry](http://localhost:5185) · [Apple 的打开说明](https://support.apple.com/en-us/102445)

从 ZIP 启动时，启动器优先沿用解压目录里已有的 `learning-assistant-local` Git 副本及其配置。已有副本可继续使用旧仓库地址 `41Mint/learning-assistant`，新建副本从 `41Mint/mintry` 下载。实际运行路径显示在启动窗口。Windows 使用 `%LOCALAPPDATA%\learning-assistant\test-checkout`，macOS 使用 `~/Library/Application Support/learning-assistant/test-checkout`。以后继续双击解压目录中的启动文件即可。Windows 已验收，macOS 待有试用需求时验证。

从 Git 克隆目录启动时，运行和更新在该目录内进行。在终端中可用 `npm run dev:latest` 运行同样的流程。

更新前先退出旧的开发服务。启动器遇到已跟踪文件的本地修改、分支分叉或网络错误时会提示原因。

### 运行固定版本

从版本发布页下载所需版本的「Source code (zip)」并解压。先退出此前运行的 Mintry 服务，再用 Node.js 24 在解压后的项目目录运行下列命令。首次安装依赖需要联网。命令会打开解压目录中的版本。双击启动文件和 `npm run dev:latest` 会跟进 `master`，适合持续试用最新改动。[版本发布页](https://github.com/41Mint/mintry/releases)

```bash
npm ci
npm run dev -- --port 5185 --strictPort --open
```

开发本地改动时也可在对应项目目录使用这组命令。依赖已安装且锁文件未变化时可直接运行第二条。

个人数据保存在当前浏览器的站点数据中。继续用同一个浏览器访问 `http://localhost:5185` 可沿用原有记录。换设备、浏览器或端口前，可从「数据管理」导出完整备份。依赖、构建产物和浏览器测试输出分别位于 `node_modules/`、`dist/` 和 `test-results/`，由 Git 忽略。

## 配置 DeepSeek

学习安排、日志、词条、代码快照、检索和备份在无需 API Key 的情况下可直接使用。需要学习智能体时再配置 DeepSeek。其请求会按所选操作携带提问及相关资料摘录。[学习智能体使用指南](./USER_GUIDE.md#学习智能体)

1. 在 [DeepSeek 开放平台](https://platform.deepseek.com/api_keys) 创建 API Key，确认账户有可用余额。
2. 在实际运行的项目根目录复制 `.env.example` 为 `.env.local`。如已有 `.env.local`，补充对应字段即可。从 ZIP 启动时，把配置放在运行和更新副本内。

   ```dotenv
   DEEPSEEK_API_KEY=在这里填写本机密钥
   DEEPSEEK_MODEL=deepseek-flash
   ```

   密钥只保存在本机的 `.env.local`，由服务端读取。模型字段可省略，默认使用 `deepseek-flash`。
3. 停止并重启本地服务，打开一篇日志的编辑表单，使用学习智能体试一次整理。更完整的用例见 [学习智能体验收](./LOG_REVIEW_ACCEPTANCE.md#验收用例)。

## 进入测试工作区

启动后可直接打开测试工作区，也可从页面右下角的「开发者工具」选择「进入测试工作区」。这里使用与个人工作区隔离的样例资料。试用修改保存在当前浏览器，从开发者工具选择「恢复示例数据」即可重新开始。[打开测试工作区](http://localhost:5185/?workspace=knowledge-demo) · [试用步骤](./TEST_WORKSPACE_ACCEPTANCE.md#验收顺序)

## 开发验证

```bash
npm run lint
npm run build
npm run test:e2e
```

向 `master` 推送提交，或创建、更新以 `master` 为目标的拉取请求时，GitHub Actions 使用 Windows 和 Node.js 24 执行 `npm ci`、`npm run lint` 和 `npm run build`。[CI 配置](../.github/workflows/ci.yml)

浏览器测试使用独立的 5187 端口和隔离的浏览器数据。Windows 使用本机 Edge，其他平台先执行 `npx playwright install chromium`。可把用例文件作为参数传给 `npm run test:e2e --`，各功能的验收指南列有对应文件。实际学习材料用例可选传入 `DAY1_NOTE`、`UNITY_SCRIPT_SAMPLE` 和 `UNITY_CODE_PERMALINK`，分别指向日志 Markdown、本地 C# 脚本和固定提交链接。

如需演示构建产物，运行 `npm run build` 后执行 `npm run preview -- --port 5185 --strictPort`。

### GitHub Pages 部署与验证

首次部署时，在仓库的 **Settings → Pages → Build and deployment → Source** 选择 **GitHub Actions**。之后推送到 `master` 会构建并验收 `/mintry/` 下的静态样例，验收通过后部署。也可从 **Actions → Deploy Pages** 手动运行 `master` 的工作流。[部署工作流](../.github/workflows/pages.yml)

在本机复现 Pages 的浏览器验收时，先生成静态构建，再运行独立的样例用例。以下为 PowerShell 命令。[浏览器验收用例](../tests/pages-preview.spec.ts)

```powershell
npm run build -- --mode pages
$env:MINTRY_TEST_PAGES = '1'
npm run test:e2e
Remove-Item Env:MINTRY_TEST_PAGES
```

macOS 或 Linux 可用 `MINTRY_TEST_PAGES=1 npm run test:e2e` 运行同一组用例。若要手动浏览这份构建，执行 `npm run preview -- --mode pages --port 5187 --strictPort` 后打开子路径。[本机 Pages 预览](http://localhost:5187/mintry/)
