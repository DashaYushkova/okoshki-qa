# Test plan: «Офлайн-субботы» — Offline Saturdays

52 Saturdays as flights: boarding pass, take-off, baggage for things to look up on Sunday, landing, the logbook behind the porthole shade, the surprise envelope, the departures board with statistics, backups and the weekly reminder. The stand has its own clock panel; the real calendar is tested up to the logbook only.

_Scenarios below are generated from the suite (`npm run docs`); each line is one test._

## General

- Офлайн-субботы: the stand and production run the same code; what waits for its release is listed by name @parity _(HTTP)_
- Офлайн-субботы: production carries nothing from the stand (links, badge, storage prefix, stand helpers, noindex) @parity _(HTTP)_
- Офлайн-субботы: a new service worker takes over at once and cleans only its own old caches @pwa _(HTTP)_
- Офлайн-субботы: a release reaches someone who already has the calendar: new page on the next visit, offline too @pwa

## Офлайн-субботы · static checks @seo @pwa

- page basics and a complete social preview _(HTTP)_
- installable in Russian and English _(HTTP)_
- works fully offline: fonts are self-hosted, no Google Fonts _(HTTP)_
- the service worker precaches the page, icons and every font _(HTTP)_
- is linked from the hub with its own card _(HTTP)_
- the stand is hidden from search engines _(HTTP)_

## Офлайн-субботы · static checks @seo @pwa › content integrity @spoiler-guarded

- /subboty/: every weekly surprise decodes in both languages (nothing printed) _(HTTP)_
- /test/subboty/: every weekly surprise decodes in both languages (nothing printed) _(HTTP)_

## Офлайн-субботы · every real bonus question fits its card @spoiler-guarded

- RU: all 52 bonus questions fit (numbers only, nothing printed)
- EN: all 52 bonus questions fit (numbers only, nothing printed)

## Офлайн-субботы (live) · «Поделиться» @e2e

- RU: on the cover, three buttons and a Telegram message with the real address
- EN: on the cover, three buttons and a Telegram message with the real address
- RU: in «Копия ответов и напоминание» on the board
- EN: in «Копия ответов и напоминание» on the board
- «Ещё» hands the share sheet the same message
- without a share sheet «Ещё» reads «Ссылка» and copies the real address
- «Инстаграм» before the first boarding: flight 01’s general pass, 1080×1920

## Офлайн-субботы (live) · the story picture after a landing @e2e

- after the landing on 2 January the story is flight 01’s own pass, not the general one

## Офлайн-субботы (live) @e2e @smoke

- opens on the cover with no stand panel
- on 20 December the pass counts 12 day(s) to boarding (1 January, midnight)
- on 26 December the pass counts 6 day(s) to boarding (1 January, midnight)
- on 31 December the pass counts 1 day(s) to boarding (1 January, midnight)
- boarding opens at midnight on Friday 1 January, a day early
- the opening time is not written anywhere before boarding
- the guide «Как это работает» opens by itself on the first visit
- a real take-off and landing on the first Saturday
- a first Saturday skipped before any take-off shows «—» and nothing is counted
- «Отменить взлёт» on the first Saturday leaves «—» and nothing counted
- from the first take-off on, a skipped Saturday is cancelled and counted; the one before stays «—»
- English cover
- RU: a reminder taken before boarding is «Офлайн-суббота: как прошёл день?» on each of the 52 Saturdays of 2027, lines folded (Б-50)
- EN: a reminder taken before boarding is «Offline Saturday: how did the day go?» on each of the 52 Saturdays of 2027, lines folded (Б-50)
- cover: no serious WCAG violations and no overflow
- visual: the real cover @visual

## Офлайн-субботы (live) @e2e @smoke › far from Tbilisi

- boarding follows the visitor’s own midnight (New York)
- …and not before it

## Офлайн-субботы (live) · line wrapping before the first flight (Б-20) @ui

- RU: the cover, no word hangs at a line end, 320–1920 px
- RU: the guide, no word hangs at a line end, 320–1920 px
- EN: the cover, no word hangs at a line end, 320–1920 px
- EN: the guide, no word hangs at a line end, 320–1920 px
- RU: a dash never starts a line on the cover and in the guide (Б-58)

## Офлайн-субботы (live) · the board around the current flight @e2e

- folded on Wednesday 6 January: flights 1–6, 2 highlighted
- folded on Monday 27 September, between flights 39 and 40: flights 35–44, 40 highlighted
- folded on Friday 31 December, after the last flight: flights 47–52, 52 highlighted
- «Все 52 рейса» unfolds with the current flight near the middle of the screen; «Свернуть» brings the board back
- RU: the board’s clock says «Сейчас HH:MM», the visitor’s own time
- EN: the board’s clock says «Now HH:MM», the visitor’s own time

## Офлайн-субботы · baggage @e2e

- items checked in during the flight count on the pass and the tab
- an empty item is not checked in
- Enter in the field checks the item in
- on Saturday the baggage tab only accepts items
- at 4:00 on Saturday the tab is in check-in mode
- on Friday 1 January (the first flight boards early) the tab accepts items and offers no claim checkboxes (fixed 8 Dec 2026)
- on Saturday at 0:00 (boarding opens at midnight) the tab accepts items and offers no claim checkboxes (fixed 8 Dec 2026)
- on Saturday at 1:00 the tab accepts items and offers no claim checkboxes (fixed 8 Dec 2026)
- on Saturday at 23:00 the tab accepts items and offers no claim checkboxes (fixed 8 Dec 2026)
- at midnight after Saturday the tab turns into baggage claim
- on Friday 1 January items can already be checked in (the first flight is open)
- after Monday 4:00 the flight is closed: claim only, nothing new can be checked in
- items show their flight number and date
- a single item can be removed with ×
- baggage survives a reload
- item text is shown as plain text (no HTML injection)
- a very long item wraps and does not widen the page
- check-in (Saturday) and claim (Sunday) screens have no serious WCAG violations @a11y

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
- a round trip (save → «Сначала» → load) brings the year back
- the file picker accepts JSON only
- the same file can be loaded twice in a row
- messages in English
- restoring an older backup keeps the flights logged after it, without asking (fixed 8 Dec 2026)
- per flight, the entry changed last wins
- without change times: a logged flight beats an unlogged one, then the fuller one, then this device’s
- baggage is joined by id, without duplicates
- this device keeps its own reminder time and open tab
- a backup on a new device restores the whole year, as before
- each flight remembers when it last changed here, and only flights that changed
- rejects garbage
- rejects another calendar
- rejects no data

## Офлайн-субботы · board, stats and settings @e2e › reminder

- downloads a weekly Saturday reminder for 2027 at 20:00 by default
- a calendar app reads one event on each of the 52 Saturdays of 2027 at 20:00, with an alert
- remembers a custom time
- an emptied field falls back to the saved time
- a morning time and a late-evening time both land on Saturday 2 January
- English: «Remind me at» and an English summary
- the backup and reminder block also opens the guide

## Офлайн-субботы · the board around the current flight @e2e

- folded on the first Saturday: flights 1–5, 1 highlighted
- folded on the Saturday of flight 39 (25 September): flights 34–43, 39 highlighted
- folded on a Monday between flights 39 and 40: flights 35–44, 40 highlighted
- folded on 31 December 2027, after the last flight: flights 47–52, 52 highlighted
- «Все 52 рейса» unfolds with the current flight near the middle of the screen; «Свернуть» brings the board back
- RU: the board’s clock says «Сейчас HH:MM», the stand’s time
- EN: the board’s clock says «Now HH:MM», the stand’s time

## Офлайн-субботы · a flight @e2e

- the cover explains the idea and offers a boarding pass
- getting a pass reveals the three tabs
- before boarding the pass shows «Рейс 01» on 2 January and a countdown
- the first flight boards a day early, on Friday 1 January
- the second Saturday is «Рейс 02»
- take-off stamps the time and starts the in-flight timer
- take-off can be cancelled
- landing stamps the time and computes the offline duration
- «Ещё в полёте?» undoes the landing
- take-off time can be corrected on the pass
- a cancelled take-off stays cancelled after a reload
- after a cancelled take-off, the next take-off stamps the new time
- «Ещё в полёте?» survives a reload, and the next landing counts from the first take-off
- the landing time can be corrected on the pass
- a landing corrected to after midnight counts into Sunday
- a take-off corrected to after the landing never gives a negative time
- a landing after midnight still counts the whole flight
- the logbook opens behind the raised shade
- a landed flight with an empty logbook is «ПРИБЫЛ» and counts its hours
- after landing the logbook can still be filled in until the end of Sunday
- a landed flight shows «ПРИБЫЛ» on the Board right after landing, logbook or not
- a flight that took off and never landed stays cancelled, without hours
- «Ещё в полёте?» after landing takes «ПРИБЫЛ» back
- a Saturday skipped before any take-off shows «—» and is not counted (0ffbbb3)
- …its flight card says it was before the calendar started (0ffbbb3)
- from the first take-off on, a skipped Saturday is cancelled and counted; earlier ones stay «—» (0ffbbb3)
- «Отменить взлёт» on the first flight moves the start back: no take-off left, nothing counted (0ffbbb3)
- after a landing, «Ещё в полёте?» and «Отменить взлёт» leave no «ПРИБЫЛ», no hours and no pass
- after «Отменить взлёт» on flight 01 the count starts with flight 02, the first that really took off

## Офлайн-субботы · the last flight of the year @e2e

- on 25 December 2027 the open flight is «Рейс 52»
- after the last flight closes the Saturday tab says all flights are behind you
- …and in English

## Офлайн-субботы · stand time panel @e2e

- the panel shows the stand time and +3 часа / +1 день move it
- «Суббота →» from Saturday 2 January, noon goes to 10:00 on Saturday 9 January
- «Суббота →» from Sunday 3 January goes to 10:00 on Saturday 9 January
- «Суббота →» from Monday 4 January goes to 10:00 on Saturday 9 January
- «Суббота →» walks the boarding days: 31 Dec → Fri 1 Jan → Sat 2 Jan → Sat 9 Jan → Sat 16 Jan
- «Суббота →» from Friday 1 January, noon goes to 10:00 on Saturday 2 January
- «Суббота →» from Saturday 9 January at 8:00 goes to 10:00 the same day

## Офлайн-субботы · guide «Как это работает» @e2e

- closes with ×, is remembered and stays closed after a reload
- closes with Escape, is remembered and stays closed after a reload
- closes with a tap outside the card, is remembered and stays closed after a reload
- a tap inside the card does not close it
- the page underneath cannot be used while it is open
- takes focus when it opens
- opens from the cover link with the keyboard
- Tab goes round inside the guide while it is open
- Shift+Tab goes round inside the guide while it is open
- the rest of the page is inert while the guide is open, and comes back after
- Escape still closes the guide after a few Tabs
- closing with Escape returns focus to the button that opened it
- closing with × returns focus to the button that opened it
- closing with «Понятно» returns focus to the button that opened it
- reopened from the Board, closing returns focus to the Board button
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

## Офлайн-субботы · sheets in the middle on a computer, the settings label (69346f7) @ui

- 1280×800: «Как это работает» opens at the middle
- 700×560: «Как это работает» opens at the middle
- 390×844: «Как это работает» opens at the bottom
- 1280×540: «Как это работает» opens at the bottom
- «Копия ответов и напоминание» is headed by a small red label, like the logbooks

## Офлайн-субботы · languages and address @i18n

- ?lang=en opens the English calendar
- the switch translates tabs, pass and statuses
- the language is remembered by this calendar
- no Russian is left on the English pages
- the she/he switch exists only in Russian
- in the header Она / Он comes first and RU / EN after it, both on the right
- in English RU / EN is alone at the right end of the top row
- «Он» is remembered
- switching language mid-logbook keeps the typed answer
- /subboty/en/ redirects to the English calendar
- a language picked on a ?lang=en page survives a reload: the address follows the switch (fixed 8 Dec 2026)
- switching the language adds no ?lang to an address that had none

## Офлайн-субботы · logbook @e2e

- walks through the questions in order with a progress bar
- every text answer is kept and shown in the finished log
- «Назад» keeps what was written
- «Закрыть» on the first question returns to the porthole
- the pull question offers six reasons as toggles plus free text
- the rating step is labelled with the flight number, not «Суббота» (Б-24)
- …the second Saturday is flight 02 (Б-24)
- …and in English it is «Logbook · Flight 01» (Б-24)
- the rating is a group of five toggles, with a turbulence ↔ soft landing scale
- the surprise envelope slides out of the seat pocket
- a taken-out envelope stays a letter after a reload
- the bonus letter in English
- a log without a bonus answer shows no bonus letter
- «Ко всем рейсам» under a finished flight opens the Board
- «See all flights» in English
- «Изменить» reopens a finished log with its answers
- opened again half-way through the logbook, it goes on from the question where it stopped (Б-49)
- RU: the buttons under a finished flight hold their labels (Б-46)
- EN: the buttons under a finished flight hold their labels
- «Начать рейс заново» asks once more before wiping the flight
- the log can be edited until the end of Sunday (it closes on Monday at 4:00)
- the form of address changes the questions (Она → Он)
- switching Она → Он mid-answer keeps what was typed
- answers are shown as plain text in the finished log and on the Board (no HTML injection)
- a half-written answer survives a reload (fixed 7 Dec 2026: was lost until «Дальше»)
- a half-written answer in a later question survives a reload too
- a half-written answer is kept when the page is hidden (phone locked, app switched)

## Офлайн-субботы · the envelope in the seat pocket @ui

- wiggles now and then so it looks tappable

## Офлайн-субботы · the envelope in the seat pocket @ui › with reduced motion

- stays still

## Офлайн-субботы · a note from last Saturday (Б-32) @e2e

- flight 02 shows the answer to flight 01’s bonus question before take-off
- in English
- no answer to the bonus question, no note
- a blank answer is no note either
- the note stays through the flight and is gone after landing
- a bonus question without the note mark leaves no note: flight 03 after flight 02
- the answer is shown as plain text, never as markup
- end to end: answer the bonus question on flight 01, find it before flight 02

## Офлайн-субботы · offline (the whole point of the calendar) @pwa

- caches itself in a "test-subboty-" cache on the first visit
- a whole flight works with the internet switched off

## Офлайн-субботы · accessibility, layout and visuals @a11y @ui

- cover: no serious WCAG violations
- flight: no serious WCAG violations
- logbook: no serious WCAG violations
- seat pocket and letter: no serious WCAG violations
- the envelope is named with the text it shows (WCAG 2.5.3; fixed 8 Dec 2026) · ru
- the envelope is named with the text it shows (WCAG 2.5.3; fixed 8 Dec 2026) · en
- the pass stack lies under the stand panel (fixed 8 Dec 2026: passes covered «Сначала» on phones)
- the flight card lies above the pass stack
- the flight card closes with Escape and gives focus back to its row
- the flight card «Закрыть» also gives focus back to its row
- Tab stays inside the flight card
- Shift+Tab stays inside the flight card
- the page under the flight card is inert while it is open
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

## Офлайн-субботы · «Поделиться» @e2e

- RU: on the cover, under «Как это работает»: three buttons and variant 1 for Telegram
- EN: on the cover, under «Как это работает»: three buttons and variant 1 for Telegram
- RU: in «Копия ответов и напоминание» on the board
- EN: in «Копия ответов и напоминание» on the board
- «Ещё» hands the share sheet the same message
- without a share sheet «Ещё» reads «Ссылка» and copies the address
- «Инстаграм»: the nearest flight’s boarding pass, 1080×1920, by the share sheet on a phone, saved plus instagram.com on a computer
- the boarding pass is the current or nearest flight’s: on the first Saturday → 01
- the boarding pass is the current or nearest flight’s: on Monday after the first flight closed → 02
- the boarding pass is the current or nearest flight’s: on the second Saturday → 02
- another flight, another boarding pass; the same flight, the same picture
- at 320 px the cover's row fits: labels whole, nothing sticks out
- at 360 px the cover's row fits: labels whole, nothing sticks out
- at 320 px the board's row fits too
- at 360 px the board's row fits too
- after a landing the story is that flight’s real pass, and it stays the latest landed one
- the landed pass changes with a new baggage item and with the language, not with a logbook answer

## Офлайн-субботы · when the browser can’t save @e2e

- storage blocked: a whole flight works for this visit
- storage full: a whole flight works for this visit
- storage full: baggage can be checked in for this visit
- storage blocked: an English link (?lang=en) still opens the English calendar (fixed 8 Dec 2026)
- storage full: an English link (?lang=en) still opens the English calendar (fixed 8 Dec 2026)
- storage full: the logbook warns that the answers can’t be kept (fixed 8 Dec 2026)
- storage blocked: checking baggage in warns too
- the warning in English
- no warning while saving works
- the warning goes away after the first save that works

## Офлайн-субботы · open in two tabs @e2e

- a tab opened later sees the baggage of the first one
- baggage checked in from two open tabs is all kept (fixed 8 Dec 2026)
- a logbook answer is not wiped by baggage checked in from another tab (fixed 8 Dec 2026)
- baggage checked in one tab appears in the other one right away
- a take-off in one tab shows in the other one right away
- typing in the logbook is not interrupted when the other tab saves
- a half-typed baggage item is kept when the other tab saves (fixed 8 Dec 2026, Б-14)
- each tab keeps its own open tab: the Board in one does not switch the other

## Офлайн-субботы · line wrapping (Б-20) @ui

- RU: the guide
- RU: the flight, the board and the baggage
- RU: the logbook after landing
- EN: the guide
- EN: the flight, the board and the baggage
- EN: the logbook after landing
- RU: a dash never starts a line on the cover and in the guide (Б-58)
- a logbook answer is kept exactly as typed

## Офлайн-субботы · data entered in the released version survives the update @e2e @upgrade

- baggage, the logbook answers, the bonus letter and the rating are kept, shown and fit

## Офлайн-субботы · after an update the page is at the same step @e2e @upgrade

- in flight: taken off with baggage, not landed yet
- the logbook half filled in: three answers given, the fourth half typed

## Офлайн-субботы · every step @visual

- English cover
- the first Saturday before take-off, with the boarding pass
- in flight with checked baggage
- landed, the shade still down
- the logbook: a free answer, the pull question with its chips, the envelope, the rating
- the baggage tab
- the board after five flights, and a flight card
- the board on the first Saturday, with the settings card
- the guide, step 2 of 4
- the guide, step 3 of 4
- the guide, step 4 of 4
