# Rising Sun · Scroll of Honor

A fan-made stats page for our *Rising Sun* board game nights: TrueSkill ratings, rank titles, clan stats,
head-to-head records, a battle replay, and more. Ratings use a simplified **TrueSkill** (finishing order
only, shown as μ − 2σ). The page (`index.html`) runs entirely in the browser, with no server or account
needed.

**Live page:** https://tomfilbey.github.io/rising-sun/ (installable as an app, see [Installing it as an app](#installing-it-as-an-app))

The page's **❓ FAQ** tab explains the site for players (ratings, recording battles, the passphrase,
what's kept in the browser). This README is the technical side.

## Where the battles live

Every battle is in [`data/battles.json`](data/battles.json), one battle per line. The page loads that
file when it opens.

Optionally, the battles can live in a **private Google Sheet** instead (see [Google Sheet](#google-sheet)
below). Then new battles and Ledger edits save straight to the sheet, with no files to send around, and
`battles.json` is only a fallback.

## Google Sheet

The sheet stays private. The page never opens it; it talks to a small script inside the sheet
([`google-sheet/Code.gs`](google-sheet/Code.gs)). Reading battles needs only the script link (the stats
page is public anyway); saving needs a passphrase the group shares.

### Setting it up (about 5 minutes, once)

1. Create a new Google Sheet (for example *Rising Sun battles*). Leave it shared with no one.
2. In the sheet: **Extensions → Apps Script**. Delete the sample code, paste in all of
   [`google-sheet/Code.gs`](google-sheet/Code.gs), and press **Save**.
3. Still in Apps Script: **Project Settings** (gear icon) → **Script properties** → **Add script
   property**. Name `PASSPHRASE`, value: something the group can type, not a password you use elsewhere.
   Save.
4. **Deploy → New deployment**. Click the gear next to *Select type* → **Web app**. Set
   *Execute as* **Me** and *Who has access* **Anyone**, then **Deploy**. Google asks you to authorize
   the script (it only touches this sheet). If it warns the app isn't verified, choose **Advanced → Go to
   … (unsafe)**: that's normal for your own script.
5. Copy the **Web app URL** (it ends in `/exec`).
6. On the live page: **📒 Ledger → Data → 🔗 Google Sheet…**. Paste the link and the passphrase, press
   **Connect**. The sheet is empty, so it offers to copy the current battles in. Say yes.

"Who has access: Anyone" only lets the page reach the script without a Google login. It doesn't share
the sheet. The passphrase is what protects saving. To require it for reading too, add a script property
`PRIVATE_READS` = `true`.

### Using it for everyone

Our group's script link is built into the page (`GROUP_SHEET` near the top of the main script in
`index.html`), so every visitor uses the sheet automatically, even when `index.html` is opened straight
from a file. Friends never paste a link. They type the passphrase the first time they save a battle, and
their browser remembers it. Anyone who pressed **Disconnect** can get back with **🔗 Use our group's
sheet** in the Google Sheet dialog.

[`data/sheet.json`](data/sheet.json) overrides the built-in link when the page is on the website. A
copy of this site for another group can point it at their own sheet, or set `"url": ""` to use
`battles.json` only:

```json
{ "url": "https://script.google.com/macros/s/…/exec" }
```

Never put the passphrase in either place: the repo is public.

### The welcome prompt

On their first visit, people see a prompt on the Stats page with four choices: **Connect to our private
sheet** (opens the Google Sheet dialog for the passphrase), **Continue with the default** (browse; anything
recorded stays in their browser), **Connect your own sheet** (paste the script link of another group's sheet),
or **Start fresh with my own battles** (an empty scoreboard kept only in that browser; the group's battles and
the sheet aren't touched, and **Clear data → Reset this browser** brings them back). The ✕ dismisses it. It
only comes back in a new browser, after clearing browser data, or from the FAQ's **Show the welcome prompt
again**.

### Good to know

- **Editing by hand:** the **Battles** tab has one row per battle, and the **Results** tab one row per
  warlord, in finishing order. Rows the page can't read are skipped and listed in the Google Sheet
  dialog.
- **Two people saving at once:** if the sheet changed since your page loaded, the save is refused and
  the yellow banner asks whether to overwrite it or keep the sheet's version.
- **If the sheet can't be reached**, the page shows `battles.json` with a warning, and new battles wait in
  your browser until you press **⬆ Save to sheet**.
- **Changing the passphrase:** edit the script property. Everyone will be asked for the new one on their
  next save.
- **Updating the script** after a new version of `Code.gs`: paste it in, then **Deploy → Manage
  deployments → ✏️ Edit → Version: New version → Deploy**. The link stays the same.
- Keep `battles.json` up to date now and then with **Data → ⬇ Download battles.json**, as a backup.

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

## Installing it as an app

The site is a Progressive Web App, so it installs straight from the browser with no app store. On
Android (Chrome), tap **⋮ → Add to Home screen / Install app**. On iPhone (Safari), tap **Share → Add
to Home Screen**. On a computer (Chrome or Edge), click the install icon in the address bar. The **❓ FAQ → The
app** section says the same for players, with an **📲 Install the app** button where the browser
supports one.

| File | What it does |
|---|---|
| [`manifest.webmanifest`](manifest.webmanifest) | The app's name, icons and colors. |
| [`sw.js`](sw.js) | The service worker. Network first: every open loads the latest page and battles; the saved copy is used only offline or after 4 seconds of no answer. It never touches the Google Sheet. If you change its file list, bump `VERSION`. |
| [`icons/`](icons/) | `icon.svg` (also the browser tab icon) and the PNG sizes Android and iPhone need. |

**Offline:** the page also keeps the last battles it read from the sheet (`rs-sheet-cache` in
localStorage). Opened without a connection, it shows those with a "📴 Offline" banner. Battles
recorded offline stay in the browser, and when it's back online the yellow banner offers **⬆ Save to
sheet** (and asks first if someone else changed the sheet meanwhile).

**Testing on a computer:** run `node tools/serve.mjs` and open http://localhost:8080 (service workers
need `localhost` or https, not a file). In DevTools → **Application**: *Manifest* shows install
problems, *Service workers* has **Offline** and **Update on reload**, and *Storage → Clear site data*
resets everything. The localhost copy keeps its own browser storage, separate from the live site's.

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
