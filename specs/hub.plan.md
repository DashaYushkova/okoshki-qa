# Test plan: Hub — okoshki.space

The front page: calendar cards and their date-driven status, personal progress read from the device, RU/EN switching, links, donation details, accessibility, layout on every device, privacy promises, performance budgets, SEO and hosting.

_Scenarios below are generated from the suite (`npm run docs`); each line is one test._

## General

- Главная: the stand and production run the same code; what waits for its release is listed by name @parity _(HTTP)_
- Главная: production carries nothing from the stand (links, badge, storage prefix, stand helpers, noindex) @parity _(HTTP)_

## Hub · static checks @seo

- document basics: doctype, charset, viewport, description, icons _(HTTP)_
- theme colour and app names _(HTTP)_
- the hub is indexable (no noindex) _(HTTP)_
- Open Graph and Twitter preview tags are complete _(HTTP)_
- the social preview image is a 1200×627 PNG _(HTTP)_
- the install manifest is valid and its icons match their declared sizes _(HTTP)_
- favicon and apple-touch-icon are square PNGs _(HTTP)_
- card pictures and the author photo are real images _(HTTP)_
- no insecure http:// references (mixed content) _(HTTP)_
- preconnects to Google Fonts, the only third party _(HTTP)_
- /en/ is a real page for English link previews _(HTTP)_
- the English preview never mentions the Russian-only «Итоги» _(HTTP)_
- unknown pages return 404 _(HTTP)_
- a calendar folder without the trailing slash redirects to it _(HTTP)_

## Hub · static checks @seo › production hosting @live

- http:// redirects to https:// _(HTTP)_
- the old okoshki.github.io address redirects to the custom domain _(HTTP)_
- www.okoshki.space reaches the site _(HTTP)_
- responses are served through the Cloudflare proxy (it provides HTTPS) _(HTTP)_

## Hub · accessibility @a11y

- no serious WCAG 2.1 AA violations · RU
- no serious WCAG 2.1 AA violations · EN
- the page language is declared for screen readers
- the language switch is a labelled group of toggle buttons
- headings form a clean outline: one h1, then h2/h3
- the calendar list is a labelled region with link cards
- decorative and informative images are marked correctly
- copy buttons are real buttons with readable names
- focus is visible on keyboard navigation
- the tab order starts with the language switch, then the calendars
- touch targets are at least 24×24 px

## Stands hub /test/ · progress lines: a heading and a list (Б-25) @ui

- «Итоги»: how many are opened, and how many are still waiting (January: all 31 days have come)
- «Год с собой»: the days of 2027 so far, minus the answered ones
- a day that has come counts even if its window was never opened
- when nothing is waiting: «на все есть ответы»
- Russian agreement: ждут ответа: 21
- Russian agreement: ждут ответа: 11
- Russian agreement: ждёт ответа: 1
- Russian agreement: ждут ответа: 4
- Russian agreement: ждут ответа: 31
- in December «Итоги» count only the days of December so far
- more answers than days so far never goes below zero
- in English
- the lines follow the language switch at once
- a real list: two items with a «•» marker in the card colour; «Слово дня» stays one line
- on a wide screen the card links line up at the bottom: only «Итоги» has progress (37d6e9f)
- on a wide screen the card links line up at the bottom: no card has progress (37d6e9f)
- on a wide screen the card links line up at the bottom: every card has progress (37d6e9f)
- on a phone the link sits right under what is above it, text or hint (37d6e9f, b77e0bd)
- nothing yet, January 2027: «Итоги» and «Год с собой» show their progress at zero, «Слово дня» a hint (c2be380)
- …the same in English (c2be380)
- …and the zero progress follows the language switch at once (c2be380)
- December 1: «Итоги» at zero (ждёт ответа: 1), the 2027 calendars count down 31 день (c2be380)
- December 8: «Итоги» at zero (ждут ответа: 8), the 2027 calendars count down 24 дня (c2be380)
- December 11: «Итоги» at zero (ждут ответа: 11), the 2027 calendars count down 21 день (c2be380)
- December 16: «Итоги» at zero (ждут ответа: 16), the 2027 calendars count down 16 дней (c2be380)
- December 30: «Итоги» at zero (ждут ответа: 30), the 2027 calendars count down 2 дня (c2be380)
- December 31: «Старт завтра», «Первый листок завтра», all 31 windows waiting (c2be380)
- December in English: «N days to go», «Starts tomorrow» (c2be380)
- out of season «Итоги» say when the next review opens; the others keep counting (c2be380)
- the hints of b77e0bd are gone on 8 December 2026: no «Сегодня открылось окно», no «Все 31 окно открыты» (c2be380)
- the hints of b77e0bd are gone on 2 January 2027: no «Сегодня открылось окно», no «Все 31 окно открыты» (c2be380)
- as soon as there are favourites, «Слово дня» shows them in plain style instead of the hint (c2be380)
- a hint is muted and italic, with the same line on top as the progress block (c2be380)
- the new description of «Год с собой» (b77e0bd)

## Stands hub /test/ · 2028 (c2be380) @ui

- 1 January 2028: «Твой 2028:» starts from zero, 2027 is not counted, the chips move on
- …in English
- in 2028 the favourites of 2027 are still counted
- on 31 December 2028 all 366 days of the year count, on 31 December 2027 all 365 (Б-34)
- in 2028 «Слово дня» shows nothing with no favourites, and the link sits at the bottom (Б-35)
- …and the heart hint stays for the whole of 2027 (Б-35)
- in 2028 with no favourites the card links still line up at the bottom on a wide screen (Б-35)

## Stands hub /test/ · «Итоги» in January (dfe4269 on the stand) @e2e

- progress until 10 January; from the 11th the stand waits for the next December

## Stands hub /test/ · status chips follow the calendar (dc776d7) @e2e

- 2026-11-30, RU and EN
- 2026-12-01, RU and EN
- 2026-12-31, RU and EN
- 2027-01-01, RU and EN
- 2027-01-10, RU and EN
- 2027-01-11, RU and EN
- 2027-01-31, RU and EN
- 2027-02-01, RU and EN
- 2027-12-20, RU and EN
- 2028-01-10, RU and EN
- 2028-06-01, RU and EN
- 2029-01-05, RU and EN

## Stands hub /test/ · «Coming soon» grid (9351392) @ui

- 861 px: two columns, two rows, cards of a row the same height, reading order kept
- 1100 px: two columns, two rows, cards of a row the same height, reading order kept
- 1280 px: two columns, two rows, cards of a row the same height, reading order kept
- 1920 px: two columns, two rows, cards of a row the same height, reading order kept
- 860 px: one column
- 390 px: one column
- 320 px: one column

## Hub, production · progress lines: a heading and a list (Б-25) @ui

- «Итоги»: how many are opened, and how many are still waiting (January: all 31 days have come)
- «Год с собой»: the days of 2027 so far, minus the answered ones
- a day that has come counts even if its window was never opened
- when nothing is waiting: «на все есть ответы»
- Russian agreement: ждут ответа: 21
- Russian agreement: ждут ответа: 11
- Russian agreement: ждёт ответа: 1
- Russian agreement: ждут ответа: 4
- Russian agreement: ждут ответа: 31
- in December «Итоги» count only the days of December so far
- more answers than days so far never goes below zero
- in English
- the lines follow the language switch at once
- a real list: two items with a «•» marker in the card colour; «Слово дня» stays one line
- on a wide screen the card links line up at the bottom: only «Итоги» has progress (37d6e9f)
- on a wide screen the card links line up at the bottom: no card has progress (37d6e9f)
- on a wide screen the card links line up at the bottom: every card has progress (37d6e9f)
- on a phone the link sits right under what is above it, text or hint (37d6e9f, b77e0bd)
- nothing yet, January 2027: «Итоги» and «Год с собой» show their progress at zero, «Слово дня» a hint (c2be380)
- …the same in English (c2be380)
- …and the zero progress follows the language switch at once (c2be380)
- December 1: «Итоги» at zero (ждёт ответа: 1), the 2027 calendars count down 31 день (c2be380)
- December 8: «Итоги» at zero (ждут ответа: 8), the 2027 calendars count down 24 дня (c2be380)
- December 11: «Итоги» at zero (ждут ответа: 11), the 2027 calendars count down 21 день (c2be380)
- December 16: «Итоги» at zero (ждут ответа: 16), the 2027 calendars count down 16 дней (c2be380)
- December 30: «Итоги» at zero (ждут ответа: 30), the 2027 calendars count down 2 дня (c2be380)
- December 31: «Старт завтра», «Первый листок завтра», all 31 windows waiting (c2be380)
- December in English: «N days to go», «Starts tomorrow» (c2be380)
- out of season «Итоги» say when the next review opens; the others keep counting (c2be380)
- the hints of b77e0bd are gone on 8 December 2026: no «Сегодня открылось окно», no «Все 31 окно открыты» (c2be380)
- the hints of b77e0bd are gone on 2 January 2027: no «Сегодня открылось окно», no «Все 31 окно открыты» (c2be380)
- as soon as there are favourites, «Слово дня» shows them in plain style instead of the hint (c2be380)
- a hint is muted and italic, with the same line on top as the progress block (c2be380)
- the new description of «Год с собой» (b77e0bd)

## Hub, production · 2028 (c2be380) @ui

- 1 January 2028: «Твой 2028:» starts from zero, 2027 is not counted, the chips move on
- …in English
- in 2028 the favourites of 2027 are still counted
- on 31 December 2028 all 366 days of the year count, on 31 December 2027 all 365 (Б-34)
- in 2028 «Слово дня» shows nothing with no favourites, and the link sits at the bottom (Б-35)
- …and the heart hint stays for the whole of 2027 (Б-35)
- in 2028 with no favourites the card links still line up at the bottom on a wide screen (Б-35)

## Hub, production · «Итоги» in January (dfe4269 on the stand) @e2e

- progress until 10 January; from the 11th the stand waits for the next December

## Hub, production · status chips follow the calendar (dc776d7) @e2e

- 2026-11-30, RU and EN
- 2026-12-01, RU and EN
- 2026-12-31, RU and EN
- 2027-01-01, RU and EN
- 2027-01-10, RU and EN
- 2027-01-11, RU and EN
- 2027-01-31, RU and EN
- 2027-02-01, RU and EN
- 2027-12-20, RU and EN
- 2028-01-10, RU and EN
- 2028-06-01, RU and EN
- 2029-01-05, RU and EN

## Hub, production · «Coming soon» grid (9351392) @ui

- 861 px: two columns, two rows, cards of a row the same height, reading order kept
- 1100 px: two columns, two rows, cards of a row the same height, reading order kept
- 1280 px: two columns, two rows, cards of a row the same height, reading order kept
- 1920 px: two columns, two rows, cards of a row the same height, reading order kept
- 860 px: one column
- 390 px: one column
- 320 px: one column

## Stands hub /test/ · the «Одна привычка» card names its book (809a919) @ui

- RU
- EN, the title in italics

## Stands hub /test/ · the main page of this release @ui

- four calendars, two a row above 860 px and one below; «Одна привычка» only in «Скоро»
- RU: «Скоро» has four cards, «ИИ в повседневной жизни» last, no «Офлайн-субботы»
- EN: «Скоро» has four cards, «ИИ в повседневной жизни» last, no «Офлайн-субботы»
- RU: the «Офлайн-субботы» card — picture, chip, «52 рейса» / «52 окна», texts and a link with the language
- EN: the «Офлайн-субботы» card — picture, chip, «52 рейса» / «52 окна», texts and a link with the language
- RU: «Офлайн-субботы» card before 2 January (2026-12-31): the chip and the line under it
- RU: «Офлайн-субботы» card the day before (2027-01-01): the chip and the line under it
- RU: «Офлайн-субботы» card a weekday of 2027, not joined (2027-01-05): the chip and the line under it
- RU: «Офлайн-субботы» card a Sunday at the end of a month (2027-01-31): the chip and the line under it
- RU: «Офлайн-субботы» card a Friday before a new month (2027-04-30): the chip and the line under it
- RU: «Офлайн-субботы» card a Saturday, not joined (2027-01-09): the chip and the line under it
- RU: «Офлайн-субботы» card joined (a boarding pass), no flights (2027-01-05): the chip and the line under it
- RU: «Офлайн-субботы» card two landed flights (2027-01-20): the chip and the line under it
- RU: «Офлайн-субботы» card after the year, not joined (2028-01-05): the chip and the line under it
- EN: «Офлайн-субботы» card before 2 January (2026-12-31): the chip and the line under it
- EN: «Офлайн-субботы» card the day before (2027-01-01): the chip and the line under it
- EN: «Офлайн-субботы» card a weekday of 2027, not joined (2027-01-05): the chip and the line under it
- EN: «Офлайн-субботы» card a Sunday at the end of a month (2027-01-31): the chip and the line under it
- EN: «Офлайн-субботы» card a Friday before a new month (2027-04-30): the chip and the line under it
- EN: «Офлайн-субботы» card a Saturday, not joined (2027-01-09): the chip and the line under it
- EN: «Офлайн-субботы» card joined (a boarding pass), no flights (2027-01-05): the chip and the line under it
- EN: «Офлайн-субботы» card two landed flights (2027-01-20): the chip and the line under it
- EN: «Офлайн-субботы» card after the year, not joined (2028-01-05): the chip and the line under it
- the «Открыть календарь» link of the card is in its accent colour: the porthole blue on the stand (60560f4)
- EN: «Your Saturdays in 2027:» and «1 offline flight»
- «Офлайн-субботы» card: a takeoff without a landing neither counts nor joins (2027-01-05)
- «Офлайн-субботы» card: a takeoff without a landing, with a boarding pass: joined, 0 flights (2027-01-05)
- «Офлайн-субботы» card: takeoff and landing times without «done» count, and join without a boarding pass (2027-01-05)
- «Офлайн-субботы» card: «done» alone counts (2027-01-20)
- «Офлайн-субботы» card: after 2027 the block stays while there are flights (2028-01-05)
- «Офлайн-субботы» card: after 2027 with a boarding pass but no flights: empty (2028-01-05)
- «Офлайн-субботы» card: 25 December 2027, the last Saturday (2027-12-25)
- «Офлайн-субботы» card: 26 December 2027: no Saturday of 2027 is left, empty (2027-12-26)
- «Офлайн-субботы» card: 31 December 2027, empty (2027-12-31)
- RU: «О проекте» — two paragraphs and two tiles, «Личные данные» and «Установка на телефон» (ce3b7d9, 08e4f63)
- EN: «О проекте» — two paragraphs and two tiles, «Личные данные» and «Установка на телефон» (ce3b7d9, 08e4f63)
- RU 320 px: the About icons are 34×34, centred on their headings, 12 px before them (bug 55)
- RU 390 px: the About icons are 34×34, centred on their headings, 12 px before them (bug 55)
- RU 700 px: the About icons are 34×34, centred on their headings, 12 px before them (bug 55)
- RU 701 px: the About icons are 34×34, centred on their headings, 12 px before them (bug 55)
- RU 1280 px: the About icons are 34×34, centred on their headings, 12 px before them (bug 55)
- RU 1920 px: the About icons are 34×34, centred on their headings, 12 px before them (bug 55)
- EN 320 px: the About icons are 34×34, centred on their headings, 12 px before them (bug 55)
- EN 390 px: the About icons are 34×34, centred on their headings, 12 px before them (bug 55)
- EN 700 px: the About icons are 34×34, centred on their headings, 12 px before them (bug 55)
- EN 701 px: the About icons are 34×34, centred on their headings, 12 px before them (bug 55)
- EN 1280 px: the About icons are 34×34, centred on their headings, 12 px before them (bug 55)
- EN 1920 px: the About icons are 34×34, centred on their headings, 12 px before them (bug 55)
- 1280 px: the two tiles sit side by side, nothing sticks out
- 701 px: the two tiles sit side by side, nothing sticks out
- 700 px: the two tiles sit one under the other, nothing sticks out
- 390 px: the two tiles sit one under the other, nothing sticks out

## Hub, production · the main page of this release @ui

- four calendars, two a row above 860 px and one below; «Одна привычка» only in «Скоро»
- RU: «Скоро» has four cards, «ИИ в повседневной жизни» last, no «Офлайн-субботы»
- EN: «Скоро» has four cards, «ИИ в повседневной жизни» last, no «Офлайн-субботы»
- RU: the «Офлайн-субботы» card — picture, chip, «52 рейса» / «52 окна», texts and a link with the language
- EN: the «Офлайн-субботы» card — picture, chip, «52 рейса» / «52 окна», texts and a link with the language
- RU: «Офлайн-субботы» card before 2 January (2026-12-31): the chip and the line under it
- RU: «Офлайн-субботы» card the day before (2027-01-01): the chip and the line under it
- RU: «Офлайн-субботы» card a weekday of 2027, not joined (2027-01-05): the chip and the line under it
- RU: «Офлайн-субботы» card a Sunday at the end of a month (2027-01-31): the chip and the line under it
- RU: «Офлайн-субботы» card a Friday before a new month (2027-04-30): the chip and the line under it
- RU: «Офлайн-субботы» card a Saturday, not joined (2027-01-09): the chip and the line under it
- RU: «Офлайн-субботы» card joined (a boarding pass), no flights (2027-01-05): the chip and the line under it
- RU: «Офлайн-субботы» card two landed flights (2027-01-20): the chip and the line under it
- RU: «Офлайн-субботы» card after the year, not joined (2028-01-05): the chip and the line under it
- EN: «Офлайн-субботы» card before 2 January (2026-12-31): the chip and the line under it
- EN: «Офлайн-субботы» card the day before (2027-01-01): the chip and the line under it
- EN: «Офлайн-субботы» card a weekday of 2027, not joined (2027-01-05): the chip and the line under it
- EN: «Офлайн-субботы» card a Sunday at the end of a month (2027-01-31): the chip and the line under it
- EN: «Офлайн-субботы» card a Friday before a new month (2027-04-30): the chip and the line under it
- EN: «Офлайн-субботы» card a Saturday, not joined (2027-01-09): the chip and the line under it
- EN: «Офлайн-субботы» card joined (a boarding pass), no flights (2027-01-05): the chip and the line under it
- EN: «Офлайн-субботы» card two landed flights (2027-01-20): the chip and the line under it
- EN: «Офлайн-субботы» card after the year, not joined (2028-01-05): the chip and the line under it
- the «Открыть календарь» link of the card is in its accent colour: the porthole blue on the stand (60560f4)
- EN: «Your Saturdays in 2027:» and «1 offline flight»
- «Офлайн-субботы» card: a takeoff without a landing neither counts nor joins (2027-01-05)
- «Офлайн-субботы» card: a takeoff without a landing, with a boarding pass: joined, 0 flights (2027-01-05)
- «Офлайн-субботы» card: takeoff and landing times without «done» count, and join without a boarding pass (2027-01-05)
- «Офлайн-субботы» card: «done» alone counts (2027-01-20)
- «Офлайн-субботы» card: after 2027 the block stays while there are flights (2028-01-05)
- «Офлайн-субботы» card: after 2027 with a boarding pass but no flights: empty (2028-01-05)
- «Офлайн-субботы» card: 25 December 2027, the last Saturday (2027-12-25)
- «Офлайн-субботы» card: 26 December 2027: no Saturday of 2027 is left, empty (2027-12-26)
- «Офлайн-субботы» card: 31 December 2027, empty (2027-12-31)
- RU: «О проекте» — two paragraphs and two tiles, «Личные данные» and «Установка на телефон» (ce3b7d9, 08e4f63)
- EN: «О проекте» — two paragraphs and two tiles, «Личные данные» and «Установка на телефон» (ce3b7d9, 08e4f63)
- RU 320 px: the About icons are 34×34, centred on their headings, 12 px before them (bug 55)
- RU 390 px: the About icons are 34×34, centred on their headings, 12 px before them (bug 55)
- RU 700 px: the About icons are 34×34, centred on their headings, 12 px before them (bug 55)
- RU 701 px: the About icons are 34×34, centred on their headings, 12 px before them (bug 55)
- RU 1280 px: the About icons are 34×34, centred on their headings, 12 px before them (bug 55)
- RU 1920 px: the About icons are 34×34, centred on their headings, 12 px before them (bug 55)
- EN 320 px: the About icons are 34×34, centred on their headings, 12 px before them (bug 55)
- EN 390 px: the About icons are 34×34, centred on their headings, 12 px before them (bug 55)
- EN 700 px: the About icons are 34×34, centred on their headings, 12 px before them (bug 55)
- EN 701 px: the About icons are 34×34, centred on their headings, 12 px before them (bug 55)
- EN 1280 px: the About icons are 34×34, centred on their headings, 12 px before them (bug 55)
- EN 1920 px: the About icons are 34×34, centred on their headings, 12 px before them (bug 55)
- 1280 px: the two tiles sit side by side, nothing sticks out
- 701 px: the two tiles sit side by side, nothing sticks out
- 700 px: the two tiles sit one under the other, nothing sticks out
- 390 px: the two tiles sit one under the other, nothing sticks out

## Hub · languages @i18n

- ?lang=en wins over a Russian browser
- ?lang=ru wins over a saved English choice
- an unknown ?lang value is ignored
- a saved choice wins over the browser language
- switching to EN translates the page in place
- switching back to RU restores every Russian text
- the choice is saved and shared with the calendars (key god-lang)
- clicking the active language does nothing
- «Итоги года» is on both pages: itogi/ in Russian, itogi/?lang=en in English
- the English hub opened directly also shows «Year in Review»
- calendar links carry the chosen language
- the «Слово дня» card picture and its alt text switch language
- no Russian text is left on the English page
- no English UI text is left on the Russian page
- every translatable element gets a non-empty English text
- /en/ redirects to the English hub
- a language picked on a ?lang=en page survives a reload: the address follows the switch (fixed 8 Dec 2026)
- switching the language adds no ?lang to an address that had none

## Hub · languages @i18n › first visit picks the language from the browser

- Russian browser → Russian page

## Hub · languages @i18n › browser in en-US

- en-US browser → English page

## Hub · languages @i18n › browser in en-GB

- en-GB browser → English page

## Hub · languages @i18n › browser in de-DE

- de-DE browser → English page

## Hub · languages @i18n › browser in ka-GE

- ka-GE browser → English page

## Hub · languages @i18n › a Russian speaker whose second language is English

- any Russian in navigator.languages keeps Russian

## Hub · responsive layout @ui

- nothing sticks out horizontally · RU
- nothing sticks out horizontally · EN
- the Russian heading fits inside its box (fixed 7 Dec 2026: overflowed 320 px screens)
- card pictures are painted (season scenes and doors)
- pictures keep their 16:8.4 shape
- cards share a row on wide screens and stack on phones
- cards fit inside the viewport width
- pictures repaint after the window is resized
- the author photo is a 64 px circle
- upcoming cards: a 2×2 grid above 860 px, one column up to 860 px
- long donation numbers wrap instead of overflowing

## Hub · links and navigation @e2e

- «Итоги года» opens on okoshki.space, next to the other calendars
- author LinkedIn link opens in a new tab safely
- Instagram link opens in a new tab safely
- project LinkedIn link opens in a new tab safely
- PayPal link opens in a new tab safely
- Boosty link opens in a new tab safely
- every external link opens in a new tab with rel=noopener
- the e-mail link is assembled by script (no plain address in the HTML)
- upcoming calendars are not links yet
- clicking «Год с собой» opens the calendar in the same language
- clicking «Год с собой» on the English hub opens it in English
- clicking «Слово дня» opens the tear-off calendar
- keyboard users can reach and open a calendar card
- every same-site link and asset answers 200

## Hub · performance budgets @perf

- HTML stays under 80 KB and the page under 1.5 MB in total
- makes fewer than 25 requests
- DOM is ready within 3 seconds
- no layout shift after load (CLS < 0.1)
- images declare their size and lazy-load below the fold

## Hub · privacy promises @privacy

- talks only to its own host and Google Fonts
- sends nothing but the declared anonymous visit count: no other POST, beacons or pixels
- sets no cookies
- stores nothing on a plain visit
- stores only the language after switching it
- has no third-party scripts, iframes or trackers in the markup
- the privacy note promises no personal data and mentions no visit counter, in both languages
- in production the only analytics is the declared cookieless counter @live
- a test run sends no visits to the counter @live
- works with JavaScript storage blocked (private mode)

## Hub · personal progress lines @e2e

- nothing opened yet, 1 March 2027: «Год с собой» at zero, «Итоги» say when they open, «Слово дня» a hint
- «Год с собой» on 1 June 2027: 1 opened, 1 answered · RU plural
- «Год с собой» on 1 June 2027: 2 opened, 0 answered · RU plural
- «Год с собой» on 1 June 2027: 5 opened, 3 answered · RU plural
- «Год с собой» on 1 June 2027: 11 opened, 11 answered · RU plural
- «Год с собой» on 1 June 2027: 21 opened, 20 answered · RU plural
- «Год с собой» on 1 June 2027: 22 opened, 2 answered · RU plural
- «Год с собой» on 1 June 2027: 100 opened, 90 answered · RU plural
- «Год с собой» on 1 June 2027: 111 opened, 5 answered · RU plural
- «Год с собой» on 1 June 2027: 151 opened, 151 answered · RU plural
- «Год с собой» on 1 June 2027: 152 opened, 151 answered · RU plural
- «Год с собой» on 1 June 2027: 152 opened, 152 answered · RU plural
- «Год с собой» on 1 June 2027: 1 opened, 0 answered · EN wording
- «Год с собой» on 1 June 2027: 2 opened, 2 answered · EN wording
- «Год с собой» on 1 June 2027: 30 opened, 1 answered · EN wording
- «Год с собой» on 1 June 2027: 152 opened, 151 answered · EN wording
- «Год с собой» on 1 June 2027: 152 opened, 152 answered · EN wording
- blank answers are not counted as answered
- from 2028 «Год с собой» counts the new year only, and lights only its windows
- in 2027 a stray 2028 year is not counted
- lit windows in the card picture match the opened count
- the card picture never lights more than its 32 windows
- «Слово дня»: 1 favourites · RU plural
- «Слово дня»: 2 favourites · RU plural
- «Слово дня»: 5 favourites · RU plural
- «Слово дня»: 21 favourites · RU plural
- «Слово дня»: 104 favourites · RU plural
- «Слово дня»: 1 favourites · EN wording
- «Слово дня»: 3 favourites · EN wording
- corrupted stored data does not break the page: it counts as nothing yet

## Hub · personal progress lines @e2e › in December the «Итоги» line counts this year

- shows opened and answered windows out of 31
- 1 opened → 1 lit windows in the card picture
- 4 opened → 4 lit windows in the card picture
- 12 opened → 12 lit windows in the card picture
- 31 opened → 31 lit windows in the card picture
- nothing opened → progress at zero and no lit windows
- answers do not light extra windows
- the English hub lights the same windows
- until 10 January the picture still shows last December
- from 11 January a new December starts dark, and the card says when it opens
- from February a new December starts dark, and the card says when it opens
- until 10 January it still counts last December

## Hub · personal progress lines @e2e › opened «Итоги» windows piece together one star

- 1 opened → 1 pieces of the same picture, each in its own place
- 12 opened → 12 pieces of the same picture, each in its own place
- 31 opened → 31 pieces of the same picture, each in its own place
- the picture is a star drawn to the size of the preview
- after a window resize the pieces still line up
- nothing opened → no pieces of the star
- the English hub shows the same pieces

## Hub · progress lines wrap cleanly @ui

- no word hangs at a line end, progress lines and all texts, RU, 320–1920 px (Б-18, Б-20, Б-22)
- no word hangs at a line end, progress lines and all texts, EN, 320–1920 px (Б-18, Б-20, Б-22)
- RU: a dash never starts a line, it is glued to the word before it (Б-58)
- the window counts of «Coming soon» keep the number with its word, RU / EN (Б-22)

## Hub · smoke @smoke

- opens with HTTP 200 and the Russian title
- shows the main heading and the intro
- lists the four live calendars in order
- lists four upcoming calendars under «Скоро»
- shows the footer: privacy, install guide, author, contacts, copyright
- never writes the project name in Cyrillic
- loads without failed or 4xx/5xx requests

## Stands hub /test/ · sections by date (god/hub-next; c2d46ec, fb8f43c, 05a560a) @e2e

- 13 December, RU: the sections, their cards in order with their chips, rows of 1–3, and «Скоро»
- 13 December, EN: the sections, their cards in order with their chips, rows of 1–3, and «Скоро»
- 1 January, RU: the sections, their cards in order with their chips, rows of 1–3, and «Скоро»
- 1 January, EN: the sections, their cards in order with their chips, rows of 1–3, and «Скоро»
- 10 January, late evening, RU: the sections, their cards in order with their chips, rows of 1–3, and «Скоро»
- 10 January, late evening, EN: the sections, their cards in order with their chips, rows of 1–3, and «Скоро»
- 11 January, RU: the sections, their cards in order with their chips, rows of 1–3, and «Скоро»
- 11 January, EN: the sections, their cards in order with their chips, rows of 1–3, and «Скоро»
- 15 January (six new, no «Следующий»), RU: the sections, their cards in order with their chips, rows of 1–3, and «Скоро»
- 15 January (six new, no «Следующий»), EN: the sections, their cards in order with their chips, rows of 1–3, and «Скоро»
- 1 February, RU: the sections, their cards in order with their chips, rows of 1–3, and «Скоро»
- 1 February, EN: the sections, their cards in order with their chips, rows of 1–3, and «Скоро»
- 15 February, RU: the sections, their cards in order with their chips, rows of 1–3, and «Скоро»
- 15 February, EN: the sections, their cards in order with their chips, rows of 1–3, and «Скоро»
- calendars of the plan without a page are not links: «Скоро откроется» before their day, «Открыть календарь →» from it
- 2026-12-13: above 860 px (1280, 870) every row is full (as many cards as columns), one card is wide with its picture beside the text; at 860 px and below one a row
- 2027-01-01: above 860 px (1280, 870) every row is full (as many cards as columns), one card is wide with its picture beside the text; at 860 px and below one a row
- 2027-01-15: above 860 px (1280, 870) every row is full (as many cards as columns), one card is wide with its picture beside the text; at 860 px and below one a row
- 2027-02-01: above 860 px (1280, 870) every row is full (as many cards as columns), one card is wide with its picture beside the text; at 860 px and below one a row
- 2026-12-13: a line under the rule on every card; a closed one says when it opens, RU and EN (a98b34d)
- 2027-01-01: a line under the rule on every card; a closed one says when it opens, RU and EN (a98b34d)
- 2027-01-13: a line under the rule on every card; a closed one says when it opens, RU and EN (a98b34d)
- 2027-01-14: a line under the rule on every card; a closed one says when it opens, RU and EN (a98b34d)
- 2027-01-15: a line under the rule on every card; a closed one says when it opens, RU and EN (a98b34d)
- 2027-01-31: a line under the rule on every card; a closed one says when it opens, RU and EN (a98b34d)
- 2027-02-01: a line under the rule on every card; a closed one says when it opens, RU and EN (a98b34d)
- 2027-02-15: a line under the rule on every card; a closed one says when it opens, RU and EN (a98b34d)
- every card title is an h3 under the section headings (h2)

## Hub, production · sections by date (god/hub-next; c2d46ec, fb8f43c, 05a560a) @e2e

- 13 December, RU: the sections, their cards in order with their chips, rows of 1–3, and «Скоро»
- 13 December, EN: the sections, their cards in order with their chips, rows of 1–3, and «Скоро»
- 1 January, RU: the sections, their cards in order with their chips, rows of 1–3, and «Скоро»
- 1 January, EN: the sections, their cards in order with their chips, rows of 1–3, and «Скоро»
- 10 January, late evening, RU: the sections, their cards in order with their chips, rows of 1–3, and «Скоро»
- 10 January, late evening, EN: the sections, their cards in order with their chips, rows of 1–3, and «Скоро»
- 11 January, RU: the sections, their cards in order with their chips, rows of 1–3, and «Скоро»
- 11 January, EN: the sections, their cards in order with their chips, rows of 1–3, and «Скоро»
- 15 January (six new, no «Следующий»), RU: the sections, their cards in order with their chips, rows of 1–3, and «Скоро»
- 15 January (six new, no «Следующий»), EN: the sections, their cards in order with their chips, rows of 1–3, and «Скоро»
- 1 February, RU: the sections, their cards in order with their chips, rows of 1–3, and «Скоро»
- 1 February, EN: the sections, their cards in order with their chips, rows of 1–3, and «Скоро»
- 15 February, RU: the sections, their cards in order with their chips, rows of 1–3, and «Скоро»
- 15 February, EN: the sections, their cards in order with their chips, rows of 1–3, and «Скоро»
- calendars of the plan without a page are not links: «Скоро откроется» before their day, «Открыть календарь →» from it
- 2026-12-13: above 860 px (1280, 870) every row is full (as many cards as columns), one card is wide with its picture beside the text; at 860 px and below one a row
- 2027-01-01: above 860 px (1280, 870) every row is full (as many cards as columns), one card is wide with its picture beside the text; at 860 px and below one a row
- 2027-01-15: above 860 px (1280, 870) every row is full (as many cards as columns), one card is wide with its picture beside the text; at 860 px and below one a row
- 2027-02-01: above 860 px (1280, 870) every row is full (as many cards as columns), one card is wide with its picture beside the text; at 860 px and below one a row
- 2026-12-13: a line under the rule on every card; a closed one says when it opens, RU and EN (a98b34d)
- 2027-01-01: a line under the rule on every card; a closed one says when it opens, RU and EN (a98b34d)
- 2027-01-13: a line under the rule on every card; a closed one says when it opens, RU and EN (a98b34d)
- 2027-01-14: a line under the rule on every card; a closed one says when it opens, RU and EN (a98b34d)
- 2027-01-15: a line under the rule on every card; a closed one says when it opens, RU and EN (a98b34d)
- 2027-01-31: a line under the rule on every card; a closed one says when it opens, RU and EN (a98b34d)
- 2027-02-01: a line under the rule on every card; a closed one says when it opens, RU and EN (a98b34d)
- 2027-02-15: a line under the rule on every card; a closed one says when it opens, RU and EN (a98b34d)
- every card title is an h3 under the section headings (h2)

## Stands hub /test/ · the «Одна привычка» card counts steps @e2e

- «25 шагов»; a habit under way: «Твоя привычка: шаг N из 25», «не вышло» days repeat a step
- a finished habit: «все 25 шагов позади»

## Hub, production · the «Одна привычка» card counts steps @e2e

- «25 шагов»; a habit under way: «Твоя привычка: шаг N из 25», «не вышло» days repeat a step
- a finished habit: «все 25 шагов позади»

## Stands hub /test/ · the strip of dates @e2e

- «Главная на дату»: 13 December, 1, 11 and 15 January, 1 February and «Сейчас»; a button moves the page to its day

## Stands hub /test/ · the footer (Б-59) @ui

- the project, author and contacts sections sit in a <footer>, as on the real hub

## Hub, production · the footer (Б-59) @ui

- the project, author and contacts sections sit in a <footer>, as on the real hub

## Stands hub /test/ @e2e

- it is the hub, marked as a test page and kept out of search @smoke
- no «Поделиться» on the hub: sharing lives in the calendars (site 69346f7)
- in English too
- the calendar cards lead to the stands next to it, in the page’s language
- a card opens its stand
- a strip at the bottom links every stand, «Итоги» first (site 69346f7)
- the strip in English
- the English strip keeps the language when it leads to a stand (fixed 8 Dec 2026, Б-16)
- switching RU / EN changes the strip at once
- progress lines count the stands’ data, never the real calendars’
- …and the real hub keeps counting the real data only
- it runs on the stands’ clock: «Итоги» can still be finished
- it has no service worker, like the real hub @pwa
- every same-site link and asset answers 200

## «Все календари» on the stands leads to /test/ @e2e

- Год с собой
- Слово дня
- Офлайн-субботы

## Stands hub /test/ · no word hangs at a line end @ui

- RU: progress lines and all texts, 320–1920 px
- EN: progress lines and all texts, 320–1920 px
- RU: a dash never starts a line, it is glued to the word before it (Б-58)
- the window counts of «Coming soon» keep the number with its word, RU / EN (fixed 8 Dec 2026, Б-22)

## Stands hub /test/ · cards and footer of 10 December @ui

- RU: the chip and the short count share one line on every card, 320–1920 px
- EN: the chip and the short count share one line on every card, 320–1920 px
- cards in one row share their rows: chip line, title, text, progress and link start at the same height
- the progress block is quieter: a heading in the title serif, muted 14 px lines
- the TBC beneficiary reads «P/E Darya Yushkova», and Boosty is just «Boosty» (RU and EN)

## Hub · status chips follow the calendar @e2e

- the chip updates its language when the switch is pressed

## Hub · when the browser can’t save @e2e

- storage blocked: the page shows its calendars as for a new visitor, progress at zero
- storage blocked: the language switch and ?lang=en still work
- storage full: the page shows its calendars as for a new visitor, progress at zero
- storage full: the language switch and ?lang=en still work

## Hub · support the project @e2e

- TBC Bank · Грузия: details are shown and valid
- TBC Bank · Грузия: «Скопировать» copies the value without spaces
- TBC Bank · Грузия: the button confirms with ✓ and then restores its label
- Wise · Европа: details are shown and valid
- Wise · Европа: «Скопировать» copies the value without spaces
- Wise · Европа: the button confirms with ✓ and then restores its label
- USDT · сеть TRON (TRC-20): details are shown and valid
- USDT · сеть TRON (TRC-20): «Скопировать» copies the value without spaces
- USDT · сеть TRON (TRC-20): the button confirms with ✓ and then restores its label
- the English page copies the same values
- beneficiary names and the Wise BIC are shown
- currencies are listed for each account
- the USDT block has a QR code
- a failing clipboard does not break the page

## /tg/ · the short link to the Telegram channel @e2e

- with JavaScript it lands on the channel
- without JavaScript it lands on the channel
- if the jump does not happen, the page says what it opens and links to the channel; it is not indexed

## /test/tg/ · the short link to the Telegram channel @e2e

- with JavaScript it lands on the channel
- without JavaScript it lands on the channel
- if the jump does not happen, the page says what it opens and links to the channel; it is not indexed

## Hub · visual snapshots @visual

- first screen · ru
- full page · ru
- first screen · en
- full page · en
- calendar cards
- upcoming calendars
- footer with contacts and support
- card with personal progress
- «Итоги» preview with 12 windows opened
- «Итоги» preview with 31 windows opened

## Stands hub · visual snapshots @visual

- first screen · ru
- full page · ru
- first screen · en
- full page · en
