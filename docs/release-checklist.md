# Release day checklist (stand → production)

First release: 9 Dec 2026, site 75e1982 «(stand 7e448fd)». Every item below is done; for the next release, copy the
list that still applies (the hub and calendar checks now run on production by themselves).

What this repo switches on the day a stand change reaches production (a site commit with «(stand <sha>)» that
touches real pages). The hourly sync reads this file; when an item is done, tick it here in the same commit and
tell Dasha in one message what moved to production checks (she asked for that on 9 Dec 2026).

## First production push after Pages moved to GitHub Actions (Б-27)

- [x] Deploy's «QA gate» read `gate/verdicts.json` for the named stand commit, and the publish succeeded.
      (9 Dec 2026: site 75e1982 «(stand 7e448fd)», Deploy run 48289876382: QA gate success, Publish success.)

## Main page (god/hub → real hub): Б-25, 81aa107, c2be380, dc776d7, 9351392, 37d6e9f, b77e0bd description

- [x] Move the checks of `tests/hub/hub.stand.progress.spec.ts` to the real hub in `hub.progress.spec.ts`: heading and
      list, «ждут ответа» (singular only for exactly one), progress at zero while a calendar runs, the December branch
      of «Итоги», italic hints before the start and out of season, English and the language switch, the card links
      at the bottom (37d6e9f). The real hub has no clock stop, so the 2028 checks use `page.clock` directly.
      Done as `hub.cards.spec.ts` (the old file renamed): every card check runs on both hubs (`tests/hub/targets.ts`);
      `hub.progress.spec.ts` keeps the real-hub-only checks (pictures, plurals) in the new format.
- [x] `hub.status.spec.ts`: the new chip texts («Открыто до 31 января», «Весь 2027-й год», «Весь 2028-й год»,
      EN «Open until January 31», «All of 2027»), as in the chips table of `hub.stand.progress.spec.ts`.
- [x] «Скоро» as a 2×2 grid above 860 px on the real hub.
- [x] The new description of «Год с собой» (p[data-t=gP]) on the real hub.
- [x] `hub.storage.spec.ts`: with broken storage the progress block may now show at zero; check what the page does
      and update the expectation (never weaken it). Done: it reads as «nothing yet» (zero progress, the countdowns).
- [x] Б-34 and Б-35: if still open, add their known-issue tests to the real hub too. (Fixed: regular checks on both hubs.)
- [x] Б-22: make the real-hub test a regular check; remove Б-22 from `KNOWN_BUGS` and `KNOWN_HANGING`.
- [x] Visual baselines of the hub (and «Год с собой» before launch): run the "Update visual baselines" workflow.
      (9 Dec 2026: run 48298302339, the hub, the «Год с собой» page before launch, the «Слово дня» and Субботы covers;
      commit 4b4a554.)

## Calendars: Б-20, Б-21, Б-23, Б-24, Б-26, Б-28, Б-30, Б-33 (and Б-36 if fixed)

- [x] Delete the describe «every real sheet still fits with the stand typography (before Б-20 in production)» in
      `tests/slovo-dnya/slovo.layout.spec.ts`.
      Also on the real pages: Б-23 (the letter card, `god.live.prelaunch`), Б-28 (Escape on the cover, `slovo.live`).
- [x] Hanging-word checks on the real calendar pages, only in spoiler-free frozen-clock states.
- [x] Move the entries to «Исправлено» in «Баги для исправления».

## «Итоги» stand scrollbars (c376e81 → cache itogi-v21)

- [x] The same scrollbar check on /itogi/ in `tests/itogi`, under the spoiler rules (no traces, screenshots or
      video; window 1 only; styles, never text).
