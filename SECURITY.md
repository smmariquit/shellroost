# Security

## Report a problem privately

Use [Report a vulnerability](https://github.com/smmariquit/shellroost/security/advisories/new). Give the release or commit along with the OS and CLI version. Include steps that reproduce the issue with a disposable profile. Describe what you expected and what happened.

Omit credentials and sign-in URLs. Keep terminal transcripts and private paths out of reports. If you exposed a credential, revoke it with the provider.

Fixes target the latest preview. Older previews don’t receive separate patches.

## What a profile protects

Shellroost selects a CLI configuration directory for each process. A session runs with your OS permissions. Use separate OS accounts or isolated environments if projects must stay private from each other.

- Open trusted folders only. Agents may run commands based on project instructions.
- Check the CLI path and the signed-in identity before working. Shellroost looks for executables in absolute PATH entries, then in common installation folders. Keep those directories under trusted control.
- The launcher strips variables prefixed with `CODEX_` or `OPENAI_`. It also strips `CLAUDE_` and `ANTHROPIC_` variables along with selected runtime overrides. The CLI and its children can inherit unrelated service tokens.
- Provider CLIs manage credentials and network traffic. Named Codex profiles request file storage. Protect your home directory and backups. Forgetting a project doesn’t sign you out or erase credentials.

## Folder locks

A folder lock checks the agent and local profile name before starting a project terminal. It applies only to the saved path. Aliases and subfolders have their own entries. Sign-in and existing sessions are unaffected. Someone with access to your OS account can change the file or the CLI credentials.

If `profile-locks.json` becomes unreadable, restore a known good copy before retrying. Shellroost refuses project launches while the file is invalid. Removing it clears every lock.

## Check a download

Compare the downloaded archive with the checksum published on the same GitHub release. This detects a damaged or mismatched download. Anyone who can replace both files can also change the checksum. The desktop builds are unsigned.

Starting with v0.3.0, GitHub Actions generates a build attestation for each archive. With GitHub CLI installed, run the following command in the download directory. Replace the filename and tag with the ones you downloaded.

```sh
gh attestation verify Shellroost-linux-x64.tar.gz --repo smmariquit/shellroost --signer-workflow smmariquit/shellroost/.github/workflows/build.yml --source-ref refs/tags/v0.3.0
```

This checks that GitHub recorded the archive digest for the specified release workflow and tag. Your OS may still warn about an unsigned application.
