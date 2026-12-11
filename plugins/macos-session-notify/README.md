# @hunterhawk/macos-session-notify

Sends macOS Notification Center alerts from the DeepSeek Harness Desktop app when a session needs your attention.

## What it notifies

- **Permission / approval** — when a tool call waits for human confirmation
- **Questions** — when the agent asks you something (including subagent questions)
- **Task finished** — when a main session goes from running to idle

Subagent task completion stays quiet by default so parallel workers do not flood Notification Center.

## How it works

Notifications use the Desktop GUI `Notification` API and appear under **DeepSeek Harness** in System Settings → Notifications.

## Install

Prefer installing from the market index in this repository:

[`../../market/index.json`](../../market/index.json)

Or add this index URL in **Plugins → Discover**:

```text
https://raw.githubusercontent.com/hunterhawk/dsh-plugins/main/market/index.json
```

## Requirements

- DeepSeek Harness Desktop with the Web GUI open
- Allow notifications for **DeepSeek Harness**
