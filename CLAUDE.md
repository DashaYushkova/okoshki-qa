# okoshki-qa · notes for AI agents

End-to-end, UI and visual regression tests for https://okoshki.space (Playwright + TypeScript).
Read this before changing anything here — it applies to Claude Code, the Playwright test agents in
`.claude/agents/` and any other assistant.

## Hard rules

1. **No spoilers.** Calendar content (questions, phrases, weekly surprises, month themes, the designs of
   months that haven't started) is a surprise, also for the author. Never print, assert on, snapshot or
   quote real content. Test content behaviour on the **stands** (`/test/god-s-soboy/`, `/test/slovo-dnya/`,
   `/test/subboty/`), which hold placeholders only. On real calendars, freeze the clock in a state where
   nothing is decoded (before launch, or after the year has ended).
2. **«Итоги года» is read-only for tests.** Since 7 Dec 2026 it lives in the site repo at `/itogi/`
   (okoshki.space/itogi/); the original repository `DashaYushkova/itogi` (dashayushkova.github.io/itogi/,
   linked from LinkedIn) is archived (read-only) since 7 Dec 2026: never change it or try to unarchive it. The author decides on any fix
   in the copy herself (the a11y fix is planned for January 2027). Its page text holds the questions, so
   every «Итоги» test (browser and HTTP) runs with traces/screenshots/video off, no page snapshot on failure
   (`SPOILER_SAFE` in tests/itogi/helpers.ts) and no axe attachments,
   opens only window 1 and checks state through classes and counters, never through text. No other suite
   may load or fetch `/itogi/` (the hub link crawler skips it). Never print its HTML (e.g. with `curl`).
   The same holds for its stand `/test/itogi/` (since 8 Dec 2026): it holds the real questions too, so it is
   tested only in `tests/itogi/` under these rules, and the stands' hub `/test/` never loads it.
3. **Never touch the site repository** (`okoshki/okoshki.github.io`) from here: this repo only reads the live site.
4. Content-integrity checks that decode real data are tagged `@spoiler-guarded`; they print counts only
   and run only in CI (or with `SPOILER_GUARDED=1`). Keep failure messages free of content.

## Conventions

- One folder per suite: `tests/hub`, `tests/god-s-soboy`, `tests/slovo-dnya`, `tests/subboty`, `tests/itogi`,
  `tests/odna-privychka` (One Habit: the stand; the real page from its release, `privychka.live`/`privychka.static`), `tests/gate` (the release lock's own logic, no site).
- Paused suites (`PAUSED_SUITES` in playwright.config.ts) run neither in CI nor locally; `RUN_PAUSED=1` runs them.
  Paused now: none. «Одна привычка» is back in the runs and in the stand verdict (Dasha, 12 Dec 2026, 19:44: «пусть будут
  в прогонах»; paused before 10 Dec, 00:06–19:59, and 11 Dec, 14:00 – 12 Dec, 20:40). The calendar itself is still
  stand only. Pause or unpause a suite only when Dasha says so.
- `*.static.spec.ts` = HTTP-only checks (project `static`, no browser).
- Import `test`/`expect` from `src/fixtures/test.ts` (console-error guard, network log, clipboard spy).
- Page objects in `src/pages`, helpers in `src/utils`, time travel via `page.clock` + `src/utils/dates.ts`.
- What production has released is read from the site (`src/utils/release.ts`: the next main page, «Одна привычка»,
  the «Слово дня» cache): production checks test what is really there, before and after a release, with no edit on
  release day (Dasha, 13 Dec 2026, 23:04: production unfrozen). The next main page has its own baselines (`…-next.png`).
- Tags: `@smoke @e2e @ui @visual @a11y @i18n @pwa @privacy @perf @seo @spoiler-guarded @live @parity @upgrade`.
  `@parity` = stand ↔ production code comparison by function names (what waits for its release), never code.
  `@upgrade` (Dasha, 10 Dec 2026, part of the release gate) = data a visitor enters with the version in production must
  survive the release: `*.stand.upgrade.spec.ts` in every calendar folder enter it on the released stand page
  (`serveReleased` in src/utils/upgrade.ts: the stand commit the last release names) and check, on the stand as it is
  now, that nothing is lost (`lostData`), everything is shown and fits (`unfitText`, `horizontalOverflow`). Texts are
  placeholders (`USER_TEXTS`). Every calendar has one.
- A real defect found by the suite goes to `KNOWN_BUGS` in `src/data/known-issues.ts` + `docs/FINDINGS.md`,
  with a test that wraps only the assertion showing the bug in `expectKnownBug('Б-…', …)` (from `src/fixtures/test.ts`):
  everything else in that test is an ordinary check, and the test fails with «looks fixed» the day the bug is fixed. Dasha must
  know every known bug: only an entry with `approved` (her words and the date) lets a release through; an
  unapproved one keeps the CI verdict red. Do not weaken assertions to make a test green.
- CI (Dasha, 8 Dec 2026): a site push runs the test folders of what changed on every device; the night run and
  the 30-minute watcher run everything; a push to this repo runs only the changed tests. Failures are reported
  per environment, «🔴 СТЕНД · …» and «🔴 ПРОД · …» (scripts/verdict.mjs), and the verdict per site commit goes
  to `gate/verdicts.json` for the release lock (Б-27). A broken test is fixed here, never by weakening it.
- Hand-off with the site's code chat (Dasha, 14 Dec 2026: save the usage limit):
  - Site changes to cover are described in the stand commits of `okoshki/okoshki.github.io` (what changed and a
    `Tests:` section): read `git log <last covered commit>..origin/main`. The two docs «Изменения для тестов» are
    frozen (last entry c8a3e43, «Изменения для тестов (с 14 декабря)»).
  - «Статус автотестов» (claude.ai Project «Адвент»): current state only, about 3 KB — every check rewrites its lines,
    never appends history (that lives in gate/verdicts.json and this repo's commits).
  - «Баги для исправления»: open bugs only (Б-… under «Исправить», decisions under «Прояснить»); a closed bug becomes
    its number in the line «Закрыто», no details.
  - Checks only at 10:00 and 22:00 Tbilisi, nothing in between. Read a piece of a Project doc with project_search;
    read a whole doc only when it must be rewritten. Russian in the docs, never calendar content.
  - «Автотесты — новая сессия» holds the current state and links only; standing rules live here.
- Stand first, then production (Dasha, 8 Dec 2026): a change marked «только стенд» goes to `/test/` only. Run the
  stand suites on it and write the result to the line «Стенд проверен: <commit> — зелёное/красное» in «Статус
  автотестов» (green = everything passes except known issues; red = new Б-… entries). Production follows only after
  green (and Dasha's «да» where the entry says so); then check production and update the marker line.
- **Commit messages are in English only, entirely**, including calendar names: A Year With Yourself
  («Год с собой»), Word of the Day («Слово дня»), Offline Saturdays («Офлайн-субботы»), Year in Review
  («Итоги года»). No Cyrillic anywhere in a message. A `commit-msg` hook (installed by `npm ci`) and the
  "Lint & typecheck" workflow enforce it; never rewrite published history to get around it.
- Visual baselines live in `snapshots/` and come from CI (Linux). Update them with the
  "Update visual baselines" workflow, not locally.

## Working from a claude.ai chat (QA chat)

- Setup: add_repo DashaYushkova/okoshki-qa (push), clone to /home/claude/okoshki-qa, `npm ci` (installs the commit-msg
  hook, core.hooksPath = .githooks), `git config author.name "Dasha Yushkova"` and `author.email
  "DashaYushkova@users.noreply.github.com"` (Dasha is the author, Claude only a `Co-Authored-By` line). The site:
  `git clone --depth 30 https://github.com/okoshki/okoshki.github.io /home/claude/okoshki.github.io`, only
  `git fetch origin` + `git reset --hard origin/main` there.
- Local run: `(SITE_DIR=../okoshki.github.io PORT=4175 nohup node scripts/static-server.mjs > /tmp/server.log 2>&1 &)`,
  then `BASE_URL=http://localhost:4175 FORCE_CHROMIUM=1 npx playwright test …` (no WebKit locally). Google Fonts do not
  load there, and system-ui is narrower than in CI: compare widths of system-ui texts in CI (or with 'DejaVu Sans').
- The next production can be built locally from okoshki/okoshki-src (read-only): see the header of
  scripts/future-prod.py. Never print its pages.
- CI artifacts cannot be downloaded from the chat: failures via
  `gh api repos/DashaYushkova/okoshki-qa/check-runs/<job id>/annotations` (max 50 per job) and the issue the run
  comments on; GraphQL is closed, so dispatch with `gh api -X POST …/actions/workflows/<file>.yml/dispatches -f ref=main
  [-f 'inputs[grep]=…']`. A run cannot be cancelled from the chat: do not start extra ones. Do not wait for runs in the
  chat: the next check reads the result.
- A check: tests for every new stand commit first (stand, then production), a local Chromium run of what they touch,
  commit and push, then a full Regression without grep (Dasha, 13 Dec 2026).
- One test, at most ~6 page loads: WebKit in CI is 2–3× slower and the test limit is 45 s; split longer ones into a
  loop of tests. seedStorage writes a key only if it is missing: another state in the same test via page.evaluate +
  reload, or another test. Clocks only through `at()` (CI is UTC, the browser is in Tbilisi).
- Visits from runs never reach the counter (src/utils/visits.ts stops them inside the page); never use page.route /
  context.route for that (it turns the browser cache off and slows every request).
- After a baseline re-shoot look at the pictures (compare old and new by pixels, look at what changed), fonts too.
  `settle()` fails in Chrome when a page draws a fallback font (`fontsNotApplied`).
- The original «Итоги» (dashayushkova.github.io/itogi/) is checked only for «opens» (Dasha, 12 Dec 2026).
