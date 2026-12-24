# Settings and data

- **Settings has eight sections**, each with its own address: Appearance,
  Accessibility, Categories, Budgets, Repeating, Sync, Data and Keyboard
  (`#/settings/keyboard`, and so on).

## Bringing in a backup over books already here

Importing asks: **Merge** (the default) or **Replace**. Merging follows the
rules sync uses: a record in both keeps whichever was changed last, one deleted
on either side stays deleted, and nothing here goes unless the file says it was
deleted. Two categories with the same name become one. Sample figures are only
ever replaced. Either way it can be undone straight after.

## Moving in from the earlier version

The first time this version opens on a device where the earlier one (Spendly)
ran, and it has nothing of its own yet (or only sample figures), it brings
that device's records across, once, and says what it brought. The marker is
`opus.generated.moved`; the old `spendly_*` keys are never written to.

- Every account lands on exactly the balance the earlier version showed (its
  opening figure plus every movement); tiered rates and places come too, and
  interest starts the next day, never backdated.
- Loans keep their remaining amount, including interest added there; a
  repayment that was also an income row stays one entry.
- Investments become items: what was paid, the price expected, and the sale
  with its fee taken off. That version kept no date of sale, so the record's
  last change stands in for it, and the sale's note says so.
- Ids are made from the old ids, and each record keeps the time it last
  changed, so two devices that both move in make the same records and sync
  joins them instead of doubling them.
- Recurring entries come across with their past entries, and go on repeating
  here. The toast says how many.
- A backup file from the earlier version, imported in Settings › Data, goes
  through the same translation.
