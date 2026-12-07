#!/usr/bin/env node
// Commit messages in this repository are English only, calendar names included
// (A Year With Yourself, Word of the Day, Offline Saturdays, Year in Review).
//   node scripts/check-commit-messages.mjs <file>   check one message (git commit-msg hook)
//   node scripts/check-commit-messages.mjs --all    check the whole history (CI)
import { execFileSync } from 'node:child_process';
import { readFileSync } from 'node:fs';

const CYRILLIC = /\p{Script=Cyrillic}/u;
const NAMES = 'A Year With Yourself, Word of the Day, Offline Saturdays, Year in Review';
const strip = (m) => m.split('\n').filter((l) => !l.startsWith('#')).join('\n');

const arg = process.argv[2];
if (arg === '--all') {
  const log = execFileSync('git', ['log', '--format=%h%x1f%B%x1e'], { encoding: 'utf8' });
  const bad = log.split('\x1e').map((c) => c.trim()).filter(Boolean)
    .map((c) => c.split('\x1f')).filter(([, msg]) => CYRILLIC.test(msg)).map(([h]) => h);
  if (bad.length) {
    console.error(`Commit messages must be in English only (${NAMES}). Not English: ${bad.join(', ')}`);
    process.exit(1);
  }
  console.log('All commit messages are in English.');
} else if (arg) {
  if (CYRILLIC.test(strip(readFileSync(arg, 'utf8')))) {
    console.error(`Commit message must be in English only, calendar names included: ${NAMES}.`);
    process.exit(1);
  }
} else {
  console.error('usage: check-commit-messages.mjs <message-file> | --all');
  process.exit(2);
}
