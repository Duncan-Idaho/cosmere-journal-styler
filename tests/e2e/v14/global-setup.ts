// Banc V14 : la mise en place du banc principal, sur une instance Foundry 14 du service de bancs (système Cosmere porté
// en V14, contenu officiel).
import { benchSetup } from '../bench-setup';
import { ACTIVE_MODULES } from '../content';

export default benchSetup(ACTIVE_MODULES, '14');
