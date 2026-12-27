'use strict';

const fs = require('fs');
const path = require('path');

const GST_RATE = 0.05;

function loadRestaurants(customPath) {
  const filePath = customPath || path.join(__dirname, '..', 'data', 'restaurants.json');
  return JSON.parse(fs.readFileSync(filePath, 'utf8'));
}

function roundCurrency(value) {
  return Math.round(value);
}

/**
 * Deterministic cost calculation for a specific delivery platform (Swiggy or Zomato).
 */
function computePlatformCheckout(restaurant, menuItem, platformName) {
  const platform = restaurant.platforms?.[platformName] || {
    delivery_fee: restaurant.delivery_fee || 0,
    platform_fee: 0,
    promo: restaurant.promo || { code: 'NONE', pct: 0, max_cap: 0 },
  };

  const itemPrice = Number(menuItem.price);
  const packagingFee = Number(restaurant.packaging_fee || 0);
  const deliveryFee = Number(platform.delivery_fee || 0);
  const platformFee = Number(platform.platform_fee || 0);
  const subtotal = itemPrice + packagingFee;

  const promoPct = Number(platform.promo?.pct || 0);
  const promoCap = Number(platform.promo?.max_cap || 0);
  const discount = roundCurrency(Math.min(subtotal * promoPct, promoCap));

  const taxable = Math.max(0, subtotal - discount);
  const gst = roundCurrency(taxable * GST_RATE);
  const trueTotal = taxable + deliveryFee + platformFee + gst;

  if (!Number.isFinite(trueTotal) || trueTotal <= 0) {
    throw new Error(`Invalid computed total for ${restaurant.name} on ${platformName}`);
  }

  return {
    platform: platformName,
    item_price: itemPrice,
    packaging_fee: packagingFee,
    delivery_fee: deliveryFee,
    platform_fee: platformFee,
    promo_code: platform.promo?.code || 'NONE',
    promo_discount: discount,
    gst,
    true_total: trueTotal,
  };
}

/**
 * Compares Swiggy vs. Zomato deterministically and returns the cheaper verified platform.
 */
function computeCheckoutCost(restaurant, menuItem) {
  const swiggy = computePlatformCheckout(restaurant, menuItem, 'swiggy');
  const zomato = computePlatformCheckout(restaurant, menuItem, 'zomato');
  const best = swiggy.true_total <= zomato.true_total ? swiggy : zomato;
  const other = best.platform === 'swiggy' ? zomato : swiggy;

  return {
    ...best,
    best_platform: best.platform,
    swiggy_total: swiggy.true_total,
    zomato_total: zomato.true_total,
    savings_vs_other_app: other.true_total - best.true_total,
    platform_quotes: { swiggy, zomato },
  };
}

function matchesDish(menuItem, query) {
  const q = String(query || '').toLowerCase().trim();
  if (!q) return true;
  const tokens = q.split(/\s+/).filter((t) => t.length > 1);
  const haystack = `${menuItem.item} ${(menuItem.tags || []).join(' ')}`.toLowerCase();
  if (tokens.length === 0) return true;
  return tokens.every((t) => haystack.includes(t));
}

/**
 * Filters, computes Swiggy vs Zomato checkout totals, validates constraints, and ranks deals.
 */
function rankFoodDeals({ dish_query = 'biryani', max_budget = null, min_rating = 4.0, sort_by = 'cheapest_total' }, restaurants) {
  const dataset = restaurants || loadRestaurants();
  const eligible = [];
  const rejected = [];

  for (const rest of dataset) {
    const matchingItems = (rest.menu || []).filter((m) => matchesDish(m, dish_query));
    if (matchingItems.length === 0) continue;

    const bestItem = [...matchingItems].sort((a, b) => a.price - b.price)[0];
    const breakdown = computeCheckoutCost(rest, bestItem);

    if (!rest.is_open) {
      rejected.push({
        restaurant: rest.name,
        area: rest.area,
        item: bestItem.item,
        rating: rest.rating,
        ...breakdown,
        reason: 'restaurant closed right now',
      });
      continue;
    }

    if (rest.rating < min_rating) {
      rejected.push({
        restaurant: rest.name,
        area: rest.area,
        item: bestItem.item,
        rating: rest.rating,
        ...breakdown,
        reason: `rating ${rest.rating} below ${min_rating} floor`,
      });
      continue;
    }

    if (max_budget !== null && max_budget !== undefined && breakdown.true_total > max_budget) {
      rejected.push({
        restaurant: rest.name,
        area: rest.area,
        item: bestItem.item,
        rating: rest.rating,
        ...breakdown,
        reason: `true total ₹${breakdown.true_total} exceeds ₹${max_budget} budget`,
      });
      continue;
    }

    eligible.push({
      restaurant_id: rest.id,
      restaurant: rest.name,
      area: rest.area,
      rating: rest.rating,
      eta_mins: rest.eta_mins,
      item: bestItem.item,
      ...breakdown,
    });
  }

  eligible.sort((a, b) => {
    if (sort_by === 'highest_rated') {
      return b.rating - a.rating || a.true_total - b.true_total;
    }
    return a.true_total - b.true_total || b.rating - a.rating;
  });

  return {
    query: { dish_query, max_budget, min_rating, sort_by },
    winner: eligible[0] || null,
    runner_up: eligible[1] || null,
    eligible_count: eligible.length,
    rejected,
    all_evaluated: [
      ...eligible.map((e) => ({ ...e, status: 'eligible' })),
      ...rejected.map((r) => ({ ...r, status: 'rejected' })),
    ],
  };
}

module.exports = {
  GST_RATE,
  loadRestaurants,
  computePlatformCheckout,
  computeCheckoutCost,
  rankFoodDeals,
};
