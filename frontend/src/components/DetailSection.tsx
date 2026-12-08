import { useState, type ReactNode } from 'react'
import { num } from '../lib/i18n'
import { Icon } from './ui'

export default function DetailSection({ id, title, count, lead, defer = false, children }: {
  id: string; title: string; count?: number; lead?: ReactNode; defer?: boolean; children: ReactNode
}) {
  // A map needs a visible container for its initial bounds. Keep it mounted on subsequent toggles.
  const [opened, setOpened] = useState(false)
  return (
    <details className="group/section min-w-0" onToggle={defer ? (e) => { if (e.currentTarget.open) setOpened(true) } : undefined}>
      <summary className="cursor-pointer rounded-ctl px-4 hover:bg-asphalt-3 focus-visible:-outline-offset-3 sm:px-5">
        <h2 id={id} className="h-sec flex min-h-13 items-center gap-3 py-3">
          <span className="flex-1">{title}</span>
          {count != null && <span className="text-sm font-semibold text-muted">{num(count)}</span>}
          <Icon name="chevron" className="size-4 text-muted transition-transform duration-150 group-open/section:rotate-90" />
        </h2>
      </summary>
      {(!defer || opened) && <div className="px-4 pb-5 sm:px-5">
        {lead && <p className="cap mb-3 max-w-[70ch] text-[0.875rem]">{lead}</p>}
        {children}
      </div>}
    </details>
  )
}
