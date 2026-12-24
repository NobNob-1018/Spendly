# Accounts and interest

- **Accounts:** each card has Transactions, Transfer and Reconcile (Update
  value for an investment). The buttons wrap rather than run past the card's
  edge.
  - **Transactions opens a sheet over the Accounts page** with that account's
    entries, newest first, and in and out this month.
  - From the sheet you can open an entry, add a new one, or go to the full
    Transactions page if you choose.
- **Where an account is kept:** Maya Bank, Maya Wallet, GoTyme, GCash,
  MariBank, BPI, Security Bank or Cash. It replaces the old Type.
  - Each place is also a kind of account (bank, wallet or cash), so icons,
    interest and Reconcile carry on.
  - The Accounts summary splits the balance by place.
  - An account made before places existed keeps its kind ("Bank, as before")
    until a place is chosen for it, so nothing is rewritten on its own.
- **Interest is added every day.** An account with a rate earns, each day, its
  balance at the start of the day × rate ÷ 365.
  - **The account form** has two parts: the account (name, where it is kept,
    opening balance), then Interest.
    - Every label is one line and every row of boxes lines up; anything that
      needs explaining is behind a circled (i) beside its label. Pressing the
      (i) again, or anywhere else, closes it.
    - Nothing opens below itself. "Tiered" adds one row in place and keeps it
      in view.
    - "Work it out" works the rate out as you type and offers "Use 4.5%". On
      a wide window the sheet slides left and the panel turns in on its
      right, the two centred together. It closes the same way in reverse,
      however it is closed, in two beats: the panel folds back first, and
      the sheet glides home a moment later. On a narrow window the panel opens over the
      sheet.
  - **A tiered rate:** switch Interest to "Tiered", and give the amount and
    the rate above it. Each day the balance up to that amount
    earns the rate, and the rest earns the rate above it.
  - **20% withholding tax** comes off all interest, as banks in the
    Philippines take it before it reaches the account.
    - The interest entry is the amount after tax, and keeps the gross and the
      tax; opening it shows all three.
    - A month that closed before this rule existed held the gross figure, so
      the tax comes off it once. It is not worked out again, so a rate changed
      since cannot rewrite a closed month.
  - **Not sure of the rate?** "Work the rate out from interest you received"
    turns the gross interest for a day, a month, a quarter or a year, on a
    given balance, into a rate a year, and puts it in the rate field. With a
    tier, the part above the cap is counted at its own rate first.
  - **Each day's interest is its own entry**, "Interest", dated the day it was
    earned, as a bank such as Maya credits it. The next day earns on it, so
    it compounds daily like the bank's. The account card's "Interest this
    month" adds up the month's days.
    - This month's days are worked out again whenever the books change, so an
      entry logged late corrects them. Each day keeps the rate it was first
      booked at, so a new rate counts from the next day on. Once a month is
      over its days are left alone.
    - Before this, a month was one entry that grew each day. A month finished
      that way keeps its one entry; a month still running is turned into days.
      A one-entry month that turns up over days already booked (from a device
      that had not caught up) is dropped, so nothing is counted twice.
  - Interest starts the day after a rate is set, so setting a rate or
    importing never moves today's balance. It is never backdated.
  - Interest entries are worked out, not typed. Opening one explains that day,
    and they cannot be picked or deleted; change the rate instead.
  - A day's id is fixed per account and day, so two synced devices make the
    same entry, not two.

## Money that would go below zero

An account can go below zero (the earlier version stopped it at zero and
dropped the rest, losing it), but never silently. Every form that takes money
out of an account says, as it is typed, "This takes BPI to −₱1,200.00, below
zero. It can still be saved." The toast after saving says "BPI is now
−₱1,200.00".

## Archiving, and what net worth counts

- A **settled loan** or a **sold item** can be archived from its card. It
  leaves its tab and the tab's count, and nothing about its money changes
  (what sales made still counts it). "Show N archived" lists them, each with
  Restore. Delete still takes the money back, as before.
- **Settings › Data › Unsold items in net worth** (on by default). Off, net
  worth leaves out what unsold items cost, as money that cannot be spent yet.
  It is a choice for this device.
