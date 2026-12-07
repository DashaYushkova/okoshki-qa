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
2. **«Итоги года» is read-only.** Never change it or its repository (`DashaYushkova/itogi`) from here;
   the author plans its fixes for January 2027 and makes them herself. Its tests run with
   traces/screenshots/video off and no axe attachments, open only window 1 and check state through
   classes and counters, never through text.
3. **Never touch the site repository** (`okoshki/okoshki.github.io`) from here: this repo only reads the live site.
4. Content-integrity checks that decode real data are tagged `@spoiler-guarded`; they print counts only
   and run only in CI (or with `SPOILER_GUARDED=1`). Keep failure messages free of content.

## Conventions

- One folder per suite: `tests/hub`, `tests/god-s-soboy`, `tests/slovo-dnya`, `tests/subboty`, `tests/itogi`.
- `*.static.spec.ts` = HTTP-only checks (project `static`, no browser).
- Import `test`/`expect` from `src/fixtures/test.ts` (console-error guard, network log, clipboard spy).
- Page objects in `src/pages`, helpers in `src/utils`, time travel via `page.clock` + `src/utils/dates.ts`.
- Tags: `@smoke @e2e @ui @visual @a11y @i18n @pwa @privacy @perf @seo @spoiler-guarded @live`.
- A real defect found by the suite goes to `src/data/known-issues.ts` + `docs/FINDINGS.md` with a
  `test.fail()` test that flips when it is fixed. Do not weaken assertions to make a test green.
- Visual baselines live in `snapshots/` and come from CI (Linux). Update them with the
  "Update visual baselines" workflow, not locally.
