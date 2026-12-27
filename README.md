# Taskies Agent Router & Deal Verifier Concept

Built for **Shots by Taskies 4.0** (Bengaluru) as an AI & Backend proof-of-work pairing a `taskies.tech` showcase with a live SSE agent router and deterministic deal-ranking engine.

## Architecture

1. **Probabilistic NLU + Automatic Fallback (`src/agentRouter.js`)**:
   - `POST /agent/run` classifies user prompts into strict tool schemas (`order_food`, `desktop_control`, `spotify_action`, `save_idea`).
   - Calls `gemini-2.5-flash` with a `3,000 ms` timeout when `GEMINI_API_KEY` is configured.
   - Automatically triggers `fallback_nlu` on outage, timeout, rate limit, schema error, or when `simulate_primary_failure: true` is toggled in the UI.
2. **Deterministic Swiggy-Style Deal Engine (`src/dealEngine.js`)**:
   - Filters closed restaurants (`is_open === false`) and low-rated stores (`rating < min_rating`).
   - Computes exact checkout totals (`item_price + packaging_fee - capped_promo + delivery_fee + 5% GST`) in backend code so the LLM never hallucinates prices.
3. **Live SSE Trace Workbench (`public/index.html`, `public/app.js`)**:
   - Streams `thinking`, `fallback_triggered`, `tool_selected`, `tool_result`, and `final_response` events in real time.

## Run Locally (Works Offline)

```bash
node server.js
```

Open `http://127.0.0.1:4173`.

Optional: enable live Gemini routing before fallback:

```bash
GEMINI_API_KEY=your_key node server.js
```

## Run Unit Tests

```bash
node --test test/engine.test.js
```
# taskies
