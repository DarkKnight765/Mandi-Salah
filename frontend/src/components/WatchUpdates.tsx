import { useEffect, useRef, useState, type ReactNode } from 'react'
import { WatchContext, type WatchState } from '../lib/watchContext'
import { useLocation } from 'react-router'
import { useUi } from '../lib/i18n'
import { watchedCrops } from '../lib/mine'
import { changesSince, getDigests, readSnapshots, updateLabels, watchScope, writeSnapshots } from '../lib/watch'

export default function WatchUpdates({ children }: { children: ReactNode }) {
  const { pathname } = useLocation()
  const { lang, crops } = useUi()
  const locale = useRef({ lang, crops })
  useEffect(() => { locale.current = { lang, crops } }, [lang, crops])
  const [list, setList] = useState(() => watchedCrops().filter(w => !w.removed))
  const [snapshots, setSnapshots] = useState(readSnapshots)
  const [state, setState] = useState<WatchState['state']>('idle')
  const [checkedAt, setCheckedAt] = useState(() => Date.now())
  const [attempt, setAttempt] = useState(0)
  const last = useRef(snapshots)

  useEffect(() => {
    const sync = () => {
      const active = watchedCrops().filter(w => !w.removed)
      const ids = new Set(active.map(w => w.crop))
      const retained = Object.fromEntries(Object.entries(last.current).filter(([crop]) => ids.has(crop)))
      if (Object.keys(retained).length !== Object.keys(last.current).length) {
        last.current = retained
        writeSnapshots(retained)
        setSnapshots(retained)
      }
      setList(active)
    }
    const storage = (event: StorageEvent) => {
      if (!event.key || event.key === 'my-mandi-watches') sync()
      if (!event.key || event.key === 'mandi-watch-digest') {
        last.current = readSnapshots()
        setSnapshots(last.current)
      }
    }
    window.addEventListener('storage', storage)
    window.addEventListener('mandi-watches-changed', sync)
    return () => {
      window.removeEventListener('storage', storage)
      window.removeEventListener('mandi-watches-changed', sync)
    }
  }, [])

  const showAllWatches = pathname === '/dashboard/saved' || pathname === '/my'
  useEffect(() => {
    const requested = showAllWatches ? list : list.filter(w => w.alert !== 'off')
    if (!requested.length) return
    let live = true
    let pending = false
    let checkedAt = 0
    let inflight: AbortController | undefined
    async function check() {
      if (pending || document.visibilityState === 'hidden' || Date.now() - checkedAt < 60_000) return
      checkedAt = Date.now()
      pending = true
      setState('loading')
      const controller = new AbortController()
      inflight = controller
      const timeout = window.setTimeout(() => controller.abort(), 15000)
      try {
        const rows = await getDigests(requested, controller.signal)
        if (!live) return
        const next = { ...last.current }
        for (const [index, w] of requested.entries()) {
          const d = rows[index]
          if (d?.crop !== w.crop) continue
          const prev = next[w.crop]
          const scope = watchScope(w)
          const events = changesSince(w, d, prev)
          const awake = (w.snoozeUntil ?? 0) <= Date.now()
          const changes = [...new Set([...(prev?.scope === scope ? prev.changes : []), ...events])]
          next[w.crop] = { digest: d, changes, scope, seenAt: Date.now() }
          if (awake && w.alert !== 'off' && events.includes(w.alert) && w.delivery === 'browser' &&
              'Notification' in window && Notification.permission === 'granted') {
            const { lang, crops } = locale.current
            const name = crops.find(c => c.key === w.crop)?.[lang] || w.crop
            try {
              new Notification(name, { body: updateLabels[w.alert][lang === 'hi' ? 1 : 0], tag: 'mandi-'+w.crop })
            } catch { /* some mobile browsers only support notifications through a service worker */ }
          }
        }
        last.current = next
        writeSnapshots(next)
        setSnapshots(next)
        setCheckedAt(Date.now())
        setState('ready')
      } catch { if (live) setState('failed') }
      finally { window.clearTimeout(timeout); pending = false }
    }
    void check()
    const timer = window.setInterval(check, 5 * 60_000)
    document.addEventListener('visibilitychange', check)
    window.addEventListener('online', check)
    return () => {
      live = false
      inflight?.abort()
      window.clearInterval(timer)
      document.removeEventListener('visibilitychange', check)
      window.removeEventListener('online', check)
    }
  }, [list, showAllWatches, attempt])

  function markRead(crop: string) {
    const snap = last.current[crop]
    if (!snap) return
    const next = { ...last.current, [crop]: { ...snap, changes: [] } }
    last.current = next
    writeSnapshots(next)
    setSnapshots(next)
  }

  return <WatchContext.Provider value={{ list, snapshots, checkedAt, state, refresh: () => setAttempt(n => n + 1), markRead }}>{children}</WatchContext.Provider>
}
