# Test plan: «Офлайн-субботы» — Offline Saturdays

52 Saturdays as flights: boarding pass, take-off, baggage for things to look up on Sunday, landing, the logbook behind the porthole shade, the surprise envelope, the departures board with statistics, backups and the weekly reminder. The stand has its own clock panel; the real calendar is tested up to the logbook only.

_Scenarios below are generated from the suite (`npm run docs`); each line is one test._

## Офлайн-субботы · static checks @seo @pwa

- page basics and a complete social preview _(HTTP)_
- installable in Russian and English _(HTTP)_
- works fully offline: fonts are self-hosted, no Google Fonts _(HTTP)_
- the service worker precaches the page, icons and every font _(HTTP)_
- is not linked from the hub yet (it is listed under «Скоро») _(HTTP)_
- the stand is hidden from search engines _(HTTP)_

## Офлайн-субботы · static checks @seo @pwa › content integrity @spoiler-guarded

- /subboty/: every weekly surprise decodes in both languages (nothing printed) _(HTTP)_
- /test/subboty/: every weekly surprise decodes in both languages (nothing printed) _(HTTP)_

## Офлайн-субботы (live) @e2e @smoke

- opens on the cover with no stand panel
- on 20 December the pass counts 12 day(s) to boarding (1 January, midnight)
- on 26 December the pass counts 6 day(s) to boarding (1 January, midnight)
- on 31 December the pass counts 1 day(s) to boarding (1 January, midnight)
- boarding opens at midnight on Friday 1 January, a day early
- the opening time is not written anywhere before boarding
- the guide «Как это работает» opens by itself on the first visit
- a real take-off and landing on the first Saturday
- English cover
- cover: no serious WCAG violations and no overflow
- visual: the real cover @visual

## Офлайн-субботы · baggage @e2e

- items checked in during the flight count on the pass and the tab
- an empty item is not checked in
- Enter in the field checks the item in
- on Saturday the baggage tab only accepts items
- at 4:00 on Saturday the tab is in check-in mode
- known issue: on Friday 1 January (the first flight boards early) the tab accepts items and offers no claim checkboxes
- known issue: on Saturday at 1:00 (boarding opened at midnight) the tab accepts items and offers no claim checkboxes
- on Friday 1 January items can already be checked in (the first flight is open)
- after Monday 4:00 the flight is closed: claim only, nothing new can be checked in
- items show their flight number and date
- a single item can be removed with ×
- baggage survives a reload
- item text is shown as plain text (no HTML injection)

## Офлайн-субботы · baggage @e2e › on Sunday

- items are claimed with checkboxes
- «Убрать полученное» removes only claimed items
- «Убрать весь багаж» asks first

## Офлайн-субботы · board, stats and settings @e2e

- the board lists this month’s Saturdays with statuses
- «Все 52 рейса» expands the board to the whole year and folds back
- every Saturday of 2027 gets a flight and the last one is 25 December
- a row opens a flight card that can be closed
- statistics add up landed flights, hours offline and the average rating
- boarding passes stack up and can be spread out
- logbooks can be read question by question
- «Пример» on the stand fills a demo year
- «Сначала» on the stand resets everything

## Офлайн-субботы · board, stats and settings @e2e › backup

- «Сохранить копию» downloads the whole state as JSON
- a backup restores the year on another device
- rejects garbage
- rejects another calendar
- rejects no data

## Офлайн-субботы · board, stats and settings @e2e › reminder

- downloads a weekly Saturday reminder for 2027 at 20:00 by default
- remembers a custom time
- an emptied field falls back to the saved time
- a morning time and a late-evening time both land on Saturday 2 January
- English: «Remind me at» and an English summary
- the backup and reminder block also opens the guide

## Офлайн-субботы · a flight @e2e

- the cover explains the idea and offers a boarding pass
- getting a pass reveals the three tabs
- before boarding the pass shows flight OS 001 on 2 January and a countdown
- the first flight boards a day early, on Friday 1 January
- the second Saturday is flight OS 002
- take-off stamps the time and starts the in-flight timer
- take-off can be cancelled
- landing stamps the time and computes the offline duration
- «Ещё в полёте?» undoes the landing
- take-off time can be corrected on the pass
- a landing after midnight still counts the whole flight
- the logbook opens behind the raised shade
- a cancelled flight is shown after Monday 4:00 if the Saturday was skipped

## Офлайн-субботы · stand time panel @e2e

- the panel shows the stand time and +3 часа / +1 день move it
- «Суббота →» from Saturday 2 January, noon goes to 10:00 on Saturday 9 January
- «Суббота →» from Sunday 3 January goes to 10:00 on Saturday 9 January
- «Суббота →» from Monday 4 January goes to 10:00 on Saturday 9 January
- known issue (stand): «Суббота →» from New Year’s Eve goes to 10:00 on Saturday 2 January
- known issue (stand): «Суббота →» from Friday 1 January, noon goes to 10:00 on Saturday 2 January

## Офлайн-субботы · guide «Как это работает» @e2e

- closes with ×, is remembered and stays closed after a reload
- closes with Escape, is remembered and stays closed after a reload
- closes with a tap outside the card, is remembered and stays closed after a reload
- a tap inside the card does not close it
- the page underneath cannot be used while it is open
- takes focus when it opens
- opens from the cover link with the keyboard
- known issue: Tab stays inside the guide while it is open
- known issue: closing the guide returns focus to the button that opened it
- reopens on step 1 from the cover link
- reopens from the button in the backup block on the Board
- a reopened guide that is closed again does not come back
- also opens over a calendar that is already in use, until it is seen once
- does not appear after «Пример», but comes back after «Сначала»
- switching language while it is closed keeps it closed

## Офлайн-субботы · guide «Как это работает» @e2e › RU

- opens by itself on the first visit, as a modal dialog on step 1 of 4
- walks through the four steps forwards and back
- «Понятно» on the last step closes it for good

## Офлайн-субботы · guide «Как это работает» @e2e › EN

- opens by itself on the first visit, as a modal dialog on step 1 of 4
- walks through the four steps forwards and back
- «Got it» on the last step closes it for good

## Офлайн-субботы · guide «Как это работает» @e2e › quality @a11y @ui

- no serious WCAG violations on any step
- fits the screen and its buttons are big enough to tap
- visual: step 1 @visual

## Офлайн-субботы · languages and address @i18n

- ?lang=en opens the English calendar
- the switch translates tabs, pass and statuses
- the language is remembered by this calendar
- no Russian is left on the English pages
- the she/he switch exists only in Russian
- in the header Она / Он sits on the left and RU / EN on the right
- «Он» is remembered
- switching language mid-logbook keeps the typed answer
- /subboty/en/ redirects to the English calendar
- known issue: a language picked on the page survives a reload of a ?lang=en address

## Офлайн-субботы · logbook @e2e

- walks through the questions in order with a progress bar
- every text answer is kept and shown in the finished log
- «Назад» keeps what was written
- «Закрыть» on the first question returns to the porthole
- the pull question offers six reasons as toggles plus free text
- the rating is a group of five toggles, with a turbulence ↔ soft landing scale
- the surprise envelope slides out of the seat pocket
- a taken-out envelope stays a letter after a reload
- the bonus letter in English
- «Изменить» reopens a finished log with its answers
- «Начать рейс заново» asks once more before wiping the flight
- the log can be edited until the end of Sunday (it closes on Monday at 4:00)
- the form of address changes the questions (Она → Он)
- a half-written answer survives a reload (fixed 7 Dec 2026: was lost until «Дальше»)
- a half-written answer in a later question survives a reload too
- a half-written answer is kept when the page is hidden (phone locked, app switched)

## Офлайн-субботы · the envelope in the seat pocket @ui

- wiggles now and then so it looks tappable

## Офлайн-субботы · the envelope in the seat pocket @ui › with reduced motion

- stays still

## Офлайн-субботы · offline (the whole point of the calendar) @pwa

- caches itself in a "test-subboty-" cache on the first visit
- a whole flight works with the internet switched off

## Офлайн-субботы · accessibility, layout and visuals @a11y @ui

- cover: no serious WCAG violations
- flight: no serious WCAG violations
- logbook: no serious WCAG violations
- seat pocket and letter: no serious WCAG violations
- known issue: the envelope is named with the text it shows (WCAG 2.5.3)
- board: no serious WCAG violations
- primary red buttons meet AA contrast (fixed 7 Dec 2026: was 3.9:1)
- the «Как это работает» link on the cover meets AA contrast (fixed 7 Dec 2026: was 2.95:1)
- tabs use the tablist pattern
- the app region announces changes politely
- the flight card is a modal dialog that takes focus
- cover: nothing overflows and controls are tappable
- flight: nothing overflows and controls are tappable
- board: nothing overflows and controls are tappable

## Офлайн-субботы · accessibility, layout and visuals @a11y @ui › visual snapshots @visual

- cover
- boarding pass in flight
- logbook
- departures board
