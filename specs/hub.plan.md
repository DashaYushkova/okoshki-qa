# Test plan: Hub — okoshki.space

The front page: calendar cards and their date-driven status, personal progress read from the device, RU/EN switching, links, donation details, accessibility, layout on every device, privacy promises, performance budgets, SEO and hosting.

_Scenarios below are generated from the suite (`npm run docs`); each line is one test._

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
- known issue: a language picked on the page survives a reload of a ?lang=en address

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
- upcoming cards use 4 columns on desktop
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
- the privacy note discloses the anonymous visit counter, in both languages
- in production the only analytics is the declared cookieless counter @live
- works with JavaScript storage blocked (private mode)

## Hub · personal progress lines @e2e

- no line when nothing has been opened yet
- «Год с собой»: 1 opened, 1 answered · RU plural
- «Год с собой»: 2 opened, 0 answered · RU plural
- «Год с собой»: 5 opened, 3 answered · RU plural
- «Год с собой»: 11 opened, 11 answered · RU plural
- «Год с собой»: 21 opened, 20 answered · RU plural
- «Год с собой»: 22 opened, 2 answered · RU plural
- «Год с собой»: 100 opened, 90 answered · RU plural
- «Год с собой»: 111 opened, 5 answered · RU plural
- «Год с собой»: 1 opened · EN wording
- «Год с собой»: 2 opened · EN wording
- «Год с собой»: 30 opened · EN wording
- blank answers are not counted as answered
- lit windows in the card picture match the opened count
- the card picture never lights more than its 32 windows
- «Слово дня»: 1 favourites · RU plural
- «Слово дня»: 2 favourites · RU plural
- «Слово дня»: 5 favourites · RU plural
- «Слово дня»: 21 favourites · RU plural
- «Слово дня»: 104 favourites · RU plural
- «Слово дня»: 1 favourites · EN wording
- «Слово дня»: 3 favourites · EN wording
- corrupted stored data does not break the page

## Hub · personal progress lines @e2e › in December the «Итоги» line counts this year

- shows opened and answered windows out of 31
- 1 opened → 1 lit windows in the card picture
- 4 opened → 4 lit windows in the card picture
- 12 opened → 12 lit windows in the card picture
- 31 opened → 31 lit windows in the card picture
- nothing opened → no line and no lit windows
- answers do not light extra windows
- the English hub lights the same windows
- in January the picture still shows last December
- from February a new December starts dark
- in January it still counts last December

## Hub · smoke @smoke

- opens with HTTP 200 and the Russian title
- shows the main heading and the intro
- lists the three live calendars in order
- lists four upcoming calendars under «Скоро»
- shows the footer: privacy, install guide, author, contacts, copyright
- never writes the project name in Cyrillic
- loads without failed or 4xx/5xx requests

## Hub · status chips follow the calendar @e2e

- 2026-11-30 · RU
- 2026-11-30 · EN
- 2026-12-1 · RU
- 2026-12-1 · EN
- 2026-12-31 · RU
- 2026-12-31 · EN
- 2027-1-1 · RU
- 2027-1-1 · EN
- 2027-1-31 · RU
- 2027-1-31 · EN
- 2027-2-1 · RU
- 2027-2-1 · EN
- 2027-7-15 · RU
- 2027-7-15 · EN
- 2027-12-20 · RU
- 2027-12-20 · EN
- 2028-1-10 · RU
- 2028-1-10 · EN
- 2028-6-1 · RU
- 2028-6-1 · EN
- the chip updates its language when the switch is pressed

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

## Hub · visual snapshots @visual

- first screen · ru
- full page · ru
- first screen · en
- full page · en
- calendar cards
- upcoming calendars
- footer with contacts and support
- card with personal progress
