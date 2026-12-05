# Connect an agent / 接入本地 Agent

Start the desktop app (`npm run dev`) and open a second terminal in this repository. `npm run example` sends a complete sample task from a separate Node process. The CLI needs only Node.js built-ins.

```sh
npm run agent -- state
npm run agent -- event first-run working "Collecting the notes"
npm run agent -- event first-run waiting "Waiting for your review in the agent"
npm run agent -- event first-run working "Saving the summary"
npm run agent -- event first-run completed "Summary saved" "summary.md"
```

Use a **fresh task ID** for each run. A task starts with `working`, can switch between `working` and `waiting`, and ends with `completed` or `failed`. One active task owns the companion at a time. When an external agent enters `waiting`, approve it in that agent’s own interface, then publish the next state. For the built-in image organizer, right-click the pet or its tray icon to choose how to handle a duplicate.

## HTTP interface

Read the current `port` and `token` from `connection.json` in `AGENTMOON_DATA_DIR` (default `~/.agentmoon`). The desktop generates a new token at startup. Send local server-side requests to `http://127.0.0.1:<port>`, with `Authorization: Bearer <token>`. The connection file is private to the local session; do not put it in a repository or a webpage.

| Request | Body or response |
| --- | --- |
| `GET /v1/state` | Current `phase` and `message`, plus available `taskId`, `source`, and `artifacts` |
| `POST /v1/events` | JSON body with `taskId`, `phase`, `message` and optional `artifacts` (array of strings); returns the resulting state |

```js
import { sendEvent } from './scripts/agentmoon.mjs';
import { randomUUID } from 'node:crypto';

const taskId = randomUUID();
await sendEvent({ taskId, phase: 'working', message: 'Rendering the preview' });
// Run your agent here and report its real outcome.
await sendEvent({ taskId, phase: 'completed', message: 'Preview ready' });
```

Use `Content-Type: application/json` for POST. Invalid events are rejected, competing tasks receive HTTP 409, and missing or invalid credentials receive HTTP 401. The pet changes pose with the task phase. The API and CLI expose the reported artifact names. Your application owns its files and its approval flow.

## 本机示例在哪里写文件？

桌面图片整理示例会在数据目录的 `demo-runs` 下为本次运行创建独立目录，其中包括收件箱及整理结果。准备阶段会放入同名但内容不同的样例图片，方便验证跳过和重命名。网页试玩可预览任务姿态，实际文件整理在 Windows 桌宠中运行。
