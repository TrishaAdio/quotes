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

// Formats a quote for the response, including optional fields only when set.
function formatQuote(quote) {
  const out = { quote: quote.text, author: quote.author };
  if (quote.moral) out.moral = quote.moral;
  if (quote.tags && quote.tags.length) out.tags = quote.tags;
  return out;
}

app.get("/", (_req, res) => {
  res.json({
    name: "Life Morals Quotes API",
    total: quotes.length,
    endpoints: {
      "GET /quote": "Returns a fresh quote (never the same twice in a row).",
      "GET /quote-of-the-day": "Returns the quote of the day (same all day, changes daily).",
      "GET /quotes": "Returns quotes. Supports ?page & ?limit for paging.",
      "GET /quotes?long=true": "Returns only the longer quotes.",
      "GET /quotes?q=word": "Search quotes by text or author.",
      "GET /health": "Health check."
    }
  });
});

app.get("/quote", (_req, res) => {
  res.json(formatQuote(nextQuote()));
});

app.get("/quote-of-the-day", (_req, res) => {
  const now = new Date();
  res.json({ date: now.toISOString().slice(0, 10), ...formatQuote(quoteOfTheDay()) });
});

// A quote counts as "long" once its text passes this many characters.
const LONG_THRESHOLD = 120;

app.get("/quotes", (req, res) => {
  let list = quotes;

  if (req.query.long === "true") {
    list = list.filter((q) => q.text.length >= LONG_THRESHOLD);
  }

  const search = (req.query.q || "").toString().trim().toLowerCase();
  if (search) {
    list = list.filter(
      (q) =>
        q.text.toLowerCase().includes(search) ||
        (q.author && q.author.toLowerCase().includes(search))
    );
  }

  const total = list.length;

  // Optional paging: ?page=1&limit=50 (defaults to the whole list).
  const hasPaging = req.query.page !== undefined || req.query.limit !== undefined;
  let page = 1;
  let limit = total;
  if (hasPaging) {
    page = Math.max(1, parseInt(req.query.page, 10) || 1);
    limit = Math.min(500, Math.max(1, parseInt(req.query.limit, 10) || 50));
    const start = (page - 1) * limit;
    list = list.slice(start, start + limit);
  }

  const body = { total, count: list.length };
  if (hasPaging) {
    body.page = page;
    body.limit = limit;
    body.pages = Math.ceil(total / limit);
  }
  body.quotes = list.map(formatQuote);
  res.json(body);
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
