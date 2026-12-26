function parseIntent(prompt) {
  const text = String(prompt || '').toLowerCase();
  if (/book|appointment|slot/.test(text)) {
    const date = text.match(/\b\d{4}-\d{2}-\d{2}\b/)?.[0];
    const time = text.match(/\b(?:[01]\d|2[0-3]):[0-5]\d\b/)?.[0];
    return { intent: 'book_appointment', slots: { date, time }, response: date && time ? null : 'Please include a date (YYYY-MM-DD) and time (HH:MM).' };
  }
  if (/food|restaurant|order|eat|meal/.test(text)) {
    return { intent: 'order_food', slots: { vegOnly: /\bveg(?:etarian)?\b/.test(text), fastest: /fastest|quickest|fast\b/.test(text), minRating: /4\.3|rating.*4\.3|above 4\.3/.test(text) ? 4.3 : 0 }, response: null };
  }
  return { intent: 'unknown', slots: {}, response: 'I can compare food options or book a demo appointment.' };
}
module.exports = { parseIntent };
