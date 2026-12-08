# Findings

Defects and inconsistencies found while building this suite (December 2026).
Each defect has a `test.fail()` test: it is an *expected failure* today and will show up as
"unexpectedly passed" once fixed — then remove it here and in `src/data/known-issues.ts`.

## Open

- **Б-17 / П-2 — dialogs let the keyboard focus out (all three calendars with dialogs).** The windows and the
  book of «Год с собой» and «Итоги», and the favourites sheet of «Слово дня», are marked as modal dialogs, but
  Tab walks on from their last control to the page behind the backdrop (switches, links, doors, the stand panel),
  where the focus is hidden (WCAG 2.4.3, 2.4.11). «Офлайн-субботы» keeps the focus in (fixed 8 Dec 2026).
  For «Итоги» the author decides when (its a11y work was planned for January 2027): П-2. Tests: "known issue:
  Tab stays inside …" in `god.stand.a11y`, `slovo.stand.quality` and `itogi.window`.
- **Б-15 — «Слово дня»: the copy button vanishes for two seconds after copying.** The button gets the class
  `done` for its tick, and `.done` is also the old end-of-year overlay rule (`display:none; position:absolute`),
  so instead of a tick the button disappears, the heart shifts, and a keyboard user loses the focus to the
  page: the next Space tears the sheet. The copying itself and the message work. Tests:
  `slovo.stand.copy.spec.ts` › "known issue: the tick stays visible…" and "known issue: the button keeps the
  keyboard focus…".
- **Б-16 (stand only) — the English strip of the stands' hub opens the stands in Russian.** Its links carry no
  `?lang=en` (the cards do). Test: `hub.stand.spec.ts` › "known issue (stand): the English strip keeps the language…".
- **Б-14 — «Офлайн-субботы»: a half-typed baggage item is wiped when the calendar saves in another tab.**
  The calendar is open in two tabs; in one of them the Baggage field holds a few letters. Any save in the other
  tab (a take-off, a logbook answer, a checked-in item) redraws this tab: the field is emptied and loses the
  focus, so Enter adds nothing. The logbook keeps its text in the same situation (fixed 8 Dec 2026), and so do
  the answers of «Год с собой». Test: `subboty.stand.storage.spec.ts` › "known issue: a half-typed baggage
  item is kept when the other tab saves". It also made the two-tab tests flaky in CI; they now wait for
  the other tab's saves before typing.

## Observations (not defects, worth a decision)

- **Language memory differs between calendars.** The hub, «Год с собой» and «Слово дня» share the
  `god-lang` choice; «Офлайн-субботы» keeps its own `subboty-lang`, so a language picked on the hub
  does not follow you there unless the link carries `?lang=`.
- **First-visit language differs.** «Слово дня» follows the browser language; «Год с собой» and
  «Офлайн-субботы» always start in Russian (a deliberate choice in their code).
- **Month progress bars** in «Год с собой» are 12 px tall — below the 24 px touch target — but the
  month tabs do the same job at full size, which satisfies WCAG 2.5.8's "equivalent" exception.

## Resolved

- **8 Dec 2026 — Б-13 (stand only, site 743e1ad):** a day set in the «Год с собой» stand panel now passes
  midnight: leaving or reloading the page writes the stand time back to `test:god-stand-day` (with seconds).
- **8 Dec 2026 — bug report no. 3:** restoring a backup in «Офлайн-субботы» now merges it into what is there
  (per flight the entry changed last wins; baggage joined by id; this device keeps its own tab and settings)
  instead of replacing the year. The «Итоги» PDF is saved as `itogi-2026-book.pdf` in both languages (test
  browsers saved the Cyrillic name as `download`). A landed flight now counts as «ПРИБЫЛ» with its hours and
  boarding pass even if its logbook stays empty; a flight that never landed stays «ОТМЕНЁН».

- **8 Dec 2026 — the whole bug report no. 2 was fixed the same day:** baggage check-in from the moment a flight
  opens; the language switch now updates `?lang` (hub, «Слово дня», «Офлайн-субботы», «Итоги»); the guide and
  the flight card trap focus, make the page inert, close with Escape and give focus back; the envelope's name
  includes «Рейс 01»; the pass stack no longer covers the stand panel; the stand's «Суббота →» walks every
  boarding day; two open tabs merge their changes and show each other's at once; `?lang=en` survives a browser
  that can't save; «Офлайн-субботы» and «Слово дня» warn when saving fails (`#nosave`); ‹ › skip windows that
  are still locked. Their tests are regular checks now.

- **7 Dec 2026 — the whole first bug report was fixed the same day:** logbook text lost on reload
  («Офлайн-субботы»; now saved while typing and on `pagehide`/`visibilitychange`), red buttons, grey captions
  and the «Как это работает» link below 4.5:1 contrast, the boarding-pass stack and «Год с собой» buttons
  (RU/EN, month tabs, day doors) named differently from what they show, «Итоги года» door names (planned for
  January, fixed early), «Слово дня» hint wider than small phones (EN button off-screen at 320 px) and its
  missing `og:url`/image tags, and the hub heading overflowing 320 px screens. Their tests are regular
  checks now.

- **7 Dec 2026 — "no analytics" vs. Cloudflare Web Analytics.** Production pages load Cloudflare's
  cookieless visit counter (`static.cloudflareinsights.com`, `POST /cdn-cgi/rum`) while the privacy notes
  said there was no analytics. The counter stays; the hub and «Год с собой» now say that visits are
  counted anonymously by Cloudflare Web Analytics. Tests now check the wording and that nothing else
  tracks visitors.

- **7 Dec 2026 — «Итоги года» moved next to the other calendars.** The hub read «Итоги» progress from
  okoshki.space storage while the calendar lived on dashayushkova.github.io, so the hub picture never
  showed opened windows. The calendar now has a copy at okoshki.space/itogi/ and the hub links there.
  Its service worker was changed to clear only `itogi-` caches: the original cleared every cache, which on
  the shared okoshki.space storage would have wiped the other calendars' offline copies.

## Verified and fine

Service workers clean only their own caches (a past bug where one calendar's update wiped another's
offline copy stays fixed — covered by a test); every scrambled question, phrase and weekly surprise
decodes in both languages; every precached file and manifest icon exists at its declared size; IBANs
pass the mod-97 checksum and the TRON address is well-formed; no page sends data anywhere or sets cookies.
