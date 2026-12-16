# Gemini PC

**English** · [Français](README.fr.md)

Chat with Gemini in your browser and let it work on the files of a folder on your computer. It uses your Google account (free, Google AI Pro or Ultra), **not an API key**, so there is nothing to pay per message and no key to manage.

![Gemini PC asking permission before moving holiday photos into one folder per year](docs/screenshot-en.png)

Gemini PC is a small local page on top of **Antigravity CLI**, Google's official command-line agent (the successor of Gemini CLI). The agent reads files in the folder you choose and **asks for your approval before every change or command**, with a clear before/after view.

> Gemini PC is an independent project. It is not made or endorsed by Google.

## Install (3 steps)

1. **Install Node.js** 20 or newer: <https://nodejs.org> (the "LTS" button).
2. **Install Antigravity CLI and sign in once.**
   - Windows (PowerShell): `irm https://antigravity.google/cli/install.ps1 | iex`
   - macOS / Linux (Terminal): `curl -fsSL https://antigravity.google/cli/install.sh | bash`

   Then type `agy` and sign in with your Google account in the browser window that opens. You can close it afterwards.
3. **Start Gemini PC**, either way:
   - **Double-click** (no terminal): [download the ZIP](../../archive/refs/heads/main.zip), unzip it, then double-click `start-windows.cmd`, `start-mac.command` or `start-linux.sh`. Gemini works in your **Documents** folder (on Windows, the right one is found even when OneDrive moves it).
   - **Terminal**: go to the folder you want Gemini to work on and run
     ```sh
     npx github:svalbard211-source/gemini-pc
     ```

The page opens by itself at `http://127.0.0.1:8077`. To stop, close the terminal window or press Ctrl+C.

**A warning when you double-click?** The launchers are not signed, so your system may ask first:
- **macOS**: right-click the file > Open, then Open. Or System Settings > Privacy & Security > Open Anyway.
- **Windows** (SmartScreen, "Windows protected your PC"): More info > Run anyway.
- **Linux**: the `.sh` file often opens in the text editor. Right-click it > Run as a Program, or run `sh start-linux.sh` in a terminal.

**Just want to look?** `npx github:svalbard211-source/gemini-pc --demo` replays a sample conversation, with no Google account and no file touched.

## What you get

- A clean chat page in French or English (follows your browser).
- Gemini's plan, its actions and their result, shown as they happen.
- An approval card for every file change, with a before/after diff: Allow, Always allow or Reject.
- A Stop button. Pressing Enter never stops an answer.
- Works on Windows, macOS and Linux. No dependency besides Node.js.

## Options

| Option | What it does |
|---|---|
| `--dir <folder>` | folder Gemini works on (default: the current folder) |
| `--port <n>` | port (default 8077, the next free one if taken) |
| `--lang fr\|en` | language of the page (default: your browser's) |
| `--no-open` | do not open the browser |
| `--agy <path>` | where Antigravity CLI is, if it is not found (or the `AGY_PATH` variable) |
| `--demo` | sample conversation, no account needed |
| `--log [file]` | write a debug log (off by default; the file name is optional, default `gemini-pc.log`) |

With the double-click launchers, change the folder by editing the `WORK_DIR` line at the top of the file.

## Privacy and safety

- The page only listens on your own computer (`127.0.0.1`). Other devices and websites cannot reach it: each launch uses a secret token, and the server checks where requests come from.
- On a shared computer, the other accounts of that same machine could open the page while Gemini PC is running. Use it on a computer only you use, or stop it when you are done.
- Gemini PC never uses an API key. It even removes `GEMINI_API_KEY`, `GOOGLE_API_KEY` and similar variables before starting the agent, so your subscription is always what is used. `GOOGLE_CLOUD_PROJECT` is kept: it is not a key, and some Workspace / Code Assist accounts need it.
- Nothing is written to disk by Gemini PC itself (no log unless you ask for one). Your messages go to Google through Antigravity CLI, under Google's terms.
- Gemini can make mistakes. Read each approval card before you click Allow, and keep backups of important files.

## Limits

- One conversation at a time; it is lost when you stop Gemini PC.
- Images and terminal output inside messages are not shown yet.
- Model choice is left to Antigravity CLI.

## Troubleshooting

- **"Antigravity CLI not found"**: install it (step 2), then click Retry. If it is installed in an unusual place, start with `--agy <path>`.
- **The page asks you to sign in**: click the button and finish the Google sign-in in your browser.
- **"Quota reached"**: your Google plan's limit was hit; wait a bit or check your plan.

## For developers

`npm test` runs end-to-end tests with a fake agent (no network). Code notes (in French): [docs/NOTES-CODEUR.md](docs/NOTES-CODEUR.md). The agent is driven through the [Agent Client Protocol](https://agentclientprotocol.com) (`agy acp`).

## License

[MIT](LICENSE)
