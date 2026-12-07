# Test plan: «Год с собой» — A Year With Yourself

365 windows through 2027. Functional behaviour is tested on the placeholder stand (time-shifted to January 2027); the real calendar is tested only before its launch, so no question or theme is ever decoded.

_Scenarios below are generated from the suite (`npm run docs`); each line is one test._

## Год с собой · static checks @seo @pwa

- page basics and social preview _(HTTP)_
- installable: standalone manifests in Russian and English _(HTTP)_
- the service worker caches under its own "god-" prefix and only cleans that prefix _(HTTP)_
- every precached file exists _(HTTP)_
- the English share page has its own preview _(HTTP)_
- the stand is hidden from search engines and has its own manifest and cache _(HTTP)_
- the hub does not link to the stand _(HTTP)_

## Год с собой · static checks @seo @pwa › content integrity @spoiler-guarded

- every scrambled entry of /god-s-soboy/ decodes, in both languages (nothing printed) _(HTTP)_
- every scrambled entry of /test/god-s-soboy/ decodes, in both languages (nothing printed) _(HTTP)_

## Год с собой (live) · before launch @e2e @smoke

- opens with the real title, no stand marks and indexable
- countdown on 2026-12-1 shows the right number of days
- countdown on 2026-12-7 shows the right number of days
- countdown on 2026-12-15 shows the right number of days
- countdown on 2026-12-29 shows the right number of days
- countdown on 2026-12-31 shows the right number of days
- the English countdown
- every January window is locked
- knocking on a window says when the calendar starts
- the theme of January stays hidden until it starts
- February says it opens on 1 February 2027
- nothing is stored before launch, not even a start date
- the book waits for 1 January
- install and reminder hints are offered before launch
- a reminder downloaded early starts on launch day
- backups from before launch are refused
- «Все календари» leads to the hub
- no serious WCAG violations before launch
- nothing overflows horizontally
- visual: the calendar before launch @visual

## Год с собой · accessibility and layout @a11y

- calendar view has no serious WCAG violations
- an open window has no serious WCAG violations
- the book has no serious WCAG violations
- English page has no serious WCAG violations
- every door is a button with a spoken label
- progress is announced politely to screen readers
- form fields in a window have labels
- a window can be opened and answered with the keyboard only
- nothing overflows horizontally in the calendar, window and book
- controls are big enough to tap
- visible text is part of every button name: RU/EN, month tabs and day doors (WCAG 2.5.3)
- every day door is named with the number it shows (fixed 7 Dec 2026)
- the grid keeps 7 equal columns on every screen

## Год с собой · backup and restore @e2e

- «Сохранить копию» downloads a JSON backup of the year
- a backup restores answers on a "new device"
- a round trip (save → clear → load) brings everything back
- restoring merges: the newer answer for the same day wins
- restoring merges: a newer answer from the backup replaces the local one
- the earliest personal start is kept when merging
- entries with dates outside the backup year are ignored
- rejects not JSON at all with a clear message
- rejects JSON of another app with a clear message
- rejects a backup for a year before the launch with a clear message
- rejects a backup from the future with a clear message
- rejects an empty object with a clear message
- rejects JSON null with a clear message
- the file picker accepts JSON only
- the same file can be loaded twice in a row

## Год с собой · book of the year @e2e

- the book is disabled and explains itself while empty
- opening a window without answering keeps the book empty
- the button counts 1 ответ
- the button counts 2 ответа
- the button counts 5 ответов
- the book opens as a dialog with one entry per answered day
- the book closes with button
- the book closes with Escape
- the book closes with backdrop
- a new answer appears in the book without reopening the page
- «Скопировать текст» copies the whole year as Markdown
- copying falls back to execCommand when the Clipboard API is missing
- copying reports a failure honestly
- «Скачать файл .md» downloads the year as Markdown
- the Markdown export lists days in date order

## Год с собой · month grid @e2e

- on 1/1/2027 exactly 1 window(s) can be opened
- on 1/2/2027 exactly 2 window(s) can be opened
- on 1/3/2027 exactly 3 window(s) can be opened
- on 1/4/2027 exactly 4 window(s) can be opened
- on 1/5/2027 exactly 5 window(s) can be opened
- on 1/6/2027 exactly 6 window(s) can be opened
- on 1/7/2027 exactly 7 window(s) can be opened
- on 1/8/2027 exactly 8 window(s) can be opened
- on 1/9/2027 exactly 9 window(s) can be opened
- on 1/10/2027 exactly 10 window(s) can be opened
- on 1/11/2027 exactly 11 window(s) can be opened
- on 1/12/2027 exactly 12 window(s) can be opened
- on 1/13/2027 exactly 13 window(s) can be opened
- on 1/14/2027 exactly 14 window(s) can be opened
- on 1/15/2027 exactly 15 window(s) can be opened
- on 1/16/2027 exactly 16 window(s) can be opened
- on 1/17/2027 exactly 17 window(s) can be opened
- on 1/18/2027 exactly 18 window(s) can be opened
- on 1/19/2027 exactly 19 window(s) can be opened
- on 1/20/2027 exactly 20 window(s) can be opened
- on 1/21/2027 exactly 21 window(s) can be opened
- on 1/22/2027 exactly 22 window(s) can be opened
- on 1/23/2027 exactly 23 window(s) can be opened
- on 1/24/2027 exactly 24 window(s) can be opened
- on 1/25/2027 exactly 25 window(s) can be opened
- on 1/26/2027 exactly 26 window(s) can be opened
- on 1/27/2027 exactly 27 window(s) can be opened
- on 1/28/2027 exactly 28 window(s) can be opened
- on 1/29/2027 exactly 29 window(s) can be opened
- on 1/30/2027 exactly 30 window(s) can be opened
- on 1/31/2027 exactly 31 window(s) can be opened
- windows before your first visit are optional, not missed
- the first visit date is remembered as the personal start
- on 1 January nothing is "early" and the legend hides that state
- 1 January 2027 is a Friday: the grid starts in the 5th column
- weekday header runs Monday to Sunday
- door numbers match their dates
- a locked window shakes and says when it opens
- locked-window messages rotate between four playful lines
- the toast disappears by itself
- only January can be viewed: later months are locked tabs
- a locked month says when it opens and keeps January on screen
- month arrows are disabled at the edges of what is viewable
- the progress bars show one bar per month with an accessible label
- the month theme is shown once the month has started
- the stand stops at 31 January
- a new day unlocks the next window without a manual reload
- the midnight reload waits until an open window is closed

## Год с собой · languages and forms of address @i18n

- Russian is the default, whatever the browser language
- ?lang=en opens the English calendar and remembers it
- the switch translates months, weekdays, counters and labels
- the English page has no Russian left in it
- switching language rewrites the install manifest and home-screen title
- answers and opened windows survive a language switch
- the open window covers the switch, so the language cannot change mid-answer
- a ?lang link is rewritten when switching so it can be shared
- locked-window messages are translated
- the stand keeps its language apart from the real calendars
- the privacy list says visits are counted only anonymously, in both languages
- /god-s-soboy/en/ redirects to the English calendar and keeps the #hash
- a language picked on the page survives a reload of a ?lang=en address (the address follows the switch)

## Год с собой · languages and forms of address @i18n › she / he (Она / Он)

- Russian texts default to the feminine form
- «Он» switches every gendered text to the masculine form and is remembered
- no unresolved {a\|b} template is ever shown
- the Она / Он switch needs no caption: its group is named for screen readers only
- the switch is hidden in English, which has no gendered forms

## Год с собой · monthly letter @e2e

- before the month ends the card only promises something
- on the last day of January the letter tools appear
- asks for at least three answered windows first
- copies the request together with the month’s answers
- a pasted letter is saved and shows up in the book
- the Markdown export includes the letter

## Год с собой · offline (service worker) @pwa

- registers its own service worker scoped to the stand
- precaches the app shell in a "test-god-" cache
- opens without internet after the first visit
- an update never deletes another calendar’s offline copy

## Год с собой · daily reminder (.ics) @e2e

- downloads a valid iCalendar file with a daily repeating event
- defaults to 21:00 starting today
- uses the chosen time 07:30
- uses the chosen time 00:05
- uses the chosen time 23:59
- uses the chosen time 12:00
- an empty time falls back to 21:00
- links to the calendar page without leftover query parameters
- the English reminder is in English and opens the English page
- every UID is unique

## Год с собой · stand smoke @smoke

- opens on its stand day with the full January grid
- is clearly marked as a test stand and hidden from search engines
- a window can be opened, answered and closed
- «Все календари» leads back to the hub

## Год с собой · visual snapshots @visual

- calendar on 5 January with one answered window
- month grid only
- an open window
- the book
- English calendar

## Год с собой · a window @e2e › with animations

- opening plays sparks first and shows the sheet after ~0.8 s

## Год с собой · a window @e2e › with reduced motion

- opens instantly with no sparks
- the window is a dialog named after its title, with the date on top
- a fresh window invites to write and saves by itself
- opening marks the door as open and counts it
- an answered door is marked and its label says so
- a whitespace-only answer does not count
- answers survive a reload
- answers are stored on the device under the stand key
- closes with × and returns focus to the door
- closes with Готово and returns focus to the door
- closes with Escape and returns focus to the door
- closes with backdrop and returns focus to the door
- the page behind does not scroll while a window is open
- clicking an opened door reopens it straight away
- opened windows link to each other with ‹ › buttons
- an optional (early) window can still be opened
- several windows can be answered in one session
- long answers with emoji, quotes and HTML stay plain text
- every field type in a window can be filled
