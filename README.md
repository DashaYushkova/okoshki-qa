# okoshki-qa

[![Regression](https://github.com/DashaYushkova/okoshki-qa/actions/workflows/regression.yml/badge.svg)](https://github.com/DashaYushkova/okoshki-qa/actions/workflows/regression.yml)
[![Typecheck](https://github.com/DashaYushkova/okoshki-qa/actions/workflows/typecheck.yml/badge.svg)](https://github.com/DashaYushkova/okoshki-qa/actions/workflows/typecheck.yml)
![Playwright](https://img.shields.io/badge/Playwright-1.65-2EAD33?logo=playwright&logoColor=white)
![TypeScript](https://img.shields.io/badge/TypeScript-strict-3178C6?logo=typescript&logoColor=white)
![Devices](https://img.shields.io/badge/devices-15-8fb0ff)

End-to-end, UI and visual regression test suite for **[okoshki.space](https://okoshki.space)** — a small
family of reflection calendars (advent-style "windows" you open one day at a time), built with
**Playwright + TypeScript** and an AI-assisted workflow on **Playwright MCP**.

It runs automatically after every deployment of the site, every night (the calendars change with the
date) and on every change here, on desktop Chrome and Safari and on iPhones, Pixels and Samsung Galaxy
phones of different sizes.

📊 **Latest report:** https://dashayushkova.github.io/okoshki-qa/ · 🐞 **What it found:** [docs/FINDINGS.md](docs/FINDINGS.md)

---

## What is covered

| Suite | What the site does | Browser cases | HTTP checks |
|---|---|---:|---:|
| [`tests/hub`](tests/hub) · [plan](specs/hub.plan.md) | Front page: calendar cards with date-driven status, personal progress, RU/EN, donations | 143 | 18 |
| [`tests/god-s-soboy`](tests/god-s-soboy) · [plan](specs/god-s-soboy.plan.md) | «Год с собой»: 365 daily windows, book of the year, backups, .ics reminder, monthly AI letter | 174 | 9 |
| [`tests/slovo-dnya`](tests/slovo-dnya) · [plan](specs/slovo-dnya.plan.md) | «Слово дня»: tear-off calendar, drag to tear, favourites, three visual styles with sounds | 102 | 14 |
| [`tests/subboty`](tests/subboty) · [plan](specs/subboty.plan.md) | «Офлайн-субботы»: 52 offline Saturdays as flights, baggage, logbook, departures board | 86 | 8 |
| [`tests/itogi`](tests/itogi) · [plan](specs/itogi.plan.md) | «Итоги года»: the December calendar at `/itogi/` — read-only, spoiler-safe | 54 | 3 |

**560 browser test cases × 15 device profiles + 52 HTTP checks ≈ 8,450 test runs per full regression.**
Full list: [docs/TEST-INVENTORY.md](docs/TEST-INVENTORY.md).

### Kinds of tests

| Tag | Kind | Examples |
|---|---|---|
| `@e2e` | End-to-end user journeys | open a window → answer → reload → backup → restore on a "new device" |
| `@ui` | Layout and responsive UI | no horizontal overflow at 320 px, grid columns, cards stacking, pictures repainting on resize |
| `@visual` | Pixel snapshots (`toHaveScreenshot`) | every key screen on every device, free of date-dependent noise thanks to a frozen clock |
| `@a11y` | Accessibility (axe-core, WCAG 2.1 AA) | contrast, names, roles, keyboard-only flows, focus return, 24 px touch targets with the spacing exception |
| `@i18n` | Languages and grammatical gender | RU/EN switching, no leftover Russian on English pages, Russian plurals, «Она / Он» forms |
| `@pwa` | Installable and offline | manifests and icon sizes, service-worker scope, cache names, the app working with the network off |
| `@privacy` | The site's promises | only own host + Google Fonts, no cookies, no POST/beacons, nothing stored until you act |
| `@perf` | Budgets | page weight, request count, DOM ready time, layout shift |
| `@seo` | Static HTTP checks | meta/Open Graph tags, 1200×627 previews, redirects, 404s, `noindex` on test stands |
| `@spoiler-guarded` | Data integrity | every scrambled question/phrase/surprise still decodes — counted, never printed |

## Devices

| Desktop | iPhone / iPad (WebKit) | Google Pixel (Chrome) | Samsung Galaxy (Chrome) |
|---|---|---|---|
| Chrome 1280×720 | iPhone SE 1st gen — 320×568 | Pixel 7 — 412×839 | Galaxy S9+ — 320×658 |
| Chrome 1920×1080 | iPhone SE 3rd gen — 375×667 | Pixel 10 Pro XL — 448×921 | Galaxy S24 — 360×780 |
| Safari 1440×900 | iPhone 15 — 393×659 | | Galaxy A55 — 480×1040 |
| | iPhone 17 Pro Max — 440×763 | | Galaxy Z Fold 7 — 984×1016 |
| | iPad Mini — 768×1024 | | Galaxy Tab S9 — 640×1024 |

Chromium-based devices run in branded **Google Chrome**; Apple devices run in **WebKit**, Safari's engine.

## How it is built

```
okoshki-qa/
├── tests/                  one folder per suite (hub + each calendar)
│   ├── hub/                hub.*.spec.ts, hub.static.spec.ts (HTTP only)
│   ├── god-s-soboy/        god.stand.* (placeholder stand), god.live.* (real, pre-launch), god.static.*
│   ├── slovo-dnya/  subboty/  itogi/
│   └── seed.spec.ts        environment seed for the Playwright test agents
├── src/
│   ├── pages/              Page Objects (HubPage, GodPage, SlovoPage, SubbotyPage, ItogiPage)
│   ├── fixtures/test.ts    console-error guard, network log, clipboard spy
│   ├── utils/              time travel, storage seeding, axe, layout, downloads, IBAN/TRON validators, PNG/JPEG readers
│   └── data/               routes, known issues
├── specs/                  test plans (Playwright planner format), generated from the suites
├── snapshots/              visual baselines (created and updated by CI)
├── .claude/agents/         Playwright test agents: planner, generator, healer
├── .mcp.json               Playwright MCP servers
└── .github/workflows/      regression, baseline update, typecheck
```

Highlights:

- **Time travel.** Every calendar decides what's open from the device clock. Tests freeze it with
  `page.clock` (in Asia/Tbilisi time) and walk through launch days, month ends, midnights and year
  boundaries — e.g. one test per day of January checks exactly which windows are unlocked.
- **Test stands.** The site ships placeholder copies of its calendars (`/test/…`, `noindex`) that believe
  it is already January 2027. Functional depth happens there; the real calendars are tested only in
  states where nothing secret is rendered.
- **Spoiler safety.** The calendars' content is a surprise, including for the author. Tests never read
  or snapshot real content; the read-only «Итоги» suite runs with traces, screenshots and video turned
  off and checks door states through CSS classes. Content-integrity checks decode the data in Node and
  report only counts.
- **Real user input.** Pointer drags to tear sheets, keyboard-only flows, file uploads for backups,
  downloads parsed and validated (`.json`, `.md`, `.ics` per RFC 5545 basics), clipboard captured in
  every engine, `Escape`/backdrop/focus-return checks for every dialog.
- **Known issues pattern.** Real defects found by the suite are filtered out of general checks and get
  their own test whose one bug-showing assertion is wrapped in `expectKnownBug('Б-…', …)`: any other failure in
  that test still fails it, and the day a defect is fixed the test fails with «looks fixed». Each one is listed in `KNOWN_BUGS`; only the ones the
  owner approved for production let a release through. See [docs/FINDINGS.md](docs/FINDINGS.md).
- **No brittle waits.** Web-first assertions, `expect.poll`, frozen clocks and `reducedMotion` instead of
  sleeps; a fixture fails any test whose page logs a JavaScript error.

## AI-assisted workflow (Playwright MCP)

`.mcp.json` registers two MCP servers for Claude Code (or any MCP client):

- **`playwright-test`** — Playwright's test-agent server, used by the three agents in `.claude/agents`:
  - **planner** explores the live site in a real browser and writes a scenario plan into `specs/`;
  - **generator** turns a plan into tests, verifying every locator and assertion live;
  - **healer** runs failing tests, inspects the page and repairs locators or waits after a site change.
- **`playwright`** — the general [Playwright MCP](https://github.com/microsoft/playwright-mcp) browser for
  exploratory sessions: accessibility snapshots, network and console inspection.

`CLAUDE.md` gives the agents the project's rules (no spoilers, «Итоги» is read-only, how known issues
are recorded). Typical loop: *"Plan tests for the new calendar at /kreativnost/"* → review the plan →
*"Generate tests from specs/kreativnost.plan.md"* → *"Heal the failing tests"*.

## Continuous regression

[`regression.yml`](.github/workflows/regression.yml):

1. **Instant trigger** — every push to the site repository sends a `repository_dispatch` (`site-deployed`,
   with the commit sha). The run waits until GitHub Pages has published exactly that commit, then runs the
   test folders of what the commit changed (a calendar, the hub, «Итоги»; anything shared → everything).
2. **Watcher** — as a safety net, every 30 minutes it reads the latest *successful* GitHub Pages deployment
   and tests it if it hasn't been tested yet. Also runs everything nightly (the calendars change with the
   date) and on demand (Actions → Regression → Run workflow, optional `grep`). A push or pull request to this
   repo runs only the tests it changed (`--only-changed`), on two devices.
3. **Matrix** — 15 device jobs + 1 static job in parallel, with retries and traces on failure.
4. **Report** — blob reports are merged into one HTML report, published to GitHub Pages, and summarised
   per device in the run summary.
5. **Verdict and alert** — [`scripts/verdict.mjs`](scripts/verdict.mjs) splits the results by environment
   (each test notes whether it touched the stands `/test/…` or production). One issue per environment,
   «🔴 СТЕНД · …» (label `stand`) and «🔴 ПРОД · …» (label `prod`), assigned to the owner and mentioning
   her, so the email or push already says which; it closes itself when that environment is green again.
   The verdict for the tested site commit is committed to `gate/verdicts.json` for the release lock.
6. **Baselines** — the first run creates missing visual baselines and commits them; after an intentional
   redesign, run **Update visual baselines** (optionally for one test).

### Hooking up the site repository

The site repository has a small workflow that pings this repo on every push:

```yaml
# okoshki/okoshki.github.io · .github/workflows/qa.yml
name: Run okoshki-qa
on:
  push:
    branches: [main]
jobs:
  ping:
    runs-on: ubuntu-latest
    steps:
      - name: Ask okoshki-qa to test this commit
        env:
          GH_TOKEN: ${{ secrets.QA_DISPATCH_TOKEN }}
        run: gh api repos/DashaYushkova/okoshki-qa/dispatches -f event_type=site-deployed -f "client_payload[sha]=$GITHUB_SHA"
```

`QA_DISPATCH_TOKEN` is a fine-grained personal access token limited to `DashaYushkova/okoshki-qa` with
*Contents: Read and write* (that is what `repository_dispatch` needs), stored as an Actions secret of the
site repository.

## Running it

```bash
npm ci
npx playwright install --with-deps webkit   # Chrome projects use your installed Google Chrome
npx playwright test                          # everything, against https://okoshki.space
npm run test:smoke                           # quick check
npm run test:hub                             # one suite (also :god, :slovo, :subboty, :itogi)
npx playwright test --project=iphone-15      # one device
npm run test:ui                              # Playwright UI mode (spoiler-guarded tests excluded)
npm run report                               # open the last HTML report
```

### Running against a local copy of the site

```bash
SITE_DIR=../okoshki.github.io PORT=4173 node scripts/static-server.mjs &
BASE_URL=http://localhost:4173 npx playwright test      # «Итоги» is served from /itogi/ of the same checkout
```

`FORCE_CHROMIUM=1` runs the Apple device profiles in Chrome on machines where WebKit can't be installed.

---

Author: **Dasha Yushkova** — QA Automation Engineer · [LinkedIn](https://www.linkedin.com/in/dasha-yushkova/)
