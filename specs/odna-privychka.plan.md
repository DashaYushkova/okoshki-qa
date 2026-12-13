# Test plan: «Одна привычка» — One Habit

25 windows for one habit (stand only for now): the start form with three designs and their colours, a window a day with a message, a task and an evening check-in, a late check-in, the picture that grows (camellia, crystal, tamagotchi) and its captions, the strip of 25 days, the final screen and «Что дальше?», «На потом», «Мои привычки», editing and starting over, «Стереть всё», backups and the reminder, sharing, languages, layout and accessibility. Windows 1–3 hold Dasha's draft texts and are never read by the tests.

_Scenarios below are generated from the suite (`npm run docs`); each line is one test._

## Одна привычка · stand static checks @seo @pwa

- the stand is not indexed, is in Russian and installable in both languages _(HTTP)_
- fonts are self-hosted, nothing from Google Fonts or other sites _(HTTP)_
- only Cormorant Garamond and Pixelify Sans are declared and precached _(HTTP)_
- the stand’s service worker has its own cache and every file it precaches exists _(HTTP)_
- windows 1–3 hold draft texts and 4–25 sample texts; 2, 3, 10 and 17 ask a question _(HTTP)_

## Одна привычка · the real site @live @pwa

- okoshki.space/odna-privychka/: 404 before its release; after it the calendar, with a cache, manifests and fonts of its own _(HTTP)_
- the picture of its card on the main page answers 200 once it is released _(HTTP)_

## Одна привычка (live) · before the start @e2e @live

- 15 December: «Откроется 1 января», «Через 17 дней», the three designs, no way to start, no stand panel
- in English: «Opens on January 1»
- 31 December, 3:30: «Уже завтра»; from 4:00 the start form, a day early

## Одна привычка (live) · the start form @e2e @live

- «Начать» waits for a habit and a design; the tiny version is optional (nothing is started here)
- in English the form reads «Tiny version (optional)» and the designs are Tamagotchi, Crystal, Camellia

## Одна привычка (live) · quality @a11y @ui @live

- before the start: no accessibility violations; nothing wider than the screen at 320 px
- the start form: no accessibility violations; nothing wider than the screen at 320 px
- the page loads nothing from the stands (/test/)

## Одна привычка (live) · the card on the main page @e2e @live

- #aHab links to odna-privychka/ with the language, and its picture answers 200

## Одна привычка · wording @i18n

- RU: «Честно о сроках» on the start screen and before the start
- RU: the final screen says the habit needs about another month
- RU: the reminder says what it is for
- RU: «Ещё 25 шагов с этой же привычкой» has its hint right under it (1b4278d)
- EN: «Честно о сроках» on the start screen and before the start
- EN: the final screen says the habit needs about another month
- EN: the reminder says what it is for
- EN: «Another 25 steps with the same habit» has its hint right under it (1b4278d)

## Одна привычка · a long task wraps @ui

- RU at 320 px: window 12
- RU at 390 px: window 12
- EN at 320 px: window 12
- EN at 390 px: window 12

## Одна привычка · the reminder time field @ui

- 320 px: 44 px tall, no padding above or below, a 42 px line, so the time sits in the middle
- 390 px: 44 px tall, no padding above or below, a 42 px line, so the time sits in the middle
- 768 px: 44 px tall, no padding above or below, a 42 px line, so the time sits in the middle

## Одна привычка · the top line of the start screen @ui

- start, 390 px
- start, 1280 px
- before the start, 390 px
- before the start, 1280 px

## Одна привычка · privacy @privacy

- start, check in, the guide, the answer field, a backup and a reminder: no other host, no data sent

## Одна привычка · the start screen @e2e

- RU, the start screen: the line about the book it builds on comes right after the lead (9145c53, 809a919)
- RU, «Откроется 1 января»: the line about the book it builds on comes right after the lead (9145c53, 809a919)
- EN, the start screen: the line about the book it builds on comes right after the lead (9145c53, 809a919)
- EN, «Откроется 1 января»: the line about the book it builds on comes right after the lead (9145c53, 809a919)
- RU: the examples are «Читать полчаса в день» and «2 страницы», the same in the edit sheet (035c56e)
- EN: the examples are «Read 30 minutes a day» and «2 pages», the same in the edit sheet (035c56e)
- the four habit fields are one-row text areas of up to 80 characters (f9e8a7d)
- camellia, RU: both examples fit on one line at 320, 360 and 390 px (035c56e)
- camellia, EN: both examples fit on one line at 320, 360 and 390 px (035c56e)
- crystal, RU: both examples fit on one line at 320, 360 and 390 px (035c56e)
- crystal, EN: both examples fit on one line at 320, 360 and 390 px (035c56e)
- pet, RU: both examples fit on one line at 320, 360 and 390 px (035c56e)
- pet, EN: both examples fit on one line at 320, 360 and 390 px (035c56e)
- a long habit wraps and the field grows; line breaks become spaces (f9e8a7d)
- Enter in the habit field starts only once a design is chosen; it never adds a line
- Enter in the tiny version of the edit sheet saves it and closes the sheet

## Одна привычка · the window line @e2e

- window 1: just «Утро · шаг 1 из 25», nothing behind or left (9702064)
- window 2: just «Утро · шаг 2 из 25», nothing behind or left (9702064)
- window 8: just «Утро · шаг 8 из 25», nothing behind or left (9702064)
- window 12: just «Утро · шаг 12 из 25», nothing behind or left (9702064)
- window 13: just «Утро · шаг 13 из 25», nothing behind or left (9702064)
- window 24: just «Утро · шаг 24 из 25», nothing behind or left (9702064)
- window 25: just «Утро · шаг 25 из 25», nothing behind or left (9702064)

## Одна привычка · «Стереть всё» in the footer @e2e

- a fresh start screen has nothing to erase, so no «Стереть всё»
- with only «На потом» there is «Стереть всё»
- with only «Мои привычки» there is «Стереть всё»
- with a habit under way there is «Стереть всё»
- its question opens right under the footer buttons and says so with aria-expanded
- EN: the question and its buttons
- after «Да, стереть всё» the focus is on the page, not lost: the first field of the start screen
- RU at 320 px: the open question and both buttons fit, nothing sticks out
- EN at 320 px: the open question and both buttons fit, nothing sticks out

## Одна привычка · «‹ Назад к итогам» @e2e

- «Ещё 25 окон» → back: the final screen again, nothing filed under «Мои привычки»
- a habit from «На потом» → back: the final screen again, the habit back at the top of «На потом»
- «Другая привычка» → back: the final screen again
- the way back survives a reload, and is gone once «Начать» is pressed
- a first habit has no way back: the start screen of a new visitor shows none
- in English: «‹ Back to your results»

## Одна привычка · «Мои привычки» @e2e

- 1 habit: newest first, 1 shown, no button
- 6 habits: newest first, 6 shown, no button
- 7 habits: newest first, 6 shown, «Показать все» and «Свернуть»
- 15 habits: newest first, 6 shown, «Показать все» and «Свернуть»
- each habit: short dates and the tally as squares named in words; an unfinished one says where it stopped
- in English: «Show all», «Show less», the tally and «Stopped at step N»

## Одна привычка · captions on the picture @e2e

- camellia, window 1: «Камелия будет расти вместе с привычкой»
- camellia, window 7: «Появился первый бутон»
- camellia, window 11: «Бутонов уже три»
- camellia, window 7 (all «по минимуму»): «Появился первый бутон»
- camellia, window 18: «Раскрывается первый цветок»
- camellia, window 19: «Раскрывается второй цветок»
- camellia, window 21: «Раскрывается верхний бутон»
- camellia, window 18 (all «по минимуму»): «Раскрывается первый цветок»
- camellia, window 20: «До полного цветения осталось совсем чуть-⁠чуть»
- camellia, window 25: «Камелия выросла вместе с привычкой и зацвела»
- camellia, the final screen: «Камелия выросла вместе с привычкой и зацвела»
- crystal, window 20: «Ещё немного, и друза полностью вырастет»
- crystal, window 25: «Друза выросла вместе с привычкой и сияет»
- crystal, the final screen: «Друза выросла вместе с привычкой и сияет»
- pet, window 20: «Ещё чуть-чуть — и будет совсем взрослый»
- pet, the final screen: «Вырос вместе с привычкой!»
- pet, the final screen (all «по минимуму»): «Вырос вместе с привычкой!»
- crystal, the final screen (all «по минимуму»): «Друза выросла вместе с привычкой и сияет»
- the camellia never says «Распустился …» any more, in any window
- RU at 320 px: every caption stays inside the picture and off the heading
- RU at 390 px: every caption stays inside the picture and off the heading
- EN at 320 px: every caption stays inside the picture and off the heading
- EN at 390 px: every caption stays inside the picture and off the heading

## Одна привычка · the app icon @pwa

- nothing chosen yet: icon-pet-aqua-192.png
- nothing chosen yet, EN: icon-pet-aqua-192.png
- a crystal draft in violet: icon-crystal-violet-192.png
- a tamagotchi draft with no colour yet, EN: icon-pet-aqua-192.png
- a camellia draft in sage: icon-192.png
- a tamagotchi habit in peach, EN: icon-pet-peach-192.png
- a crystal habit in silver: icon-crystal-silver-192.png
- a camellia habit in terracotta: icon-192.png
- the icon changes as soon as a design, a colour or the language is picked

## Одна привычка · the reminder as a calendar app reads it @e2e

- 30 mornings from tomorrow at the chosen time, local time, with an alert

## Одна привычка · before the start @e2e

- before 31 December 2026, 4:00 it says when it opens and shows the three designs, with no way to start
- 2026-12-29T12:00: «Через 3 дня.»
- 2026-12-30T12:00: «Через 2 дня.»
- 2026-12-31T03:30: «Уже завтра.»
- in English
- it opens on 31 December 2026 at 4:00, a day early, with the start form

## Одна привычка · the start form @e2e

- «Начать» waits for a habit and a design; the two-minute version may stay empty
- a design and a tiny version without a habit: «Начать» stays off, Enter does nothing; the habit alone turns it on
- designs are pressed one at a time, in the order Tamagotchi, Crystal, Camellia; the page takes the design’s theme
- pet: four colours aqua / pink / peach / violet, the first by default, named in both languages (77f8c6e)
- crystal: four colours aqua / violet / pink / silver, the first by default, named in both languages (77f8c6e)
- camellia: four colours cream / terra / sage / powder, the first by default, named in both languages (77f8c6e)
- a colour is pressed one at a time and paints the page; a colour the next design lacks falls back to its first
- each design keeps its own colour on the start screen; choosing one does not repaint the others (ca1581a)
- an old draft with one colour for all designs still opens, with each design on its first colour (ca1581a)
- a pet colour repaints only the pet card; the other cards keep their colours and pressed colour (ca1581a)
- a crystal colour repaints only the crystal card; the other cards keep their colours and pressed colour (ca1581a)
- a camellia colour repaints only the camellia card; the other cards keep their colours and pressed colour (ca1581a)
- …and the colours are still there for the next habit (ca1581a)
- the new tamagotchi colour violet is kept after the start and shown in the window (77f8c6e)
- the new crystal colour silver is kept after the start and shown in the window (77f8c6e)
- a camellia colour paints the page and stays after the start (c5e3c61)
- what is typed survives a reload

## Одна привычка · a window a day @e2e

- window 1: the habit and its tiny version on top, the note and the task, three check-ins, a strip of 25 days
- a check-in is pressed, keeps the focus, says what it means, and can be changed until the next window
- the picture grows right after a check-in
- the next window opens only on a new day, from 4:00, once this one is checked in
- a window not checked in waits and says when it opened
- a late check-in opens today’s window right away, and no day is lost (9ee65c8)
- …also after several missed days: one check-in, then today’s attempt; a late «не вышло» opens the same step again today (929c585)
- in English the waiting window says today’s window opens right away (9ee65c8)
- after «не вышло» the same step opens again the next day and says to just try again (929c585)
- after «по минимуму» or «сделано» it does not, and the next step opens
- a habit name is shown as text, never as markup

## Одна привычка · «На потом» @e2e

- a habit for later is added, kept after a reload and removed with «×»

## Одна привычка · 25 windows and the next habit @e2e

- the 25th check-in shows the final screen with the three counts and the full strip
- «Сохранить картинку» downloads odna-privychka.png
- «Начать следующую привычку» files it under «Мои привычки» and opens the start form again

## Одна привычка · backup and reminder @e2e

- «Сохранить копию» downloads the whole state as odna-privychka-<date>.json
- «Загрузить копию» merges check-ins of the same habit and the «for later» list
- a file that is not a backup of this calendar is refused with a message
- the reminder is a daily .ics event at the chosen time, 30 times, linking to the calendar

## Одна привычка · the tiny version @e2e

- the field reads «Крошечная версия (необязательно)» with its example; EN «Tiny version (optional)»
- with no tiny version there is no «Крошечная версия» line, and «по минимуму» still works and counts
- …and the final screen counts the minimum days of a habit with no tiny version

## Одна привычка · the answer field @e2e

- window 2 asks a question and has a field for the answer
- window 3 asks a question and has a field for the answer
- window 10 asks a question and has a field for the answer
- window 17 asks a question and has a field for the answer
- window 1 has no answer field
- window 4 has no answer field
- window 9 has no answer field
- window 11 has no answer field
- window 12 has no answer field
- window 18 has no answer field
- window 25 has no answer field
- the answer is saved as it is typed and stays after a reload and a check-in
- …and it goes into the backup with its window
- …and «Загрузить копию» brings it back on another device
- in English: «Your answer»

## Одна привычка · no camellia winter caption (395f1b6) @e2e

- January, RU: not on step 18
- January, RU: not on the final screen
- January, EN: not on step 18
- January, EN: not on the final screen
- February, RU: not on step 18
- February, RU: not on the final screen
- February, EN: not on step 18
- February, EN: not on the final screen
- December, RU: not on step 18
- December, RU: not on the final screen
- December, EN: not on step 18
- December, EN: not on the final screen
- June, RU: not on step 18
- June, RU: not on the final screen
- June, EN: not on step 18
- June, EN: not on the final screen

## Одна привычка · editing the habit in a sheet @e2e

- the sheet is a modal dialog with both fields filled in and the focus in the first one
- «Сохранить» changes the habit and its tiny version and gives the focus back to «Изменить привычку»
- an empty tiny version removes its line; an empty habit is not saved and the sheet stays open
- Escape closes the sheet without changes and gives the focus back
- «Отмена» closes the sheet without changes and gives the focus back
- a tap on the shade closes the sheet without changes and gives the focus back
- Tab and Shift+Tab stay inside the sheet and go round all of it, the two fields too (Б-48)
- in English: «Edit habit»
- the final screen shows the habit and its tiny version, with no «Изменить привычку»

## Одна привычка · picking the next habit from «На потом» @e2e

- after the first habit: «Взять из списка «на потом»:» with the habits; a tap puts it in the field and takes it off the list
- not before the first habit is over, and not when «На потом» is empty
- …and not when «На потом» is empty

## Одна привычка · stand: «К 25-му шагу» @e2e

- it is there only once a habit has started
- it checks in steps 1–24 over the 26 days before, two of them «не вышло», and opens step 25 today; then the final screen and the pick from «На потом»

## Одна привычка · picture captions @i18n

- camellia, window 1: «Камелия будет расти вместе с привычкой», no arrow; EN «The camellia will grow along with your habit»
- crystal, window 1: «Первый кристалл, а вместе с привычкой вырастут и другие», no arrow; EN «Your first crystal; more will grow along with your habit»
- pet, window 1: «Вот-вот вылупится и будет расти вместе с привычкой», no arrow; EN «About to hatch, and it’ll grow along with your habit»
- camellia: captions on windows 1–25 and the final screen are English on the English page
- camellia: captions on windows 1–25 and the final screen are Russian on the Russian one
- crystal: captions on windows 1–25 and the final screen are English on the English page
- crystal: captions on windows 1–25 and the final screen are Russian on the Russian one
- pet: captions on windows 1–25 and the final screen are English on the English page
- pet: captions on windows 1–25 and the final screen are Russian on the Russian one
- crystal, «Вчерашний»: a drawn arrow; the mirrored one means the caption sits to the left, aligned right
- no arrow characters in any caption; «Камелия зацвела» has a drawn arrow

## Одна привычка · the habit block under the picture @ui

- pet, RU, 320 px: a long habit sits in the card and runs into nothing
- pet, RU, 430 px: a long habit sits in the card and runs into nothing
- pet, EN, 320 px: a long habit sits in the card and runs into nothing
- pet, EN, 430 px: a long habit sits in the card and runs into nothing
- crystal, RU, 320 px: a long habit sits in the card and runs into nothing
- crystal, RU, 430 px: a long habit sits in the card and runs into nothing
- crystal, EN, 320 px: a long habit sits in the card and runs into nothing
- crystal, EN, 430 px: a long habit sits in the card and runs into nothing
- camellia, RU, 320 px: a long habit sits in the card and runs into nothing
- camellia, RU, 430 px: a long habit sits in the card and runs into nothing
- camellia, EN, 320 px: a long habit sits in the card and runs into nothing
- camellia, EN, 430 px: a long habit sits in the card and runs into nothing

## Одна привычка · footer, the last window, «На потом» @e2e

- the footer has three chips with drawn icons: «Как это работает», «Изменить привычку», «Стереть всё» (fdc2272)
- the start screen: no «Изменить привычку», «Как это работает» stays
- the final screen: no «Изменить привычку», «Как это работает» stays
- window 25 says it is the last one, until it is checked in; window 24 does not
- «На потом» with habits says where they are picked from; the field says «Привычка на потом»
- 320 px: the reminder time field and «Скачать напоминание» do not overlap
- 390 px: the reminder time field and «Скачать напоминание» do not overlap
- 768 px: the reminder time field and «Скачать напоминание» do not overlap

## Одна привычка · «Что дальше?» @e2e

- the final screen offers the same habit again, the habits from «На потом» and a different one
- in English
- with an empty «На потом» there is no list to pick from
- «Ещё 25 окон»: the habit goes to «Мои привычки» and the start form is filled with it, its design and colour
- a habit from «На потом»: it goes into the field and off the list, no design is chosen
- «Другая привычка»: an empty start form with the focus in «Какая привычка?»

## Одна привычка · start over and erase everything @e2e

- «Начать заново с шага 1» asks first; «Отмена» goes back to the link
- «Да, начать заново»: the same habit from window 1 today, the old round in «Мои привычки» as «остановлено на окне 6»
- «Стереть всё» asks first, «Отмена» keeps everything; «Да, стереть всё» starts afresh, keeps the language and other calendars

## Одна привычка · the tamagotchi buttons (9627794) @e2e

- three real buttons named «Выбрать», «Нажать», «Назад» / Select, Press, Back, only on the tamagotchi
- no tamagotchi buttons on the crystal
- no tamagotchi buttons on the camellia
- «Выбрать» frames the icons in turn, sprout → heart → sun → star → sprout, and says which one
- «Нажать» with nothing framed frames the sprout; «Назад» clears the frame
- sprout, step 4, RU: the status screen says only «Шаг 4 из 25», the pet back after 2.6 s
- sprout, the end, RU: the status screen says only «Все 25 шагов», the pet back after 2.6 s
- sprout, step 12, EN: the status screen says only «Step 12 of 25», the pet back after 2.6 s
- sprout, the end, EN: the status screen says only «All 25 steps», the pet back after 2.6 s
- heart: hearts beside the pet for 1.9 s
- star: a doughnut eaten in three bites, whole → bitten → half → crumbs, every 0.55 s
- sun: arrows, the left and right buttons guess, «Угадал!» or «Мимо»; never a third «Мимо» in a row
- sun without a guess: the game ends by itself after 8 s
- «Назад» stops what is going on at once
- a long run of presses never changes the saved habit, and the pet is always back within 3 s
- no WCAG violations while an icon is framed and during the game

## Одна привычка · the tamagotchi line in the middle (33597b4) @ui

- 320 px: as much air above #note as below it (±2 px), also after a resize
- 390 px: as much air above #note as below it (±2 px), also after a resize
- 608 px: as much air above #note as below it (±2 px), also after a resize
- 1280 px: as much air above #note as below it (±2 px), also after a resize
- 1440 px: as much air above #note as below it (±2 px), also after a resize

## Одна привычка · the footer buttons on the left (33597b4) @ui

- 320 px: every row of footer chips starts at the same left edge
- 390 px: every row of footer chips starts at the same left edge
- 1280 px: every row of footer chips starts at the same left edge

## Одна привычка · one caption at the end and on step 20 (П-5) @e2e @i18n

- crystal, the final screen, all «сделано»: «Друза выросла вместе с привычкой и сияет»
- crystal, step 20, all «сделано»: «Ещё немного, и друза полностью вырастет»
- crystal, the final screen, all «по минимуму»: «Друза выросла вместе с привычкой и сияет»
- crystal, step 20, all «по минимуму»: «Ещё немного, и друза полностью вырастет»
- crystal, the final screen, a mix with six «не вышло» days: «Друза выросла вместе с привычкой и сияет»
- crystal, step 20, a mix with six «не вышло» days: «Ещё немного, и друза полностью вырастет»
- camellia, the final screen, all «сделано»: «Камелия выросла вместе с привычкой и зацвела»
- camellia, step 20, all «сделано»: «До полного цветения осталось совсем чуть-⁠чуть»
- camellia, the final screen, all «по минимуму»: «Камелия выросла вместе с привычкой и зацвела»
- camellia, step 20, all «по минимуму»: «До полного цветения осталось совсем чуть-⁠чуть»
- camellia, the final screen, a mix with six «не вышло» days: «Камелия выросла вместе с привычкой и зацвела»
- camellia, step 20, a mix with six «не вышло» days: «До полного цветения осталось совсем чуть-⁠чуть»
- pet, the final screen, all «сделано»: «Вырос вместе с привычкой!»
- pet, step 20, all «сделано»: «Ещё чуть-чуть — и будет совсем взрослый»
- pet, the final screen, all «по минимуму»: «Вырос вместе с привычкой!»
- pet, step 20, all «по минимуму»: «Ещё чуть-чуть — и будет совсем взрослый»
- pet, the final screen, a mix with six «не вышло» days: «Вырос вместе с привычкой!»
- pet, step 20, a mix with six «не вышло» days: «Ещё чуть-чуть — и будет совсем взрослый»
- crystal, step 25 before its check-in: the end caption already («Друза выросла вместе с привычкой и сияет»)
- camellia, step 25 before its check-in: the end caption already («Камелия выросла вместе с привычкой и зацвела»)
- the captions for partial growth never show any more: the end and steps 18–25 in every design

## Одна привычка · what the tamagotchi says @e2e @i18n

- after one «сделано» it hatches: «Вылупился!»
- after one «по минимуму» it hatches too (929c585): «Вылупился!»
- after a first «не вышло» it is still an egg: «Вот-вот вылупится и будет расти вместе с привычкой»
- a day done: «Сыт и счастлив»
- a day at the minimum: «Перекусил, доволен»
- a day that did not happen: «Скучал, но ждёт тебя»
- 6 counted: the second stage: «Подрос: уже не малыш»
- 6 counted, all «по минимуму»: the second stage too: «Подрос: уже не малыш»
- 20 counted: grown: «Вырос!»
- the day after it grew: how the day went again: «Сыт и счастлив»
- 13 counted: a teenager, one of four lines picked by the first step’s day; «не вышло» days change nothing
- the old «Уже подросток» never shows (d449692)

## Одна привычка · the tamagotchi hearts @e2e

- steps 1 and 5: one; 6 and 10: two; 11: three; 20: four; 21, 25 and the end: five
- «не вышло» days add no heart, «по минимуму» counts like «сделано»

## Одна привычка · the crystal says «halfway» on step 13 @e2e @i18n

- crystal, step 13 after 12 «сделано»: «Половина пути позади» in RU, «You’re halfway there» in EN
- crystal, step 13 after 12 «по минимуму»: «Половина пути позади» in RU, «You’re halfway there» in EN
- crystal, step 13 after 12 counted with three «не вышло» days: «Половина пути позади» in RU, «You’re halfway there» in EN
- crystal, steps 12 and 14: no «halfway» caption, in RU or EN
- camellia and tamagotchi, step 13: no «halfway» caption (the crystal only)

## Одна привычка · where the captions sit @ui

- crystal, window 13 (c8581cd): left 234, top 128, 146 wide
- crystal, window 20: left 234, top 128, 146 wide
- crystal, window 25: left 234, top 128, 146 wide
- crystal, the final screen: left 234, top 128, 146 wide
- camellia: the captions above the plant (steps 1, 18, 19, 20, 21) start at 206, are 168 wide and sit as high in RU as in EN
- camellia, step 25 and the final screen: the caption sits upper right (262, 120 wide), just above the top flower

## Одна привычка · the camellia grows from the counted steps @e2e

- buds on 7, 9, 11, 13 and 15; the flowers open from 18, 19 and 21
- each flower opens a little more every step of its own five and is fully open on 25 and at the end
- «не вышло» days add nothing: the same counted steps draw the same camellia, and «по минимуму» grows it like «сделано»

## Одна привычка · the camellia pot and colours @ui

- the saucer has a side, a rim and a well, painted to match the camellia colour
- only the light (cream) and sage pots are speckled; terracotta and powder have no [data-speck] (13efa2f)
- an old camellia saved with the tamagotchi colour (aqua) is shown cream: page, pot and saucer

## Одна привычка · the crystal shape @ui

- the same check-ins draw the same crystals in every colour
- «по минимуму» draws the same crystals as «сделано», «не вышло» days draw none, one more counted step draws more

## Одна привычка · the design cards show the final form @ui

- pet: the card draws exactly the final screen's picture, with no text in it
- crystal: the card draws exactly the final screen's picture, with no text in it
- camellia: the card draws exactly the final screen's picture, with no text in it

## Одна привычка · what moves @ui

- with «reduce motion» nothing moves: no shimmer, no bobbing, no glide

## Одна привычка · what moves @ui › motion allowed

- crystal: sparkles, specks and the glint move on their own layer (svg.fx); the highlights stay put
- crystal: no glint runs in the design cards of the start form, only on the step screen
- tamagotchi: it bobs
- crystal: the highlights follow the pointer, up to 10 px either way
- crystal: the highlights follow the tilt of the phone, 10 px at 30° and no further
- camellia and tamagotchi: nothing follows the pointer

## Одна привычка · when a check-in can be changed · RU, «Сделано» @e2e

- rule 1: the same evening and the next night until 3:59 the check-in can be changed, and the change is kept
- rule 2: from 4:00 the next step is on, and yesterday’s check-in stays as it was, with no way back to it
- rule 3: an unchecked yesterday can be checked in late today, today’s step opens at once, and the late check-in is final
- several days unchecked: only the oldest step waits; one late check-in, and today’s step opens, the days between are not steps

## Одна привычка · when a check-in can be changed · RU, «По минимуму» @e2e

- rule 1: the same evening and the next night until 3:59 the check-in can be changed, and the change is kept
- rule 2: from 4:00 the next step is on, and yesterday’s check-in stays as it was, with no way back to it
- rule 3: an unchecked yesterday can be checked in late today, today’s step opens at once, and the late check-in is final
- several days unchecked: only the oldest step waits; one late check-in, and today’s step opens, the days between are not steps

## Одна привычка · when a check-in can be changed · EN, «Сделано» @e2e

- rule 1: the same evening and the next night until 3:59 the check-in can be changed, and the change is kept
- rule 2: from 4:00 the next step is on, and yesterday’s check-in stays as it was, with no way back to it
- rule 3: an unchecked yesterday can be checked in late today, today’s step opens at once, and the late check-in is final
- several days unchecked: only the oldest step waits; one late check-in, and today’s step opens, the days between are not steps

## Одна привычка · when a check-in can be changed · EN, «По минимуму» @e2e

- rule 1: the same evening and the next night until 3:59 the check-in can be changed, and the change is kept
- rule 2: from 4:00 the next step is on, and yesterday’s check-in stays as it was, with no way back to it
- rule 3: an unchecked yesterday can be checked in late today, today’s step opens at once, and the late check-in is final
- several days unchecked: only the oldest step waits; one late check-in, and today’s step opens, the days between are not steps

## Одна привычка · when a check-in can be changed · a saved habit @e2e

- a step checked in yesterday: at 3:59 still changeable, at 4:00 the next one, on any later day the next one waits

## Одна привычка · «Поделиться» @e2e @privacy

- RU: a row of its own at the bottom, three buttons, the calendar’s line for Telegram and nothing of the visitor
- EN: a row of its own at the bottom, three buttons, the calendar’s line for Telegram and nothing of the visitor
- on the start screen the row is there too
- «Ещё» hands the share sheet the same message, nothing more
- without a share sheet «Ещё» reads «Ссылка» and copies the address
- «Инстаграм»: 1080×1920, by the share sheet on a phone, saved plus instagram.com on a computer
- crystal: the picture is made (1080×1920), never «Не получилось»
- camellia: the picture is made (1080×1920), never «Не получилось»
- pet: the picture is made (1080×1920), never «Не получилось»
- the habit’s name is not in the picture: another name, the same picture
- the picture grows with the habit: a check-in today makes a new one
- before a habit the picture is the calendar’s own; once a habit starts, it is the habit’s
- RU at 320 px: the row fits, labels whole, nothing sticks out
- RU at 360 px: the row fits, labels whole, nothing sticks out
- EN at 320 px: the row fits, labels whole, nothing sticks out
- EN at 360 px: the row fits, labels whole, nothing sticks out

## Одна привычка · «Не вышло» repeats the step · RU @e2e

- rule 4: «не вышло» does not count; the next morning from 4:00 the same step again, «Вчера не вышло…»; a reload keeps it
- rule 6: a repeated step that counts opens the next step the next morning, without «Вчера не вышло»
- rule 5: «не вышло» → «сделано» before 4:00 counts the step, the picture grows at once and the next step opens tomorrow
- rule 5: «сделано» → «не вышло» before 4:00 takes the growth back, and tomorrow is the same step
- rule 5: «сделано» ↔ «по минимуму» changes nothing in the picture
- rules 8 and 10: a late «не вышло» for yesterday opens the same step again today; it is final, the buttons now check in today
- rule 11: several days without a check-in, one late «не вышло»: the same step today, the days between add nothing

## Одна привычка · step 25 and the end · RU @e2e

- rule 12: «не вышло» on step 25 repeats step 25, no end; the end comes once it counts

## Одна привычка · «Не вышло» repeats the step · EN @e2e

- rule 4: «не вышло» does not count; the next morning from 4:00 the same step again, «Вчера не вышло…»; a reload keeps it
- rule 6: a repeated step that counts opens the next step the next morning, without «Вчера не вышло»
- rule 5: «не вышло» → «сделано» before 4:00 counts the step, the picture grows at once and the next step opens tomorrow
- rule 5: «сделано» → «не вышло» before 4:00 takes the growth back, and tomorrow is the same step
- rule 5: «сделано» ↔ «по минимуму» changes nothing in the picture
- rules 8 and 10: a late «не вышло» for yesterday opens the same step again today; it is final, the buttons now check in today
- rule 11: several days without a check-in, one late «не вышло»: the same step today, the days between add nothing

## Одна привычка · step 25 and the end · EN @e2e

- rule 12: «не вышло» on step 25 repeats step 25, no end; the end comes once it counts

## Одна привычка · the strip and the step number from the records @e2e

- «не вышло» days in the middle: step 4 open, 3 cells counted
- «не вышло» on the first day: step 2 open, 1 cells counted
- all «по минимуму»: step 4 open, 3 cells counted

## Одна привычка · what a «не вышло» day leaves behind @e2e

- the answer typed on a step is carried into its repeat; changing it there leaves yesterday’s as it was
- crystal: no «Вчерашний» and no new crystal after a «не вышло» day; after a counted day there is

## Одна привычка · the reminder runs out after 30 days @e2e

- no line without a download, however long the habit takes
- a download keeps its day; the line is not there on day 29, it is there from day 30, with the same button
- downloading from the line counts 30 days anew: the line goes, the focus moves to the reminder button of «Копия и напоминание»
- a download before 4:00 belongs to the day before
- in English
- never after the end of the habit

## Одна привычка · the stand panel @e2e

- before a habit: the status says so, the habit buttons are hidden; RU and EN labels
- the status follows the step, the attempt and the counted steps, with every check-in
- «→ 3:59» and «→ 4:00» go to the next morning of the calendar; «+1 день» keeps the time
- «Напоминание: 30 дней назад» shows the line in the step card, «сбросить» takes it away; the status counts the days
- after the end the status says the habit is done; «Сначала» clears everything and goes to 1 January 2027, 12:00
- «Свернуть» hides the buttons and keeps the date and the status; remembered after a reload; «Развернуть» brings them back

## Одна привычка · languages @i18n

- English window: the same structure with English texts
- the switch changes the language at once and is remembered; ?lang wins
- «Все календари» leads to the stands’ hub in the page’s language
- no Russian is left on the English page, except what the person typed

## Одна привычка · stand panel @e2e

- the panel shows the stand day; «+1 день» moves to the next day; labels follow the language
- «Сначала» wipes the stand and goes back to 1 January 2027
- the panel does not cover the bottom of the page

## Одна привычка · guide and saving @e2e

- «Как это работает» opens a dialog that keeps the focus, closes with Escape and gives the focus back
- the guide explains the tiny version and that a missed day is okay, RU and EN (9ee65c8)
- the guide sits in the middle on a wide screen and at the bottom on a phone (9ee65c8)
- storage blocked: the page still works and says that check-ins may be lost
- storage full: the page still works and says that check-ins may be lost
- another tab’s check-in shows here without a reload

## Одна привычка · accessibility and layout @a11y

- crystal: the «Изменить привычку» sheet has no serious WCAG violations (77f8c6e)
- camellia: the «Изменить привычку» sheet has no serious WCAG violations (77f8c6e)
- pet: the «Изменить привычку» sheet has no serious WCAG violations (77f8c6e)
- before the start: no serious WCAG violations
- before the start: nothing sticks out sideways
- start form: no serious WCAG violations
- start form: nothing sticks out sideways
- a crystal window: no serious WCAG violations
- a crystal window: nothing sticks out sideways
- a tamagotchi window: no serious WCAG violations
- a tamagotchi window: nothing sticks out sideways
- a camellia window: no serious WCAG violations
- a camellia window: nothing sticks out sideways
- the final screen: no serious WCAG violations
- the final screen: nothing sticks out sideways
- a silver crystal window: no serious WCAG violations
- a silver crystal window: nothing sticks out sideways
- a violet tamagotchi window: no serious WCAG violations
- a violet tamagotchi window: nothing sticks out sideways
- a terracotta camellia window: no serious WCAG violations
- a terracotta camellia window: nothing sticks out sideways
- pet, RU: on a 320 px screen the final screen fits, the «Что дальше?» buttons included (Б-44)
- pet, EN: on a 320 px screen the final screen fits, the «Что дальше?» buttons included (Б-44)
- crystal, RU: on a 320 px screen the final screen fits, the «Что дальше?» buttons included (Б-44)
- crystal, EN: on a 320 px screen the final screen fits, the «Что дальше?» buttons included (Б-44)
- camellia, RU: on a 320 px screen the final screen fits, the «Что дальше?» buttons included (Б-44)
- camellia, EN: on a 320 px screen the final screen fits, the «Что дальше?» buttons included (Б-44)
- the design cards are named by their label, RU and EN, and show no other text (Б-40, Б-42)
- before the start the preview cards show no picture text either (Б-42)
- the level text stays where it belongs: the tamagotchi window still shows «Ур.N» (Б-42)
- crystal: the picture is the image; the title, the habit, the home link and RU / EN stay reachable (Б-38)
- camellia: the picture is the image; the title, the habit, the home link and RU / EN stay reachable (Б-38)
- pet: the picture is the image; the title, the habit, the home link and RU / EN stay reachable (Б-38)

## Одна привычка · fonts @ui

- start form: Cormorant Garamond — heading 300, text 400, labels, design cards and «Начать» 600
- crystal window: Cormorant Garamond everywhere, captions in italic, lining numbers
- camellia window: Cormorant Garamond everywhere, captions in italic, lining numbers
- tamagotchi window: all Pixelify Sans — text 400, the message, the morning line and buttons 500, headings 600 (9ab1584)
- tamagotchi: every Russian letter is drawn by Pixelify Sans itself, in all three weights (9ab1584)
- tamagotchi, the start form with the tamagotchi chosen, RU: every letter on the page is drawn by Pixelify Sans (9ab1584)
- tamagotchi, the start form with the tamagotchi chosen, EN: every letter on the page is drawn by Pixelify Sans (9ab1584)
- tamagotchi, a window, RU: every letter on the page is drawn by Pixelify Sans (9ab1584)
- tamagotchi, a window, EN: every letter on the page is drawn by Pixelify Sans (9ab1584)
- tamagotchi, the final screen, RU: every letter on the page is drawn by Pixelify Sans (9ab1584)
- tamagotchi, the final screen, EN: every letter on the page is drawn by Pixelify Sans (9ab1584)
- tamagotchi: the pixel 5 is not an S (2791384)
- the font files really load (no fallback), and the old ones are gone

## Одна привычка · check-in buttons @ui

- camellia, RU at 320 px: 16 px labels on one line, 44 px buttons, the third on a row of its own (П-4)
- camellia, RU at 360 px: 16 px labels on one line, 44 px buttons, the third on a row of its own (П-4)
- camellia, RU at 390 px: 16 px labels on one line, 44 px buttons, the third on a row of its own (П-4)
- camellia, RU at 430 px: 16 px labels on one line, 44 px buttons, one row (П-4)
- camellia, RU at 768 px: 16 px labels on one line, 44 px buttons, one row (П-4)
- camellia, RU at 1280 px: 16 px labels on one line, 44 px buttons, one row (П-4)
- camellia, EN at 320 px: 16 px labels on one line, 44 px buttons, the third on a row of its own (П-4)
- camellia, EN at 360 px: 16 px labels on one line, 44 px buttons, the third on a row of its own (П-4)
- camellia, EN at 390 px: 16 px labels on one line, 44 px buttons, the third on a row of its own (П-4)
- camellia, EN at 430 px: 16 px labels on one line, 44 px buttons, one row (П-4)
- camellia, EN at 768 px: 16 px labels on one line, 44 px buttons, one row (П-4)
- camellia, EN at 1280 px: 16 px labels on one line, 44 px buttons, one row (П-4)
- crystal, RU at 320 px: 16 px labels on one line, 44 px buttons, the third on a row of its own (П-4)
- crystal, RU at 360 px: 16 px labels on one line, 44 px buttons, the third on a row of its own (П-4)
- crystal, RU at 390 px: 16 px labels on one line, 44 px buttons, the third on a row of its own (П-4)
- crystal, RU at 430 px: 16 px labels on one line, 44 px buttons, one row (П-4)
- crystal, RU at 768 px: 16 px labels on one line, 44 px buttons, one row (П-4)
- crystal, RU at 1280 px: 16 px labels on one line, 44 px buttons, one row (П-4)
- crystal, EN at 320 px: 16 px labels on one line, 44 px buttons, the third on a row of its own (П-4)
- crystal, EN at 360 px: 16 px labels on one line, 44 px buttons, the third on a row of its own (П-4)
- crystal, EN at 390 px: 16 px labels on one line, 44 px buttons, the third on a row of its own (П-4)
- crystal, EN at 430 px: 16 px labels on one line, 44 px buttons, one row (П-4)
- crystal, EN at 768 px: 16 px labels on one line, 44 px buttons, one row (П-4)
- crystal, EN at 1280 px: 16 px labels on one line, 44 px buttons, one row (П-4)
- pet, RU at 320 px: 16 px labels on one line, 44 px buttons, the third on a row of its own (П-4)
- pet, RU at 360 px: 16 px labels on one line, 44 px buttons, the third on a row of its own (П-4)
- pet, RU at 390 px: 16 px labels on one line, 44 px buttons, the third on a row of its own (П-4)
- pet, RU at 430 px: 16 px labels on one line, 44 px buttons, one row (П-4)
- pet, RU at 768 px: 16 px labels on one line, 44 px buttons, one row (П-4)
- pet, RU at 1280 px: 16 px labels on one line, 44 px buttons, one row (П-4)
- pet, EN at 320 px: 16 px labels on one line, 44 px buttons, the third on a row of its own (П-4)
- pet, EN at 360 px: 16 px labels on one line, 44 px buttons, the third on a row of its own (П-4)
- pet, EN at 390 px: 16 px labels on one line, 44 px buttons, the third on a row of its own (П-4)
- pet, EN at 430 px: 16 px labels on one line, 44 px buttons, one row (П-4)
- pet, EN at 768 px: 16 px labels on one line, 44 px buttons, one row (П-4)
- pet, EN at 1280 px: 16 px labels on one line, 44 px buttons, one row (П-4)

## Одна привычка · line wrapping @ui

- RU: the start form
- RU: a window
- RU: before the start
- EN: the start form
- EN: a window
- EN: before the start
- the typography script glues with a no-break space (Б-37), but never inside the fields

## Одна привычка · what was entered before the last change survives it @e2e @upgrade

- a start screen filled in but not started: the fields, the design, each design’s colour and «На потом» are kept
- a habit under way: window 10 opened but not checked in, its answer typed, the marks so far and «На потом» are kept
- «Что дальше?» answered with a habit from «На потом», «Начать» not pressed yet: the start screen with the way back

## Одна привычка · visual snapshots @visual

- tamagotchi: the heading «Одна привычка»
- tamagotchi: the step card
- tamagotchi: «15 25 S» in Pixelify Sans 400, 500 and 600

## Одна привычка · every screen @visual

- RU: the start screen
- EN: the start screen
- «Откроется 1 января»
- the start form with the camellia chosen in terra
- the start form with the crystal chosen in silver
- the start form with the pet chosen in violet
- camellia: the picture in window 1
- camellia: the picture in window 8
- camellia: the picture in window 13
- camellia: the picture in window 17
- camellia: the picture in window 20
- camellia: the picture in window 25
- camellia: the picture on the final screen
- crystal: the picture in window 1
- crystal: the picture in window 8
- crystal: the picture in window 13
- crystal: the picture in window 17
- crystal: the picture in window 20
- crystal: the picture in window 25
- crystal: the picture on the final screen
- pet: the picture in window 1
- pet: the picture in window 8
- pet: the picture in window 13
- pet: the picture in window 17
- pet: the picture in window 20
- pet: the picture in window 25
- pet: the picture on the final screen
- camellia in terra: the picture in window 13
- camellia in sage: the picture in window 13
- camellia in powder: the picture in window 13
- crystal in violet: the picture in window 13
- crystal in pink: the picture in window 13
- crystal in silver: the picture in window 13
- pet in pink: the picture in window 13
- pet in peach: the picture in window 13
- pet in violet: the picture in window 13
- camellia: step 10 with an answer, the strip and the legend
- crystal: step 10 with an answer, the strip and the legend
- pet: step 10 with an answer, the strip and the legend
- camellia: the whole page on the final screen
- crystal: the whole page on the final screen
- pet: the whole page on the final screen
- a step after «Не вышло» and a step opened on an earlier day
- English: a tamagotchi window
- «Как это работает»
- «Изменить привычку» and its «Начать заново» question
- «Стереть всё» and its question
- «На потом», «Мои привычки» folded and unfolded
- «Копия и напоминание» (only next to a habit since the start screen lost it)
- the start screen with the way back to the results
- the stand panel
