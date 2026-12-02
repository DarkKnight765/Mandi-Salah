---
version: 1
slug: "frontend-src-pages-answer-tsx"
primary_target: "frontend/src/pages/Answer.tsx"
related_targets: ["frontend/src/pages/Dashboard.tsx"]
---

## Scope
- **Surface:** the farmer's answer page (`/answer/:id`), opened from the "full breakdown" link in a WhatsApp or SMS reply.
- **Mode:** Operate.
- **Related surface:** the officials' dashboard, which inherits this world.

## Audience and job
**Farmer:**
- **Device:** a cheap Android phone outdoors, often in sun.
- **Job:** decide where and when to sell this load, and trust why.

**Jury:** sees the same page on a projector.

## Constraints
**Language:**
- The interface is English first with an EN/हिं toggle.
- The answer text switches between हिंदी / अवधी / भोजपुरी.
- Devanagari must fit everywhere.

**Labelling:**
- Every figure shows its source and date, or an "assumed" tag.
- Sample data is labelled as sample.

**Legibility:** WCAG 2.2 AA, legible in sunlight, large touch targets, and colour never the only signal.

## Direction contract
**THESIS:** The outlook is drawn as a panchang date grid, the wall calendar a UP farmer already plans his sale by. It refuses the category default: a line chart with a forecast cone and a green "Sell" chip.

**OWN-WORLD:** Two-colour almanac print.
- **Palette:**
  - near-white newsprint ground (#FBFAF6)
  - almanac black (#161412)
  - panchang red (#C1121F) for the sell window, Sundays and the masthead bar
  - marigold (#F2A900) only for odds and caution
- **Type:** Rozha One for date numerals and headlines, over Hind for interface text; tabular numerals.
- **Shapes:** square cells and hairline rules, with a 2px black rule opening each section. No rounded cards, shadows or gradients.

**STORY:** The farmer:
- reads the verdict at a glance
- sees on the calendar which days to sell and why holding rarely pays
- checks take-home per mandi
- trusts it because every figure shows its source, its date, or "assumed"

**FIRST VIEWPORT,** top to bottom:
1. Red masthead bar: wordmark on the left, EN/हिं toggle on the right.
2. A line echoing the question.
3. A verdict tag and a 34px headline, followed by the answer sentence with a हिंदी/अवधी/भोजपुरी switch.
4. A 3-week date grid giving each day's likely price, with the sell window filled red and today outlined.
5. An odds strip.
6. The ranked take-home table.
7. A source footer.

**FORM:** Panchang Calendar, position 3 on the grounded list; seed:07c1a087d9a08ac3.
- **Signature move:** the 14-day outlook as a panchang date grid.
- **Raises:**
  - one cell module for every figure
  - length is exact time
  - fixed furniture per mandi
  - every statement beside its proof
  - tabular density on the dashboard

**FINISH:** unreviewed and undocumented is unfinished; this build ends with the finish review, the verdict, DESIGN.md, and every shipping raster carrying its provenance

## Unresolved
- How the officials' dashboard is laid out (it inherits this world).
- Where the voice-playback control goes.
- Real forecast values replace the sample cells once the backtest exists.
