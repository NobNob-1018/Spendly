# Getting around

- **The pages, in order:** Overview, Accounts, Transactions, Loans & investments
  (Rates, Predictions), Budgets (Bill Calendar, Bill Splitter), Reports, then Settings, set apart by a hairline. Those in brackets sit
  under the page before them: set in a little, and shown only while you are on
  that page or on one of them. A small arrow says they are there. Pressing the
  page again while you are on it folds them away. A phone's tab
  bar follows the same order (Overview, Accounts, +, Activity), and so does
  its sideways swipe.
- **Addresses.** The address says the page, its tab, the Transactions
  filters, and what is open over the page:
  `#/transactions?kind=expense&q=metro&entry=t_1`, `#/accounts/<account>`,
  `#/loans/lent/<loan>`. An entry or a sheet opens from its address after a
  reload or from a link. A bare `#/transactions` keeps the filters you left.
- **Back.** Back closes whatever is open (an entry, a sheet, the palette)
  before it leaves the page. Each filter change is a step Back undoes; typing
  in the search box is not a step per letter. A page comes back scrolled to
  where it was left. Closing a sheet any other way takes its step back out,
  so the next Back is never a dead press.
- **Figures open what they add up.** Money in, Money out and Kept on
  Overview, a month's bar in Cash flow, a spending category, a budget row, an
  account (its sheet) and a loan (its sheet). A chart month becomes a period
  of its own ("Oct 2026"). Transactions then shows **Back to Overview**,
  which returns to the same place, with the period it had.
- **One way to close a window.** A window with Cancel at its foot has no X at
  its head. One without a Cancel keeps its X: the account and loan sheets,
  the keys, the money log.
- **New** is a floating button at the lower right of the screen. On a phone
  it is the + in the tab bar instead. Loan is one of the kinds New offers, so
  the Loans page has no Record a loan button of its own; only its empty state
  keeps one, so an empty page is never a dead end.
  - **New entry offers Expense, Income and Loan, and nothing else, wherever
    it is pressed.** On a loan tab it starts on Loan, in that tab's
    direction. Switching kind keeps the amount typed.
  - **A transfer starts from its account:** each account card's Transfer
    button opens "New transfer", from that account, with no choice of kind
    above it.
  - **An item starts from Add item**, in the page's header on Holding and
    Sold (an empty Holding has it in its empty state instead). It opens "New
    item".
  - The palette still offers New transfer and Add an item to sell from
    anywhere.
- **The bell** in the top bar, where New used to be, lists every loan still
  owed. It names what you pay back and what comes back to you, grouped Late,
  This week, Later and No due date, nearest first. Its badge counts what is
  late or due within a week, and is red when anything is late. A row opens
  that loan's sheet. The bell rings as the list opens. Pressing it again,
  or anywhere else, closes the list; the clock's list of changes does the
  same.
  - **Mark as read** takes an alert off the badge and leaves it in the list.
    **Mark all read** does it for every alert at once.
  - **Archive** moves an alert into "Archived" at the foot of the list, where
    **Restore** brings it back. Opening an alert's loan also marks it read.
  - An alert is a loan at a stage (late, this week, later, no date) for one
    due date. A read or archived one comes back by itself when that changes:
    a loan due later that comes within the week, or one that goes late.
  - What has been read or archived stays on this device
    (`opus.generated.alerts`), never in a backup or the gist.
- **Palette.** With nothing typed it starts with recent entries and places.
  It finds entries by payee, note, category or account, and by amount: `500`
  is about 500, `>500` is over it, `<100` is under it, `=1234.50` is exact.
  Actions show their keys.
- **Keys.** `[` and `]` for an earlier or later period, Shift + ← → for pages
  of entries, `.` to hide amounts, `H` for recent changes, `?` for every key.
