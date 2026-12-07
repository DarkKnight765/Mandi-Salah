// What both maps share: MapLibre's worker and stylesheet, the world's inks, the square marker.
import * as maplibregl from 'maplibre-gl'
import 'maplibre-gl/dist/maplibre-gl.css'
import workerUrl from 'maplibre-gl/dist/maplibre-gl-worker.mjs?url'

export type RGBA = [number, number, number, number]

// the world's inks (index.css tokens), as pixels for MapLibre's marker images
export const INK: RGBA = [22, 20, 18, 255]
export const RED: RGBA = [193, 18, 31, 255]
export const GOLD: RGBA = [242, 169, 0, 255]
export const PAPER = '#fbfaf6'
export const WHITE: RGBA = [251, 250, 246, 255]   // PAPER, as pixels

// a bundled app must point MapLibre at its worker file once (MapLibre 6 docs, Vite 8 / Rolldown snippet)
maplibregl.setWorkerUrl(workerUrl)

export type LoadState = 'loading' | 'ready' | 'failed'

/** The base map's tiles can take 20 s on a slow phone connection, and until they arrive the box is blank grey: report
 *  'ready' once they have, or 'failed' if a tile or the style failed first (MapLibre still fires 'load' after failed
 *  tiles, so a failure stays). Our own markers and lines go on at 'style.load', before the tiles. */
export function watchLoad(map: maplibregl.Map, set: (s: LoadState) => void) {
  let loaded = false, failed = false
  map.on('error', () => { if (!loaded) { failed = true; set('failed') } })
  map.once('load', () => { loaded = true; if (!failed) set('ready') })
}

export const loadingChip = 'pointer-events-none absolute left-2 top-2 border border-rule bg-paper px-2 py-1 text-xs text-muted'

/** A square marker (the world's cell, never a round pin): optional fill, optional border, drawn at 2x for sharpness. */
export function square(size: number, fill: RGBA | null, border: RGBA | null, borderWidth = 0) {
  const data = new Uint8Array(size * size * 4)
  for (let y = 0; y < size; y++) {
    for (let x = 0; x < size; x++) {
      const edge = x < borderWidth || y < borderWidth || x >= size - borderWidth || y >= size - borderWidth
      const c = edge && border ? border : fill
      if (c) data.set(c, (y * size + x) * 4)
    }
  }
  return { width: size, height: size, data }
}
