# AgentMoon · 同月

同一轮月亮下，桌边有人相伴。AgentMoon 是一个开源的游戏风桌面伙伴：Agent 工作时，望舒或星野就在你身边；任务需要你回应时，抬头看一眼就知道。人物、朋友、动物，甚至一盏小灯，都可以成为你的伙伴。

![望舒与星野在同一轮中秋明月下相伴](docs/media/same-moon.webp)

[在线试玩](https://shinewei.github.io/AgentMoon/) · [Windows x64 便携包](https://github.com/shinewei/AgentMoon/releases/latest) · [测试记录](docs/testing.md) · [English quick start](#english-quick-start) · [制作角色](docs/characters.md) · [接入 Agent](docs/integration.md)

## 第一次运行

Windows x64 用户可以在 Releases 下载 ZIP，完整解压后双击 `AgentMoon.exe`。便携包自带运行时，当前版本未签名。

从源码运行需要 **Node.js 22.12 或更高版本**、npm 和图形桌面。推荐 Node.js 24。首次安装时需要联网下载 Electron 和 npm 依赖，日常运行使用本地代码与素材。

```sh
git clone https://github.com/shinewei/AgentMoon.git
cd AgentMoon
npm ci
npm run dev
```

1. 在控制面板选择 **望舒** 或 **星野**。人物出现在独立的透明置顶窗口中。轻点互动，拖动到喜欢的位置；从控制面板或托盘可再次显示隐藏的伙伴。
2. 从控制面板启动图片整理示例。程序在本机新建一份独立的样例收件箱，遇到 `moonrise.png` 重名时停下来等你决定。
3. 选择跳过，原图留在收件箱；选择重命名，第二张图以 `moonrise (2).png` 存入整理目录。控制面板显示任务结果。每次运行都有自己的目录。
4. 桌面运行期间，在项目的第二个终端执行 `npm run example`。查看伙伴如何接收**独立进程**发来的任务状态。

浏览器单独体验可运行 `npm run web`，打开终端显示的网址。在线演示使用模拟文件任务；实际文件整理、置顶桌宠、系统托盘和本机 Agent 接入由桌面版提供。无需模型密钥。

![可交互的月下书房、伙伴选择和任务面板](docs/media/studio.webp)

## 角色与数据

- **望舒**是月夜档案员，**星野**是星图信使，首发均为原创成年虚构人物。两人各有空闲、工作、等待回应、完成、失败和点击互动六套姿态。
- 角色清单声明分类、作者、授权以及各状态的图像。贡献者可以添加人物、动物、幻想生物或万物。具体字段和范例见[角色包指南](docs/characters.md)。
- 本地任务和连接信息默认保存在用户主目录下的 `.agentmoon`。可通过环境变量 `AGENTMOON_DATA_DIR` 自定义目录；CLI 与桌面端应使用同一路径。连接文件含当前会话的本地令牌，请勿分享。

## 开发与测试

| 命令 | 用途 |
| --- | --- |
| `npm run dev` | 检查 TypeScript、构建界面并启动桌面应用 |
| `npm start` | 启动已经构建的桌面应用 |
| `npm run web` | 浏览器开发服务器，支持界面热更新 |
| `npm test` | 角色资源、运行时、任务状态、HTTP 与 CLI 测试 |
| `npx playwright install chromium` | 首次准备浏览器测试所需的 Chromium |
| `npm run test:e2e` | 构建后运行浏览器和真实 Electron 窗口的交互测试 |
| `npm run package` | 在 `release` 下生成当前平台的独立应用目录 |

Linux 自动化环境需提供图形会话，可运行 `xvfb-run -a npm run test:e2e`。Windows 上从打包输出中直接启动 `AgentMoon.exe`，请保留整个应用目录。桌面应用通过本地回环接口接收状态，浏览器预览可以部署到 GitHub Pages 的项目子路径。

## English quick start

AgentMoon is a small desktop companion for people working with AI agents. Its Chinese name, 同月, means *sharing the same moon*. Choose Wangshu, a lunar archivist, or Xingye, a star-chart courier. Each character has six poses and reacts to real task events. The artwork depicts fictional adults.

Install Node.js 22.12+ (24 recommended), clone this project, run `npm ci`, then `npm run dev`. A control panel and a transparent, always-on-top companion open together. Start the sample image task, choose how to handle a duplicate, and inspect the resulting files. With the desktop app open, run `npm run example` in a second terminal to send events from an independent local client. `npm run web` starts the browser-only preview with a simulated task. No model subscription or API key is needed. [Integration guide](docs/integration.md)

## 许可

代码使用 [MIT License](LICENSE)。角色包的授权与署名见[角色包指南](docs/characters.md)及各角色元数据。项目主视觉由 Codex 生图为 AgentMoon 创作，贡献者对其持有的权利按 [CC BY 4.0](https://creativecommons.org/licenses/by/4.0/) 授权；署名 AgentMoon contributors。
