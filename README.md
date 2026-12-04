# Mandi Salah · मंडी सलाह

**Sell today, or take the crop to another mandi? Net take-home per mandi for Uttar Pradesh farmers, from real
Agmarknet prices, in Hindi, Awadhi or Bhojpuri.**

Built by Team KisanOps for the AI Kaushal Hackathon 2026 (InMobi and the Government of Uttar Pradesh), use case
*Farmer Market Price Intelligence – Mandi Advisory*.

## What it does

- A farmer asks in their own words, for example "मेरे पास 40 क्विंटल आलू है, बाराबंकी में, आज बेचूं या रुकूं?"
- The engine finds nearby mandis with a recent price. It compares them like for like (same variety and grade) and
  ranks them by **net take-home for this load**, after per-trip transport, commission and handling.
- The answer comes back in the farmer's language. It shows:
  - a 14-day outlook drawn as a panchang calendar
  - the odds that waiting pays
  - MSP status from coded rules
  - the source and date of every price
- On **WhatsApp** the same advice comes back as a text, with a link to the full page. The farmer can answer in pieces
  (crop and load first, then the village, or a shared location), and the dialect is kept across messages.
  Webhook: `/api/whatsapp/webhook`.
- By **SMS** the same conversation runs from any basic phone: the farmer texts a gateway phone (TextBee, an Android
  phone with an Indian SIM) and gets a shorter answer back by SMS, with the link. Webhook: `/api/sms/webhook`.
- Officials get a dashboard for **paddy, wheat, mustard, potato and onion**, one crop at a time:
  - **sales below MSP while government buying is open** (paddy now), on a map
  - **low-price hotspots**: mandis paying 20–40% less than nearby mandis the same day, same variety and grade
  - prices far out of line with nearby mandis (likely entry slips)
  - the arrival season, from history (potato and paddy)
  - hover a mandi on the map for its latest price; click it for a selling plan there (take-home for the load,
    what nearby mandis pay after transport, the 14-day outlook)

## Proof, not claims

A rolling-origin backtest runs the real engine on past dates. It uses only the prices known the day before, then
compares the farmer's actual take-home with selling at the nearest mandi that day.

- **The rules were chosen on 2020–21 only.** 2022 onward was never used to pick anything.
- **2,757 weekly decisions** for potato and paddy around Lucknow, Jan 2022 to Oct 2026. When the advice differed from
  the nearest mandi (1,309 times), the farmer took home **a median of +₹91 a quintal more**, and came out ahead 86% of
  the time. Across all decisions the mean gain is +₹65 a quintal.
- A mandi whose price is far out of line with its neighbours (likely an entry slip) is never the recommendation, and
  the backtest gives it no credit either. Waiting is advised only when waiting paid in 9 of 10 past cases.
- Transport and mandi costs are still placeholder assumptions, labelled as such everywhere. Modal-price gaps can partly
  reflect quality. The evidence page lists every caveat.

The language model only understands the question and words the answer: Claude when its key is set, otherwise Gemini
(free tier) or Grok through their OpenAI-compatible APIs, otherwise the rule-based parser and the plain templates.
**It never computes or writes a number**: a guard rejects any wording that adds or changes one.

## Data

| What | Source |
|---|---|
| Live daily prices | data.gov.in, *Current Daily Price of Various Commodities* (Agmarknet) |
| Price history, Oct 2025 onward | data.gov.in, *Variety-wise Daily Market Prices* |
| Price and arrival history, 2019 – Oct 2025 | CEDA Agri Market Data, Ashoka University |
| MSP and procurement windows | Government of India (CCEA) releases; UP announcements |
| Mandi list and locations | Agmarknet master data; OpenStreetMap (Nominatim); road distance from OSRM |

## Run it (Windows)

```
C:\Users\harsh\.venvs\mandi-salah\Scripts\activate
cd backend
copy .env.example .env          # then add your own keys; never commit .env
python -m app.collectors.run datagov
python -m uvicorn app.main:app --port 8000
python -m pytest -q             # 90 tests

cd ..\frontend
npm install
npm run dev                     # http://localhost:5173
```

Deployment: one free Render service (`render.yaml` + `Dockerfile`) serves the web app and the API on one address, with
a dated price snapshot (`backend/data/snapshot.db.gz`) so the demo works through a data outage.

## Repo map

- `backend/app/collectors`: data.gov.in, CEDA and Agmarknet master data
- `backend/app/engine`: price lookup, distances, take-home, outlook, decision
- `backend/app/language`: parsing and answers in 4 languages
- `backend/app/backtest.py`: calibration and the evidence
- `backend/app/dashboard.py`: the officials' view
- `backend/app/whatsapp.py`: the WhatsApp channel (Meta Cloud API) and the conversation code SMS shares
- `backend/app/sms.py`: the SMS channel (TextBee)
- `frontend/src`: the Panchang Calendar interface (see `DESIGN.md`)
- `CLAUDE.md`: decisions, data findings and status
