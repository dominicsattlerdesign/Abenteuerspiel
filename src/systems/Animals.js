import * as THREE from 'three';
import { Models } from './Models.js';
import { ANIMALS, ANIMAL_LOOK, ANIMAL_DRIVE } from '../data/animals.js';

const rand = (a, b) => a + Math.random() * (b - a);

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

/** Ist das Modell eines Tiers geladen? (sonst greifen die Lebens-Systeme auf ihre alten Teile zurück) */
export function animalReady(id) {
  const A = ANIMALS[id];
  return !!A && Models.has(A.model);
}

/**
 * Tier für die Lebens-Systeme (Wald, Wüste, Frost, Dorf): gleiche Form wie deren alte Teile-Modelle
 * ({o, parts}), dazu anim und species. parts bleibt leer, damit der alte Code (P.tail …) nichts bewegt.
 */
export function animalPart(root, id) {
  if (!animalReady(id)) return null;
  const c = createAnimal(id);
  if (!c) return null;
  // eigene Hülle: die Lebens-Systeme setzen Lage, Drehung und Größe frei, der Maßstab aus models.js bleibt innen
  const o = new THREE.Group();
  o.name = `tier_${id}`;
  o.add(c.object);
  root.add(o);
  return { o, parts: {}, anim: c.anim, species: id };
}

/**
 * Passende Animation spielen und weiterschalten.
 *  state: fester Zustand ('run', 'climb', 'fly' …) oder null → aus speed (m/s): stehen (Ruhe-Abwechslung), gehen, traben, rennen
 *  speed: tatsächliches Tempo; die Animation läuft dazu passend schneller/langsamer (stride in animals.js)
 *  once: Zustand nur einmal abspielen (Schreck, Sprung, Auffliegen)
 */
export function driveAnimal(a, dt, state = null, speed = 0, once = false) {
  const an = a.anim;
  if (!an) return;
  const A = ANIMALS[a.species] || {}, st = A.stride || {};
  let s = state;
  if (!s) {
    if (speed > 0.05) s = speed > ((st.trot ?? st.walk ?? 1) + (st.run ?? 4)) / 2 ? 'run' : st.trot && speed > (st.walk + st.trot) / 2 ? 'trot' : 'walk';
    else s = idleVariant(a, dt);
  }
  if (s !== 'idle' && !an.has(s)) s = 'idle';
  if (s !== a._clip || once) { an.play(s, once, once && s !== a._clip); a._clip = s; }
  const base = st[s];
  an.setSpeed(base && speed > 0.05 ? Math.min(ANIMAL_DRIVE.speedMax, Math.max(ANIMAL_DRIVE.speedMin, speed / base)) : 1);
  an.update(dt);
}

/** Ruhe-Abwechslung: alle paar Sekunden eine andere Variante (stehen, umschauen, grasen, sitzen …) nach Gewicht */
export function idleVariant(a, dt) {
  a._idleT = (a._idleT ?? 0) - dt;
  if (a._idleT <= 0 || !a._idle) {
    const list = (ANIMALS[a.species]?.idles || [['idle', 1]]).filter(([s]) => a.anim.has(s));
    let r = Math.random() * list.reduce((t, [, w]) => t + w, 0);
    a._idle = 'idle';
    for (const [s, w] of list) { if ((r -= w) <= 0) { a._idle = s; break; } }
    a._idleT = rand(...ANIMAL_DRIVE.idleTime) * (a._idle === 'sleep' || a._idle === 'lie' ? 2 : 1);
  }
  return a._idle;
}
