# Spendly: the working source

| Here | What it is |
|---|---|
| [`spendly.html`](spendly.html) | The frame of the app: it names every file below, in order. Opened by itself, it goes to the built app |
| `pages/` | One file per page: overview, transactions, accounts, loans, budgets, bill calendar, bill splitter, rates, predictions, reports, settings |
| `forms/` | The windows where things are added or changed, and what saving does |
| `shared/` | What every page uses: money, the books, safe keeping, sync, backup, undo, touch, keyboard, icons and charts |
| `styles/` | How it all looks |
| [`notes/`](notes/) | How each part behaves, and why |
| [`audit-test/`](audit-test/README.md) | The checks, run before each update and by GitHub after every push; the app never loads them |
| [`build.js`](build.js) | Joins everything into the live `index.html` |
| [`serve.js`](serve.js) | A small local server, for looking at it while working |

## Changing the app

1. Change the file. To add one, also name it in `spendly.html`: a later style
   wins over an earlier one, and a script file uses what the files before it made.
2. Look at it: `node source/serve.js`, then http://dev.localhost:8899/spendly.html.
   The files are joined afresh at every load. Keep the `dev.`: on plain
   `localhost` the live page's offline copy can answer instead, with an old one.
3. Raise `VERSION` in `sw.js`, or phones keep the old copy for one more open.
4. `node source/build.js` writes `index.html`. It stops if a file is missing, or
   is there but not named.
5. `node source/audit-test/run.js` runs every check on it, in about three minutes.

## Names

The files are called Spendly. On screen the app is called **Spend Tracker**.

It keeps its books in the browser under `opus.generated.v1`, and syncs them as
`opus-generated-books.json`. **Never rename these**: they are where the records
already are, and a new name would open an empty app. The names are from when
this build was called Opus-Generated. On its first run in a browser it also looks
for the books of the build before it (`fabel.generated.v1`).

## Notes

- [Getting around](notes/getting-around.md)
- [Overview and Reports](notes/overview-and-reports.md)
- [Transactions](notes/transactions.md)
- [Accounts and interest](notes/accounts-and-interest.md)
- [Loans & investments](notes/loans-and-investments.md)
- [Budgets and the Bill Calendar](notes/budgets-and-bills.md)
- [Bill Splitter](notes/bill-splitter.md)
- [Rates and Predictions](notes/rates-and-predictions.md)
- [Entry options: repeat, split, files and more](notes/entry-options.md)
- [Undo and history](notes/undo-and-history.md)
- [Look and motion](notes/look-and-motion.md)
- [Hiding amounts](notes/hiding-amounts.md)
- [On a phone](notes/on-a-phone.md)
- [Sync](notes/sync.md)
- [Settings and data](notes/settings-and-data.md)
- [Safe keeping: copies, two windows, damaged records](notes/safe-keeping.md)

## Older versions

The build from before 18 November 2026 is in the repository's history, at commit
`307855e`: `backup/spendly-before-new-build-2026-11-18/`, with a `RESTORE.md`
saying how to put it back.
