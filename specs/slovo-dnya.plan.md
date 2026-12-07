# Test plan: «Слово дня» — Word of the Day

A tear-off calendar for 2027: tearing by keyboard and pointer, one sheet per day, going back, catching up, favourites, three visual styles with their own icons and sounds, languages, offline mode. The real calendar is tested only on its closed cover and after the year ends.

_Scenarios below are generated from the suite (`npm run docs`); each line is one test._

## Слово дня · static checks @seo @pwa

- page basics and social preview _(HTTP)_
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

## Слово дня (live) · before 2027 @e2e @smoke

- shows a closed cover that opens on 1 January
- the cover cannot be torn early: it nudges and repeats the date
- the English cover
- styles can be tried on the cover
- favourites are empty before the year starts
- «Все календари» leads to the hub in the same language
- no serious WCAG violations on the cover
- nothing overflows
- the language switch is fully on screen on the cover
- visual: the closed cover @visual

## Слово дня (live) · after 2027 @e2e

- in 2028 the pad is empty and says goodbye to the year
- the goodbye in English

## Слово дня · favourites @e2e

- the heart saves today’s sheet and shows a counter
- pressing the heart again removes it
- pressing the heart never tears the sheet
- favourites from several days add up and survive a reload
- the favourites sheet explains how to add one while empty
- saved sheets are listed as minis in date order
- a mini opens the full sheet; «Назад» returns to the list
- a sheet can be removed and restored from its full view
- removing today’s sheet from the list also clears its heart
- the favourites sheet closes with its button and the backdrop
- keys are ignored while a sheet is open (no accidental tearing)
- stand favourites never show up on the real hub

## Слово дня · languages @i18n

- Russian browser → Russian calendar
- switching to EN translates the date line, buttons and links
- the choice is stored in the shared language key
- ?lang=en wins over a saved Russian choice
- English hints and cover
- the English catch-up button
- switching language while favourites are open re-renders them
- the style sheet is translated
- known issue: a language picked on the page survives a reload of a ?lang=en address

## Слово дня · languages @i18n › English browser

- → English calendar (unlike «Год с собой», this one follows the browser)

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
- a tap nudges the sheet and repeats the hint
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

- three or more days behind offers to skip ahead
- 3 behind reads «ещё 3 листка до сегодня · перейти сразу»
- 4 behind reads «ещё 4 листка до сегодня · перейти сразу»
- 21 behind reads «ещё 21 листок до сегодня · перейти сразу»
- two days behind shows no catch-up button

## Слово дня · visual snapshots @visual

- cover on 1 January
- a sheet in the paper style
- a sheet in the neon style
- a sheet in the glass style
- favourites
- English sheet
