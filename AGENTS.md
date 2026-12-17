# okoshki-qa · notes for any AI agent

The rules for this repository are in [CLAUDE.md](CLAUDE.md). They apply to every AI assistant, not only Claude:
read the whole file before changing anything here.

The ones that must never be broken:

1. No spoilers: never print, assert on, snapshot or quote real calendar content. Content is tested on the stands
   (`/test/…`), which hold placeholders only.
2. «Итоги года» (Year in Review) is read-only for tests and is tested only in `tests/itogi/`, with traces, screenshots and
   video off, through classes and counters, never through text. No other suite loads `/itogi/` or `/test/itogi/`.
3. Never touch the site repository `okoshki/okoshki.github.io`.
4. Never weaken a test to make it green. A real defect goes to `KNOWN_BUGS` only with Dasha's approval.
5. Commit messages in English only (no Cyrillic at all); Dasha is the author of every commit
   (`Dasha Yushkova <DashaYushkova@users.noreply.github.com>`), the assistant only a `Co-Authored-By:` line.
6. Visual baselines come from CI ("Update visual baselines" workflow), never from a local machine.
