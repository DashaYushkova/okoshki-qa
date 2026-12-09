import { ITOGI_URL } from '../config/env';

/** Every page under test. Stands are the placeholder copies of the calendars («Вопрос 1», «Страница 1»). */
export const ROUTES = {
  hub: '/',
  hubEn: '/en/',
  god: '/god-s-soboy/',
  godEn: '/god-s-soboy/en/',
  slovo: '/slovo-dnya/',
  subboty: '/subboty/',
  subbotyEn: '/subboty/en/',
  standGod: '/test/god-s-soboy/',
  standSlovo: '/test/slovo-dnya/',
  standSubboty: '/test/subboty/',
  /** «Одна привычка» (One Habit, site 40caa4a): stand only for now, placeholder windows «Послание N» / «Задание N». */
  standPrivychka: '/test/odna-privychka/',
  /** The stands' own hub (site 38ce5eb): cards lead to the stands next to it. */
  standHub: '/test/',
  /** «Итоги» stand: real questions and real time, answers under test: keys. Spoiler rules of «Итоги» apply. */
  standItogi: '/test/itogi/',
  itogi: ITOGI_URL,
} as const;

export type RouteName = keyof typeof ROUTES;

/** Hosts a page may contact. Everything else is a privacy regression ("no analytics, no ads"). */
export const GOOGLE_FONTS = ['fonts.googleapis.com', 'fonts.gstatic.com'];
