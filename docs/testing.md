# AgentMoon v0.1.0 测试记录

## 验证环境

从公开仓库单独克隆，在 Linux / WSLg 使用 Node.js 24、Electron 45.6.1、Playwright Chromium 验证源码运行。另将 Windows x64 便携包复制到 Windows 11 的临时目录，指定独立数据目录，直接运行 `AgentMoon.exe` 并操作实际窗口。网页版在部署后的 [GitHub Pages](https://shinewei.github.io/AgentMoon/) 另行验证。

| 场景 | 实际结果 |
| --- | --- |
| 安装与构建 | 干净克隆后 `npm ci` 成功。TypeScript 检查和 Vite 生产构建通过。 |
| 角色与素材 | 望舒、星野各有六套透明姿态。检查了 12 张素材的路径、授权、完整性与状态对应关系。 |
| 桌面文件决策 | Windows 实际操作「保留两份」和「跳过」。前者生成 `moonrise (2).png`，后者将来图留在收件箱；两次均逐字节核对原文件和来图。 |
| 桌面窗口 | Windows 11 确认书房和 200 × 220 透明桌宠均可见。Linux 实测拖动后重启恢复位置、隐藏与重新显示、从桌宠打开书房、退出后移除连接记录。 |
| 本地 Agent | Windows 独立客户端发送工作、等待、恢复、完成事件，并在书房看到最终消息。无凭据请求返回 HTTP 401。CLI 示例创建了真实的图片 SHA-256 清单。 |
| 失败与并发 | 自动测试覆盖图片缺失、重名再次碰撞、无效事件、任务占用、重复提交，以及关闭服务时仍有连接的情况。 |
| 浏览器 | 在 390 像素宽度下检查切换与记忆角色、抚摸、散步、隐藏、恢复、日志、横向溢出。覆盖两种重名决策及模拟写入失败。线上站点另外实际完成了星野的「保留两份」流程。 |

## 复现

```sh
npm ci
npx playwright install chromium
npm test
npm run test:e2e
```

Linux 无桌面环境时使用 `xvfb-run -a npm run test:e2e`。基础测试有 11 项，端到端测试有 3 项。前两项端到端测试运行在浏览器，第三项启动真实 Electron，包含两个窗口和一个独立 CLI 进程。GitHub 的各平台运行记录见 [Actions](https://github.com/shinewei/AgentMoon/actions)。

首发提供 Windows x64 免安装、未签名便携包。Linux 使用源码运行；本次未在 macOS 上实测。网页示例在浏览器内模拟文件操作，桌面示例只操作本次演示生成的样本目录。
