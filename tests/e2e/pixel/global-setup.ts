// Banc pixel perfect par le service de bancs du poste, comme le banc principal, avec tous les modules officiels
// (Stormlight et Mistborn) actifs. Sans service ou sans jeton : « banc en jeu non disponible », sans repli.
import { benchSetup } from '../bench-setup';
import { PIXEL_MODULES } from './content';

export default benchSetup(PIXEL_MODULES, process.env.PIXEL_GENERATION ?? '13');
