# AgentMoon · Desktop Companion

English · [简体中文](README.zh-CN.md)

AgentMoon is a little companion that lives in a corner of your Windows desktop. Choose a character, drag it to a spot you like, and go about your day. When you feel like saying hello, give it a click and it will respond with a gesture.

The Chinese name, *Tongyue* (同月), means “the same moon.” It comes from a thought about the Mid-Autumn Festival. Even when your family is far away, you can look up and see the same moon. AgentMoon brings a little of that feeling to your desktop.

![Xingye and Wangshu in their default outfits. He wears a navy tunic with a sailor’s sash and she wears a wave-patterned skirt.](docs/media/star-sail.webp)

[Download the portable Windows x64 app](https://github.com/shinewei/AgentMoon/releases/latest) · [Try it in your browser](https://shinewei.github.io/AgentMoon/)

## Make room for your companion

1. Download the Windows x64 ZIP from the releases page, extract the entire archive, and open `AgentMoon.exe`. The portable build includes its runtime and is currently unsigned.
2. Your character appears on a transparent background above your other windows. Drag it into place. It will return to that spot the next time you open the app.
3. Right-click the character or open its system tray menu to choose **Wangshu** (the moon) or **Xingye** (the star). The tray menu can also bring back a hidden companion.
4. Open the outfit menu to choose from **ten looks for each character**. Both start in **01 · 星帆月汐**. Each remembers its own outfit, so you can leave Wangshu in a sea-glass dress and give Xingye a clockmaker’s waistcoat. The browser demo also lets you try the outfits and preview task states.

[See outfits 01–05](docs/media/wardrobe-01-05.webp) · [See outfits 06–10](docs/media/wardrobe-06-10.webp)

## Watch your companion work

Every outfit has six illustrations of the character. At rest, both companions stand with relaxed shoulders and their hands by their sides. The companion leans over a notebook while working, looks into the distance while waiting, celebrates a finished task, and slumps after a failure. Click the character for a brief greeting. With reduced motion enabled, each state keeps its own pose.

![Wangshu and Xingye in outfit 01, shown at rest, working, waiting, celebrating, after a failure and when clicked](docs/media/outfit-01-poses.webp)

## Give your companion a task

Right-click the character to try the built-in image organizer. It sorts a sample inbox and pauses when two images have the same name. Choose **keep both** to save the incoming image as `moonrise (2).png`, or **skip** to leave it in the inbox. Each run keeps its files and results in a separate folder under `~/.agentmoon/demo-runs/`.

## Connect Pi on Windows

Ask Pi a question in a Windows terminal. In outfit **01 · 星帆月汐**, your companion writes through model and tool calls, looks up when a Pi extension asks for input, and celebrates a completed task. Answer prompts in the terminal. The Windows ZIP includes the extension for stock Pi (tested with 1.8.0). [Install the extension and enable automatic launch](docs/integration.md#pi-on-windows)

![Windows recording of Pi reading files while the companion writes and then celebrates](docs/media/pi-windows.gif)

## Animation interface for local agents

An agent can drive the companion while it works. Send task phases to `POST /v1/events`. Send `{"animation":"pet"}` to `POST /v1/animations` to play the selected character’s greeting. After the greeting, the companion resumes its current task animation. Both endpoints use the local app’s session token.

With the desktop app running, try this from the project directory. Use a fresh task ID each time.

```sh
npm run agent -- event notes-001 working "Collecting the notes"
npm run agent -- event notes-001 waiting "Ready for your review"
npm run agent -- animate pet
npm run agent -- event notes-001 completed "Notes saved" "notes.md"
```

`GET /v1/state` returns the current task and message. A task can also report `failed`. For a working example, `npm run example` creates an image inventory and reports progress from a separate Node process. [HTTP reference, animation events and JavaScript example](docs/integration.md)

## Run from source

With Node.js 22.12 or later, npm, and a graphical desktop, run these commands from the project directory.

```sh
npm ci
npm run dev
```

| Command | What it runs |
| --- | --- |
| `npm run web` | Browser preview with the outfit picker |
| `npm test` | Character assets, runtime, CLI and HTTP interfaces |
| `npm run test:e2e` | Browser and Electron interaction tests (install Chromium with `npx playwright install chromium` first) |
| `npm run package` | A standalone app for the current platform under `release/` |

[Character creation guide](docs/characters.md) · [Testing notes](docs/testing.md) · [Code license (MIT)](LICENSE) · [Artwork licenses and credits](public/characters/LICENSE.txt)
