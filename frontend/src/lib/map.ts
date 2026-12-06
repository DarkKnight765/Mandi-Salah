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
