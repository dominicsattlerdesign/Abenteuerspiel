import * as THREE from 'three';
import { ToonMaterial } from './Materials.js';
import { VILLAGE } from '../data/areas.js';
import { buildCharacter } from '../entities/PlayerModel.js';

const lam = (c, extra) => new ToonMaterial({ color: c, flatShading: true, ...extra });

/**
 * Baut das Dorf: Häuser, Brunnen, Schmiede-Amboss, Hexenkessel, Bewohner, Lagertruhe.
 * Gibt die Bewohner (NPCs) mit Position zurück, damit man mit ihnen sprechen kann.
 */
export function buildVillage(world) {
  const root = world.root;
  const npcs = [];

  // --- Häuser ---
  const house = (x, z, wallC, roofC, rotY = 0, size = 1) => {
    const g = new THREE.Group();
    const w = 5 * size, d = 4 * size, h = 2.8 * size;
    const walls = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), lam(wallC));
    walls.position.y = h / 2;
    const roof = new THREE.Mesh(new THREE.ConeGeometry(w * 0.78, 2.2 * size, 4), lam(roofC));
    roof.position.y = h + 1.1 * size; roof.rotation.y = Math.PI / 4; roof.scale.z = d / w;
    const door = new THREE.Mesh(new THREE.BoxGeometry(0.9, 1.6, 0.1), lam(0x8a5a32));
    door.position.set(0, 0.8, d / 2 + 0.02);
    g.add(walls, roof, door);
    for (const sx of [-1.4, 1.4]) { // Fenster mit warmem Licht
      const win = new THREE.Mesh(new THREE.BoxGeometry(0.7, 0.7, 0.1), lam(0xffe9a0, { emissive: 0xffc850, emissiveIntensity: 0.5 }));
      win.position.set(sx * size, 1.7 * size, d / 2 + 0.02);
      g.add(win);
    }
    const chim = new THREE.Mesh(new THREE.BoxGeometry(0.5, 1.4, 0.5), lam(0x9a6a5a));
    chim.position.set(w * 0.25, h + 1.4 * size, 0);
    g.add(chim);
    g.traverse((o) => { if (o.isMesh) { o.castShadow = true; o.receiveShadow = true; } });
    g.position.set(x, 0, z); g.rotation.y = rotY;
    root.add(g);
    // Kollision: mehrere Kreise entlang des Hauses
    for (let i = -1; i <= 1; i++) world.obstacles.push({ x: x + i * 1.6 * size * Math.cos(rotY), z: z - i * 1.6 * size * Math.sin(rotY), r: 2.1 * size });
    world.reserve(x, z, 4.5 * size);
    return g;
  };
  const V = VILLAGE;
  house(V.smith.house.x, V.smith.house.z, V.smith.house.wall, V.smith.house.roof, 0.3);
  house(V.witch.house.x, V.witch.house.z, V.witch.house.wall, V.witch.house.roof, -0.3, 0.9);
  house(V.elder.house.x, V.elder.house.z, V.elder.house.wall, V.elder.house.roof, Math.PI - 0.5);
  for (const h of V.extraHouses) house(h.x, h.z, h.wall, h.roof, Math.PI + (h.x > 0 ? 0.4 : -0.2), 0.85);

  // --- Brunnen in der Mitte ---
  const f = V.fountain;
  const basin = new THREE.Mesh(new THREE.CylinderGeometry(2.2, 2.4, 0.7, 16), lam(0xc8c0d8));
  basin.position.set(f.x, 0.35, f.z);
  const water = new THREE.Mesh(new THREE.CylinderGeometry(1.95, 1.95, 0.1, 16), lam(0x6fc8ff, { emissive: 0x2a6a9a, emissiveIntensity: 0.4 }));
  water.position.set(f.x, 0.65, f.z);
  const pillar = new THREE.Mesh(new THREE.CylinderGeometry(0.25, 0.35, 1.6, 8), lam(0xc8c0d8));
  pillar.position.set(f.x, 1.2, f.z);
  const top = new THREE.Mesh(new THREE.SphereGeometry(0.45, 10, 6), lam(0x8fd8ff, { emissive: 0x3a8aca, emissiveIntensity: 0.5 }));
  top.position.set(f.x, 2.1, f.z);
  root.add(basin, water, pillar, top);
  basin.castShadow = pillar.castShadow = true;
  world.obstacles.push({ x: f.x, z: f.z, r: 2.4 });

  // --- Schmiede-Amboss & Hexenkessel ---
  const anvil = new THREE.Group();
  const ab = new THREE.Mesh(new THREE.BoxGeometry(0.9, 0.5, 0.5), lam(0x5a5f6a));
  ab.position.y = 0.75;
  const af = new THREE.Mesh(new THREE.CylinderGeometry(0.2, 0.3, 0.55, 6), lam(0x6b4a2b));
  af.position.y = 0.27;
  anvil.add(ab, af);
  anvil.position.set(V.smith.x - 1.6, 0, V.smith.z - 0.5);
  root.add(anvil);
  world.obstacles.push({ x: anvil.position.x, z: anvil.position.z, r: 0.6 });

  const cauldron = new THREE.Group();
  const pot = new THREE.Mesh(new THREE.SphereGeometry(0.75, 12, 8, 0, Math.PI * 2, Math.PI * 0.35, Math.PI * 0.65), lam(0x2b2b36));
  pot.position.y = 0.75;
  const brew = new THREE.Mesh(new THREE.CircleGeometry(0.62, 16), lam(0x7dff6a, { emissive: 0x3aa02a, emissiveIntensity: 0.8 }));
  brew.rotation.x = -Math.PI / 2; brew.position.y = 1.1;
  cauldron.add(pot, brew);
  cauldron.position.set(V.witch.x + 1.6, 0, V.witch.z - 0.5);
  root.add(cauldron);
  world.obstacles.push({ x: cauldron.position.x, z: cauldron.position.z, r: 0.8 });

  // --- Bewohner ---
  const npc = (id, name, icon, look, colors, pos, extra) => {
    const parts = buildCharacter(look, colors, {}, id); // Blender-Modell: schmied.glb, kraeuterhexe.glb, oma_linde.glb
    parts.ring.visible = false;
    if (extra && !parts.custom) extra(parts);
    parts.group.position.set(pos.x, 0, pos.z);
    parts.group.rotation.y = Math.atan2(-pos.x, -pos.z) * 0.6; // leicht zum Platz gedreht
    root.add(parts.group);
    world.obstacles.push({ x: pos.x, z: pos.z, r: 0.6 });
    const n = { id, name, icon, position: new THREE.Vector3(pos.x, 0, pos.z), parts, time: Math.random() * 5 };
    npcs.push(n);
    return n;
  };
  npc('smith', 'Schmied Bruno', '⚒️', { hat: null, weapon: 'sword', shield: false },
    { skin: 0xd9a273, hair: 0x3b2516, cloth: 0x8a5a32 }, V.smith, (p) => {
      // Lederschürze + großer Bart
      const apron = new THREE.Mesh(new THREE.BoxGeometry(0.6, 0.7, 0.1), lam(0x5a3a22));
      apron.position.set(0, 0.75, 0.36); p.body.add(apron);
      const beard = new THREE.Mesh(new THREE.SphereGeometry(0.22, 8, 6), lam(0x3b2516));
      beard.position.set(0, 1.3, 0.25); beard.scale.set(1.2, 1, 0.7); p.body.add(beard);
    });
  npc('witch', 'Kräuterhexe Hilde', '🧪', { hat: 'wizard', weapon: 'staff', orb: 0x7dff6a, longHair: true },
    { skin: 0xc8e8b0, hair: 0xff7ab8, cloth: 0x6a4bd8 }, V.witch);
  npc('elder', 'Oma Linde', '👵', { hat: 'wreath', weapon: 'staff', orb: 0xffe58a, longHair: true },
    { skin: 0xf5c49c, hair: 0xf4f4f8, cloth: 0x3f8f5a }, V.elder);

  // Großer Baum neben Oma Linde
  const trunk = new THREE.Mesh(new THREE.CylinderGeometry(0.5, 0.8, 3, 7), lam(0x7a5032));
  trunk.position.set(V.elder.x - 3, 1.5, V.elder.z + 1.5);
  const crown = new THREE.Mesh(new THREE.IcosahedronGeometry(2.6, 1), lam(0x4fae4c));
  crown.position.set(V.elder.x - 3, 4.2, V.elder.z + 1.5);
  trunk.castShadow = crown.castShadow = true;
  root.add(trunk, crown);
  world.obstacles.push({ x: V.elder.x - 3, z: V.elder.z + 1.5, r: 0.9 });

  // Zaun-Abschnitte rund um den Dorfplatz für Gemütlichkeit
  const post = new THREE.CylinderGeometry(0.08, 0.1, 0.9, 5), rail = new THREE.BoxGeometry(1.5, 0.08, 0.06);
  const wood = lam(0xb07a4a);
  for (const [cx, cz, rot] of [[-6, -14, 0], [6, -14, 0], [12, 4, Math.PI / 2], [-12, 4, Math.PI / 2]]) {
    for (let i = -2; i <= 2; i++) {
      const px = cx + Math.cos(rot) * i * 1.5, pz = cz + Math.sin(rot) * i * 1.5;
      const p = new THREE.Mesh(post, wood); p.position.set(px, 0.45, pz); root.add(p);
      if (i < 2) {
        const r = new THREE.Mesh(rail, wood);
        r.position.set(px + Math.cos(rot) * 0.75, 0.6, pz + Math.sin(rot) * 0.75); r.rotation.y = -rot;
        root.add(r);
      }
    }
  }

  return { npcs, water, brew, cauldron };
}
