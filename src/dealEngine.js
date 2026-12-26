const restaurants = [
  { id: 'green-bowl', name: 'Green Bowl', platform: 'Swiggy', price: 220, minutes: 25, rating: 4.6, veg: true },
  { id: 'curry-house', name: 'Curry House', platform: 'Zomato', price: 180, minutes: 35, rating: 4.4, veg: false },
  { id: 'quick-bites', name: 'Quick Bites', platform: 'Swiggy', price: 200, minutes: 18, rating: 4.1, veg: true },
];

function compareFood({ vegOnly = false, fastest = false, minRating = 0 } = {}) {
  let items = restaurants.filter((item) => (!vegOnly || item.veg) && item.rating >= minRating);
  if (fastest) items = [...items].sort((a, b) => a.minutes - b.minutes || a.price - b.price);
  else items = [...items].sort((a, b) => a.price - b.price || b.rating - a.rating);
  return items;
}

function bookAppointment({ date, time, duration = 30, service = 'Consultation' }) {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(date || '') || !/^([01]\d|2[0-3]):[0-5]\d$/.test(time || '')) {
    throw new Error('Provide a valid date (YYYY-MM-DD) and time (HH:MM).');
  }
  const bookings = readBookings();
  const start = toMinutes(time);
  const conflicts = (candidate) => bookings.some((b) => b.date === date && candidate < toMinutes(b.time) + b.duration && candidate + duration > toMinutes(b.time));
  if (conflicts(start)) {
    let next = start + 30;
    while (next < 24 * 60 && conflicts(next)) next += 30;
    return { booked: false, suggestion: next < 24 * 60 ? fromMinutes(next) : null };
  }
  const booking = { id: `${Date.now()}-${Math.random().toString(36).slice(2, 8)}`, date, time, duration, service };
  bookings.push(booking);
  writeBookings(bookings);
  return { booked: true, booking };
}

function toMinutes(value) { const [h, m] = value.split(':').map(Number); return h * 60 + m; }
function fromMinutes(value) { return `${String(Math.floor(value / 60)).padStart(2, '0')}:${String(value % 60).padStart(2, '0')}`; }
function readBookings() {
  try { return JSON.parse(require('node:fs').readFileSync(require('node:path').join(__dirname, '..', 'data', 'bookings.json'), 'utf8')); }
  catch (error) { if (error.code === 'ENOENT') return []; throw error; }
}
function writeBookings(bookings) {
  const fs = require('node:fs'); const path = require('node:path'); const file = path.join(__dirname, '..', 'data', 'bookings.json');
  fs.mkdirSync(path.dirname(file), { recursive: true }); fs.writeFileSync(file, `${JSON.stringify(bookings, null, 2)}\n`);
}

module.exports = { compareFood, bookAppointment };
