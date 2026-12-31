# Entry options: repeat, split, files and more

## Advanced options, beside the sheet

Choices needed now and then sit behind one row in their form, which says what
is set ("Interest · 5% a month ›"). Pressing it turns a panel in beside the
sheet, the way the rate's working-out does: on a wide window the sheet steps
left and the panel turns in on its right, the two centred together, and both
go home in reverse when it closes; on a phone the panel opens over the sheet.
The panel says what its choice comes to as it is typed, its fields belong to
the form (Save keeps them), and Enter in it means Done.

- **Interest on a loan** (loan form): None, Fixed (an amount, added once),
  % once (a share of the loan), or % a month (a share of what is still owed,
  added on the loan's day each month; a payment made on or before that day is
  counted first). It moves no money until it is paid; what is owed grows, so
  net worth grows by it for money lent and shrinks by it for money borrowed.
  The card says "left of ₱11,576.25 · ₱1,576.25 interest"; the sheet adds an
  Interest figure. Example, checked by the audit: ₱10,000 at 5% a month,
  three months unpaid, is ₱500 + ₱525 + ₱551.25.
- **Selling fee on an item** (item form): a share of the price. Expected
  profit everywhere counts it; Mark as sold starts with it taken off and
  follows the price as it is typed, until the fee is typed over.
- **More** (entry form): one row that holds Repeat, Another currency, and
  Photos and files, so the window stays short. Closed, it says what is set in
  it ("Every month · 1 file"). It is "More" and not "Advanced" because these
  are extras anyone may want, not settings for experts.
- **Repeat** (entry form): Never, Weekly, Monthly or Yearly from the entry's
  date, until a date if wanted. A date in the past adds the days since at once.
  After that each is added on its own when its day comes (at start-up, on the
  timer, when the app comes back into view, and said in a toast), always before
  the interest is worked out, so interest is earned on it too, and never inside
  a change, so Undo never fights it. Each added entry is ordinary: change or
  delete it like any other, and one deleted is not added back. Its id is made
  from the rule and the day, so two devices make one entry. **Settings ›
  Repeating** lists every rule with its next day, Edit (its latest entry) and
  Stop. The earlier version's recurring entries come across with the move-in,
  and a device that moved in before this arrived brings them across once.
- **Another currency** (entry form, not transfers): the currency, what it cost
  in it, and the rate (pesos for one unit): today's when there is one, the one
  used last time when offline, and either can be typed over. The pesos go into
  the amount; the entry keeps what it was in the other currency ("$50.00") and
  the rate it was paid at.

## Splitting one purchase

**Split**, beside Category on an expense, turns it into parts: a category and
an amount each.

- One amount left empty takes the rest. The parts must come to the whole
  amount, and the form says how much is left or how much is too much.
- The account is charged once, for the whole. Budgets, Reports, the category
  filter, search and a CSV (a row for each part) count each part where it
  belongs.
- In Transactions its mark is a ring in the parts' colours, and "3 parts"
  opens them under the row. Under one category the row shows that part and
  "of ₱3,480.00".
- "Use one category" undoes the split. So does Set category on several
  entries, and it says so.
- A split entry that repeats is split each time; as a bill, a new amount keeps
  each part's share.
- The parts are kept in `parts` on the entry, the first being its category.
  If they no longer add up, because an older version of the app changed the
  amount, they are ignored and the entry counts as one category.

## Photos and files

An entry can hold up to six photos or files, 5 MB each. Its row in
Transactions then has a paper clip.

- A photo is made smaller first, to 1,600 pixels on its long side, usually
  150 to 350 KB. The entry itself keeps only names and sizes.
- **They stay on the device they were added on.** They are kept in the
  browser's file store (IndexedDB, `opus.generated.files`), apart from the
  books, and are not part of sync. Another device shows that there is one.
- **Settings › Data** has a second backup, "Back up with photos and files",
  once there are any. The plain one leaves them out. Importing either works.
- Pictures open in the app and a PDF opens in a tab of its own. Anything else
  is only downloaded, never opened, so a saved page cannot run here.
- A file no entry refers to is cleared a day later, at start-up. One whose
  entry was deleted stays for as long as that can be undone.
