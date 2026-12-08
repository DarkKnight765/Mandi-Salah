import { Link } from 'react-router'
import { useUi } from '../lib/i18n'

type Props =
  | { kind: 'loading'; title?: string }
  | { kind: 'error' | 'empty'; title: string; detail?: string; retry?: () => void; to?: string; linkLabel?: string }

export default function PageState(props: Props) {
  const { lang } = useUi()
  const hi = lang === 'hi'
  const waiting = props.kind === 'loading'
  return (
    <main className="page-state-shell">
      <div className="page-state surface" data-state={props.kind}>
        {waiting && <span className="page-state-spinner" aria-hidden="true" />}
        <div role={props.kind === 'error' ? 'alert' : 'status'}>
          <h1>{props.title ?? (hi ? 'पेज खुल रहा है…' : 'Opening page…')}</h1>
          {!waiting && props.detail && <p>{props.detail}</p>}
        </div>
        {!waiting && <div className="page-state-actions">
          {props.retry && <button type="button" className="action-filled" onClick={props.retry}>{hi ? 'फिर कोशिश करें' : 'Try again'}</button>}
          <Link className="action-outline" to={props.to ?? '/'}>{props.linkLabel ?? (hi ? 'होम पर जाएँ' : 'Go to home')}</Link>
        </div>}
      </div>
    </main>
  )
}
