import { Link } from 'react-router'

type Reading = { label: string; value: string; note?: string; href?: string; action?: string; tone?: "primary" | "info" | "caution" }

export default function MarketStats({ readings }: { readings: Reading[] }) {
  return (
    <dl className="market-stats">
      {readings.map(({ label, value, note, tone, href, action }) => (
        <div key={label} data-tone={tone}>
          <dt>{label}</dt>
          <dd>{value}</dd>
          {note && <dd className="stat-note">{note}</dd>}
          {href && action && <dd className="stat-action"><Link to={href}>{action} <span aria-hidden="true">→</span></Link></dd>}
        </div>
      ))}
    </dl>
  )
}
