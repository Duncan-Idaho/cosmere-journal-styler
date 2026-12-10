// Instance du banc pixel perfect : celle de `test:e2e`, avec tous les modules officiels (Stormlight et Mistborn)
// installés depuis la source et actifs.
import { setUpInstance } from '../global-setup';
import { PIXEL_INSTANCE, PIXEL_MODULES } from './content';

export default function globalSetup(): Promise<() => void> {
  return setUpInstance({ name: PIXEL_INSTANCE, installed: PIXEL_MODULES, active: PIXEL_MODULES });
}
