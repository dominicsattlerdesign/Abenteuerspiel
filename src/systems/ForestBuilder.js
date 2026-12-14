import * as THREE from 'three';
import { ToonMaterial } from './Materials.js';
import { FOREST, WAYPOINTS, forestPathX } from '../data/forest.js';

const lam = (c, extra) => new ToonMaterial({ color: c, flatShading: true, ...extra });

let _webTex = null;
/** Spinnennetz als Textur (weiße Fäden auf durchsichtig) */
function webTexture() {
  if (_webTex) return _webTex;
  const cv = document.createElement('canvas'); cv.width = cv.height = 256;
  const g = cv.getContext('2d');
  g.strokeStyle = 'rgba(255,255,255,0.85)'; g.lineWidth = 2.5;
  const spokes = 12;
  for (let i = 0; i < spokes; i++) {
    const a = (i / spokes) * Math.PI * 2;
    g.beginPath(); g.moveTo(128, 128); g.lineTo(128 + Math.cos(a) * 126, 128 + Math.sin(a) * 126); g.stroke();
  }
  g.lineWidth = 2;
  for (let r = 16; r < 126; r += 14) {
    g.beginPath();
    for (let i = 0; i <= spokes; i++) {
      const a = (i / spokes) * Math.PI * 2, rr = r + Math.sin(i * 2.3) * 2;
      const x = 128 + Math.cos(a) * rr, y = 128 + Math.sin(a) * rr;
      i ? g.lineTo(x, y) : g.moveTo(x, y);
    }
    g.stroke();
  }
  _webTex = new THREE.CanvasTexture(cv);
  return _webTex;
}
const webMat = () => new THREE.MeshBasicMaterial({ map: webTexture(), transparent: true, depthWrite: false, side: THREE.DoubleSide, opacity: 0.8 });

/**
 * Baut die Besonderheiten des Funkelwalds:
 *  - Wegsteine (Schnellreise) am Anfang der Zonen 2–4
 *  - Zonen-Deko: Leuchtpilze (Pilzhain), Dornenranken (Dornendickicht), Spinnweben (Spinnenweg)
 *  - Boss-Arena am Ende mit Spinnennetz-Tor
 * @returns {{ waypoints: Array, gate: object, arenaCenter: THREE.Vector3 }}
 */
export function buildForest(world) {
  const root = world.root;
  const spotIn = (zone, minPathDist = 4) => {
    for (let i = 0; i < 40; i++) {
      const b = world.bounds;
      const x = b.minX + 2 + Math.random() * (world.w - 4);
      const z = zone.to + Math.random() * (zone.from - zone.to);
      if (world._pathDist(x, z) > minPathDist && !world._nearReserved(x, z)) return { x, z };
    }
    return null;
  };

  // --- Wegsteine ---
  const stoneMat = lam(0x9aa0b8);
  const waypoints = WAYPOINTS.slice(1).map((w) => {
    const g = new THREE.Group();
    const base = new THREE.Mesh(new THREE.CylinderGeometry(0.9, 1.1, 0.35, 6), stoneMat);
    base.position.y = 0.17;
    const pillar = new THREE.Mesh(new THREE.CylinderGeometry(0.35, 0.5, 2.2, 6), stoneMat);
    pillar.position.y = 1.4;
    const runeMat = new ToonMaterial({ color: 0x6a7a9a, emissive: 0x223355, emissiveIntensity: 0.5 });
    const rune = new THREE.Mesh(new THREE.OctahedronGeometry(0.32), runeMat);
    rune.position.y = 2.85;
    g.add(base, pillar, rune);
    g.traverse((o) => { if (o.isMesh) o.castShadow = true; });
    g.position.set(w.x, 0, w.z);
    root.add(g);
    world.obstacles.push({ x: w.x, z: w.z, r: 0.8 });
    return { ...w, pos: new THREE.Vector3(w.x, 0, w.z), rune, runeMat, active: false };
  });

  // --- Zonen-Deko ---
  const [, pilz, dornen, spinnen] = FOREST.zones;
  // Leuchtpilze
  const glowCols = [0x6fe0ff, 0xff7ad8, 0xb784ff, 0x7dff8a];
  const stemGeo = new THREE.CylinderGeometry(0.06, 0.09, 0.35, 5), capGeo = new THREE.SphereGeometry(0.22, 8, 5, 0, Math.PI * 2, 0, Math.PI / 2);
  const stemM = lam(0xf3e8d8);
  const capMats = glowCols.map((c) => lam(c, { emissive: c, emissiveIntensity: 0.8 }));
  for (let i = 0; i < 60; i++) {
    const s = spotIn(pilz, 3.5); if (!s) continue;
    const cluster = 1 + (i % 3);
    for (let k = 0; k < cluster; k++) {
      const sc = 0.7 + Math.random() * 0.9;
      const st = new THREE.Mesh(stemGeo, stemM); st.position.set(s.x + k * 0.35, 0.17 * sc, s.z + (k % 2) * 0.3); st.scale.setScalar(sc);
      const cap = new THREE.Mesh(capGeo, capMats[(i + k) % capMats.length]);
      cap.position.set(st.position.x, 0.34 * sc, st.position.z); cap.scale.setScalar(sc);
      root.add(st, cap);
    }
  }
  // Dornenranken mit Rosen
  const thornM = lam(0x5a3a6a), thornGeo = new THREE.ConeGeometry(0.12, 0.6, 4);
  const vineM = lam(0x3f5a3a), vineGeo = new THREE.IcosahedronGeometry(0.55, 0);
  const roseM = lam(0xff4d7a, { emissive: 0x6a0a2a, emissiveIntensity: 0.4 }), roseGeo = new THREE.DodecahedronGeometry(0.14);
  for (let i = 0; i < 45; i++) {
    const s = spotIn(dornen, 3.5); if (!s) continue;
    const g = new THREE.Group();
    const v = new THREE.Mesh(vineGeo, vineM); v.scale.set(1.3, 0.6, 1); v.position.y = 0.3; g.add(v);
    for (let k = 0; k < 9; k++) {
      const t = new THREE.Mesh(thornGeo, thornM);
      const a = Math.random() * Math.PI * 2;
      t.position.set(Math.cos(a) * 0.55, 0.35 + Math.random() * 0.3, Math.sin(a) * 0.45);
      t.rotation.set(Math.sin(a) * 0.9, 0, -Math.cos(a) * 0.9);
      g.add(t);
    }
    if (i % 2 === 0) for (let k = 0; k < 2; k++) {
      const r = new THREE.Mesh(roseGeo, roseM); r.position.set((k - 0.5) * 0.6, 0.65, 0.3); g.add(r);
    }
    g.traverse((o) => { if (o.isMesh) o.castShadow = true; });
    g.position.set(s.x, 0, s.z); g.rotation.y = Math.random() * 6;
    root.add(g);
    world.obstacles.push({ x: s.x, z: s.z, r: 0.7 });
  }
  // Spinnweben zwischen zwei Stöcken (zur Kamera gedreht, damit man sie gut sieht)
  const postM = lam(0x5e4a3a), postGeo = new THREE.CylinderGeometry(0.08, 0.12, 2.4, 5);
  const wm = webMat();
  for (let i = 0; i < 30; i++) {
    const s = spotIn(spinnen, 3.5); if (!s) continue;
    const size = 1.6 + Math.random() * 1.2;
    const web = new THREE.Mesh(new THREE.PlaneGeometry(size, size), wm);
    web.position.set(s.x, size / 2 + 0.3, s.z); web.rotation.y = (Math.random() - 0.5) * 0.6;
    root.add(web);
    for (const sx of [-1, 1]) {
      const p = new THREE.Mesh(postGeo, postM);
      p.position.set(s.x + sx * size * 0.5 * Math.cos(web.rotation.y), 1.2, s.z - sx * size * 0.5 * Math.sin(web.rotation.y));
      p.castShadow = true; root.add(p);
    }
  }

  // --- Boss-Arena ---
  const A = FOREST.arena;
  const ax = forestPathX(A.z);
  const arenaCenter = new THREE.Vector3(ax, 0, A.z);
  // Steinkreis rund um die Arena
  const rockGeo = new THREE.DodecahedronGeometry(1.2, 0), rockM = lam(0x6a6880);
  for (let i = 0; i < 26; i++) {
    const a = (i / 26) * Math.PI * 2;
    if (Math.sin(a) > 0.93) continue; // Lücke im Süden = Eingang
    const x = ax + Math.cos(a) * (A.radius + 1.2), z = A.z + Math.sin(a) * (A.radius + 1.2);
    const r = new THREE.Mesh(rockGeo, rockM);
    const sc = 0.9 + Math.random() * 0.7;
    r.scale.set(sc, sc * 1.4, sc); r.position.set(x, 0.8 * sc, z); r.rotation.set(Math.random(), Math.random() * 3, 0);
    r.castShadow = true; root.add(r);
    world.obstacles.push({ x, z, r: 1.2 * sc });
  }
  // Große Spinnweben in der Arena
  for (let i = 0; i < 5; i++) {
    const a = (i / 5) * Math.PI * 2 + 0.6;
    const web = new THREE.Mesh(new THREE.PlaneGeometry(5, 5), wm);
    web.position.set(ax + Math.cos(a) * (A.radius - 1), 2.8, A.z + Math.sin(a) * (A.radius - 1));
    web.lookAt(ax, 2.8, A.z);
    root.add(web);
  }

  // Tor aus Spinnennetz quer über den Weg; links und rechts dichter Wald (Felsen) bis zum Rand
  const gx = forestPathX(FOREST.arena.gateZ), gz = FOREST.arena.gateZ;
  const gateWeb = new THREE.Mesh(new THREE.PlaneGeometry(9, 5), new THREE.MeshBasicMaterial({
    map: webTexture(), transparent: true, depthWrite: false, side: THREE.DoubleSide, color: 0xe8e0ff }));
  gateWeb.position.set(gx, 2.5, gz);
  root.add(gateWeb);
  const gateObs = [];
  for (let x = world.bounds.minX; x <= world.bounds.maxX; x += 1.6) {
    const o = { x, z: gz, r: 1.1 };
    world.obstacles.push(o);
    if (Math.abs(x - gx) < 4.6) gateObs.push(o); // diese verschwinden, wenn das Tor aufgeht (Phase 8)
    else if (Math.random() < 0.75) {
      const r = new THREE.Mesh(rockGeo, rockM);
      const sc = 0.8 + Math.random() * 0.6;
      r.scale.set(sc, sc * 1.6, sc); r.position.set(x, 0.9 * sc, gz + (Math.random() - 0.5));
      r.castShadow = true; root.add(r);
    }
  }
  for (const sx of [-4.6, 4.6]) { // Torpfosten
    const p = new THREE.Mesh(new THREE.CylinderGeometry(0.45, 0.6, 5.5, 6), lam(0x4a4060));
    p.position.set(gx + sx, 2.75, gz); p.castShadow = true; root.add(p);
  }
  const gate = { pos: new THREE.Vector3(gx, 0, gz + 1.6), web: gateWeb, obstacles: gateObs, open: false };

  return { waypoints, gate, arenaCenter };
}

/** Beute-Truhen im Funkelwald: je Zone laut FOREST.zones[].chests, abseits des Wegs */
export function forestChestSpots(world) {
  const spots = [];
  for (const zone of FOREST.zones) {
    for (const [type, n] of Object.entries(zone.chests)) {
      for (let i = 0; i < n; i++) {
        for (let tries = 0; tries < 30; tries++) {
          const z = zone.to + 6 + Math.random() * (zone.from - zone.to - 12);
          const off = (type === 'gold' ? 9 : 5) + Math.random() * 5; // Goldtruhen etwas versteckter
          const x = forestPathX(z) + (Math.random() < 0.5 ? -off : off);
          if (world._insideDist(x, z) < 3 || world._nearReserved(x, z)) continue;
          if (world.obstacles.some((o) => Math.hypot(o.x - x, o.z - z) < o.r + 1.2)) continue;
          spots.push({ type, x, z, level: zone.level[1] + (type === 'gold' ? 1 : 0) });
          break;
        }
      }
    }
  }
  return spots;
}

/** Spinnennetz-Tor öffnen oder schließen (Hindernisse und Netz ein/aus) */
export function setGate(world, gate, open) {
  if (gate.open === open) return;
  gate.open = open;
  gate.web.visible = !open;
  if (open) world.obstacles = world.obstacles.filter((o) => !gate.obstacles.includes(o));
  else world.obstacles.push(...gate.obstacles);
}
