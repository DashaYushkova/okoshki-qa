import type { Locator, Page } from '@playwright/test';
import { expect } from '../../src/fixtures/test';
import { ROUTES } from '../../src/data/routes';
import { BasePage, type Lang } from '../../src/pages/BasePage';
import { breakStorage, readStorage, seedStorage } from '../../src/utils/storage';
import { settle } from '../../src/utils/layout';

/**
 * «Одна привычка» (One Habit) stand, site 40caa4a. Since a44876a windows 1–3 hold Dasha's draft texts (never asserted,
 * snapshotted or printed: CLAUDE.md, no spoilers) and windows 4–25 sample texts (see `sample`).
 * Its clock follows the key 'privychka-stand-day' (local time, 'YYYY-MM-DDTHH:MM'), like the «Год с собой» stand.
 * A day starts at 4:00. The state lives under the key 'privychka' (all stand keys carry the 'test:' prefix).
 */
export type Mark = 'd' | 'm' | 'x';
export type Design = 'pet' | 'crystal' | 'camellia';
export type Win = { d: string; m: Mark | null; at?: number; md?: string; a?: string };
export type Habit = { id: string; name: string; mini: string; design: Design; color: string; w: Win[] };
export type State = { v: 1; h: Habit | null; later: { id: string; t: string }[]; past: Habit[]; draft: { name: string; mini: string; design: Design | null; color?: string; cols?: Partial<Record<Design, string>> }; rem?: string };

/** Windows with Dasha's draft texts (site a44876a): tests check that they are there, never what they say. */
export const DRAFT_WINDOWS = [1, 2, 3];
/** Windows whose task asks a question and has an answer field (site a44876a). */
export const ASKS = [2, 3, 10, 17];
/** The sample texts of windows 4–25 on the stand (site a44876a): not real texts, safe to assert. */
export const sample = {
  ru: {
    m: (n: number) => `Образец послания шага ${n}, примерно такой длины`,
    t: (n: number) => ASKS.includes(n)
      ? `Текст-образец задания с вопросом: здесь человек пишет короткий ответ в поле ниже. Настоящий текст шага ${n} появится, когда будет готов.`
      : `Текст-образец задания: две-три строки, как у настоящих шагов. Настоящий текст шага ${n} появится здесь, когда будет готов.`,
  },
  en: {
    m: (n: number) => `Sample message for step ${n}, about this long`,
    t: (n: number) => ASKS.includes(n)
      ? `A sample task with a question: you write a short answer in the field below. The real text for step ${n} will go here once it’s ready.`
      : `A sample task, two or three lines long, like the real steps. The real text for step ${n} will go here once it’s ready.`,
  },
};

export const KEY = 'privychka';
export const DAY_KEY = 'privychka-stand-day';

/** 'YYYY-MM-DD' of a day in January 2027 (or any month). */
export const day = (m: number, d: number, y = 2027) => `${y}-${String(m).padStart(2, '0')}-${String(d).padStart(2, '0')}`;
const addDays = (k: string, n: number) => {
  const [y, m, d] = k.split('-').map(Number);
  const t = new Date(Date.UTC(y, m - 1, d + n));
  return `${t.getUTCFullYear()}-${String(t.getUTCMonth() + 1).padStart(2, '0')}-${String(t.getUTCDate()).padStart(2, '0')}`;
};

export const fresh = (): State => ({ v: 1, h: null, later: [], past: [], draft: { name: '', mini: '', design: null, cols: {} } });

/**
 * A habit started on `start` with the given check-ins, one attempt per day; `open` adds the next attempt, not checked in
 * yet, on the day after the last check-in, until 25 steps count. Since stand 929c585 (Dasha, 12 Dec 2026, 23:14–23:39)
 * `w` holds one record per day-attempt: «Сделано» and «По минимуму» count the step, «Не вышло» does not, and the next
 * attempt is the same step again. The step of attempt i = 1 + attempts before it that count; the end = 25 counted.
 */
export function habit(marks: Mark[], o: { start?: string; open?: boolean; design?: Design; color?: string; name?: string; mini?: string; id?: string } = {}): Habit {
  const start = o.start ?? day(1, 1);
  const w: Win[] = marks.map((m, i) => ({ d: addDays(start, i), m, at: 1 + i }));
  if (o.open !== false && countedOf(w) < 25) w.push({ d: addDays(start, w.length), m: null });
  return { id: o.id ?? 'h1', name: o.name ?? 'читать перед сном', mini: o.mini ?? 'одна страница', design: o.design ?? 'crystal', color: o.color ?? 'aqua', w };
}

/** Steps that count: attempts checked in «Сделано» or «По минимуму». */
export const countedOf = (w: { m: Mark | null }[]) => w.filter((x) => x.m === 'd' || x.m === 'm').length;
/** The step an attempt is on: 1 + the attempts before it that count. */
export const stepOf = (w: { m: Mark | null }[], i: number) => 1 + countedOf(w.slice(0, i));

/** The day of the window that is open now in `h` (the last one), as an ISO local time at noon. */
export const noonOf = (k: string) => `${k}T12:00`;

export class PrivychkaPage extends BasePage {
  readonly path = ROUTES.standPrivychka;
  constructor(page: Page) { super(page); }
  readonly app = this.page.locator('#app');
  readonly h1 = this.page.locator('h1');
  readonly name = this.page.locator('#q1');
  readonly mini = this.page.locator('#q2');
  readonly start = this.page.locator('form[data-form=setup] [type=submit]');
  readonly kicker = this.page.locator('#wK');
  readonly message = this.page.locator('.msg');
  readonly task = this.page.locator('.task');
  readonly after = this.page.locator('.after');
  readonly miss = this.page.locator('.miss');
  readonly strip = this.page.locator('.strip');
  readonly cells = this.page.locator('.strip > i');
  readonly stage = this.page.locator('#stage');
  readonly panel = this.page.locator('#pStand');
  readonly now = this.page.locator('#pNow');
  readonly status = this.page.locator('#setMsg');
  design(d: Design): Locator { return this.page.locator(`button[data-design="${d}"]`); }
  color(c: string): Locator { return this.page.locator(`button[data-color="${c}"]`); }
  mark(m: Mark): Locator { return this.page.locator(`button[data-mark="${m}"]`); }
  act(a: string): Locator { return this.page.locator(`button[data-act="${a}"]`); }
  lang(l: Lang): Locator { return this.page.locator(`button[data-lang="${l}"]`); }

  /** Move the stand to another moment and reload, the way the panel does. */
  async goTo(iso: string) {
    await this.page.evaluate(([k, v]) => localStorage.setItem(k, v), [DAY_KEY, iso] as const);
    await this.page.reload({ waitUntil: 'load' });
    await settle(this.page);
  }

  state() { return readStorage<State>(this.page, KEY, { stand: true }); }
}

/** Open the stand at a local moment ('2027-01-05T12:00'), optionally with a saved state. */
export async function openAt(page: Page, iso: string, o: { lang?: Lang; state?: Partial<State>; storage?: 'blocked' | 'full' } = {}) {
  const seed: Record<string, unknown> = { [DAY_KEY]: iso };
  if (o.state) seed[KEY] = { ...fresh(), ...o.state };
  await seedStorage(page, seed, { stand: true });
  if (o.storage) await breakStorage(page, o.storage);
  await page.goto(ROUTES.standPrivychka + (o.lang ? `?lang=${o.lang}` : ''), { waitUntil: 'load' });
  await settle(page);
  const p = new PrivychkaPage(page);
  await expect(p.app).not.toBeEmpty();
  return p;
}

/** Fill the start form and press «Начать». */
export async function startHabit(p: PrivychkaPage, o: { name?: string; mini?: string; design?: Design; color?: string } = {}) {
  await p.name.fill(o.name ?? 'читать перед сном');
  if (o.mini !== undefined) await p.mini.fill(o.mini);
  else await p.mini.fill('одна страница');
  await p.design(o.design ?? 'crystal').click();
  if (o.color) await p.color(o.color).click();
  await p.start.click();
  await expect(p.kicker).toBeVisible();
}

export { addDays };
