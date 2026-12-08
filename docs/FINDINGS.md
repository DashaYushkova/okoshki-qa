# Findings

Defects and inconsistencies found while building this suite (December 2026).
Each defect has a `test.fail()` test: it is an *expected failure* today and will show up as
"unexpectedly passed" once fixed — then remove it here and in `src/data/known-issues.ts`.

| # | Where | Severity | Finding | Test |
|---|---|---|---|---|
| 10 | «Офлайн-субботы» | Medium (data loss) | Restoring a backup replaces the whole year without asking: flights logged after the backup was made are gone (a landed and logged flight turns into «ОТМЕНЁН»). «Год с собой» and «Итоги» merge a backup into what is there. | `subboty.stand.board.spec.ts` → *known issue: restoring an older backup does not wipe flights logged after it* |

## Observations (not defects, worth a decision)

- **A landed flight without a logbook entry counts as cancelled.** In «Офлайн-субботы» a flight is «ПРИБЫЛ»
  only once «Записать в журнал» is pressed. If the visitor took off and landed but did not fill in the logbook
  by Monday 4:00, the Board shows «ОТМЕНЁН» and its hours drop out of «Налёт без сети», although the
  offline time was real. Same for a flight that took off and never landed.
- **The PDF of «Итоги» has a Cyrillic file name** («… 2026.pdf»). In the test browsers (Chrome, Chromium on
  Linux) a blob download with a Cyrillic name is saved as `download`; worth one check by hand on a Mac and a
  phone. The backup already uses a Latin name (`itogi-2026-kopiya.json`).
- **Switch position differs.** Since 7 Dec 2026 «Год с собой» and «Итоги года» show Она / Он and RU / EN
  together on the left; «Офлайн-субботы» keeps the same pair at the right edge of its header. Tests follow
  each calendar as it is (left pair in `god.stand.i18n`/`itogi.i18n`, right edge in `subboty.stand.i18n`).
- **Language memory differs between calendars.** The hub, «Год с собой» and «Слово дня» share the
  `god-lang` choice; «Офлайн-субботы» keeps its own `subboty-lang`, so a language picked on the hub
  does not follow you there unless the link carries `?lang=`.
- **First-visit language differs.** «Слово дня» follows the browser language; «Год с собой» and
  «Офлайн-субботы» always start in Russian (a deliberate choice in their code).
- **Restoring a backup in «Офлайн-субботы»** switches to the tab that was open when the backup was saved.
  Backups are saved from the Board tab, so in practice you land back there and see the message.
- **Month progress bars** in «Год с собой» are 12 px tall — below the 24 px touch target — but the
  month tabs do the same job at full size, which satisfies WCAG 2.5.8's "equivalent" exception.

## Resolved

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
