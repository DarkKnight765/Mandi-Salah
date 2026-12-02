---
name: Mandi Salah
description: Sell today, wait, or go to another mandi, printed like the wall panchang a UP farmer already plans by.
colors:
  panchang: "#C1121F"
  panchang-deep: "#A30F1A"
  marigold: "#F2A900"
  marigold-wash: "#FBF1D6"
  assumed: "#7D5100"
  ink: "#161412"
  muted: "#625C51"
  rule: "#D9D4C7"
  paper: "#FBFAF6"
  paper-dim: "#F1EDE3"
  print-white: "#FFFFFF"
typography:
  display:
    fontFamily: "Rozha One, Noto Serif Devanagari, serif"
    fontSize: "2.125rem"
    fontWeight: 400
    lineHeight: 1.05
  headline:
    fontFamily: "Rozha One, Noto Serif Devanagari, serif"
    fontSize: "1.4rem"
    fontWeight: 400
    lineHeight: 1
  numeral:
    fontFamily: "Rozha One, Noto Serif Devanagari, serif"
    fontSize: "1.35rem"
    fontWeight: 400
    lineHeight: 1
  lead:
    fontFamily: "Hind, system-ui, sans-serif"
    fontSize: "1.15rem"
    fontWeight: 600
    lineHeight: 1.375
  title:
    fontFamily: "Hind, system-ui, sans-serif"
    fontSize: "0.95rem"
    fontWeight: 700
    lineHeight: 1.5
  body:
    fontFamily: "Hind, system-ui, sans-serif"
    fontSize: "0.95rem"
    fontWeight: 400
    lineHeight: 1.375
    fontFeature: "\"tnum\""
  label:
    fontFamily: "Hind, system-ui, sans-serif"
    fontSize: "0.75rem"
    fontWeight: 700
    lineHeight: 1.333
    fontFeature: "\"tnum\""
  caption:
    fontFamily: "Hind, system-ui, sans-serif"
    fontSize: "0.75rem"
    fontWeight: 400
    lineHeight: 1.625
    fontFeature: "\"tnum\""
rounded:
  none: "0px"
spacing:
  "1": "4px"
  "2": "8px"
  "3": "12px"
  "4": "16px"
  "6": "24px"
  "8": "32px"
  "10": "40px"
components:
  masthead:
    backgroundColor: "{colors.panchang}"
    textColor: "{colors.print-white}"
    height: "56px"
    padding: "0 16px"
  button-primary:
    backgroundColor: "{colors.panchang}"
    textColor: "{colors.print-white}"
    rounded: "{rounded.none}"
    padding: "0 24px"
    height: "48px"
  button-primary-hover:
    backgroundColor: "{colors.panchang-deep}"
  button-secondary:
    backgroundColor: "{colors.paper}"
    textColor: "{colors.ink}"
    rounded: "{rounded.none}"
    padding: "0 16px"
    height: "48px"
  button-secondary-hover:
    backgroundColor: "{colors.paper-dim}"
  toggle-segment:
    backgroundColor: "{colors.paper}"
    textColor: "{colors.ink}"
    rounded: "{rounded.none}"
    padding: "0 10px"
    height: "40px"
  toggle-segment-selected:
    backgroundColor: "{colors.ink}"
    textColor: "{colors.print-white}"
  input-field:
    backgroundColor: "{colors.paper}"
    textColor: "{colors.ink}"
    rounded: "{rounded.none}"
    padding: "0 12px"
    height: "48px"
  calendar-cell:
    backgroundColor: "{colors.paper}"
    textColor: "{colors.ink}"
    typography: "{typography.numeral}"
    rounded: "{rounded.none}"
    padding: "4px"
    height: "56px"
  calendar-cell-sell:
    backgroundColor: "{colors.panchang}"
    textColor: "{colors.print-white}"
  calendar-cell-past:
    backgroundColor: "{colors.paper-dim}"
    textColor: "{colors.muted}"
  caution-box:
    backgroundColor: "{colors.marigold-wash}"
    textColor: "{colors.ink}"
    rounded: "{rounded.none}"
    padding: "10px 12px"
  flag-check-price:
    backgroundColor: "{colors.marigold-wash}"
    textColor: "{colors.ink}"
    typography: "{typography.label}"
    rounded: "{rounded.none}"
    padding: "0 6px"
---

# Design System: Mandi Salah

## Overview

**Creative North Star: "The Wall Panchang"**

Mandi Salah is printed, not rendered. Its model is the two-colour almanac that hangs in a UP farmer's house: a newsprint ground, almanac-black type, panchang red for the days that matter, and a grid of square date cells he already plans his sale by. The 14-day price outlook is drawn as that grid, and the rest of the system follows its materials: square cells, hairline rules, a heavy rule to open each section, and figures set in aligned columns like a printed rate list.

Density is that of a printed table: tight, legible, nothing floating. Every figure sits beside its proof (a source and date, or the word “assumed”), and every state carries a second signal besides colour, because the first reader is outdoors on a cheap Android phone and the second is a jury watching a projector. Hindi and English share every layout, and Devanagari must fit without breaking a cell.

The system refuses the category default for price forecasts, a line chart with a forecast cone and a green “Sell” chip. It refuses depth effects too: no rounded cards, shadows or gradients.

**Key Characteristics:**
- Two inks plus one: almanac black and panchang red on newsprint, with marigold reserved for odds and caution.
- Rozha One for headlines and printed numerals; Hind for every interface word and every price; tabular numerals throughout.
- One square cell module for every dated or counted figure: date grid, reporting grid, odds squares, legend swatches.
- Hairline rules for structure, a 2px ink rule to open each section, 0px radius everywhere.
- Every figure carries its source and date, or an “assumed” tag.
- Hand-built SVG charts printed in the same two inks.

## Colors

A two-colour almanac print: almanac black and panchang red on warm newsprint, with marigold as a third ink used only for odds and caution.

### Primary
- **Panchang Red** (#C1121F): the masthead bar, Sunday numerals and weekday heads, sell-window cells in the date grid, the mandi named in the headline, the chosen mandi's take-home figure, the primary action, gain bars in charts, and shortfalls below MSP on the dashboard. White on it reads at 6.22:1; it reads at 5.96:1 as text on Newsprint.
- **Panchang Red Pressed** (#A30F1A): hover state of the primary button only.

### Secondary
- **Marigold** (#F2A900): the 2px border of every caution box (the odds strip, a price to check, a request for more details), the legend chip of the “need more” fieldset, and text selection.
- **Marigold Wash** (#FBF1D6): the fill inside those caution boxes and flags. Ink on it reads at 16.32:1.

### Tertiary
- **Assumed Brown** (#7D5100): the word “assumed” wherever a cost, tariff or vehicle is a placeholder rather than a quoted figure. 6.59:1 on Newsprint.

### Neutral
- **Almanac Black** (#161412): all primary text, the 2px section-opener rule, table head underlines, control borders, filled odds squares, the today outline, the focus ring, the chart baseline and zero line.
- **Faded Ink** (#625C51): secondary text, captions, source lines, column heads, past-day numerals, loss bars in charts. The lowest-contrast text pair in the system is Faded Ink on Days-Gone Paper at 5.67:1.
- **Hairline** (#D9D4C7): 1px cell borders, table row rules, chart gridlines, the rule above footers.
- **Newsprint** (#FBFAF6): the page ground, field fills, the browser scrollbar track.
- **Days-Gone Paper** (#F1EDE3): cells for days already past, days the collector did not run, and hover on outlined controls.
- **Print White** (#FFFFFF): type knocked out of red or black: masthead text, sell-window cells, the primary button label, the selected dialect segment.

### Named Rules
**The Panchang Red Rule.** Red marks the masthead, Sundays, and the thing to act on: the sell window, the mandi named in the verdict, the chosen take-home, the primary action, a gain, a shortfall. It is never a background wash or decoration.

**The Marigold Means Odds Rule.** Marigold appears only where uncertainty or caution is the message, plus text selection. It is never used for emphasis.

**The Named Assumption Rule.** An assumed value is labelled with the word “assumed” in Assumed Brown, semibold. Colour alone never says it.

## Typography

**Display Font:** Rozha One (with Noto Serif Devanagari, serif)
**Body Font:** Hind (with system-ui, sans-serif), weights 400, 500, 600 and 700

Both are self-hosted through @fontsource with Devanagari and Latin subsets. Tabular numerals are set on the root, so every figure in the product aligns.

**Character:** A high-contrast Devanagari display face of the kind almanac printers use for dates and festival names, over a plain, sturdy Devanagari-Latin workhorse that stays legible at 12px in sunlight.

### Hierarchy
- **Display** (400, 2.125rem rising to 2.75rem at 1024px and up, line-height 1.05): the page headline and the verdict, with balanced wrapping. The mandi to act on is set inside it in Panchang Red, upright.
- **Headline** (400, 1.4rem, line-height 1): the month heading over the date grid, naming both months when the three weeks cross a month turn.
- **Numeral** (400, 1.35rem rising to 1.5rem at 640px and 1.75rem at 1024px, line-height 1): date numerals in the calendar; the dashboard's reporting grid uses 1.5rem, rank numerals in the take-home ledger 1.125rem, the wordmark 1.45rem.
- **Lead** (600, 1.15rem, line-height 1.375): the answer sentence in the farmer's dialect. Finding sentences on the dashboard and evidence pages use 1.2rem at weight 400 with the figures in bold, capped at 62ch.
- **Title** (700, 0.95rem, line-height 1.5): section headings under the opener rule, chart captions.
- **Body** (400, 0.95rem, line-height 1.375): tables, reasons, explanations, capped at 60 to 70ch. The full dialect answer reads at 1.05rem with relaxed leading; the question field at 1.125rem.
- **Label** (700, 0.75rem): table column heads in Faded Ink and weekday heads in ink. Form field labels step up to 0.875rem bold.
- **Caption** (400, 0.75rem, line-height 1.625): source lines, legends and footers, in Faded Ink.

### Named Rules
**The Almanac Numeral Rule.** Rozha One prints only what an almanac prints large: headlines, date numerals, rank numerals, the month heading and the wordmark. Prices, take-home and counts are Hind with tabular numerals, so columns of rupees align.

**The Sentence Case Rule.** No all-caps and no letter-spaced labels. Devanagari has no case, and the English labels match it.

## Layout

Content sits in a centred 64rem container with 16px side gutters; the question form narrows to 42rem. The red masthead runs full-bleed, its contents aligned to the same container.

The answer page is a single column on phones: verdict, dialect line, reason with its one-line source, then date grid, odds strip and take-home ledger. At 1024px and up it splits into two equal columns with a 40px gap: the statement on the left (verdict, dialect line, reason, source line) with the take-home ledger beneath it, since the ledger is the direct proof of the gain sentence, and the outlook on the right (date grid, odds strip, stacked 16px apart); the two columns end level. The full source list (MSP, price source, assumed costs, history source) is a full-width footer at every size. The evidence page splits 3fr to 2fr at 1024px with a 32px gap; the dashboard stays a single column. Wide tables keep a 34 to 36rem minimum width and scroll sideways inside their own section, never the page.

Rhythm: a section opens with its 2px rule, then 8px, then its title; sections are 24px or 32px apart; table rows carry 8 to 10px of vertical padding; calendar cells pad 4px. Breakpoints are 640px (calendar cells grow from 56px to 64px tall, page navigation appears in the masthead) and 1024px (two columns, display size up, cells 72px). Toggles are at least 40px tall; buttons and fields 44 to 48px.

### Named Rules
**The Proof Beside the Statement Rule.** A claim and its evidence share a viewport. On desktop the proof sits in the column beside the verdict and both columns end level; on phones it follows directly underneath.

## Elevation & Depth

The system is flat. There are no shadows anywhere. Depth comes from tone and rule weight: Days-Gone Paper sets past and uncollected days back from the live ones, and the rule ladder runs 1px hairline, 1.5px control border, 2px section opener, 2.5px outline for today and for focus. The focus ring is a 2.5px Almanac Black outline offset 2px, switched to white inside the red masthead.

### Named Rules
**The Printed Page Rule.** Nothing floats. No shadow, blur, gradient or overlay; a surface is told apart only by its tone and the weight of the rule around it.

## Shapes

Every corner is square (0px). Shape is carried by rules and cells. Date cells are a fixed seven-column grid with hairline borders and an ink underline beneath the weekday heads. Legend swatches are 10px squares; the odds strip counts in 16px squares, filled ink for times waiting paid off and open for times it did not. Control borders are 1.5px ink; caution boxes take a full 2px marigold border. The favicon repeats the system: a red square holding a calendar outline with one filled cell.

### Named Rules
**The Square Cell Rule.** Every corner is square, controls and chart marks included, and one square cell module carries every figure that has a date or a count.

**The Section Opener Rule.** A section opens with a full-width 2px ink rule, 8px of space and a Hind 700 title. Sections are never boxed; the rule is the container.

## Components

### Navigation (Masthead)
A red almanac bar that names the product.
- **Style:** full-bleed Panchang Red, 56px tall, wordmark “मंडी सलाह · Mandi Salah” in Rozha One at 1.45rem, white.
- **Page links:** Hind 600 at 0.875rem, white; the current page is underlined at 2px, others underline 1px on hover. Hidden below 640px.
- **Language toggle:** EN / हिं segments inside a 1.5px white border, each at least 40 by 44px. Selected is a white fill with red type; unselected hover is a 15% white tint.

### Buttons
Printed blocks, never pills.
- **Shape:** square (0px).
- **Primary:** Panchang Red fill, white Hind 700 at 1.125rem, 48px tall, 24px side padding. One per screen, for the main action.
- **Hover / Focus:** hover deepens to Panchang Red Pressed; focus is the 2.5px ink ring. Disabled drops to 70% opacity with a wait cursor.
- **Secondary:** transparent on Newsprint with a 1.5px ink border, ink Hind 600, 44 to 48px tall, 16px side padding; hover fills Days-Gone Paper.

### Dialect switch (segmented toggle)
- **Style:** हिंदी / अवधी / भोजपुरी / English segments inside a 1.5px ink border, Hind 600 at 0.875rem, 40px tall, 10px side padding.
- **State:** the selected segment fills Almanac Black with white type and is announced with aria-pressed; unselected hover is Days-Gone Paper. While a dialect loads, its segment shows an ellipsis and the group waits.

### Inputs / Fields
- **Style:** 1.5px ink border, Newsprint fill, square corners, 48px minimum height, 12px side padding; the question box sets its Hindi example placeholder at 1.125rem in Faded Ink.
- **Focus:** the 2.5px ink ring; the caret is Panchang Red.
- **Example prompts:** full-width rows with a 1px Hairline border that turns ink on hover.
- **Need more:** missing details are asked inside a caution box whose legend sits on a solid Marigold chip.

### Panchang date grid (signature)
The 14-day outlook drawn as a three-week panchang page, Monday first.
- **Head:** the month in Rozha One at 1.4rem on the left; on the right, the mandi and “likely” in caption type.
- **Cells:** a date numeral top-left in Rozha One, and the day's price bottom-left in Hind 600 (0.8125rem rising to 0.95rem). Past days sit on Days-Gone Paper with Faded Ink numerals and the actual price; today carries a 2.5px inset ink outline; days ahead show the likely price in ink; days past the outlook carry a numeral and no price.
- **Sell window:** cells filled Panchang Red with white numeral and price. Sundays keep red numerals outside the window.
- **Month turn:** the “1” carries a small month abbreviation beside it.
- **Legend:** sell window, today and actual as 10px swatches, plus the P10 to P90 range for the last day. Each cell also carries a full screen-reader label.

### Take-home ledger (signature)
Mandis ranked by what the farmer keeps.
- **Head:** column heads in Label type, Faded Ink, over a 2px ink rule.
- **Rows:** a Rozha One rank numeral, the mandi name, and a caption line of road distance (with “est.” when estimated), vehicle and trips, and the total deducted per quintal. Price and take-home are right-aligned; a price older than today shows its date beneath it.
- **Chosen row:** bold, with the take-home figure in Panchang Red. Rows divide on 1px Hairline rules.

### Caution box and odds strip
- **Style:** a full 2px Marigold border around a Marigold Wash fill, 10 to 12px padding, ink text.
- **Odds strip:** ten 16px squares above the sentence, filled ink for each time in ten that waiting paid off, then the holding cost, the likely price range and the number of past cases in bold figures.
- **Check-price flag:** an inline 1px Marigold border on Marigold Wash, Label type, 6px side padding, beside a price that sits far from nearby mandis.

### Data tables
- **Style:** a 2px ink rule under Label-type heads in Faded Ink, 1px Hairline row rules, figures right-aligned, the row's subject as a semibold row header. No zebra striping, no cell fills except state.

### Disclosure
- **Style:** a summary row at least 40px tall in Hind 600 at 0.875rem, led by an authored 12px SVG chevron (1.75 stroke, square caps) that rotates 90° when open. The browser's default marker is hidden. Used for the full dialect answer and for chart data tables.

### Charts (hand-built SVG)
- **Marks:** gain bars in Panchang Red, loss bars in Faded Ink, a 1px Hairline grid at zero, half and full scale, a 1px ink baseline and a 1.5px ink zero line.
- **Labels:** 11px Hind in Faded Ink; the zero tick bold in ink. A legend with counts sits above the plot, and the binned counts are available as a table in a disclosure. Each bin is focusable and labelled.

## Do's and Don'ts

### Do:
- **Do** open every section with the full-width 2px ink rule, 8px of space and a Hind 700 title.
- **Do** put the source and date beside every figure in caption type, or the word “assumed” in Assumed Brown.
- **Do** give every state a second signal besides colour: the 2.5px outline on today, a legend and screen-reader label on sell days, a minus sign on losses, filled versus open odds squares.
- **Do** keep toggles at least 40px tall and buttons and fields 44 to 48px.
- **Do** set every price and count in Hind with tabular numerals, right-aligned in tables.
- **Do** draw charts by hand in SVG with the two inks: gains in Panchang Red, losses in Faded Ink, a Hairline grid, a solid ink zero line, a legend with counts, and the data as a table behind a disclosure.
- **Do** check every new text pair at WCAG AA; the current floor is Faded Ink on Days-Gone Paper at 5.67:1.
- **Do** test every label in Hindi as well as English before calling a layout done.

### Don't:
- **Don't** round a corner, cast a shadow, blur a layer or grade a fill.
- **Don't** draw a price outlook as a line chart with a forecast cone, and don't put a verdict in a green “Sell” chip.
- **Don't** add a colour for good or bad outside the system: no green, no traffic-light scale.
- **Don't** mark a box with a coloured stripe down one side; caution boxes take the full 2px Marigold border with the wash. The 2px ink rule across the top of a section is the opener, not a stripe.
- **Don't** use Marigold for emphasis or decoration.
- **Don't** set prices, take-home or counts in Rozha One.
- **Don't** set labels in all-caps or with wide letter-spacing.
- **Don't** box a section in a card; the opener rule is the container.
