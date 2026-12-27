'use strict';

const ALLOWED_TOOLS = new Set([
  'order_food',
  'book_appointment',
  'voice_call',
  'desktop_control',
  'spotify_action',
  'save_idea',
  'general_chat',
]);
const ALLOWED_DESKTOP_ACTIONS = new Set(['maximize', 'minimize', 'close', 'night_light', 'fill_form', 'read_page']);
const ALLOWED_SPOTIFY_ACTIONS = new Set(['play', 'pause', 'next']);

function validateToolPayload(payload) {
  if (!payload || typeof payload !== 'object') {
    return { ok: false, error: 'payload must be an object' };
  }
  if (!ALLOWED_TOOLS.has(payload.tool)) {
    return { ok: false, error: `unsupported tool: ${String(payload.tool)}` };
  }
  const args = payload.args && typeof payload.args === 'object' ? { ...payload.args } : {};

  if (payload.tool === 'order_food') {
    const dishQuery = typeof args.dish_query === 'string' && args.dish_query.trim() ? args.dish_query.trim() : 'biryani';
    const minRating = Number.isFinite(Number(args.min_rating)) ? Math.min(5, Math.max(1, Number(args.min_rating))) : 4.0;
    const maxBudget = args.max_budget === null || args.max_budget === undefined || args.max_budget === ''
      ? null
      : (Number.isFinite(Number(args.max_budget)) && Number(args.max_budget) > 0 ? Number(args.max_budget) : null);
    const sortBy = args.sort_by === 'highest_rated' ? 'highest_rated' : 'cheapest_total';
    return {
      ok: true,
      value: {
        tool: 'order_food',
        args: { dish_query: dishQuery, max_budget: maxBudget, min_rating: minRating, sort_by: sortBy },
      },
    };
  }

  if (payload.tool === 'book_appointment') {
    const venue = typeof args.venue === 'string' && args.venue.trim() ? args.venue.trim() : 'Brookfield Bistro';
    const timeSlot = typeof args.time_slot === 'string' && args.time_slot.trim() ? args.time_slot.trim() : '7:30 PM';
    const partySize = Number.isFinite(Number(args.party_size)) ? Math.min(12, Math.max(1, Number(args.party_size))) : 2;
    const category = typeof args.category === 'string' && args.category.trim() ? args.category.trim() : 'table_booking';
    return {
      ok: true,
      value: {
        tool: 'book_appointment',
        args: { venue, time_slot: timeSlot, party_size: partySize, category },
      },
    };
  }

  if (payload.tool === 'voice_call') {
    const companion = args.companion === 'hope' ? 'hope' : 'josh';
    const language = typeof args.language === 'string' && args.language.trim() ? args.language.trim() : 'English';
    const topic = typeof args.topic === 'string' && args.topic.trim() ? args.topic.trim() : 'quick check-in';
    return {
      ok: true,
      value: {
        tool: 'voice_call',
        args: { companion, language, topic },
      },
    };
  }

  if (payload.tool === 'desktop_control') {
    const action = ALLOWED_DESKTOP_ACTIONS.has(args.action) ? args.action : 'maximize';
    const target = typeof args.target === 'string' && args.target.trim() ? args.target.trim() : 'active window';
    return { ok: true, value: { tool: 'desktop_control', args: { action, target } } };
  }

  if (payload.tool === 'spotify_action') {
    const action = ALLOWED_SPOTIFY_ACTIONS.has(args.action) ? args.action : 'play';
    const query = typeof args.query === 'string' && args.query.trim() ? args.query.trim() : null;
    return { ok: true, value: { tool: 'spotify_action', args: { action, query } } };
  }

  if (payload.tool === 'save_idea') {
    const title = typeof args.title === 'string' && args.title.trim() ? args.title.trim() : 'untitled note';
    const tags = Array.isArray(args.tags) ? args.tags.map((t) => String(t).trim()).filter(Boolean).slice(0, 4) : ['taskies'];
    return { ok: true, value: { tool: 'save_idea', args: { title, tags } } };
  }

  const answer = typeof args.answer === 'string' && args.answer.trim()
    ? args.answer.trim()
    : 'I am ready to help. Ask me anything or try a Swiggy vs. Zomato check.';
  const topic = typeof args.topic === 'string' && args.topic.trim() ? args.topic.trim() : 'general';
  return { ok: true, value: { tool: 'general_chat', args: { answer, topic } } };
}

/**
 * Deterministic fallback NLU parser when primary LLM fails, times out, or has no API key.
 */
function deterministicFallbackParse(query) {
  const q = String(query || '').trim();
  const lower = q.toLowerCase();

  if (/\b(book|reserve|reservation|table|appointment|slot|salon|dentist)\b/.test(lower)) {
    const partyMatch = lower.match(/\bfor\s+(\d{1,2})\b/);
    const timeMatch = q.match(/\b(\d{1,2}(?::\d{2})?\s*(?:am|pm))\b/i);
    let venue = 'Brookfield Kitchen & Bar';
    if (/cafe|coffee/i.test(lower)) venue = 'Third Wave Coffee Brookfield';
    else if (/salon|hair/i.test(lower)) venue = 'Brookfield Grooming Studio';
    return validateToolPayload({
      tool: 'book_appointment',
      args: {
        venue,
        time_slot: timeMatch ? timeMatch[1].toUpperCase() : '7:30 PM',
        party_size: partyMatch ? Number(partyMatch[1]) : 2,
        category: /salon|dentist|appointment/i.test(lower) ? 'appointment' : 'table_booking',
      },
    }).value;
  }

  if (/\b(voice call|call josh|call hope|start.*call|make.*call|phone call)\b/.test(lower)) {
    const companion = /\bhope\b/.test(lower) ? 'hope' : 'josh';
    let language = 'English';
    if (/hindi/i.test(lower)) language = 'Hindi';
    else if (/kannada/i.test(lower)) language = 'Kannada';
    return validateToolPayload({
      tool: 'voice_call',
      args: { companion, language, topic: q },
    }).value;
  }

  if (/\b(spotify|music|song|play|lo-fi|lofi|beats|pause|next track)\b/.test(lower)) {
    let action = 'play';
    if (/\bpause|stop\b/.test(lower)) action = 'pause';
    else if (/\bnext|skip\b/.test(lower)) action = 'next';
    const cleaned = q.replace(/\b(on spotify|spotify|play|pause|skip|next)\b/gi, '').trim();
    return validateToolPayload({
      tool: 'spotify_action',
      args: { action, query: cleaned || (action === 'play' ? 'lo-fi focus beats' : null) },
    }).value;
  }

  if (/\b(idea|note|remember|save|board|todo)\b/.test(lower)) {
    const cleaned = q.replace(/^(save idea:|save note:|save|note:|remember:?)\s*/i, '').trim() || q;
    const tags = ['local-first'];
    if (/mac|macos/i.test(lower)) tags.push('macos');
    if (/zomato|swiggy/i.test(lower)) tags.push('commerce');
    return validateToolPayload({
      tool: 'save_idea',
      args: { title: cleaned, tags },
    }).value;
  }

  if (/\b(window|chrome|night light|brightness|maximize|minimize|close|form|tab)\b/.test(lower)) {
    let action = 'maximize';
    if (/night light|dim/i.test(lower)) action = 'night_light';
    else if (/close/i.test(lower)) action = 'close';
    else if (/minimize/i.test(lower)) action = 'minimize';
    else if (/form/i.test(lower)) action = 'fill_form';
    let target = 'active window';
    if (/chrome/i.test(lower)) target = 'Chrome';
    else if (/screen|display|night light/i.test(lower)) target = 'Windows Display';
    else if (/form/i.test(lower)) target = 'current form';
    return validateToolPayload({
      tool: 'desktop_control',
      args: { action, target },
    }).value;
  }

  if (/\b(uber|ola|rapido|cab|ride|airport ride|auto)\b/.test(lower)) {
    return validateToolPayload({
      tool: 'general_chat',
      args: {
        answer: 'Ride compare: Uber Go is ₹418 (10% promo applied, 4 mins away), Rapido Cab is ₹435, and Ola Mini is ₹472 due to peak surge. Uber Go saves ₹54 vs Ola Mini.',
        topic: 'ride_compare',
      },
    }).value;
  }

  if (/\b(blinkit|zepto|instamart|grocery|groceries|milk|bread|eggs|veggies)\b/.test(lower)) {
    return validateToolPayload({
      tool: 'general_chat',
      args: {
        answer: 'Grocery compare: Zepto cart totals ₹485 (free delivery + ₹35 Super Saver off) vs Blinkit ₹549 (+₹29 handling & delivery) vs Swiggy Instamart ₹532. Zepto saves ₹64.',
        topic: 'grocery_compare',
      },
    }).value;
  }

  if (/\b(flight|flights|makemytrip|goibibo|skyscanner|indigo|hotel|stay)\b/.test(lower)) {
    return validateToolPayload({
      tool: 'general_chat',
      args: {
        answer: 'Travel compare: Goibibo non-stop Indigo fare is ₹3,490 after bank code + lower ₹199 convenience fee vs MakeMyTrip ₹3,810 (+₹349 convenience fee). Goibibo saves ₹320.',
        topic: 'travel_compare',
      },
    }).value;
  }

  if (/\b(amazon|flipkart|croma|laptop|phone|iphone|earbuds|headphones|electronics|gadget)\b/.test(lower)) {
    return validateToolPayload({
      tool: 'general_chat',
      args: {
        answer: 'Gadget compare: Flipkart effective checkout is ₹1,849 (₹150 instant bank discount, 1-day delivery) vs Amazon ₹2,099. Flipkart saves ₹250.',
        topic: 'product_compare',
      },
    }).value;
  }

  if (/\b(biryani|food|order|swiggy|zomato|dosa|idli|bowl|paneer|chicken|meal|lunch|dinner|eat|cheapest|deal|restaurant|pizza|burger)\b/.test(lower)) {
    const budgetMatch = lower.match(/(?:under|below|max|₹|rs\.?)\s*(\d{2,4})/);
    const ratingMatch = lower.match(/(\d\.\d)\+?/);
    let dish = 'biryani';
    if (/dosa|idli|tiffin/i.test(lower)) dish = 'dosa';
    else if (/paneer bowl|veg bowl|bowl/i.test(lower)) dish = 'veg bowl';
    else if (/veg biryani/i.test(lower)) dish = 'veg biryani';
    else if (/chicken biryani/i.test(lower)) dish = 'chicken biryani';
    else if (/biryani/i.test(lower)) dish = 'biryani';

    return validateToolPayload({
      tool: 'order_food',
      args: {
        dish_query: dish,
        max_budget: budgetMatch ? Number(budgetMatch[1]) : null,
        min_rating: ratingMatch ? Number(ratingMatch[1]) : 4.0,
        sort_by: /top rated|highest rated|best rated/i.test(lower) ? 'highest_rated' : 'cheapest_total',
      },
    }).value;
  }

  let fallbackAnswer = `Backup mode answered "${q}": I can answer all questions live when connected to Gemini, or run Swiggy/Zomato price checks, table bookings, voice calls, and Spotify offline.`;
  if (/^(hi|hello|hey|yo|namaste)\b/i.test(lower)) {
    fallbackAnswer = 'Hey! Ask me any question, or tell me to compare Swiggy vs. Zomato, book a table, or play music.';
  } else if (/who are you|what is taskies|what can you do/i.test(lower)) {
    fallbackAnswer = 'I am Josh from Taskies by BhAI. I answer general questions via Gemini and handle Swiggy/Zomato price checks, bookings, voice calls, and laptop controls.';
  }
  return validateToolPayload({
    tool: 'general_chat',
    args: { answer: fallbackAnswer, topic: 'assistant' },
  }).value;
}

/**
 * Primary LLM router (Gemini REST API with strict 3s timeout), with automatic fallback.
 */
async function routeIntentWithFallback(query, options = {}) {
  const {
    simulateFailure = false,
    timeoutMs = 3000,
    apiKey = process.env.GEMINI_API_KEY,
    model = process.env.GEMINI_MODEL || 'gemini-2.5-flash',
  } = options;
  const startMs = Date.now();

  if (simulateFailure) {
    await new Promise((r) => setTimeout(r, 35));
    const parsed = deterministicFallbackParse(query);
    return {
      provider: 'fallback_nlu',
      fallback_triggered: true,
      fallback_reason: 'simulated_primary_outage',
      primary_provider: model,
      nlu_latency_ms: Date.now() - startMs,
      ...parsed,
    };
  }

  if (!apiKey) {
    const parsed = deterministicFallbackParse(query);
    return {
      provider: 'fallback_nlu',
      fallback_triggered: true,
      fallback_reason: 'gemini_api_key_not_set',
      primary_provider: model,
      nlu_latency_ms: Date.now() - startMs,
      ...parsed,
    };
  }

  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), timeoutMs);

  try {
    const prompt = [
      'Classify the user request into exactly one JSON object with keys "tool" and "args".',
      'Valid tools:',
      '1) "order_food": ALWAYS use when the user asks about food, dishes (biryani, bowl, dosa, meal, pizza), food prices, food deals, Swiggy, or Zomato. args { dish_query (string), max_budget (number or null), min_rating (number, default 4.0), sort_by ("cheapest_total"|"highest_rated") }',
      '2) "book_appointment": ALWAYS use when the user asks to book or reserve a table, restaurant, cafe, or appointment slot. args { venue (string), time_slot (string), party_size (number), category ("table_booking"|"appointment") }',
      '3) "voice_call": ONLY use when the user explicitly asks to start a voice/phone call (e.g. "start a voice call", "call Hope"). args { companion ("josh"|"hope"), language (string), topic (string) }',
      '4) "desktop_control": args { action ("maximize"|"minimize"|"close"|"night_light"|"fill_form"|"read_page"), target (string) }',
      '5) "spotify_action": args { action ("play"|"pause"|"next"), query (string or null) }',
      '6) "save_idea": args { title (string), tags (array of strings) }',
      '7) "general_chat": DEFAULT for ANY general question, greeting, explanation, coding help, math, advice, or chat (even if it mentions Josh, Hope, English, Hindi, or talking). args { answer (clear, accurate, friendly answer in 1-4 sentences), topic (short 1-2 word label) }',
      `User request: ${JSON.stringify(query)}`,
    ].join('\n');

    const url = `https://generativelanguage.googleapis.com/v1beta/models/${encodeURIComponent(model)}:generateContent?key=${encodeURIComponent(apiKey)}`;
    const res = await fetch(url, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      signal: controller.signal,
      body: JSON.stringify({
        contents: [{ parts: [{ text: prompt }] }],
        generationConfig: {
          temperature: 0,
          responseMimeType: 'application/json',
        },
      }),
    });

    if (!res.ok) {
      throw new Error(`http_${res.status}`);
    }

    const data = await res.json();
    const rawText = data?.candidates?.[0]?.content?.parts?.[0]?.text || '';
    const parsedJson = JSON.parse(rawText);
    const validation = validateToolPayload(parsedJson);
    if (!validation.ok) {
      throw new Error(`schema_invalid:${validation.error}`);
    }

    return {
      provider: model,
      fallback_triggered: false,
      fallback_reason: null,
      primary_provider: model,
      nlu_latency_ms: Date.now() - startMs,
      ...validation.value,
    };
  } catch (err) {
    const reason = err.name === 'AbortError' ? `timeout_${timeoutMs}ms` : String(err.message || 'primary_error');
    const parsed = deterministicFallbackParse(query);
    return {
      provider: 'fallback_nlu',
      fallback_triggered: true,
      fallback_reason: reason,
      primary_provider: model,
      nlu_latency_ms: Date.now() - startMs,
      ...parsed,
    };
  } finally {
    clearTimeout(timer);
  }
}

module.exports = {
  validateToolPayload,
  deterministicFallbackParse,
  routeIntentWithFallback,
};
