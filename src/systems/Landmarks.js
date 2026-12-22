import * as THREE from 'three';
import { Models, mergeStatic } from './Models.js';
import { scanMarks } from './VillageBuilder.js';
import { addOutline } from './Materials.js';
import { glowTexture } from './World.js';
import { LANDMARKS } from '../data/forest.js';

/**
 * Stimmungsorte im Funkelwald aus landmarks.glb (blender/build_landmarks.py) aufstellen.
 * Jeder Ort ist ein Teil „lm_…“ der Datei; Markierungen darin:
 *   col_…       Kollision (wie bei den Häusern)
 *   wheel       Mühlrad: dreht sich langsam
 *   fx_glow     warmes, sanft pulsierendes Leuchten (Altar)
 *   fx_rune_…   Runen an den Steinen: leuchten nacheinander kurz auf
 *   fx_splash   Wasser am Mühlrad: kühler Schimmer
 *   fx_chest    Truhe (Wachturm-Absatz)
 * Der Wachturm ist teilweise begehbar: Außentreppe und Absatz tragen die Figur (world.walkways).
 * @returns {{ chestSpots: { [landmarkId]: {x, y, z} }, places: { [key]: { holder, marks, part } } }}  (Truhen-Platz aus fx_chest; welche Truhe: src/data/chests.js)
 */
export function placeLandmarks(world, list = LANDMARKS, file = 'landmarks') {
  const chestSpots = {}, places = {};
  for (const L of list) {
    const m = Models.create(file);
    if (!m) break;                                   // Datei fehlt: Wald ohne Stimmungsorte
    const part = m.object.getObjectByName(L.id);
    if (!part) continue;
    for (const c of [...part.parent.children]) if (c !== part) part.parent.remove(c);
    // Treppe des Turms nicht als Hindernis: sie wird begehbar
    part.getObjectByName('col_treppe')?.removeFromParent();

    const holder = new THREE.Group();
    holder.name = L.id;
    holder.add(m.object);
    holder.position.set(L.x, L.y ?? world.heightAt(L.x, L.z) - 0.03, L.z);   // y: feste Höhe (z. B. Hängebrücke über der Schlucht)
    holder.rotation.y = L.rot || 0;
    if (L.s) holder.scale.setScalar(L.s);           // Größe (z. B. Tafelberge in der Schlucht)
    world.root.add(holder);
    mergeStatic(m.object, /^(wheel|eiswand|icewall)/, m.mats);   // Eiswand im Tempelportal bricht im Boss-Intro, Eis im Tempeltor schmilzt (Runensteine)
    holder.updateMatrixWorld(true);
    const marks = scanMarks(world, m.object);
    places[L.key || L.id] = { holder, marks, part };
    addOutline(m.object, { width: 0.04 });
    world.reserve(L.x, L.z, L.r);

    const wheel = part.getObjectByName('wheel');
    if (wheel) world.tickers.push((dt) => { wheel.rotation.x -= dt * 0.7; });
    addGlows(world, marks);

    if (L.id === 'lm_turm') world.walkways.push(towerWalk(holder));
    const spot = marks.fx_chest?.[0];
    if (spot) {
      const p = spot.getWorldPosition(new THREE.Vector3());
      chestSpots[L.id] = { x: p.x, z: p.z, y: p.y };
    }
  }
  return { chestSpots, places };
}

/** Sanfte Lichtpunkte: Altar warm, Runen kühl-grün nacheinander, Wasser am Rad hellblau */
function addGlows(world, marks) {
  const tex = glowTexture();
  const make = (n, color, size, base, amp, speed, phase) => {
    const mat = new THREE.SpriteMaterial({ map: tex, color, transparent: true, depthWrite: false,
      blending: THREE.AdditiveBlending, opacity: base });
    const s = new THREE.Sprite(mat);
    s.scale.setScalar(size);
    n.getWorldPosition(s.position);
    world.root.add(s);
    world.tickers.push((dt, t) => {
      const w = 0.5 + 0.5 * Math.sin(t * speed + phase);
      mat.opacity = base + amp * w * w;
    });
  };
  for (const n of marks.fx_glow || []) make(n, 0xffd9a0, 2.4, 0.18, 0.22, 1.1, 0);
  for (const n of marks.fx_fire || []) make(n, 0xffa050, 2.2, 0.35, 0.3, 7.0, Math.random() * 6);
  (marks.fx_rune || []).forEach((n, i) => make(n, 0x9fe8c8, 0.9, 0.05, 0.55, 0.9, -i * 0.8));
  for (const n of marks.fx_splash || []) make(n, 0xcfeeff, 1.6, 0.12, 0.12, 3.0, 0);
}

/**
 * Begehbare Fläche des Wachturms (Maße wie in build_landmarks.py → turm()):
 * Außentreppe an der rechten Seite (lokal x 1,55…2,55), steigt von hinten (−z) nach vorne (+z)
 * bis zum Absatz (x 1,55…2,95, z 0,55…2,25) auf 2,58 m Höhe – vorne, damit man die Figur oben sieht.
 */
function towerWalk(holder) {
  const inv = new THREE.Matrix4().copy(holder.matrixWorld).invert();
  const v = new THREE.Vector3(), top = 2.64;
  return (x, z) => {
    v.set(x, 0, z).applyMatrix4(inv);
    let h = -Infinity;
    if (v.x > 1.5 && v.x < 3.0 && v.z > 0.55 && v.z < 2.25) h = top;                   // Absatz
    if (v.x > 1.5 && v.x < 2.6 && v.z > -1.5 && v.z < 1.4) {                           // Treppe
      h = Math.max(h, Math.min(top, Math.max(0, 0.25 + (v.z + 1.25) * 0.9)));
    }
    return h;
  };
}
