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
| `POST /v1/events` | JSON body with `taskId`, `phase`, `message` and optional `artifacts` (array of strings). Returns the resulting task state. |
| `POST /v1/animations` | `{"animation":"pet"}` triggers the same short greeting as clicking the character. Returns `{"animation":"pet"}` when accepted. |

```js
import { playAnimation, sendEvent } from './scripts/agentmoon.mjs';
import { randomUUID } from 'node:crypto';

const taskId = randomUUID();
await sendEvent({ taskId, phase: 'working', message: 'Rendering the preview' });
await playAnimation('pet'); // A greeting can play while the task is working.
// Run your agent here and report its real outcome.
await sendEvent({ taskId, phase: 'completed', message: 'Preview ready' });
```

Use `Content-Type: application/json` for POST. Invalid events are rejected, competing tasks receive HTTP 409, and missing or invalid credentials receive HTTP 401. The pet changes pose with the task phase. The API and CLI expose the reported artifact names. Your application owns its files and its approval flow.

## How the events appear on the desktop

| State or gesture | What you see |
| --- | --- |
| `idle` | The character stands in the selected outfit. |
| `working` | The character bends over a notebook to write. |
| `waiting` | A hand goes up to the brow as the character looks out for an answer. |
| `completed` | The character raises an arm in celebration. |
| `failed` | The shoulders slump and the head drops. |
| `pet` | The character cuddles a kitten, then returns to the current task pose. |

All ten outfits for each character have a separate illustration for each row. The same event payload works with every outfit. Reduced-motion mode displays the corresponding still illustration. [See all six poses in the default outfit](media/outfit-01-poses.webp)

## Pi on Windows

Install the [Pi coding agent for Windows](https://pi.dev/) and configure a model in Pi. The extension uses the standard Pi extension API (tested with 1.8.0). Download and fully extract the [v0.3.0 or later portable app](https://github.com/shinewei/AgentMoon/releases/latest) to a permanent folder. In the folder containing `AgentMoon.exe`, open PowerShell and install the extension for your Windows user. The same command works from a source checkout. Keep the extension directory at the installed location.

```powershell
pi install (Resolve-Path .\integrations\pi-agentmoon).Path
```

Start `AgentMoon.exe`, select outfit **01 · 星帆月汐**, and run `pi` in a Windows terminal. Enter a prompt or try a single request from PowerShell.

```powershell
pi -p "What is 17 times 19?"
```

The default outfit keeps writing through model and tool turns. When a Pi extension opens a blocking confirmation or input dialog during the task, the character looks up until you answer. A successful run ends in celebration. An error or cancellation switches to the failed pose. The next prompt starts a new task. Pi reports task phases and short status labels to the local companion. The model credentials, prompt and tool output stay out of these events.

To let Pi open the companion when you submit a prompt, run these lines in the extracted folder containing `AgentMoon.exe`. This sets the executable path for the current PowerShell session and future terminals. Start a new Pi session in any project after setup.

```powershell
$env:AGENTMOON_EXECUTABLE = (Resolve-Path .\AgentMoon.exe).Path
[Environment]::SetEnvironmentVariable('AGENTMOON_EXECUTABLE', $env:AGENTMOON_EXECUTABLE, 'User')
```

If you use `AGENTMOON_DATA_DIR`, launch Pi and the companion with the same Windows directory. The desktop accepts one active task at a time. Windows accessibility settings for reduced motion keep each pose still.

## Trigger a greeting from Windows PowerShell

Start the extracted desktop app, then run this from any directory. It uses the same discovery file as the CLI and works with the portable release alone.

```powershell
$dataDir = if ($env:AGENTMOON_DATA_DIR) { $env:AGENTMOON_DATA_DIR } else { Join-Path $HOME '.agentmoon' }
$session = Get-Content -Raw (Join-Path $dataDir 'connection.json') | ConvertFrom-Json
$headers = @{ Authorization = "Bearer $($session.token)" }
$base = "http://127.0.0.1:$($session.port)/v1"
Invoke-RestMethod -Method Post -Uri "$base/animations" -Headers $headers -ContentType 'application/json' -Body '{"animation":"pet"}'
Invoke-RestMethod -Uri "$base/state" -Headers $headers
```

The `pet` animation uses the outfit currently on screen. When it ends, the renderer shows the latest task phase, including updates received during the greeting. Repeating the call restarts the greeting. The state endpoint continues to report the actual task throughout. Gesture requests accept one field, `animation`, with the value `pet`. Unknown gestures return HTTP 400. If the desktop renderer is unavailable, retry after it has started (HTTP 503).

## 本机示例在哪里写文件？

桌面图片整理示例会在数据目录的 `demo-runs` 下为本次运行创建独立目录，其中包括收件箱及整理结果。准备阶段会放入同名但内容不同的样例图片，方便验证跳过和重命名。网页试玩可预览任务姿态，实际文件整理在 Windows 桌宠中运行。
