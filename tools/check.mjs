// Quick health check for the Rising Sun stats page. No installs needed, just Node.
//   node tools/check.mjs                 checks data/battles.json and index.html
//   node tools/check.mjs battles.json    checks a downloaded data file (or an older backup)
//
// It verifies:
//   1. the battle data is valid JSON
//   2. every battle follows the same rules the Ledger enforces (names, points, clans, Kami, betrayals)
//   3. every inline <script> in index.html compiles (catches typos before anyone opens the page)
//   4. data/sheet.json (if any) holds only a valid script link, and google-sheet/Code.gs compiles
// Exit code 0 = all good, 1 = problems found.

import { readFileSync, existsSync } from "node:fs";
import { resolve, dirname } from "node:path";
import { fileURLToPath } from "node:url";
import vm from "node:vm";

const here = dirname(fileURLToPath(import.meta.url));
const root = resolve(here, "..");
const target = process.argv[2];
const problems = [];
const warnings = [];
const CLANS = ["Koi", "Sun", "Lotus", "Turtle", "Dragonfly", "Fox", "Bonsai", "Moon"];
const PARTIAL = ["winnerOnly", "unknownField"];

// ---- 1. load the data ------------------------------------------------------
const file = resolve(target || resolve(root, "data", "battles.json"));
const html = target ? null : readFileSync(resolve(root, "index.html"), "utf8");
let games = [];
try { games = JSON.parse(readFileSync(file, "utf8")); }
catch (e) { problems.push(`${file} is not valid JSON: ${e.message}`); }
if (games && Array.isArray(games.games)) games = games.games;   // older backups wrapped the list
if (!Array.isArray(games)) { problems.push("The battle data must be a JSON array of battles."); games = []; }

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
  if (b.photo !== undefined) warnings.push(`${L}: has a photo, which the page no longer shows (it will be dropped on the next save).`);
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

// ---- 5. Google Sheet pieces (only when checking the repo) ----------------
if (html !== null) {
  const sheetCfg = resolve(root, "data", "sheet.json");
  if (existsSync(sheetCfg)) {
    try {
      const cfg = JSON.parse(readFileSync(sheetCfg, "utf8"));
      if (typeof cfg.url !== "string") problems.push('data/sheet.json needs a "url".');
      else if (cfg.url && !/^https:\/\/script\.google\.com\/macros\/s\/[\w-]+\/exec$/.test(cfg.url))
        problems.push("data/sheet.json: the url should look like https://script.google.com/macros/s/…/exec");
      if (/pass|key|secret/i.test(Object.keys(cfg).join(" "))) problems.push("data/sheet.json must not contain the passphrase (it's public).");
    } catch (e) { problems.push(`data/sheet.json is not valid JSON: ${e.message}`); }
  }
  const gs = resolve(root, "google-sheet", "Code.gs");
  if (existsSync(gs)) {
    try { new vm.Script(readFileSync(gs, "utf8"), { filename: "Code.gs" }); }
    catch (e) { problems.push(`google-sheet/Code.gs doesn't compile: ${e.message}`); }
  }
}

// ---- report ---------------------------------------------------------------
console.log(`Checked ${file}${html === null ? "" : " and index.html"}`);
console.log(`  ${games.length} battles, ${games.reduce((s, g) => s + (g.results || []).length, 0)} results, ${scripts.length} scripts, ${html === null ? "data file only" : (html.length / 1024).toFixed(0) + " KB page"}`);
warnings.forEach((w) => console.log(`  warning: ${w}`));
if (problems.length) {
  problems.forEach((p) => console.log(`  PROBLEM: ${p}`));
  console.log(`\n${problems.length} problem${problems.length === 1 ? "" : "s"} found.`);
  process.exit(1);
}
console.log("\nAll good.");
