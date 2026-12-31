# Undo and history

- **Redo and history.** Ctrl Shift Z (or Ctrl Y) redoes. The clock in the bar
  (or `H`) lists the recent changes; pressing one undoes it and everything
  after it, and an undone one can be brought back the same way.
- **Undo survives a reload.** The last five changes are kept on the device
  (`opus.generated.journal`, never in a backup or the gist), so Undo still
  works after a refresh, or after the app was closed on a phone.
  - Each change keeps only the records it touched, before and after, so
    keeping them costs little.
  - A change that replaced the whole books (sample data, erase, import) is
    the exception: it keeps a whole copy, and only until the page closes.
    Erase keeps the bill split in hand with its copy, so Undo brings it back
    too. A split begun in between is kept, under Saved splits.
- **Money changes.** Every change to entries and loans is kept for later (the
  newest 300), under "Every change to money" in the clock's list, or "Money
  changes" in the palette.
  - Each one says what it did ("Lent to Log Check −₱1,000.00") and can be
    undone on its own, even after other changes.
  - It is refused, with the reason, when the same entry has changed since,
    or when undoing it would leave something pointing at a record that is
    gone. Undoing a loan while payments are logged on it is one example.
  - Undoing an older change is itself a change: the old one is marked
    Undone, with Redo beside it, and Ctrl Z takes the undo back.
  - A change undone right away with Ctrl Z leaves the log, as if it never
    happened.
- **Every change says where the money went.** The toast names each account
  and the amount, for adding, editing, deleting, undoing and redoing ("Loan
  recorded · Main checking −₱2,000.00").
- **Deleting an entry moves its money back.** Deleting an expense gives the
  amount back to its account, and deleting income takes it away. The toast
  says so: "Deleted “Rent” · Main checking +₱28,000.00", with Undo.
- **Recently deleted** sits under the Transactions list, for as long as the
  money log keeps the deletion.
  - Restore brings an entry back, money and all.
  - A bulk delete is one row, and restores all of its entries together.
  - Like any undo from the log, Restore is refused (and says why) if
    bringing the entry back would point at an account that is gone.
- **An edited entry's window** shows its last edit ("Edited 3 min ago:
  ₱250.00 → ₱300.00") with **Undo this edit**, which puts the previous
  figures back, and then Redo.
