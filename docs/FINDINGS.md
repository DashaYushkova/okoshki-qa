# Findings

Defects and inconsistencies found while building this suite (December 2026).
Each defect has a `test.fail()` test: it is an *expected failure* today and will show up as
"unexpectedly passed" once fixed — then remove it here and in `src/data/known-issues.ts`.

| # | Where | Severity | Finding | Test |
|---|---|---|---|---|
| 1 | «Офлайн-субботы» | Medium (functional) | The Baggage tab switches to check-in mode only on Saturday from 4:00 (`bagTab()`), a leftover of the old 4:00 boarding. While a flight is already open — on Friday 1 January (the first flight boards early) and on any Saturday 0:00–4:00 — it shows the Sunday «Выдача багажа» screen, so items can be ticked as received before the flight has even landed. | `subboty.stand.baggage.spec.ts` → *known issue: on Friday 1 January… / on Saturday at 1:00…* |
| 2 | Hub, «Слово дня», «Офлайн-субботы», «Итоги года» | Low (i18n) | Switching the language on a page opened as `?lang=en` leaves `?lang=en` in the address, so a reload (or pull-to-refresh) brings English back. «Год с собой» updates the address and keeps the choice. | `*.i18n.spec.ts` → *known issue: a language picked on the page survives a reload…* |
| 3 | «Офлайн-субботы» | Low (a11y) | The «Как это работает» guide is `aria-modal` but keeps no focus inside: Tab moves to the covered page, and Escape no longer closes the guide once focus has left it (WCAG 2.4.3). | `subboty.stand.guide.spec.ts` → *known issue: Tab stays inside the guide…* |
| 4 | «Офлайн-субботы» | Low (a11y) | After the guide closes, focus falls back to `<body>` instead of the button that opened it. | `subboty.stand.guide.spec.ts` → *known issue: closing the guide returns focus…* |
| 5 | «Офлайн-субботы» | Low (a11y) | The envelope in the seat pocket (`button.env`) is named «Достать конверт» but shows «Рейс 01» (WCAG 2.5.3), since 7 Dec 2026. | `subboty.stand.quality.spec.ts` → *known issue: the envelope is named…* |
| 6 | «Год с собой», «Слово дня», «Офлайн-субботы», «Итоги года» | Medium (data loss) | With the calendar open in two tabs (a browser tab and the installed app, two windows, a tab left open since yesterday), each tab keeps its own copy of the data and saves it whole: whatever the other tab wrote in the meantime is wiped — answers, favourites, baggage, a logbook. Nothing listens to the `storage` event or re-reads storage before saving. | `*.storage.spec.ts` → *known issue: … in two open tabs …* |
| 7 | «Год с собой», «Офлайн-субботы», «Итоги года» | Low (i18n) | When the browser can't save (site data blocked, storage full), an English link (`?lang=en`, the hub's EN links, `/subboty/en/`) opens the Russian page: the address is read inside the same `try` as the storage write, and the failed write drops it. «Слово дня» and the hub read the address first and are fine. | `*.storage.spec.ts` → *known issue: storage … an English link (?lang=en) …* |
| 8 | «Офлайн-субботы», «Слово дня» | Low | When the browser can't save, writes fail silently: the logbook or the favourite looks kept and is gone after a reload. «Год с собой» and «Итоги» warn in this case («Этот браузер не даёт сохранять. Скопируй ответ, чтобы не потерять»). | `*.storage.spec.ts` → *known issue: storage full: … says … can't be kept* |
| 9 | «Год с собой», «Итоги года» | Low | ‹ › in a window link every window marked opened, without checking its date. A future window marked opened (a backup from another device, a clock that once ran ahead) can be read early through ‹ ›, although its door is locked. | `god.stand.window.spec.ts`, `itogi.nav.spec.ts` → *known issue: ‹ › never lead to a window that is still locked* |

## Observations (not defects, worth a decision)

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
- **Test stand of «Офлайн-субботы» (not the calendar): «Суббота →»** jumps to 10:00 of the next flight that
  has not opened yet: from 31 December it lands on Friday 1 January, and from Friday it skips Saturday 2
  January. Covered by *known issue (stand)* tests in `subboty.stand.flight.spec.ts`.
- **Test stand of «Офлайн-субботы» (not the calendar):** after «Пример», the stacked boarding passes
  sit above the fixed test panel on 360–412 px phones (Pixel 7, Pixel 10 Pro XL, Galaxy S24), so
  «Сначала» can't be tapped until you scroll. Tests press the panel buttons directly.
- **Month progress bars** in «Год с собой» are 12 px tall — below the 24 px touch target — but the
  month tabs do the same job at full size, which satisfies WCAG 2.5.8's "equivalent" exception.

## Resolved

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
