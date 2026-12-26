const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const { compareFood, bookAppointment } = require('../src/dealEngine');
const { parseIntent } = require('../src/fallback_nlu');
const { makeServer, validIntent } = require('../server');

const bookings = path.join(__dirname, '..', 'data', 'bookings.json');
test('food filters vegetarian options', () => assert.ok(compareFood({ vegOnly: true }).every((item) => item.veg)));
test('fastest option ranks first', () => assert.equal(compareFood({ fastest: true })[0].minutes, 18));
test('rating threshold filters results', () => assert.ok(compareFood({ minRating: 4.3 }).every((item) => item.rating >= 4.3)));
test('parser recognizes food filters', () => assert.deepEqual(parseIntent('Find fastest veg food rating 4.3+').slots, { vegOnly: true, fastest: true, minRating: 4.3 }));
test('parser recognizes appointment date and time', () => assert.deepEqual(parseIntent('book 2027-01-01 at 10:30').slots, { date: '2027-01-01', time: '10:30' }));
test('unknown intent is deterministic', () => assert.equal(parseIntent('hello').intent, 'unknown'));
test('LLM schema rejects malformed values', () => assert.equal(validIntent({ intent: 'order_food', slots: { vegOnly: 'yes' } }), false));
test('LLM schema accepts complete food intent', () => assert.equal(validIntent({ intent: 'order_food', slots: { vegOnly: true, fastest: false, minRating: 4.3 } }), true));
test('booking conflict suggests next free half hour', (t) => {
  t.after(() => fs.rmSync(bookings, { force: true }));
  fs.mkdirSync(path.dirname(bookings), { recursive: true }); fs.writeFileSync(bookings, JSON.stringify([{ date: '2027-01-01', time: '10:00', duration: 30 }]));
  assert.deepEqual(bookAppointment({ date: '2027-01-01', time: '10:00' }), { booked: false, suggestion: '10:30' });
});
test('outage toggle skips primary, falls through optional tier to parser and streams ordered events', async (t) => {
  const oldKey = process.env.GEMINI_API_KEY; const oldSecondary = process.env.SECONDARY_LLM_KEY;
  delete process.env.GEMINI_API_KEY; delete process.env.SECONDARY_LLM_KEY;
  const server = makeServer(); await new Promise((resolve) => server.listen(0, resolve));
  t.after(() => { server.close(); if (oldKey) process.env.GEMINI_API_KEY = oldKey; else delete process.env.GEMINI_API_KEY; if (oldSecondary) process.env.SECONDARY_LLM_KEY = oldSecondary; else delete process.env.SECONDARY_LLM_KEY; });
  const response = await fetch(`http://127.0.0.1:${server.address().port}/agent/run`, { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ prompt: 'fastest veg food', simulatePrimaryOutage: true }) });
  const content = await response.text();
  assert.deepEqual([...content.matchAll(/event: ([^\n]+)/g)].map((match) => match[1]), ['thinking', 'tool_selected', 'tool_result', 'final_response']);
  assert.match(content, /"tier":"parser"/);
});
