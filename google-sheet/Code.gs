/**
 * Rising Sun · Scroll of Honor: Google Sheet connector
 *
 * Paste this whole file into the sheet's Apps Script editor (Extensions → Apps Script), set a
 * PASSPHRASE under Project Settings → Script properties, then Deploy → New deployment → Web app
 * (Execute as: Me, Who has access: Anyone). Full steps are in the README ("Google Sheet").
 *
 * The sheet itself stays private: the website never opens it, it only talks to this script.
 *   - Reading battles is open to anyone with the script link (the stats page is public anyway).
 *     Set the script property PRIVATE_READS to true to require the passphrase for reads as well.
 *   - Saving battles always requires the passphrase.
 *
 * Two tabs, which you can also edit by hand:
 *   Battles: one row per battle  (Battle, Date, Kami, Cards & monsters, Notes, Partial record, Players, ID)
 *   Results: one row per warlord (Battle, Warlord, Points, Clan, Betray Mandates), in finishing order
 */

var BATTLES_TAB = "Battles";
var RESULTS_TAB = "Results";
var BATTLE_COLS = ["Battle", "Date", "Kami", "Cards & monsters", "Notes", "Partial record", "Players", "ID"];
var RESULT_COLS = ["Battle", "Warlord", "Points", "Clan", "Betray Mandates"];
var CLANS = ["Koi", "Sun", "Lotus", "Turtle", "Dragonfly", "Fox", "Bonsai", "Moon"];
// how partial battles read in the sheet
var PARTIAL_LABELS = { winnerOnly: "only the winner's score", unknownField: "only the winner" };
var MAX_BATTLES = 2000, MAX_TEXT = 500;

// Opening the link in a browser just says hello.
function doGet() {
  return reply_({ ok: true, app: "rising-sun", message: "The Rising Sun sheet connector is running. Use it from the website." });
}

// The website sends every request as a POST with a plain-text JSON body: { action, key, ... }.
function doPost(e) {
  var req;
  try { req = JSON.parse((e && e.postData && e.postData.contents) || ""); }
  catch (err) { return reply_({ ok: false, error: "bad-request", message: "The request wasn't valid JSON." }); }

  var props = PropertiesService.getScriptProperties();
  var pass = props.getProperty("PASSPHRASE");
  if (!pass) return reply_({ ok: false, error: "setup", message: "The script has no PASSPHRASE yet. Add one under Project Settings → Script properties." });

  var action = String(req.action || "");
  var privateReads = String(props.getProperty("PRIVATE_READS") || "").toLowerCase() === "true";
  var needsKey = action !== "read" || privateReads;
  if (needsKey && String(req.key || "") !== pass) return reply_({ ok: false, error: "passphrase", message: "That passphrase isn't right." });

  try {
    if (action === "read") return reply_(withOk_(readBattles_()));
    if (action === "check") return reply_({ ok: true, message: "Passphrase accepted." });
    if (action === "write") return reply_(writeBattles_(req));
    return reply_({ ok: false, error: "bad-request", message: "Unknown action \"" + action + "\"." });
  } catch (err) {
    return reply_({ ok: false, error: "server", message: String(err && err.message || err) });
  }
}

// ---------- reading ----------
function readBattles_() {
  var warnings = [];
  var bRows = tabRows_(BATTLES_TAB), rRows = tabRows_(RESULTS_TAB);
  var byNum = {}, order = [];
  bRows.forEach(function (row, i) {
    var n = toInt_(row["battle"]);
    if (n === null) { if (hasAny_(row)) warnings.push("Battles row " + (i + 2) + ": no battle number, skipped."); return; }
    if (byNum[n]) { warnings.push("Battles row " + (i + 2) + ": battle " + n + " is listed twice, skipped."); return; }
    var g = { results: [], kami: splitList_(row["kami"]), cards: splitList_(row["cards & monsters"]) };
    var date = textOf_(row["date"]); if (date) g.date = date;
    var note = textOf_(row["notes"]); if (note) g.note = note;
    var partial = partialCode_(row["partial record"]); if (partial) g.partial = partial;
    var players = toInt_(row["players"]); if (players) g.players = players;
    var id = textOf_(row["id"]); if (id) g.id = id;
    byNum[n] = g; order.push(n);
  });
  rRows.forEach(function (row, i) {
    var n = toInt_(row["battle"]);
    if (n === null) { if (hasAny_(row)) warnings.push("Results row " + (i + 2) + ": no battle number, skipped."); return; }
    var name = textOf_(row["warlord"]);
    if (!name) { warnings.push("Results row " + (i + 2) + ": no warlord name, skipped."); return; }
    if (!byNum[n]) { byNum[n] = { results: [], kami: [], cards: [] }; order.push(n); }
    var pts = toInt_(row["points"]);
    var clan = clanOf_(row["clan"]);
    var r = [name, pts, clan];
    var bt = toInt_(row["betray mandates"]); if (bt !== null) r.push(bt);
    byNum[n].results.push(r);
  });
  order.sort(function (a, b) { return a - b; });
  var games = [];
  order.forEach(function (n) {
    if (!byNum[n].results.length) { warnings.push("Battle " + n + " has no warlords on the Results tab, skipped."); return; }
    games.push(byNum[n]);
  });
  return { games: games, version: versionOf_(games), warnings: warnings };
}

// ---------- writing ----------
// Replaces both tabs with the battles sent. "baseVersion" is the version the page loaded; if the sheet
// has changed since (someone else saved, or it was edited by hand), the write is refused unless "force".
function writeBattles_(req) {
  var games = req.games;
  var problem = checkGames_(games);
  if (problem) return { ok: false, error: "invalid", message: problem };
  var lock = LockService.getScriptLock();
  lock.waitLock(20000);
  try {
    var current = readBattles_();
    if (!req.force && String(req.baseVersion || "") !== current.version)
      return { ok: false, error: "conflict", message: "The sheet changed since this page loaded (someone else saved, or it was edited by hand).", version: current.version };
    var bOut = [], rOut = [];
    games.forEach(function (g, i) {
      var n = i + 1;
      bOut.push([n, txt_(g.date), txt_((g.kami || []).join(", ")), txt_((g.cards || []).join(", ")), txt_(g.note),
                 g.partial ? PARTIAL_LABELS[g.partial] : "", g.players || "", txt_(g.id)]);
      g.results.forEach(function (r) {
        rOut.push([n, txt_(r[0]), r[1] === null || r[1] === undefined ? "" : r[1], r[2] || "", r.length > 3 && r[3] !== null ? r[3] : ""]);
      });
    });
    putTab_(BATTLES_TAB, BATTLE_COLS, bOut);
    putTab_(RESULTS_TAB, RESULT_COLS, rOut);
    SpreadsheetApp.flush();
    var after = readBattles_();
    return { ok: true, version: after.version, battles: after.games.length };
  } finally {
    lock.releaseLock();
  }
}

function checkGames_(games) {
  if (!Array.isArray(games)) return "Expected a list of battles.";
  if (games.length > MAX_BATTLES) return "Too many battles.";
  for (var i = 0; i < games.length; i++) {
    var g = games[i], L = "Battle " + (i + 1) + ": ";
    if (!g || typeof g !== "object" || !Array.isArray(g.results) || !g.results.length) return L + "has no warlords.";
    if (g.results.length > 8) return L + "has too many warlords.";
    if (g.partial && !PARTIAL_LABELS[g.partial]) return L + "unknown partial value.";
    var texts = [g.date, g.note, g.id].concat(g.kami || [], g.cards || []);
    for (var t = 0; t < texts.length; t++) if (texts[t] != null && (typeof texts[t] !== "string" || texts[t].length > MAX_TEXT)) return L + "a text value is too long or not text.";
    for (var j = 0; j < g.results.length; j++) {
      var r = g.results[j];
      if (!Array.isArray(r) || typeof r[0] !== "string" || !r[0].trim() || r[0].length > 100) return L + "row " + (j + 1) + " needs a warlord name.";
      if (r[1] !== null && r[1] !== undefined && (typeof r[1] !== "number" || !isFinite(r[1]))) return L + r[0] + " has invalid points.";
      if (r[2] !== null && r[2] !== undefined && CLANS.indexOf(r[2]) < 0) return L + r[0] + " has an unknown clan.";
      if (r.length > 3 && r[3] !== null && (typeof r[3] !== "number" || !isFinite(r[3]))) return L + r[0] + " has invalid betrayals.";
    }
  }
  return "";
}

// ---------- sheet helpers ----------
function tab_(name) {
  var ss = SpreadsheetApp.getActiveSpreadsheet();
  return ss.getSheetByName(name) || ss.insertSheet(name);
}
// rows as objects keyed by lower-case header, so columns can be reordered by hand
function tabRows_(name) {
  var values = tab_(name).getDataRange().getValues();
  if (values.length < 2) return [];
  var head = values[0].map(function (h) { return String(h).trim().toLowerCase(); });
  return values.slice(1).map(function (row) {
    var o = {}; head.forEach(function (h, c) { if (h) o[h] = row[c]; }); return o;
  });
}
function putTab_(name, cols, rows) {
  var sh = tab_(name);
  sh.clearContents();
  sh.getRange(1, 1, 1, cols.length).setValues([cols]).setFontWeight("bold");
  if (rows.length) sh.getRange(2, 1, rows.length, cols.length).setValues(rows);
  sh.setFrozenRows(1);
}
// a leading apostrophe keeps text as text (no surprise dates, numbers or formulas)
function txt_(v) { v = v == null ? "" : String(v); return v ? "'" + v : ""; }

// ---------- value helpers ----------
function reply_(obj) { return ContentService.createTextOutput(JSON.stringify(obj)).setMimeType(ContentService.MimeType.JSON); }
function withOk_(o) { o.ok = true; return o; }
function hasAny_(row) { for (var k in row) if (row[k] !== "" && row[k] !== null) return true; return false; }
function textOf_(v) {
  if (v instanceof Date) return Utilities.formatDate(v, Session.getScriptTimeZone(), "M/d/yy");
  return v == null ? "" : String(v).replace(/^'/, "").trim();
}
function toInt_(v) {
  if (v === "" || v === null || v === undefined) return null;
  var n = typeof v === "number" ? v : Number(String(v).replace(/^'/, "").trim());
  return isFinite(n) && String(v).trim() !== "" ? Math.round(n) : null;
}
function splitList_(v) { return textOf_(v).split(",").map(function (s) { return s.trim(); }).filter(String); }
function clanOf_(v) {
  var s = textOf_(v).toLowerCase(); if (!s) return null;
  for (var i = 0; i < CLANS.length; i++) if (CLANS[i].toLowerCase() === s) return CLANS[i];
  return null;
}
function partialCode_(v) {
  var s = textOf_(v).toLowerCase(); if (!s) return "";
  for (var code in PARTIAL_LABELS) if (s === code.toLowerCase() || s === PARTIAL_LABELS[code]) return code;
  return s.indexOf("score") >= 0 ? "winnerOnly" : "unknownField";
}
function versionOf_(games) {
  var bytes = Utilities.computeDigest(Utilities.DigestAlgorithm.MD5, JSON.stringify(games));
  return Utilities.base64Encode(bytes);
}
