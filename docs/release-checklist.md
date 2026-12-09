# Release day checklist (stand → production)

What this repo switches on the day a stand change reaches production (a site commit with «(stand <sha>)» that
touches real pages). The hourly sync reads this file; when an item is done, tick it here in the same commit and
tell Dasha in one message what moved to production checks (she asked for that on 9 Dec 2026).

## First production push after Pages moved to GitHub Actions (Б-27)

- [ ] Deploy's «QA gate» read `gate/verdicts.json` for the named stand commit, and the publish succeeded.

## Main page (god/hub → real hub): Б-25, 81aa107, c2be380, dc776d7, 9351392, 37d6e9f, b77e0bd description

- [ ] Move the checks of `tests/hub/hub.stand.progress.spec.ts` to the real hub in `hub.progress.spec.ts`: heading and
      list, «ждут ответа» (singular only for exactly one), progress at zero while a calendar runs, the December branch
      of «Итоги», italic hints before the start and out of season, English and the language switch, the card links
      at the bottom (37d6e9f). The real hub has no clock stop, so the 2028 checks use `page.clock` directly.
- [ ] `hub.status.spec.ts`: the new chip texts («Открыто до 31 января», «Весь 2027-й год», «Весь 2028-й год»,
      EN «Open until January 31», «All of 2027»), as in the chips table of `hub.stand.progress.spec.ts`.
- [ ] «Скоро» as a 2×2 grid above 860 px on the real hub.
- [ ] The new description of «Год с собой» (p[data-t=gP]) on the real hub.
- [ ] `hub.storage.spec.ts`: with broken storage the progress block may now show at zero; check what the page does
      and update the expectation (never weaken it).
- [ ] Б-34 and Б-35: if still open, add their known-issue tests to the real hub too.
- [ ] Б-22: make the real-hub test a regular check; remove Б-22 from `KNOWN_BUGS` and `KNOWN_HANGING`.
- [ ] Visual baselines of the hub: run the "Update visual baselines" workflow.

## Calendars: Б-20, Б-21, Б-23, Б-24, Б-26, Б-28, Б-30, Б-33 (and Б-36 if fixed)

- [ ] Delete the describe «every real sheet still fits with the stand typography (before Б-20 in production)» in
      `tests/slovo-dnya/slovo.layout.spec.ts`.
- [ ] Hanging-word checks on the real calendar pages, only in spoiler-free frozen-clock states.
- [ ] Move the entries to «Исправлено» in «Баги для исправления».

## «Итоги» stand scrollbars (c376e81 → cache itogi-v21)

- [ ] The same scrollbar check on /itogi/ in `tests/itogi`, under the spoiler rules (no traces, screenshots or
      video; window 1 only; styles, never text).
