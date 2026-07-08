import express from "express";
import { quotes } from "./quotes.js";

const app = express();
const PORT = process.env.PORT || 3000;

/**
 * Non-repeating quote dispenser.
 *
 * We shuffle the full list of quotes into a "deck" and hand them out one at a
 * time. Only when the deck runs out do we reshuffle. When we reshuffle we make
 * sure the first quote of the new deck is not the same as the last one served,
 * so you never get the same quote twice in a row.
 */
function shuffle(array) {
  const a = [...array];
  for (let i = a.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [a[i], a[j]] = [a[j], a[i]];
  }
  return a;
}

let deck = shuffle(quotes);
let lastServed = null;

function nextQuote() {
  if (deck.length === 0) {
    deck = shuffle(quotes);
    // Avoid an immediate repeat across a reshuffle.
    if (quotes.length > 1 && deck[deck.length - 1] === lastServed) {
      const swapWith = Math.floor(Math.random() * (deck.length - 1));
      [deck[deck.length - 1], deck[swapWith]] = [deck[swapWith], deck[deck.length - 1]];
    }
  }
  const quote = deck.pop();
  lastServed = quote;
  return quote;
}

/**
 * Quote of the day.
 *
 * Picks a quote deterministically from the current date, so the same quote is
 * returned for every request on a given day and rotates automatically at
 * midnight (UTC). No repeats within the cycle until every quote has had its day.
 */
function dayNumber(date = new Date()) {
  // Whole days since the Unix epoch, in UTC.
  const utcMidnight = Date.UTC(date.getUTCFullYear(), date.getUTCMonth(), date.getUTCDate());
  return Math.floor(utcMidnight / 86400000);
}

function quoteOfTheDay(date = new Date()) {
  const index = ((dayNumber(date) % quotes.length) + quotes.length) % quotes.length;
  return quotes[index];
}

app.get("/", (_req, res) => {
  res.json({
    name: "Life Morals Quotes API",
    endpoints: {
      "GET /quote": "Returns a fresh life-moral quote (never the same twice in a row).",
      "GET /quote-of-the-day": "Returns the quote of the day (same all day, changes daily).",
      "GET /quotes": "Returns the full list of quotes.",
      "GET /quotes?long=true": "Returns only the longer quotes.",
      "GET /health": "Health check."
    }
  });
});

app.get("/quote", (_req, res) => {
  const quote = nextQuote();
  res.json({
    quote: quote.text,
    moral: quote.moral,
    author: quote.author
  });
});

app.get("/quote-of-the-day", (_req, res) => {
  const quote = quoteOfTheDay();
  const now = new Date();
  res.json({
    date: now.toISOString().slice(0, 10),
    quote: quote.text,
    moral: quote.moral,
    author: quote.author
  });
});

// A quote counts as "long" once its text passes this many characters.
const LONG_THRESHOLD = 120;

app.get("/quotes", (req, res) => {
  const longOnly = req.query.long === "true";
  const list = longOnly ? quotes.filter((q) => q.text.length >= LONG_THRESHOLD) : quotes;
  res.json({ count: list.length, quotes: list });
});

app.get("/health", (_req, res) => {
  res.json({ status: "ok", uptime: process.uptime() });
});

app.use((_req, res) => {
  res.status(404).json({ error: "Not found" });
});

app.listen(PORT, () => {
  console.log(`Life Morals Quotes API listening on port ${PORT}`);
});
