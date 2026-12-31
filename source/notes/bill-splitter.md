# Bill Splitter

In the sidebar under Budgets, once Budgets is opened (`#/budgets/splitter`), G then D from the
keyboard. Up to three receipts, the people at the table, and who had what.

- **The receipt** comes in three ways: a photo, its text pasted in, or typed.
  Whatever was read can be changed. "Try it with an example" fills in one.
- **Where** is filled in only from a line at the top of the receipt, above the
  first item, and never from an item. When in doubt it is left empty, and a name
  you typed is not replaced.
- **Total** adds itself up from the items and charges. A total read from the
  receipt, or typed in, is kept and checked against that sum. "Use the items'
  total", emptying it or typing the same goes back to adding up.
- **The way out** is at the top of the page: Discard, or Save and close (Save,
  on a phone), which keeps it under Saved splits. With no items yet there is
  just Cancel, and a split opened again offers Delete. Each can be undone.
- **Up to three bills** go in one split. "Add another bill" starts the next
  one, with its own place, date, photo, items and charges. The people are the
  same on all of them. A charge follows only its own bill's items, and the
  shares are added up over all the bills. In the data, the first bill is the
  split itself and the others are in its `more`, so older splits need no change.
- **Who had what**: pressing an item drops down everyone who is splitting the
  bill, with a tick for each. "Everyone" is the first of them. The list stays
  open while names are ticked. For an item bought more than once − and + say how
  many each had; the numbers are parts, so they may come to more than were
  bought. The line itself says who had it.
  - One item is open at a time: opening the next closes it. So does pressing it
    again, or Esc.
  - If the list would run off the window, the page moves to bring it into sight.
  - "Not accounted for", beside the shares, opens the item it is about.
  - Before v76 was finished this was a table with a column for each person, and
    then a list with the person picked first. The table did not suit a large
    group, and picking first was not intuitive.
- **On a phone** one person is picked in a bar at the bottom of the screen, and
  tapping an item gives it to them or takes it back. "All" gives it to everyone.
  The people are in one row that scrolls sideways, and whoever is picked moves to
  the middle. The bar says what they owe so far. It stays above the tab bar while
  there are items on the screen, then rests under the last one. − and + come
  under the item's price, and the price itself opens the item to change it.
- "Split Evenly" does the whole of the bill that is showing.
- **Service charge, tax, tip, delivery and discounts** are an amount or a
  percentage, shared by order (in step with what each had), equally, or by only
  some, as a senior or PWD discount is.
- **Shares add up to the bill exactly.** A centavo that does not divide goes to
  one person, and which one takes turns from item to item. The page says when
  the total differs from the receipt's, and what is not accounted for.
- A name opens to show what that person had, and who each thing was split with
  ("Split with Ana/Ben").
- **Share or export** gives the split as a picture, as a spreadsheet, or as
  words. All three are made on the device, with nothing fetched.
  - The spreadsheet is a table: a row for each item, a column for each person.
    It can be saved as an Excel file, which Google Sheets opens too, or copied as cells to
    paste into a sheet. Its totals are formulas.
  - The picture is what each one owes, with the same table under it, always on
    white.
  - On a phone each goes to the share sheet. A browser that will not pass on a
    spreadsheet (Chrome on Android may not) saves it instead, and says so.
- **Save as record** keeps the split itself, under Saved splits. It is in the
  books (`splits`), so in a backup and in sync, and it changes no entry and no
  balance. Its photos stay on the device they were added on, like any other.
  Save and close does the same and goes back to the start.
- **Add to my books** writes your share as an expense and, if you paid the whole
  bills, what each of the others owes you as a loan. Undo takes all of it back.
  What it adds carries the split's id in its own, so another device knows it has
  been added and does not offer to add it again.
- **The split in hand** is on this device only, under `opus.generated.split`,
  until it is saved. Splits closed before v76 are there too. They are in the
  list, marked "on this device only", and become records once opened and saved.
- Sample data, or books brought in over sample figures or an empty app, leave
  the saved splits where they are.

### Reading a photo

The photo never leaves the device. The reader is PaddleOCR (PP-OCRv5, mobile):
one small network finds the lines of text, another reads them, both run by ONNX
Runtime Web 1.17.3. They replaced Tesseract, which is made for flat scans: on 20
real receipt photos it got 57% of the figures right, this one about 80%.

- **About 15 MB, once.** It comes from jsDelivr and Hugging Face at pinned
  versions, the first time a photo is read, and is kept in its own cache
  (`opus-reader-2`; `sw.js` leaves that one alone when it clears old versions).
  Each part is checked against a SHA-256 written in the app before it runs, and
  it runs in a worker with no network and no storage.
- **It turns the photo upright**, crops it to the writing and sizes it by how
  tall the letters are. Tilted, sideways, upside down and white-on-dark all work.
- **It checks itself.** If the items do not add up to the receipt's own total it
  looks once more, closer, and keeps the better reading. A price is changed only
  when "1 @ 490.00" and the total both say so. If nothing adds up, the page says
  that rather than hiding it.
- **Whole-peso prices** ("Chicken skin 218") are read even when the totals have
  centavos.

Names and counts are read less well than prices, so look them over.
