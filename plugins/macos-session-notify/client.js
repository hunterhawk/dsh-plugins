window.__ModuleLoader__.load({
  id: '@hunterhawk/macos-session-notify',
  factory(require) {
    return {
      inject: ['remote', 'sessions'],
      apply(ctx) {
        const DEFAULTS = {
          notifyOnApproval: true,
          notifyOnQuestion: true,
          notifyOnIdle: true,
          notifySubagentIdle: false,
          /** Fire an immediate self-check notification once after load. */
          selfTestOnLoad: false,
        }

        const seenRunning = new Map()
        let permissionRequested = false

        function truncate(text, max) {
          const value = String(text ?? '').replace(/\s+/g, ' ').trim()
          if (value.length <= max) return value
          return `${value.slice(0, Math.max(0, max - 1))}…`
        }

        function pickLocalized(localized) {
          if (!localized || typeof localized !== 'object') return undefined
          return localized.zh || localized.en || Object.values(localized).find((v) => typeof v === 'string')
        }

        function sessionMeta(sessionId) {
          try {
            const row = ctx.sessions.list.getSnapshot().byId[sessionId]
            if (!row) return { label: String(sessionId).slice(0, 8), origin: undefined, title: undefined }
            return {
              label: row.displayTitle || row.title || String(sessionId).slice(0, 8),
              origin: row.origin,
              title: row.title,
            }
          } catch {
            return { label: String(sessionId || '').slice(0, 8), origin: undefined, title: undefined }
          }
        }

        function ensurePermission() {
          if (typeof Notification === 'undefined') return Promise.resolve('unsupported')
          if (Notification.permission === 'granted') return Promise.resolve('granted')
          if (Notification.permission === 'denied') return Promise.resolve('denied')
          if (permissionRequested) return Promise.resolve(Notification.permission)
          permissionRequested = true
          try {
            return Promise.resolve(Notification.requestPermission()).then((p) => p || Notification.permission)
          } catch {
            return Promise.resolve(Notification.permission)
          }
        }

        function shouldAlertNow() {
          // Always alert for attention requests; users often leave the window open but unfocused.
          try {
            if (typeof document !== 'undefined' && document.hidden) return true
            if (typeof document !== 'undefined' && typeof document.hasFocus === 'function' && !document.hasFocus()) return true
          } catch {}
          // Still notify even when focused: permission/question prompts are easy to miss in another tab/panel.
          return true
        }

        function notify(title, body, { force = false } = {}) {
          if (!force && !shouldAlertNow()) return
          if (typeof Notification === 'undefined') return
          void ensurePermission().then((permission) => {
            if (permission !== 'granted') return
            try {
              const n = new Notification(truncate(title, 60), {
                body: truncate(body, 180),
                tag: `dsh-macos-session-notify:${title}:${body.slice(0, 40)}`,
                renotify: true,
              })
              // Best-effort: clicking focuses the app window.
              n.onclick = () => {
                try { window.focus() } catch {}
                try { n.close() } catch {}
              }
            } catch {
              // Notification construction can fail if the desktop shell blocks it.
            }
          })
        }

        function approvalBody(request) {
          const reason = pickLocalized(request.displayReason) || request.reason
          const tool = request.toolName ? `工具 ${request.toolName}` : '权限确认'
          const bits = [tool]
          if (reason) bits.push(truncate(reason, 120))
          return bits.join(' · ')
        }

        function questionBody(request) {
          const first = Array.isArray(request.questions) ? request.questions[0] : undefined
          const intent = first && first.intent && first.intent.kind
          const prefix = intent === 'approval'
            ? '需要确认权限'
            : intent === 'plan-review'
              ? '需要审阅计划'
              : '需要你回答问题'
          const detail = (first && (first.header || first.question)) || ''
          const bits = [prefix]
          if (detail) bits.push(truncate(detail, 120))
          return bits.join(' · ')
        }

        ctx.effect(() => {
          const stopApproval = ctx.remote.$on('approval/request', function (request, next) {
            if (DEFAULTS.notifyOnApproval) {
              const scopeId = ctx.sessions.scopeOf ? ctx.sessions.scopeOf(this) : undefined
              const meta = sessionMeta(scopeId || '')
              notify('需要权限确认', `${approvalBody(request)} · ${meta.label}`)
            }
            return next()
          })

          const stopQuestions = ctx.remote.$on('user-questions/request', function (request, next) {
            if (DEFAULTS.notifyOnQuestion) {
              const scopeId = ctx.sessions.scopeOf ? ctx.sessions.scopeOf(this) : undefined
              const meta = sessionMeta(scopeId || '')
              notify('需要你的回答', `${questionBody(request)} · ${meta.label}`)
            }
            return next()
          })

          const stopStatus = ctx.remote.$on('api-session/status', (sessionId, running) => {
            const id = String(sessionId || '')
            if (!id) return

            if (running) {
              seenRunning.set(id, true)
              return
            }

            if (!DEFAULTS.notifyOnIdle) {
              seenRunning.delete(id)
              return
            }

            const wasRunning = seenRunning.get(id) === true
            seenRunning.delete(id)
            if (!wasRunning) return

            const meta = sessionMeta(id)
            if (meta.origin === 'subagent' && !DEFAULTS.notifySubagentIdle) return

            notify('任务已完成', `会话 ${meta.label} 已结束本轮工作`)
          })

          if (DEFAULTS.selfTestOnLoad) {
            // One-shot verification after the Client half activates.
            void ensurePermission().then((permission) => {
              if (permission === 'granted') {
                notify('macOS 会话通知已启用', '之后在权限确认、提问或主会话完成时会提醒你', { force: true })
              } else if (permission === 'denied') {
                console.warn('[macos-session-notify] Notification permission denied for DeepSeek Harness')
              } else if (permission === 'unsupported') {
                console.warn('[macos-session-notify] Notification API unavailable')
              }
            })
          }

          return () => {
            stopApproval()
            stopQuestions()
            stopStatus()
            seenRunning.clear()
          }
        })
      },
    }
  },
})
