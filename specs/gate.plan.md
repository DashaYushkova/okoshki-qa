# Test plan: Release lock — the verdict and gate/verdicts.json

No browser and no site: scripts/verdict.mjs runs on small sample reports (green, failed, flaky, known bugs with and without approval, a device that reported nothing, a partial run that carries over red folders) and gate/verdicts.json keeps its format.

_Scenarios below are generated from the suite (`npm run docs`); each line is one test._

## Release lock · the verdict script @smoke

- everything passed on every device: stand and production green, the site commit in 12 characters _(HTTP)_
- a failed stand test turns the stand red, not production, and names its calendar _(HTTP)_
- nothing ran for an environment: «not run», never green _(HTTP)_
- a flaky test does not turn anything red _(HTTP)_
- a known bug that is present: green when Dasha approved it, red when not _(HTTP)_
- a device that was expected and reported nothing keeps the verdict red _(HTTP)_
- …and so do the HTTP checks when they were expected _(HTTP)_
- a run of some folders carries over what was red in the others, but not what it tested again _(HTTP)_
- a full run carries nothing over _(HTTP)_
- every calendar folder has a name in the notifications, «Одна привычка» too _(HTTP)_

## Release lock · gate/verdicts.json @smoke

- one entry per site commit, keyed by its first 12 characters, with a verdict for the stand and production _(HTTP)_
- a green verdict never lists an unapproved known bug or a failed test _(HTTP)_
