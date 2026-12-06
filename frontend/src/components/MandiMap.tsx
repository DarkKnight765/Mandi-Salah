import * as maplibregl from 'maplibre-gl'
import { useEffect, useRef } from 'react'
import type { Dashboard } from '../lib/api'
import { GOLD, INK, PAPER, RED, WHITE, square } from '../lib/map'

type Point = Dashboard['map'][number]
const UP_BOUNDS: [[number, number], [number, number]] = [[77.05, 23.85], [84.65, 30.42]]

export default function MandiMap({ points, name, label, onOpen }: {
  points: Point[]
  name: (market: string) => string
  label: { below: (gap: number) => string; low: (gap: number) => string; check: string; reported: string; region: string
    price: (price: number, date: string) => string; open: string }
  onOpen: (market: string) => void
}) {
  const ref = useRef<HTMLDivElement>(null)
  // labels change with the language toggle; read them at click time so the map is rebuilt only when data changes
  const text = useRef({ name, label, onOpen })
  text.current = { name, label, onOpen }

  useEffect(() => {
    if (!ref.current) return
    const map = new maplibregl.Map({
      container: ref.current,
      style: 'https://tiles.openfreemap.org/styles/positron',   // free, no key; OpenStreetMap data
      bounds: UP_BOUNDS,
      fitBoundsOptions: { padding: 12 },
      attributionControl: { compact: true },
      cooperativeGestures: true,   // the page scrolls past the map; two fingers (or Ctrl) to zoom it
    })
    map.addControl(new maplibregl.NavigationControl({ showCompass: false }), 'top-right')

    map.on('load', () => {
      if (map.getLayer('background')) map.setPaintProperty('background', 'background-color', PAPER)
      map.addImage('sq-reported', square(20, INK, WHITE, 2), { pixelRatio: 2 })   // solid ink: white vanished on the pale map
      map.addImage('sq-check', square(24, GOLD, INK, 3), { pixelRatio: 2 })
      map.addImage('sq-below', square(24, RED, null), { pixelRatio: 2 })
      map.addSource('mandis', {
        type: 'geojson',
        data: {
          type: 'FeatureCollection',
          features: points.map((p) => ({
            type: 'Feature',
            geometry: { type: 'Point', coordinates: [p.lon, p.lat] },
            properties: { market: p.market, district: p.district, gap: p.below_gap ?? p.low_gap ?? 0, unusual: p.unusual,
              price: p.price, date: p.date,
              kind: p.below_gap ? 'below' : p.low_gap ? 'low' : p.unusual ? 'check' : 'reported' },
          })),
        },
      })
      // drawn bottom to top, so a shortfall is never hidden under a plain mandi
      map.addLayer({ id: 'reported', type: 'symbol', source: 'mandis', filter: ['==', ['get', 'kind'], 'reported'],
        layout: { 'icon-image': 'sq-reported', 'icon-allow-overlap': true } })
      map.addLayer({ id: 'check', type: 'symbol', source: 'mandis', filter: ['==', ['get', 'kind'], 'check'],
        layout: { 'icon-image': 'sq-check', 'icon-allow-overlap': true, 'icon-size': 0.8 } })
      map.addLayer({ id: 'below', type: 'symbol', source: 'mandis', filter: ['in', ['get', 'kind'], ['literal', ['below', 'low']]],
        layout: { 'icon-image': 'sq-below', 'icon-allow-overlap': true,
          'icon-size': ['interpolate', ['linear'], ['get', 'gap'], 0, 0.75, 300, 1, 700, 1.3] } })

      // hover: a card with the mandi's name, latest price and status; click (or tap): open the mandi's page
      const card = new maplibregl.Popup({ closeButton: false, closeOnClick: false, maxWidth: '260px', offset: 10 })
      for (const layer of ['reported', 'check', 'below']) {
        map.on('mouseenter', layer, (e: maplibregl.MapLayerMouseEvent) => {
          const f = e.features?.[0]
          if (!f || f.geometry.type !== 'Point') return
          map.getCanvas().style.cursor = 'pointer'
          const p = f.properties as { market: string; district: string; gap: number; kind: string; price: number; date: string }
          const { name, label } = text.current
          const box = document.createElement('div')       // built from text nodes: no HTML injection from data
          const title = document.createElement('b')
          title.textContent = name(p.market)
          const sub = document.createElement('span')
          sub.textContent = ` ${p.district}`
          const price = document.createElement('div')
          price.textContent = label.price(p.price, p.date)
          const line = document.createElement('div')
          line.textContent = p.kind === 'below' ? label.below(p.gap) : p.kind === 'low' ? label.low(p.gap)
            : p.kind === 'check' ? label.check : label.reported
          const hint = document.createElement('div')
          hint.className = 'map-hint'
          hint.textContent = label.open
          box.append(title, sub, price, line, hint)
          card.setLngLat(f.geometry.coordinates as [number, number]).setDOMContent(box).addTo(map)
        })
        map.on('mouseleave', layer, () => { map.getCanvas().style.cursor = ''; card.remove() })
        map.on('click', layer, (e: maplibregl.MapLayerMouseEvent) => {
          const market = e.features?.[0]?.properties?.market
          if (typeof market === 'string') text.current.onOpen(market)
        })
      }
    })
    return () => map.remove()
  }, [points])

  return <div ref={ref} role="region" aria-label={label.region} className="h-80 w-full border border-rule lg:h-[30rem]" />
}
