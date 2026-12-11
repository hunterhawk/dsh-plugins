/**
 * Host half of macOS session notifications.
 * Delivery happens in the Client half via the desktop Notification API
 * (attributed to DeepSeek Harness). The Host entry exists so the Loader
 * can activate the dual-face package.
 */

export const name = 'macos-session-notify'

/** @typedef {{
 *   notifyOnApproval?: boolean
 *   notifyOnQuestion?: boolean
 *   notifyOnIdle?: boolean
 *   notifySubagentIdle?: boolean
 *   soundName?: string
 * }} Config */

/**
 * @param {import('@deepseek-ai/cordis').Context} ctx
 * @param {Partial<Config> | undefined} _config
 */
export function apply(ctx, _config) {
  if (process.platform !== 'darwin') {
    ctx.logger?.info?.('macos-session-notify: Client notifications require macOS Desktop')
  }
}
