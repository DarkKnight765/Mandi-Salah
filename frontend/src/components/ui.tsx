// The highway world's base pieces: sign panels, source plates, milestone tablets, the road-sign icon set, notes and a
// segmented control. Every control stays a standard one (button, select, input); the world lends type and colour.
import { useRef, type ReactNode } from 'react'
import { useArrive } from '../lib/motion'

type Tone = 'green' | 'blue' | 'quiet'

/** A road sign: real corners, a white inset border, white type. `arrive` replays its entrance when it changes. */
export function Sign({ tone = 'green', arrive, className = '', children, ...rest }: {
  tone?: Tone; arrive?: unknown; className?: string; children: ReactNode
} & React.HTMLAttributes<HTMLElement>) {
  const ref = useRef<HTMLElement>(null)
  useArrive(ref, arrive)
  const t = tone === 'blue' ? 'sign-blue' : tone === 'quiet' ? 'sign-quiet' : ''
  return (
    <section ref={ref} className={`sign ${t} ${className}`} {...rest}>
      {children}
      <span aria-hidden="true" className="sheen" />
    </section>
  )
}

/** A supplementary plate: the source and date of a figure, or "assumed" (amber). */
export function Plate({ assumed, children, className = '' }: { assumed?: boolean; children: ReactNode; className?: string }) {
  return <span className={`plate ${assumed ? 'plate-assumed' : ''} ${className}`}>{children}</span>
}

/** A milestone tablet: a white stone with a rounded top, carrying a rank; the advised one wears the yellow cap. */
export function Milestone({ n, lit, className = '' }: { n: number | string; lit?: boolean; className?: string }) {
  return (
    <span aria-hidden="true"
          className={`relative inline-flex h-9 w-7 shrink-0 flex-col items-center justify-end overflow-hidden stone-edge rounded-t-full rounded-b-[3px] bg-stone pb-0.5 text-[0.95rem] font-extrabold leading-none text-ink ${className}`}>
      <span className={`absolute inset-x-0 top-0 h-3 ${lit ? 'bg-milestone' : 'bg-[#bfbeb6]'}`} />
      {n}
    </span>
  )
}

const P = { fill: 'none', stroke: 'currentColor', strokeWidth: 2, strokeLinecap: 'square' as const, strokeLinejoin: 'miter' as const }

/** The road-sign icon set, drawn in one weight. `turn` rotates the arrow (degrees, 0 = up). */
export function Icon({ name, className = 'size-5', turn = 0 }: { name: IconName; className?: string; turn?: number }) {
  const body: Record<IconName, ReactNode> = {
    // a direction-sign arrow: a broad shaft and a triangular head
    arrow: <path d="M12 2.5 19.5 10h-4.6v11.5H9.1V10H4.5z" fill="currentColor" />,
    pause: <><rect x="6" y="4.5" width="4" height="15" fill="currentColor" /><rect x="14" y="4.5" width="4" height="15" fill="currentColor" /></>,
    snow: <path d="M12 2.5v19M3.8 7.25l16.4 9.5M3.8 16.75l16.4-9.5M9.5 4.2 12 6.2l2.5-2M9.5 19.8l2.5-2 2.5 2" {...P} />,
    info: <><circle cx="12" cy="12" r="9.5" {...P} /><path d="M12 10.5v6.5M12 7v.01" {...P} strokeWidth={2.5} /></>,
    rupee: <path d="M7 4.5h10M7 9h10M9.5 4.5c3.6 0 5.6 1.5 5.6 4.5s-2 4.5-5.6 4.5H7.5l7 7" {...P} />,
    mic: <><rect x="9" y="2.5" width="6" height="11" rx="3" {...P} /><path d="M5.5 11a6.5 6.5 0 0 0 13 0M12 17.5v3.5" {...P} /></>,
    speaker: <><path d="M3.5 9h4l5-4.5v15l-5-4.5h-4z" fill="currentColor" /><path d="M16 8.5a5 5 0 0 1 0 7M18.5 5.5a9 9 0 0 1 0 13" {...P} /></>,
    stop: <><rect x="6" y="6" width="12" height="12" fill="currentColor" /></>,
    warn: <><path d="M12 3 22 20.5H2z" fill="currentColor" /><path d="M12 9.5v5.5M12 17.5v.01" stroke="var(--color-asphalt)" strokeWidth={2.4} strokeLinecap="square" /></>,
    pin: <><path d="M12 21.5s7-6.4 7-12a7 7 0 0 0-14 0c0 5.6 7 12 7 12z" {...P} /><circle cx="12" cy="9.5" r="2.5" fill="currentColor" /></>,
    phone: <path d="M5 3.5h4l1.6 4.6-2.4 1.6a11 11 0 0 0 6.1 6.1l1.6-2.4 4.6 1.6v4a2 2 0 0 1-2.2 2C10.6 20.5 3.5 13.4 3 5.7A2 2 0 0 1 5 3.5z" {...P} />,
    out: <path d="M14 4h6v6M20 4l-9 9M18 14v6H4V6h6" {...P} />,
    check: <path d="m4.5 12.5 5 5 10-11" {...P} strokeWidth={2.5} />,
    chevron: <path d="m9 5 7 7-7 7" {...P} />,
    camera: <><path d="M3 7.5h4l2-3h6l2 3h4v12H3z" {...P} /><circle cx="12" cy="13" r="3.5" {...P} /></>,
    sun: <><circle cx="12" cy="12" r="4" {...P} /><path d="M12 2.5v2.5M12 19v2.5M2.5 12H5M19 12h2.5M5.3 5.3l1.8 1.8M16.9 16.9l1.8 1.8M5.3 18.7l1.8-1.8M16.9 7.1l1.8-1.8" {...P} /></>,
    moon: <path d="M19.5 14.5A8 8 0 0 1 9.5 4.5a8 8 0 1 0 10 10z" {...P} />,
    sprout: <path d="M12 21.5V11M12 11c0-3.6-2.4-6-6.5-6 0 3.9 2.6 6 6.5 6zM12 14c0-3.4 2.3-5.5 6.5-5.5 0 3.7-2.6 5.5-6.5 5.5z" {...P} />,
  }
  return (
    <svg aria-hidden="true" viewBox="0 0 24 24" className={`shrink-0 ${className}`}
         style={turn ? { transform: `rotate(${turn}deg)` } : undefined}>{body[name]}</svg>
  )
}
export type IconName = 'arrow' | 'pause' | 'snow' | 'info' | 'rupee' | 'mic' | 'speaker' | 'stop' | 'warn' | 'pin' | 'phone' |
  'out' | 'check' | 'chevron' | 'camera' | 'sun' | 'moon' | 'sprout'

/** A note: caution (amber, the warning-sign mark), a stop (a shortfall or an error), or plain information. */
export function Note({ kind = 'info', children, className = '', role = 'note' }: {
  kind?: 'info' | 'caution' | 'stop'; children: ReactNode; className?: string; role?: string
}) {
  const icon = kind === 'info' ? <Icon name="info" className="mt-0.5 size-[18px] text-muted" />
    : <Icon name="warn" className={`mt-0.5 size-[18px] ${kind === 'caution' ? 'text-caution' : 'text-stop'}`} />
  return (
    <div role={role} className={`note ${kind === 'caution' ? 'note-caution' : kind === 'stop' ? 'note-stop' : ''} ${className}`}>
      {icon}<div className="min-w-0">{children}</div>
    </div>
  )
}

/** One choice of a few, as pressed buttons (the dialect, the interface language, the crop). */
export function Segmented<T extends string>({ label, value, options, onChange, busy, className = '' }: {
  label: string; value: T; options: [T, string, string?][]; onChange: (v: T) => void; busy?: T | null; className?: string
}) {
  return (
    <div role="group" aria-label={label} className={`seg ${className}`}>
      {options.map(([v, text, lang]) => (
        <button key={v} type="button" lang={lang} aria-pressed={value === v} disabled={busy != null}
                onClick={() => v !== value && onChange(v)}>
          {busy === v ? '…' : text}
        </button>
      ))}
    </div>
  )
}

/** A page's own frame: the width a task needs, never wider. */
export function Page({ wide, children, className = '', busy }: { wide?: boolean; children: ReactNode; className?: string; busy?: boolean }) {
  return (
    <main id="main" aria-busy={busy || undefined}
          className={`mx-auto w-full px-4 pt-5 pb-16 sm:px-6 ${wide ? 'max-w-[74rem]' : 'max-w-[44rem]'} ${className}`}>
      {children}
    </main>
  )
}

export function Title({ children, sub }: { children: ReactNode; sub?: ReactNode }) {
  return (
    <header className="mb-6">
      <h1 className="text-[2rem] font-extrabold leading-[1.1] tracking-[-0.015em] sm:text-[2.5rem]">{children}</h1>
      {sub && <p className="mt-2 max-w-[62ch] text-[1.0625rem] text-muted">{sub}</p>}
    </header>
  )
}

/** A loading line: a lane dash running, under reduced motion a still dash. */
export function Loading({ children }: { children: ReactNode }) {
  return (
    <p role="status" className="flex items-center gap-3 text-muted">
      <span aria-hidden="true" className="relative block h-1 w-16 overflow-hidden rounded-full bg-lane">
        <span className="absolute inset-y-0 left-0 w-6 rounded-full bg-reflect/70 motion-safe:animate-[dash_1.1s_linear_infinite]" />
      </span>
      {children}
    </p>
  )
}

/** Google Maps directions from a point to a point (or to a place looked up by name). */
export const directionsUrl = (from: { lat: number; lon: number }, to: { lat: number; lon: number } | string) =>
  'https://www.google.com/maps/dir/?' + new URLSearchParams({
    api: '1', travelmode: 'driving', origin: `${from.lat},${from.lon}`,
    destination: typeof to === 'string' ? to : `${to.lat},${to.lon}`,
  })

/** compass bearing from a to b, degrees clockwise from north */
export function bearing(a: { lat: number; lon: number }, b: { lat: number; lon: number }) {
  const r = Math.PI / 180
  const y = Math.sin((b.lon - a.lon) * r) * Math.cos(b.lat * r)
  const x = Math.cos(a.lat * r) * Math.sin(b.lat * r) - Math.sin(a.lat * r) * Math.cos(b.lat * r) * Math.cos((b.lon - a.lon) * r)
  return (Math.atan2(y, x) / r + 360) % 360
}
const COMPASS_EN = ['north', 'north-east', 'east', 'south-east', 'south', 'south-west', 'west', 'north-west']
const COMPASS_HI = ['उत्तर', 'उत्तर-पूर्व', 'पूर्व', 'दक्षिण-पूर्व', 'दक्षिण', 'दक्षिण-पश्चिम', 'पश्चिम', 'उत्तर-पश्चिम']
export const compass = (deg: number, lang: 'en' | 'hi') => (lang === 'hi' ? COMPASS_HI : COMPASS_EN)[Math.round(deg / 45) % 8]
