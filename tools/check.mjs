// Quick health check for the Rising Sun stats page. No installs needed, just Node.
//   node tools/check.mjs                 checks index.html and data/battles.json
//   node tools/check.mjs --sync          first copies data/battles.json into the page's built-in copy
//   node tools/check.mjs battles.json    checks a downloaded data file or backup
//   node tools/check.mjs other.html      checks a downloaded offline copy of the page
//
// It verifies:
//   1. the battle data is valid JSON (data/battles.json, and the page's built-in copy)
//   2. every battle follows the same rules the Ledger enforces (names, points, clans, Kami, betrayals)
//   3. the built-in copy matches data/battles.json (it's the fallback for opening the page offline)
//   4. every inline <script> compiles (catches typos before anyone opens the page)
// Exit code 0 = all good, 1 = problems found.

import { readFileSync, writeFileSync, existsSync } from "node:fs";
import { resolve, dirname } from "node:path";
import { fileURLToPath } from "node:url";
import vm from "node:vm";

const here = dirname(fileURLToPath(import.meta.url));
const root = resolve(here, "..");
const args = process.argv.slice(2);
const sync = args.includes("--sync");
const target = args.find((x) => !x.startsWith("--"));
const problems = [];
const warnings = [];
const CLANS = ["Koi", "Sun", "Lotus", "Turtle", "Dragonfly", "Fox", "Bonsai", "Moon"];
const PARTIAL = ["winnerOnly", "unknownField"];
const EMBED = /(<script type="application\/json" id="battle-data">)([\s\S]*?)(<\/script>)/;

function parseList(text, label) {
  let list;
  try { list = JSON.parse(text); } catch (e) { problems.push(`${label} is not valid JSON: ${e.message}`); return []; }
  if (list && Array.isArray(list.games)) list = list.games;   // older backups wrapped the list
  if (!Array.isArray(list)) { problems.push(`${label} must be a JSON array of battles.`); return []; }
  return list;
}

// ---- 1. load the data ------------------------------------------------------
let file, html = null, games = [];
if (target && target.toLowerCase().endsWith(".json")) {
  file = resolve(target);
  games = parseList(readFileSync(file, "utf8"), file);
} else {
  file = resolve(target || resolve(root, "index.html"));
  html = readFileSync(file, "utf8");
  const dataPath = resolve(root, "data", "battles.json");
  const useDataFile = !target && existsSync(dataPath);
  if (useDataFile && sync) {
    const json = readFileSync(dataPath, "utf8").trim();
    html = html.replace(EMBED, (_, a, _b, c) => a + "\n" + json.replace(/<\/script/gi, "<\\/script") + "\n" + c);
    writeFileSync(file, html);
    console.log("Copied data/battles.json into the built-in copy.");
  }
  const m = html.match(EMBED);
  const embedded = m ? parseList(m[2], "The built-in battle data") : [];
  if (!m) problems.push('No <script type="application/json" id="battle-data"> block found.');
  if (useDataFile) {
    games = parseList(readFileSync(dataPath, "utf8"), "data/battles.json");
    if (JSON.stringify(embedded) !== JSON.stringify(games))
      warnings.push("the page's built-in copy differs from data/battles.json (only matters offline). Run: node tools/check.mjs --sync");
  } else games = embedded;
}

// ---- 2. battle rules (mirror of the Ledger's Save checks) -----------------
const ids = new Set();
games.forEach((b, i) => {
  const L = `Battle ${i + 1}`;
  if (b.n !== undefined && b.n !== i + 1) warnings.push(`${L}: "n" is ${b.n}, expected ${i + 1} (battles are numbered by position).`);
  if (b.id) { if (ids.has(b.id)) problems.push(`${L}: duplicate id "${b.id}".`); ids.add(b.id); }
  if (b.partial && !PARTIAL.includes(b.partial)) problems.push(`${L}: unknown "partial" value "${b.partial}".`);
  if (!Array.isArray(b.results) || !b.results.length) { problems.push(`${L}: has no results.`); return; }
  if (!b.partial && b.results.length < 3) problems.push(`${L}: needs at least 3 warlords.`);
  if (b.results.length > 6) problems.push(`${L}: more than 6 warlords.`);
  const names = new Set(), clans = new Set();
  let prev = Infinity;
  b.results.forEach((r, ri) => {
    if (!Array.isArray(r) || r.length < 3 || r.length > 4) { problems.push(`${L}, row ${ri + 1}: each result must be [name, points, clan] or [name, points, clan, betrayals].`); return; }
    const [name, pts, clan, bt] = r;
    if (typeof name !== "string" || !name.trim()) problems.push(`${L}, row ${ri + 1}: missing name.`);
    if (/[<>"`]/.test(name || "")) problems.push(`${L}: name "${name}" contains characters the page strips (< > " \`).`);
    const key = String(name).trim().toLowerCase();
    if (names.has(key)) problems.push(`${L}: ${name} is listed twice.`);
    names.add(key);
    if (pts === null) { if (!b.partial) problems.push(`${L}: ${name} has no points (only partial battles may).`); }
    else if (!Number.isInteger(pts) || pts < 0 || pts > 300) problems.push(`${L}: ${name} has invalid points ${JSON.stringify(pts)}.`);
    else if (!b.partial) { if (pts > prev) warnings.push(`${L}: results aren't in finishing order (${name} ${pts} after ${prev}).`); prev = pts; }
    if (clan !== null) {
      if (!CLANS.includes(clan)) problems.push(`${L}: ${name} has unknown clan "${clan}".`);
      if (clans.has(clan)) problems.push(`${L}: two warlords play the ${clan} Clan.`);
      clans.add(clan);
    }
    if (bt !== undefined && (!Number.isInteger(bt) || bt < 0 || bt > 20)) problems.push(`${L}: ${name} has invalid betrayals ${JSON.stringify(bt)}.`);
  });
  const kami = (b.kami || []).map((k) => String(k).toLowerCase());
  if (kami.length > 4) problems.push(`${L}: more than 4 Kami.`);
  if (new Set(kami).size !== kami.length) problems.push(`${L}: a Kami is listed twice.`);
  if (b.photo !== undefined && !/^data:image\/(jpeg|png|webp);base64,[A-Za-z0-9+/=]+$/.test(b.photo)) problems.push(`${L}: photo is not an inline image.`);
});

// ---- 4. inline scripts compile --------------------------------------------
let scripts = [];
if (html !== null) {
  const withoutComments = html.replace(/<!--[\s\S]*?-->/g, "");   // the file-map comment mentions <script> tags
  scripts = [...withoutComments.matchAll(/<script(?![^>]*type="application\/json")([^>]*)>([\s\S]*?)<\/script>/g)].map((x) => ({ module: /type="module"/.test(x[1]), src: x[2] }));
  scripts.forEach(({ module, src }, i) => {
    // module scripts may use top-level await, so compile them as the body of a strict async function
    const code = module ? `(async () => { "use strict";\n${src}\n})` : src;
    try { new vm.Script(code, { filename: `inline-script-${i + 1}.js` }); }
    catch (e) { problems.push(`Inline script ${i + 1} doesn't compile: ${e.message}`); }
  });
}

// ---- report ---------------------------------------------------------------
const photos = games.filter((g) => g.photo).length;
console.log(`Checked ${file}`);
console.log(`  ${games.length} battles, ${games.reduce((s, g) => s + (g.results || []).length, 0)} results, ${photos} photo${photos === 1 ? "" : "s"}, ${scripts.length} scripts, ${html === null ? "data file only" : (html.length / 1024).toFixed(0) + " KB page"}`);
warnings.forEach((w) => console.log(`  warning: ${w}`));
if (problems.length) {
  problems.forEach((p) => console.log(`  PROBLEM: ${p}`));
  console.log(`\n${problems.length} problem${problems.length === 1 ? "" : "s"} found.`);
  process.exit(1);
}
console.log("\nAll good.");
