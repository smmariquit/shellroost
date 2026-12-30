# Shellroost

[![Desktop tests and builds](https://github.com/smmariquit/shellroost/actions/workflows/build.yml/badge.svg)](https://github.com/smmariquit/shellroost/actions/workflows/build.yml)

Choose a folder and open your installed Codex or Claude Code CLI in a terminal. Lock a work project to one profile while a personal project runs beside it. Your shell’s defaults stay the same.

![Shellroost shows four projects with the selected folder locked to the Codex work profile.](docs/dashboard.png)

## Try the preview

Install [Codex](https://developers.openai.com/codex/cli/) or [Claude Code](https://code.claude.com/docs/en/quickstart) first. Shellroost uses the CLI on your computer.

1. Download the archive for your OS and CPU from [Releases](https://github.com/smmariquit/shellroost/releases). Choose `linux` for Linux, `darwin` for macOS or `win32` for Windows.
2. Compare the archive’s SHA-256 hash with its entry in `SHA256SUMS`. On Linux use `sha256sum FILE`, on macOS use `shasum -a 256 FILE`, and in PowerShell use `Get-FileHash FILE`. Replace `FILE` with the archive name. You can also [verify the build with GitHub CLI](SECURITY.md#check-a-download).
3. Extract the whole archive and open Shellroost. The builds are unsigned. If your OS blocks the app, [run it from source](#run-from-source).

### Open a project

Select **Add** beside Projects and choose a folder you trust. Pick **default** to use the CLI’s usual home directory, or choose **Add account** to create a named profile. For a new profile, choose **Sign in** and follow the CLI prompts.

Select **Open terminal**. Check the account in the CLI before starting paid work. A profile name is a local label. Shellroost remembers the last profile you launched in each folder. When you reopen the app, it selects your last project without starting a session.

- Press **/** or **Ctrl+K** (**Cmd+K** on macOS) to search by name or path. Move with the arrow keys and press **Enter** to select a project.
- Select a running terminal in the sidebar to bring it forward. If two projects share a name, the list includes their parent folders.
- Choose **Forget folder** to remove a local entry and its saved selection. This leaves your files and running sessions alone.

<details>
<summary>Preview project search</summary>

![The search dialog lists project names and paths with the first result selected.](docs/search.png)

</details>

### Keep a project on one profile

Select an account and choose **Lock profile**. Shellroost will launch only that agent and profile for the selected folder. If the profile disappears, launches stop until you restore it or choose **Unlock profile**. Existing terminals keep running.

The lock applies to the exact folder path in Shellroost. It doesn’t verify who signed in, control other apps or prevent access to files. A different login in the same profile can change the billed account.

### If a CLI is missing

Check that `codex --version` or `claude --version` works in a terminal. Restart Shellroost from that shell if your desktop uses a different PATH. Hover over an account to see the executable Shellroost found. Choose **Refresh** after installing a CLI or moving a profile.

## Run from source

Use Node.js 22.12 or later and npm. Linux builds need Python and a C++ toolchain with make.

```sh
git clone https://github.com/smmariquit/shellroost.git
cd shellroost
npm ci
npm start
```

## Local data

Codex uses `~/.codex` or `~/.codex-accounts/NAME`. Claude Code uses `~/.claude` or `~/.claude-accounts/NAME`. The CLIs handle sign-in. Named Codex profiles request file-based credential storage. Keep those folders private.

Shellroost saves folder paths in `folders.json` and optional locks in `profile-locks.json` under Electron’s user data directory and remembers profile choices in local storage. It also reads `~/.config/cs/projects.tsv` if present. Each row starts with a label and a tab-separated absolute path or a path beginning with `~/`. Edit imported entries in that file and select **Refresh**.

All sessions have your OS user’s file permissions. Profiles can read each other’s files. See [Security](SECURITY.md) for the trust boundaries and private reporting instructions.

## Alternatives

[Compare account selection](docs/alternatives.md) across Shellroost and other coding tools. The notes cover shared history and folder rules, with links to the relevant source code.

## Contribute

You can [test and package Shellroost](CONTRIBUTING.md) without a provider account.

Shellroost uses the [MIT license](LICENSE). The interface adapts [Shipbits](https://github.com/cadornajansen/shipbits) controls and Mono icons under its [MIT license](icons/LICENSE).
