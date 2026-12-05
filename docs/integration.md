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
| `idle` | A gentle breathing motion when the app opens |
| `working` | A quicker bob with the outfit’s animated motif |
| `waiting` | The character settles and a pause symbol appears |
| `completed` | A lift and a check mark |
| `failed` | A dip and an exclamation mark |
| `pet` | A brief bounce and a heart, then the current task phase |

The renderer picks the motif from the character’s outfit. A caller can use the same payload with all ten looks. Reduced-motion mode retains the static visual cues.

| Outfit | Motif | Outfit | Motif |
| --- | --- | --- | --- |
| 01 星帆月汐 | Rolling surf | 06 深海拾光 | Rising pearl bubbles |
| 02 青瓷流光 | Porcelain blossoms | 07 夜空邮差 | Gliding envelopes |
| 03 钟楼守时 | Swinging clock dials | 08 蓝晶礼仪 | Turning blue crystals |
| 04 极夜雪线 | Falling snow crystals | 09 沙洲织锦 | Flowing gold silk |
| 05 墨竹星庭 | Drifting bamboo leaves | 10 月下工坊 | Spinning brass gears |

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
