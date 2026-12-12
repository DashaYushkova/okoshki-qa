# Test plan: «Год с собой» — A Year With Yourself

365 windows through 2027. Functional behaviour is tested on the placeholder stand (time-shifted to January 2027); the real calendar is tested only before its launch, so no question or theme is ever decoded.

_Scenarios below are generated from the suite (`npm run docs`); each line is one test._

## General

- Год с собой: the stand and production run the same code; what waits for its release is listed by name @parity _(HTTP)_
- Год с собой: production carries nothing from the stand (links, badge, storage prefix, stand helpers, noindex) @parity _(HTTP)_
- Год с собой: a new service worker takes over at once and cleans only its own old caches @pwa _(HTTP)_
- Год с собой: a release reaches someone who already has the calendar: new page on the next visit, offline too @pwa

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

## Год с собой · every real window fits the screen @spoiler-guarded

- RU: all 365 windows of 2027 fit (dates only, nothing printed)
- EN: all 365 windows of 2027 fit (dates only, nothing printed)

## Год с собой (live) · the launch on 1 January 2027 @e2e @smoke

- at midnight the page reloads by itself: window 1 is today’s, the other 30 and February stay locked
- RU: on 1 January window 1 opens, saves the answer by itself and counts as opened and answered
- EN: on 1 January window 1 opens, saves the answer by itself and counts as opened and answered
- the answer survives a reload and the window opens again with it
- a locked window answers a knock with a message and opens nothing
- on 2 January window 2 is today’s and window 1, missed, can still be opened
- yesterday’s window has no › to today’s until today’s is opened from the calendar (Б-47: by design)
- on 1 February the February tab opens with 28 windows, the 1st today’s and the rest locked
- the book: after one answer it opens with one entry and closes again
- a backup taken on 1 January holds the answer and the start date, and a new device takes it back
- with window 1 open nothing sticks out sideways, and the page asks no other site for anything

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
- RU: a calendar app reads the reminder «Год с собой: окошко дня», daily from launch day, lines folded (Б-50)
- EN: a calendar app reads the reminder «A Year With Yourself: today’s window», daily from launch day, lines folded (Б-50)
- backups from before launch are refused
- «Все календари» leads to the hub
- no serious WCAG violations before launch
- nothing overflows horizontally
- visual: the calendar before launch @visual

## Год с собой (live) · the «Письмо» card (Б-23) @ui

- it is the first card next to the book, highlighted, with a decorative envelope

## Год с собой (live) · line wrapping before launch (Б-20) @ui

- RU: no word hangs at a line end, 320–1920 px
- EN: no word hangs at a line end, 320–1920 px

## Год с собой (live) · «Поделиться» @e2e

- RU: the card, its three buttons and a Telegram message with the real address
- EN: the card, its three buttons and a Telegram message with the real address
- «Ещё» hands the share sheet the same message
- without a share sheet «Ещё» reads «Ссылка» and copies the real address
- «Инстаграм»: the cover as a 1080×1920 story, by the share sheet on a phone, saved plus instagram.com on a computer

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

## Год с собой · keyboard focus in dialogs (fixed 8 Dec 2026, Б-17) @a11y

- Tab and Shift+Tab stay inside an open window, and the page behind it is inert
- closing the window gives the focus back to its door and wakes the page up
- Tab and Shift+Tab stay inside the open book; closing it returns to «Открыть книгу»
- the focus stays on the same month button when another tab saves (fixed 8 Dec 2026, Б-26)
- …and when the book is redrawn 400 ms after a save in this tab (Б-26)
- Enter on a month button shows that month and keeps the focus on its button (Б-26)
- if the focused month disappears, the focus goes to the chosen month (Б-26)
- the focus stays on the page when the last answer is erased in another tab (fixed 9 Dec 2026, Б-30)
- with answers left, closing the book gives the focus back to «Открыть книгу» (Б-30)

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
- each month has its own background scene, redrawn for a new screen size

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
- in the header RU / EN comes first and Она / Он right after it, both on the left
- Tab goes through RU, EN, then Она, Он
- in English RU / EN stays where it was, Она / Он is hidden
- the switch is hidden in English, which has no gendered forms

## Год с собой · kinds of windows @e2e

- 1 January, Sundays, the 29th–31st and weekdays each carry their own kind
- 31 January is a Sunday, but the end of the month wins
- every window kind has its kind in English too

## Год с собой · book month chips and clearing answers @e2e

- the book has a chip for January with the number of answers
- clearing an answer takes it out of the counters, the door and the book

## Год с собой · far from Tbilisi @e2e

- the new window opens at the visitor’s own midnight (New York)

## Год с собой · the letter card (Б-23) @ui

- it is the first card of the side column
- on a phone it comes right after the book, above the other cards
- it is highlighted, with a decorative envelope that does not cover the title
- the envelope rocks, and stands still with reduced motion
- before the last day of the month the envelope is closed; on the last day it opens
- the card keeps its texts and controls in English

## Год с собой · the letter card (Б-23) @ui › with reduced motion

- nothing in the card moves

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

## Год с собой · the reminder as a calendar app reads it @e2e

- one event every day at the chosen time, local time, with an alert at that minute

## Год с собой · the reminder time sits in the middle of its field (3b4a03a) @ui

- 44 px high, no vertical padding, a 41 px line; the time centred vertically

## Год с собой · «Поделиться» @e2e

- RU: a card with the three buttons and the Telegram message
- EN: a card with the three buttons and the Telegram message
- «Ещё» hands the share sheet the same message
- without a share sheet «Ещё» reads «Ссылка» and copies the address
- «Инстаграм»: the cover as a 1080×1920 story, by the share sheet on a phone, saved plus instagram.com on a computer
- a phone whose share sheet takes no files saves the picture instead
- nothing of the visitor goes out: the message and the picture are the same with and without answers
- at 320 px the three buttons stay inside the card and nothing sticks out

## Год с собой · stand smoke @smoke

- opens on its stand day with the full January grid
- is clearly marked as a test stand and hidden from search engines
- a window can be opened, answered and closed
- «Все календари» leads back to the stands’ hub /test/ (since site 38ce5eb)

## Год с собой · when the browser can’t save @e2e

- storage blocked: the calendar still opens and windows can be answered
- storage blocked: the window says it can’t save and suggests copying the answer
- storage full: the calendar still opens and windows can be answered
- storage full: the window says it can’t save and suggests copying the answer
- storage blocked: the warning in English
- storage blocked: an English link (?lang=en) still opens the English calendar (fixed 8 Dec 2026)
- storage full: an English link (?lang=en) still opens the English calendar (fixed 8 Dec 2026)
- storage blocked: Она / Он and RU / EN still switch for this visit

## Год с собой · open in two tabs @e2e

- a tab opened later sees the answers written in the first one
- answers written in two open tabs are both kept (fixed 8 Dec 2026)
- an answer written in one tab shows up in the other one right away, without a reload
- the real calendar and the stand do not mix, even in two tabs

## Год с собой · the locked message layout (stand) @ui

- 320 px, RU: the message about a locked month is centred and uses the width
- 390 px, RU: the message about a locked month is centred and uses the width
- 390 px, EN: the message about a locked month is centred and uses the width
- 1280 px, RU: the message about a locked month is centred and uses the width

## Год с собой · line wrapping (Б-20) @ui

- RU: the calendar page
- RU: the counter keeps its number with the next word, also after it changes (Б-21)
- RU: an open window
- RU: the book
- EN: the calendar page
- EN: the counter keeps its number with the next word, also after it changes (Б-21)
- EN: an open window
- EN: the book
- an answer is kept exactly as typed: no no-break spaces get into it

## Год с собой · data entered in the released version survives the update @e2e @upgrade

- answers of six windows, a monthly letter and the form of address are kept, shown and fit

## Год с собой · visual snapshots @visual

- calendar on 5 January with one answered window
- month grid only
- an open window
- the book
- English calendar

## Год с собой · more screens @visual

- a Sunday window (3 January)
- a window addressed to «Он»
- an English window
- a window with every field filled in and the save line
- the locked-month message (17eeb75)
- the letter card on 5 January
- the letter card on 31 January
- the cards on the side: take it with you, backup, reminder
- the stand panel and the month tabs
- the whole page on 31 January with a month of answers
- February on the stand
- the book with three months
- 2028 with the year switch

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

## Год с собой · moving between windows @e2e

- a single opened window has neither ‹ nor ›
- the newest opened window has no ›, the oldest no ‹
- today is the end of the road: yesterday leads to today, today leads nowhere new
- yesterday’s window has no › to today’s until today’s is opened from the calendar (Б-47: by design)
- there and back: ‹ then › returns to the same window, answers stay in both
- windows that were never opened are skipped
- moving focuses the new window’s heading, and the buttons work from the keyboard
- in English the buttons carry English dates
- ‹ › never lead to a window that is still locked (fixed 8 Dec 2026)

## Год с собой · stand date panel @e2e

- the panel shows the stand day and its buttons move it
- «Сначала» wipes the stand and goes back to 1 January 2027
- the panel does not cover the bottom of the page

## Год с собой · new months @e2e

- on 1 February the February tab opens, March stays locked, January stays readable
- February 2027 has 28 windows and none for the 29th–31st
- the theme of a month shows once it has started
- a new month starts at midnight while the page stays open (fixed 8 Dec 2026, Б-13)
- leaving the page keeps the stand time, with seconds, and it opens from there
- a day with seconds in the key is accepted
- a button of the panel still sets its day exactly
- the progress bars fill month by month

## Год с собой · moving between windows over a month border @e2e

- › from 31 January leads to 1 February and switches the month

## Год с собой · windows that look back @e2e

- 1 April shows the answer from 1 January
- 1 April without an answer on 1 January shows no history
- 31 December shows all four earlier answers, unfolded
- 30 December brings back the fourth Sunday of January
- 30 December without that Sunday’s answer shows no reference

## Год с собой · letters and the book across months @e2e

- on the last day of April the letter offers every month that has ended
- on 31 December the letter about the whole year is offered too
- the year letter asks for at least ten answered windows
- a month letter and the year letter are kept apart and show in the book
- the book has a chip per month with answers, and a chip shows only its month

## Год с собой · the year switch @e2e

- in 2028 a 2027 / 2028 switch appears and opens last year’s answers
- on 1 January 2028 the new year starts from zero, out of 366, and 2027 stays one switch away
- February 2028 has 29 windows, and the 29th opens with its question
- 31 December 2028 is window 366, and the year letter is about «Весь 2028 год»
- with answers in one year only there is no year switch
