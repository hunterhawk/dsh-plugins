window.__ModuleLoader__.load({
  id: '@hunterhawk/macos-session-notify',
  factory(require) {
    return {
      inject: ['remote', 'sessions', 'uiSession'],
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
        const seenPending = new Set()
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

        function notify(title, body) {
          if (typeof Notification === 'undefined') return
          void ensurePermission().then((permission) => {
            if (permission !== 'granted') return
            try {
              const n = new Notification(truncate(title, 60), {
                body: truncate(body, 180),
                tag: `dsh-macos-session-notify:${title}:${body.slice(0, 40)}`,
                renotify: true,
              })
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
          const reason = pickLocalized(request && request.displayReason) || (request && request.reason)
          const tool = request && request.toolName ? `工具 ${request.toolName}` : '权限确认'
          const bits = [tool]
          if (reason) bits.push(truncate(reason, 120))
          return bits.join(' · ')
        }

        function questionBody(request) {
          const first = request && Array.isArray(request.questions) ? request.questions[0] : undefined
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

        function notifyPending(sessionId, pending) {
          const kind = pending && pending.kind
          const key = pending && pending.key
          if (!kind || !key) return
          const dedupe = `${kind}:${key}`
          if (seenPending.has(dedupe)) return
          seenPending.add(dedupe)

          const meta = sessionMeta(sessionId)
          if (kind === 'approval') {
            if (!DEFAULTS.notifyOnApproval) return
            notify('需要权限确认', `等待确认 · ${meta.label}`)
            return
          }
          if (kind === 'question' || kind === 'plan-review') {
            if (!DEFAULTS.notifyOnQuestion) return
            notify(
              kind === 'plan-review' ? '需要审阅计划' : '需要你的回答',
              `等待你的回复 · ${meta.label}`,
            )
          }
        }

        function prunePending(snapshot) {
          const live = new Set()
          for (const status of snapshot.values()) {
            const pending = status && status.pendingInteraction
            if (pending && pending.kind && pending.key) live.add(`${pending.kind}:${pending.key}`)
          }
          for (const key of [...seenPending]) {
            if (!live.has(key)) seenPending.delete(key)
          }
        }

        ctx.effect(() => {
          // Best-effort early waterfall listeners. Official approval/question UIs may
          // claim these events first; the uiSession pendingInteraction path below is
          // the reliable fallback that still fires after they claim.
          const stopApproval = ctx.remote.$on('approval/request', function (request, next) {
            try {
              if (DEFAULTS.notifyOnApproval) {
                let scopeId
                try { scopeId = ctx.sessions.scopeOf(this) } catch {}
                const meta = sessionMeta(scopeId || '')
                notify('需要权限确认', `${approvalBody(request)} · ${meta.label}`)
              }
            } catch (error) {
              console.warn('[macos-session-notify] approval listener failed', error)
            }
            return next()
          })

          const stopQuestions = ctx.remote.$on('user-questions/request', function (request, next) {
            try {
              if (DEFAULTS.notifyOnQuestion) {
                let scopeId
                try { scopeId = ctx.sessions.scopeOf(this) } catch {}
                const meta = sessionMeta(scopeId || '')
                notify('需要你的回答', `${questionBody(request)} · ${meta.label}`)
              }
            } catch (error) {
              console.warn('[macos-session-notify] question listener failed', error)
            }
            return next()
          })

          const stopRemoteStatus = ctx.remote.$on('api-session/status', (sessionId, running) => {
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

          const scanPending = () => {
            try {
              const snapshot = ctx.uiSession.sessionStatus.getSnapshot()
              for (const [sessionId, status] of snapshot.entries()) {
                if (status && status.pendingInteraction) notifyPending(sessionId, status.pendingInteraction)
              }
              prunePending(snapshot)
            } catch (error) {
              console.warn('[macos-session-notify] pendingInteraction scan failed', error)
            }
          }

          const stopUiStatus = ctx.uiSession.sessionStatus.subscribe(scanPending)
          scanPending()

          if (DEFAULTS.selfTestOnLoad) {
            void ensurePermission().then((permission) => {
              if (permission === 'granted') {
                notify('macOS 会话通知已启用', '之后在权限确认、提问或主会话完成时会提醒你')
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
            stopRemoteStatus()
            stopUiStatus()
            seenRunning.clear()
            seenPending.clear()
          }
        })
      },
    }
  },
})
