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
- on 20 December the pass counts 12 day(s) to boarding (1 January, 4:00)
- on 26 December the pass counts 6 day(s) to boarding (1 January, 4:00)
- on 31 December the pass counts 1 day(s) to boarding (1 January, 4:00)
- boarding opens on Friday 1 January at 4:00, a day early
- a real take-off and landing on the first Saturday
- English cover
- cover: no serious WCAG violations and no overflow
- visual: the real cover @visual

## Офлайн-субботы · baggage @e2e

- items checked in during the flight count on the pass and the tab
- an empty item is not checked in
- Enter in the field checks the item in
- on Saturday the baggage tab only accepts items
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

## Офлайн-субботы · languages and address @i18n

- ?lang=en opens the English calendar
- the switch translates tabs, pass and statuses
- the language is remembered by this calendar
- no Russian is left on the English pages
- the she/he switch exists only in Russian
- «Он» is remembered
- switching language mid-logbook keeps the typed answer
- /subboty/en/ redirects to the English calendar

## Офлайн-субботы · logbook @e2e

- walks through the questions in order with a progress bar
- every text answer is kept and shown in the finished log
- «Назад» keeps what was written
- «Закрыть» on the first question returns to the porthole
- the pull question offers six reasons as toggles plus free text
- the rating is a group of five toggles, with a turbulence ↔ soft landing scale
- the surprise envelope slides out of the seat pocket
- «Изменить» reopens a finished log with its answers
- «Начать рейс заново» asks once more before wiping the flight
- the log can be edited until Monday 4:00
- the form of address changes the questions (Она → Он)
- known issue: a half-written answer survives a reload

## Офлайн-субботы · offline (the whole point of the calendar) @pwa

- caches itself in a "test-subboty-" cache on the first visit
- a whole flight works with the internet switched off

## Офлайн-субботы · accessibility, layout and visuals @a11y @ui

- cover: no serious WCAG violations
- flight: no serious WCAG violations
- logbook: no serious WCAG violations
- board: no serious WCAG violations
- known issue: primary red buttons meet AA contrast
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
