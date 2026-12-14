import { describeStandFold } from '../../src/utils/standFold';
import { HubPage } from '../../src/pages/HubPage';
import { ROUTES } from '../../src/data/routes';

describeStandFold('Stands hub /test/', { open: async (page, lang) => void (await new HubPage(page, ROUTES.standHub).open({ lang })) });
