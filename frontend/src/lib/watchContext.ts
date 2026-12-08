import { createContext, useContext } from 'react'
import type { Watch, WatchSnapshot } from './watch'

export interface WatchState {
  list: Watch[]
  snapshots: Record<string, WatchSnapshot>
  checkedAt: number
  state: 'idle' | 'loading' | 'ready' | 'failed'
  refresh: () => void
  markRead: (crop: string) => void
}
export const WatchContext = createContext<WatchState | null>(null)
export function useWatches() {
  const value = useContext(WatchContext)
  if (!value) throw new Error('Saved crops provider is missing')
  return value
}
