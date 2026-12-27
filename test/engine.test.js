'use strict';

const test = require('node:test');
const assert = require('node:assert/strict');
const { computePlatformCheckout, computeCheckoutCost, rankFoodDeals, loadRestaurants } = require('../src/dealEngine');
const { validateToolPayload, deterministicFallbackParse, routeIntentWithFallback } = require('../src/agentRouter');

test('computePlatformCheckout applies promo cap, platform fee, and 5% GST deterministically', () => {
  const rest = {
    name: 'Test Kitchen',
    packaging_fee: 12,
    platforms: {
      swiggy: { delivery_fee: 15, platform_fee: 6, promo: { code: 'SWIGGY40', pct: 0.2, max_cap: 40 } },
      zomato: { delivery_fee: 25, platform_fee: 8, promo: { code: 'ZOM25', pct: 0.15, max_cap: 25 } },
    },
  };
  const swiggy = computePlatformCheckout(rest, { item: 'Biryani', price: 210 }, 'swiggy');
  // subtotal=222, discount=40, taxable=182, gst=9, delivery=15, platform=6 -> 212
  assert.equal(swiggy.promo_discount, 40);
  assert.equal(swiggy.gst, 9);
  assert.equal(swiggy.true_total, 212);

  const compared = computeCheckoutCost(rest, { item: 'Biryani', price: 210 });
  assert.equal(compared.best_platform, 'swiggy');
  assert.ok(compared.savings_vs_other_app > 0);
});

test('rankFoodDeals compares Swiggy vs Zomato and catches traps', () => {
  const restaurants = loadRestaurants();
  const biryani = rankFoodDeals({ dish_query: 'chicken biryani', min_rating: 4.0, max_budget: 300 }, restaurants);
  assert.ok(biryani.winner);
  assert.equal(biryani.winner.restaurant, 'Brookfield Biryani Pot');
  assert.equal(biryani.winner.best_platform, 'swiggy');
  assert.equal(biryani.winner.true_total, 212);

  const vegBowl = rankFoodDeals({ dish_query: 'veg bowl', min_rating: 4.0, max_budget: 300 }, restaurants);
  assert.ok(vegBowl.winner);
  assert.equal(vegBowl.winner.restaurant, 'Green Spoon Bowls');
  assert.equal(vegBowl.winner.best_platform, 'zomato');

  const rejectedNames = biryani.rejected.map((r) => r.restaurant);
  assert.ok(rejectedNames.includes('Royal Tandoor House'));
  assert.ok(rejectedNames.includes('Midnight Spice Bowl'));
});

test('validateToolPayload rejects unknown tools and normalizes book_appointment', () => {
  const bad = validateToolPayload({ tool: 'delete_system32', args: {} });
  assert.equal(bad.ok, false);

  const booking = validateToolPayload({
    tool: 'book_appointment',
    args: { venue: 'Third Wave Coffee', time_slot: '8:00 PM', party_size: 4 },
  });
  assert.equal(booking.ok, true);
  assert.equal(booking.value.args.party_size, 4);
});

test('routeIntentWithFallback switches to fallback_nlu when primary failure is simulated', async () => {
  const route = await routeIntentWithFallback('Book a table for 3 at 8 PM', {
    simulateFailure: true,
    apiKey: 'fake-key-for-test',
  });
  assert.equal(route.fallback_triggered, true);
  assert.equal(route.provider, 'fallback_nlu');
  assert.equal(route.tool, 'book_appointment');
  assert.equal(route.args.party_size, 3);
});

test('deterministicFallbackParse extracts budget and dish from natural language', () => {
  const parsed = deterministicFallbackParse('Find cheapest chicken biryani under 250');
  assert.equal(parsed.tool, 'order_food');
  assert.equal(parsed.args.dish_query, 'chicken biryani');
  assert.equal(parsed.args.max_budget, 250);
});

test('general questions route to general_chat instead of food search or voice call', () => {
  const parsed = deterministicFallbackParse('Explain how DNS works in English');
  assert.equal(parsed.tool, 'general_chat');
  assert.ok(parsed.args.answer.length > 0);

  const callParsed = deterministicFallbackParse('Start a live voice call with Hope in Hindi');
  assert.equal(callParsed.tool, 'voice_call');
  assert.equal(callParsed.args.companion, 'hope');
});
