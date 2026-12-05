# AgentMoon · 同月

同月是一个陪你看 Agent 工作的透明桌宠。望舒或星野会待在桌面一角，随任务切换姿态。看到伙伴停下来等你，就可以回到正在使用的 Agent 处理请求。

![同月桌宠望舒与星野](docs/media/companions.webp)

[下载 Windows x64 便携版](https://github.com/shinewei/AgentMoon/releases/latest) · [网页试玩](https://shinewei.github.io/AgentMoon/) · [查看两位伙伴的六种姿态](public/characters/pose-sheet.png)

## 把伙伴放到桌面上

1. 从发布页下载 Windows x64 ZIP，完整解压后双击 `AgentMoon.exe`。便携包自带运行时，当前提供未签名版本。
2. 伙伴会出现在桌面右下角，浮在其他窗口上方。轻点人物可以互动，按住人物拖动可以换位置。下次启动会恢复上次的位置。
3. 右键点击人物或打开系统托盘菜单，可以在观月台司历**望舒**和星图信使**星野**之间切换。隐藏后，可从托盘重新显示伙伴。

## 先试一次文件整理

右键伙伴，启动图片整理示例。桌面版会在自己的数据目录下创建一份独立的样例收件箱，整理第一张图后，碰到两张同名的 `moonrise.png` 就停下来等你。打开右键菜单作出选择。

| 你的选择 | 文件的去向 |
| --- | --- |
| 保留两份 | 已有的 `moonrise.png` 保持原样，来图以 `moonrise (2).png` 存入 `Organized/PNG/`。 |
| 跳过 | 已有图片保持原样，来图留在本次运行的 `Inbox/`。 |

每次示例的文件都保存在 `~/.agentmoon/demo-runs/` 下的新目录中。网页试玩时，右键人物即可换人或预览各个任务状态。触屏上可以轻点「右键切换角色」打开菜单。要体验实际文件整理，可通过页面上的 Windows 下载链接获取桌面版。

## 接入自己的 Agent

保持桌宠运行，在项目目录的另一终端执行 `npm run example`。独立的 Node.js 进程会为三张样例图片计算 SHA-256，将清单写入数据目录并向桌宠报告进度。无需模型密钥。

也可以用 CLI 发送自己的任务。每次选一个新的任务 ID，从 `working` 开始，以 `completed` 或 `failed` 结束。外部任务停在 `waiting` 时，在发起任务的 Agent 中作出决定。

```sh
npm run agent -- event translation-001 working "正在翻译文稿"
npm run agent -- event translation-001 waiting "请确认两个术语的译法"
npm run agent -- event translation-001 working "正在保存译稿"
npm run agent -- event translation-001 completed "译稿已保存"
```

默认数据目录是用户主目录下的 `.agentmoon`。如设置 `AGENTMOON_DATA_DIR`，桌宠和 CLI 需使用同一路径。`connection.json` 含本次会话的本地访问令牌，请妥善保管。[本地 HTTP 接口与事件格式](docs/integration.md)

## 从源码运行

准备 Node.js 22.12 或更高版本（推荐 24）、npm 和图形桌面。首次安装需要联网下载依赖和 Electron。

```sh
git clone https://github.com/shinewei/AgentMoon.git
cd AgentMoon
npm ci
npm run dev
```

| 命令 | 用途 |
| --- | --- |
| `npm run dev` | 检查 TypeScript，构建并启动桌宠 |
| `npm start` | 启动已构建的桌宠 |
| `npm run web` | 在浏览器中预览桌宠，打开终端输出的网址 |
| `npm test` | 检查角色资源、任务运行时、本机接口与 CLI |
| `npm run test:e2e` | 构建应用并检查网页和真实 Electron 窗口中的交互 |
| `npm run package` | 在 `release/` 生成当前平台的独立应用目录 |

[制作自己的角色](docs/characters.md) · [测试准备与验证范围](docs/testing.md)

## English quick start

AgentMoon is a transparent, always-on-top desktop pet that follows your agent’s task state. Extract the Windows x64 ZIP and run `AgentMoon.exe`. Click the character to interact, drag to move, or right-click to choose Wangshu or Xingye and try the image organizer. The tray menu can bring a hidden pet back. To run from source, install Node.js 22.12+, run `npm ci`, then `npm run dev`. With the pet running, `npm run example` sends real progress events from another process. [Agent integration guide](docs/integration.md)

## 许可

代码采用 MIT 许可证。望舒、星野的 PNG 立绘及头像由 Codex 为项目生成，贡献者对其持有的权利按 CC BY 4.0 授权，署名 AgentMoon contributors。[代码许可](LICENSE) · [角色素材许可](public/characters/LICENSE.txt)
