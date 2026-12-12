# 安装、在线样例与验证

## 在线样例

打开在线样例即可体验预填的学习安排、日志、词条和实践。修改保存在当前浏览器的站点数据中，与本机 Mintry 的记录隔离。要重新开始，可从右下角「开发者工具」选择「恢复示例数据」。[打开在线样例](https://41mint.github.io/mintry/)

在线样例的学习智能体可以查找资料和回看实践。需要问答、整理日志、复盘或生成练习建议时，请在本机启动 Mintry 并配置模型服务。[本机智能体配置](#配置学习智能体)

## 启动

### 运行固定版本

首次本机试用推荐运行已发布的固定版本。从 [版本发布页](https://github.com/41Mint/mintry/releases) 下载所需版本的「Source code (zip)」并解压；先退出此前运行的 Mintry 服务，再用 Node.js 24 在解压后的项目目录运行下列命令。首次安装依赖需要联网，运行后会打开本机的 [Mintry](http://localhost:5185)。

```bash
npm ci
npm run dev -- --port 5185 --strictPort --open
```

开发本地改动时也可在对应项目目录使用这组命令。依赖已安装且锁文件未变化时可直接运行第二条。

### 跟进 master（开发试用）

如果需要持续跟进 `master` 最新改动进行开发试用，安装 Git 和 Node.js 24 后，从 GitHub 克隆项目或下载源码 ZIP 并解压，在项目目录中双击 Windows 的 `start.bat` 或 macOS 的 `start.command`。启动器会检查 `origin/master`、按需安装依赖，并打开本机的 [Mintry](http://localhost:5185)。使用时保持终端窗口运行。若 macOS 提示确认打开下载的文件，可核对来源后按系统提示操作。[Apple 的打开说明](https://support.apple.com/en-us/102445)

从 ZIP 启动时，启动器优先沿用解压目录里已有的 `learning-assistant-local` Git 副本及其配置。已有副本可继续使用旧仓库地址 `41Mint/learning-assistant`，新建副本从 `41Mint/mintry` 下载。实际运行路径显示在启动窗口。Windows 使用 `%LOCALAPPDATA%\learning-assistant\test-checkout`，macOS 使用 `~/Library/Application Support/learning-assistant/test-checkout`。以后继续双击解压目录中的启动文件即可。Windows 已验收，macOS 待有试用需求时验证。

从 Git 克隆目录启动时，运行和更新在该目录内进行。在终端中可用 `npm run dev:latest` 运行同样的流程。更新前先退出旧的开发服务；启动器遇到已跟踪文件的本地修改、分支分叉或网络错误时会提示原因。

个人数据保存在当前浏览器的站点数据中。继续用同一个浏览器访问 `http://localhost:5185` 可沿用原有记录。换设备、浏览器或端口前，可从「数据管理」导出完整备份。依赖、构建产物和浏览器测试输出分别位于 `node_modules/`、`dist/` 和 `test-results/`，由 Git 忽略。

## 配置学习智能体

学习安排、日志、词条、代码快照、检索和备份可直接使用。学习智能体的模型功能可接入 DeepSeek 或提供 OpenAI 兼容 Chat Completions 的服务。[学习智能体使用指南](./USER_GUIDE.md#学习智能体)

1. 在实际运行的项目根目录复制 `.env.example` 为 `.env.local`，已有配置文件时直接编辑。从 ZIP 双击启动时，以终端显示的运行副本目录为准。
2. 按下方所选服务填写配置。密钥由本机服务端从环境配置读取，请保存在本机的 `.env.local`。
3. 保存后停止并重启 Mintry。在测试工作区打开学习智能体，先发送一个普通问题，再打开样例日志试一次「生成整理建议」。[学习智能体验收](./LOG_REVIEW_ACCEPTANCE.md#验收用例)

### 配置 DeepSeek

在 DeepSeek 开放平台创建 API Key 并确认账户有可用余额。已有 `DEEPSEEK_API_KEY` 时默认沿用，`DEEPSEEK_MODEL` 可省略，默认使用 `deepseek-flash`。[DeepSeek API Key](https://platform.deepseek.com/api_keys)

```dotenv
ASSISTANT_PROVIDER=deepseek
DEEPSEEK_API_KEY=在这里填写本机密钥
DEEPSEEK_MODEL=deepseek-flash
```

### 配置 OpenAI 兼容服务

将 API 基础地址和模型 ID 换成你所用服务提供的值。下面以 OpenAI 的 API 地址为例。免鉴权服务的 `ASSISTANT_API_KEY` 可留空。

```dotenv
ASSISTANT_PROVIDER=openai-compatible
ASSISTANT_BASE_URL=https://api.openai.com/v1
ASSISTANT_MODEL=在这里填写模型ID
ASSISTANT_API_KEY=在这里填写本机密钥
```

地址应带上服务要求的路径前缀，例如 `/v1`。Mintry 会在基础地址后加上 `/chat/completions`，也接受完整的 Chat Completions 地址。远程服务使用 HTTPS，本机服务可用 `localhost`、`127.0.0.1` 或 `[::1]` 的 HTTP 地址。服务需支持非流式文本回复，整理、复盘和推荐等功能还需要模型按提示返回 JSON。[Chat Completions 接口](https://developers.openai.com/api/reference/resources/chat/subresources/completions/methods/create)

如果要切回已有 DeepSeek 配置，将 `ASSISTANT_PROVIDER` 改为 `deepseek` 后重启 Mintry。

暂时无法建立连接时，Mintry 会在确认请求尚未发出的情况下对部分网络故障重试一次。如果仍然失败，反馈当时的操作和提示里的网络错误码即可。

## 数据与联网

- **本地存储与服务边界**：学习日志、词条、安排、代码快照与本地导入/粘贴的图片均保存在当前浏览器的 LocalStorage 与 IndexedDB 中，不会自动上传到任何远端服务器。本机启动的 Vite 服务默认绑定在 `localhost`（`http://localhost:5185`），仅限本机访问。
- **安装与更新联网**：运行 `npm ci` 安装依赖时会访问 npm 源；使用双击启动脚本或 `npm run dev:latest` 跟进 `master` 时会访问 GitHub 同步代码。依赖就绪后，本地核心功能可在离线环境下继续使用。
- **AI 请求（按需触发）**。主动发起问答、日志整理、实践复盘或练习建议时，本机服务端向所配置的模型服务发送该操作需要的提问和相关资料摘录。密钥由本机服务端持有。在线样例中的智能体只执行浏览器内的资料检索和实践查看。
- **外部链接与外链图片**：日志或词条中手动填写的外链图片 URL，以及项目代码中保存的 GitHub 固定链接，仅在页面加载该外链图片或你主动点击链接时由浏览器直接访问目标站点。

## 进入测试工作区

启动后可直接打开测试工作区，也可从页面右下角的「开发者工具」选择「进入测试工作区」。这里使用与个人工作区隔离的样例资料。试用修改保存在当前浏览器，从开发者工具选择「恢复示例数据」即可重新开始。[打开测试工作区](http://localhost:5185/?workspace=knowledge-demo) · [试用步骤](./TEST_WORKSPACE_ACCEPTANCE.md#验收顺序)

## 开发验证

```bash
npm run lint
npm run build
npm run test:e2e
```

向 `master` 推送提交，或创建、更新以 `master` 为目标的拉取请求时，GitHub Actions 使用 Windows 和 Node.js 24 安装依赖并运行 **Lint and build**。拉取请求还会运行 **Browser regression**，命令为 `npm run test:e2e -- --grep "@pr"`。[CI 配置](../.github/workflows/ci.yml)

浏览器测试默认使用独立的 `5187` 端口和隔离的浏览器数据。多棵工作树同时验收时，可在另一终端为测试进程设置 `MINTRY_TEST_PORT`（PowerShell 中执行 `$env:MINTRY_TEST_PORT = '5188'`）。开发预览和自动化测试的[端口分工](./ENGINEERING_PLAYBOOK.md#协作约定)彼此独立。

Windows 使用本机 Edge，其他平台先执行 `npx playwright install chromium`。可把用例文件作为参数传给 `npm run test:e2e --`，各功能的验收指南列有对应文件。实际学习材料用例可选传入 `DAY1_NOTE`、`UNITY_SCRIPT_SAMPLE` 和 `UNITY_CODE_PERMALINK`，分别指向日志 Markdown、本地 C# 脚本和固定提交链接。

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
