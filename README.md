# dsh-plugins

HunterHawk’s DeepSeek Harness plugin collection and market index.

## Plugins

| Package | Path | Description |
| --- | --- | --- |
| `@hunterhawk/macos-session-notify` | [`plugins/macos-session-notify`](plugins/macos-session-notify) | macOS notifications for approvals, questions, and finished main sessions |

## Market index

- Index file: [`market/index.json`](market/index.json)
- Index URL after the repository is **public** (GitHub raw, `main` branch):

```text
https://raw.githubusercontent.com/hunterhawk/dsh-plugins/main/market/index.json
```

DeepSeek Harness fetches the index over anonymous HTTPS. A **private** GitHub repository will 404 on that raw URL, so Discover cannot load it. For multi-machine install via Discover, set the repository visibility to Public (or host `market/index.json` on another publicly readable HTTPS URL and keep the Git install source reachable with credentials).

## Install on another computer

1. Make sure the index URL is publicly readable.
2. In DeepSeek Harness, enable **Custom plugin indexes** (Plugins → Experimental).
3. Open **Plugins → Discover** and add the index URL above.
4. Install **macOS session notifications**.
5. Allow notifications for **DeepSeek Harness** when macOS prompts.
6. Refresh the page, then verify with a question / approval / finished task.

If the Git source repository is private, each machine also needs GitHub credentials so `git` can clone the pinned commit during install.

## Update a plugin

1. Bump the package `version` under `plugins/<name>/package.json`.
2. Commit and push to `main`.
3. Put the new 40-character commit SHA into `market/index.json` (`versions[].source.commit`).
4. Set `publishTimestamp` to the publish time in Unix seconds.
5. Commit and push the index update.
