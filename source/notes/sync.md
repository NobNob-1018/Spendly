# Sync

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
- **What syncs:** accounts, entries, loans, bills, categories, budgets and saved
  bill splits. Photos and files do not, and neither does a bill split that has
  not been saved: they stay on the device they were added on. Theme, density, currency and the chosen period stay with each device.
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
