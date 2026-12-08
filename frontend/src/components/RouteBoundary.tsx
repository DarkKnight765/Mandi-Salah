import { Component, type ReactNode } from 'react'
import PageState from './PageState'
import { useUi } from '../lib/i18n'

function BrokenPage() {
  const { lang } = useUi()
  const hi = lang === 'hi'
  return <PageState kind="error" title={hi ? 'यह पेज नहीं खुल पाया' : 'This page could not open'}
    detail={hi ? 'पेज फिर से खोलें या होम पर जाएँ।' : 'Reload this page or continue from home.'} retry={() => window.location.reload()} />
}

export default class RouteBoundary extends Component<{ children: ReactNode; fallback?: ReactNode }, { failed: boolean }> {
  state = { failed: false }
  static getDerivedStateFromError() {
    return { failed: true }
  }
  render() {
    return this.state.failed ? (this.props.fallback ?? <BrokenPage />) : this.props.children
  }
}
