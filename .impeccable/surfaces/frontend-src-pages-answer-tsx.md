---
version: 1
slug: "frontend-src-pages-answer-tsx"
primary_target: "frontend/src/pages/Answer.tsx"
related_targets: ["frontend/src/pages/Dashboard.tsx","frontend/src/pages/Ask.tsx"]
---

## Scope
- **Surface:** the whole web app, led by the farmer's answer page (`/answer/:id`); every route (ask, answer, dashboard, mandi, evidence, slip, notice, my, schemes, privacy, complaint) is rebuilt in this world.
- **Mode:** Operate (Read for evidence, schemes and privacy).
- **Viewer priority (user, 8 Dec):** the jury on stage first (projector and laptop), the farmer's phone second; richer background motion and a dark ground allowed.

## Audience and job
- **Jury:** sees the farmer screen and the dashboard on a projector in a 3–5 minute demo; must grasp the decision, the proof and the AI's limited role at a glance.
- **Farmer:** a cheap Android, often outdoors; decide where and when to sell this load, and trust why.
- **Officials:** desktop dashboard; spot below-MSP sales, price slips and surges.

## Constraints
- English first with an EN/हिं toggle on every screen; the answer text switches हिंदी / अवधी / भोजपुरी / English; Devanagari fits everywhere.
- Every figure shows its source and date, or the word "assumed"; forecasts always as a range or odds; CEDA credit wherever history is used.
- WCAG 2.2 AA, 44px targets, colour never the only signal, reduced motion respected; background motion pauses when hidden or off-screen.
- Every URL and query parameter the old app answered keeps working (links already sent by WhatsApp, SMS and the Android app).

## Direction contract
**THESIS:** The answer is the sign you drive toward. Mandis are destinations on a reflective highway direction board, ranked by what the farmer keeps after the trip, and the advised one sits on the lit lane. It refuses the agritech default (white cards, a green "Sell" chip, a line chart with a forecast cone) and the neon trading terminal.

**OWN-WORLD:** Night asphalt ground with a fine aggregate grain; NHAI sign green panels with white retroreflective type and a white inset border; national-highway milestone yellow only for the advised route, the primary action and the lit lane; milestone-white stones as rank markers; facility-sign blue for government information (MSP, purchase centres, schemes, helpline); an amber beacon only for odds, caution and "assumed". A Highway Gothic-lineage sans (Overpass) for Latin and figures with a matching workhorse Devanagari sans, tabular numerals. Sign panels with real road-sign corners and inset borders; milestone tablets; the road-sign arrow set. Background: a night road in perspective, lane dashes and cat's-eye reflectors flowing toward the horizon, one canvas, capped frame rate; a headlight sheen sweeps across a sign when it arrives.

**STORY:** The visitor reads the verdict as the sign ahead; reads each destination's road km and the rupees kept after the trip; sees the 14-day outlook as a row of kilometre stones, each carrying that day's likely price with the range as the shoulder band; trusts it because a small white plate under every figure names its source and date, or says "assumed".

**FIRST VIEWPORT:** A top bar on asphalt: the wordmark on a small green sign, standard navigation (Ask, Mandi watch, Evidence, more), the EN/हिं toggle. Then the line echoing the question; the verdict as a large green direction sign (headline in white, the mandi in milestone yellow, a direction arrow); the answer sentence with the हिंदी/अवधी/भोजपुरी/English segmented control and Listen; the gain sentence and its source plate. Below it, the overhead gantry board of mandis. Desktop: verdict and gantry on the left; the dark route map, kilometre-stone outlook, odds and the blue MSP sign on the right. Phone: verdict, route, gantry, outlook. Primary action: Listen; secondary: try another load or vehicle.
Signature move: the take-home ranking as an overhead gantry direction sign, each line "→ Lucknow · 51 km · ₹715 a quintal kept", the advised line on the yellow lane, ranks on milestone tablets; changing the load or vehicle reranks the lines in place.

**FORM:** Highway signs and milestones, position 1 on the grounded list (Impeccable's pick, built alongside the roll at the user's request for two frontends); seed:63fe932f960a6821.
- Raise, from the emission-line rail: state is carried by line form, as lane markings are; a measured road distance is a solid line, an estimate is dashed, a stale price is a broken edge line.
- Honest risk: wayfinding is the most familiar move for a route-and-distance product, and government-sign green can read bureaucratic.

**FINISH:** unreviewed and undocumented is unfinished; this build ends with the finish review, the verdict, DESIGN.md, and every shipping raster carrying its provenance

## Unresolved
- How dense the officials' dashboard can be inside this world on a 1440 px laptop.
