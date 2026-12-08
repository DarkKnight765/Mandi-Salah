import { Link, useLocation } from 'react-router'
// The officials' map on the night road: a red square for a sale below MSP while buying is open (or well below nearby
// mandis), sized by the shortfall; an amber diamond, the warning sign's shape, for a price to check; a small white-edged
// square for any other mandi that reported. A mouse hovers for the card and clicks to open; a finger taps once for the
// card and again (or on its button) to open.
import * as maplibregl from 'maplibre-gl'
import { useEffect, useRef, useState } from 'react'
import type { Dashboard } from '../lib/api'
import { ASPHALT, BEACON, REFLECT, STOP, STYLE, loadingChip, marker, settle, watchLoad, type LoadState } from '../lib/map'

type Point = Dashboard['map'][number]
const UP_BOUNDS: [[number, number], [number, number]] = [[77.05, 23.85], [84.65, 30.42]]

export default function MandiMap({ points, name, label, onOpen, listHref, listLabel }: {
  listHref: string
  listLabel: string
  points: Point[]
  name: (market: string) => string
  label: { below: (gap: number) => string; low: (gap: number) => string; check: string; reported: string; region: string
    price: (price: number, date: string) => string; open: string; tap: string; loading: string; failed: string }
  onOpen: (market: string) => void
}) {
  const location = useLocation()
  const ref = useRef<HTMLDivElement>(null)
  const [state, setState] = useState<LoadState>('loading')
  // labels change with the language toggle; read them at click time so the map is rebuilt only when data changes
  const text = useRef({ name, label, onOpen })
  useEffect(() => { text.current = { name, label, onOpen } })

  useEffect(() => {
    if (!ref.current) return
    const map = new maplibregl.Map({
      container: ref.current,
      style: STYLE,
      bounds: UP_BOUNDS,
      fitBoundsOptions: { padding: 12 },
      attributionControl: { compact: true },
      cooperativeGestures: true,   // the page scrolls past the map; two fingers (or Ctrl) to zoom it
    })
    map.addControl(new maplibregl.NavigationControl({ showCompass: false }), 'top-right')
    watchLoad(map, setState)

    map.once('style.load', () => {
      settle(map)
      map.addImage('m-reported', marker(16, ASPHALT, REFLECT, 3), { pixelRatio: 2 })
      map.addImage('m-check', marker(30, BEACON, ASPHALT, 2.5, 'diamond'), { pixelRatio: 2 })
      map.addImage('m-below', marker(24, STOP, ASPHALT, 2), { pixelRatio: 2 })
      map.addSource('mandis', {
        type: 'geojson',
        data: {
          type: 'FeatureCollection',
          features: points.map((p) => ({
            type: 'Feature',
            geometry: { type: 'Point', coordinates: [p.lon, p.lat] },
            properties: { market: p.market, district: p.district, gap: p.below_gap ?? p.low_gap ?? 0, price: p.price, date: p.date,
              kind: p.below_gap ? 'below' : p.low_gap ? 'low' : p.unusual ? 'check' : 'reported' },
          })),
        },
      })
      // drawn bottom to top, so a shortfall is never hidden under a plain mandi
      map.addLayer({ id: 'reported', type: 'symbol', source: 'mandis', filter: ['==', ['get', 'kind'], 'reported'],
        layout: { 'icon-image': 'm-reported', 'icon-allow-overlap': true } })
      map.addLayer({ id: 'check', type: 'symbol', source: 'mandis', filter: ['==', ['get', 'kind'], 'check'],
        layout: { 'icon-image': 'm-check', 'icon-allow-overlap': true, 'icon-size': 0.85 } })
      map.addLayer({ id: 'below', type: 'symbol', source: 'mandis', filter: ['in', ['get', 'kind'], ['literal', ['below', 'low']]],
        layout: { 'icon-image': 'm-below', 'icon-allow-overlap': true,
          'icon-size': ['interpolate', ['linear'], ['get', 'gap'], 0, 0.75, 300, 1, 700, 1.3] } })

      const touch = window.matchMedia('(hover: none)').matches
      const card = new maplibregl.Popup({ closeButton: false, closeOnClick: false, maxWidth: '260px', offset: 10 })
      let shown = ''
      const show = (f: maplibregl.MapGeoJSONFeature) => {
        if (f.geometry.type !== 'Point') return
        const p = f.properties as { market: string; district: string; gap: number; kind: string; price: number; date: string }
        const { name, label } = text.current
        const box = document.createElement('div')       // built from text nodes: no HTML injection from data
        const title = document.createElement('b')
        title.textContent = name(p.market)
        const sub = document.createElement('span')
        sub.textContent = ` ${p.district}`
        sub.style.color = 'var(--color-muted)'
        const price = document.createElement('div')
        price.textContent = label.price(p.price, p.date)
        const line = document.createElement('div')
        line.textContent = p.kind === 'below' ? label.below(p.gap) : p.kind === 'low' ? label.low(p.gap)
          : p.kind === 'check' ? label.check : label.reported
        if (p.kind !== 'reported') line.style.color = p.kind === 'check' ? 'var(--color-beacon)' : 'var(--color-stop)'
        const hint = document.createElement(touch ? 'button' : 'div')
        hint.className = touch ? 'map-open' : 'map-hint'
        hint.textContent = touch ? label.tap : label.open
        if (touch) hint.addEventListener('click', () => text.current.onOpen(p.market))
        box.append(title, sub, price, line, hint)
        card.setLngLat(f.geometry.coordinates as [number, number]).setDOMContent(box).addTo(map)
        shown = p.market
      }
      const hide = () => { card.remove(); shown = '' }
      const layers = ['below', 'check', 'reported']
      // the mandi under the pointer; for a finger, the nearest within 16 px (a marker is only 8-14 px wide)
      const at = (pt: maplibregl.Point) => {
        const r = touch ? 16 : 0
        const away = (f: maplibregl.MapGeoJSONFeature) =>
          f.geometry.type === 'Point' ? map.project(f.geometry.coordinates as [number, number]).dist(pt) : Infinity
        return map.queryRenderedFeatures([[pt.x - r, pt.y - r], [pt.x + r, pt.y + r]], { layers })
          .reduce<maplibregl.MapGeoJSONFeature | undefined>((best, f) => (!best || away(f) < away(best) ? f : best), undefined)
      }
      if (!touch) {
        for (const layer of layers) {
          map.on('mouseenter', layer, (e: maplibregl.MapLayerMouseEvent) => {
            const f = e.features?.[0]
            if (!f) return
            map.getCanvas().style.cursor = 'pointer'
            show(f)
          })
          map.on('mouseleave', layer, () => { map.getCanvas().style.cursor = ''; hide() })
        }
      }
      // one handler for the whole map, so overlapping markers open one page, not one per layer
      map.on('click', (e: maplibregl.MapMouseEvent) => {
        const f = at(e.point)
        if (!f) return hide()
        const market = f.properties.market as string
        if (touch && market !== shown) return show(f)
        text.current.onOpen(market)
      })
    })
    return () => map.remove()
  }, [points])

  return (
    <>
      <div className="relative" hidden={state === 'failed'}>
        <div ref={ref} role="region" aria-label={label.region}
             className="h-80 w-full overflow-hidden rounded-[10px] border-[1.5px] border-lane bg-asphalt-2 lg:h-[30rem]" />
        {state === 'loading' && <p role="status" className={loadingChip}>{label.loading}</p>}
      </div>
      {state === 'failed' && <div className="surface p-4">
        <p role="status" className="font-semibold">{label.failed}</p>
        <Link className="action-outline mt-3" to={listHref} state={location.state}>{listLabel}</Link>
      </div>}
    </>
  )
}
