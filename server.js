'use strict';

const http = require('http');
const fs = require('fs');
const path = require('path');
const { loadRestaurants, rankFoodDeals } = require('./src/dealEngine');
const { routeIntentWithFallback } = require('./src/agentRouter');

// Load .env variables without external dependencies
function loadEnvFile(envPath) {
  if (!fs.existsSync(envPath)) return;
  const lines = fs.readFileSync(envPath, 'utf8').split(/\r?\n/);
  for (const line of lines) {
    const trimmed = line.trim();
    if (!trimmed || trimmed.startsWith('#')) continue;
    const eqIdx = trimmed.indexOf('=');
    if (eqIdx === -1) continue;
    const key = trimmed.slice(0, eqIdx).trim();
    let val = trimmed.slice(eqIdx + 1).trim();
    if ((val.startsWith('"') && val.endsWith('"')) || (val.startsWith("'") && val.endsWith("'"))) {
      val = val.slice(1, -1);
    }
    if (key && !(key in process.env)) {
      process.env[key] = val;
    }
  }
}

loadEnvFile(path.join(__dirname, '.env'));

const PORT = Number(process.env.PORT || 4173);
const PUBLIC_DIR = path.join(__dirname, 'public');
const IS_VERCEL = Boolean(process.env.VERCEL || process.env.NOW_REGION);
const IDEAS_FILE = IS_VERCEL
  ? '/tmp/taskies-ideas.json'
  : path.join(__dirname, 'data', 'ideas.json');
let memoryIdeas = [];

const MIME_TYPES = {
  '.html': 'text/html; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.js': 'application/javascript; charset=utf-8',
  '.json': 'application/json; charset=utf-8',
  '.svg': 'image/svg+xml',
  '.png': 'image/png',
};

function readIdeas() {
  try {
    if (!fs.existsSync(IDEAS_FILE)) return memoryIdeas;
    return JSON.parse(fs.readFileSync(IDEAS_FILE, 'utf8'));
  } catch {
    return memoryIdeas;
  }
}

function saveIdeaRecord({ title, tags }) {
  const ideas = readIdeas();
  const entry = {
    id: `idea-${Date.now()}`,
    title,
    tags,
    saved_at: new Date().toISOString(),
  };
  const updated = [entry, ...ideas].slice(0, 20);
  memoryIdeas = updated;
  try {
    fs.mkdirSync(path.dirname(IDEAS_FILE), { recursive: true });
    fs.writeFileSync(IDEAS_FILE, JSON.stringify(updated, null, 2));
  } catch {
    // Keep memory fallback when filesystem is read-only
  }
  return { saved: entry, total_ideas: updated.length, recent: updated.slice(0, 4) };
}

function sendJson(res, statusCode, data) {
  res.writeHead(statusCode, { 'Content-Type': 'application/json; charset=utf-8' });
  res.end(JSON.stringify(data));
}

function readBody(req) {
  return new Promise((resolve, reject) => {
    const chunks = [];
    let size = 0;
    req.on('data', (chunk) => {
      size += chunk.length;
      if (size > 64 * 1024) {
        reject(new Error('payload too large'));
        req.destroy();
        return;
      }
      chunks.push(chunk);
    });
    req.on('end', () => resolve(Buffer.concat(chunks).toString('utf8')));
    req.on('error', reject);
  });
}

function writeSse(res, event, data) {
  res.write(`event: ${event}\n`);
  res.write(`data: ${JSON.stringify(data)}\n\n`);
}

function executeTool(toolName, args) {
  if (toolName === 'order_food') {
    const ranked = rankFoodDeals(args);
    const w = ranked.winner;
    return {
      tool: 'order_food',
      result: ranked,
      reply: w
        ? `Best deal is ${w.item} from ${w.restaurant} on ${w.best_platform.toUpperCase()} at ₹${w.true_total} total (saves ₹${w.savings_vs_other_app} vs ${w.best_platform === 'swiggy' ? 'Zomato' : 'Swiggy'}, after ${w.promo_code !== 'NONE' ? w.promo_code : 'fees'} & 5% GST).`
        : `No open restaurant matched "${args.dish_query}" within your rating and budget filters. ${ranked.rejected.length} option(s) were rejected by backend guardrails.`,
      character: 'hope',
    };
  }

  if (toolName === 'book_appointment') {
    const confirmationCode = `BK-${Math.floor(1000 + Math.random() * 9000)}`;
    return {
      tool: 'book_appointment',
      result: {
        status: 'slot_reserved',
        confirmation_code: confirmationCode,
        venue: args.venue,
        time_slot: args.time_slot,
        party_size: args.party_size,
        category: args.category,
        policy: 'free reschedule until 1h prior',
      },
      reply: `Reserved ${args.category === 'table_booking' ? `table for ${args.party_size}` : 'appointment slot'} at ${args.venue} for ${args.time_slot} (ref ${confirmationCode}).`,
      character: 'hope',
    };
  }

  if (toolName === 'voice_call') {
    const sessionToken = `ephem_${Math.random().toString(36).slice(2, 10)}`;
    return {
      tool: 'voice_call',
      result: {
        ephemeral_session: sessionToken,
        companion: args.companion,
        language: args.language,
        signup_required: false,
        echo_cancellation: true,
        transport: 'WebRTC / WebSocket fallback',
      },
      reply: `Started zero-signup ${args.language} voice session (${sessionToken}) with ${args.companion === 'hope' ? 'Hope' : 'Josh'} — echo cancellation active.`,
      character: args.companion,
    };
  }

  if (toolName === 'desktop_control') {
    return {
      tool: 'desktop_control',
      result: {
        executed: true,
        action: args.action,
        target: args.target,
        mode: 'allowlisted_os_action',
      },
      reply: `Executed ${args.action.replace('_', ' ')} on ${args.target} using allowlisted desktop controls.`,
      character: 'josh',
    };
  }

  if (toolName === 'spotify_action') {
    const track = args.query || 'Lo-Fi Focus Beats';
    return {
      tool: 'spotify_action',
      result: {
        player: 'spotify_desktop',
        action: args.action,
        track,
        state: args.action === 'pause' ? 'paused' : 'playing',
      },
      reply: args.action === 'pause'
        ? 'Paused Spotify playback.'
        : `Now ${args.action === 'next' ? 'playing next track' : 'playing'} "${track}" on Spotify.`,
      character: 'hope',
    };
  }

  if (toolName === 'general_chat') {
    return {
      tool: 'general_chat',
      result: {
        topic: args.topic || 'general',
        answer: args.answer,
        mode: 'direct_ai_qa',
      },
      reply: args.answer,
      character: 'josh',
    };
  }

  const saved = saveIdeaRecord(args);
  return {
    tool: 'save_idea',
    result: saved,
    reply: `Saved "${saved.saved.title}" to your local-first Idea Board (${saved.total_ideas} total notes).`,
    character: 'josh',
  };
}

async function handleAgentRun(req, res) {
  let body;
  try {
    if (req.body !== undefined && req.body !== null) {
      body = typeof req.body === 'string' ? JSON.parse(req.body || '{}') : req.body;
    } else {
      const raw = await readBody(req);
      body = raw ? JSON.parse(raw) : {};
    }
  } catch {
    return sendJson(res, 400, { error: 'Invalid JSON request body' });
  }

  const query = typeof body.query === 'string' ? body.query.trim() : '';
  if (!query) {
    return sendJson(res, 400, { error: 'Query is required' });
  }

  const simulateFailure = Boolean(body.simulate_primary_failure);
  const requestStart = Date.now();

  res.writeHead(200, {
    'Content-Type': 'text/event-stream; charset=utf-8',
    'Cache-Control': 'no-cache, no-transform',
    Connection: 'keep-alive',
  });

  writeSse(res, 'thinking', {
    step: 'intent_routing',
    message: 'Classifying request against strict tool schemas...',
    elapsed_ms: Date.now() - requestStart,
  });

  const route = await routeIntentWithFallback(query, { simulateFailure });

  if (route.fallback_triggered) {
    writeSse(res, 'fallback_triggered', {
      from_provider: route.primary_provider,
      to_provider: route.provider,
      reason: route.fallback_reason,
      recovery_ms: route.nlu_latency_ms,
    });
  }

  writeSse(res, 'tool_selected', {
    tool: route.tool,
    args: route.args,
    provider_used: route.provider,
    nlu_latency_ms: route.nlu_latency_ms,
  });

  const engineStart = Date.now();
  const execution = executeTool(route.tool, route.args);
  const engineLatencyMs = Date.now() - engineStart;

  writeSse(res, 'tool_result', {
    tool: execution.tool,
    engine_latency_ms: engineLatencyMs,
    data: execution.result,
  });

  writeSse(res, 'final_response', {
    character: execution.character,
    reply: execution.reply,
    provider_used: route.provider,
    fallback_triggered: route.fallback_triggered,
    total_latency_ms: Date.now() - requestStart,
  });

  res.end();
}

function serveStatic(reqPath, res) {
  let safePath = reqPath;
  if (safePath === '/' || safePath === '/3d' || safePath === '/3d.html') {
    safePath = '/index.html';
  } else if (safePath === '/taskies' || safePath === '/preview' || safePath === '/landing') {
    safePath = '/taskies.html';
  }
  const resolved = path.normalize(path.join(PUBLIC_DIR, safePath));
  if (!resolved.startsWith(PUBLIC_DIR) || !fs.existsSync(resolved) || fs.statSync(resolved).isDirectory()) {
    res.writeHead(404, { 'Content-Type': 'text/plain; charset=utf-8' });
    res.end('Not found');
    return;
  }
  const ext = path.extname(resolved);
  res.writeHead(200, { 'Content-Type': MIME_TYPES[ext] || 'application/octet-stream' });
  fs.createReadStream(resolved).pipe(res);
}

async function handleRequest(req, res) {
  const url = new URL(req.url, `http://${req.headers.host || 'localhost'}`);
  const routePath = url.searchParams.get('__route') || url.pathname;

  if (req.method === 'POST' && routePath === '/agent/run') {
    await handleAgentRun(req, res);
    return;
  }

  if (req.method === 'GET' && routePath === '/api/restaurants') {
    const dish = url.searchParams.get('dish') || 'chicken biryani';
    const comparison = rankFoodDeals({ dish_query: dish, min_rating: 4.0 });
    sendJson(res, 200, { restaurants: loadRestaurants(), comparison });
    return;
  }

  if (req.method === 'GET' && routePath === '/api/ideas') {
    sendJson(res, 200, { ideas: readIdeas() });
    return;
  }

  if (req.method === 'GET' && routePath === '/api/health') {
    sendJson(res, 200, {
      status: 'ok',
      gemini_configured: Boolean(process.env.GEMINI_API_KEY),
      restaurants_count: loadRestaurants().length,
    });
    return;
  }

  if (req.method === 'GET') {
    serveStatic(routePath, res);
    return;
  }

  sendJson(res, 405, { error: 'Method not allowed' });
}

const server = http.createServer(handleRequest);

if (require.main === module) {
  server.listen(PORT, '127.0.0.1', () => {
    console.log(`Taskies concept server running at http://127.0.0.1:${PORT}`);
  });
}

module.exports = handleRequest;
module.exports.server = server;
module.exports.executeTool = executeTool;
