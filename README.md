# Spendly

A personal finance tracker in one HTML file. No accounts to sign up for, no
server, no frameworks, nothing to install.

**Open it:** https://nobnob-1018.github.io/Spendly/

## What it does

- **Accounts, entries and transfers**, with interest worked out daily and
  balances you can reconcile. One purchase can be split across categories, and
  photos or files can be attached.
- **Budgets** by the week, month or year. What is left can carry over.
- **Bill Calendar:** bills and subscriptions, booked when they fall due.
- **Bill Splitter:** a receipt by photo, pasted text or typing; who had what;
  shares that add up to the centavo.
- **Loans and investments:** money lent and borrowed, and things bought to sell.
- **Rates**, and on larger screens **Predictions** for Bitcoin and Ether. The
  predictions are mechanical readings of past prices, not financial advice.
- **Reports**, search, undo and redo, a history of changes, and a switch that
  hides amounts.

## Your data

Records are kept in your browser, on your device. There is no server behind the
app. It goes online only for these:

| What | Where from | When |
|---|---|---|
| Exchange rates | ExchangeRate-API, Frankfurter | Rates is open, or an entry is in another currency |
| Coin prices | CoinGecko, Coinbase, Binance, Bitstamp | Rates or Predictions is open |
| The receipt reader, about 15 MB | jsDelivr, Hugging Face | Once, at the first receipt photo. The photo itself never leaves the device |
| Sync | A private gist on your own GitHub account | Only if you turn it on |

- **Sync is off by default.** Its token needs the `gist` scope only, stays on
  that device, and is never put in a backup.
- **Back up** in Settings. Clearing the browser's data clears the records too.
- Bill splits, photos and files stay on the device they were added on. A backup
  can include the photos and files, but not the splits.
- Records belong to the address the app is opened from. To move from one copy to
  another, export a backup from the first and import it in the second.

## Install and updates

Open the link on a phone and add it to the home screen. It then opens with no
connection, and updates itself: a new version is fetched in the background and
shows the next time the app is opened.

## What is in this repository

```
index.html              the app
sw.js                   keeps it working offline and up to date
manifest.webmanifest    name, colours and icons for the home screen
icon-v2*                the icons
.nojekyll               lets GitHub Pages serve the files as they are
source/                 the app as it is worked on, a file per page, with notes
audit-test/             the checks run before each update; the app never loads them
tools/serve.js          a small local server for trying it out
```

`index.html` is a built file: a change made to it here is lost at the next build.
Change the files in [`source/`](source/README.md), then:

```bash
node source/build.js     # writes index.html
```

Raise `VERSION` in `sw.js` with every release, so phones drop the old copy.

Earlier versions of the app are in this repository's history: the `backup/`
folder at commit `307855e` holds the ones from before 18 November 2026.

To try it locally:

```bash
node tools/serve.js      # http://localhost:8899
```
