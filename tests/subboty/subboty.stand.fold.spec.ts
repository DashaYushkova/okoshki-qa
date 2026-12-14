import { describeStandFold } from '../../src/utils/standFold';
import { openStand } from './helpers';

// «Офлайн-субботы» keeps room for the panel in its .wrap, not in the body
describeStandFold('Офлайн-субботы (stand)', { open: async (page, lang) => void (await openStand(page, 0, { lang })), bodyPad: false });
