import { getMine, pastAnswers } from './mine'

const key = 'mandi-salah-welcome-complete'
let startedInThisSession = false

export function hasStarted() {
  if (startedInThisSession) return true
  try {
    return localStorage.getItem(key) === '1' || Boolean(getMine()) || pastAnswers().length > 0
  } catch {
    return false
  }
}

export function rememberStarted() {
  startedInThisSession = true
  try { localStorage.setItem(key, '1') } catch { /* keep the preference for this session */ }
}
