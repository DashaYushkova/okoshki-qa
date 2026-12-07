# Test plan: «Итоги года» — Year in Review (read-only)

Frozen calendar in its own repository. Read-only and spoiler-safe: tests check door states, counters and storage — never text — and run without traces or screenshots.

_Scenarios below are generated from the suite (`npm run docs`); each line is one test._

## Итоги года · static checks @seo @pwa

- page basics _(HTTP)_
- installable _(HTTP)_
- its service worker caches under its own name and precaches files that exist _(HTTP)_
- its service worker clears only its own old caches, never the other calendars’ _(HTTP)_
- link previews point at okoshki.space/itogi/ _(HTTP)_
- the original address still answers (frozen, linked from LinkedIn) @live _(HTTP)_

## Итоги года · read-only, spoiler-safe @e2e

- opens as «Итоги 2026» in Russian with 31 windows @smoke
- links back to the hub with all the calendars
- opening «Итоги» keeps the other calendars’ offline copies @pwa
- before December every window is locked
- on 1 December 1 window(s) can be opened and today is marked
- on 2 December 2 window(s) can be opened and today is marked
- on 3 December 3 window(s) can be opened and today is marked
- on 4 December 4 window(s) can be opened and today is marked
- on 5 December 5 window(s) can be opened and today is marked
- on 6 December 6 window(s) can be opened and today is marked
- on 7 December 7 window(s) can be opened and today is marked
- on 8 December 8 window(s) can be opened and today is marked
- on 9 December 9 window(s) can be opened and today is marked
- on 10 December 10 window(s) can be opened and today is marked
- on 11 December 11 window(s) can be opened and today is marked
- on 12 December 12 window(s) can be opened and today is marked
- on 13 December 13 window(s) can be opened and today is marked
- on 14 December 14 window(s) can be opened and today is marked
- on 15 December 15 window(s) can be opened and today is marked
- on 16 December 16 window(s) can be opened and today is marked
- on 17 December 17 window(s) can be opened and today is marked
- on 18 December 18 window(s) can be opened and today is marked
- on 19 December 19 window(s) can be opened and today is marked
- on 20 December 20 window(s) can be opened and today is marked
- on 21 December 21 window(s) can be opened and today is marked
- on 22 December 22 window(s) can be opened and today is marked
- on 23 December 23 window(s) can be opened and today is marked
- on 24 December 24 window(s) can be opened and today is marked
- on 25 December 25 window(s) can be opened and today is marked
- on 26 December 26 window(s) can be opened and today is marked
- on 27 December 27 window(s) can be opened and today is marked
- on 28 December 28 window(s) can be opened and today is marked
- on 29 December 29 window(s) can be opened and today is marked
- on 30 December 30 window(s) can be opened and today is marked
- on 31 December 31 window(s) can be opened and today is marked
- a locked window keeps its label free of the question
- knocking on a locked window shakes it and says when it opens
- in January the past December stays fully open to finish it
- from February a new year waits for its December
- a new year keeps last year’s answers separately
- the she/he switch is Она / Он, like in the other calendars, named for screen readers
- the she/he switch is remembered
- the book is empty until something is answered
- stores nothing until something is opened
- talks only to its own host, Google Fonts and the declared visit counter
- answers never leave the device: nothing is sent but the anonymous visit count
- no serious WCAG violations (locked view)
- known issue: door names include their visible number (WCAG 2.5.3), planned for January 2027
- nothing overflows and controls are tappable
- the grid switches to a portrait layout on narrow screens
- visual: the locked calendar before December @visual

## Итоги года · read-only, spoiler-safe @e2e › the first window (1 December, already opened by the author)

- opens, saves an answer and counts it
- the answer stays on the device after a reload
- closes with Escape and the backdrop, returning focus to the door

## Итоги года · read-only, spoiler-safe @e2e › backup

- saves a JSON copy for this year
- restores a copy in a clean browser
- explains a copy from another year
- rejects files that are not its copies
