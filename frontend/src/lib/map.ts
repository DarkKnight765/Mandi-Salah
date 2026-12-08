// What both maps share: MapLibre's worker and stylesheet, the night-road inks, and the marker shapes.
import * as maplibregl from 'maplibre-gl'
import 'maplibre-gl/dist/maplibre-gl.css'
import workerUrl from 'maplibre-gl/dist/maplibre-gl-worker.mjs?url'

export type RGBA = [number, number, number, number]

// the world's inks (index.css tokens), as pixels for MapLibre's marker images
export const ASPHALT: RGBA = [16, 18, 20, 255]
export const REFLECT: RGBA = [245, 244, 238, 255]
export const YELLOW: RGBA = [255, 194, 14, 255]
export const STOP: RGBA = [229, 56, 59, 255]
export const BEACON: RGBA = [255, 154, 31, 255]
export const GROUND = '#101214'
// free, no key; OpenStreetMap data. The night road gets the dark map, the day road the pale one
export const STYLE = { night: 'https://tiles.openfreemap.org/styles/dark', day: 'https://tiles.openfreemap.org/styles/positron' }

// a bundled app must point MapLibre at its worker file once (MapLibre 6 docs, Vite 8 / Rolldown snippet)
maplibregl.setWorkerUrl(workerUrl)

export type LoadState = 'loading' | 'ready' | 'failed'

/** The base map's tiles can take 20 s on a slow phone connection, and until they arrive the box is blank: report
 *  'ready' once they have, or 'failed' if a tile or the style failed first (MapLibre still fires 'load' after failed
 *  tiles, so a failure stays). Our own markers and lines go on at 'style.load', before the tiles. */
export function watchLoad(map: maplibregl.Map, set: (s: LoadState) => void) {
  let loaded = false, failed = false
  set('loading')     // a rebuilt map (new points) starts over: label on until its tiles arrive
  map.on('error', () => { if (!loaded) { failed = true; set('failed') } })
  map.once('load', () => { loaded = true; if (!failed) set('ready') })
}

/** the dark style, settled onto our asphalt so the map's ground matches the page (the pale one keeps its own) */
export function settle(map: maplibregl.Map, mode: 'night' | 'day') {
  if (mode === 'night' && map.getLayer('background')) map.setPaintProperty('background', 'background-color', GROUND)
}

export const loadingChip = 'pointer-events-none absolute left-2 top-2 rounded border border-edge bg-asphalt-2 px-2 py-1 text-xs text-muted'

/** A marker image drawn at 2x: a square, or a diamond (the warning sign's shape), with an optional border. */
export function marker(size: number, fill: RGBA | null, border: RGBA | null, borderWidth = 0, shape: 'square' | 'diamond' = 'square') {
  const data = new Uint8Array(size * size * 4)
  const h = (size - 1) / 2
  for (let y = 0; y < size; y++) {
    for (let x = 0; x < size; x++) {
      let edge: boolean
      if (shape === 'diamond') {
        const d = Math.abs(x - h) + Math.abs(y - h)
        if (d > h) continue
        edge = d > h - borderWidth * 1.4
      } else edge = x < borderWidth || y < borderWidth || x >= size - borderWidth || y >= size - borderWidth
      const c = edge && border ? border : fill
      if (c) data.set(c, (y * size + x) * 4)
    }
  }
  return { width: size, height: size, data }
}
