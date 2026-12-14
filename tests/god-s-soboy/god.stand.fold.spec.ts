import { describeStandFold } from '../../src/utils/standFold';
import { openStand } from './helpers';

describeStandFold('Год с собой (stand)', { open: async (page, lang) => void (await openStand(page, 5, { lang })) });
