# Rates and Predictions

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
- **Nor is Predictions.** Its three-month chart needs the width, so below
  820px there is no menu entry for it, a Predictions address opens Rates,
  and Bitcoin and Ether sit on Rates instead (see Rates). A tablet in
  landscape, or anything wider, has the page.

## Rates without a connection

The last figures fetched are kept on the device. With no connection nothing
is asked for: the page shows them and says "You are offline. These are the
last figures fetched, on Nov 18, 10:02 AM". Coming back online fetches fresh
ones by itself. The currency panel says when its rate is an old one.
