import { describeStandFold } from '../../src/utils/standFold';
import { openStand } from './helpers';

// «Слово дня» pads its body by its own layout (--padB), on the site too: no body check here
describeStandFold('Слово дня (stand)', { open: async (page, lang) => void (await openStand(page, 5, { lang })), bodyPad: false });
