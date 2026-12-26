const http = require('node:http');
const { URL } = require('node:url');
const { compareFood, bookAppointment } = require('./src/dealEngine');
const { parseIntent } = require('./src/fallback_nlu');

const PORT = Number(process.env.PORT || 3000);
const MAX_PROMPT = 1000;
const WINDOW_MS = 60_000;
const RATE_LIMIT = 20;
const buckets = new Map();

function validIntent(value) {
  if (!value || typeof value !== 'object' || !['order_food', 'book_appointment', 'unknown'].includes(value.intent) || !value.slots || typeof value.slots !== 'object') return false;
  if (value.intent === 'order_food') return typeof value.slots.vegOnly === 'boolean' && typeof value.slots.fastest === 'boolean' && typeof value.slots.minRating === 'number';
  if (value.intent === 'book_appointment') return (value.slots.date == null || typeof value.slots.date === 'string') && (value.slots.time == null || typeof value.slots.time === 'string');
  return true;
}
async function gemini(prompt) {
  if (!process.env.GEMINI_API_KEY) throw new Error('GEMINI_API_KEY is not set');
  const model = process.env.GEMINI_MODEL || 'gemini-3.5-flash-lite';
  const controller = new AbortController(); const timer = setTimeout(() => controller.abort(), 6000);
  try {
    const response = await fetch(`https://generativelanguage.googleapis.com/v1beta/models/${encodeURIComponent(model)}:generateContent?key=${encodeURIComponent(process.env.GEMINI_API_KEY)}`, {
      method: 'POST', signal: controller.signal, headers: { 'content-type': 'application/json' },
      body: JSON.stringify({ contents: [{ parts: [{ text: `Extract intent only. Return JSON with intent (order_food|book_appointment|unknown) and slots. order_food slots: vegOnly boolean, fastest boolean, minRating number. book_appointment slots: date and time. Prompt: ${prompt}` }] }], generationConfig: { responseMimeType: 'application/json' } }),
    });
    if (!response.ok) throw new Error(`Gemini HTTP ${response.status}`);
    const payload = await response.json(); const parsed = JSON.parse(payload.candidates?.[0]?.content?.parts?.[0]?.text || '');
    if (!validIntent(parsed)) throw new Error('Gemini returned malformed intent');
    return parsed;
  } finally { clearTimeout(timer); }
}
async function secondary(prompt) {
  if (!process.env.SECONDARY_LLM_KEY) throw new Error('Secondary LLM is not configured');
  const controller = new AbortController(); const timer = setTimeout(() => controller.abort(), 6000);
  try {
    const response = await fetch(`${process.env.SECONDARY_LLM_URL}/chat/completions`, { method: 'POST', signal: controller.signal, headers: { authorization: `Bearer ${process.env.SECONDARY_LLM_KEY}`, 'content-type': 'application/json' }, body: JSON.stringify({ model: process.env.SECONDARY_LLM_MODEL, messages: [{ role: 'user', content: `Extract intent JSON only (order_food|book_appointment|unknown) with slots. ${prompt}` }], response_format: { type: 'json_object' } }) });
    if (!response.ok) throw new Error(`Secondary LLM HTTP ${response.status}`);
    const payload = await response.json(); const parsed = JSON.parse(payload.choices?.[0]?.message?.content || '');
    if (!validIntent(parsed)) throw new Error('Secondary LLM returned malformed intent');
    return parsed;
  } finally { clearTimeout(timer); }
}
function send(res, code, body) { res.writeHead(code, { 'content-type': 'application/json; charset=utf-8', 'access-control-allow-origin': process.env.FRONTEND_ORIGIN || 'null', 'access-control-allow-methods': 'POST, OPTIONS', 'access-control-allow-headers': 'content-type' }); res.end(JSON.stringify(body)); }
function rateLimited(ip) { const now = Date.now(); const prior = buckets.get(ip) || []; const recent = prior.filter((time) => now - time < WINDOW_MS); recent.push(now); buckets.set(ip, recent); return recent.length > RATE_LIMIT; }
function makeServer() {
  return http.createServer(async (req, res) => {
    const origin = process.env.FRONTEND_ORIGIN;
    if (req.method === 'OPTIONS') { res.writeHead(204, { 'access-control-allow-origin': origin || 'null', 'access-control-allow-methods': 'POST, OPTIONS', 'access-control-allow-headers': 'content-type' }); return res.end(); }
    if (req.method !== 'POST' || new URL(req.url, 'http://localhost').pathname !== '/agent/run') return send(res, 404, { error: 'Not found' });
    if (origin && req.headers.origin && req.headers.origin !== origin) return send(res, 403, { error: 'Origin not allowed' });
    if (rateLimited(req.socket.remoteAddress || 'unknown')) return send(res, 429, { error: 'Too many requests' });
    let raw = ''; for await (const chunk of req) { raw += chunk; if (raw.length > 10_000) return send(res, 413, { error: 'Request too large' }); }
    let body; try { body = JSON.parse(raw); } catch { return send(res, 400, { error: 'Invalid JSON' }); }
    if (typeof body.prompt !== 'string' || body.prompt.trim().length === 0 || body.prompt.length > MAX_PROMPT) return send(res, 400, { error: `Prompt must be 1-${MAX_PROMPT} characters` });
    res.writeHead(200, { 'content-type': 'text/event-stream', 'cache-control': 'no-cache', connection: 'keep-alive', 'access-control-allow-origin': origin || 'null' });
    const emit = (event, data) => res.write(`event: ${event}\ndata: ${JSON.stringify(data)}\n\n`);
    emit('thinking', { message: 'Understanding your request...' });
    let intent; let tier;
    if (!body.simulatePrimaryOutage) { try { intent = await gemini(body.prompt); tier = 'primary'; } catch {} }
    if (!intent) { try { intent = await secondary(body.prompt); tier = 'secondary'; } catch {} }
    if (!intent) { intent = parseIntent(body.prompt); tier = 'parser'; }
    emit('tool_selected', { tool: intent.intent, tier });
    let result;
    try {
      if (intent.intent === 'order_food') result = compareFood(intent.slots);
      else if (intent.intent === 'book_appointment') result = bookAppointment(intent.slots);
      else result = { message: intent.response || 'I can compare food or book an appointment.' };
    } catch (error) { result = { error: error.message }; }
    emit('tool_result', { result, tier }); emit('final_response', { message: result.error || (intent.intent === 'book_appointment' ? result.booked ? 'Appointment booked.' : `That slot is taken. Next free slot: ${result.suggestion || 'none today'}.` : intent.intent === 'order_food' ? `${result.length} demo options found.` : result.message), tier });
    res.end();
  });
}
if (require.main === module) makeServer().listen(PORT, () => process.stdout.write(`Agent API listening on ${PORT}\n`));
module.exports = { makeServer, validIntent };
