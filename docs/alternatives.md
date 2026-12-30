# How coding tools choose an account

Shellroost is useful when you already work in the Codex or Claude Code terminal and want to keep a folder on one local profile. It opens the installed CLI with a process-specific configuration directory. You can keep using your editor and your normal shell commands.

Project profiles already exist in other tools. The useful question is what happens when your saved choice and your next action disagree.

## The closest alternatives

[Scape](https://www.scape.sh/docs/claude-profiles) has the closest desktop workflow. Its documentation describes separate account selections for each agent in a project. You can start a login from the profile picker and see which Claude or Codex email is associated with a profile. Scape also supports OpenCode and Kimi Code. This comparison is based on its documentation.

Shellroost remembers one agent and profile for the folder. You can lock that pair to prevent accidental changes. The label can outlive the login behind it. Check the identity in the CLI before using a paid account.

[Ditto CLI](https://github.com/reyanshgupta/ditto-cli) is a closer fit for people who launch agents from a shell. Its [workspace resolver](https://github.com/reyanshgupta/ditto-cli/blob/181fbfe07aebc6f58c72039e4a8b57706cd3f0f8/src/workspace.rs#L164-L207) walks from the current directory toward its parents. Within each directory it checks a workspace file before the local registry. A rule for a specific agent takes priority over the general profile in the same source.

That inheritance is useful in a monorepo. Shellroost keeps the lock outside the checkout and matches the exact path. A cloned repository can’t set your lock by adding a file. Opening a subfolder or another checkout needs its own selection.

## When a larger workspace makes sense

[T3 Code](https://github.com/pingdotgg/t3code/blob/main/docs/user/providers-codex.md) lets compatible Codex accounts continue the same thread. Its [home resolver](https://github.com/pingdotgg/t3code/blob/440c70021dffe88365d84e0d3e02a07c200092d5/apps/server/src/provider/Drivers/CodexHomeLayout.ts#L38-L113) can give each login a private authentication directory while keeping a shared history location. Its [project settings](https://github.com/pingdotgg/t3code/blob/440c70021dffe88365d84e0d3e02a07c200092d5/packages/shared/src/projectSettings.ts#L165-L207) check which provider instances are enabled before applying a model override.

Choose T3 Code if you need thread continuity across accounts. Shellroost keeps separate configuration homes. Changing the selection affects the next launch. It never transfers a running conversation.

[OpenCode](https://opencode.ai/docs/cli/providers/) manages saved accounts inside its own agent. Its [switch command](https://github.com/anomalyco/opencode/blob/e9f0c0e4f90dcffb9d1e0c1099ff55d5cc605092/packages/cli/src/commands/handlers/auth/switch.ts#L19-L42) resolves an integration and credential. The [credential service](https://github.com/anomalyco/opencode/blob/e9f0c0e4f90dcffb9d1e0c1099ff55d5cc605092/packages/core/src/credential.ts#L274-L292) changes the active credential in a transaction and announces the switch afterward. Use it if you want one agent interface across more providers. Shellroost leaves credential management to the installed CLIs.

[Zed](https://zed.dev/docs/ai/parallel-agents) groups parallel threads by project and offers separate Git worktrees. Its [external agent adapter](https://github.com/zed-industries/zed/blob/a83ce67129ca2ba66addf5f5707cd2aa775f9f5b/crates/agent_servers/src/custom.rs#L254-L282) resolves a command before connecting it to the editor through the Agent Client Protocol. Use Zed when you want to manage concurrent edits inside an editor. Two Shellroost terminals in one folder edit the same files.

## Lessons for contributors

- Follow T3 Code’s distinction between a login and a conversation. Check whether session history can safely continue before adding a way to switch accounts in a running terminal.
- Apply OpenCode’s ordering to the launcher. Update the picker only after a lock has been saved. Keep the current choice on a failed write. Show how to retry.
- Use [Ditto’s precedence tests](https://github.com/reyanshgupta/ditto-cli/blob/181fbfe07aebc6f58c72039e4a8b57706cd3f0f8/src/workspace.rs#L447-L546) as a guide if folder inheritance becomes necessary. Show which folder supplied a rule before letting it govern a launch.
- Keep command resolution separate from the terminal interface, as Zed does for external agents. The next useful signal is whether the chosen CLI reports a signed-in session. A profile directory alone can’t tell us that.

## What to test in Shellroost

- Start a work session, then a personal session. Verify the first process keeps its original CLI home.
- Lock a folder to Codex and try a Claude profile with the same name. The main process must reject the launch.
- Move the locked profile out of the accounts directory. Refresh the dashboard and check that the default profile never starts automatically.
- Damage a disposable lock file. Verify that Shellroost blocks launches and leaves the file intact.

[Unit tests](../projects.test.js) cover the lock rules. The [desktop smoke test](../scripts/smoke.cjs) exercises the picker and terminal flow with fake CLIs. These tests don’t establish the identity or billing status of a real account.
