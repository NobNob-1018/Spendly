# Spendly

A personal finance tracker in one HTML file. No accounts to sign up for, no
server, no frameworks, nothing to install.

**Open it:** https://nobnob-1018.github.io/Spendly/

## What it does

- **Accounts, entries and transfers**, with interest worked out daily and
  balances you can match and adjust.
  - You have full control over adding expenses and income.
- **Some functions of the app include:**
  - **Budgets:** full control over what you need to budget for.
  - **Bill Calendar:** bills and subscriptions, mapped on a calendar for an
    easier view.
  - **Bill Splitter:** add up to three bills from a photo or by hand, then share
    the split as a picture or a spreadsheet.
- **Loans and investments:** easy management of loans and investments.
- **Forex rates, and predictions for BTC and ETH.**
  - The predictions are an analysis of past prices, not financial advice.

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
- **Back up** in Settings. Clearing the browser's data clears the records too,
  and the app reminds you after a month without a backup.
- **Automatic copies** of the last seven days are kept on the same device, for
  when records are damaged or changed by mistake.
- It can be open in two windows at once; they stay in step.
- Photos and files stay on the device they were added on, and a backup can
  include them. A bill split is in backups and in sync once it is saved as a
  record.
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
icons/                  the icons
source/                 the app as it is worked on: a file per page, notes, checks
```

`index.html` is the whole app: copied anywhere by itself, it opens and works. The
files beside it are for the website and the phone (the icon, working offline and
updates).

It is a built file: a change made to it here is lost at the next build.
Change the files in [`source/`](source/README.md), then:

```bash
node source/build.js     # writes index.html
```

Raise `VERSION` in `sw.js` with every release, so phones drop the old copy.
GitHub runs every check after each push; the result shows beside the commit.

Earlier versions of the app are in this repository's history: the `backup/`
folder at commit `307855e` holds the ones from before 18 November 2026.

To try it locally:

```bash
node source/serve.js     # http://localhost:8899
```
