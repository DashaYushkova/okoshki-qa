# Findings

Defects and inconsistencies found while building this suite (December 2026).
Each defect has a `test.fail()` test: it is an *expected failure* today and will show up as
"unexpectedly passed" once fixed — then remove it here and in `src/data/known-issues.ts`.

| # | Where | Severity | Finding | Test |
|---|---|---|---|---|
| 1 | «Офлайн-субботы» | **High (data loss)** | An answer typed into the logbook is saved only when you press «Дальше»/«Назад» or switch tab/language. If the app is closed, reloaded or killed by the phone while you are typing, the text is lost. «Год с собой» and «Итоги» save on every keystroke. | `subboty.stand.logbook.spec.ts` → *known issue: a half-written answer survives a reload* |
| 2 | «Офлайн-субботы» | Medium (a11y) | White text on the red primary buttons (`#e8453c`) has ~3.6:1 contrast; WCAG AA needs 4.5:1 for 16 px text. Small grey captions on the beige pass (seat label, statistics captions) are also below 4.5:1. | `subboty.stand.quality.spec.ts` → *known issue: primary red buttons meet AA contrast* |
| 3 | «Слово дня» | Medium (functional, small phones) | On 320 px Android phones (Galaxy S9+ class) the hint box under the pad (~390 px wide) stretches the page, and the **EN button ends up off-screen**, so English can't be chosen; on 360 px phones (Galaxy S24) it sticks out by ~4 px. On 320–375 px iPhones the page is also wider than the screen. | `slovo.*` → *the language switch is fully on screen*, *the page is no wider than a small phone* |
| 4 | «Год с собой» | Low (a11y) | WCAG 2.5.3 *Label in Name*: the RU/EN buttons are announced as "Русский"/"English" and month tabs as "Январь" while they show "RU"/"EN"/"Янв". Voice-control users saying "click RU" may miss. | `god.stand.a11y.spec.ts` → *known issue: visible button text is part of the accessible name* |
| 5 | «Офлайн-субботы» | Low (a11y) | The stacked boarding passes are a button named only "Мои посадочные талоны" while it shows pass text (2.5.3). | recorded in `known-issues.ts` |
| 6 | «Слово дня» | Low (SEO) | The social preview has no `og:url`, `og:image:width`, `og:image:height`, `og:image:alt` (the other pages have them), so some messengers build a weaker preview. | `slovo.static.spec.ts` → *known issue: the social preview misses og:url…* |
| 7 | Hub | Low (layout, 320 px) | «Календари для рефлексии»: "для рефлексии" is glued with a no-break space and is ~5 px too wide on 320 px screens (iPhone SE in Safari, Galaxy S9+ in Chrome), so the page scrolls sideways. | `hub.layout.spec.ts` → *known issue: the Russian heading fits a 320 px screen* |
| 8 | «Итоги года» | Low (a11y) · **planned for January 2027** | Door buttons are named "Окно N, откроется N декабря" while showing only the number (WCAG 2.5.3). | `itogi.spec.ts` → *known issue: door names include their visible number* |

Since 7 Dec 2026 «Итоги года» lives on okoshki.space/itogi/ (a copy; the original at
dashayushkova.github.io/itogi/ is never changed). Its fix is planned for January 2027, in the copy.

## Observations (not defects, worth a decision)

- **Language memory differs between calendars.** The hub, «Год с собой» and «Слово дня» share the
  `god-lang` choice; «Офлайн-субботы» keeps its own `subboty-lang`, so a language picked on the hub
  does not follow you there unless the link carries `?lang=`.
- **First-visit language differs.** «Слово дня» follows the browser language; «Год с собой» and
  «Офлайн-субботы» always start in Russian (a deliberate choice in their code).
- **Restoring a backup in «Офлайн-субботы»** switches to the tab that was open when the backup was saved.
  Backups are saved from the Board tab, so in practice you land back there and see the message.
- **Test stand of «Офлайн-субботы» (not the calendar):** after «Пример», the stacked boarding passes
  sit above the fixed test panel on 360–412 px phones (Pixel 7, Pixel 10 Pro XL, Galaxy S24), so
  «Сначала» can't be tapped until you scroll. Tests press the panel buttons directly.
- **Month progress bars** in «Год с собой» are 12 px tall — below the 24 px touch target — but the
  month tabs do the same job at full size, which satisfies WCAG 2.5.8's "equivalent" exception.

## Resolved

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
