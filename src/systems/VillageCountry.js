import * as THREE from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import { addOutline, addMergedOutline, matLook, geoLook, mergeOrKeep, cellKey } from './Materials.js';
import { tooFar } from './DetailBudget.js';
import { Models } from './Models.js';
import { animalPart, driveAnimal } from './Animals.js';
import { scanMarks } from './VillageBuilder.js';
import { Quality } from './Quality.js';
import { buildCharacter } from '../entities/PlayerModel.js';
import { npcColors } from '../data/npcs.js';
import { ANIMALS } from '../data/animals.js';
import { VILLAGE } from '../data/areas.js';
import {
  COUNTRY_AREAS, COUNTRY_DECOR, MILL, FARM_ANIMALS, DOG, CATS, ROOF_BIRDS, DAILY, SOUNDSCAPE, EDGE_GREEN,
} from '../data/villageCountry.js';
import { DECOR } from '../data/villageLife.js';
import { tuftGeometry, flowerGeometries, windMaterial, gradientColors } from './Vegetation.js';
import { ToonMaterial } from './Materials.js';
import { PALETTE as P } from '../data/palette.js';

/**
 * Dorf Sonnental – Umgebung und Leben (Kaladronien Schritt 7):
 *  - Teile aus dorfland.glb (Windmühle, Weide, Koppel, Gärten, Obstwiese, Felder), je Gegend und Material zusammengefügt
 *  - Windmühlenflügel drehen sich
 *  - Kühe auf der Weide, Pferde in der Koppel, Gänse am Bach und auf der Obstwiese, Hofhund, Katzen, Vögel auf den Dächern
 *  - Bewohner mit Tagesablauf (Markt, Arbeit, Pausen, Gruppengespräche) und spielende Kinder
 *  - Geräusche: Marktgemurmel, Tierlaute, Glocke, Wind
 * Werte: src/data/villageCountry.js
 */
const rnd = (a, b) => a + Math.random() * (b - a);
const _v = new THREE.Vector3();

export class VillageCountry {
  constructor(game, world, life) {
    this.game = game; this.world = world; this.life = life;
    this.root = new THREE.Group();
    this.root.name = 'villageCountry';
    world.root.add(this.root);
    this.time = 0;
    this.animals = [];
    this.birds = [];
    this.cats = [];
    this.people = [];
    this._buildDecor();
    this._buildEdgeGreen();
    this._buildPeople();
    this._loadAnimals();
    this._startSounds();
  }

  // ---------------------------------------------------------------------------
  //  Unbewegtes: je Gegend und Material EIN Mesh (wenige Draw-Calls, Gegenden einzeln unsichtbar, wenn fern)
  // ---------------------------------------------------------------------------
  _buildDecor() {
    if (!Models.has('dorfland')) return;
    const groups = new Map();
    const temp = new THREE.Group();
    this.root.add(temp);
    const W = this.world;
    for (const d of COUNTRY_DECOR) {
      const obj = Models.part('dorfland', d.part);
      if (!obj) continue;
      const holder = new THREE.Group();
      holder.add(obj);
      holder.position.set(d.x, W.heightAt(d.x, d.z), d.z);
      holder.rotation.y = d.rot || 0;
      if (d.sx) holder.scale.x = d.sx;
      temp.add(holder);
      const marks = scanMarks(W, holder);
      for (const l of marks.fx_light || []) this.life.marks.light.push(l.getWorldPosition(new THREE.Vector3()));
      if (d.id === 'MILL') this._mill(holder, d);
      // je Gegend und Feld (DECOR_CELL m) zusammenfügen: Felder außerhalb des Bildes werden nicht gezeichnet
      const gk = `${d.group}|${cellKey(holder.position)}`;
      if (!groups.has(gk)) groups.set(gk, []);
      groups.get(gk).push(holder);
    }
    temp.updateMatrixWorld(true);
    for (const [, holders] of groups) {
      const byMat = new Map();
      for (const h of holders) h.traverse((o) => {
        if (!o.isMesh) return;
        let g = o.geometry.clone().applyMatrix4(o.matrixWorld);
        if (g.index) g = g.toNonIndexed();
        // gleich aussehende Material-Kopien aus Blender gemeinsam zeichnen (matLook)
        const key = `${matLook(o.material)}|${geoLook(g)}`;
        if (!byMat.has(key)) byMat.set(key, { mat: o.material, geos: [] });
        byMat.get(key).geos.push(g);
      });
      const outlined = [];
      for (const { mat, geos } of byMat.values()) for (const geo of mergeOrKeep(geos)) {
        const mesh = new THREE.Mesh(geo, mat);
        mesh.castShadow = mesh.receiveShadow = true;
        this.root.add(mesh);
        if (!/^glow|window/.test(mat.name || '') && !mat.transparent && !mat.isMeshBasicMaterial) outlined.push(mesh);
      }
      addMergedOutline(this.root, outlined, { width: 0.03 });   // eine Kontur je Gegend (statt je Material)
    }
    this.root.remove(temp);
  }

  // ---------------------------------------------------------------------------
  //  Grün an Kanten: Wegränder, Hauswände, Zäune (instanziert, 4 Draw-Calls)
  // ---------------------------------------------------------------------------
  _buildEdgeGreen() {
    const W = this.world, T = W.terrain, E = EDGE_GREEN;
    const k = Math.min(1, Quality.g.grass ?? 1);
    const tufts = [], flowers = [], bushes = [];
    const ok = (x, z, pathPad = 0.15) => W._insideDist(x, z) > 0.3 && T.pathDist(x, z) > pathPad && !T.isWet(x, z)
      && !T.inField(x, z, 0.2) && Math.hypot(x - VILLAGE.plaza.x, z - VILLAGE.plaza.z) > VILLAGE.plaza.r + 0.6;
    // Kante von a nach b: Dinge links/rechts mit Abstand off, Streuung spread
    const edge = (ax, az, bx, bz, cfg, off, sides, pad) => {
      const len = Math.hypot(bx - ax, bz - az);
      if (len < 0.3) return;
      const nx = -(bz - az) / len, nz = (bx - ax) / len;
      const put = (arr, rate) => {
        const n = Math.round(len * rate * k);
        for (let i = 0; i < n; i++) {
          const t = Math.random(), s = sides[Math.floor(Math.random() * sides.length)];
          const o = (off + Math.random() * cfg.spread) * s;
          const x = ax + (bx - ax) * t + nx * o, z = az + (bz - az) * t + nz * o;
          if (cfg.skip && cfg.skip(x, z)) continue;
          if (ok(x, z, pad)) arr.push([x, z]);
        }
      };
      put(tufts, cfg.tufts); if (cfg.flowers) put(flowers, cfg.flowers); if (cfg.bushes) put(bushes, cfg.bushes);
    };
    // Wegränder
    for (const s of T.segments || []) edge(s.a.x, s.a.z, s.b.x, s.b.z, E.path, s.w + E.path.offset, [-1, 1], 0.05);
    // Hauswände (Grundriss aus der Bounding-Box, Tür-Seite mit Lücke)
    const box = new THREE.Box3();
    for (const b of this.life.village.buildings) {
      const obj = b.object;
      if (!obj) continue;
      box.setFromObject(obj);
      if (!isFinite(box.min.x) || box.max.x - box.min.x > 20) continue;
      const x0 = box.min.x + 0.35, x1 = box.max.x - 0.35, z0 = box.min.z + 0.35, z1 = box.max.z - 0.35;
      const door = (b.marks?.door_spot || [])[0]?.getWorldPosition(new THREE.Vector3());
      const cfg = { ...E.wall, skip: door ? (x, z) => Math.hypot(x - door.x, z - door.z) < E.wall.doorGap : null };
      for (const [ax, az, bx, bz] of [[x0, z0, x1, z0], [x1, z0, x1, z1], [x1, z1, x0, z1], [x0, z1, x0, z0]]) {
        // Außenseite: links vom Umlauf (Umlauf im Uhrzeigersinn von oben gesehen)
        edge(ax, az, bx, bz, cfg, E.wall.offset - 0.5, [-1], 0.3);
      }
    }
    // Zäune (Weide, Koppel, Dorf-Feld)
    const fences = [...COUNTRY_DECOR.filter((d) => /fence|gate/.test(d.part)).map((d) => ({ ...d, half: 1.5 * (d.sx || 1) })),
      ...DECOR.filter((d) => d.part === 'fence').map((d) => ({ ...d, half: 1.0 }))];
    for (const f of fences) {
      const c = Math.cos(f.rot || 0), s = Math.sin(f.rot || 0);
      edge(f.x - c * f.half, f.z + s * f.half, f.x + c * f.half, f.z - s * f.half, E.fence, 0, [-1, 1], 0.2);
    }
    this._edgeMeshes(tufts, flowers, bushes);
  }

  _edgeMeshes(tufts, flowers, bushes) {
    const W = this.world, m = new THREE.Matrix4(), q = new THREE.Quaternion(), e = new THREE.Euler(), p = new THREE.Vector3(), s = new THREE.Vector3(), c = new THREE.Color();
    const place = (mesh, i, x, z, sc, sy = sc, ry = Math.random() * 6) => {
      mesh.setMatrixAt(i, m.compose(p.set(x, W.heightAt(x, z) - 0.02, z), q.setFromEuler(e.set((Math.random() - 0.5) * 0.15, ry, 0)), s.set(sc, sy, sc)));
    };
    const tints = [P.grass, P.grassLight, 0x7a944a, 0x8a9a56, 0x6a8442];
    const tm = new THREE.InstancedMesh(tuftGeometry(), windMaterial({ vertexColors: true }, 0.14), Math.max(1, tufts.length));
    tufts.forEach(([x, z], i) => { place(tm, i, x, z, 0.9 + Math.random() * 0.9, 1.0 + Math.random() * 1.1); tm.setColorAt(i, c.setHex(tints[i % tints.length])); });
    tm.count = tufts.length;
    const g = flowerGeometries();
    const fm = [g.stems, g.heads, g.centre].map((geo, j) => new THREE.InstancedMesh(geo, windMaterial(j === 0 ? { vertexColors: true } : { color: j === 1 ? 0xffffff : P.gold }, 0.2), Math.max(1, flowers.length)));
    flowers.forEach(([x, z], i) => {
      const sc = 0.8 + Math.random() * 0.5, ry = Math.random() * 6;
      for (const mm of fm) place(mm, i, x, z, sc, sc, ry);
      fm[1].setColorAt(i, c.setHex(EDGE_GREEN.flowerColors[Math.floor(i / 3) % EDGE_GREEN.flowerColors.length]));
    });
    for (const mm of fm) mm.count = flowers.length;
    const parts = [[0, 0.3, 0, 0.42], [0.32, 0.22, 0.08, 0.32], [-0.3, 0.22, -0.05, 0.34]].map(([x, y, z, r]) => {
      const gg = new THREE.IcosahedronGeometry(r, 1); gg.scale(1, 0.85, 1); gg.translate(x, y, z); return gg;
    });
    const bm = new THREE.InstancedMesh(gradientColors(mergeGeometries(parts), 0x6f8670, 0xffffff, 0.7), new ToonMaterial({ vertexColors: true, flatShading: true }), Math.max(1, bushes.length));
    const bc = [P.leaf, P.grassDark, P.grass, 0x63804a];
    bushes.forEach(([x, z], i) => { place(bm, i, x, z, 0.7 + Math.random() * 0.5); bm.setColorAt(i, c.setHex(bc[i % bc.length])); });
    bm.count = bushes.length;
    bm.castShadow = true;
    tm.receiveShadow = true;
    for (const mesh of [tm, ...fm, bm]) { mesh.userData.edgeGreen = true; this.root.add(mesh); }
  }

  /** Flügelkreuz an die Nabe der Mühle setzen (dreht sich in update) */
  _mill(holder, d) {
    holder.updateMatrixWorld(true);
    let hub = null;
    holder.traverse((o) => { if (!hub && /^sails_hub/.test(o.name)) hub = o; });
    const sails = Models.part('dorfland', 'windmill_sails');
    if (!hub || !sails) return;
    const g = new THREE.Group();
    g.position.copy(hub.getWorldPosition(new THREE.Vector3()));
    g.rotation.y = d.rot || 0;
    const spin = new THREE.Group();
    spin.rotation.x = -0.12;           // Welle leicht nach oben geneigt (wie im Modell)
    spin.add(sails);
    g.add(spin);
    sails.traverse((o) => { if (o.isMesh) o.castShadow = true; });
    addOutline(sails, { width: 0.03 });
    this.root.add(g);
    this.sails = sails;
  }

  // ---------------------------------------------------------------------------
  //  Tiere (organische Modelle, lazy geladen)
  // ---------------------------------------------------------------------------
  _rect(a) { return Array.isArray(a) ? a : COUNTRY_AREAS[a]; }

  _loadAnimals() {
    const need = new Set(['tier_hund', 'tier_katze', 'tier_vogel', ...FARM_ANIMALS.map((f) => ANIMALS[f.species].model)]);
    const lvl = Quality.g;
    Promise.all([...need].map((k) => Models.load(k).catch(() => null))).then(() => {
      if (this.disposed) return;
      const k = Math.max(0.4, Math.min(1, (lvl.animals ?? 1)));
      for (const F of FARM_ANIMALS) {
        const R = this._rect(F.area);
        const n = Math.max(1, Math.round(F.count * k));
        for (let i = 0; i < n; i++) {
          const a = animalPart(this.root, F.species);
          if (!a) continue;
          const x = rnd(R[0] + 1, R[2] - 1), z = rnd(R[1] + 1, R[3] - 1);
          a.o.position.set(x, this.world.heightAt(x, z), z);
          a.o.rotation.y = rnd(0, 6.28);
          this.animals.push({ a, F, R, i, target: null, wait: rnd(0, 6), speed: 0, yaw: a.o.rotation.y, call: rnd(...F.every), lead: null });
        }
      }
      // Gänse laufen im Gänsemarsch hinter der ersten her
      for (const A of this.animals) if (A.F.flock && A.i > 0) A.lead = this.animals.find((B) => B.F === A.F && B.i === A.i - 1);
      this._buildDog();
      this._buildCats();
      this._buildRoofBirds();
    });
  }

  _buildDog() {
    const a = animalPart(this.root, 'hund');
    if (!a) return;
    const h = DOG.home;
    a.o.position.set(h.x, this.world.heightAt(h.x, h.z), h.z);
    a.o.rotation.y = DOG.rot;
    this.dog = { a, state: 'lie', yaw: DOG.rot, barked: 0, t: 0 };
  }

  _buildCats() {
    for (const C of CATS) {
      const a = animalPart(this.root, 'katze');
      if (!a) continue;
      a.o.position.set(C.x, this.world.heightAt(C.x, C.z) + C.y, C.z);
      a.o.rotation.y = C.rot;
      this.cats.push({ a, C, purr: 0 });
    }
  }

  /** Vögel auf den Dachfirsten der Häuser im Dorfkern */
  _buildRoofBirds() {
    const n = Math.round(ROOF_BIRDS.perHouse * Math.min(1, Quality.g.animals ?? 1));
    const box = new THREE.Box3();
    for (const b of this.life.village.buildings) {
      const obj = b.object || b.group || b.mesh;
      if (!obj) continue;
      box.setFromObject(obj);
      if (!isFinite(box.max.y)) continue;
      const cx = (box.min.x + box.max.x) / 2, cz = (box.min.z + box.max.z) / 2;
      const alongX = box.max.x - box.min.x > box.max.z - box.min.z;
      const L = (alongX ? box.max.x - box.min.x : box.max.z - box.min.z) * 0.32;
      for (let i = 0; i < n; i++) {
        const a = animalPart(this.root, 'vogel');
        if (!a) continue;
        const u = rnd(-L, L);
        const home = new THREE.Vector3(cx + (alongX ? u : 0), box.max.y - 0.12, cz + (alongX ? 0 : u));
        // Kamin/Turm überragen den First: knapp unter die höchste Stelle
        home.y = this._ridgeY(obj, home, box.max.y);
        a.o.position.copy(home);
        a.o.rotation.y = alongX ? (Math.random() < 0.5 ? 0 : Math.PI) : (Math.random() < 0.5 ? Math.PI / 2 : -Math.PI / 2);
        this.birds.push({ a, home, state: 'sit', t: 0, back: 0, vel: new THREE.Vector3(), yaw: a.o.rotation.y });
      }
    }
  }

  /** Höhe des Dachs an der Stelle (Strahl von oben) – sonst Oberkante minus etwas */
  _ridgeY(obj, p, top) {
    const ray = new THREE.Raycaster(new THREE.Vector3(p.x, top + 2, p.z), new THREE.Vector3(0, -1, 0), 0, 20);
    const hit = ray.intersectObject(obj, true)[0];
    return hit ? hit.point.y - 0.02 : top - 0.3;
  }

  // ---------------------------------------------------------------------------
  //  Bewohner mit Tagesablauf + Kinder
  // ---------------------------------------------------------------------------
  _buildPeople() {
    const lvl = Quality.g;
    const keep = (lvl.npcs ?? 1) < 0.6 ? DAILY.filter((d, i) => i % 2 === 0) : DAILY;
    for (const def of keep) {
      const parts = buildCharacter({ hat: null, weapon: null, shield: false }, npcColors(def.id), {}, { npc: def.id });
      parts.ring.visible = false;
      const start = def.play ? { x: def.play.x + def.play.radius, z: def.play.z } : def.plan[0].at;
      parts.group.position.set(start.x, this.world.heightAt(start.x, start.z), start.z);
      this.root.add(parts.group);
      this.people.push({ def, parts, pos: parts.group.position, step: 0, wait: def.plan ? def.plan[0].for * Math.random() : 0,
        at: !!def.plan, yaw: 0, t: rnd(0, 10), ang: def.play?.phase || 0, pause: 0, gesture: rnd(2, 6), waved: 0, wave: 0 });
    }
  }

  // ---------------------------------------------------------------------------
  //  Geräusche
  // ---------------------------------------------------------------------------
  _startSounds() {
    const A = this.game.audio;
    this.wind = A?.loopNoise?.({ type: 'lowpass', freq: 520, q: 0.5, gain: 0 }) || null;
    this.chatterT = 1;
    this.bellT = SOUNDSCAPE.bell.every * 0.4;
    this.gustT = rnd(...SOUNDSCAPE.wind.gust);
  }

  dispose() {
    this.disposed = true;
    this.wind?.stop();
    for (const p of this.people) p.parts.group.parent?.remove(p.parts.group);
  }

  // ===========================================================================
  update(dt, t, pp) {
    this.time += dt;
    if (this.sails) this.sails.rotation.z += MILL.spin * dt;
    this._updateAnimals(dt, pp);
    this._updateDog(dt, pp);
    this._updateCats(dt, pp);
    this._updateBirds(dt, pp);
    this._updatePeople(dt, pp);
    this._updateSounds(dt, pp);
  }

  _sound(name, x, z, pp, hear) {
    const d = Math.hypot(pp.x - x, pp.z - z);
    if (d < hear) this.game.audio?.play(name, Math.max(0.05, 1 - d / hear) * 0.8);
  }

  _updateAnimals(dt, pp) {
    for (const A of this.animals) {
      const o = A.a.o, F = A.F, R = A.R;
      const dP = Math.hypot(pp.x - o.position.x, pp.z - o.position.z);
      let speed = 0;
      if (F.flee && dP < F.flee) {
        // ausweichen: vom Spieler weg (innerhalb der Fläche)
        _v.set(o.position.x - pp.x, 0, o.position.z - pp.z).normalize();
        A.target = { x: clamp(o.position.x + _v.x * 3, R[0] + 0.5, R[2] - 0.5), z: clamp(o.position.z + _v.z * 3, R[1] + 0.5, R[3] - 0.5) };
        A.wait = 0;
        if (!A.scared) { A.scared = true; if (F.sound === 'honk') this._sound('honk', o.position.x, o.position.z, pp, F.hear); }
      } else A.scared = false;
      if (A.lead && !A.scared) {
        // Gänsemarsch: der Vorderen in kurzem Abstand folgen
        const L = A.lead.a.o.position;
        const d = Math.hypot(L.x - o.position.x, L.z - o.position.z);
        A.target = d > 0.9 ? { x: L.x, z: L.z } : null;
      } else if (!A.target) {
        A.wait -= dt;
        if (A.wait <= 0) {
          A.target = { x: rnd(R[0] + 1, R[2] - 1), z: rnd(R[1] + 1, R[3] - 1) };
          if (Math.hypot(A.target.x - o.position.x, A.target.z - o.position.z) > 6) {   // nicht zu weit auf einmal
            A.target.x = o.position.x + (A.target.x - o.position.x) * 0.4; A.target.z = o.position.z + (A.target.z - o.position.z) * 0.4;
          }
        }
      }
      if (A.target) {
        _v.set(A.target.x - o.position.x, 0, A.target.z - o.position.z);
        const d = _v.length();
        if (d < 0.25) { A.target = null; A.wait = rnd(4, 12); }
        else {
          speed = (A.scared ? F.speed * 2.6 : F.speed) * (A.lead ? Math.min(1.6, d) : 1);
          _v.normalize();
          const want = Math.atan2(_v.x, _v.z);
          A.yaw = lerpAngle(A.yaw, want, Math.min(1, dt * 3));
          // erst drehen, dann gehen
          const facing = Math.cos(A.yaw - want);
          if (facing > 0.6) {
            o.position.x += Math.sin(A.yaw) * speed * dt;
            o.position.z += Math.cos(A.yaw) * speed * dt;
          } else speed = 0.1;
          o.position.y = this.world.heightAt(o.position.x, o.position.z);
          o.rotation.y = A.yaw;
        }
      }
      // weit weg (niedrige Grafikstufen): nicht zeichnen, nicht animieren
      const far = tooFar(dP);
      o.visible = !far;
      if (!far) driveAnimal(A.a, dt, null, speed);
      A.call -= dt;
      if (A.call <= 0) {
        A.call = rnd(...F.every) * (F.flock ? 2 : 1);
        this._sound(F.extra && Math.random() < 0.4 ? F.extra : F.sound, o.position.x, o.position.z, pp, F.hear);
      }
    }
  }

  _updateDog(dt, pp) {
    const D = this.dog;
    if (!D) return;
    const o = D.a.o, h = DOG.home;
    const dP = Math.hypot(pp.x - o.position.x, pp.z - o.position.z);
    const dHome = Math.hypot(pp.x - h.x, pp.z - h.z);
    D.barked -= dt;
    let state = null, speed = 0;
    let target = null;
    if (dHome < DOG.follow) {
      // Figur ist nah am Hof: aufstehen, hinlaufen, freundlich neben ihr bleiben
      if (D.state === 'lie' && D.barked <= 0) { this._sound(DOG.bark, o.position.x, o.position.z, pp, 20); D.barked = 25; }
      D.state = 'follow';
      if (dP > 2.2) target = { x: pp.x, z: pp.z };
    } else if (D.state === 'follow' && dHome < DOG.stay && dP < DOG.stay) {
      if (dP > 2.6) target = { x: pp.x, z: pp.z };
    } else {
      // zurück an den Hof und hinlegen
      const dh = Math.hypot(h.x - o.position.x, h.z - o.position.z);
      if (dh > 0.4) { target = h; D.state = 'home'; } else { D.state = 'lie'; D.yaw = lerpAngle(D.yaw, DOG.rot, dt * 2); state = 'lie'; }
    }
    if (target) {
      _v.set(target.x - o.position.x, 0, target.z - o.position.z);
      const d = _v.length();
      speed = Math.min(3.2, 0.9 + d * 0.6);
      _v.normalize();
      D.yaw = lerpAngle(D.yaw, Math.atan2(_v.x, _v.z), Math.min(1, dt * 5));
      o.position.x += Math.sin(D.yaw) * speed * dt;
      o.position.z += Math.cos(D.yaw) * speed * dt;
      o.position.y = this.world.heightAt(o.position.x, o.position.z);
    } else if (D.state === 'follow') {
      D.yaw = lerpAngle(D.yaw, Math.atan2(pp.x - o.position.x, pp.z - o.position.z), Math.min(1, dt * 4));
      state = 'sit';
    }
    o.rotation.y = D.yaw;
    driveAnimal(D.a, dt, state, speed);
  }

  _updateCats(dt, pp) {
    for (const c of this.cats) {
      const o = c.a.o;
      const d = Math.hypot(pp.x - o.position.x, pp.z - o.position.z);
      c.purr -= dt;
      if (d < 1.8 && c.purr <= 0) { this.game.audio?.play('purr', 0.6); c.purr = 6; }
      driveAnimal(c.a, dt, c.C.pose, 0);
    }
  }

  _updateBirds(dt, pp) {
    for (const B of this.birds) {
      const o = B.a.o;
      B.t += dt;
      if (B.state === 'sit') {
        const d = Math.hypot(pp.x - B.home.x, pp.z - B.home.z);
        if (d < ROOF_BIRDS.flee) {
          B.state = 'fly'; B.t = 0;
          const a = Math.atan2(B.home.x - pp.x, B.home.z - pp.z) + rnd(-0.6, 0.6);
          B.vel.set(Math.sin(a) * 4, 2.2, Math.cos(a) * 4);
          B.yaw = a;
          this.game.audio?.play('flutter', 0.4);
        }
        const far = B.state === 'sit' && tooFar(d);
        o.visible = !far;
        if (!far) driveAnimal(B.a, dt, null, 0);
      } else if (B.state === 'fly') {
        o.position.addScaledVector(B.vel, dt);
        B.vel.y += dt * 0.6;
        o.rotation.y = B.yaw;
        driveAnimal(B.a, dt, 'fly', 4);
        if (B.t > 3.5) { B.state = 'away'; o.visible = false; B.back = rnd(...ROOF_BIRDS.back); }
      } else if (B.state === 'away') {
        B.back -= dt;
        const d = Math.hypot(pp.x - B.home.x, pp.z - B.home.z);
        if (B.back <= 0 && d > ROOF_BIRDS.flee * 1.6) {
          // aus der Ferne zurückgleiten
          B.state = 'return'; B.t = 0; o.visible = true;
          const a = rnd(0, 6.28);
          B.from = new THREE.Vector3(B.home.x + Math.sin(a) * 10, B.home.y + 5, B.home.z + Math.cos(a) * 10);
          o.position.copy(B.from);
        }
      } else if (B.state === 'return') {
        const k = Math.min(1, B.t / 2.5), e = 1 - (1 - k) * (1 - k);
        o.position.lerpVectors(B.from, B.home, e);
        o.rotation.y = Math.atan2(B.home.x - B.from.x, B.home.z - B.from.z);
        driveAnimal(B.a, dt, k < 0.85 ? 'glide' : 'flap', 3);
        if (k >= 1) { B.state = 'sit'; o.position.copy(B.home); }
      }
    }
  }

  _updatePeople(dt, pp) {
    // Gruppenmitten (wer gerade an einer Gesprächs-Station steht)
    const groups = {};
    for (const p of this.people) {
      const st = p.def.plan?.[p.step];
      if (p.at && st?.group) (groups[st.group] ||= []).push(p.pos);
    }
    for (const p of this.people) {
      p.t += dt;
      const P = p.parts, def = p.def;
      const dPlayer = Math.hypot(pp.x - p.pos.x, pp.z - p.pos.z);
      p.waved -= dt;
      let anim = 'idle', moving = false, speed = def.speed || 1.3;
      if (dPlayer < 3.2 && p.waved <= 0 && p.wave <= 0 && !def.play) { p.wave = 1.8; p.waved = 14; }
      if (p.wave > 0) {
        p.wave -= dt; anim = 'wave';
        p.yaw = lerpAngle(p.yaw, Math.atan2(pp.x - p.pos.x, pp.z - p.pos.z), Math.min(1, dt * 6));
      } else if (def.play) {
        // Fangen spielen: im Kreis rennen, mal schneller, mal kurz verschnaufen
        const pl = def.play;
        if (p.pause > 0) { p.pause -= dt; anim = 'idle'; }
        else {
          if (Math.random() < dt * 0.06) p.pause = rnd(1, 2.5);
          p.ang += (pl.speed / pl.radius) * dt * (0.85 + Math.sin(p.t * 0.7) * 0.25);
          const r = pl.radius * (1 + Math.sin(p.ang * 2.3) * 0.25);
          const x = pl.x + Math.cos(p.ang) * r, z = pl.z + Math.sin(p.ang) * r;
          const yaw = Math.atan2(x - p.pos.x, z - p.pos.z);
          if (dPlayer > 1.0) {
            p.pos.x = x; p.pos.z = z;
            p.yaw = lerpAngle(p.yaw, yaw, Math.min(1, dt * 8));
            moving = true; speed = pl.speed; anim = 'walk';
          }
        }
      } else if (p.at) {
        // an einer Station: reden (zur Gruppenmitte schauen, gestikulieren), arbeiten, einkaufen
        const st = def.plan[p.step];
        p.wait -= dt;
        let face = st.face;
        if (st.group && groups[st.group]?.length > 1) {
          const g = groups[st.group];
          const cx = g.reduce((s, v) => s + v.x, 0) / g.length, cz = g.reduce((s, v) => s + v.z, 0) / g.length;
          face = { x: cx, z: cz };
        }
        if (face) p.yaw = lerpAngle(p.yaw, typeof face === 'number' ? face : Math.atan2(face.x - p.pos.x, face.z - p.pos.z), Math.min(1, dt * 3));
        if (st.do === 'work') anim = 'work';
        else if (st.do === 'talk') {
          p.gesture -= dt;
          if (p.gesture < 0) { anim = 'wave'; if (p.gesture < -1.2) p.gesture = rnd(3, 7); }
        }
        if (p.wait <= 0) { p.step = (p.step + 1) % def.plan.length; p.at = false; }
      } else {
        // zur nächsten Station gehen
        const st = def.plan[p.step];
        _v.set(st.at.x - p.pos.x, 0, st.at.z - p.pos.z);
        const d = _v.length();
        if (d < 0.2) { p.at = true; p.wait = st.for; }
        else if (dPlayer > 1.3) {
          _v.normalize();
          p.pos.addScaledVector(_v, speed * dt);
          p.yaw = lerpAngle(p.yaw, Math.atan2(_v.x, _v.z), Math.min(1, dt * 6));
          moving = true; anim = 'walk';
        }
      }
      p.pos.y = this.world.heightAt(p.pos.x, p.pos.z);
      P.group.rotation.y = p.yaw;
      P.group.visible = !tooFar(dPlayer);
      if (P.anim && P.group.visible) {
        P.anim.play(anim);
        if (P.anim.current) P.anim.current.timeScale = moving ? speed / 1.4 : 1;
        P.anim.update(dt);
      }
    }
  }

  _updateSounds(dt, pp) {
    const S = SOUNDSCAPE;
    // Marktgemurmel: nahe den Ständen, umso dichter, je näher
    this.chatterT -= dt;
    const dm = Math.hypot(pp.x - S.market.x, pp.z - S.market.z);
    if (this.chatterT <= 0) {
      this.chatterT = rnd(...S.market.every);
      if (dm < S.market.hear) this.game.audio?.play('chatter', Math.max(0.15, 1 - dm / S.market.hear));
    }
    // Glocke: drei Schläge
    this.bellT -= dt;
    if (this.bellT <= 0) {
      this.bellT = S.bell.every;
      const db = Math.hypot(pp.x - S.bell.x, pp.z - S.bell.z);
      if (db < S.bell.hear) for (let i = 0; i < 3; i++) setTimeout(() => !this.disposed && this.game.audio?.play('bell', Math.max(0.2, 1 - db / S.bell.hear)), i * 1400);
    }
    // Wind: leises Rauschen, ab und zu eine Böe
    this.wind?.setGain(this.game.interior ? 0 : S.wind.gain);
    this.gustT -= dt;
    if (this.gustT <= 0) { this.gustT = rnd(...S.wind.gust); this.game.audio?.play('gust', 0.5); }
  }
}

function clamp(v, a, b) { return Math.max(a, Math.min(b, v)); }
function lerpAngle(a, b, k) {
  let d = b - a;
  while (d > Math.PI) d -= Math.PI * 2;
  while (d < -Math.PI) d += Math.PI * 2;
  return a + d * k;
}
