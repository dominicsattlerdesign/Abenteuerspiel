import * as THREE from 'three';
import { ToonMaterial } from './Materials.js';
import { VILLAGE } from '../data/areas.js';
import { PALETTE } from '../data/palette.js';
import { buildCharacter, attachTool } from '../entities/PlayerModel.js';
import { Models, mergeStatic } from './Models.js';
import { addOutline } from './Materials.js';

const lam = (c, extra) => new ToonMaterial({ color: c, flatShading: true, ...extra });

/**
 * Baut das Dorf: Häuser, Brunnen, Schmiede-Amboss, Hexenkessel, Bewohner, Lagertruhe.
 * Gibt die Bewohner (NPCs) mit Position zurück, damit man mit ihnen sprechen kann.
 */
export function buildVillage(world) {
  const root = world.root;
  const npcs = [];

  // --- Häuser (vorläufig einfache Formen; Schritt 3 ersetzt sie durch den Blender-Baukasten) ---
  const P = PALETTE;
  const house = (b) => {
    const g = new THREE.Group();
    const side = b.door === 'e' || b.door === 'w';
    const w = side ? b.d : b.w, d = side ? b.w : b.d, h = 3;
    const walls = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), lam(P[b.wall]));
    walls.position.y = h / 2;
    const roof = new THREE.Mesh(new THREE.ConeGeometry(w * 0.78, 2.4, 4), lam(P[b.roof]));
    roof.position.y = h + 1.2; roof.rotation.y = Math.PI / 4; roof.scale.z = d / w;
    const door = new THREE.Mesh(new THREE.BoxGeometry(1, 1.8, 0.1), lam(P.woodDark));
    door.position.set(0, 0.9, d / 2 + 0.02);
    g.add(walls, roof, door);
    for (const sx of [-1, 1]) {
      const win = new THREE.Mesh(new THREE.BoxGeometry(0.7, 0.7, 0.1), lam(0xffe9a0, { emissive: P.glow, emissiveIntensity: 0.9 }));
      win.position.set(sx * w * 0.3, 1.8, d / 2 + 0.02);
      g.add(win);
    }
    g.traverse((o) => { if (o.isMesh) { o.castShadow = true; o.receiveShadow = true; } });
    g.position.set(b.x, 0, b.z);
    g.rotation.y = { s: 0, e: Math.PI / 2, w: -Math.PI / 2 }[b.door];
    root.add(g);
    // Kollision: Kreise entlang der längeren Seite
    const long = Math.max(b.w, b.d), short = Math.min(b.w, b.d), alongX = b.w >= b.d;
    for (let k = -1; k <= 1; k++) {
      const o = k * (long - short) / 2;
      world.obstacles.push({ x: b.x + (alongX ? o : 0), z: b.z + (alongX ? 0 : o), r: short / 2 + 0.2 });
    }
    return g;
  };
  const V = VILLAGE;
  const ROT = { s: 0, e: Math.PI / 2, w: -Math.PI / 2 };
  const buildings = [];
  for (const b of V.buildings) {
    const m = placeModel(world, b.model, b.x, b.z, ROT[b.door]);
    buildings.push({ def: b, object: m ? m.object : house(b), marks: m ? m.marks : {}, mats: m ? m.mats : [] });
  }

  // --- Brunnen in der Mitte ---
  const f = V.fountain;
  let water, fountainMarks = {};
  const fm = placeModel(world, 'fountain', f.x, f.z, 0);
  if (fm) {
    fountainMarks = fm.marks;
  } else {
    const basin = new THREE.Mesh(new THREE.CylinderGeometry(2.2, 2.4, 0.7, 16), lam(0xc8c0d8));
    basin.position.set(f.x, 0.35, f.z);
    water = new THREE.Mesh(new THREE.CylinderGeometry(1.95, 1.95, 0.1, 16), lam(0x6fc8ff, { emissive: 0x2a6a9a, emissiveIntensity: 0.4 }));
    water.position.set(f.x, 0.65, f.z);
    const pillar = new THREE.Mesh(new THREE.CylinderGeometry(0.25, 0.35, 1.6, 8), lam(0xc8c0d8));
    pillar.position.set(f.x, 1.2, f.z);
    const top = new THREE.Mesh(new THREE.SphereGeometry(0.45, 10, 6), lam(0x8fd8ff, { emissive: 0x3a8aca, emissiveIntensity: 0.5 }));
    top.position.set(f.x, 2.1, f.z);
    root.add(basin, water, pillar, top);
    basin.castShadow = pillar.castShadow = true;
    world.obstacles.push({ x: f.x, z: f.z, r: 2.4 });

  }
  // --- Schmiede-Amboss & Hexenkessel (nur, wenn die Gebäude Platzhalter sind) ---
  const byId = Object.fromEntries(buildings.map((b) => [b.def.id, b]));
  let brew, cauldron;
  if (!Models.has('house_smithy')) {
  const anvil = new THREE.Group();
  const ab = new THREE.Mesh(new THREE.BoxGeometry(0.9, 0.5, 0.5), lam(0x5a5f6a));
  ab.position.y = 0.75;
  const af = new THREE.Mesh(new THREE.CylinderGeometry(0.2, 0.3, 0.55, 6), lam(0x6b4a2b));
  af.position.y = 0.27;
  anvil.add(ab, af);
  anvil.position.set(V.smith.x - 1.6, 0, V.smith.z - 0.5);
  root.add(anvil);
  world.obstacles.push({ x: anvil.position.x, z: anvil.position.z, r: 0.6 });

  }
  if (!Models.has('house_witch')) {
  cauldron = new THREE.Group();
  const pot = new THREE.Mesh(new THREE.SphereGeometry(0.75, 12, 8, 0, Math.PI * 2, Math.PI * 0.35, Math.PI * 0.65), lam(0x2b2b36));
  pot.position.y = 0.75;
  brew = new THREE.Mesh(new THREE.CircleGeometry(0.62, 16), lam(0x7dff6a, { emissive: 0x3aa02a, emissiveIntensity: 0.8 }));
  brew.rotation.x = -Math.PI / 2; brew.position.y = 1.1;
  cauldron.add(pot, brew);
  cauldron.position.set(V.witch.x + 1.6, 0, V.witch.z - 0.5);
  root.add(cauldron);
  world.obstacles.push({ x: cauldron.position.x, z: cauldron.position.z, r: 0.8 });
  } else {
    // Brühe im Blender-Kessel (Material „glowGrassLight“) pulsiert
    const mat = byId.witch.mats.find((m) => /^glowGrassLight/.test(m.name));
    brew = { material: mat || new THREE.MeshBasicMaterial() };
  }

  // --- Bewohner ---
  const npc = (id, name, icon, look, colors, pos, extra) => {
    const parts = buildCharacter(look, colors, {}, look.model || id); // Blender-Modell (models.js)
    parts.ring.visible = false;
    if (extra) extra(parts);
    parts.group.position.set(pos.x, 0, pos.z);
    parts.group.rotation.y = Math.atan2(-pos.x, -pos.z) * 0.6; // leicht zum Platz gedreht
    root.add(parts.group);
    world.obstacles.push({ x: pos.x, z: pos.z, r: 0.6 });
    const n = { id, name, icon, position: new THREE.Vector3(pos.x, 0, pos.z), parts, time: Math.random() * 5 };
    npcs.push(n);
    return n;
  };
  // Draußen am Amboss übt Geselle Kurt; Bruno, Mathilda und Oma Linde sind in ihren Häusern
  npc('apprentice', 'Geselle Kurt', ':hammer:', { hat: null, weapon: null, shield: false, model: { npc: 'apprentice' } },
    { skin: 0xf0b98a, hair: 0xc8642c, cloth: 0x5c7fa8 }, V.smith, (p) => {
      if (p.custom) return;   // Blender-Figur bringt Schürze und Hammer mit (npcs.json)
      const apron = new THREE.Mesh(new THREE.BoxGeometry(0.6, 0.7, 0.1), lam(0x5a3a22));
      apron.position.set(0, 0.75, 0.36); p.body.add(apron);
      // Schmiedehammer in der rechten Hand (schwingt mit dem Arm)
      attachTool(p, (g) => {
        const handle = new THREE.Mesh(new THREE.CylinderGeometry(0.035, 0.035, 0.6, 5), lam(PALETTE.wood));
        handle.rotation.x = Math.PI / 2; handle.position.set(0, 0, 0.22);
        const head = new THREE.Mesh(new THREE.BoxGeometry(0.16, 0.16, 0.3), lam(PALETTE.stoneDark));
        head.rotation.x = Math.PI / 2; head.position.set(0, 0.06, 0.5);
        g.add(handle, head);
      });
    });

  // Auftraggeber draußen: Dorfkind Paul am Bach, Wache Konrad am Portal in den Funkelwald
  npc('paul', 'Dorfkind Paul', ':person:', { hat: null, weapon: null, shield: false, model: { npc: 'paul' } },
    { skin: 0xf2c29b, hair: 0xc8642c, cloth: 0xe8d8b0 }, V.paul);
  npc('konrad', 'Wache Konrad', ':sk_shield:', { hat: null, weapon: null, shield: false, model: { npc: 'konrad' } },
    { skin: 0xe0a47a, hair: 0x4a3020, cloth: 0x4a5a78 }, V.konrad, (p) => {
      // Wachspeer in der rechten Hand (steht senkrecht neben ihm)
      attachTool(p, (g) => {
        const shaft = new THREE.Mesh(new THREE.CylinderGeometry(0.03, 0.035, 2.1, 6), lam(PALETTE.wood));
        shaft.position.y = 0.15;
        const tip = new THREE.Mesh(new THREE.ConeGeometry(0.07, 0.32, 4), lam(0x9aa0a8));
        tip.position.y = 1.36;
        const band = new THREE.Mesh(new THREE.CylinderGeometry(0.045, 0.045, 0.08, 6), lam(0xb39350));
        band.position.y = 1.17;
        g.add(shaft, tip, band);
      });
    });

  return { npcs, water, brew, cauldron, buildings, fountainMarks };
}

/**
 * Blender-Modell ins Dorf stellen (falls vorhanden).
 * Liest die Markierungen aus der Datei:
 *   col_…      → Kollisions-Rechteck (wird mit Kreisen gefüllt)
 *   fx_…, door → Positionen für Rauch, Licht, Funken, Türen (Weltkoordinaten)
 */
export function placeModel(world, key, x, z, rotY) {
  const m = Models.create(key);
  if (!m) return null;
  mergeStatic(m.object, undefined, m.mats);  // wenige Draw-Calls
  const holder = new THREE.Group();
  holder.name = key;
  holder.add(m.object);
  holder.position.set(x, 0, z);
  holder.rotation.y = rotY;
  world.root.add(holder);
  holder.updateMatrixWorld(true);
  const marks = scanMarks(world, m.object);
  addOutline(m.object, { width: 0.04 });
  return { object: holder, marks, mats: m.mats, model: m };
}

/**
 * Markierungen eines platzierten Modells lesen (Objekt muss schon in der Welt hängen):
 * col_… → Kollisionskreise in world.obstacles, fx_…/door…/bunting/rope → Liste von Objekten
 */
export function scanMarks(world, obj) {
  obj.updateMatrixWorld(true);
  const marks = {}, cols = [];
  obj.traverse((n) => {
    if (n.isMesh) { n.castShadow = true; n.receiveShadow = true; return; }
    const base = (n.name || '').replace(/_?\d+$/, '');
    if (base.startsWith('col_')) cols.push(n);
    else if (/^(fx_|door|bunting|rope)/.test(base)) (marks[base] ||= []).push(n);
  });
  // Kollision: Rechteck -> Reihe aus Kreisen entlang der längeren Seite
  const v = new THREE.Vector3();
  for (const c of cols) {
    let x0 = Infinity, x1 = -Infinity, z0 = Infinity, z1 = -Infinity;
    for (const [a, b] of [[-1, -1], [1, -1], [-1, 1], [1, 1]]) {
      c.localToWorld(v.set(a, 0, b));
      x0 = Math.min(x0, v.x); x1 = Math.max(x1, v.x); z0 = Math.min(z0, v.z); z1 = Math.max(z1, v.z);
    }
    const w = x1 - x0, d = z1 - z0, r = Math.min(w, d) / 2;
    const n = Math.max(1, Math.round(Math.max(w, d) / (r * 1.2)));
    for (let i = 0; i < n; i++) {
      const k = n === 1 ? 0.5 : i / (n - 1);
      const cx = w >= d ? x0 + r + k * (w - 2 * r) : (x0 + x1) / 2;
      const cz = w >= d ? (z0 + z1) / 2 : z0 + r + k * (d - 2 * r);
      world.obstacles.push({ x: cx, z: cz, r: r * 1.02 });
    }
  }
  return marks;
}
