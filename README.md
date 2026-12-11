# dsh-plugins

HunterHawk’s DeepSeek Harness plugin collection and market index.

## Plugins

| Package | Path | Description |
| --- | --- | --- |
| `@hunterhawk/macos-session-notify` | [`plugins/macos-session-notify`](plugins/macos-session-notify) | macOS notifications for approvals, questions, and finished main sessions |

## Market index

- Index file: [`market/index.json`](market/index.json)
- Public URL (GitHub raw, `main` branch):

```text
https://raw.githubusercontent.com/hunterhawk/dsh-plugins/main/market/index.json
```

## Install on another computer

1. In DeepSeek Harness, enable **Custom plugin indexes** (Plugins → Experimental).
2. Open **Plugins → Discover** and add the index URL above.
3. Install **macOS session notifications**.
4. Allow notifications for **DeepSeek Harness** when macOS prompts.
5. Refresh the page, then verify with a question / approval / finished task.

## Update a plugin

1. Bump the package `version` under `plugins/<name>/package.json`.
2. Commit and push to `main`.
3. Put the new 40-character commit SHA into `market/index.json` (`versions[].source.commit`).
4. Set `publishTimestamp` to the publish time in Unix seconds.
5. Commit and push the index update.
