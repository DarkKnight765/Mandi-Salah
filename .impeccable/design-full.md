---
name: Mandi Salah
description: Where to sell this load, read as the highway direction sign a UP farmer drives toward, on a night road.
colors:
  milestone: "#ffc20e"
  milestone-hi: "#ffd54a"
  sign: "#005f37"
  sign-deep: "#004d2c"
  sign-ink: "#d3e6da"
  facility: "#0b4ea2"
  facility-deep: "#093f84"
  facility-ink: "#d2e0f3"
  beacon: "#ff9a1f"
  stop: "#ff6b6b"
  stop-fill: "#e5383b"
  asphalt: "#101214"
  asphalt-2: "#181b1e"
  asphalt-3: "#22262a"
  lane: "#2d3237"
  edge: "#6c747b"
  muted: "#b4bbc1"
  reflect: "#f5f4ee"
  stone: "#ecebe4"
typography:
  display:
    fontFamily: "Overpass, Anek Devanagari, sans-serif"
    fontSize: "2.5rem"
    fontWeight: 800
    lineHeight: 1.1
    letterSpacing: "-0.015em"
  figure:
    fontFamily: "Overpass, Anek Devanagari, sans-serif"
    fontSize: "1.625rem"
    fontWeight: 800
    lineHeight: 1
    letterSpacing: "-0.01em"
    fontFeature: "tnum"
  lead:
    fontFamily: "Overpass, Anek Devanagari, sans-serif"
    fontSize: "1.25rem"
    fontWeight: 600
    lineHeight: 1.375
  headline:
    fontFamily: "Overpass, Anek Devanagari, sans-serif"
    fontSize: "1.125rem"
    fontWeight: 800
    lineHeight: 1.2
    letterSpacing: "-0.005em"
  body:
    fontFamily: "Overpass, Anek Devanagari, sans-serif"
    fontSize: "1rem"
    fontWeight: 400
    lineHeight: 1.5
    fontFeature: "tnum"
  label:
    fontFamily: "Overpass, Anek Devanagari, sans-serif"
    fontSize: "0.8125rem"
    fontWeight: 700
    lineHeight: 1.45
  plate:
    fontFamily: "Overpass, Anek Devanagari, sans-serif"
    fontSize: "0.75rem"
    fontWeight: 600
    lineHeight: 1.35
rounded:
  plate: "3px"
  ctl: "6px"
  panel: "10px"
  sign: "12px"
spacing:
  page-x: "16px"
  target: "44px"
  column: "44rem"
  wide: "74rem"
components:
  button-primary:
    backgroundColor: "{colors.milestone}"
    textColor: "{colors.asphalt}"
    rounded: "{rounded.ctl}"
    padding: "0 16px"
    height: "44px"
  button-primary-hover:
    backgroundColor: "{colors.milestone-hi}"
  button-white:
    backgroundColor: "{colors.reflect}"
    textColor: "{colors.asphalt}"
    rounded: "{rounded.ctl}"
    padding: "0 16px"
    height: "44px"
  button-line:
    textColor: "{colors.reflect}"
    rounded: "{rounded.ctl}"
    padding: "0 16px"
    height: "44px"
  field:
    backgroundColor: "{colors.asphalt-2}"
    textColor: "{colors.reflect}"
    rounded: "{rounded.ctl}"
    padding: "0 12px"
    height: "44px"
  sign-green:
    backgroundColor: "{colors.sign}"
    textColor: "{colors.reflect}"
    rounded: "{rounded.sign}"
    padding: "18px 20px"
  sign-blue:
    backgroundColor: "{colors.facility}"
    textColor: "{colors.reflect}"
    rounded: "{rounded.sign}"
    padding: "18px 20px"
  plate:
    backgroundColor: "{colors.stone}"
    textColor: "{colors.asphalt}"
    typography: "{typography.plate}"
    rounded: "{rounded.plate}"
    padding: "2px 6px 1px"
  plate-assumed:
    backgroundColor: "{colors.beacon}"
    textColor: "{colors.asphalt}"
  segment-pressed:
    backgroundColor: "{colors.reflect}"
    textColor: "{colors.asphalt}"
    height: "44px"
---

# Design System: Mandi Salah

## Overview

**Creative North Star: "The Sign Ahead"**

The answer is the direction sign the farmer drives toward. Every screen sits on a night highway: asphalt ground, one canvas road flowing to the horizon behind the content, reflective road furniture over it. Mandis are destinations on green signs, ranked by rupees kept after the trip; the advised one sits on the lit yellow lane. Each colour is a sign class a driver already reads.

Density is a road sign's: few lines, large figures, short labels, detail in a quiet table below.

State is carried by line form, as lane markings carry it: a measured road distance is a solid line, an estimate is dashed, a price more than three days old wears a broken (dashed-outline) plate.

**Key Characteristics:**
- Dark ground always; no light theme (print turns white).
- Sign panels with real road-sign corners and a white inset border.
- Yellow is scarce and means "this way".
- A source plate under every figure.
- English and Hindi UI; the answer also in Awadhi and Bhojpuri.

## Colors

Road-sign classes on asphalt: green, blue, yellow, warning amber, stop red, retroreflective whites.

### Primary
- **Milestone Yellow** (`milestone`): the advised route (gantry lane, map route line), the advised mandi's name in the verdict, sell-window caps, the primary action, the caret. Hover: `milestone-hi`.
- **Direction-Sign Green** (`sign`, `sign-deep`): the verdict, the take-home gantry, the wordmark. Secondary type: `sign-ink` (5.9:1).

### Secondary
- **Facility Blue** (`facility`, `facility-deep`): government information only (MSP, purchase centres, schemes, helpline). Secondary type: `facility-ink`.

### Tertiary
- **Beacon Amber** (`beacon`): odds of waiting (ten beacons), caution notes, the "assumed" plate, the "not advised: price out of line" tag.
- **Stop Red** (`stop` as text, `stop-fill` as a mark): a shortfall (below MSP), an error note, the below-MSP map marker.

### Neutral
- **Night Asphalt** (`asphalt`; `asphalt-2` raised: inputs, panels, menus; `asphalt-3` hover).
- **Lane Grey** (`lane`): row hairlines, panel borders. **Edge Grey** (`edge`): control borders (3.9:1).
- **Muted** (`muted`): secondary type (9.9:1). **Reflect White** (`reflect`): type, sign insets, focus ring, pressed segment.
- **Milestone White** (`stone`): plates, milestone tablets, kilometre stones, selection.

### Named Rules
**The Lit Lane Rule.** Yellow means "this way". It marks the advised destination, its sell window and the one primary action on a screen; never a section heading, a chart series or a decoration.

**The Sign Class Rule.** Green is for where to go, blue for what the government offers, amber for risk and assumption. A panel never borrows another class's colour to look busy.

**The Plate Rule.** A figure without a plate is unfinished: a white plate for a source and date, an amber plate for "assumed".

## Typography

**Display and body:** Overpass (variable, 100-900), Latin and figures only (U+00B7 falls to the system face: Overpass sets it off-centre).
**Devanagari:** Anek Devanagari (400 and 700, size-adjust 108%), Devanagari range only. Fallback system-ui.

**Character:** Overpass descends from Highway Gothic, so headings read as sign legends; Anek sits level with it. One stack does every job; hierarchy is size and weight alone.

### Hierarchy
- **Display** (1.875rem on phones): the verdict headline and page titles, balanced wrap.
- **Figure** (1.375rem on phones): rupees kept in the gantry.
- **Lead** (1.125rem on phones): the answer sentence under the verdict.
- **Headline:** section headings. **Body:** prose, pretty wrap, 1.6 under `lang="hi"`, about 62ch.
- **Label** (muted): field labels; table heads at 0.75rem; captions at 400. **Plate:** source plates and tags.

### Named Rules
**The Tabular Road Rule.** Figures are tabular everywhere (set on `html`), so columns of rupees and kilometres line up like a distance board.

**The No-Caps Rule.** Labels and table heads are sentence case at weight 700. Nothing is set in uppercase or letter-spaced small caps.

## Layout

One centred column on the night road: `max-w-[44rem]` for reading and asking pages, `max-w-[74rem]` for the answer, dashboard and evidence.

Wide pages split into two columns from 1024px (decision left, map and evidence right) and stack on phones. The masthead is a 64px bar on translucent asphalt (6px backdrop blur); below 1024px the links move to a second row of 44px tabs. Every target is at least 44px; blocks stack with 12-16px gaps.

## Elevation & Depth

Flat, layered by tone. Panels are solid or near-solid (`asphalt-2` at 95%) so the road never reads through text, and the road canvas dims under the content column (no pixel lighter than about sRGB 70), keeping every text pair at 4.5:1 or better.

### Shadow Vocabulary
- **Lit lane glow** (`0 0 24px rgb(255 194 14 / 0.35)`): under the advised gantry line only.
- **Beacon glow** (`0 0 10px rgb(255 154 31 / 0.7)`): on lit odds beacons.
- **Menu lift** (`0 10px 30px rgb(0 0 0 / 0.55)`; map popups `0 6px 18px rgb(0 0 0 / 0.5)`): floating menus and map cards only.

### Named Rules
**The Retroreflective Rule.** Light comes from lit things (the lane, a beacon, the headlight sheen). Panels never get a drop shadow.

## Shapes

Road-sign geometry. Signs: 12px corners, a 2px white inset border 5px in. Panels 10px, controls 6px, plates 3px. Milestone tablets and kilometre stones: fully rounded top, 3-4px base, a cap band (yellow when lit). One road-sign icon set, 2px stroke, square caps, mitred joins; the direction arrow (broad shaft, triangular head) rotates to the true compass bearing. Map markers are squares, diamonds for a warning.

## Components

### Buttons
- **Primary:** yellow, weight 700; at most one per view. **White:** Listen and sign actions. **Line:** 1.5px edge border, hover turns reflect over a 6% white wash.
- **Press:** scale 0.97, 150ms, `cubic-bezier(0.16, 1, 0.3, 1)`. Disabled at 55% opacity.

### Segmented control
Dialect, interface language, crop: 44px cells in a 1.5px edge box; the pressed cell is reflect white. Focus ring inset, yellow.

### Inputs / Fields
1.5px edge border, 1rem text. Hover lightens the border; focus turns it reflect with a 1px reflect ring. Selects use a drawn chevron.

### Signs and panels
- **Green sign:** verdict, gantry. **Blue sign:** MSP and government help. **Quiet sign:** `asphalt-2`, edge inset.
- **Panel:** 1.5px lane border, `asphalt-2` at 95%, for tables over the road.
- **Note:** edge box with an info mark; caution: amber border, 8% amber wash, warning triangle; stop: the same in red.

### Navigation
Sentence-case links (0.9375rem/700, muted) with a 3px bottom bar, reflect when active. The wordmark is a small green sign (37px, 45px tap area) with the arrow and both names.

### Gantry (signature)
The take-home ranking as an overhead direction board: "arrow · mandi · km · rupees kept", rank on a milestone tablet, price, charges, vehicle and date plate beneath. The advised row rides a yellow lane; a new load or vehicle reranks rows in place (GSAP Flip, 0.8s). A legend explains the three line forms.

### Kilometre-stone outlook and odds (signature)
Fourteen stones, seven a row: weekday cap (yellow in the sell window), date, likely price; beneath, a shoulder band of that day's P10-P90 on a shared scale with a P50 tick. Odds are ten amber beacons, lit per time in ten waiting paid.

### Motion
One grammar, loaded after first paint, off under reduced motion: a sign rises 16px into place (0.75s, expo out) as a headlight sheen crosses it once; the gantry reranks; the night road (one canvas, 30fps cap, paused when hidden or off screen, a still frame under reduced motion) surges on a route change. Content never waits for motion.

## Do's and Don'ts

### Do:
- **Do** put the advised destination on the yellow lane; keep yellow to that route, its sell window and one primary action.
- **Do** carry state by line form on the map and in tables alike (solid measured, dashed estimate, broken stale).
- **Do** credit CEDA Agri Market Data, Ashoka University wherever history is used.
- **Do** keep targets at least 44px and every text pair at WCAG AA over the road.

### Don't:
- **Don't** drift to the agritech default (white cards, a green "Sell" chip, a forecast-cone chart) or a neon trading terminal (glowing grids, ticker tape).
- **Don't** put blue on anything that isn't government information, or amber on anything that isn't odds, caution or an assumption.
- **Don't** set labels in uppercase or tracked small caps, and don't add eyebrow lines above headings.
