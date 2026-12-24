#!/usr/bin/env node
// Called by each product repo's release-note workflow after a PR merges.
// Reads the PR from the GitHub event file (never from shell interpolation, so
// PR text cannot inject commands), extracts its "## Release note" section,
// and adds it via add-release.mjs. Writes skip=true|false to GITHUB_OUTPUT.
//
//   PRODUCT=holdingsrisk node site/scripts/release-from-pr.mjs
import { appendFileSync, readFileSync, writeFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import { addEntries, writeOutputs } from "./add-release.mjs";

const ROOT = join(dirname(fileURLToPath(import.meta.url)), "..");

/**
 * Returns { title, note }, null when the PR has no user-facing note (no
 * section, or "none"), or { error } when a note was written but not in the
 * Title:/Note: format, so it fails the job instead of being dropped silently.
 */
export function parseReleaseNote(body) {
  const text = (body ?? "").replace(/<!--[\s\S]*?-->/g, "").replace(/\r/g, "");
  const m = /^##\s*Release note\s*$([\s\S]*?)(?=^##\s|(?![\s\S]))/im.exec(text);
  if (!m) return null;
  const section = m[1].trim();
  if (!section || /^none\b/i.test(section)) return null;
  const title = /^[ \t]*Title:[ \t]*(.+)$/im.exec(section)?.[1]?.trim();
  const note = /^[ \t]*Note:[ \t]*([\s\S]+)$/im.exec(section)?.[1]?.replace(/\s+/g, " ").trim();
  if (!title || !note) {
    return { error: 'Release note must have a "Title:" line and a "Note:" line (or say "none").' };
  }
  return { title, note };
}

function output(k, v) {
  if (process.env.GITHUB_OUTPUT) appendFileSync(process.env.GITHUB_OUTPUT, `${k}=${v}\n`);
  console.log(`${k}=${v}`);
}

if (import.meta.url === `file://${process.argv[1]}`) {
  const product = process.env.PRODUCT ?? "";
  const event = JSON.parse(readFileSync(process.env.GITHUB_EVENT_PATH ?? "", "utf8"));
  const pr = event.pull_request;
  const parsed = pr?.merged ? parseReleaseNote(pr.body) : null;
  if (parsed?.error) {
    console.log(`::error title=Release note not published::${parsed.error}`);
    process.exit(1);
  }
  if (!parsed) {
    console.log("No user-facing release note on this PR; nothing to publish.");
    output("skip", "true");
    process.exit(0);
  }
  const entry = {
    id: `${product}-${pr.number}`,
    product,
    date: pr.merged_at.slice(0, 10),
    ...parsed,
  };
  const dataPath = join(ROOT, "releases", "releases.json");
  let entries;
  try {
    entries = addEntries(JSON.parse(readFileSync(dataPath, "utf8")), [entry]);
  } catch (err) {
    // Shown on the workflow run; fix the PR's release note and re-run the job.
    console.log(`::error title=Release note rejected::${err.message}`);
    process.exit(1);
  }
  writeOutputs(entries);
  output("skip", "false");
  output("id", entry.id);
  writeFileSync(join(ROOT, ".release-entry.json"), JSON.stringify(entry));
}
