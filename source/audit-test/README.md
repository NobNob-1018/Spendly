# The checks

The app never loads these. They are run before each update, on made-up sample
data, to show that nothing broke.

    node source/audit-test/run.js

runs all of them on the built app, at every size, several at a time, in a
browser nobody sees. It needs Node 22 and Chrome or Edge, and installs nothing.
It also checks that `index.html` is what the source makes, and that no check
leaves anything behind. GitHub runs the same line after every push
(`.github/workflows/checks.yml`): a green tick or a red cross beside the commit.

To run one by hand, start the local server (`node source/serve.js`) and open
http://dev.localhost:8899/spendly.html, the source joined afresh at every load.

All five run in the page's console. They leave no files and no settings
behind. Run them in a window of real size: a hidden or collapsed preview can
report a width of 0, and the tests then quietly run the phone layout.

    await eval(await fetch("/source/audit-test/audit.js", { cache: "reload" }).then(r => r.text()))
    await eval(await fetch("/source/audit-test/selftest.js", { cache: "reload" }).then(r => r.text()))
    await eval(await fetch("/source/audit-test/synctest.js", { cache: "reload" }).then(r => r.text()))
    await eval(await fetch("/source/audit-test/safetest.js", { cache: "reload" }).then(r => r.text()))
    await eval(await fetch("/source/audit-test/probe.js", { cache: "reload" }).then(r => r.text()))

The same lines work on the built app at http://localhost:8899. That page registers the
service worker on localhost too, and it hands back its stored copy of any
file it has seen, whatever the fetch asks for: after changing a test,
unregister the worker and clear its caches, or the old test runs.

- **`audit.js`** — 350 checks on a desktop and 341 on a phone. Who had what in the bill splitter is a different layout on each, with its own checks. It drives
  the real forms, buttons and keys for each kind of entry (expense, income,
  transfer), loans both ways (payments, editing a payment, editing the loan,
  Mark as paid, deleting a payment, a loan, and a loan's first entry), items
  (buying, a cost, the sale with fees, editing and deleting the sale, editing
  what was paid, deleting the item by its first entry and by its own form,
  an item with no account), a new
  account with a tiered rate, reconcile and Update value, archive and
  delete, every way of undoing, budgets (what carries over each week, month and year),
  bills on their due date and on the calendar, splitting one purchase, photos and files, the bill splitter from typing a bill in to
  sending it, saving it as a record and adding it to the books, with three bills and with nine people, categories, export, hiding amounts.
  After each step it checks every account, what is owed either way and net
  worth against its own arithmetic from storage, never against the screen
  it is checking. Interest is worked out day by day there too, one entry a
  day: the tiered rate, 20% tax off each day, each day earning on the days
  before it, and books from before (one entry a month) turning into days
  without counting anything twice. It runs on
  sample data only and refuses while sync is connected. The export is caught
  and read rather than downloaded, the network is shut off, and the books,
  the line of changes, alerts, rates, predictions, bill splits and the file store are put back exactly. It takes two
  to three minutes, and gives the same answer in a tab behind another.
- **`selftest.js`** — 229 checks on a desktop and 199 on a phone (the phone runs its own in place of the sidebar ones and Predictions,
  which has no sidebar and no floating New), including addresses, Back, redo, the palette's
  amount search and the keys. One of them works out this month's interest, day by day, by its own arithmetic. Some leave the page open for one and three days, on a clock moved on. The bill splitter's shares are
  worked out the long way for 1,500 made-up bills, 60 splits of up to three bills are written as Excel files and every formula in them worked out again,
  and the texts of eleven receipts are read. It puts back any preference it changes. It undoes what it did, and
  refuses to run while sync is connected. On a phone it checks the coin
  cards on Rates and that a Predictions address opens Rates. Its Predictions part runs on
  made-up prices (nothing is sent; Bitcoin also gets 1,500 older made-up days
  served the way Bitstamp serves them). It works out the one-month range by its
  own arithmetic, picks the two predicted stretches again from all of them, and checks
  their prices day by day, the switch between 3 and 6 months, that they rise and fall by a usual amount with several
  turns, where they sit, their colours, the table, the method, the live record
  (one forecast seeded 41 days back, and one of the older method that must not
  be counted), and both CoinGecko fallbacks. A forecast from a history cut off at
  a day must match the one worked out for that day, so nothing later can have
  leaked in. On series whose answer is known: on a random walk the ranges hold
  about as often as they say and the candles swing about as much as it does, a
  price that hardly moves gets small swings, and one that jumps every day large
  ones.
- Each gate can run at the same time as the others in a tab of its own, at its
  own address (`a.localhost:8899`, `b.localhost:8899`, …), so their storage is
  apart. Load the sample data there first (Settings › Data).
- **`synctest.js`** — 19 checks against a stand-in for GitHub that answers
  from memory. Nothing is sent to the real GitHub and no real token is used.
  It puts the books, the sync settings and `fetch` back afterwards.
- **`safetest.js`** — 47 checks on what could lose records: two windows open
  at once (the second is the same page in a hidden frame), records that cannot be
  read, bringing them back from a copy, a backup or sync, no room left to save,
  the seven daily copies, the reminder, and erasing. The page has to be in
  front: one behind another tab waits to be looked at before it redraws.
- **`probe.js`** — read-only. It walks every page and every Settings section
  in both themes, and reports anything wider than the screen, text cut off
  inside its own box (screen-reader-only text is clipped on purpose and
  skipped), or anything below AA contrast (disabled controls are exempt, as
  WCAG 1.4.3 allows).

Do not run them across midnight. The new day's interest is added at the next
change, as it should be, and balances noted before midnight then no longer match.
