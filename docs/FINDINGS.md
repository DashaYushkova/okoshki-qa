# Findings

Defects and inconsistencies found while building this suite (December 2026).
Each open defect has a test that wraps only the assertion showing it in `expectKnownBug('Б-…', …)`: the test passes
while the bug is there and fails with «looks fixed» once it is fixed — then make it a regular check and move the entry
to «Resolved» here and out of `src/data/known-issues.ts`.

## Open

- **Б-63 — every stand: the panel's «▾» handle is 32×20 px, under the 24 px tap minimum** (14 Dec 2026, stand c8a3e43;
  full run 49326138223: «controls are big enough to tap» in Word of the Day on iPhone SE, iPhone SE 3, Galaxy S9).
  WCAG 2.5.8 asks for 24×24. Fix: a 24 px tall handle or a larger invisible hit area. The test stays an ordinary check
  (no expectKnownBug): the fix is due before the next run, and a wrapped check would then fail with «looks fixed».
- **Б-62 — «Одна привычка», stand: the start form's hint outlives its reason** (13 Dec 2026, stand c8581cd; found
  while covering Dasha's question of 23:23 about «Начать» and the optional tiny version). «Начать» is off until a habit
  is typed and a design chosen, and the tiny version is optional — that works. But the hint under the button
  («Напиши привычку и выбери, что будет расти.») is drawn only with the form: when the design is chosen first and the
  habit typed after it, the button turns on while the hint stays, until the next redraw. Fix: the input handler that
  toggles the button should add or remove the hint too. Test: «a design and a tiny version without a habit …» in
  `privychka.stand.flow`. Dasha, 13 Dec 2026, 23:31: approved for production («пускай этот баг не блокирует прод»),
  to be fixed after the morning runs of 14 Dec.
- **Б-58 — Russian texts: a spaced dash can start a line** (13 Dec 2026, stand and production; found when the hub
  baselines were re-shot after release 9b71511). On the hub «А февраль ⏎ — переходный месяц» in «Скоро» (412 and
  768 px) and «а Okoshki ⏎ —» in «О проекте» and the footer (320 and 360 px); on the Offline Saturdays cover one
  line at 430 px, before the first flight. The space before the dash is a regular one, so the dash may wrap; Dasha
  disliked the same thing in the Saturdays hint on 12 Dec («переносится на вторую строку с тире в начале»). Fix:
  glue every spaced dash to the word before it with U+00A0, as short words are glued. `hangingWords` now reports
  "word ⏎ —" in both languages; the known lines are filtered by `KNOWN_HANGING`, and the bug itself is a markup check
  (a count, the same on every machine): «RU: a dash never starts a line …» in `hub.progress`, `hub.stand`,
  `subboty.live`, `subboty.stand.typography`. Dasha, 12 Dec 2026, 23:14: do not glue the dashes («пока что ничего»),
  so it stays as it is until she asks; approved, the verdict no longer waits for it.
- **П-2 — «Итоги»: Tab leaves an open window or the book for the hidden page behind.** Not a blocker: only
  keyboard users notice, nothing is lost. Dasha's decision (8 Dec 2026): leave «Итоги» untouched now, come back in
  January–February 2027. Tests: "known issue: Tab stays inside …" in `itogi.window`.
## Observations (not defects, worth a decision)

- **«Слово дня» on a short screen:** the sheet follows the screen's height, so on iPhone 15 in Safari (393×659) it is
  only 176 px wide and long Neon dates («25 ЯНВАРЯ · ПОНЕДЕЛЬНИК») go to two lines, by the Б-19 rule. The old test
  assumed «360 px and wider: one line»; it now checks the rule itself (two lines only when one line can't fit at
  10 px) and one line on a tall 393×852 phone.

- **Language memory differs between calendars.** The hub, «Год с собой» and «Слово дня» share the
  `god-lang` choice; «Офлайн-субботы» keeps its own `subboty-lang`, so a language picked on the hub
  does not follow you there unless the link carries `?lang=`.
- **First-visit language differs.** «Слово дня» follows the browser language; «Год с собой» and
  «Офлайн-субботы» always start in Russian (a deliberate choice in their code).
- **Month progress bars** in «Год с собой» are 12 px tall — below the 24 px touch target — but the
  month tabs do the same job at full size, which satisfies WCAG 2.5.8's "equivalent" exception.

## Resolved

- **Б-61 — the stands' hub (a98b34d): the English «Одна привычка» card lost the italics of the book title** (13 Dec 2026,
  stand only). Fixed in 7f757dc (13 Dec 2026, stand): `<i>Atomic Habits</i>` again. Test: «EN, the title in italics» in
  `hub.cards.spec.ts`, an ordinary check.
- **Б-60 — «Слово дня», stand: the wrapped copy error spilled past its plate** (13 Dec 2026, found in CI on stand
  929c585: «Не получилось» is 95 px in the CI font, the plate left 76 px on the 118 px sheets). Fixed in 7f757dc (13 Dec
  2026, stand): in the `wr` state the plate is the sheet minus 8 px, padding 7 px 6 px. Test: the six-screen check in
  `slovo.stand.copy.spec.ts`, an ordinary check again.
- **Б-59 — the stands' hub (929c585, god/hub-next): no `<footer>` opening tag** (13 Dec 2026, stand only; found by the
  line-wrapping check: «О проекте», «Об авторе» and the contacts missed the footer grid and the short-word glue). Fixed in
  395f1b6 (13 Dec 2026, stand). Now ordinary checks: «the project, author and contacts sections sit in a <footer>» in
  `hub.stand.next.spec.ts` and the RU wrapping check in `hub.stand.spec.ts`.
- **Б-56 — «Слово дня», stand: «Скопировано» did not fit the sheet on the three short screens** (12 Dec 2026, stand
  e49c70b, found in CI: 125 px in the Linux font of CI on the 118–124 px sheet the stand panel leaves on 320×460,
  320×568 and 375×553, paper and glass styles). Fixed in c68fc48 (13 Dec 2026, stand only; production with the next
  release): 11 px only where 13 px does not fit, the copy error wraps to two lines inside the sheet, and the plate is
  light in the tone of each style. Regular checks in `slovo.stand.copy.spec.ts`: inside the sheet on six screens in every
  style and language, success and error, the 11 px / two-line rule measured against the message's own width, and the
  plate colours with a contrast of at least 4.5:1.
- **П-9 — «Одна привычка», stand: the check-in buttons kept 8 px between them up to 340 px too** (12 Dec 2026). The
  3b4a03a record said 6 px up to 340 px, but a later `.marks{gap:8px}` won over the media rule. Dasha (12 Dec 2026,
  23:20): 8 px everywhere; the dead rule was removed on the stand in c68fc48. The gap is checked from 320 px.
- **Б-57 — «Одна привычка», stand: after «Да, стереть всё» the focus fell to the page body** (12 Dec 2026). Fixed in
  378b8ad (stand only): the first field of the start screen takes the focus. The test is a regular check again.
- **Б-52 — «Слово дня»: «Фраза скопирована» (155 px) was cut by a sheet narrower than that on short phones** (11 Dec
  2026). Fixed on the stand in e49c70b (Dasha, 11 Dec 2026, 23:00): «Скопировано» / "Copied"; production gets it with
  the next release. The test is a regular check: one line inside the sheet, 320×460 to 1280×720, RU and EN, every style.
- **Б-51 — «Слово дня», stand: 10 px instead of 12 between «Сразу к сегодняшнему листку» and the stand panel** (11 Dec
  2026). Fixed in e49c70b (stand only): 12 px to the panel's outer edge. The gap check is a regular check (±1 px).
- **П-6 — «Слово дня», stand: the stand panel covered «Сразу к сегодняшнему листку» on 320×568** (10 Dec 2026). Fixed
  in 3b4a03a (stand only): below 700 px the panel is one compact line. The Б-31 test is a regular check again.
- **П-4 — «Одна привычка»: «По / минимуму», «Не / вышло» on a narrow screen.** Fixed in 3b4a03a (stand only); the
  window test is a regular check (paused with the One Habit suite since 11 Dec 2026).
- **Б-47 — «Итоги» and «Год с собой»: no › from yesterday's window to today's until today's is opened.** Not a defect:
  Dasha, 11 Dec 2026, «так задумано» — ‹ › lead only to windows already opened. The tests now check that behaviour.
- **Б-50 — reminder files bend two line rules of RFC 5545** (10 Dec 2026, stand and production): lines over 75 octets
  are not folded (A Year With Yourself DESCRIPTION 93, Saturdays SUMMARY 87) and the Saturdays and One Habit files do
  not end with CRLF. ical.js reads all three; strict calendar apps may not. Tests: «… as a calendar app reads it». **Fixed on the stand in 030179d (10 Dec 2026); a regular check now.**
- **Б-49 — «Офлайн-субботы»: a logbook opened again half-way starts from its first question** (10 Dec 2026, stand and
  production; found by the same-step upgrade check). Every answer, the half-typed one too, is kept; only the place is
  lost. Test: `subboty.stand.logbook.spec.ts` › «opened again half-way through the logbook … (Б-49)». **Fixed on the stand in 030179d (10 Dec 2026); a regular check now.**
- **Б-48 — «Одна привычка»: the «Изменить привычку» sheet traps Tab among its three buttons** (10 Dec 2026, stand,
  since f9e8a7d made the fields textareas): Tab never comes back to the fields, Shift+Tab from the first field lands on
  «Отмена». Test: `privychka.stand.flow.spec.ts` › «Tab and Shift+Tab stay inside the sheet … (Б-48)». **Fixed on the stand in 030179d (10 Dec 2026); a regular check now.**
- **Б-45 — «Офлайн-субботы»: a long word without spaces runs out of its box** (found 10 Dec 2026 by the new upgrade
  check, stand and production: the same code since fd004b0 «(stand 0ffbbb3)»). A logbook answer, the bonus letter and a
  baggage tag do not break a word longer than the line: it runs past the card and the screen edge, and on a phone the whole
  page gets wider than the screen (1681 px on a 320 px screen). Nothing is lost. Fix: `overflow-wrap: anywhere` on the
  answer texts and the tag, `min-width: 0` on the tag's text next to ×. Test: `subboty.stand.upgrade.spec.ts`. **Fixed on the stand in 030179d (10 Dec 2026); a regular check now.**
- **Б-46 — «Офлайн-субботы»: «Изменить» does not fit its button on a finished flight at 320 px** (found 10 Dec 2026,
  stand and production): 98 px of text in a 92 px button, the word touches and crosses the border. 360 px and wider, and
  English, are fine. Test: `subboty.stand.logbook.spec.ts` › «RU: the buttons under a finished flight hold their labels». **Fixed on the stand in 030179d (10 Dec 2026); a regular check now.**
- **9 Dec 2026 — Б-44 on the «Одна привычка» stand (found in 9ab1584, fixed in 1458c5a):** on a 320 px screen the
  tamagotchi final screen's «Начать следующую привычку» ran 7 px past the edge. Buttons in a row now wrap their label;
  a regular check for all three designs, RU and EN, at 320 px (the button, the three counts, no sideways scroll).
- **9 Dec 2026 — Б-43, the site's «Deploy» did not always publish (site 0c894a0, service change):** publishing is tried up
  to three times, the third with a freshly uploaded artifact. okoshki-qa 2fdf754 makes a site run wait up to 20 minutes
  for a re-run instead of failing at the first failed deployment.
- **9 Dec 2026 — «Одна привычка» stand, sites 2791384, a44876a, e81c9ae (stand only):** windows 1–3 now hold Dasha's
  draft texts and 4–25 sample texts. Tests check the drafts only for being there (no text in assertions or messages,
  CLAUDE.md), assert the samples, the answer field in windows 2, 3, 10 and 17; the habit block opens the window card,
  «Изменить привычку» is a quiet link at its bottom; the new «На потом» text; the stand panel «черновые тексты».
- **9 Dec 2026 — Б-42 on the «Одна привычка» stand (site bf34fcd):** the design cards draw their previews without SVG
  text, so each card shows exactly its label («Тамагочи», «Кристалл», «Камелия») and is named by it; the level text
  «Ур.N» stays in the windows. Regular checks in `privychka.stand.ui.spec.ts` (axe on every screen with no exception,
  card texts and names RU / EN, no text in the previews before the start, «Ур.N» in a tamagotchi window).

- **9 Dec 2026 — the release to production (site 75e1982, «(stand 7e448fd)»; the first one through the Deploy «QA
  gate», Б-27):** Б-20…Б-26, Б-28, Б-30, Б-33…Б-36 and the stand hub are on okoshki.space. The hub card checks
  (`hub.cards.spec.ts`, formerly `hub.stand.progress.spec.ts`) now run on the real hub and the stands' hub alike:
  progress as a heading and a list, zero progress and hints, the December branch, 2028, chips, card links, «Скоро»
  2×2. Б-22 is a regular check (out of `KNOWN_BUGS` and `KNOWN_HANGING`); the real calendars get hanging-word checks
  in spoiler-free states (before the launch), Б-23 and Б-28 on the real pages, the «Итоги» window scrollbars on
  /itogi/ (itogi-v21). The 365 real «Слово дня» sheets are laid out with the production script now, so the
  «before Б-20 in production» check is gone. Tests that compared text with plain spaces now allow U+00A0.
- **9 Dec 2026 — «Одна привычка» stand, sites ca1581a and 9ab1584 (stand only):** every design keeps its own colour on
  the start screen (also for the next habit; an old one-colour draft opens on the first colours); the tamagotchi is all
  Pixelify Sans again, with О, П and К drawn into its Cyrillic file: a check measures every character on the tamagotchi
  screens (RU and EN) with two different fallbacks and fails if any of them is not drawn by Pixelify Sans itself. Visual
  snapshots of the tamagotchi heading and window card. ca1581a was not published by its own «Deploy» (Б-43).
- **9 Dec 2026 — «Одна привычка» stand, site 77f8c6e (stand only):** one font (Cormorant Garamond; the tamagotchi
  Pixelify Sans + Nunito for now), four colours per design (violet tamagotchi, silver crystal), the tiny version on top
  instead of the «Минимум» line, «Изменить привычку» in a modal sheet (save, empty name, Escape / «Отмена» / shade,
  focus trap and return), the next habit picked from «На потом» after the first one, the stand's «К 25-му окну»,
  picture captions in the page language, the new empty «На потом» text, check-in buttons on one line. The Manrope
  checks of 8296980 / c5e3c61 were replaced. No new defects.
- **9 Dec 2026 — «Одна привычка» stand, sites 8296980, c5e3c61, 9ee65c8 (stand only):** Dasha re-decided Б-41: a late
  check-in now opens today's window right away (no day is lost); a check-in on the window's own day opens the next one
  tomorrow from 4:00. The Б-41 checks were rewritten for that, the old «4:00 of the day after the check-in» test is gone.
  New coverage: camellia colours cream / terracotta / sage / blush, the answer field in placeholder windows 3, 10, 17
  (saved while typing, kept after a reload, a check-in, a backup and its restore), the camellia caption (December to
  February, window 19 and the final screen, camellia only), an empty tiny version («по минимуму» still counts), the new
  miss and waiting texts, guide steps 1 and 4, the guide in the middle on wide screens, Manrope 500 / 600 bold text.
- **9 Dec 2026 — Б-37…Б-41 on the «Одна привычка» stand (site 31a2b68):** the typography script glues with U+00A0;
  the picture is the image (`#stage > svg` has `role="img"` and the name, `#stage` none), so the title, the habit,
  the home link and RU / EN are reachable; contrast at least 4.5:1 in every theme; the design cards are named
  «Тамагочи», «Кристалл», «Камелия»; a late check-in keeps its window until 4:00 of the day after the check-in, and
  the check-in can still be changed (old records without that day work as before). Regular checks in
  `privychka.stand.flow.spec.ts` and `privychka.stand.ui.spec.ts`. Found Б-42 next to Б-40.

- **9 Dec 2026 — Б-34, Б-35, Б-36 on the stand (site 73d92e5), production after the release:** the stands hub counts
  all 366 days on 31 December 2028; after 2027 «Слово дня» shows nothing with no favourites (the heart hint stays for
  2027 only, the card link sits at the bottom); the «Слово дня» date is never below 10 px in any style (Glass on
  375×667 and 393×659 is raised to 10 px and wraps). Regular checks in `hub.stand.progress.spec.ts` and
  `slovo.layout.spec.ts`. The first two were found while checking 2028 for Dasha; the stand hub tests lift the
  stand's clock stop in the test page only.
- **9 Dec 2026 — Б-33 on the stand (site c2be380), production after the release:** once the date is being fitted it
  never goes below 10 px. The cause was double: the last 2 % step could pass 10 px, and in Neon at 320×568 the date
  already started at 9.81 px. Now regular checks in `slovo.layout.spec.ts`: on every device and style a fitted date
  is at least 10 px; Neon and Glass at 320×568 are fitted to 10 px on two lines.
- **9 Dec 2026 — Б-28 and Б-30 on the stand (site 00ef1fc), production after the release:** Escape in «Слово дня»
  closes the topmost layer (a sheet from the favourites goes back to the favourites, then they close; the style
  sheet closes) and gives the focus back to the button that opened it, and does nothing with nothing open; in «Год с
  собой», when the last answer is erased in another tab, the closed book leaves the focus on the note under the
  disabled «Открыть книгу». Regular checks now in `slovo.stand.interactions.spec.ts` and `god.stand.a11y.spec.ts`.
- **8 Dec 2026 — Б-31 and Б-32 on the stands (site fcc304e):** the «Слово дня» stand panel leaves room for the
  catch-up button and the hint (Paper and Neon, 1280×720 to 320×568; a mouse click works again, the catch-up steps
  click again); flight 01's placeholder surprise carries the note mark, so «Записка из прошлой субботы» is covered
  (`subboty.stand.note.spec.ts`: before take-off and in flight, gone after landing, RU / EN, no answer or a blank
  one, no mark, plain text, end to end). Site c376e81 (stand only): soft light scrollbars in the «Итоги» stand
  window with a mouse, checked through computed styles and style rules.
- **8 Dec 2026 — Б-26 on the stand (site f3a840a), production after the release:** when the open book of «Год с
  собой» is redrawn (another tab saves, 400 ms after a save here, a month chosen with the keyboard), the focus stays
  on the button of the same month; if that month is gone, on the chosen month. Tests in `god.stand.a11y.spec.ts`
  are regular checks now. Same commit, also covered: Б-23 (the letter card first, with a rocking envelope that
  opens on a letter day, `god.stand.letter-card.spec.ts`), Б-24 («Бортовой журнал · Рейс 01», logbook tests),
  Б-25 (hub progress as a heading and a list with «ждут ответа», `hub.stand.progress.spec.ts`); site 4b317a2 —
  Б-29 (the date panel of the «Слово дня» stand, `slovo.stand.panel.spec.ts`).
- **8 Dec 2026 — Б-18, Б-19 in production (site 590047f):** the hub keeps short words and numbers with their
  neighbours in every text (progress lines balanced); the date line of «Слово дня» keeps 12 px margins and wraps the
  weekday only on 320 px Neon. The hub wrapping test covers all texts now; the CI-only check of the 365 real sheets
  runs with the strict date rules.
- **8 Dec 2026 — Б-14, Б-15, Б-16, Б-17 (site e684836):** a half-typed baggage item survives a save in another tab;
  the copy button keeps its place, tick and focus (its class is now `ok`); the stands' strip keeps the language;
  the dialogs of «Год с собой» and «Слово дня» keep the focus inside (inert page, Tab and Shift+Tab wrap) and give
  it back to what opened them.
- **8 Dec 2026 — Б-13 (stand only, site 743e1ad):** a day set in the «Год с собой» stand panel now passes
  midnight: leaving or reloading the page writes the stand time back to `test:god-stand-day` (with seconds).
- **8 Dec 2026 — bug report no. 3:** restoring a backup in «Офлайн-субботы» now merges it into what is there
  (per flight the entry changed last wins; baggage joined by id; this device keeps its own tab and settings)
  instead of replacing the year. The «Итоги» PDF is saved as `itogi-2026-book.pdf` in both languages (test
  browsers saved the Cyrillic name as `download`). A landed flight now counts as «ПРИБЫЛ» with its hours and
  boarding pass even if its logbook stays empty; a flight that never landed stays «ОТМЕНЁН».

- **8 Dec 2026 — the whole bug report no. 2 was fixed the same day:** baggage check-in from the moment a flight
  opens; the language switch now updates `?lang` (hub, «Слово дня», «Офлайн-субботы», «Итоги»); the guide and
  the flight card trap focus, make the page inert, close with Escape and give focus back; the envelope's name
  includes «Рейс 01»; the pass stack no longer covers the stand panel; the stand's «Суббота →» walks every
  boarding day; two open tabs merge their changes and show each other's at once; `?lang=en` survives a browser
  that can't save; «Офлайн-субботы» and «Слово дня» warn when saving fails (`#nosave`); ‹ › skip windows that
  are still locked. Their tests are regular checks now.

- **7 Dec 2026 — the whole first bug report was fixed the same day:** logbook text lost on reload
  («Офлайн-субботы»; now saved while typing and on `pagehide`/`visibilitychange`), red buttons, grey captions
  and the «Как это работает» link below 4.5:1 contrast, the boarding-pass stack and «Год с собой» buttons
  (RU/EN, month tabs, day doors) named differently from what they show, «Итоги года» door names (planned for
  January, fixed early), «Слово дня» hint wider than small phones (EN button off-screen at 320 px) and its
  missing `og:url`/image tags, and the hub heading overflowing 320 px screens. Their tests are regular
  checks now.

- **7 Dec 2026 — "no analytics" vs. Cloudflare Web Analytics.** Production pages load Cloudflare's
  cookieless visit counter (`static.cloudflareinsights.com`, `POST /cdn-cgi/rum`) while the privacy notes
  said there was no analytics. The counter stays; the hub and «Год с собой» now say that visits are
  counted anonymously by Cloudflare Web Analytics. Tests now check the wording and that nothing else
  tracks visitors.

- **7 Dec 2026 — «Итоги года» moved next to the other calendars.** The hub read «Итоги» progress from
  okoshki.space storage while the calendar lived on dashayushkova.github.io, so the hub picture never
  showed opened windows. The calendar now has a copy at okoshki.space/itogi/ and the hub links there.
  Its service worker was changed to clear only `itogi-` caches: the original cleared every cache, which on
  the shared okoshki.space storage would have wiped the other calendars' offline copies.

## Verified and fine

Service workers clean only their own caches (a past bug where one calendar's update wiped another's
offline copy stays fixed — covered by a test); every scrambled question, phrase and weekly surprise
decodes in both languages; every precached file and manifest icon exists at its declared size; IBANs
pass the mod-97 checksum and the TRON address is well-formed; no page sends data anywhere or sets cookies.
