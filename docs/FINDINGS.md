# Findings

Defects and inconsistencies found while building this suite (December 2026).
Each open defect has a test that wraps only the assertion showing it in `expectKnownBug('Б-…', …)`: the test passes
while the bug is there and fails with «looks fixed» once it is fixed — then make it a regular check and move the entry
to «Resolved» here and out of `src/data/known-issues.ts`.

## Open

- **Б-28 («Слово дня», production and stand) — Escape does not close the favourites, a sheet opened from them or
  the style sheet.** «Год с собой» closes its window with Escape; the tear-off calendar's dialogs ignore it (keyboard
  only). Found 8 Dec 2026 in the full interaction audit. Dasha, 8 Dec 2026 23:05: fix it before the release. Tests: "known issue: Escape closes …" in
  `slovo.stand.interactions.spec.ts`.
- **Б-33 («Слово дня», production and stand) — the date can shrink under its 10 px floor.** The fitting loop of
  Б-19 steps the font down by 2 % while it is above 10 px, so the last step lands at about 9.8 px (Neon, 25 January,
  320×568). Found 8 Dec 2026 while checking a CI failure on iPhone 15. Test: "known issue: the date is never smaller
  than 10 px" in `slovo.layout.spec.ts`.
- **Б-30 («Год с собой», production and stand) — the focus falls to <body> when the last answer is erased in
  another tab while the book is open.** The book closes as designed and gives the focus to «Открыть книгу», but that
  button is disabled by then (no answers left), so the focus lands nowhere. Keyboard only, rare. Found 8 Dec 2026
  while covering the Б-26 fix. Test: "known issue: the focus stays on the page when the last answer is erased in
  another tab" in `god.stand.a11y.spec.ts`. Dasha, 8 Dec 2026 23:06: fix it before the release.
- **Б-22 (production and stands' hub, Б-18/Б-20 follow-up) — the window counts in «Coming soon» are not glued.**
  «52 окна», «25 окон», «52 windows», «25 windows» keep a plain space after the number, so on a wide screen the
  English card reads «From January 2 · 52 ⏎ windows» (CI fonts: 1280 and 1440 px; local fonts: from about 1460 px).
  Found by CI on 8 Dec 2026, after the hub checks went regular. Filtered out of the general hub checks through
  `KNOWN_HANGING` in `src/data/known-issues.ts`; tests: "known issue: the window counts of «Coming soon» …" in
  `hub.progress.spec.ts` and `hub.stand.spec.ts` (they check the markup, so they flip on any machine).
- **Б-21 (stand, Б-20 follow-up) — «Год с собой»: a counter number is not glued to the next word.** The no-break-space
  script works inside one text node, so in «Windows opened: <b>0</b> of 365» the space after the counter stays
  breakable and «0 ⏎ of» breaks at 320 px in English. Test: `god.stand.typography.spec.ts` › "EN: the calendar page".
- **П-2 — «Итоги»: Tab leaves an open window or the book for the hidden page behind.** Not a blocker: only
  keyboard users notice, nothing is lost. Dasha's decision (8 Dec 2026): leave «Итоги» untouched now, come back in
  January–February 2027. Tests: "known issue: Tab stays inside …" in `itogi.window`.
## Observations (not defects, worth a decision)

- **«Слово дня» on a short screen:** the sheet follows the screen's height, so on iPhone 15 in Safari (393×659) it is
  only 176 px wide and long Neon dates («25 ЯНВАРЯ · ПОНЕДЕЛЬНИК») go to two lines, by the Б-19 rule. The old test
  assumed «360 px and wider: one line»; it now checks the rule itself (two lines only when one line can't fit at
  10 px) and one line on a tall 393×852 phone.

- **Language memory differs between calendars.** The hub, «Год с собой» and «Слово дня» share the
  `god-lang` choice; «Офлайн-субботы» keeps its own `subboty-lang`, so a language picked on the hub
  does not follow you there unless the link carries `?lang=`.
- **First-visit language differs.** «Слово дня» follows the browser language; «Год с собой» and
  «Офлайн-субботы» always start in Russian (a deliberate choice in their code).
- **Month progress bars** in «Год с собой» are 12 px tall — below the 24 px touch target — but the
  month tabs do the same job at full size, which satisfies WCAG 2.5.8's "equivalent" exception.

## Resolved

- **8 Dec 2026 — Б-31 and Б-32 on the stands (site fcc304e):** the «Слово дня» stand panel leaves room for the
  catch-up button and the hint (Paper and Neon, 1280×720 to 320×568; a mouse click works again, the catch-up steps
  click again); flight 01's placeholder surprise carries the note mark, so «Записка из прошлой субботы» is covered
  (`subboty.stand.note.spec.ts`: before take-off and in flight, gone after landing, RU / EN, no answer or a blank
  one, no mark, plain text, end to end). Site c376e81 (stand only): soft light scrollbars in the «Итоги» stand
  window with a mouse, checked through computed styles and style rules.
- **8 Dec 2026 — Б-26 on the stand (site f3a840a), production after the release:** when the open book of «Год с
  собой» is redrawn (another tab saves, 400 ms after a save here, a month chosen with the keyboard), the focus stays
  on the button of the same month; if that month is gone, on the chosen month. Tests in `god.stand.a11y.spec.ts`
  are regular checks now. Same commit, also covered: Б-23 (the letter card first, with a rocking envelope that
  opens on a letter day, `god.stand.letter-card.spec.ts`), Б-24 («Бортовой журнал · Рейс 01», logbook tests),
  Б-25 (hub progress as a heading and a list with «ждут ответа», `hub.stand.progress.spec.ts`); site 4b317a2 —
  Б-29 (the date panel of the «Слово дня» stand, `slovo.stand.panel.spec.ts`).
- **8 Dec 2026 — Б-18, Б-19 in production (site 590047f):** the hub keeps short words and numbers with their
  neighbours in every text (progress lines balanced); the date line of «Слово дня» keeps 12 px margins and wraps the
  weekday only on 320 px Neon. The hub wrapping test covers all texts now; the CI-only check of the 365 real sheets
  runs with the strict date rules.
- **8 Dec 2026 — Б-14, Б-15, Б-16, Б-17 (site e684836):** a half-typed baggage item survives a save in another tab;
  the copy button keeps its place, tick and focus (its class is now `ok`); the stands' strip keeps the language;
  the dialogs of «Год с собой» and «Слово дня» keep the focus inside (inert page, Tab and Shift+Tab wrap) and give
  it back to what opened them.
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
