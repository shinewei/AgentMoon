# 同月 · 桌面伙伴

[English](README.md) · 简体中文

同月是一个住在 Windows 桌角的小伙伴。选个喜欢的角色，把它拖到屏幕上顺眼的位置。你忙你的，想打个招呼时，点一点它，它就会用动作回应你。

「同月」的名字来自中秋。哪怕和家人相隔千里，抬头也能看见同一轮月亮。这个项目想把那份陪伴带到桌面上。

![默认皮肤「星帆月汐」中的星野和望舒](docs/media/star-sail.webp)

[下载 Windows x64 便携版](https://github.com/shinewei/AgentMoon/releases/latest) · [在浏览器里试试](https://shinewei.github.io/AgentMoon/)

## 让伙伴住进桌角

1. 从发布页下载 Windows x64 ZIP，完整解压后运行 `AgentMoon.exe`。便携版自带运行环境，目前提供未签名版本。
2. 角色直接浮在其他窗口上方，背景透明。按住角色就能拖动，下次打开时它会回到上次的位置。
3. 右键点击角色或打开系统托盘菜单，在星野和望舒之间切换。也可以暂时隐藏伙伴，再从托盘唤回它。
4. 在服装菜单中挑选皮肤。两个角色都从 **01「星帆月汐」** 开始，各有十套衣服。每个人会记住自己的选择。网页试玩也可以换装和预览任务状态。

[查看 01–05 号服装](docs/media/wardrobe-01-05.webp) · [查看 06–10 号服装](docs/media/wardrobe-06-10.webp)

## 从人物动作看进度

每套衣服都有六张姿态立绘。待机时，星野和望舒都放松肩膀，双手自然垂在身侧。工作时俯身在本子上写字，等待时抬手眺望，完成时举手庆祝，失败时垂下肩膀。轻点角色会触发短暂的互动，随后回到当前任务姿态。开启系统的「减少动态效果」后，仍然能从人物姿势看出状态。

![01 星帆月汐的星野与望舒，依次展示待机、工作、等待、完成、失败和轻点互动](docs/media/outfit-01-poses.webp)

## 让伙伴帮一点忙

右键角色，试试内置的图片整理示例。它会整理一份样例收件箱，遇到同名图片时停下来。选择「保留两份」，新来的图片会以 `moonrise (2).png` 保存；选择「跳过」，它会留在收件箱里。每次演示的文件和结果都在 `~/.agentmoon/demo-runs/` 下的独立目录中。

## 动效接口

本地 Agent 通过 `POST /v1/events` 报告任务进展，桌宠随 `working`（工作）、`waiting`（等候）、`completed`（完成）和 `failed`（失败）切换动画。通过 `POST /v1/animations` 发送 `{"animation":"pet"}` 可单独触发一次轻点反馈，播完继续显示当前任务状态。两个接口均使用桌宠本次启动生成的令牌。

保持桌面版运行，在源码目录的另一终端试一遍。每次用一个新的任务 ID。

```sh
npm run agent -- event notes-001 working "正在整理笔记"
npm run agent -- event notes-001 waiting "等你校对"
npm run agent -- animate pet
npm run agent -- event notes-001 completed "笔记已保存" "notes.md"
```

`GET /v1/state` 可读取当前任务及消息。运行 `npm run example` 可以看到独立的 Node 进程实际生成图片清单，并向桌宠报告进度。[接口参数、鉴权方式与 JavaScript 示例](docs/integration.md)

## 从源码运行

准备 Node.js 22.12 或更高版本、npm 和图形桌面，在项目目录中运行以下命令。

```sh
npm ci
npm run dev
```

`npm run web` 打开网页试玩，`npm test` 检查角色素材、任务和本机接口。运行 `npx playwright install chromium` 后，使用 `npm run test:e2e` 检查网页与 Electron 交互。`npm run package` 在 `release/` 生成当前平台的独立应用。

[角色制作指南](docs/characters.md) · [测试说明](docs/testing.md) · [代码许可（MIT）](LICENSE) · [角色素材许可与署名](public/characters/LICENSE.txt)
