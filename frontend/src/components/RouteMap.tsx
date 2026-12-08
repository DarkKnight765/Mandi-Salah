import * as maplibregl from 'maplibre-gl'
import { useEffect, useRef, useState } from 'react'
import { ASPHALT, REFLECT, STYLE, YELLOW, loadingChip, marker, settle, watchLoad, type LoadState } from '../lib/map'
import { useTheme } from '../lib/theme'

type Place = { lat: number; lon: number }
type Line = { type: 'LineString'; coordinates: [number, number][] }
// a 0 km trip (the farmer's place is the mandi's own town) would otherwise zoom to street level and show nothing
const FIT = { padding: 56, maxZoom: 12 }
const rgb = (c: number[]) => `rgb(${c.slice(0, 3).join(',')})`

/** The road from the farmer to the advised mandi, drawn by OSRM's public router (the same router the engine's road km
 *  come from) in the advised-route yellow. If it can't be reached in 8 s, a dashed straight line, and the note says so:
 *  a measured road is solid, an estimate is dashed, as everywhere in the app. */
export default function RouteMap({ from, to, region, straightNote, loading, failed }: {
  from: Place; to: Place; region: string; straightNote: string; loading: string; failed: string
}) {
  const ref = useRef<HTMLDivElement>(null)
  const { mode } = useTheme()     // a new look builds the map again in its own style
  const [straight, setStraight] = useState(false)
  const [state, setState] = useState<LoadState>('loading')
  // the page passes fresh objects on every render (a dialect switch, a language toggle): rebuild only when a point moves
  const [fromLat, fromLon, toLat, toLon] = [from.lat, from.lon, to.lat, to.lon]

  useEffect(() => {
    if (!ref.current) return
    const a: [number, number] = [fromLon, fromLat]
    const b: [number, number] = [toLon, toLat]
    setStraight(false)
    setState('loading')
    let live = true
    const abort = new AbortController()
    const timer = setTimeout(() => abort.abort(), 8000)
    const road: Promise<Line | undefined> = fetch(
      `https://router.project-osrm.org/route/v1/driving/${a.join(',')};${b.join(',')}?geometries=geojson`,
      { signal: abort.signal })
      .then((r) => r.json()).then((d) => d.routes?.[0]?.geometry).catch(() => undefined)

    const map = new maplibregl.Map({
      container: ref.current,
      style: STYLE[mode],
      bounds: new maplibregl.LngLatBounds(a, a).extend(b),
      fitBoundsOptions: FIT,
      attributionControl: { compact: true },
      cooperativeGestures: true,   // the page scrolls past the map; two fingers (or Ctrl) to zoom it
    })
    map.addControl(new maplibregl.NavigationControl({ showCompass: false }), 'top-right')
    watchLoad(map, setState)

    map.once('style.load', async () => {
      settle(map, mode)
      map.addImage('end-from', marker(22, REFLECT, ASPHALT, 4), { pixelRatio: 2 })
      map.addImage('end-to', marker(30, YELLOW, ASPHALT, 4), { pixelRatio: 2 })
      map.addSource('ends', {
        type: 'geojson',
        data: { type: 'FeatureCollection', features: [['from', a], ['to', b]].map(([end, c]) => (
          { type: 'Feature', geometry: { type: 'Point', coordinates: c as [number, number] }, properties: { end } })) },
      })
      map.addLayer({ id: 'ends', type: 'symbol', source: 'ends',
        // the mandi drawn over the farmer's square when the two sit together
        layout: { 'icon-image': ['concat', 'end-', ['get', 'end']], 'icon-allow-overlap': true,
          'symbol-sort-key': ['match', ['get', 'end'], 'to', 1, 0] } })

      const line = await road
      clearTimeout(timer)
      if (!live) return
      map.addSource('route', { type: 'geojson',
        data: { type: 'Feature', properties: {}, geometry: line ?? { type: 'LineString', coordinates: [a, b] } } })
      // an asphalt casing under the yellow keeps the route readable over the map's own roads
      map.addLayer({ id: 'route-casing', type: 'line', source: 'route', layout: { 'line-join': 'round', 'line-cap': 'round' },
        paint: { 'line-color': rgb(ASPHALT), 'line-width': 9 } }, 'ends')
      map.addLayer({ id: 'route', type: 'line', source: 'route', layout: { 'line-join': 'round', 'line-cap': line ? 'round' : 'butt' },
        paint: { 'line-color': rgb(YELLOW), 'line-width': 4.5, ...(line ? {} : { 'line-dasharray': [2, 2] }) } }, 'ends')
      if (line) {
        const box = new maplibregl.LngLatBounds(a, a)
        for (const c of line.coordinates) box.extend(c)
        map.fitBounds(box, { ...FIT, duration: 0 })
      } else setStraight(true)
    })
    return () => { live = false; clearTimeout(timer); abort.abort(); map.remove() }
  }, [fromLat, fromLon, toLat, toLon, mode])

  return (
    <>
      <div className="relative">
        <div ref={ref} role="region" aria-label={region} className="h-64 w-full overflow-hidden rounded-[10px] border-[1.5px] border-lane bg-asphalt-2 lg:h-72" />
        {state === 'loading' && <p role="status" className={loadingChip}>{loading}</p>}
      </div>
      {state === 'failed' && <p role="status" className="cap pt-1.5">{failed}</p>}
      {straight && <p className="cap pt-1.5">{straightNote}</p>}
    </>
  )
}
