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

<!-- impeccable:design-map -->
Name: Mandi Salah
Colors: primary: milestone #ffc20e; secondary: facility #0b4ea2; tertiary: beacon #ff9a1f; neutral: asphalt #101214; primary: milestone-hi #ffd54a; primary: sign #005f37; primary: sign-deep #004d2c (+12 more in the sidecar)
Fonts: Overpass (display, figure, lead, headline, body, label, plate)
Spacing: page-x 16px, target 44px, column 44rem, wide 74rem
Radius: plate 3px, ctl 6px, panel 10px, sign 12px
North Star: "The Sign Ahead"
Rules:
- The Lit Lane Rule. Yellow means "this way".
- The Sign Class Rule. Green is for where to go, blue for what the government offers, amber for risk and assumption.
- The Plate Rule. A figure without a plate is unfinished: a white plate for a source and date, an amber plate for "assumed".
- The Tabular Road Rule. Figures are tabular everywhere (set on `html`), so columns of rupees and kilometres line up like a distance board.
- The No-Caps Rule. Labels and table heads are sentence case at weight 700.
- The Retroreflective Rule. Light comes from lit things (the lane, a beacon, the headlight sheen).
Elevation:
- Lit lane glow: 0 0 24px rgb(255 194 14 / 0.35)
- Beacon glow: 0 0 10px rgb(255 154 31 / 0.7)
- Menu lift: 0 10px 30px rgb(0 0 0 / 0.55)
Don't:
- Don't drift to the agritech default (white cards, a green "Sell" chip, a forecast-cone chart) or a neon trading terminal (glowing grids, ticker tape).
- Don't put blue on anything that isn't government information, or amber on anything that isn't odds, caution or an assumption.
- Don't set labels in uppercase or tracked small caps, and don't add eyebrow lines above headings.
Do:
- Do put the advised destination on the yellow lane; keep yellow to that route, its sell window and one primary action.
- Do carry state by line form on the map and in tables alike (solid measured, dashed estimate, broken stale).
- Do credit CEDA Agri Market Data, Ashoka University wherever history is used.
- Do keep targets at least 44px and every text pair at WCAG AA over the road.
Full: .impeccable/design-full.md (read a section when you need its detail)
