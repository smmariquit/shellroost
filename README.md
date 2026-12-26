# Shellroost

Choose which Claude Code or Codex account to use for each project. Open work and personal terminals side by side without changing the default profile in your shell.

Shellroost is an early desktop prototype. Linux has a local smoke test. Windows and macOS builds need verification.

## Preview builds

Download an archive for your OS from [Releases](https://github.com/smmariquit/shellroost/releases). Extract the whole archive before running Shellroost. The app uses your existing Claude Code or Codex CLI. These preview builds are unsigned. If your OS blocks the app, use the source instructions below.

## Run locally

Install Node.js 22.12 or later and at least one of the two CLIs. On Linux, building node-pty requires Python, make and a C++ compiler.

```sh
npm ci
npm start
```

Choose a folder with the plus button. Add an account, choose **Sign in** on its row and follow the CLI prompts. Select the profile and open a terminal. Shellroost remembers the last profile you launched for that folder.

## Account storage

The default profiles use ~/.codex and ~/.claude. Extra profiles use ~/.codex-accounts/NAME and ~/.claude-accounts/NAME. Sign-in runs in the provider CLI, which handles credential storage. Named Codex profiles use file storage. Keep these directories private. Profile names are local labels. Verify the actual account in the CLI before starting paid work.

The app reads project paths from ~/.config/cs/projects.tsv when present. You can use it without cs. Added folder paths and profile preferences stay in the app’s local data. Profiles run as the same OS user and can access each other’s files. Use only trusted projects.

## Contribute

Run `npm run check` for formatting and unit tests. Run `npm run smoke` on Linux with a display to check two concurrent terminals using a fake CLI. Use `npm run package` for a local build. The output goes in dist/.

Keep changes small. Include a regression test for bug fixes and list the operating systems you tried. Never attach credentials, personal session logs or real profile directories to issues.

Pull requests and pushes to main build on Linux, macOS and Windows. A version tag starting with v also creates a draft GitHub release after the jobs pass. Archives are unsigned. Review each build before publishing.

## License

Shellroost uses the MIT license. The provider CLIs are installed separately.

The interface adapts [Shipbits Mono icons](https://github.com/cadornajansen/shipbits) for project folders, search, sign-in and terminal actions. Their [MIT notice](icons/LICENSE) is included.
