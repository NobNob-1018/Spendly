# Bill Splitter

In the sidebar under Budgets, once Budgets is opened (`#/budgets/splitter`), G then D from the
keyboard. One receipt, the people at the table, and who had what.

- **The receipt** comes in three ways: a photo, its text pasted in, or typed.
  Whatever was read can be changed. "Try it with an example" fills in one.
- **Where** is filled in only from a line at the top of the receipt, above the
  first item, and never from an item. When in doubt it is left empty, and a name
  you typed is not replaced.
- **Total** adds itself up from the items and charges. A total read from the
  receipt, or typed in, is kept and checked against that sum. "Use the items'
  total", emptying it or typing the same goes back to adding up.
- **The way out** is at the top of the page: Discard, or Save and close (Save,
  on a phone), which keeps it under Earlier splits. With no items yet there is
  just Cancel, and a split opened again offers Delete. Each can be undone.
- **Who had what** is a row of names under each item, with Everyone first. An
  item bought more than once can be shared unevenly with − and +. "Split it all
  evenly" does the whole bill at once.
- **Service charge, tax, tip, delivery and discounts** are an amount or a
  percentage, shared by order (in step with what each had), equally, or by only
  some, as a senior or PWD discount is.
- **Shares add up to the bill exactly.** A centavo that does not divide goes to
  one person, and which one takes turns from item to item. The page says when
  the total differs from the receipt's, and what nobody has yet.
- A name opens to show what that person had. "Copy the split" (Share, on a
  phone) gives it as words to send.
- **Add to my books** writes your share as an expense and, if you paid the whole
  bill, what each of the others owes you as a loan. Undo takes all of it back.
- **Kept on this device only**, under `opus.generated.split`: the open split and
  the last 20. They are not in the books, a backup or sync until added.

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
