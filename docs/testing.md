# 如何验证同月桌宠

## 在本机运行测试

准备 Node.js 22.12 或更高版本（推荐 24）、npm，以及可启动 Electron 的图形环境。在项目根目录运行以下命令。首次安装 Chromium 和 Electron 需要联网。

```sh
npm ci
npx playwright install chromium
npm test
npm run test:e2e
```

`npm test` 使用临时数据目录运行基础测试。`npm run test:e2e` 先检查 TypeScript 并构建应用，再启动本地网页预览、Chromium 和真实 Electron 进程。没有图形桌面的 Linux 可以安装 Xvfb 并运行 `xvfb-run -a npm run test:e2e`。各次提交在 Linux 和 Windows 上的运行结果见 [GitHub Actions](https://github.com/shinewei/AgentMoon/actions)。

## 自动检查的范围

| 场景 | 检查内容 |
| --- | --- |
| 角色素材与换装 | 在桌面窗口从原生换装菜单逐一选择望舒和星野的 01–10 号服装，检查 20 种搭配的六张状态立绘。在减少动态效果模式下读取人物画布，不包含上方的文字，比较待机、工作、等待、完成、失败、轻点六种姿态。网页测试另检查所选 WebP 的请求路径。两位角色首次出现时都穿 01。 |
| 网页试玩 | 从项目子路径打开手机宽度的预览，右键切换人物、刷新恢复选择、轻点互动，用菜单预览任务姿态。检查人物图片确实绘制到画布、边角透明，Windows 下载链接指向项目发布页。 |
| 桌面窗口 | 正常启动后只有一个桌宠窗口。检查窗口隔离、画布与外围背景透明和两位人物的实际绘制。在 Windows 和 macOS 上另检查系统报告的置顶属性。 |
| 图片整理 | 通过桌宠的原生菜单启动两次独立的整理任务，分别跳过重名和保留两份。根据真实文件路径检查收件箱、整理目录和图片字节，确认已有图片保留。 |
| Agent 接入与动作 | 独立 CLI 进程发送工作、等待、恢复和失败事件，并在等待时发送 `animate pet`。检查画布随时间变化，互动结束后回到同一等待任务，且任务 ID 与来源正确。 |
| 故障与边界 | 覆盖文件缺失、重命名再次碰撞、任务占用、重复决定、无效事件、接口鉴权、渲染进程 IPC 来源和协议资源路径，检查退出后回收连接记录。 |
| 退出与恢复 | 为两位角色分别选 06 和 08，退出并用同一数据目录重启，检查当前角色与两套服装。隐藏后再次启动同一程序，检查原窗口恢复显示。 |

桌面端到端测试在原生菜单弹出时取得菜单对象，调用相应菜单项绑定的处理函数。若要核对操作系统实际显示的菜单、透明合成和置顶效果，可以按下面的步骤用便携包复核。

## 用实际 Windows 便携包运行测试

在 Windows PowerShell 里完成 `npm ci` 和 Chromium 安装后，运行以下命令。测试会启动发布目录里的 EXE、确认它从 `resources/app.asar` 加载，并为本次运行单独创建数据目录。Windows CI 也从这个入口测试后再上传便携包。

```powershell
npm run package
$env:AGENTMOON_PACKAGED_EXE = (Resolve-Path 'release/AgentMoon-win32-x64/AgentMoon.exe').Path
node --test tests/e2e/*.mjs
```

## Windows 便携包手动复核

1. 完整解压 ZIP，在普通应用窗口前启动 `AgentMoon.exe`。移动另一个应用到人物后方，确认能透过发丝、衣袖和四角看到它。点击人物旁的透明区域，确认下方应用能接收点击。
2. 右键人物，在望舒与星野之间切换。轻点和拖动人物，隐藏后从托盘恢复，退出后重启，检查选择和位置。
3. 运行两次图片整理示例，分别选择保留两份和跳过。查看本次数据目录 `demo-runs/` 下的对应子目录，核对 `Inbox/` 和 `Organized/PNG/` 中的图片。
4. 保持桌宠运行，在源码目录的另一终端执行 `npm run example`，核对桌宠姿态以及终端输出的 JSON 清单路径。若使用 `AGENTMOON_DATA_DIR`，请让两个进程使用同一路径。[接入说明](integration.md)
