# Test plan: «Итоги года» — Year in Review (read-only)

Frozen calendar in its own repository. Read-only and spoiler-safe: tests check door states, counters and storage — never text — and run without traces or screenshots.

_Scenarios below are generated from the suite (`npm run docs`); each line is one test._

## General

- Итоги stand: installs as «Итоги · тест», apart from the real «Итоги» @pwa _(HTTP)_

## Итоги года · static checks @seo @pwa

- page basics _(HTTP)_
- installable _(HTTP)_
- its service worker caches under its own name and precaches files that exist _(HTTP)_
- the PDF book’s library and fonts are served from the site and precached (8 Dec 2026) _(HTTP)_
- its service worker clears only its own old caches, never the other calendars’ _(HTTP)_
- link previews point at okoshki.space/itogi/ _(HTTP)_
- the original address still answers (frozen, linked from LinkedIn) @live _(HTTP)_

## Итоги · stand /test/itogi/ static checks @seo @pwa

- kept out of search and not linked from the real hub _(HTTP)_
- its service worker has its own cache name and precaches files that exist _(HTTP)_

## Итоги · the backup is a file everywhere @e2e

- there is no paste field: copies are loaded from a file
- «Сохранить копию» downloads itogi-2026-kopiya.json (ru)
- «Сохранить копию» downloads itogi-2026-backup.json (en)

## Итоги · the backup is a file everywhere @e2e › inside an app browser (Instagram)

- the same buttons as anywhere: .md, PDF, and the backup downloads a file

## Итоги · how a backup is merged @e2e

- an answer changed here later than in the copy is kept
- an answer changed in the copy later than here replaces it
- the letter written later wins, whichever side it is on
- an older letter in the copy does not replace the one here
- opened windows add up
- anything that is not a December window is ignored, and answers are kept as text

## Итоги · the book as a PDF @e2e

- with nothing answered the book is not made: a message, no file, no PDF library loaded
- with window 1 answered, a real PDF downloads as itogi-2026-book.pdf, with a cover and a page for the day
- in English the file has the same name
- jsPDF and the fonts load only when the button is pressed, from okoshki.space itself
- pressing it twice makes the book twice without errors
- on a phone the book goes to the share sheet as a PDF file
- when the share sheet needs a fresh tap, a second button saves the book
- closing the share sheet is not an error
- a letter alone is enough for the book
- an answer with emoji and long lines still makes a book
- the book can be made offline once the calendar is installed @pwa

## Итоги · the book when its library cannot load @e2e

- when the PDF library cannot load, it says so and the button works again

## Итоги года · two languages @i18n

- opens in Russian by default, with Она / Он and RU pressed
- ?lang=en opens the English calendar without the she/he switch
- «All calendars» leads to the English hub, «Все календари» to the Russian one
- the switch translates the page in place and is stored in the shared god-lang
- a language picked elsewhere on the site is used here
- a language picked here is used by the hub
- in the header RU / EN comes first and Она / Он right after it, both on the left
- Tab goes through RU, EN, then Она, Он
- in English RU / EN stays where it was, Она / Он is hidden
- windows open on the same days in both languages
- an answer written in Russian is there in English: answers do not depend on the language
- an answer written in English is kept when switching back to Russian
- English: no serious WCAG violations (locked view)
- a language picked on a ?lang=en page survives a reload: the address follows the switch (fixed 8 Dec 2026)
- switching the language adds no ?lang to an address that had none

## Итоги · moving between windows @e2e

- on 1 December the first window is also the newest: no ‹ and no ›
- window 1 alone, a week later: still nothing to move to
- with windows 1–8 opened, window 1 leads only forward, to window 2
- windows that were never opened are skipped
- the buttons are real buttons, reachable from the keyboard
- ‹ › never lead to a window that is still locked (fixed 8 Dec 2026)
- a window marked opened for today is still reachable

## Итоги · «Поделиться» @e2e

- RU: three buttons and a Telegram message with the real address
- EN: three buttons and a Telegram message with the real address
- «Ещё» hands the share sheet the same message
- without a share sheet «Ещё» reads «Ссылка» and copies the real address
- «Инстаграм»: the cover as a 1080×1920 JPEG, by the share sheet on a phone, saved plus instagram.com on a computer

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
- in January the past December stays fully open until 10 January, 23:59
- on 11 January, 00:01 the next year already waits for its December
- on 31 January the next year already waits for its December
- an open page moves from the past December to the next year at midnight of 11 January
- the «open until 10 January» line is hidden on 10 December
- the «open until 10 January» line is shown on 1 January
- the «open until 10 January» line is shown on 10 January, 23:59
- the «open until 10 January» line is hidden on 11 January, 00:01
- from February a new year waits for its December
- a new year keeps last year’s answers separately
- the she/he switch is Она / Он, like in the other calendars, named for screen readers
- the she/he switch is remembered
- the book is empty until something is answered
- stores nothing until something is opened
- talks only to its own host, Google Fonts and the declared visit counter
- answers never leave the device: nothing is sent but the anonymous visit count
- no serious WCAG violations (locked view)
- door names include their visible text (WCAG 2.5.3; fixed 7 Dec 2026)
- nothing overflows and controls are tappable
- the grid switches to a portrait layout on narrow screens
- visual: the locked calendar before December @visual

## Итоги года · read-only, spoiler-safe @e2e › the first window (1 December, already opened by the author)

- opens, saves an answer and counts it
- an answered door is named «date: title, записано» (the name itself is never read out here)
- the hub lights one window and counts what still waits for an answer after window 1 is opened here
- the answer stays on the device after a reload
- closes with Escape and the backdrop, returning focus to the door

## Итоги года · read-only, spoiler-safe @e2e › backup

- saves a JSON copy for this year
- restores a copy in a clean browser
- restoring merges: a window answered here stays answered
- a round trip (save → clear the browser → load) brings the answers back
- explains a copy from another year
- rejects files that are not its copies

## Итоги года · offline @pwa

- after the first visit the calendar opens without a network, with its answers

## Итоги · stand «Поделиться» @e2e

- RU: three buttons and the Telegram message
- EN: three buttons and the Telegram message
- «Ещё» hands the share sheet the same message
- without a share sheet «Ещё» reads «Ссылка» and copies the address
- «Инстаграм»: the cover as a 1080×1920 JPEG, by the share sheet on a phone, saved plus instagram.com on a computer
- an answer in window 1 changes neither the message nor the picture
- at 320 px the buttons fit and nothing sticks out

## Итоги · stand /test/itogi/ @e2e

- a marked test copy: title, noindex, the corner badge, 31 windows @smoke
- in English the badge says «Test stand»
- its answers live under test: keys and never reach the real calendar
- the real calendar’s answers do not show on the stand
- «Все календари» leads to the stands’ hub /test/
- its own offline copy test-itogi-…, next to the real one @pwa
- the open window has soft light scrollbars with a mouse, and keeps the system ones on touch
- the past December is open until 10 January 23:59, and from the 11th the next year waits for its December
- the «open until 10 January» line is hidden on 10 December
- the «open until 10 January» line is shown on 1 January
- the «open until 10 January» line is shown on 5 January
- the «open until 10 January» line is shown on 10 January, 23:59
- the «open until 10 January» line is hidden on 11 January, 00:01
- the «open until 10 January» line is hidden on 3 February
- RU: with the January line shown nothing sticks out, 320–1920 px
- EN: with the January line shown nothing sticks out, 320–1920 px
- RU: the surprise card before 31 December says «31 декабря здесь появится что-то ещё.»
- EN: the surprise card before 31 December says «On December 31, something else will appear here.»

## Итоги · answers given in the released version survive the update @e2e @upgrade

- every field of window 1 is kept, shown and fits, in the window and in the book

## Итоги · a half-answered window 1 stays half-answered after the update @e2e @upgrade

- only the first field of window 1 filled in: it is kept, the others stay empty, the counters are the same

## Итоги · when the browser can’t save @e2e

- storage blocked: window 1 opens and can be answered for this visit
- storage blocked: an English link (?lang=en) still opens the English calendar (fixed 8 Dec 2026)
- storage full: window 1 opens and can be answered for this visit
- storage full: an English link (?lang=en) still opens the English calendar (fixed 8 Dec 2026)

## Итоги · open in two tabs @e2e

- a tab opened later sees window 1 answered
- an answer is not wiped when the other open tab opens the same window (fixed 8 Dec 2026)
- an answer written in one tab shows up in the other one right away, without a reload

## Итоги · the surprise card @ui

- until 31 December it is highlighted, with a decorative star sticking out above its top edge
- the star is never cut off by anything around it
- the heading does not run under the star
- the star and its sparkles move gently
- on 31 December it is a plain card again: no highlight, no star
- in English it is highlighted the same way
- it is the first card next to the book: surprise → take it with you → backup
- on screen it comes right after «Открыть книгу» and its note, before the downloads

## Итоги · the surprise card @ui › with reduced motion

- the star and its sparkles stay still

## Итоги · the book view @e2e

- the book button counts 1 answer(s) in both languages
- the book button counts 2 answer(s) in both languages
- the book button counts 5 answer(s) in both languages
- the book button counts 21 answer(s) in both languages
- the book lists the answered windows by day, with our own answers
- it opens on its title and closes with ×, Escape and the backdrop, giving the focus back to its button

## Итоги · copy the text and the .md file @e2e

- «Скопировать текст» copies the book as Markdown with our answer and says so
- «Скачать файл .md» saves itogi-2026.md with the same text
- in English the .md has the same name and holds the same answers

## Итоги · the letter about the year @e2e

- before 31 December the letter box is hidden
- on 31 December the letter is written in place, saved and kept after a reload
- the AI prompt needs at least three answered windows
- with three answered windows the prompt is copied with every answer, but not the letter
- the prompt in English
- the .md ends with the letter

## Итоги · a window @e2e

- opening a window moves the focus to its title
- a fresh window invites to write; once answered it says «Сохранено», also when opened again
- an answer of spaces only does not count
- an answer with markup and quotes is kept exactly as typed and adds nothing to the page
- the ticks above the grid follow the windows: answered, opened, can be opened, locked
- a locked window answers with four different playful lines
- known issue: Tab stays inside an open window
- known issue: Tab stays inside the open book

## Итоги · ‹ › lead only to opened windows (Б-47: by design) @e2e

- production: window 1 has no › to window 2 on 2 December while window 2 is not opened
- stand: window 1 has no › to window 2 on 2 December while window 2 is not opened

## Итоги · opening with motion @e2e

- sparks fly from the window, then the window opens

## Итоги · opening with reduced motion @e2e

- no sparks, and the window opens at once

## Итоги · window scrollbars @ui

- the open window has soft light scrollbars with a mouse, and keeps the system ones on touch
