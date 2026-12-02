# Product

<!-- impeccable:product-schema 1 -->

## Platform

web

## Stack

Delegated, and decided in the approved build plan (26 Nov 2026):
- **Frontend:** Vite + React + TypeScript + Tailwind v4, with Radix primitives (through the shadcn MCP) fully re-themed. FastAPI serves the built files.
- **Map:** MapLibre with OpenFreeMap tiles.
- **Charts:** hand-built SVG.

## Users

**Farmers in Uttar Pradesh** selling potato, paddy, wheat, mustard or onion.
- **Their question:** "sell today, wait, store, or take the crop to another mandi?"
- **How they ask:** mostly through WhatsApp (voice note or text) or an IVR call from a basic feature phone. They reach the web screens only by tapping the "full breakdown" link in a reply.
- **Their phone:** a low-cost Android with a slow connection, often outdoors in bright light.
- **Their language:** many speak Hindi, Awadhi or Bhojpuri rather than English.

**UP Agriculture Department officials and FPO staff.** They use the dashboard on a desktop to watch arrival surges, price anomalies and distress-sale hotspots across mandis.

**The hackathon jury,** who see both surfaces on stage during a 3–5 minute live demo:
- a UP IAS Principal Secretary for IT
- InMobi's CTO and an engineering leader
- a public-policy expert
- an IIIT Lucknow professor

## Product Purpose

Turn official mandi prices into a decision a farmer can act on. For the farmer's crop, load, vehicle and village, it states:
- one recommendation (sell today / move to a better mandi / hold 1–2 weeks / store)
- a one-line reason
- net take-home per mandi after transport and mandi charges
- a 7–14 day outlook as a range with odds
- MSP and procurement status
- the data source and date

Success for the demo: every number shown traces back to real data or a labelled assumption, and backtest results show the gain against selling at the nearest mandi.

## Positioning

**Net take-home, not price.** Mandis are ranked by what the farmer actually keeps for his load and vehicle. Transport is charged per trip, so load size can flip the answer.

**Honest odds.** The outlook is always a range with the chance of loss, never one confident number.

**Rules, not AI guesses, for money and entitlements.** Claude only understands the question and phrases the answer. Deterministic code computes every rupee, distance, forecast and MSP fact.

**Proven on real history.** The backtest uses only data available before each decision date.

## Operating Context

**A farmer's request:** a WhatsApp message or a callback IVR call. Then:
- an answer in simple Hindi (text plus voice, or the call voice)
- a copy by SMS and WhatsApp after a call
- a link to the web breakdown

**Officials** open the dashboard in a desktop browser.

**On stage:** the presenter shows the farmer screen on a phone or projector and the dashboard on a laptop.

## Capabilities and Constraints

**Interface language:** English first, with a Hindi toggle on every screen. Hindi labels must fit without breaking layouts.

**Farmer languages:** **Hindi, Awadhi and Bhojpuri** are first-class.
- A farmer can ask in any of the three.
- The answer comes back in the same language, by text and voice (Devanagari script).
- The answer page offers a language switch for the answer text: हिंदी / अवधी / भोजपुरी.
- Speech accuracy is measured separately for each language and shown honestly.
- When a dialect isn't recognised confidently, the system falls back to Hindi and says so.

**Data:**
- live daily prices from data.gov.in (Agmarknet feed)
- history from Ashoka CEDA, which must show the credit "Data: CEDA Agri Market Data, Ashoka University"
- the UP mandi list from Agmarknet (251 mandis, 73 districts)

**Demo scope:**
- crops: potato and paddy are fully proven; wheat, mustard and onion get prices, take-home and MSP
- region: the mandis around Lucknow, Barabanki and Sitapur

**Assumed values** (transport tariffs, mandi charges, cold-storage rent) are placeholders until field quotes arrive. They must be visibly labelled "assumed" wherever they appear.

**Every answer screen shows** the price source and date, plus a range or probability for any forecast.

**Snapshot mode:** a frozen real day of data keeps the demo working without a network.

**Not built:** a native app, offline mode, user accounts, or payments.

## Brand Commitments

The name is **Mandi Salah** (मंडी सलाह, "mandi advice"). It appears on the submitted idea deck (`submission/Mandi_Salah_Idea_Deck_v2.pdf`) and must stay consistent across the app, the dashboard and the WhatsApp bot.

The deck's visual style is **not** binding. The user asked for new design directions to be explored for the product.

## Evidence on Hand

**Available:**
- the official MSP and procurement rules with sources (`backend/data/rules/msp.yaml`)
- the 251-mandi UP list (from Agmarknet)

**Coming:**
- real daily prices, once the data.gov.in and CEDA keys are added

**Not available yet, so never fabricate it:**
- backtest results
- forecast accuracy
- speech accuracy
- farmer testimonials
- user counts
- any deployment claim

The deck's numbers (Lucknow ₹1,250 / Barabanki ₹1,340 / Sitapur ₹1,400) are illustrative only and must not appear as real data.

## Product Principles

1. **A decision first, the numbers behind it second.** The answer reads in one glance; the breakdown proves it.
2. **Every figure can be traced.** Each one shows its source and date, or is labelled as assumed.
3. **Uncertainty is shown, not hidden.** Show ranges and the chance of loss; say plainly when the evidence is thin.
4. **Built for the worst phone in the room.** It must work on a cheap Android, on a slow connection, in sunlight, for someone who reads little English.
5. **Plug in, don't replace.** Agmarknet and e-NAM stay the backbone; we add the decision layer.

## Accessibility & Inclusion

- WCAG 2.2 AA contrast, and legible outdoors.
- Large touch targets.
- Meaning is never carried by colour alone.
- Devanagari typography that is comfortable at small sizes.
- Simple words and numerals people can read at a glance.
- Every voice answer has a text equivalent.
- Respect reduced-motion settings.
