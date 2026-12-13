# Test plan: «Слово дня» — Word of the Day

A tear-off calendar for 2027: tearing by keyboard and pointer, one sheet per day, going back, catching up, favourites, three visual styles with their own icons and sounds, languages, offline mode. The real calendar is tested only on its closed cover and after the year ends.

_Scenarios below are generated from the suite (`npm run docs`); each line is one test._

## General

- Слово дня: the stand and production run the same code; what waits for its release is listed by name @parity _(HTTP)_
- Слово дня: production carries nothing from the stand (links, badge, storage prefix, stand helpers, noindex) @parity _(HTTP)_
- Слово дня: a new service worker takes over at once and cleans only its own old caches @pwa _(HTTP)_
- Слово дня: a release reaches someone who already has the calendar: new page on the next visit, offline too @pwa

## Слово дня · static checks @seo @pwa

- page basics and social preview _(HTTP)_
- stand: the description says «…с вдохновляющей фразой и милой иллюстрацией.» (og tags live on the real page) _(HTTP)_
- the social preview has og:url and the image size and description (fixed 7 Dec 2026) _(HTTP)_
- manifest.webmanifest is valid and uses icon-192.png _(HTTP)_
- manifest-en.webmanifest is valid and uses icon-192.png _(HTTP)_
- manifest-neon.webmanifest is valid and uses icon-neon-192.png _(HTTP)_
- manifest-neon-en.webmanifest is valid and uses icon-neon-192.png _(HTTP)_
- manifest-glass.webmanifest is valid and uses icon-glass-192.png _(HTTP)_
- manifest-glass-en.webmanifest is valid and uses icon-glass-192.png _(HTTP)_
- self-hosted fonts (no third party) are all reachable _(HTTP)_
- the service worker caches under "slovo-" and precaches files that exist _(HTTP)_
- home-screen icons exist for every style _(HTTP)_
- the stand is hidden from search engines and uses its own cache _(HTTP)_

## Слово дня · static checks @seo @pwa › content integrity @spoiler-guarded

- /slovo-dnya/: every sheet decodes in both languages and has a known picture and colour (nothing printed) _(HTTP)_
- /test/slovo-dnya/: every sheet decodes in both languages and has a known picture and colour (nothing printed) _(HTTP)_

## Слово дня · every sheet fits (stand) @ui

- paper, RU: all 31 stand sheets fit
- paper, EN: all 31 stand sheets fit
- neon, RU: all 31 stand sheets fit
- neon, EN: all 31 stand sheets fit
- glass, RU: all 31 stand sheets fit
- glass, EN: all 31 stand sheets fit
- the check itself notices a phrase that cannot fit

## Слово дня · every real sheet fits @spoiler-guarded

- paper, RU: all 365 sheets of 2027 fit (dates only, nothing printed)
- paper, EN: all 365 sheets of 2027 fit (dates only, nothing printed)
- neon, RU: all 365 sheets of 2027 fit (dates only, nothing printed)
- neon, EN: all 365 sheets of 2027 fit (dates only, nothing printed)
- glass, RU: all 365 sheets of 2027 fit (dates only, nothing printed)
- glass, EN: all 365 sheets of 2027 fit (dates only, nothing printed)

## Слово дня · the date line on a narrow sheet (Б-19, site a00ebe6) @ui

- in Neon on the narrowest phones the weekday goes to its own line, without the dot
- the date wraps only when one line cannot fit at 10 px with 12 px margins, and keeps its dot on one line
- paper, on this screen: the date is never smaller than 10 px (Б-33, Б-36)
- neon, on this screen: the date is never smaller than 10 px (Б-33, Б-36)
- glass, on this screen: the date is never smaller than 10 px (Б-33, Б-36)
- neon on 320×568: the date is fitted to the 10 px floor and the weekday has its own line (Б-33)
- glass on 320×568: the date is fitted to the 10 px floor and the weekday has its own line (Б-33)
- glass on a short 375×667 phone: the date is raised to 10 px and fits, on one line or two (Б-36)
- glass on a short 393×659 phone: the date is raised to 10 px and fits, on one line or two (Б-36)
- glass on a tall phone (390×844) keeps its own size, above 10 px (Б-36)
- on a tall phone (393×852) the Neon date stays on one line with its dot

## Слово дня (live) · the start on 1 January 2027 @e2e @smoke

- on 1 January the cover tears off and the 1 January sheet is on top, with its heart and «Скопировать фразу»
- the same with a pointer: pulling the cover down starts the year
- today’s sheet stays on: tearing it nudges and says the next one comes tomorrow
- after midnight the 2 January sheet can be torn to, without a reload
- a first visit on 3 January starts from today’s sheet
- back after three days: the old sheet is on top, «Сразу к сегодняшнему листку» brings today’s
- the heart keeps today’s sheet in «Избранное» after a reload
- «Скопировать фразу» copies something and says «Скопировано», without tearing the sheet
- in English the date line and the hint are English
- 320 px: with the first sheet on top nothing sticks out sideways
- 390 px: with the first sheet on top nothing sticks out sideways
- 1280 px: with the first sheet on top nothing sticks out sideways

## Слово дня (live) · «Поделиться» on the cover @e2e

- RU: three labelled buttons, and Telegram gets the calendar’s line with the real address
- EN: three labelled buttons, and Telegram gets the calendar’s line with the real address
- «Ещё» hands the share sheet the same message
- without a share sheet «Ещё» reads «Ссылка» and copies the real address
- «Инстаграм»: the cover as a 1080×1920 PNG, by the share sheet on a phone, saved plus instagram.com on a computer

## Слово дня (live) · before 2027 @e2e @smoke

- shows a closed cover that opens on 1 January
- the cover has no «Скопировать фразу» button: there is no phrase on it (site 743e1ad)
- at midnight on 1 January the cover opens without a reload (no sheet is shown)
- the cover cannot be torn early: it nudges and repeats the date
- the English cover
- styles can be tried on the cover
- favourites are empty before the year starts
- Escape closes the favourites and the style sheet, the focus goes back (Б-28)
- «Все календари» leads to the hub in the same language
- no serious WCAG violations on the cover
- nothing overflows
- the language switch is fully on screen on the cover
- visual: the closed cover @visual

## Слово дня (live) · after 2027 @e2e

- in 2028 the pad is empty and says goodbye to the year
- the goodbye in English

## Слово дня (live) · line wrapping on the cover (Б-20) @ui

- RU: no word hangs at a line end, 320–1920 px
- EN: no word hangs at a line end, 320–1920 px

## Слово дня · copy the phrase @e2e

- a copy button sits left of the heart, the same size, with a name
- it copies the phrase only, in one line
- the key word goes in capitals and the three parts are joined by single spaces
- «Скопировано» for two seconds, the icon turns into a tick and back (bug 52: was «Фраза скопирована»)
- the tick stays visible in place of the copy icon (fixed 8 Dec 2026, Б-15)
- the button keeps the keyboard focus after copying, so Space does not tear the sheet (fixed 8 Dec 2026, Б-15)
- copying never tears the sheet and never sets the heart
- Enter on the focused button copies too, without tearing
- Space on the focused button copies too, without tearing
- Space on the focused heart presses the heart instead of tearing the sheet
- Space with no button in focus still tears the sheet
- without the Clipboard API it falls back to execCommand and still says copied
- when copying fails it says so and keeps the copy icon
- in English: the name and both messages
- in English a failed copy says «Couldn’t copy»
- the cover has no copy button
- a sheet of an earlier day has the button too
- a sheet opened from the favourites has the button alone, at the right edge, and it copies
- text on the page still cannot be selected

## Слово дня · the copy message fits the sheet (Б-52, Б-56) @ui

- «Скопировано» stays inside the sheet on one line, short screens included, and so does the copy error: paper RU
- "Copied" stays inside the sheet on one line, short screens included, and so does the copy error: paper EN
- «Скопировано» stays inside the sheet on one line, short screens included, and so does the copy error: neon RU
- "Copied" stays inside the sheet on one line, short screens included, and so does the copy error: neon EN
- «Скопировано» stays inside the sheet on one line, short screens included, and so does the copy error: glass RU
- "Copied" stays inside the sheet on one line, short screens included, and so does the copy error: glass EN

## Слово дня · the copy message plate (Б-56) @ui

- a light plate in the tone of the style, text contrast at least 4.5:1, the copy error on the same plate: paper
- a light plate in the tone of the style, text contrast at least 4.5:1, the copy error on the same plate: neon
- a light plate in the tone of the style, text contrast at least 4.5:1, the copy error on the same plate: glass

## Слово дня · favourites @e2e

- the heart saves today’s sheet and shows a counter
- pressing the heart again removes it
- pressing the heart never tears the sheet
- favourites from several days add up and survive a reload
- the favourites sheet explains how to add one while empty
- saved sheets are listed as minis in date order
- a mini opens the full sheet; «Назад» returns to the list
- a sheet can be removed and restored from its full view
- «Убрать» takes the sheet out of the saved favourites, «Вернуть» puts it back in date order
- a sheet taken out stays out after «Назад» and after a reload
- putting today’s sheet back lights its heart again
- EN: «Remove from favorites» and «Add back to favorites»
- removing today’s sheet from the list also clears its heart
- the favourites sheet closes with its button and the backdrop
- keys are ignored while a sheet is open (no accidental tearing)
- stand favourites never show up on the real hub

## Слово дня · a long «Избранное» (69346f7) @ui

- only the sheets scroll; the head stays and «Закрыть» stays on screen
- paper: the blend layers hide while «Избранное» or a sheet from it is open
- neon: the blend layers hide while «Избранное» or a sheet from it is open

## Слово дня · more ways to tear @e2e

- a swipe to the side tears the sheet off
- a pull upwards tears it off too
- a quick short flick tears it off
- the same short distance, slowly, springs back
- a torn sheet flies away and leaves one sheet on the pad
- tearing and the heart give a short vibration on phones that have one

## Слово дня · the last sheet and new days @e2e

- on the last day of the stand today’s sheet says it is the last one
- coming back to the tab after midnight unlocks the next sheet at once
- the pad gets thinner as the month goes, and nothing is left under the last sheet

## Слово дня · the voice of each style @e2e

- paper: tearing plays its own kind of note
- neon: tearing plays its own kind of note
- glass: tearing plays its own kind of note

## Слово дня · neon on a turned phone @ui

- the synthwave scene is redrawn for the new shape of the screen

## Слово дня · keys while a sheet is open @e2e

- → and Space do nothing to the pad while the style sheet is open
- …nor while a sheet from the favourites is open

## Слово дня · languages @i18n

- Russian browser → Russian calendar
- switching to EN translates the date line, buttons and links
- the choice is stored in the shared language key
- ?lang=en wins over a saved Russian choice
- English hints and cover
- the English catch-up button
- switching language while favourites are open re-renders them
- the style sheet is translated
- a language picked on a ?lang=en page survives a reload: the address follows the switch (fixed 8 Dec 2026)
- switching the language adds no ?lang to an address that had none

## Слово дня · languages @i18n › English browser

- → English calendar (unlike «Год с собой», this one follows the browser)

## Слово дня · closing the sheets every way @e2e

- a sheet opened from the favourites closes with its backdrop and the list stays open
- the style sheet closes with its backdrop, keeping the style
- after closing a sheet the pad tears again with the keyboard
- Escape closes the favourites and gives the focus back to the button that opened it (Б-28)
- Escape closes the style sheet and gives the focus back to the button that opened it (Б-28)
- Escape on a sheet opened from the favourites goes back to the favourites, a second Escape closes them (Б-28)
- Escape with nothing open changes nothing: the sheet stays, no favourite, no sheet opens (Б-28)
- after Escape the pad tears again with the keyboard (Б-28)

## Слово дня · a drag the browser cancels @e2e

- a pull past about 75 px tears the sheet without waiting for the finger to lift
- a cancelled touch after a tiny move puts the sheet back
- a cancelled touch after a longer pull counts as a flick and tears (phones cancel fast flicks)
- the same 40 px released slowly springs back instead

## Слово дня · with motion on @e2e

- the torn sheet flies away and the next one is ready
- a short pull springs back with motion too

## Слово дня · the stand panel (Б-29) @e2e

- a labelled panel at the bottom shows the stand date; the corner badge is gone
- «+1 день» moves the stand a day on, and the next sheet can be torn
- «Месяц →» goes to the first of the next month at noon
- «Сначала» wipes the stand and starts from 1 January at noon, on the cover
- a stand day written before loading opens the stand on that day
- in English, and the labels follow the language switch at once
- the calendar stays above the panel: the toolbar is not covered
- the panel covers no control of the calendar, paper (fixed 8 Dec 2026, Б-31)
- the panel covers no control of the calendar, neon (fixed 8 Dec 2026, Б-31)
- paper: share row → 12 px → «Сразу к сегодняшнему листку» → 12 px → the panel (П-6, Б-51)
- neon: share row → 12 px → «Сразу к сегодняшнему листку» → 12 px → the panel (П-6, Б-51)
- glass: share row → 12 px → «Сразу к сегодняшнему листку» → 12 px → the panel (П-6, Б-51)
- a mouse click on «перейти сразу» works on a 1280×720 laptop (Б-31)

## Слово дня · offline (service worker) @pwa

- precaches every style, icon and font in a "test-slovo-" cache
- opens and tears without internet after the first visit

## Слово дня · accessibility and layout @a11y @ui

- a sheet has no serious WCAG violations
- the favourites sheet has no serious WCAG violations
- neon style keeps text readable (no contrast violations)
- glass style keeps text readable (no contrast violations)
- the page is no wider than the phone, hint included (fixed 7 Dec 2026)
- the language switch is fully on screen
- all toolbar buttons have names
- the whole calendar fits the screen without scrolling
- the key word always fits inside its sheet
- controls are big enough to tap
- the page itself never scrolls on touch devices (the pad is dragged instead)

## Слово дня · keyboard focus in dialogs (fixed 8 Dec 2026, Б-17) @a11y

- the favourites sheet keeps the focus and gives it back to «Избранное»
- a sheet opened from the favourites keeps the focus too
- the style sheet keeps the focus and gives it back to «Стиль»

## Слово дня · «Поделиться» @e2e

- RU: three buttons in a row of their own, labelled, with icons
- EN: three buttons in a row of their own, labelled, with icons
- RU: Telegram gets the phrase on top, an empty line and the address, and follows the sheet
- EN: Telegram gets the phrase on top, an empty line and the address, and follows the sheet
- RU: on the cover Telegram gets the calendar’s line, an empty line and the address
- EN: on the cover Telegram gets the calendar’s line, an empty line and the address
- the link is right before any tap too (a long press, a copied link)
- «Ещё» hands the share sheet the same message
- without a share sheet «Ещё» reads «Ссылка» and copies the address
- «Инстаграм»: the page on top as a 1080×1920 PNG, by the share sheet on a phone, saved plus instagram.com on a computer
- the story picture follows the page on top
- at 320 px the row fits: labels whole, nothing sticks out
- at 360 px the row fits: labels whole, nothing sticks out

## Слово дня · when the browser can’t save @e2e

- storage blocked: sheets tear and the heart works for this visit
- storage blocked: an English link (?lang=en) opens the English calendar
- storage full: sheets tear and the heart works for this visit
- storage full: an English link (?lang=en) opens the English calendar
- storage blocked: the heart warns that favourites can’t be kept (fixed 8 Dec 2026)
- storage full: the heart warns that favourites can’t be kept (fixed 8 Dec 2026)
- the warning in English
- no warning while saving works
- the warning goes away after the first save that works

## Слово дня · open in two tabs @e2e

- a tab opened later sees the favourites of the first one
- favourites added in two open tabs are both kept (fixed 8 Dec 2026)
- a heart pressed in one tab shows in the other one right away: counter and sheet

## Слово дня · styles and sound @e2e

- the style sheet offers three looks and marks the current one
- «Бумага» restyles the page, its icons and install manifest
- «Бумага» is remembered after a reload
- «Неон» restyles the page, its icons and install manifest
- «Неон» is remembered after a reload
- «Стекло» restyles the page, its icons and install manifest
- «Стекло» is remembered after a reload
- neon paints a synthwave scene with two palms
- glass floats five colour blobs behind the pad
- paper has a plain background
- English + neon uses the English neon manifest
- an unknown stored style falls back to paper
- choosing a style keeps the sheet and favourites
- the style sheet closes with its button

## Слово дня · styles and sound @e2e › sound

- is on by default and tearing plays a tone
- muting is remembered and silences tearing and hearts
- a missing Web Audio API never breaks tearing

## Слово дня · tearing sheets @e2e

- on 1 January a first-time visitor sees the cover
- a first-time visitor on 1/2 lands right on today’s sheet
- a first-time visitor on 1/5 lands right on today’s sheet
- a first-time visitor on 1/10 lands right on today’s sheet
- a first-time visitor on 1/20 lands right on today’s sheet
- a first-time visitor on 1/31 lands right on today’s sheet
- sheet 1 January 2027 shows пятница
- sheet 2 January 2027 shows суббота
- sheet 3 January 2027 shows воскресенье
- sheet 4 January 2027 shows понедельник
- sheet 5 January 2027 shows вторник
- sheet 6 January 2027 shows среда
- sheet 7 January 2027 shows четверг
- ArrowRight tears the cover off and shows 1 January
- Space tears the cover off and shows 1 January
- pulling the cover down with the pointer tears it off
- a short pull springs back instead of tearing
- a tap nudges the cover; the hint under it stays empty, the cover says it (a8741a9)
- today’s sheet cannot be torn before tomorrow
- pulling today’s sheet springs back with the same message
- a new day unlocks the next sheet while the page stays open
- tearing from the cover to today takes exactly one sheet per day
- each torn sheet leaves a stub on the binding
- the first tear stops the hint from showing again
- the torn position is remembered after a reload
- a stored position in the future is clamped to today
- garbage in storage falls back to today’s sheet

## Слово дня · tearing sheets @e2e › going back

- the ↩ button puts the previous sheet back
- ← does the same from the keyboard
- the cover cannot be put back once the year has started
- a sheet put back can be torn again

## Слово дня · tearing sheets @e2e › catching up

- three or more days behind offers to skip to today’s sheet
- 3 behind: the same words, no count
- 4 behind: the same words, no count
- 21 behind: the same words, no count
- it sits on screen, 12 px under the share row, over nothing else
- two days behind shows no catch-up button

## Слово дня · line wrapping (Б-20) @ui

- RU: the cover and its hint
- RU: a sheet, the catch-up button and the toolbar
- RU: the favourites and the style sheet
- EN: the cover and its hint
- EN: a sheet, the catch-up button and the toolbar
- EN: the favourites and the style sheet
- «Скопировать фразу» still copies ordinary spaces

## Слово дня · what was saved in the released version survives the update @e2e @upgrade

- favourites, the torn sheets, the style and muted sound are kept, shown and fit

## Слово дня · visual snapshots @visual

- cover on 1 January
- a sheet in the paper style
- a sheet in the neon style
- a sheet in the glass style
- favourites
- English sheet

## Слово дня · more screens @visual

- a sheet with its heart on
- the copy message
- the style sheet
- a saved sheet opened from the favourites
- the catch-up button with sheets left to tear
- the stand panel
- English cover
