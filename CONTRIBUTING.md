# Contributing to Shellroost

Follow [the source setup](README.md#run-from-source). Keep each pull request focused on one change. Include a regression test for a bug fix. Use sample data in screenshots. Check the smallest supported window, 760 by 540 pixels.

Report security issues [privately](SECURITY.md). For other bugs, tell us how to reproduce the problem. Include your OS and CPU along with both app and CLI versions. Replace private paths and profile names with examples.

## Run the checks

```sh
npm run check
npm run smoke
npm run package
npm run smoke:package
```

The first command checks formatting and runs the Node tests. The smoke tests open Electron windows with temporary projects and fake CLIs. They exercise concurrent sessions and check that each CLI opens in the right folder. On headless Linux, prefix each smoke command with `xvfb-run -a`.

The packager writes to `dist/`. The second smoke test loads the packaged `app.asar` with the development Electron executable. It checks the bundled modules and renderer files. Test OS launch behavior and real provider sign-in separately.

## Where to make changes

- `main.js` manages terminal sessions and IPC. Keep dashboard and terminal permissions separate in their preload scripts.
- `profiles.js` validates profile names and prepares each child environment. `cli.js` resolves executables. Keep user input out of shell commands.
- `projects.js` reads project lists and saves local folder changes. Preserve unreadable files until the user can recover them.
- `ui.js` drives the dashboard. `terminal.js` connects xterm to the terminal bridge. Render folder names and CLI output as text.

## Release a preview

1. Update the package and lockfile version together with `npm version minor --no-git-tag-version` or use `patch` for a fix. Update the release notes.
2. Push the reviewed commit to main and wait for the Desktop checks. Review the security scans.
3. Tag that commit with the exact package version prefixed by `v` and push the tag. The workflow rebuilds each target and publishes a prerelease only after every platform passes.
4. Download the three archives and `SHA256SUMS`. Verify the hashes and inspect the extracted app on each available OS. Record any untested platforms or login flows in the release notes.
