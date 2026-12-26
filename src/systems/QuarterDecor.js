import * as THREE from 'three';
import { Models } from './Models.js';
import { Trees } from './Trees.js';
import { Quality } from './Quality.js';
import { scanMarks } from './VillageBuilder.js';
import { QUARTERS, PLOTS, BERG_DECOR } from '../data/village.js';
import { VILLAGE } from '../data/areas.js';
import { QUARTER_DECOR, QUARTER_DECOR_GAP as G } from '../data/quarterDecor.js';

/**
 * Deko je Viertel aus viertel.glb: kleine Teile kommen in die Sammelgruppe (wird nach Material zusammengefügt),
 * hohe Teile (Birken, Palmen, verschneite Tannen) in eine eigene Baum-Sammlung mit Ausblenden und Bild-Tafeln.
 * Plätze: fester Zufall je Viertel (immer gleich), frei von Bauplätzen, Wegen, Türen und Hindernissen.
 */
export function placeQuarterDecor(world, group) {
  if (!Models.has('viertel')) return null;
  const T = new Trees(world.root, 'viertel', 48);
  T.lights = { hemi: world.hemi, sun: world.sun, key: 'village', offset: world.sunOffset };
  let seed = G.seed;
  const rnd = () => ((seed = (seed * 16807) % 2147483647) / 2147483647);
  const terrain = world.terrain;
  const placed = [];
  const stands = PLOTS.filter((p) => p.stand).map((p) => ({ x: p.x + p.stand.dx, z: p.z + p.stand.dz }));
  const free = (x, z, r, nearPath) => {
    if (world._insideDist && world._insideDist(x, z) < 1) return false;
    for (const p of PLOTS) if (Math.abs(x - p.x) < p.w / 2 + G.plot + r && Math.abs(z - p.z) < p.d / 2 + G.plot + r) return false;
    const pd = terrain?.pathDist ? terrain.pathDist(x, z) : 99;
    if (pd < G.path + r) return false;
    if (nearPath && pd > G.path + r + 1.2) return false;
    if (terrain?.isWet?.(x, z, 1)) return false;
    for (const s of stands) if (Math.hypot(x - s.x, z - s.z) < G.stand + r) return false;
    if (Math.hypot(x - BERG_DECOR.plaza.x, z - BERG_DECOR.plaza.z) < 6 + r) return false;
    for (const b of VILLAGE.buildings) if (Math.abs(x - b.x) < b.w / 2 + 1.5 + r && Math.abs(z - b.z) < b.d / 2 + 1.5 + r) return false;
    for (const o of world.obstacles) if (Math.hypot(x - o.x, z - o.z) < o.r + r + 0.3) return false;
    for (const q of placed) if (Math.hypot(x - q.x, z - q.z) < q.r + r) return false;
    return true;
  };
  let trees = 0;
  for (const [qid, list] of Object.entries(QUARTER_DECOR)) {
    const q = QUARTERS.find((x) => x.id === qid);
    if (!q) continue;
    const [x0, z0, x1, z1] = q.rect;
    for (const it of list) {
      const n = Math.max(it.min || 0, Quality.count(it.count, 'grass'));
      for (let i = 0; i < n; i++) {
        for (let k = 0; k < G.tries; k++) {
          const x = x0 + G.edge + rnd() * (x1 - x0 - 2 * G.edge), z = z0 + G.edge + rnd() * (z1 - z0 - 2 * G.edge);
          if (!free(x, z, it.r, it.nearPath)) continue;
          placed.push({ x, z, r: it.r });
          const ry = rnd() * Math.PI * 2;
          if (it.tree) {
            const s = it.s[0] + rnd() * (it.s[1] - it.s[0]);
            T.add(it.part, x, world.heightAt(x, z) - 0.05, z, s, ry, it.colors[i % it.colors.length], true, 1.6 * s);
            world.obstacles.push({ x, z, r: 0.35 * s });
            trees++;
          } else {
            const obj = Models.part('viertel', it.part);
            if (!obj) break;
            const h = new THREE.Group();
            h.add(obj);
            h.position.set(x, world.heightAt(x, z), z);
            h.rotation.y = ry;
            group.add(h);
            scanMarks(world, h);
          }
          break;
        }
      }
    }
  }
  if (trees) { T.build(); world.registerTrees?.(T); }
  return T;
}
