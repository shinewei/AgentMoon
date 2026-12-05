# 同月 · 桌面伙伴

简体中文 · [English](README.en.md)

同月是一个住在 Windows 桌角的小伙伴。选个喜欢的角色，把它拖到屏幕上顺眼的位置。你忙你的，想打个招呼时，点一点它，它就会用动作回应你。

「同月」的名字来自中秋。哪怕和家人相隔千里，抬头也能看见同一轮月亮。这个项目想把那份陪伴带到桌面上。

[下载 Windows x64 便携版](https://github.com/shinewei/AgentMoon/releases/latest) · [在浏览器里试试](https://shinewei.github.io/AgentMoon/)

## 让伙伴住进桌角

1. 从发布页下载 Windows x64 ZIP，完整解压后运行 `AgentMoon.exe`。便携版自带运行环境，目前提供未签名版本。
2. 角色直接浮在其他窗口上方，背景透明。按住角色就能拖动，下次打开时它会回到上次的位置。
3. 右键点击角色可以切换伙伴或暂时隐藏它。想让它回来时，打开系统托盘菜单即可。

## 让伙伴帮一点忙

右键角色，试试内置的图片整理示例。它会整理一份样例收件箱，遇到同名图片时停下来，等你选择保留两份或跳过。每次演示的图片和结果都保存在 `~/.agentmoon/demo-runs/` 下的独立目录中。

如果你也在使用本地 Agent，可以让它向同月报告任务进度。伙伴会用不同的动作告诉你任务正在进行、需要你回应，或已经结束。[接入指南与示例](docs/integration.md)

## 从源码运行

准备 Node.js 22.12 或更高版本、npm 和图形桌面，在项目目录中运行以下命令。

```sh
npm ci
npm run dev
```

保持桌面版运行，在另一终端执行 `npm run example`，即可看到一个独立进程向伙伴报告任务进度。运行 `npm test` 可检查角色资源、任务状态和本地接口。

[角色制作指南](docs/characters.md) · [测试说明](docs/testing.md) · [代码许可（MIT）](LICENSE) · [角色素材许可与署名](public/characters/LICENSE.txt)
