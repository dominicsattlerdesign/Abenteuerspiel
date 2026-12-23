import { Models } from './Models.js';
import { ANIMALS, ANIMAL_LOOK } from '../data/animals.js';

/**
 * Ein Umgebungstier (src/data/animals.js) bauen: Modell mit Skelett, Kontur wie die Figuren, Schatten.
 * @returns {null | {object, anim, ...}} wie Models.create
 */
export function createAnimal(id) {
  const A = ANIMALS[id];
  const c = A && Models.create(A.model);
  if (!c) return null;
  c.object.traverse((m) => { if (m.isMesh) { m.castShadow = true; m.receiveShadow = false; } });
  c.outline(undefined, A.outline ?? ANIMAL_LOOK.outline);
  c.anim?.play('idle');
  return c;
}
