# Spendly: the working source

| File | What it is |
|---|---|
| `spendly.html` | The app, as it is worked on. Edit this one. |
| `build.js` | Makes the live `index.html` from it. |
| `audit.js`, `selftest.js`, `synctest.js`, `probe.js` | The checks. See the end of this file. |

The files are called Spendly. On screen the app is called **Spend Tracker**.

It keeps its books in the browser under `opus.generated.v1`, and syncs them as
`opus-generated-books.json`. **Never rename these**: they are where the records
already are, and a new name would open an empty app. The names are from when
this build was called Opus-Generated. It began as a copy of an earlier build,
Fabel-Generated ("the Fable copy" below), and on the very first run in a browser
it starts from that one's books, if there are any.

## Building the app

The repository's `index.html` is made from `spendly.html` by

    node source/build.js        (from the repository root)

which changes only what differs by place: the addresses of the manifest and
icons, and the service worker (`./sw.js`), so the app opens offline and updates
itself in the background. Work here, test here, then build. **Bump `VERSION` in `sw.js` on every build**, or phones keep
the old copy for one more open.

The build from before 18 November 2026 is in the repository's history, at commit
`307855e`: `backup/spendly-before-new-build-2026-11-18/`, with a `RESTORE.md`
saying how to put it back.

### Moving in from the earlier version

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
- Recurring entries are not a feature here. Their past entries come across;
  the toast says how many were set up, so they can be added by hand.
- A backup file from the earlier version, imported in Settings › Data, goes
  through the same translation.

## What is different from the Fable copy

- **Settings has six sections**, each with its own address: General,
  Categories, Budgets, Sync, Data and Keyboard (`#/settings/keyboard`, and so
  on).
- **Budgets are managed in Settings › Budgets.**
  - **Add budget** takes a name: pick a spending category, or type a new name
    and a category is made for it.
  - Each budget's limit can be changed in place; it is saved when you leave
    the field.
  - The pencil renames a budget, which renames its category too, or removes
    it. Removing it leaves the category.
  - The Budgets page only reads, and lists only categories that have a
    budget. Its tabs are Weekly, Monthly and Yearly, once there is more than
    one kind.
- **A budget starts over every week, month or year**, and what is not spent
  carries over to the next one.
  - Going over never carries: the next one starts with its full limit.
  - What is left adds up until it is spent. The page says "+₱1,590 carried
    over" under the category, and "To spend" is the limit plus that. On every
    budget bar the carried part is the hatched stretch at the end, starting
    where the limit itself ends; Overview shows the same.
  - It is worked out from the entries each time and never stored, so changing
    an old entry changes what it carried. A limit changed today does not
    rewrite periods that have closed.
  - Carrying over can be turned off for one budget, with its pencil. Budgets
    made before this existed count from December 2026. A week runs from Monday
    to Sunday.
- **Transactions are cut into days.**
  - Each day is its own card, with its name and total above it, so a line
    inside a card never means a new day.
  - Every entry has a mark tinted with its category (an initial), or an icon
    for transfers, loans and adjustments.
  - Money in, money out and net sit above the list.
  - **Sort and Select sit on the list's own header**, beside "Entries", right
    above the rows they act on.
  - Any sort other than by date shows one card, with each row dated.
- **Reports is not offered on a phone.** It is a page of wide charts and
  tables. Below 820px there is no link to it and no menu entry, and its
  address opens Overview.
- **Nor is Predictions.** Its three-month chart needs the width, so below
  820px there is no menu entry for it, a Predictions address opens Rates,
  and Bitcoin and Ether sit on Rates instead (see Rates). A tablet in
  landscape, or anything wider, has the page.
- **Settings › Appearance:** accent colour (seven, each checked for AA in both
  themes), a background (seven scenes, picked from picture tiles), card opacity (frosted glass
  below 100%), card edges, corners, text size (zooms the whole interface) and
  spacing. These stay on the device; sync does not carry them.
- **Settings › Accessibility:**
  - Higher contrast text, stronger borders, full-strength cents and striped
    rows.
  - A bold focus ring, labeled icon buttons, underlined links and larger
    targets.
  - Motion (Follow device, Reduce, Full).
- **Hide amounts** is the eye right beside the net worth figure in the
  sidebar. A phone has no sidebar, so there it sits beside the figure on
  Overview. It is also in the command palette.
  - On the page a hidden figure is blurred to its own shape and colour. Its
    strokes are thickened first, so it reads as a soft, solid figure rather
    than a washed-out smudge, and the blur grows with the type, so a heading
    and a row hide equally well.
  - A soft circle around the pointer stays sharp, so only what is under it can
    be read. On a phone a touch opens the circle where the finger is, and it
    closes a moment after the finger lifts. Tabbing into a card shows that
    card. Nothing is shown while the pointer or finger is on the eye.
  - The net worth in the sidebar, beside the eye, is a row of dots instead,
    exactly as wide as the figure. Pointing at it shows it.
  - Charts keep their shape and lose their scale; the scale shows under the
    circle. Budget limits show as discs.
  - How the circle works: the stylesheet blurs every figure. The few nearest
    the pointer borrow one of twelve SVG filters that blur the same way outside
    the circle and leave the inside sharp. A figure gets a filter only once the
    circle reaches it, so the switch never shows. It works on frosted (Glass)
    cards too, which a `backdrop-filter` lens did not.
- **Reports:** a run of months with no activity is one row ("Dec 2025 – May
  2026 · No activity in these 6 months"). Cash flow charts skip empty months
  at the start.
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
  - **Entries** opens the loan's entries in a sheet over the page, grown from
    the card. Each entry names its account ("Repayment in · today · into Main
    checking"). From the sheet you can log a payment or edit the loan.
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
- **Transactions › entries per page:** 10, 20, 25, 50 or all, chosen in the
  list's header beside the sort ("50 per page"). The choice is kept on this
  device. A size saved before these choices (100 or 200) reads as 50.
- **Finish:**
  - **Counting figures:** net worth, account balances and loan figures count
    to their new value after a change you make, never on page load.
  - **Chart draw-in:** the net-worth line draws itself once each time
    Overview is opened.
  - **Account sheets:** on a desktop, an account card opens into its sheet
    and closes back into the card. Animations always end on a timer as well,
    so a sheet can never be left half-open.
  - **Phone sheets:** they follow your finger down from the top edge, and go
    if pulled far enough or flicked. Otherwise they spring back, and pulling
    up is resisted.
  - **Grain:** a faint grain sits over every background except Plain.
  - **Figures:** big figures use equal-width digits and tighter tracking.
    Headings are balanced.
  - **Moving between pages:** a page arrives from the direction you moved.
    Going down the sidebar it comes up from below, going up it comes down,
    and a Settings section slides in from the side its tab is on.
  - **The sidebar:** a highlight follows the pointer between items, and the
    blue pill glides from the page you left to the one you opened. Pages under
    another slide out from beneath it and back, and the rows below make room at
    the same pace. The rows are made once and only moved, so a page being drawn
    or a quick second press does not make them jump.
  - **Unfolding:** sections that open (settled loans, the Select bar) unfold
    from their top edge.
  - **Backgrounds** are picked from small picture tiles. Each is its own
    scene, and each has a light and a dark version:
    - **Plain:** the page colour alone.
    - **Glass:** a soft colour wallpaper, with every card, the sidebar and
      the sheets as frosted glass with a lit edge (Apple-style).
    - **Glow:** your accent colour breathing over a fine dot grid.
    - **Aurora:** the northern lights over a ridge and a line of pines. Two
      curtains of fine rays, bright green at the lower edge and violet as
      they rise, sway and brighten at different speeds.
    - **Ocean:** just under the surface. A few broad shafts of light drift
      down from above and the surface glints overhead. Nothing else.
    - **Dusk:** a sunset; a warm sun low on the horizon and a violet sky
      darkening above it.
    - **Galaxy:** a spiral galaxy seen at a slant, like Andromeda: a warm
      core, two arms with dust lanes, a deep starfield, and three falling
      stars on their own timings.

    Aurora, Ocean and Galaxy are painted on canvases once for the screen and
    theme, from fixed seeds, so they look the same on every visit. They are
    repainted only when the window size changes a lot. Their tiles in
    Settings are small paintings of them. Text that sits straight on a dark
    scene has a soft shadow, and the see-through pill controls get a frosted
    fill, so a bright patch of sky never hides them. On a desktop the layers
    lean slightly toward the pointer, nearer layers more. Changing theme,
    accent or background cross-fades.
  - **Segmented controls:** the highlight slides between choices.
  - **Saving:** the Save button becomes a green check for a moment. A new
    entry lands in the list lit up; a deleted one folds away.
  - **Bars:** budget and loan bars grow to their new width after a change,
    and from nothing the first time a page shows them.
  - **On a phone:**
    - Swipe an entry left to delete it (undo is in the toast), or right to
      open it.
    - Pull down from the top of a page to sync. With sync off, it says so.
  - Reduce motion turns all of this off and holds the background still.
- **Installable:** the root's `manifest.webmanifest` and icons (`icon-v2*`, a
  rising line with no letter mark) let a phone add Spend Tracker to its home
  screen. It opens full screen. `spendly.html` itself has no service worker;
  the built `index.html` does, and works offline. Cards sit side by side only when each is at least 340px wide, and
  a narrow card tightens its buttons; only a 320px-wide phone wraps them.
  - Mark as paid records the rest as one repayment today, into (or out of)
    the loan's account, and can be undone.
  - Notes is free text, and line breaks are kept.
- **Accounts:** each card has Transactions, Transfer and Reconcile (Update
  value for an investment). The buttons wrap rather than run past the card's
  edge.
  - **Transactions opens a sheet over the Accounts page** with that account's
    entries, newest first, and in and out this month.
  - From the sheet you can open an entry, add a new one, or go to the full
    Transactions page if you choose.
- **Sync between devices**, opt-in, in Settings › Sync. See below.

## Getting around

- **The pages, in order:** Overview, Accounts, Transactions, Loans & investments
  (Rates, Predictions), Budgets (Bill Calendar, Bill Splitter), Reports, then Settings, set apart by a hairline. Those in brackets sit
  under the page before them: set in a little, and shown only while you are on
  that page or on one of them. A small arrow says they are there. Pressing the
  page again while you are on it folds them away. A phone's tab
  bar follows the same order (Overview, Accounts, +, Activity), and so does
  its sideways swipe.
- **Rates** shows what the peso is worth in other money. Bitcoin and Ether
  are always in its converter. On a wider screen their prices, moves and
  forecasts are on Predictions.
  - **On a phone** Bitcoin and Ether also have a card each here, as before
    Predictions existed: the price in pesos, the dollar price, the change
    over 24 hours, and a line of the last 7 days (CoinGecko, fetched only on
    a phone).
  - **Converter:** starts at one US dollar on the left with what it is in
    pesos on the right. Type on either side, in any followed currency, Bitcoin
    or Ether. The arrow between them swaps the sides, figures and all; leaving
    Rates puts it back as it starts.
  - **Currencies:** each shows what one unit costs in pesos ("1 USD =
    ₱63.68", or per 100 for small units such as the yen), with its change
    and line over 30 days.
    - Ten are followed to begin with, the Gulf ones among them. Any of the 166
      can be added, and any let go.
    - The Gulf currencies are pegged to the dollar, so their line follows the
      dollar's at the fixed rate.
  - **Sources:**
    - Today's rates: ExchangeRate-API's open feed, once a day.
    - The last 30 days: the European Central Bank, via Frankfurter.
    - Bitcoin and Ether in the converter: CoinGecko, every two minutes
      while the page is open, with Coinbase standing in if CoinGecko cannot
      answer.
  - **Privacy:** these are fetched only while Rates is open, and nothing
    about you or your books is sent. The last figures are kept on the device
    (`opus.generated.rates`), so the page works offline and says how old
    they are.
- **Predictions** has a tab each for Bitcoin and Ether (`#/predictions/bitcoin`,
  `#/predictions/ether`; keys G P).
  - **Everything is in US dollars.** The price in your own currency sits
    small beside the dollar price. Below it is how far the price has moved
    over 1 hour, 24 hours, 7, 14 and 30 days and a year, each marked ▲ or ▼.
  - **The predicted candles** (passes 38 and 39) go on from the price now for
    six months, in amber (`--pv`: #B54708 light, #DB8420 dark), rising ones hollow
    and falling ones solid like the real ones. They are two real stretches of
    that coin's past, three months each, one after the other, day by day with
    their own highs and lows, scaled to today's swings. How big the rises and falls are is forecast; the days they come on,
    and whether the price ends higher or lower, are not, and the line under the
    chart says so.
  - **The chart** shows the last 90 days, then the next 6 months; a switch
    above it shows only the next **3 months**, closer up: the same forecast, its
    first half. It opens on 6 months each time.
    Rising candles are hollow teal and falling ones solid red, so they
    differ by shape as well as colour. Where a day would be too thin to see,
    one candle covers 2 or 3 days (the legend says so). Right of Today is a
    shaded Forecast area with two indigo ranges starting from the price now:
    50% (darker) inside 80%. Prices are on the right; the end tags give
    the 80% range. Hovering a candle shows its open, high, low, close and
    change; hovering a day ahead shows its predicted close, low and high, both
    ranges and the chance of being within 10% of now. Below the chart are the
    method, the days it replays, and a table
    for 1 week, 1, 3 and 6 months: the 80% range, the 50% range and the chance
    of being within 10% of now. If neither exchange answers, the last year from
    CoinGecko is drawn as a line of closes instead, and the page says so.
  - **Accuracy beside the chart:** a chip ("Off by 30% on average since 2014",
    for the length shown)
    and a "How it works" link both open a window over the page, "How it
    predicts, and how often it has been right", holding the method, the tested
    record and the live record. It scrolls on its own, closes with its X,
    Escape or Back, and follows a new forecast if one comes in while it is
    open.
  - **How it predicts** (volatility-scaled historical simulation; the window
    explains each step in plain words):
    - Swings: the standard deviation of daily moves over 90 days and over 365,
      blended by their geometric mean.
    - Every third day of the last four years is a start (485). Pass 40 tried
      the whole history instead, built and tested but never pushed: every year
      alike made Bitcoin's ranges too wide since 2024 (4% worse), recent years
      counting more scored the same (Bitcoin 100.2, Ether 100.0, four years
      being 100). Eight other ways to read today's swings (30, 60 or 90 days,
      a fading average, a year alone) were no better either. What the
      price did from each, times today's swings over the swings of its time, is
      one way things could go from here.

    - The ranges are the distance 8 in 10 (and 5 in 10) of the moves stayed
      inside, up or down alike, around the price now. They never narrow.
    - The predicted candles are picked from the past stretches of 91 days, one
      from every third day of the last four years. Each has its own overall drift
      taken out first. Kept are those whose swing from lowest to highest is a
      usual one (between the 40th and 60th percentile of all of them); of those,
      the ones outside the 80% range on the fewest days; and of those, the one
      that runs closest to all the stretches. The next best that shares no day
      with it follows, for months four to six. They are picked again after
      every daily close and drawn from the price now, so each stretch ends about
      where the price is. (Until pass 41 a pick stood for a week; over the next
      month that was further off: Bitcoin 11.7% against 11.1%, Ether 14.1%
      against 13.8%, over every third day.) Highs and lows need daily candles for
      four years, so 1,600 are kept on the device (about 60 KB a coin).
    - The closes are in US dollars: about 3,000 from Binance's public market
      data (Coinbase when Binance cannot be reached), and the years before from
      Bitstamp for Bitcoin (daily from 1 September 2011; Coinbase from July 2015
      if Bitstamp fails) and Coinbase for Ether (from May 2016; Bitstamp if that
      fails). The older ones are fetched once, in memory, kept on the device as
      `deep[id] = {src, from, c}`, and brought to the exchange's level where the
      two meet.
    - It runs in a background worker, once a day when a new close comes in, and
      is kept on the device under a key starting `v10:`. A forecast kept from an
      older method is not shown.
  - **Why they replay the past, and do not say which way.** Three things were
    tried before. Pass 35 drew the average of the most similar past moments, and
    pass 37 a quarter of the recent trend: an average is smooth, so both looked
    like a straight line. Tested from 30 June 2026, pass 35's path stayed at
    $57–62k while the price went to $86.6k and back. A search of 663 recipes
    (trends, averages, cycles, look-alikes) found some that matched January to
    June 2026 well (8.3% off, against 21.2% for no change) but missed July to
    December by more than no change did, and none beat it in all four periods.
    Regressions, boosted trees and a small neural network, with 33 market,
    on-chain and futures signals, did no better up to a month.
    A path that moves like a real price has to miss by a little more than a flat
    line does. Off by, on average over three months, Bitcoin since 2014 / Ether
    since 2019 (every second week):
    no change 18.4 / 21.4%; the typical stretch with a usual swing 21.8 / 25.2%,
    with its drift out about the same but far closer at the end (28 / 32% off
    after three months, against 48 / 57%); the most similar stretch 38.0 / 33.8%;
    the latest three months 30.8 / 33.7%; any past stretch 42.3 / 32.0%.
    For six months, two stretches of three were 29.6 / 33.9% off, against 34.3 /
    39.1% for a single stretch of six and 26.7 / 30.2% for a flat line. Do not
    swap in another pick, or a direction, without a test over every period.
  - **Signals:** trend (price against its 50- and 200-day averages), RSI
    over 14 days, swings over the last 30 days against the last four years, and
    the distance from the 1-year high, with a plain "What this suggests" list:
    the trend, the 80% range to allow for in three months, how far the predicted
    candles swing, and that direction is not forecast. They are mechanical readings, not financial
    advice, and the page says so.
  - **How often it has been right**, two ways:
    - Tested on every week since there was history enough, each forecast made
      only from what was known that day: how far off the predicted candles were,
      beside a flat line, and how often the ranges held.
    - A live record on this device: each day's forecast is kept and checked when
      its day comes. Records from older methods stay on disk, unread.
    When built (closes to 21 December 2026):

    | | Bitcoin (642 weeks since 2014) | Ether (396 weeks since 2019) |
    |---|---|---|
    | Predicted candles off by, over 3 months | 21.6% (last two years 13.6%) | 25.6% (24.5%) |
    | over 6 months | 29.6% (18.4%) | 33.6% (33.4%) |
    | after 1 week / 1 / 3 / 6 months | 8 / 18 / 28 / 42% | 9 / 23 / 32 / 45% |
    | A flat line, over 3 and 6 months | 18.4 and 26.7% | 21.8 and 30.2% |
    | Their swing against what came | 0.94 and 0.79 times | 0.94 and 0.76 times |
    | 80% range, 1 week / 1 / 3 / 6 months | 78 / 79 / 82 / 84% | 79 / 79 / 80 / 81% |
    | 50% range | 47 / 48 / 49 / 53% | 51 / 53 / 51 / 58% |

    Bitcoin's three months by period: 13.9% in 2024 and 2025, 15.3% in January
    to June 2026, 14.7% in July to September 2026.

    One date, asked for: made at the close of 31 December 2025 from 2022 to 2025
    alone, Bitcoin's candles stayed between $78.8k and $103.2k while the price
    fell from $87.6k to $58.6k: off by 27.6% on average over January to June (a
    flat line 21.3%), within 10% on 31 of 181 days, but inside the 80% range on
    150 of them. Ether: 52.1% (39.8%), and 159 of 181.
  - **Privacy and offline:** the figures and forecasts are kept on the device
    (`opus.generated.predict`). Nothing about you is sent. Offline, the last
    ones stay and say so.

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
- **One way to close a window.** A window with Cancel at its foot has no X at
  its head. One without a Cancel keeps its X: the account and loan sheets,
  the keys, the money log.
- **Where an account is kept:** Maya Bank, Maya Wallet, GoTyme, GCash,
  MariBank, BPI, Security Bank or Cash. It replaces the old Type.
  - Each place is also a kind of account (bank, wallet or cash), so icons,
    interest and Reconcile carry on.
  - The Accounts summary splits the balance by place.
  - An account made before places existed keeps its kind ("Bank, as before")
    until a place is chosen for it, so nothing is rewritten on its own.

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
- **Active filters** are pinned above the list as chips, each removable,
  with "21 of 27" beside them and one **Clear all**.
- **Day headings stay at the top** while that day's entries pass under them,
  and take a frosted backing only while they are held there.
- **Month rail.** A long list gets a thin rail at its right edge marked with
  its months. Drag it to move through the list; the month is shown as you go.
- **Palette.** With nothing typed it starts with recent entries and places.
  It finds entries by payee, note, category or account, and by amount: `500`
  is about 500, `>500` is over it, `<100` is under it, `=1234.50` is exact.
  Actions show their keys.
- **On a phone** the tab bar steps aside while you read down and comes back
  when you scroll up. A sideways swipe moves between Overview, Activity and
  Accounts; the page follows the finger, and the ends resist.
- **Keys.** `[` and `]` for an earlier or later period, Shift + ← → for pages
  of entries, `.` to hide amounts, `H` for recent changes, `?` for every key.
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
    Erase keeps the bill splits with its copy, so Undo brings them back too.
    A split begun in between is kept, under Earlier splits.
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
- **Peek.** With amounts hidden, holding Alt shows every figure, and holding
  Shift widens the circle. On a phone, holding the eye shows every figure
  until it is let go.

## Motion that explains a change

- **An entry grows out of its row** and, closed without saving, goes back
  into it. Desktop only; a phone keeps its sheets.
- **Lists reflow.** After a sort or filter, rows that stay glide to their new
  place, new ones rise in with a slight stagger, and those that left fade
  where they were. Next and Previous bring the page in from that side.
- **Toasts stack**, the newest in front. Pointing at them fans them out and
  holds their timers; each can be swiped away. Undo shows how long is left.
- **A new period** moves the net-worth line and the spending bar from the old
  values to the new, and the figures cross-fade.
- **Hiding amounts** sweeps across the page from the left, and the eye draws
  itself.
- **The palette** grows down from where it sits; the list of changes grows
  from its button.
- **A limit crossed by your own change** pulses once in its new colour, and
  going over a limit also says so.
- **Pull to sync** ends with a check, and the "Synced" time rolls over.
- **Sparklines** show a hairline and a dot on the day under the pointer.
- **The large title** goes up into the bar in step with the scroll.
- **A loan paid off** folds out of its tab, the other cards close the gap,
  and the tab counts roll over.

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
  timer, when the app comes back into view, and said in a toast), never inside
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

## Bill Calendar

In the sidebar under Budgets, once Budgets is opened (`#/budgets/bills`; the old `#/bills`
opens it too), G then I from the keyboard. A bill or a subscription is added once: what it costs, how often, when it is
next due, and the account it comes out of.

- On its due date it is added as an expense and comes off that account, once.
  If the app is closed that day, it is added with the right date when the app
  is next opened. This keeps the books; it does not pay the bill.
- **It is set up there first**: with no bills yet, the page is one card that
  adds the first.
- **The calendar** shows a month in weeks from Monday. A bill paid is ticked on
  the day it came off; one still to come is in its category's colour. Pressing
  a day lists what is on it, or offers to add a bill for that day. On a phone
  the days hold dots and ticks instead of names.
- **Your bills**, under it, lists each one soonest first; pressing one changes
  or stops it. Above are what is still due, what was paid this month, and what
  the bills cost in a month on average.
- A bill its account cannot cover says "Not enough in BPI for this" before it
  is due.
- Changing a bill changes the ones to come. Those already added stay.
- It is the same rule as Repeat on an entry, so an expense set to repeat is
  listed here too, and an account or category a bill uses cannot be deleted.

## Bill Splitter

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

## Money that would go below zero

An account can go below zero (the earlier version stopped it at zero and
dropped the rest, losing it), but never silently. Every form that takes money
out of an account says, as it is typed, "This takes BPI to −₱1,200.00, below
zero. It can still be saved." The toast after saving says "BPI is now
−₱1,200.00".

## Bringing in a backup over books already here

Importing asks: **Merge** (the default) or **Replace**. Merging follows the
rules sync uses: a record in both keeps whichever was changed last, one deleted
on either side stays deleted, and nothing here goes unless the file says it was
deleted. Two categories with the same name become one. Sample figures are only
ever replaced. Either way it can be undone straight after.

## Filing a new payee

A payee used before keeps whatever it was filed under last time, so a
correction is remembered. One never used before is filed by its words: one of
your own category names first, then a list of common ones ("Grab" under
Transport, "Meralco" under Utilities, "Jollibee" under Dining). A category
picked by hand is never changed.

## Archiving, and what net worth counts

- A **settled loan** or a **sold item** can be archived from its card. It
  leaves its tab and the tab's count, and nothing about its money changes
  (what sales made still counts it). "Show N archived" lists them, each with
  Restore. Delete still takes the money back, as before.
- **Settings › Data › Unsold items in net worth** (on by default). Off, net
  worth leaves out what unsold items cost, as money that cannot be spent yet.
  It is a choice for this device.

## Rates without a connection

The last figures fetched are kept on the device. With no connection nothing
is asked for: the page shows them and says "You are offline. These are the
last figures fetched, on Nov 18, 10:02 AM". Coming back online fetches fresh
ones by itself. The currency panel says when its rate is an old one.

## On a phone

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

## Sync

The books go to one place only: a **private gist on your own GitHub
account**. No other server is involved, and nothing leaves the device until
a token is pasted in.

1. Make a token at GitHub › Settings › Developer settings › Tokens (classic)
   with **only the `gist` scope**. A token that can do more is refused, and
   the refusal says what else it can reach. A fine-grained token with only
   Gists access also works.
2. Paste it in Settings › Sync on each device.

The first device creates the gist. Later devices find it rather than making a
second one.

- **The token stays on the device** under its own key
  (`opus.generated.sync`). It is not part of the books, so it is never in a
  backup, an export, or the gist. Disconnect removes it.
- **What syncs:** accounts, entries, loans, bills, categories and budgets.
  Photos and files do not, and neither do bill splits: they stay on the
  device they were added on. Theme, density, currency and the chosen period stay with each device.
- **The merge rule:** an entry changed on two devices keeps the later change.
  One deleted on either device stays deleted, unless it was changed again
  after the deletion. Limits follow the same rule.
- **It runs itself:** shortly after each change, when the window comes back,
  when the connection returns, and every five minutes while the page is in
  view. Settings › Sync has a Sync now button. The line under net worth in
  the sidebar says when it last synced.
- **Sample figures and real books are never mixed.** Connecting with sample
  data to a gist that holds real books is refused, and the reverse too.
  Loading sample data or erasing switches sync off on that device first.

## Testing

All four run in the page's console. They leave no files and no settings
behind. Run them in a window of real size: a hidden or collapsed preview can
report a width of 0, and the tests then quietly run the phone layout.

    await eval(await fetch("audit.js", { cache: "reload" }).then(r => r.text()))
    await eval(await fetch("selftest.js", { cache: "reload" }).then(r => r.text()))
    await eval(await fetch("synctest.js", { cache: "reload" }).then(r => r.text()))
    await eval(await fetch("probe.js", { cache: "reload" }).then(r => r.text()))

From the main program at the repository root, fetch them as
`source/audit.js` and so on. The root page registers the
service worker on localhost too, and it hands back its stored copy of any
file it has seen, whatever the fetch asks for: after changing a test,
unregister the worker and clear its caches, or the old test runs.

- **`audit.js`** — 317 checks, the same on a phone and a desktop. It drives
  the real forms, buttons and keys for each kind of entry (expense, income,
  transfer), loans both ways (payments, editing a payment, editing the loan,
  Mark as paid, deleting a payment, a loan, and a loan's first entry), items
  (buying, a cost, the sale with fees, editing and deleting the sale, editing
  what was paid, deleting the item by its first entry and by its own form,
  an item with no account), a new
  account with a tiered rate, reconcile and Update value, archive and
  delete, every way of undoing, budgets (what carries over each week, month and year),
  bills on their due date and on the calendar, splitting one purchase, photos and files, the bill splitter from typing a bill in to
  adding it to the books, categories, export, hiding amounts.
  After each step it checks every account, what is owed either way and net
  worth against its own arithmetic from storage, never against the screen
  it is checking. Interest is worked out day by day there too, one entry a
  day: the tiered rate, 20% tax off each day, each day earning on the days
  before it, and books from before (one entry a month) turning into days
  without counting anything twice. It runs on
  sample data only and refuses while sync is connected. The export is caught
  and read rather than downloaded, the network is shut off, and the books,
  the line of changes, alerts, rates, predictions, bill splits and the file store are put back exactly. It takes two
  to three minutes, and gives the same answer in a tab behind another.
- **`selftest.js`** — 220 checks on a desktop and 189 on a phone (the phone runs its own in place of the sidebar ones and Predictions,
  which has no sidebar and no floating New), including addresses, Back, redo, the palette's
  amount search and the keys. One of them works out this month's interest, day by day, by its own arithmetic. The bill splitter's shares are
  worked out the long way for 1,500 made-up bills, and six receipts' texts are read. It puts back any preference it changes. It undoes what it did, and
  refuses to run while sync is connected. On a phone it checks the coin
  cards on Rates and that a Predictions address opens Rates. Its Predictions part runs on
  made-up prices (nothing is sent; Bitcoin also gets 1,500 older made-up days
  served the way Bitstamp serves them). It works out the one-month range by its
  own arithmetic, picks the two predicted stretches again from all of them, and checks
  their prices day by day, the switch between 3 and 6 months, that they rise and fall by a usual amount with several
  turns, where they sit, their colours, the table, the method, the live record
  (one forecast seeded 41 days back, and one of the older method that must not
  be counted), and both CoinGecko fallbacks. A forecast from a history cut off at
  a day must match the one worked out for that day, so nothing later can have
  leaked in. On series whose answer is known: on a random walk the ranges hold
  about as often as they say and the candles swing about as much as it does, a
  price that hardly moves gets small swings, and one that jumps every day large
  ones.
- Each gate can run at the same time as the others in a tab of its own, at its
  own address (`a.localhost:8899`, `b.localhost:8899`, …), so their storage is
  apart. Load the sample data there first (Settings › Data).
- **`synctest.js`** — 19 checks against a stand-in for GitHub that answers
  from memory. Nothing is sent to the real GitHub and no real token is used.
  It puts the books, the sync settings and `fetch` back afterwards.
- **`probe.js`** — read-only. It walks every page and every Settings section
  in both themes, and reports anything wider than the screen, text cut off
  inside its own box (screen-reader-only text is clipped on purpose and
  skipped), or anything below AA contrast (disabled controls are exempt, as
  WCAG 1.4.3 allows).
