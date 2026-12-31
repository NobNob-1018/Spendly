# On a phone

- **On a phone** the tab bar steps aside while you read down and comes back
  when you scroll up. A sideways swipe moves between Overview, Activity and
  Accounts; the page follows the finger, and the ends resist. The browser's own
  Back swipe is turned off here, or swiping right on Overview could leave the app.
- **Installable:** the root's `manifest.webmanifest` and icons (`icons/`, a
  rising line with no letter mark) let a phone add Spend Tracker to its home
  screen. It opens full screen. `spendly.html` itself has no service worker;
  the built `index.html` does, and works offline. Cards sit side by side only when each is at least 340px wide, and
  a narrow card tightens its buttons; only a 320px-wide phone wraps them.

- A window that opens never raises the keyboard; it comes when a field is
  tapped. (Desktop still puts the cursor in the amount.)
- Transactions leaves out the money in, money out and net tiles, so the
  entries start higher.
- **More** opens one panel above the bar with two rows of three: Budgets, Bill
  Calendar and Bill Splitter, then Loans & investments, Rates and, last,
  Settings. (Six separate bubbles had become too many.) The page you are on is
  filled in, and each page is one tap. Reports and Predictions are left to
  wider screens. The page behind dims and blurs. A tap or a swipe beside the
  panel stays on the menu and only closes it, without pressing what is behind;
  Esc and More close it too, and the bar itself keeps working. The panel grows
  from the button in a fifth of a second (Emil's guidance for something used
  often: quick, from where it was pressed), and with reduced motion it only
  fades.
- A tap beside the dues, the history or a note only closes it; what is behind is
  not pressed. (A panel beside an open form still lets the form be pressed.)
- In Settings a switch or a small button stays beside its words. A budget's
  limit shows the figure alone, as the line under the name says the week, month
  or year. In a window the main button takes the width that is left.
- A row that scrolls sideways fades only at an end that holds more. The page's
  name joins the bar on scroll only where there is no period beside it.
- **Loans & investments** shows each loan or item as one slim row instead of a
  card: who or what, one line about it (due or overdue and when it was lent;
  how long an item has been held; when it sold and the profit), the figure
  that matters with a small line under it, and a thin bar. Tapping a row opens
  it in place, one at a time: the card's own facts (plus the interest so far
  and the note) and its buttons, with a small pencil for Edit. Enter or Space
  opens a row from the keyboard. The two totals above are one compact row.
  Desktop keeps its cards. A loan paid off still folds out of its tab.
