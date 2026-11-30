# Rising Sun · Scroll of Honor

A fan-made stats page for our *Rising Sun* board game nights: TrueSkill ratings, rank titles, clan stats,
head-to-head records, a battle replay, and more. Ratings use a simplified **TrueSkill** (finishing order
only, shown as μ − 2σ). The page (`index.html`) runs entirely in the browser, with no server or account
needed.

**Live page:** https://tomfilbey.github.io/rising-sun/

## Where the battles live

Every battle is in [`data/battles.json`](data/battles.json), one battle per line. The page loads that
file when it opens.

## Recording a new battle

1. Open the page and go to **⚔ Record a Battle**. Fill in each warlord's name, points and clan, plus the
   4 Kami, monster packs, any betrayals (tap 🗡), and notes.
2. Press **Record battle**. The battle shows up everywhere right away, but only in *your* browser.
3. A yellow banner then offers **⬇ Download battles.json**.
4. On GitHub, open the `data` folder → **Add file → Upload files**, drag in `battles.json`, and
   **Commit changes**. The live page updates in about a minute.

### When a friend sends Tom their battles

Friends can press **⬇ Download battles.json** (in the yellow banner, or the Ledger's **Data** menu) and send
the file to Tom. It holds every battle, so it can be uploaded to the `data` folder as above. To look it over first,
open the live page → **📒 Ledger** → **Data** → **Load battles.json…**, pick the file and confirm.

Each battle card (and each Ledger row) also has **📋 Copy as text**, and the Ledger's **Data** → **📋 Copy all
as text** copies the whole history, handy for pasting into the group chat. The Ledger's **Data** → **📊 Export spreadsheet**
downloads every battle as a table (one row per warlord per battle) that opens in Excel or Google Sheets.

Mistakes can be fixed on the **📒 Ledger** screen, which shows every battle as an editable table. Then
download `battles.json` and upload it the same way.

### Clearing data

The Ledger's **Data** → **🗑 Clear data…** offers two choices:

- **Reset this browser** throws away battles and edits that were only saved in this browser, and
  reloads the battles from the website.
- **Start fresh** removes every battle, so another group can use the page for their own games. Download
  the (now empty) `battles.json` and upload it to their copy of the repo. Until then, **Undo all** in the
  yellow banner brings the battles back.

## Previewing on your computer

Browsers won't let a page opened straight from a file load `data/battles.json` by itself. Double-click
`index.html` and press **📂 Choose battles.json** to pick the file from the `data` folder (it's remembered
after that), or run a local preview:

```
node tools/serve.mjs                # then open http://localhost:8080
```

## Checking the data

```
node tools/check.mjs                # checks data/battles.json and index.html
node tools/check.mjs battles.json   # checks a downloaded data file
```

It validates every battle (names, points, clans, Kami, betrayals) and makes sure the page's scripts
compile.

---
Fan-made, not affiliated with CMON or the publishers of *Rising Sun*. Clan emblems and artwork on the
page are original drawings.
