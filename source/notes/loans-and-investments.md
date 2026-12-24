# Loans & investments

- **Loans & investments has five tabs:** Lent, Borrowed and Settled, then,
  past a hairline, Holding and Sold. Each has a count and its own address
  (`#/loans/settled`, `#/loans/sold`).
  - **An item** is something bought to sell. It records what was paid, any
    costs added since (shipping, repair), the price you expect, and the sale.
  - **Holding** cards show what is in the item, the price expected, the
    profit expected and the extra costs, with **Add cost**, **Mark as sold**
    and **Notes**. **Sold** cards show the profit or loss, what it sold for,
    and how that compares with the price expected.
  - The two totals at the top change with the tabs. On Holding and Sold they
    are "In items" (with the profit expected) and "Made from sales" (with how
    far above or below the expected prices).
  - **How the money moves:** buying, and each added cost, takes the money out
    of the account named. Net worth does not move, because the money is now
    in the item, counted at what it cost. The sale puts the price, less any
    fees, into the account named, and net worth moves by the profit or the
    loss. The price you expect never counts in net worth. Overview's line
    under net worth gains "+ ₱43,700 in items".
  - Each item form says, as it is typed, which account moves and what that
    makes the profit. Mark as sold starts at the price expected, into the
    account it was bought from.
  - An item's first entry ("Bought Road bike") is the item itself. Deleting it
    from the list asks, then deletes the item with all its entries, in one
    change that one Undo brings back, just as for a loan. Deleting only the
    sale puts the item back on Holding.
  - One item per card: no quantities or partial sales.
  - **A cap on cards.** The page's header has 6, 12, 24 or 48 per page, or
    All cards (the default). Past the cap, Previous and Next sit under the
    cards with "1–6 of 7". Changing tab starts on its first page. The cap is
    a setting of this device, like the Transactions page size.
  - Switching tabs slides the cards in from the tab's side.
  - The two totals at the top ("Owed to you", "You owe") are links to their
    tabs.
  - A new loan opens on its own tab. A loan paid off moves to Settled.
- **Loan cards:** every card has the same rows, so cards in a row are the same
  height.
  - "Lent on" (or "Borrowed on") and its date sit beside the big figure.
  - **Log payment**, **Mark as paid** and **Notes** are equal-width buttons on
    one row.
  - Mark as paid records the rest as one repayment today, into (or out of)
    the loan's account, and can be undone.
  - Notes is free text, and line breaks are kept.
  - **Entries** opens the loan's entries in a sheet over the page, grown from
    the card. Each entry names its account ("Repayment in · today · into Main
    checking"). From the sheet you can log a payment or edit the loan.
- **Where a loan's money goes.**
  - Lending takes the amount out of the account it is lent from, and a
    payment, or Mark as paid, puts it back into the account named.
    Borrowing is the other way round.
  - The form says which way: "Lent from" or "Borrowed into", and on a
    payment "Paid into" or "Paid from". "No account: moves no money" is last
    in the list, so it is never picked by accident.
  - Net worth does not move when you lend. Money lent is still yours, owed
    back, so it moves from "in accounts" to "owed to you". Overview shows
    that line under net worth ("₱877,958 in accounts + ₱13,500 owed to you −
    ₱20,000 you owe"), with an (i) saying why.
  - A loan with no account (one settled before the app, say) moves no
    account. What is owed still counts in net worth, and its toast says
    "no account moved" so it does not look as if money went missing.
  - **A loan's first entry is the loan itself.** Deleting it from the list
    (Delete on the row, a swipe, or a selection) asks first, then deletes the
    loan with every payment on it, in one change that one Undo brings back.
    The swipe says "Delete loan", and the row comes home while it asks. A
    selection that is cancelled stays selected. Before this, the entry went
    on its own: the account got its money back while the loan stayed owed in
    full, and net worth rose by the whole loan.
