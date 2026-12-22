import * as THREE from 'three';
import { ToonMaterial } from './Materials.js';
import { Models } from './Models.js';

/**
 * Wegsteine in der Welt: Blender-Modell „wegstein.glb“ (Steinkreis mit Bogen und Runen).
 * Inaktiv sind die Runen dunkel, aktiviert leuchten sie bernsteinfarben und der Kristall
 * im Bogen schwebt und dreht sich. Ohne Modell: einfacher Platzhalter-Stein.
 */
const DARK = { color: 0x4a4c58, emissive: 0x000000, intensity: 0 };
const LIT = { color: 0xffc46a, emissive: 0xe8962a, intensity: 1.6 };
/** Frostzinnen: Runensäulen leuchten kühl eisblau */
const LIT_FROST = { color: 0xb4e6ff, emissive: 0x4aaee8, intensity: 1.8 };
const MODEL = { obelisk: ['obelisk', 'waypoint'], runensaeule: ['runensaeule', 'waypoint'] };

export function buildWaypointStone(world, def) {
  const g = new THREE.Group();
  let runeMats = [], crystal = null;
  // Wüste: Obelisken-Tor (obelisk.glb, gleicher Aufbau: Runen + Kristall), sonst Steinbogen
  const m = Models.create(MODEL[def.style] || 'waypoint');
  if (m) {
    m.outline?.(0x2b1d36, 0.035);
    g.add(m.object);
    runeMats = m.mats.filter((x) => /^rune/i.test(x.name || ''));
    crystal = m.find('crystal');
  } else {
    const stone = new ToonMaterial({ color: 0x9aa0b8 });
    const base = new THREE.Mesh(new THREE.CylinderGeometry(1.6, 1.8, 0.14, 10), stone);
    base.position.y = 0.07;
    const mk = (x) => { const p = new THREE.Mesh(new THREE.BoxGeometry(0.6, 2.4, 0.55), stone); p.position.set(x, 1.3, 0); return p; };
    const runeMat = new ToonMaterial({ color: DARK.color });
    crystal = new THREE.Mesh(new THREE.OctahedronGeometry(0.28), runeMat);
    crystal.position.y = 1.5;
    g.add(base, mk(-1.12), mk(1.12), crystal);
    runeMats = [runeMat];
  }
  g.traverse((o) => { if (o.isMesh) o.castShadow = true; });
  g.position.set(def.x, 0, def.z);
  world.root.add(g);
  // Nur die Säulen und Menhire blockieren, durch den Bogen kann man laufen
  for (const sx of [-1.12, 1.12]) world.obstacles.push({ x: def.x + sx, z: def.z, r: 0.45 });
  const w = { ...def, pos: new THREE.Vector3(def.x, 0, def.z), group: g, runeMats, crystal, lit: def.style === 'runensaeule' ? LIT_FROST : LIT,
    crystalY: crystal ? crystal.position.y : 1.5, active: false, glow: 0 };
  setWaypointLit(w, false, true);
  return w;
}

/** Runen an/aus (weich überblendet über `update`); `instant` springt sofort */
export function setWaypointLit(w, on, instant = false) {
  w.active = on;
  if (instant) { w.glow = on ? 1 : 0; applyGlow(w); }
}

function applyGlow(w) {
  const k = w.glow;
  for (const m of w.runeMats) {
    const L = w.lit || LIT;
    m.color.setHex(DARK.color).lerp(new THREE.Color(L.color), k);
    if (m.emissive) { m.emissive.setHex(L.emissive); m.emissiveIntensity = L.intensity * k; }
  }
}

/** Jedes Bild: Kristall schweben/drehen, Leuchten einblenden */
export function updateWaypointStone(w, dt, time) {
  const want = w.active ? 1 : 0;
  if (w.glow !== want) {
    w.glow = want > w.glow ? Math.min(1, w.glow + dt * 1.2) : Math.max(0, w.glow - dt * 2);
    applyGlow(w);
  }
  if (w.crystal) {
    if (w.active) {
      w.crystal.rotation.y += dt * 1.2;
      w.crystal.position.y = w.crystalY + Math.sin(time * 2) * 0.08 * w.glow;
    }
  }
}
