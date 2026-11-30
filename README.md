# Rising Sun · Scroll of Honor

A fan-made stats page for our *Rising Sun* board game nights: TrueSkill ratings, rank titles, clan stats,
head-to-head records, a battle replay, and more. Ratings use a simplified **TrueSkill** (finishing order only, shown as μ − 2σ). It's a single file (`index.html`) that runs entirely in
the browser, with no server or account needed.

**Live page:** https://tomfilbey.github.io/rising-sun/

## Where the battles live

Every battle is in [`data/battles.json`](data/battles.json), one battle per line. The page loads that
file when it opens. `index.html` also carries a built-in copy, used only when the page is opened
straight from a computer (browsers won't load a separate file that way).

## Recording a new battle

1. Open the page and go to **⚔ Record a Battle**. Fill in each warlord's name, points and clan, plus the
   4 Kami, monster packs, any betrayals (tap 🗡), an optional board photo, and notes.
2. Press **Record battle**. The battle shows up everywhere right away, but only in *your* browser.
3. A yellow banner then offers **⬇ Download battles.json**.
4. On GitHub, open the `data` folder → **Add file → Upload files**, drag in `battles.json`, and
   **Commit changes**. The live page updates in about a minute.

The banner's **Offline copy** button saves the whole page with every battle built in, for opening
without internet.

### When someone sends Tom a backup

Friends can press **⬇ Download backup for Tom** (on Record a Battle or the Ledger) and send the
`rising-sun-battles-<date>.json` file. To publish it:

1. Open the live page → **📒 Ledger** → **Load backup**, pick the file, confirm.
2. Check the battles look right, then press **⬇ Download battles.json** in the yellow banner.
3. Upload that file to the `data` folder as above.

Each battle card (and each Ledger row) also has **📋 Copy as text**, and **📋 Copy all battles as
text** copies the whole history, handy for pasting into the group chat. **⬇ Spreadsheet (CSV)**
downloads every battle as a table (one row per warlord per battle) that opens in Excel or Google Sheets.

Mistakes can be fixed on the **📒 Ledger** screen, which shows every battle as an editable table. Then
download `battles.json` and upload it the same way.

## Checking the file

```
node tools/check.mjs                # checks data/battles.json and index.html
node tools/check.mjs --sync         # also refreshes the page's built-in copy from data/battles.json
node tools/check.mjs battles.json   # checks a downloaded data file or backup
```

It validates every battle (names, points, clans, Kami, betrayals), warns if the page's built-in copy
is out of date, and makes sure the page's scripts compile.

---
Fan-made, not affiliated with CMON or the publishers of *Rising Sun*. Clan emblems and artwork on the
page are original drawings.
