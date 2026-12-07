# Findings

Defects and inconsistencies found while building this suite (December 2026).
Each defect has a `test.fail()` test: it is an *expected failure* today and will show up as
"unexpectedly passed" once fixed — then remove it here and in `src/data/known-issues.ts`.

| # | Where | Severity | Finding | Test |
|---|---|---|---|---|
| 1 | Whole site (production) | **High (privacy promise)** | The pages promise *no analytics*, but in production every page loads Cloudflare's Web Analytics beacon (`static.cloudflareinsights.com/beacon.min.js`) and POSTs page metrics to `/cdn-cgi/rum`. It is injected by the Cloudflare proxy, not by the site's HTML — switch off *Web Analytics / Real User Monitoring* for okoshki.space in the Cloudflare dashboard. | `hub.privacy.spec.ts` → *known issue: no analytics beacon on any page* |
| 2 | «Офлайн-субботы» | **High (data loss)** | An answer typed into the logbook is saved only when you press «Дальше»/«Назад» or switch tab/language. If the app is closed, reloaded or killed by the phone while you are typing, the text is lost. «Год с собой» and «Итоги» save on every keystroke. | `subboty.stand.logbook.spec.ts` → *known issue: a half-written answer survives a reload* |
| 3 | «Офлайн-субботы» | Medium (a11y) | White text on the red primary buttons (`#e8453c`) has ~3.6:1 contrast; WCAG AA needs 4.5:1 for 16 px text. Small grey captions on the beige pass (seat label, statistics captions) are also below 4.5:1. | `subboty.stand.quality.spec.ts` → *known issue: primary red buttons meet AA contrast* |
| 4 | «Слово дня» | Medium (functional, small phones) | On 320 px Android phones (Galaxy S9+ class) the hint box under the pad (~390 px wide) stretches the page, and the **EN button ends up off-screen**, so English can't be chosen. On 320–375 px iPhones the page is also wider than the screen. | `slovo.*` → *the language switch is fully on screen*, *the page is no wider than a small phone* |
| 5 | «Год с собой» | Low (a11y) | WCAG 2.5.3 *Label in Name*: the RU/EN buttons are announced as "Русский"/"English" and month tabs as "Январь" while they show "RU"/"EN"/"Янв". Voice-control users saying "click RU" may miss. | `god.stand.a11y.spec.ts` → *known issue: visible button text is part of the accessible name* |
| 6 | «Офлайн-субботы» | Low (a11y) | The stacked boarding passes are a button named only "Мои посадочные талоны" while it shows pass text (2.5.3). | recorded in `known-issues.ts` |
| 7 | «Слово дня» | Low (SEO) | The social preview has no `og:url`, `og:image:width`, `og:image:height`, `og:image:alt` (the other pages have them), so some messengers build a weaker preview. | `slovo.static.spec.ts` → *known issue: the social preview misses og:url…* |
| 8 | Hub | Low (layout, 320 px Safari) | «Календари для рефлексии»: "для рефлексии" is glued with a no-break space and is ~5 px too wide on a 320 px iPhone in Safari, so the page scrolls sideways. | `hub.layout.spec.ts` → *known issue: the Russian heading fits a 320 px Safari screen* |
| 9 | «Итоги года» | Low (a11y) · **planned for January 2027** | Door buttons are named "Окно N, откроется N декабря" while showing only the number (WCAG 2.5.3). | `itogi.spec.ts` → *known issue: door names include their visible number* |

«Итоги года» stays untouched until January 2027, when its fixes are planned.

## Observations (not defects, worth a decision)

- **Language memory differs between calendars.** The hub, «Год с собой» and «Слово дня» share the
  `god-lang` choice; «Офлайн-субботы» keeps its own `subboty-lang`, so a language picked on the hub
  does not follow you there unless the link carries `?lang=`.
- **First-visit language differs.** «Слово дня» follows the browser language; «Год с собой» and
  «Офлайн-субботы» always start in Russian (a deliberate choice in their code).
- **Restoring a backup in «Офлайн-субботы»** switches to the tab that was open when the backup was saved.
  Backups are saved from the Board tab, so in practice you land back there and see the message.
- **Month progress bars** in «Год с собой» are 12 px tall — below the 24 px touch target — but the
  month tabs do the same job at full size, which satisfies WCAG 2.5.8's "equivalent" exception.

## Verified and fine

Service workers clean only their own caches (a past bug where one calendar's update wiped another's
offline copy stays fixed — covered by a test); every scrambled question, phrase and weekly surprise
decodes in both languages; every precached file and manifest icon exists at its declared size; IBANs
pass the mod-97 checksum and the TRON address is well-formed; no page sends data anywhere or sets cookies.
