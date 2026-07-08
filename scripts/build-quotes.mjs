// Build script: merges curated quotes with scraped public-domain datasets,
// cleans and deduplicates them, and writes data/quotes.json.
//
// Sources:
//   - JamesFT/Database-Quotes-JSON  (https://github.com/JamesFT/Database-Quotes-JSON)
//   - dwyl/quotes                   (https://github.com/dwyl/quotes)
//
// Run:  node scripts/build-quotes.mjs
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { curated } from "../data/curated.js";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const dataDir = path.join(__dirname, "..", "data");

const SOURCES = {
  james: "https://raw.githubusercontent.com/JamesFT/Database-Quotes-JSON/master/quotes.json",
  dwyl: "https://raw.githubusercontent.com/dwyl/quotes/main/quotes.json"
};

function decodeEntities(str) {
  return str
    .replace(/&amp;/g, "&")
    .replace(/&quot;/g, '"')
    .replace(/&#0?39;/g, "'")
    .replace(/&#x27;/gi, "'")
    .replace(/&rsquo;/g, "'")
    .replace(/&lsquo;/g, "'")
    .replace(/&ldquo;/g, '"')
    .replace(/&rdquo;/g, '"')
    .replace(/&hellip;/g, "...")
    .replace(/&mdash;/g, "-")
    .replace(/&ndash;/g, "-")
    .replace(/&nbsp;/g, " ")
    .replace(/&lt;/g, "<")
    .replace(/&gt;/g, ">");
}

function clean(str) {
  if (!str) return "";
  return decodeEntities(String(str))
    .replace(/[\u2018\u2019]/g, "'")
    .replace(/[\u201C\u201D]/g, '"')
    .replace(/\s+/g, " ")
    .trim();
}

function cleanAuthor(author) {
  const a = clean(author);
  if (!a) return "Unknown";
  // Drop dataset noise like "type.fit" and trailing ", type.fit".
  const stripped = a.replace(/,?\s*type\.fit\s*$/i, "").trim();
  if (!stripped || /^unknown$/i.test(stripped)) return "Unknown";
  return stripped;
}

function normKey(text) {
  return clean(text).toLowerCase().replace(/[^a-z0-9]/g, "");
}

function isValidQuote(text) {
  const t = clean(text);
  if (t.length < 15 || t.length > 400) return false;
  const words = t.split(" ").filter(Boolean);
  if (words.length < 3) return false;
  // Reject entries that are mostly non-letters.
  const letters = (t.match(/[a-zA-Z]/g) || []).length;
  if (letters / t.length < 0.6) return false;
  return true;
}

async function fetchJson(url) {
  const res = await fetch(url, { headers: { "User-Agent": "quotes-builder" } });
  if (!res.ok) throw new Error(`Fetch failed ${res.status} for ${url}`);
  return res.json();
}

async function main() {
  console.log("Fetching sources...");
  const [james, dwyl] = await Promise.all([
    fetchJson(SOURCES.james),
    fetchJson(SOURCES.dwyl)
  ]);
  console.log(`  james: ${james.length}, dwyl: ${dwyl.length}`);

  const seen = new Set();
  const out = [];

  function add(text, author, extra = {}) {
    const t = clean(text);
    if (!isValidQuote(t)) return;
    const key = normKey(t);
    if (seen.has(key)) return;
    seen.add(key);
    const entry = { text: t, author: cleanAuthor(author) };
    if (extra.moral) entry.moral = clean(extra.moral);
    if (extra.tags && extra.tags.length) entry.tags = extra.tags;
    out.push(entry);
  }

  // 1) Curated first so their hand-written morals take priority.
  for (const q of curated) add(q.text, q.author, { moral: q.moral });

  // 2) dwyl (has occasional tags).
  for (const q of dwyl) {
    const tags = q.tags
      ? String(q.tags).split(",").map((s) => s.trim().toLowerCase()).filter(Boolean)
      : [];
    add(q.text, q.author, { tags });
  }

  // 3) James (largest set).
  for (const q of james) add(q.quoteText, q.quoteAuthor);

  fs.mkdirSync(dataDir, { recursive: true });
  const outPath = path.join(dataDir, "quotes.json");
  fs.writeFileSync(outPath, JSON.stringify(out, null, 0) + "\n");

  const withMoral = out.filter((q) => q.moral).length;
  const withTags = out.filter((q) => q.tags).length;
  console.log(`Wrote ${out.length} quotes to ${outPath}`);
  console.log(`  with moral: ${withMoral}, with tags: ${withTags}`);
}

main().catch((e) => {
  console.error(e);
  process.exit(1);
});
