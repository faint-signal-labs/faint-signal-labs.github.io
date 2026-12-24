#!/usr/bin/env node
// Adds release notes to releases/releases.json and regenerates feed.xml.
// No dependencies, so the product repos' workflows can run it straight from a
// checkout of this repo.
//
//   node scripts/add-release.mjs --product holdingsrisk --id holdingsrisk-27 \
//     --date 2026-12-19 --title "..." --note "..."
//   node scripts/add-release.mjs --file entries.json   (array of entries)
//   node scripts/add-release.mjs --rebuild             (feed only)
import { readFileSync, writeFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";

const ROOT = join(dirname(fileURLToPath(import.meta.url)), "..");
const DATA = join(ROOT, "releases", "releases.json");
const FEED = join(ROOT, "feed.xml");
const SITEMAP = join(ROOT, "sitemap.xml");
const SITE = "https://faintsignallabs.com";

export const PRODUCTS = {
  holdingsrisk: { name: "HoldingsRisk", url: "https://holdingsrisk.com/" },
  costcatchr: { name: "CostCatchr", url: "https://costcatchr.com/" },
};

// Public notes describe what changed for users, never how it works inside.
// Notes are merged and published without a human review, so this is the review.
const INTERNAL =
  /\b(gemini|openai|claude|gpt|llm|prompt|rubric|threshold|confidence score|stack trace|illegal invocation|d1|sql|migration|cron|api key|secret)\b/i;

export function validate(e) {
  const errs = [];
  if (!PRODUCTS[e.product]) errs.push(`unknown product "${e.product}"`);
  if (!/^[a-z]+-\d+$/.test(e.id ?? "")) errs.push(`bad id "${e.id}"`);
  if (!/^\d{4}-\d{2}-\d{2}$/.test(e.date ?? "")) errs.push(`bad date "${e.date}"`);
  if (!e.title || e.title.length > 90) errs.push("title must be 1-90 characters");
  if (!e.note || e.note.length > 400) errs.push("note must be 1-400 characters");
  for (const f of ["title", "note"]) {
    const m = INTERNAL.exec(e[f] ?? "");
    if (m) errs.push(`${f} mentions internals ("${m[0]}"); describe the user-facing change`);
  }
  return errs;
}

const esc = (s) =>
  s.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;");

export function buildFeed(entries) {
  const items = entries
    .slice(0, 50)
    .map((e) => {
      const p = PRODUCTS[e.product];
      return `    <item>
      <title>${esc(`${p.name}: ${e.title}`)}</title>
      <link>${SITE}/releases/#${e.id}</link>
      <guid isPermaLink="false">${e.id}</guid>
      <pubDate>${new Date(`${e.date}T12:00:00Z`).toUTCString()}</pubDate>
      <category>${p.name}</category>
      <description>${esc(e.note)}</description>
    </item>`;
    })
    .join("\n");
  return `<?xml version="1.0" encoding="UTF-8"?>
<rss version="2.0" xmlns:atom="http://www.w3.org/2005/Atom">
  <channel>
    <title>Faint Signal Labs releases</title>
    <link>${SITE}/releases/</link>
    <atom:link href="${SITE}/feed.xml" rel="self" type="application/rss+xml" />
    <description>What changed in CostCatchr and HoldingsRisk.</description>
    <language>en-us</language>
${items}
  </channel>
</rss>
`;
}

/**
 * Sitemap for the static site. The home page keeps the lastmod already in
 * sitemap.xml (edit it there when the page changes); /releases/ takes the date
 * of the newest release so crawlers revisit it after each note.
 */
export function buildSitemap(entries, currentSitemap = "") {
  const home = /<loc>https:\/\/faintsignallabs\.com\/<\/loc>\s*<lastmod>([\d-]+)<\/lastmod>/.exec(currentSitemap)?.[1] ?? "2026-12-19";
  const releases = entries[0]?.date ?? home;
  const url = (loc, lastmod, changefreq, priority) => `  <url>
    <loc>${SITE}${loc}</loc>
    <lastmod>${lastmod}</lastmod>
    <changefreq>${changefreq}</changefreq>
    <priority>${priority}</priority>
  </url>`;
  return `<?xml version="1.0" encoding="UTF-8"?>
<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">
${url("/", home, "monthly", "1.0")}
${url("/releases/", releases, "weekly", "0.8")}
</urlset>
`;
}

/** Writes releases.json, feed.xml and sitemap.xml for the given entries. */
export function writeOutputs(entries) {
  writeFileSync(DATA, `[\n${entries.map((e) => `  ${JSON.stringify(e)}`).join(",\n")}\n]\n`);
  writeFileSync(FEED, buildFeed(entries));
  let current = "";
  try {
    current = readFileSync(SITEMAP, "utf8");
  } catch {}
  writeFileSync(SITEMAP, buildSitemap(entries, current));
}

const sortEntries = (a, b) =>
  b.date.localeCompare(a.date) || Number(b.id.split("-")[1]) - Number(a.id.split("-")[1]);

export function addEntries(existing, incoming) {
  const byId = new Map(existing.map((e) => [e.id, e]));
  for (const e of incoming) {
    const errs = validate(e);
    if (errs.length) throw new Error(`${e.id ?? "entry"}: ${errs.join("; ")}`);
    byId.set(e.id, { id: e.id, product: e.product, date: e.date, title: e.title.trim(), note: e.note.trim() });
  }
  return [...byId.values()].sort(sortEntries);
}

function args(argv) {
  const out = {};
  for (let i = 0; i < argv.length; i++) {
    const k = argv[i];
    if (!k.startsWith("--")) continue;
    const next = argv[i + 1];
    out[k.slice(2)] = next && !next.startsWith("--") ? argv[++i] : true;
  }
  return out;
}

if (import.meta.url === `file://${process.argv[1]}`) {
  const a = args(process.argv.slice(2));
  const existing = JSON.parse(readFileSync(DATA, "utf8"));
  let incoming = [];
  if (a.file) incoming = JSON.parse(readFileSync(a.file, "utf8"));
  else if (!a.rebuild) incoming = [{ id: a.id, product: a.product, date: a.date, title: a.title, note: a.note }];
  const entries = addEntries(existing, incoming);
  writeOutputs(entries);
  console.log(`releases: ${entries.length} entries (${incoming.length} added or updated)`);
}
