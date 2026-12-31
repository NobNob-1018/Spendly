# Safe keeping

What stands between the records and losing them. The code is in
`shared/safe-keeping.js`, with the reading and saving in `shared/state.js`.
`audit-test/safetest.js` checks all of it.

## Two windows at once

Every window used to hold the whole books and save the whole books, so the
last one to save wiped out what the other had added. Now:

- A window hears when another one saves, and takes it in at once. A page that
  is hidden, or has a field being typed in, redraws when it is looked at or let go.
- Before every change it also looks for itself, since a window that was asleep
  may not have heard. If both saved in the same instant, the two are merged by
  the rules sync uses.
- What was saved is put into the records already in memory, one by one, not in
  place of them: an open form holds on to the record it is changing.
- The line of changes is shared too, so Undo takes back the last change
  wherever it was made. Older steps only this window knows stay underneath it.
- Erase, import and restore in one window are simply what the books now are in
  the other. Nothing is merged back in.
- Sync turned off in one window is off in all of them, and the token is gone
  from their memory.

## Records that cannot be read

They used to be taken for "no records": the app opened empty, and the first
change wrote over what was left. Now the text is kept as it is and nothing is
saved: no change, no interest, no sync, no clearing out of photos. The page
offers the newest automatic copy, sync if it is on, a backup, the unreadable text as a
file, or an empty start. Whichever is chosen, the text is set aside first,
under Automatic copies (the last two are kept). A backup goes through the same
check, so a damaged one cannot become the books.

"Cannot be read" means it is not JSON, or its lists are not lists of records.

## Automatic copies

- One for each of the last seven days the app was used, as the records were
  after that day's last change, in a file store (IndexedDB) of their own:
  `opus.generated.copies`. They are written four seconds after a change, or when the
  app is put away.
- Settings › Data lists them. Restoring one can be undone.
- Sample figures are not copied. Photos, files, a bill split not saved as a
  record, and the sync token are not in them.
- They are on the same device, in the same browser: they help when the records
  are damaged or changed by mistake, not when the browser's data is cleared or the phone is
  lost. A backup file or sync is for that.
- Erase everything takes them too, the next time the app opens. Until then the
  erase can be undone, and undoing it keeps them.

## The browser's own promise

A browser short of space may clear what a site keeps, unless it has agreed not
to. It is asked after a change to somebody's own records, at most once a month,
and Settings › Data says what it answered. An app added to the home screen is
more likely to be told yes.

## The reminder to back up

One row over the Overview, when there has been no backup for 30 days, sync is
off, the records are not sample figures, and something has changed since the
last one. Later puts it off for a week.

`opus.generated.care` holds when the browser was asked, when a backup was last
exported, and the rest of this page's dates. It stays on the device.
