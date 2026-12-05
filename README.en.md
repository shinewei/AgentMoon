# AgentMoon · Desktop Companion

[English homepage and outfit guide](README.md) · [简体中文](README.zh-CN.md)

AgentMoon is a little companion that lives in a corner of your Windows desktop. Choose a character, drag it to a spot you like, and go about your day. When you feel like saying hello, give it a click and it will respond with a gesture.

The Chinese name, *Tongyue* (同月), means “the same moon.” It comes from a thought about the Mid-Autumn Festival. Even when your family is far away, you can look up and see the same moon. AgentMoon brings a little of that feeling to your desktop.

[Download the portable Windows x64 app](https://github.com/shinewei/AgentMoon/releases/latest) · [Try it in your browser](https://shinewei.github.io/AgentMoon/)

## Make room for your companion

1. Download the Windows x64 ZIP from the releases page, extract the entire archive, and open `AgentMoon.exe`. The portable build includes its runtime and is currently unsigned.
2. Your character appears on a transparent background above your other windows. Drag it into place. It will return to that spot the next time you open the app.
3. Right-click the character to change companions, pick one of ten outfits, or hide it for a while. Use the system tray menu to bring it back.

## Give your companion a task

Right-click the character to try the built-in image organizer. It sorts a sample inbox and pauses when two images have the same name. You decide whether to keep both or skip the incoming file. Each run keeps its sample files and results in a separate folder under `~/.agentmoon/demo-runs/`.

If you use a local agent, it can send progress updates to AgentMoon. Each outfit has its own illustrations for working, waiting, success and failure. The companion keeps the corresponding pose even with reduced motion enabled. Send `POST /v1/animations` with `{"animation":"pet"}` to play a greeting. [Integration guide and examples](docs/integration.md)

## Run from source

With Node.js 22.12 or later, npm, and a graphical desktop, run these commands from the project directory.

```sh
npm ci
npm run dev
```

Leave the desktop app open and run `npm run example` in a second terminal to see a separate process report its progress. Run `npm test` to check the character assets, task states, and local API.

[Character creation guide](docs/characters.md) · [Testing notes](docs/testing.md) · [Code license (MIT)](LICENSE) · [Artwork licenses and credits](public/characters/LICENSE.txt)
