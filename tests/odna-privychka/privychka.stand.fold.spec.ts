import { describeStandFold } from '../../src/utils/standFold';
import { openAt, noonOf, day } from './helpers';

describeStandFold('Одна привычка (stand)', { open: async (page, lang) => void (await openAt(page, noonOf(day(1, 5)), { lang })) });
