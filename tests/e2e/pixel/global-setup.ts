// Instance du banc pixel perfect : une instance propre, par le lanceur, avec tous les modules officiels (Stormlight et Mistborn)
// installés depuis la source et actifs.
import { setUpInstance } from '../local-instance';
import { PIXEL_INSTANCE, PIXEL_MODULES } from './content';

export default function globalSetup(): Promise<() => void> {
  return setUpInstance({ name: PIXEL_INSTANCE, installed: PIXEL_MODULES, active: PIXEL_MODULES });
}
