# Hiding amounts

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
- **Peek.** With amounts hidden, holding Alt shows every figure, and holding
  Shift widens the circle. On a phone, holding the eye shows every figure
  until it is let go.
