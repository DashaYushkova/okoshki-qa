# Findings

Defects and inconsistencies found while building this suite (December 2026).
Each defect has a `test.fail()` test: it is an *expected failure* today and will show up as
"unexpectedly passed" once fixed — then remove it here and in `src/data/known-issues.ts`.

## Open

- **П-2 — «Итоги»: Tab leaves an open window or the book for the hidden page behind.** Not a blocker: only
  keyboard users notice, nothing is lost. Dasha's decision (8 Dec 2026): leave «Итоги» untouched now, come back in
  January–February 2027. Tests: "known issue: Tab stays inside …" in `itogi.window`.
- **Б-18 — hub progress lines wrap badly.** «с ⏎ ответами» on phones, «из ⏎ 31,» on a computer, «31 ⏎ windows» in
  English (Dasha reported it to the code chat, 8 Dec 2026). Test: `hub.progress` › "known issue: no word hangs at a
  line end". The same hanging short words appear in the other texts of the hub; whether to fix them everywhere is
  Dasha's call (П-3).
- **Б-19 — «Слово дня», Neon style: the date line is cut by the sheet edge on narrow phones.** On 320 px screens
  (iPhone SE 1st gen, Galaxy S9+) long weekdays lose their last letters («воскресенье», «понедельник»,
  "Wednesday"); on 360 px (Galaxy S24) two-digit days with «понедельник» / «воскресенье» too; up to ~393 px the
  line touches the edge. Paper and Glass fit. Test: `slovo.layout.spec.ts` › "neon, RU/EN: all 31 stand sheets fit"
  (expected to fail on those widths); the CI-only check of the 365 real sheets reports the same dates.

## Observations (not defects, worth a decision)

- **Language memory differs between calendars.** The hub, «Год с собой» and «Слово дня» share the
  `god-lang` choice; «Офлайн-субботы» keeps its own `subboty-lang`, so a language picked on the hub
  does not follow you there unless the link carries `?lang=`.
- **First-visit language differs.** «Слово дня» follows the browser language; «Год с собой» and
  «Офлайн-субботы» always start in Russian (a deliberate choice in their code).
- **Month progress bars** in «Год с собой» are 12 px tall — below the 24 px touch target — but the
  month tabs do the same job at full size, which satisfies WCAG 2.5.8's "equivalent" exception.

## Resolved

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
