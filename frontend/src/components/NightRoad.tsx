// The page's one background layer: a highway in perspective on a single canvas, by night or by day, through a crop's
// field when one is chosen. Lane dashes, road studs, kilometre stones and the nearest rows of the crop flow toward the
// horizon; a route change sends the road forward faster for a moment.
// Budget: GSAP's ticker, at most 30 frames a second, at most 1.5 device pixels per CSS pixel, nothing drawn while the
// tab is hidden or the canvas is off screen, and one finished frame (no loop) under reduced motion. Inside the content column the
// road is veiled in the ground's colour: at night no pixel there is lighter than sRGB ~70, by day none darker than
// ~180, so every text pair keeps at least 4.5:1 in either look.
import { useEffect, useRef } from 'react'
import { loadMotion } from '../lib/motion'
import { GROUND, useTheme, type Field, type Mode } from '../lib/theme'

const FRAME_MS = 1000 / 30
const DIM = 0.58             // how much of the road's light the column takes away
const HALF = 10.5            // carriageway half-width, m: six lanes, so the outer lane lines run beside any column
const LANES = [-7, -3.5, 0, 3.5, 7] // dashed lane lines, m from the centre
const PERIOD = 12, DASH = 3  // lane-dash rhythm, m
const STONE_EVERY = 60       // a kilometre stone on the verge every 60 m (a stylised spacing)
const FAR = 260              // visible depth, m
const ROW = 1.6              // crop-row spacing, m
const PLANT_ROWS = 4         // rows each side whose plants move with the road (the rest are drawn once)
const PLANT_EVERY = 2, PLANT_FAR = 110  // plant spacing along a row and how far they are drawn, m

// the road's light by night and by day; the veil is the ground's own colour (GROUND), so the column matches the page
type Palette = { sky: [string, string]; verge: string; road: string; line: string; edgeA: number; dashA: number
  glow: string; glowA: number; poolA: number; veilA: number; studA: number; stoneA: number }
const LIGHT: Record<Mode, Palette> = {
  night: { sky: ['#0a0d12', '#141820'], verge: '#0c0e10', road: '#16191c', line: '245, 244, 238', edgeA: 0.3, dashA: 0.5,
           glow: '255, 214, 140', glowA: 0.10, poolA: 0.07, veilA: 0.58, studA: 1, stoneA: 0.5 },
  day: { sky: ['#a9c7e0', '#e4ebec'], verge: '#d6d3c4', road: '#a6a8a5', line: '255, 255, 255', edgeA: 0.9, dashA: 0.95,
         glow: '255, 250, 225', glowA: 0.45, poolA: 0, veilA: 0.76, studA: 0.3, stoneA: 0.85 },
}
// a crop's field on the verges: the soil or water between rows, the rows, the plants, and a flower or ear on top.
// Night inks stay at or under sRGB ~140, so the veiled column keeps its ceiling of ~70
type Crop = { base: string; row: string; plant: string; top?: string }
const FIELD: Record<Exclude<Field, 'plain'>, Record<Mode, Crop>> = {
  paddy: { night: { base: '#0a1310', row: '#12241b', plant: '#2f5c3e', top: '#3d7350' },
           day: { base: '#b7d3c4', row: '#8dbd7a', plant: '#4e8c3c', top: '#6aa84f' } },
  wheat: { night: { base: '#130f09', row: '#221a0e', plant: '#5e4a1f', top: '#7d6328' },
           day: { base: '#e2cd8c', row: '#d4b45e', plant: '#b88d34', top: '#c99a35' } },
  mustard: { night: { base: '#0d1109', row: '#172012', plant: '#2c4421', top: '#8a7a1c' },
             day: { base: '#9fb85a', row: '#88a646', plant: '#5f8a2e', top: '#f2d43a' } },
  potato: { night: { base: '#110c08', row: '#1f1610', plant: '#25421f' },
            day: { base: '#bda283', row: '#a58668', plant: '#5c8a3c' } },
}
type Look = { mode: Mode; field: Field }
const rgbOf = (hex: string) => [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16)).join(', ')

type Geometry = { w: number; h: number; hy: number; cx: number; f: number; cam: number }

function geometry(w: number, h: number): Geometry {
  const hy = h * (w < 640 ? 0.25 : 0.3)
  // the eye's height is set so the road at the bottom edge spans about 1.25 screen widths: one clear vanishing road on
  // a projector, a laptop or a phone held upright
  const cam = ((HALF + 0.6) * (h - hy)) / (0.62 * w)
  return { w, h, hy, cx: w * 0.5, f: h * 1.05, cam }
}

// a painted line on the road between two depths, its width in metres (a trapezoid, so it narrows with distance)
function stripe(ctx: CanvasRenderingContext2D, g: Geometry, x: number, hw: number, z0: number, z1: number) {
  ctx.beginPath()
  ctx.moveTo(sx(g, x - hw, z0), sy(g, z0))
  ctx.lineTo(sx(g, x + hw, z0), sy(g, z0))
  ctx.lineTo(sx(g, x + hw, z1), sy(g, z1))
  ctx.lineTo(sx(g, x - hw, z1), sy(g, z1))
  ctx.fill()
}
const sy = (g: Geometry, z: number) => g.hy + (g.cam * g.f) / z
const sx = (g: Geometry, x: number, z: number) => g.cx + (x * g.f) / z
const fog = (z: number) => Math.max(0, 1 - z / FAR) ** 1.3

function paintStatic(ctx: CanvasRenderingContext2D, g: Geometry, grain: CanvasPattern | null, look: Look) {
  const { w, h, hy, cx } = g
  const p = LIGHT[look.mode]
  const crop = look.field === 'plain' ? null : FIELD[look.field][look.mode]
  // sky, the horizon's glow (sodium haze by night, sun haze by day), the verge
  const sky = ctx.createLinearGradient(0, 0, 0, hy)
  sky.addColorStop(0, p.sky[0])
  sky.addColorStop(1, p.sky[1])
  ctx.fillStyle = sky
  ctx.fillRect(0, 0, w, hy)
  ctx.fillStyle = crop?.base ?? p.verge
  ctx.fillRect(0, hy, w, h - hy)
  // the field's rows run beside the road to the horizon: drawn once, they meet at the vanishing point
  if (crop) {
    const zNear0 = (g.cam * g.f) / (h - hy) * 0.6
    ctx.fillStyle = crop.row
    for (let k = 0; k < 150; k++) {
      const x = HALF + 2 + k * ROW
      const z0 = Math.max(zNear0, (x - 0.4) * g.f / (w / 2 + 40))   // where the row comes on screen
      if (z0 >= FAR) break
      for (const side of [-1, 1]) stripe(ctx, g, side * x, ROW * 0.24, z0, FAR)
    }
  }
  const glow = ctx.createRadialGradient(cx, hy, 0, cx, hy, Math.max(w, h) * 0.45)
  glow.addColorStop(0, `rgba(${p.glow}, ${p.glowA})`)
  glow.addColorStop(1, `rgba(${p.glow}, 0)`)
  ctx.fillStyle = glow
  ctx.fillRect(0, 0, w, h)

  // the carriageway, its aggregate grain, and the solid edge lines
  const zNear = (g.cam * g.f) / (h - hy) * 0.6
  const road = new Path2D()
  road.moveTo(sx(g, -HALF - 0.6, FAR), sy(g, FAR))
  road.lineTo(sx(g, HALF + 0.6, FAR), sy(g, FAR))
  road.lineTo(sx(g, HALF + 0.6, zNear), sy(g, zNear))
  road.lineTo(sx(g, -HALF - 0.6, zNear), sy(g, zNear))
  road.closePath()
  ctx.fillStyle = p.road
  ctx.fill(road)
  if (grain) {
    ctx.save()
    ctx.clip(road)
    ctx.fillStyle = grain
    ctx.fillRect(0, hy, w, h - hy)
    ctx.restore()
  }
  // the solid edge lines, fading into the distance in steps
  for (let z = zNear; z < FAR; z += 20) {
    ctx.fillStyle = `rgba(${p.line}, ${p.edgeA * fog(z)})`
    for (const side of [-1, 1]) stripe(ctx, g, side * (HALF - 0.3), 0.1, z, Math.min(FAR, z + 20.5))
  }
  // the headlights' pool on the near road (none by day)
  if (p.poolA > 0) {
    const pool = ctx.createRadialGradient(cx, h * 1.05, 0, cx, h * 1.05, h * 0.7)
    pool.addColorStop(0, `rgba(255, 244, 214, ${p.poolA})`)
    pool.addColorStop(1, 'rgba(255, 244, 214, 0)')
    ctx.fillStyle = pool
    ctx.fillRect(0, hy, w, h - hy)
  }
}

// the crop beside the road: a plant every PLANT_EVERY m along the nearest rows, moving with the road. Rectangles only,
// so a frame stays cheap: a stalk, and on top an ear (wheat), a flower (mustard) or a leaf (paddy); potato is a low clump
function paintCrop(ctx: CanvasRenderingContext2D, g: Geometry, travel: number, field: Exclude<Field, 'plain'>, c: Crop, zMin: number) {
  const shift = travel % PLANT_EVERY
  for (let k = 0; k * PLANT_EVERY < PLANT_FAR; k++) {
    const z = k * PLANT_EVERY + shift
    if (z < zMin * 1.6) continue
    const fade = fog(z) * Math.max(0, 1 - z / PLANT_FAR)
    if (fade <= 0.04) continue
    const px = (0.55 * g.f) / z           // a plant about 55 cm tall
    if (px < 1.5) continue
    const base = sy(g, z)
    ctx.globalAlpha = Math.min(1, 1.4 * fade)
    for (let r = 0; r < PLANT_ROWS; r++) {
      for (const side of [-1, 1]) {
        const x = sx(g, side * (HALF + 2 + r * ROW), z)
        if (x < -px || x > g.w + px) continue
        const sw = Math.max(1, px * 0.09)
        ctx.fillStyle = c.plant
        if (field === 'potato') {
          ctx.fillRect(x - px * 0.45, base - px * 0.32, px * 0.9, px * 0.32)
          continue
        }
        ctx.fillRect(x - sw / 2, base - px, sw, px)
        ctx.fillRect(x - px * 0.22, base - px * 0.62, sw, px * 0.62)
        ctx.fillRect(x + px * 0.2, base - px * 0.7, sw, px * 0.7)
        if (c.top) {
          ctx.fillStyle = c.top
          if (field === 'wheat') ctx.fillRect(x - sw, base - px * 1.25, sw * 2, px * 0.32)
          else if (field === 'mustard') ctx.fillRect(x - px * 0.14, base - px * 1.08, px * 0.28, px * 0.2)
          else ctx.fillRect(x - px * 0.3, base - px * 0.9, px * 0.6, sw)
        }
      }
    }
  }
  ctx.globalAlpha = 1
}

function makeGrain(): CanvasPattern | null {
  const c = document.createElement('canvas')
  c.width = c.height = 96
  const x = c.getContext('2d')
  if (!x) return null
  const img = x.createImageData(96, 96)
  for (let i = 0; i < img.data.length; i += 4) {
    const v = Math.random()
    img.data[i] = img.data[i + 1] = img.data[i + 2] = v > 0.5 ? 255 : 0
    img.data[i + 3] = Math.random() * 18
  }
  x.putImageData(img, 0, 0)
  return x.createPattern(c, 'repeat')
}

// a road stud's glow, drawn once and stamped at each stud
function makeStud(rgb: string): HTMLCanvasElement {
  const c = document.createElement('canvas')
  c.width = c.height = 32
  const x = c.getContext('2d')!
  const r = x.createRadialGradient(16, 16, 0, 16, 16, 16)
  r.addColorStop(0, `rgba(${rgb}, 1)`)
  r.addColorStop(0.18, `rgba(${rgb}, 0.85)`)
  r.addColorStop(0.45, `rgba(${rgb}, 0.18)`)
  r.addColorStop(1, `rgba(${rgb}, 0)`)
  x.fillStyle = r
  x.fillRect(0, 0, 32, 32)
  return c
}

function paintMoving(ctx: CanvasRenderingContext2D, g: Geometry, travel: number, studs: [HTMLCanvasElement, HTMLCanvasElement], look: Look) {
  const zMin = (g.cam * g.f) / (g.h - g.hy) * 0.6
  const p = LIGHT[look.mode]
  if (look.field !== 'plain') paintCrop(ctx, g, travel, look.field, FIELD[look.field][look.mode], zMin)
  const shift = travel % PERIOD
  // lane dashes: trapezoids between two depths
  for (let k = 0; k * PERIOD < FAR + PERIOD; k++) {
    const z0 = k * PERIOD + shift
    const z1 = z0 + DASH
    if (z1 < zMin || z0 > FAR) continue
    const a = Math.max(zMin, z0)
    const fade = fog(a)
    if (fade <= 0.01) continue
    ctx.fillStyle = `rgba(${p.line}, ${p.dashA * fade})`
    for (const lane of LANES) stripe(ctx, g, lane, 0.09, a, z1)
  }
  // road studs: white between the lanes, red along the edges
  for (let k = 0; k * PERIOD < FAR; k++) {
    const z = k * PERIOD + ((shift + PERIOD / 2) % PERIOD)
    if (z < zMin) continue
    const fade = fog(z)
    if (fade <= 0.02) continue
    const size = Math.max(2, (0.32 * g.f) / z)
    ctx.globalAlpha = 0.6 * fade * p.studA
    for (const lane of LANES) ctx.drawImage(studs[0], sx(g, lane, z) - size / 2, sy(g, z) - size / 2, size, size)
    ctx.globalAlpha = 0.5 * fade * p.studA
    for (const side of [-1, 1]) ctx.drawImage(studs[1], sx(g, side * (HALF - 0.55), z) - size / 2, sy(g, z) - size / 2, size, size)
  }
  ctx.globalAlpha = 1
  // kilometre stones on the left verge: white body, national-highway yellow cap
  const sShift = travel % STONE_EVERY
  for (let k = 0; k * STONE_EVERY < FAR; k++) {
    const z = k * STONE_EVERY + sShift
    if (z < zMin * 2) continue
    const fade = fog(z)
    if (fade <= 0.03) continue
    const x = sx(g, -HALF - 2.2, z), base = sy(g, z)
    const sw = (0.55 * g.f) / z, sh = (0.9 * g.f) / z
    if (x + sw < 0) continue
    ctx.globalAlpha = p.stoneA * fade
    ctx.fillStyle = '#ecebe4'
    ctx.beginPath()
    ctx.roundRect(x - sw / 2, base - sh, sw, sh, [sw / 2, sw / 2, 0, 0])
    ctx.fill()
    ctx.fillStyle = '#ffc20e'
    ctx.beginPath()
    ctx.roundRect(x - sw / 2, base - sh, sw, sh * 0.34, [sw / 2, sw / 2, 0, 0])
    ctx.fill()
  }
  ctx.globalAlpha = 1
}

function dimColumn(ctx: CanvasRenderingContext2D, g: Geometry, column: number, look: Look) {
  const col = Math.min(g.w, column)
  const l = (g.w - col) / 2, r = l + col
  const soft = 70
  const grad = ctx.createLinearGradient(0, 0, g.w, 0)
  const at = (x: number) => Math.min(1, Math.max(0, x / g.w))
  const veil = rgbOf(GROUND[look.mode][look.field])
  const c = `rgba(${veil}, ${look.mode === 'night' ? DIM : LIGHT.day.veilA})`, none = `rgba(${veil}, 0)`
  if (l <= soft) { grad.addColorStop(0, c); grad.addColorStop(1, c) } else {
    grad.addColorStop(at(l - soft), none)
    grad.addColorStop(at(l + soft), c)
    grad.addColorStop(at(r - soft), c)
    grad.addColorStop(at(r + soft), none)
  }
  ctx.fillStyle = grad
  ctx.fillRect(0, 0, g.w, g.h)
}

/** pulse changes on every route change: the road surges forward and settles back to its cruising speed. column is
 *  the page's content width: the road is dimmed behind it and shows at full strength either side */
export default function NightRoad({ pulse, column }: { pulse: string; column: number }) {
  const ref = useRef<HTMLCanvasElement>(null)
  const { mode, field } = useTheme()
  const drive = useRef({ surge: 0, kick: () => {}, column, redraw: () => {}, repaint: () => {}, look: { mode, field } as Look })

  useEffect(() => { drive.current.kick() }, [pulse])
  useEffect(() => { drive.current.column = column; drive.current.redraw() }, [column])
  // a new look paints the still layer again (sky, verge, rows, road) and then the moving one
  useEffect(() => { drive.current.look = { mode, field }; drive.current.repaint() }, [mode, field])

  useEffect(() => {
    const canvas = ref.current
    const d = drive.current
    const ctx = canvas?.getContext('2d')
    if (!canvas || !ctx) return
    const grain = makeGrain()
    const studs: [HTMLCanvasElement, HTMLCanvasElement] = [makeStud('255, 250, 235'), makeStud('255, 90, 70')]
    const base = document.createElement('canvas')
    const bctx = base.getContext('2d')!
    let g = geometry(1, 1), dpr = 1, travel = 0, since = 0, onScreen = true, live = true
    let stop = () => {}

    const draw = () => {
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0)
      ctx.drawImage(base, 0, 0, g.w, g.h)
      paintMoving(ctx, g, travel, studs, d.look)
      dimColumn(ctx, g, d.column, d.look)
    }
    d.redraw = draw
    const size = () => {
      dpr = Math.min(1.5, window.devicePixelRatio || 1)
      const w = canvas.clientWidth, h = canvas.clientHeight
      if (!w || !h) return
      canvas.width = base.width = Math.round(w * dpr)
      canvas.height = base.height = Math.round(h * dpr)
      g = geometry(w, h)
      bctx.setTransform(dpr, 0, 0, dpr, 0, 0)
      bctx.fillStyle = GROUND[d.look.mode][d.look.field]
      bctx.fillRect(0, 0, w, h)
      paintStatic(bctx, g, grain, d.look)
      draw()
    }
    d.repaint = size
    // GSAP's ticker drives the frames; this layer draws at most 30 a second and nothing while hidden or off screen
    const tick = (_t: number, deltaMs: number) => {
      since += deltaMs
      if (since < FRAME_MS || !onScreen || document.hidden) return
      travel += (7 + d.surge) * Math.min(0.1, since / 1000)   // cruising at 7 m/s, plus the surge
      since = 0
      draw()
    }
    let pending = 0
    const ro = new ResizeObserver(() => { clearTimeout(pending); pending = window.setTimeout(size, 120) })
    ro.observe(canvas)
    const io = new IntersectionObserver(([e]) => { onScreen = e.isIntersecting })
    io.observe(canvas)
    size()   // the finished frame is there before GSAP arrives, and stays as it is under reduced motion

    loadMotion().then(({ gsap }) => {
      if (!live) return
      const mm = gsap.matchMedia()
      mm.add('(prefers-reduced-motion: no-preference)', () => {
        gsap.ticker.add(tick)
        // a route change: up to 60 m/s more, easing back to cruising in about 1.6 s
        d.kick = () => gsap.fromTo(d, { surge: 60 }, { surge: 0, duration: 1.6, ease: 'expo.out', overwrite: true })
        return () => { gsap.ticker.remove(tick); d.kick = () => {}; d.surge = 0; draw() }
      })
      stop = () => mm.revert()
    }).catch(() => { /* no GSAP: the finished frame stays */ })

    return () => {
      live = false
      stop()
      clearTimeout(pending)
      ro.disconnect()
      io.disconnect()
    }
  }, [])

  return <canvas ref={ref} aria-hidden="true" className="pointer-events-none fixed inset-0 -z-10 h-full w-full" />
}
