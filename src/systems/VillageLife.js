import * as THREE from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import { ToonMaterial, toon, addOutline, addMergedOutline, matLook, geoLook, mergeOrKeep, cellKey } from './Materials.js';
import { tooFar } from './DetailBudget.js';
import { Models } from './Models.js';
import { animalPart, driveAnimal } from './Animals.js';
import { scanMarks } from './VillageBuilder.js';
import { waterMaterial } from './Terrain.js';
import { glowTexture } from './World.js';
import { buildCharacter, attachTool } from '../entities/PlayerModel.js';
import { PALETTE as P } from '../data/palette.js';
import { DECOR, BUNTING, BUNTING_COLORS, LAUNDRY, VILLAGERS, ANIMALS, FOUNTAIN_FX, SELLER_CALL } from '../data/villageLife.js';
import { Quality } from './Quality.js';
import { Settings } from './Settings.js';
import { BergWeather } from './BergWeather.js';
import { VillageCountry } from './VillageCountry.js';
import { COUNTRY_AREAS, MEADOW_BUTTERFLIES } from '../data/villageCountry.js';

/**
 * Leben im Dorf: Deko (aus props.glb), Wimpelketten, Wäscheleine, Kaminrauch, Funken an der
 * Schmiede, Dampf am Hexenkessel, Wasserspiel am Brunnen, Pollen, Schmetterlinge, Vögel,
 * Hühner, eine Katze, herumlaufende Bewohner und Umgebungsgeräusche.
 *
 * Alles Unbewegte wird pro Material zu EINEM Mesh zusammengefügt (wenige Draw-Calls),
 * alles Bewegte nutzt InstancedMesh.
 */
const _m = new THREE.Matrix4(), _q = new THREE.Quaternion(), _e = new THREE.Euler();
const _p = new THREE.Vector3(), _s = new THREE.Vector3(), _v = new THREE.Vector3();
const rnd = (a, b) => a + Math.random() * (b - a);
/** Kaminrauch im goldenen Licht (Dorf Sonnental): warm angestrahlt statt kühl-lila */
const SMOKE_TINTS = [0xfbe9cf, 0xf2dcc0, 0xe6d6c8, 0xfff2dc];

export class VillageLife {
  constructor(game, world, village) {
    this.game = game;
    this.world = world;
    this.village = village;
    this.root = new THREE.Group();
    this.root.name = 'villageLife';
    world.root.add(this.root);
    this.level = Quality.g;   // Grafikstufe (src/data/graphics.js)
    this.marks = { smoke: [], steam: [], sparks: [], forge: [], light: [] };
    this.time = 0;

    this._collectBuildingMarks();
    // Wohin Schmied und Hexe beim Arbeiten schauen
    for (const n of village.npcs) {
      if (n.id === 'apprentice' && this.marks.sparks[0]) n.workTarget = this.marks.sparks[0];
      if (n.id === 'witch' && this.marks.steam[0]) n.workTarget = this.marks.steam[0];
    }
    this._buildDecor();
    this.smoke = new PuffSystem(this.root, 260);
    this._buildFountain();
    this._buildButterflies();
    this._buildBirds();
    this._buildChickens();
    this._buildCat();
    this._loadAnimals();
    this._buildPollen();
    this._buildLeaves();
    this._buildVillagers();
    this.country = new VillageCountry(game, world, this);   // Umgebung, Hof- und Weidetiere, Tagesabläufe, Geräusche
    this._buildLights();
    this._startAmbience();
    this.berg = new BergWeather(game, world, game.settlement?.bergFires || []);   // Bergviertel: Schnee, Atem, Feuerschale
  }

  // ---------------------------------------------------------------------------
  //  Markierungen aus den Gebäuden
  // ---------------------------------------------------------------------------
  _collectBuildingMarks() {
    const add = (list, objs) => { for (const o of objs || []) list.push(o.getWorldPosition(new THREE.Vector3())); };
    for (const b of this.village.buildings) {
      add(this.marks.smoke, b.marks.fx_smoke);
      add(this.marks.steam, b.marks.fx_steam);
      add(this.marks.sparks, b.marks.fx_sparks);
      add(this.marks.forge, b.marks.fx_forge);
      add(this.marks.light, b.marks.fx_light);
    }
    const fm = this.village.fountainMarks || {};
    this.fountainTop = fm.fx_water?.[0]?.getWorldPosition(new THREE.Vector3()) || new THREE.Vector3(0, 2.6, 0);
    this.fountainPool = fm.fx_pool?.[0]?.getWorldPosition(new THREE.Vector3()) || new THREE.Vector3(0, 0.6, 0);
    // Wasserspeier an der Säule: Position + Richtung nach außen
    this.fountainSpouts = (fm.fx_spout || []).map((n) => {
      const p = n.getWorldPosition(new THREE.Vector3());
      const d = new THREE.Vector3(p.x - this.fountainPool.x, 0, p.z - this.fountainPool.z).normalize();
      return { p, d };
    });
  }

  // ---------------------------------------------------------------------------
  //  Deko: Teile aus props.glb aufstellen, dann pro Material zusammenfügen
  // ---------------------------------------------------------------------------
  _buildDecor() {
    if (!Models.has('props')) return;
    const posts = {};
    const temp = new THREE.Group();
    this.root.add(temp);
    for (const d of DECOR) {
      const obj = Models.part('props', d.part);
      if (!obj) continue;
      const holder = new THREE.Group();
      holder.add(obj);
      holder.position.set(d.x, this.world.heightAt(d.x, d.z), d.z);
      holder.rotation.y = d.rot === 'center' ? Math.atan2(-d.x, -d.z) : d.rot;
      temp.add(holder);
      const marks = scanMarks(this.world, holder);
      if (d.id) posts[d.id] = marks;
      for (const l of marks.fx_light || []) this.marks.light.push(l.getWorldPosition(new THREE.Vector3()));
    }
    // Zusammenfügen: alle Meshes gleichen Materials -> ein Mesh, aber je Feld (DECOR_CELL m): so fallen Felder
    // außerhalb des Bildes beim Zeichnen weg (über das ganze Dorf zusammengefügt liefen immer alle Dreiecke durch)
    temp.updateMatrixWorld(true);
    const cells = new Map();
    for (const holder of temp.children) {
      const ck = cellKey(holder.position);
      if (!cells.has(ck)) cells.set(ck, new Map());
      const byMat = cells.get(ck);
      holder.traverse((o) => {
        if (!o.isMesh) return;
        let g = o.geometry.clone().applyMatrix4(o.matrixWorld);
        if (g.index) g = g.toNonIndexed();
        // gleich aussehende Material-Kopien aus Blender (woodDark, woodDark.001 …) gemeinsam zeichnen
        const key = `${matLook(o.material)}|${geoLook(g)}`;
        if (!byMat.has(key)) byMat.set(key, { mat: o.material, geos: [] });
        byMat.get(key).geos.push(g);
      });
    }
    this.root.remove(temp);
    for (const byMat of cells.values()) {
      const outlined = [];
      for (const { mat, geos } of byMat.values()) for (const geo of mergeOrKeep(geos)) {
        const mesh = new THREE.Mesh(geo, mat);
        mesh.castShadow = mesh.receiveShadow = true;
        this.root.add(mesh);
        if (!/^glow/.test(mat.name || '') && !mat.transparent && !mat.isMeshBasicMaterial) outlined.push(mesh);
      }
      addMergedOutline(this.root, outlined, { width: 0.03 });   // eine Kontur je Feld (statt je Material)
    }
    // Wimpelketten + Wäscheleine
    const at = (id, key) => posts[id]?.[key]?.[0]?.getWorldPosition(new THREE.Vector3());
    this.flags = [];
    this.buntingParts = [];   // Seile + Wimpel: in der Charaktererstellung ausgeblendet (setBuntingVisible)
    for (const [a, b] of BUNTING) {
      const p0 = at(a, 'bunting'), p1 = at(b, 'bunting');
      if (p0 && p1) this.buntingParts.push(this._rope(p0, p1, 0.7, (pt, i, n) => i > 0 && i < n && this.flags.push({ pt, color: BUNTING_COLORS[this.flags.length % BUNTING_COLORS.length] }), 0.55));
    }
    this._buildFlags();
    if (this.flagMesh) this.buntingParts.push(this.flagMesh);
    const l0 = at(LAUNDRY.from, 'rope'), l1 = at(LAUNDRY.to, 'rope');
    this.clothes = [];
    if (l0 && l1) this._rope(l0, l1, 0.35, (pt, i, n) => i > 0 && i < n && i % 2 === 0 && this.clothes.push({ pt }), 0.45);
    this._buildClothes();
  }

  /** Durchhängendes Seil von a nach b; ruft each(punkt, i, n) für Punkte im Abstand `step` */
  _rope(a, b, sag, each, step = 0.5) {
    const len = a.distanceTo(b), n = Math.max(2, Math.round(len / step));
    const pts = [];
    for (let i = 0; i <= n; i++) {
      const t = i / n;
      const pt = a.clone().lerp(b, t);
      pt.y -= Math.sin(t * Math.PI) * sag;
      pts.push(pt);
      each?.(pt, i, n);
    }
    const tube = new THREE.Mesh(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts), n * 2, 0.02, 4), toon(P.woodDark));
    this.root.add(tube);
    return tube;
  }

  /** Wimpelketten am Dorfplatz zeigen/verbergen (Charaktererstellung: freier Blick auf die Figur) */
  setBuntingVisible(v) {
    for (const o of this.buntingParts || []) o.visible = v;
  }

  _buildFlags() {
    if (!this.flags.length) return;
    const geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.Float32BufferAttribute([-0.17, 0, 0, 0.17, 0, 0, 0, -0.38, 0], 3));
    geo.computeVertexNormals();
    const mat = new ToonMaterial({ color: 0xffffff, side: THREE.DoubleSide });
    this.flagMesh = new THREE.InstancedMesh(geo, mat, this.flags.length);
    const c = new THREE.Color();
    this.flags.forEach((f, i) => { this.flagMesh.setColorAt(i, c.setHex(f.color)); f.phase = Math.random() * 6; });
    this.flagMesh.castShadow = true;
    this.root.add(this.flagMesh);
  }

  _buildClothes() {
    if (!this.clothes.length) return;
    const geo = new THREE.BoxGeometry(0.5, 0.6, 0.03);
    geo.translate(0, -0.3, 0);
    this.clothMesh = new THREE.InstancedMesh(geo, new ToonMaterial({ color: 0xffffff }), this.clothes.length);
    const c = new THREE.Color();
    this.clothes.forEach((f, i) => {
      this.clothMesh.setColorAt(i, c.setHex(LAUNDRY.clothes[i % LAUNDRY.clothes.length]));
      f.phase = Math.random() * 6; f.w = rnd(0.35, 0.6); f.h = rnd(0.45, 0.8);
    });
    this.clothMesh.castShadow = true;
    this.root.add(this.clothMesh);
  }

  // ---------------------------------------------------------------------------
  //  Brunnen: bewegtes Wasser + Wasserstrahlen
  // ---------------------------------------------------------------------------
  _buildFountain() {
    if (!Models.has('fountain')) return;
    const p = this.fountainPool;
    this.fountainMats = [waterMaterial(true), waterMaterial(true)];
    const pool = new THREE.Mesh(new THREE.CircleGeometry(1.98, 32), this.fountainMats[0]);
    pool.rotation.x = -Math.PI / 2;
    pool.position.set(p.x, p.y + 0.02, p.z);
    const bowl = new THREE.Mesh(new THREE.CircleGeometry(0.93, 24), this.fountainMats[1]);
    bowl.rotation.x = -Math.PI / 2;
    bowl.position.set(p.x, 1.94, p.z);
    this.root.add(pool, bowl);
    this._dropTimer = 0;
  }

  // ---------------------------------------------------------------------------
  //  Schmetterlinge (2 InstancedMeshes: linke + rechte Flügel)
  // ---------------------------------------------------------------------------
  _buildButterflies() {
    const base = Quality.count(ANIMALS.butterflies, 'animals');
    const n = base + Quality.count(MEADOW_BUTTERFLIES.count, 'animals');
    const wing = new THREE.BufferGeometry();
    wing.setAttribute('position', new THREE.Float32BufferAttribute([0, 0, 0.05, 0.16, 0, 0.12, 0.13, 0, -0.06, 0, 0, -0.04, 0, 0, 0.05, 0.13, 0, -0.06], 3));
    wing.computeVertexNormals();
    const mat = new ToonMaterial({ color: 0xffffff, side: THREE.DoubleSide, emissive: 0x332222 });
    this.bfL = new THREE.InstancedMesh(wing, mat, n);
    this.bfR = new THREE.InstancedMesh(wing, mat, n);
    const cols = [P.pink, P.gold, P.cream, 0x7fd0ff, P.roofOrange, 0xb784ff];
    const c = new THREE.Color();
    this.butterflies = Array.from({ length: n }, (_, i) => {
      c.setHex(cols[i % cols.length]);
      this.bfL.setColorAt(i, c); this.bfR.setColorAt(i, c);
      let home = this._freeSpot(16);
      if (i >= base) {   // weitere über Gärten, Obstwiese, Weide und Feldern
        const R = COUNTRY_AREAS[MEADOW_BUTTERFLIES.spots[i % MEADOW_BUTTERFLIES.spots.length]];
        home = { x: rnd(R[0], R[2]), z: rnd(R[1], R[3]) };
      }
      return { pos: new THREE.Vector3(home.x, 0.8, home.z), home, target: new THREE.Vector3(), t: Math.random() * 10, yaw: 0, retarget: 0 };
    });
    this.root.add(this.bfL, this.bfR);
  }

  _freeSpot(range) {
    for (let i = 0; i < 30; i++) {
      const x = rnd(-range, range), z = rnd(-range, range);
      if (!this.world.obstacles.some((o) => Math.hypot(o.x - x, o.z - z) < o.r + 0.6) && !this.world.terrain.isWet(x, z)) return { x, z };
    }
    return { x: 0, z: 6 };
  }

  // ---------------------------------------------------------------------------
  //  Vögel: picken am Boden, fliegen weg, wenn man ihnen zu nahe kommt
  // ---------------------------------------------------------------------------
  _buildBirds() {
    const body = mergeGeometries([
      colored(new THREE.IcosahedronGeometry(0.11, 0).scale(1, 0.85, 1.4), P.roofBlue),
      colored(new THREE.IcosahedronGeometry(0.075, 0).translate(0, 0.08, 0.12), P.roofBlue),
      colored(new THREE.ConeGeometry(0.025, 0.08, 4).rotateX(Math.PI / 2).translate(0, 0.07, 0.22), P.gold),
      colored(new THREE.BoxGeometry(0.08, 0.02, 0.12).translate(0, 0.02, -0.18), P.waterDeep),
      colored(new THREE.IcosahedronGeometry(0.06, 0).scale(1, 0.7, 1.2).translate(0, -0.04, 0.04), P.cream),
    ].map((g) => g.toNonIndexed()));
    const wing = new THREE.BufferGeometry();
    wing.setAttribute('position', new THREE.Float32BufferAttribute([0, 0, 0.07, 0.2, 0, 0, 0, 0, -0.08], 3));
    wing.computeVertexNormals();
    const n = ANIMALS.birds.length * 4;
    this.birdBody = new THREE.InstancedMesh(body, new ToonMaterial({ vertexColors: true, flatShading: true }), n);
    const wm = new ToonMaterial({ color: P.waterDeep, side: THREE.DoubleSide });
    this.birdL = new THREE.InstancedMesh(wing, wm, n);
    this.birdR = new THREE.InstancedMesh(wing, wm, n);
    this.birdBody.castShadow = true;
    this.birds = [];
    for (const f of ANIMALS.birds) for (let i = 0; i < 4; i++) {
      this.birds.push({ home: f, pos: new THREE.Vector3(f.x + rnd(-1, 1), 0, f.z + rnd(-1, 1)), vel: new THREE.Vector3(),
        yaw: rnd(0, 6), t: rnd(0, 5), state: 'ground', timer: 0 });
    }
    this.root.add(this.birdBody, this.birdL, this.birdR);
  }

  // ---------------------------------------------------------------------------
  //  Hühner (ein InstancedMesh)
  // ---------------------------------------------------------------------------
  _buildChickens() {
    const geo = mergeGeometries([
      colored(new THREE.IcosahedronGeometry(0.24, 1).scale(1, 0.9, 1.2).translate(0, 0.32, 0), P.cream),
      colored(new THREE.IcosahedronGeometry(0.14, 1).translate(0, 0.55, 0.2), P.cream),
      colored(new THREE.BoxGeometry(0.04, 0.1, 0.14).translate(0, 0.7, 0.2), P.roofRed),
      colored(new THREE.ConeGeometry(0.045, 0.1, 4).rotateX(Math.PI / 2).translate(0, 0.54, 0.35), P.gold),
      colored(new THREE.IcosahedronGeometry(0.035, 0).translate(0, 0.47, 0.31), P.roofRed),
      colored(new THREE.ConeGeometry(0.12, 0.22, 5).rotateX(-0.9).translate(0, 0.45, -0.28), P.cream),
      colored(new THREE.IcosahedronGeometry(0.03, 0).translate(0.08, 0.6, 0.3), P.ink),
      colored(new THREE.IcosahedronGeometry(0.03, 0).translate(-0.08, 0.6, 0.3), P.ink),
      colored(new THREE.CylinderGeometry(0.02, 0.02, 0.14, 4).translate(0.08, 0.07, 0), P.gold),
      colored(new THREE.CylinderGeometry(0.02, 0.02, 0.14, 4).translate(-0.08, 0.07, 0), P.gold),
    ].map((g) => g.toNonIndexed()));
    const A = ANIMALS.chickens, n = Math.max(2, Quality.count(A.count, 'animals'));
    this.chickenMesh = new THREE.InstancedMesh(geo, new ToonMaterial({ vertexColors: true, flatShading: true }), n);
    this.chickenMesh.castShadow = true;
    this.chickens = Array.from({ length: n }, () => {
      const x = rnd(A.area.x0, A.area.x1), z = rnd(A.area.z0, A.area.z1);
      return { pos: new THREE.Vector3(x, 0, z), target: new THREE.Vector3(x, 0, z), yaw: rnd(0, 6), t: rnd(0, 5), peck: 0, wait: rnd(0, 3), speed: 1 };
    });
    this.root.add(this.chickenMesh);
  }

  /**
   * Organische Hühner und Katze (Skelett, src/data/animals.js) nachladen und die einfachen ersetzen,
   * sobald sie da sind – bis dahin (und wenn das Laden scheitert) bleiben die einfachen Modelle.
   */
  _loadAnimals() {
    Promise.all([Models.load('tier_huhn'), Models.load('tier_katze')]).then(() => {
      if (this.disposed) return;
      const hens = this.chickens.map(() => animalPart(this.root, 'huhn'));
      if (hens.every(Boolean)) {
        this.chickens.forEach((c, i) => { c.m = hens[i]; });
        this.chickenMesh.visible = false;
      } else hens.forEach((h) => h && this.root.remove(h.o));
      const cat = animalPart(this.root, 'katze');
      if (cat && this.cat) {
        const C = ANIMALS.cat;
        cat.o.position.set(C.x, C.y, C.z);
        cat.o.rotation.y = C.rot + Math.PI / 2;   // altes Modell schaute nach +X, das neue nach +Z
        this.root.remove(this.cat);
        this.cat = cat.o; this.catAnimal = cat;
      }
    }).catch(() => {});
  }

  // ---------------------------------------------------------------------------
  //  Katze, die auf Oma Lindes Bank schläft (Schwanz wedelt, schnurrt in der Nähe)
  // ---------------------------------------------------------------------------
  _buildCat() {
    const C = ANIMALS.cat, g = new THREE.Group();
    const fur = toon(P.roofOrange), light = toon(P.cream);
    const body = new THREE.Mesh(new THREE.IcosahedronGeometry(0.22, 1).scale(1.3, 0.7, 1), fur);
    body.position.y = 0.13;
    const head = new THREE.Mesh(new THREE.IcosahedronGeometry(0.14, 1), fur);
    head.position.set(0.27, 0.15, 0.05);
    const snout = new THREE.Mesh(new THREE.IcosahedronGeometry(0.06, 0), light);
    snout.position.set(0.37, 0.12, 0.07);
    for (const s of [-1, 1]) {
      const ear = new THREE.Mesh(new THREE.ConeGeometry(0.05, 0.1, 4), fur);
      ear.position.set(0.27, 0.28, 0.05 + s * 0.07);
      g.add(ear);
      const eye = new THREE.Mesh(new THREE.BoxGeometry(0.01, 0.012, 0.05), toon(P.ink));
      eye.position.set(0.38, 0.18, 0.05 + s * 0.055);
      g.add(eye);
    }
    this.catTail = new THREE.Group();
    this.catTail.position.set(-0.26, 0.1, 0);
    const tail = new THREE.Mesh(new THREE.CylinderGeometry(0.035, 0.045, 0.4, 5), fur);
    tail.rotation.z = Math.PI / 2; tail.position.x = -0.2;
    this.catTail.add(tail);
    this.catBody = body;
    g.add(body, head, snout, this.catTail);
    g.traverse((o) => { if (o.isMesh) o.castShadow = true; });
    addOutline(g, { width: 0.02 });
    g.position.set(C.x, C.y, C.z);
    g.rotation.y = C.rot;
    this.root.add(g);
    this.cat = g;
    this._catHearts = 0;
  }

  // ---------------------------------------------------------------------------
  //  Pollen + fallende Blätter
  // ---------------------------------------------------------------------------
  _buildPollen() {
    const n = Quality.count(90);
    const pos = new Float32Array(n * 3);
    for (let i = 0; i < n; i++) pos.set([rnd(-12, 12), rnd(0.4, 3.5), rnd(-10, 10)], i * 3);
    const geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.BufferAttribute(pos, 3));
    this.pollen = new THREE.Points(geo, new THREE.PointsMaterial({
      color: 0xfff0b0, size: 0.09, map: glowTexture(), transparent: true, depthWrite: false,
      blending: THREE.AdditiveBlending, opacity: 0.8,
    }));
    this.pollen.frustumCulled = false;
    this.pollenSeed = Array.from({ length: n }, () => rnd(0, 100));
    this.root.add(this.pollen);
  }

  _buildLeaves() {
    const n = 24;
    const geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.Float32BufferAttribute([0, 0, -0.1, 0.07, 0, 0, 0, 0, 0.1, -0.07, 0, 0, 0, 0, -0.1, 0, 0, 0.1], 3));
    geo.setIndex([0, 1, 2, 0, 2, 3]);
    geo.computeVertexNormals();
    this.leafMesh = new THREE.InstancedMesh(geo, new ToonMaterial({ color: 0xffffff, side: THREE.DoubleSide }), n);
    const cols = [P.leafWarm, P.leaf, P.gold, P.grassLight, P.roofOrange];
    const c = new THREE.Color();
    this.leaves = Array.from({ length: n }, (_, i) => {
      this.leafMesh.setColorAt(i, c.setHex(cols[i % cols.length]));
      return { pos: new THREE.Vector3(0, -10, 0), t: rnd(0, 6), life: 0, spin: rnd(1, 3) };
    });
    this.leafMesh.frustumCulled = false;
    this.root.add(this.leafMesh);
  }

  // ---------------------------------------------------------------------------
  //  Dorfbewohner
  // ---------------------------------------------------------------------------
  _buildVillagers() {
    this.villagers = VILLAGERS.map((def) => {
      const parts = buildCharacter(def.look, def.colors, {}, { npc: def.id });
      parts.ring.visible = false;
      if (!parts.custom) {
        // Platzhalter: die rechte Hand hängt am Arm (zum Winken/Arbeiten); feste rechte Hand ausblenden
        parts.body.traverse((o) => { if (o.isMesh && Math.abs(o.position.x - 0.44) < 0.01 && Math.abs(o.position.y - 0.72) < 0.01) o.visible = false; });
        const hand = new THREE.Mesh(new THREE.SphereGeometry(0.1, 8, 6), toon(def.colors.skin));
        hand.position.set(0, -0.18, 0.08);
        parts.arm.add(hand);
      }
      if (def.work === 'sweep' && !parts.custom) attachTool(parts, (g) => {
        // Besen: Stiel schräg nach vorne unten
        const stick = new THREE.Mesh(new THREE.CylinderGeometry(0.03, 0.03, 1.5, 5), toon(P.wood));
        stick.position.set(0, -0.28, 0.35); stick.rotation.x = -0.9;
        const brush = new THREE.Mesh(new THREE.ConeGeometry(0.16, 0.35, 6), toon(P.gold));
        brush.position.set(0, -0.74, 0.94); brush.rotation.x = -0.9;
        g.add(stick, brush);
      });
      const s = parts.custom ? 1 : def.scale || 1;   // Blender-Kinder sind schon kleiner gebaut
      parts.group.scale.setScalar(s);
      const start = def.at || def.route[0];
      parts.group.position.set(start.x, 0, start.z);
      this.root.add(parts.group);
      return { def, parts, pos: parts.group.position, leg: 0, wp: 1, wave: 0, waved: 0, yaw: 0, t: rnd(0, 5) };
    });
  }

  // ---------------------------------------------------------------------------
  //  Warme Lichter an der Esse (wie viele leuchten, regelt das Lichtbudget der Grafikstufe)
  // ---------------------------------------------------------------------------
  _buildLights() {
    this.lights = [];
    for (const f of this.marks.forge) {
      const l = new THREE.PointLight(P.ember, 6, 6, 1.6);
      l.position.copy(f).add(_v.set(0, 0.5, 0));
      this.root.add(l);
      this.lights.push({ l, base: 6, flicker: 1 });
    }
  }

  // ---------------------------------------------------------------------------
  //  Geräusche: Hammerschläge, je nach Abstand lauter (Brunnen bleibt bewusst still)
  // ---------------------------------------------------------------------------
  _startAmbience() {
    this.hammerTimer = 1;
  }

  dispose() {
    this.disposed = true;
    this.berg?.dispose();
    this.country?.dispose();
    removeEventListener('resize', this.smoke._onResize);
    for (const v of this.villagers || []) v.parts.group.parent?.remove(v.parts.group);
  }

  // ===========================================================================
  //  Jedes Bild
  // ===========================================================================
  update(dt, t, player) {
    this.time += dt;
    const pp = player.position;
    this.berg?.update(dt, player);
    this.country?.update(dt, t, pp);
    this._updateSway(t);
    this._updateEmitters(dt, t, pp);
    this._updateButterflies(dt, t);
    this._updateBirds(dt, t, pp);
    this._updateChickens(dt, t, pp);
    this._updateCat(dt, t, pp);
    this._updatePollen(dt, t, pp);
    this._updateLeaves(dt, t, pp);
    this._updateVillagers(dt, t, pp);
    this._updateNpcWork(dt, t, pp);
    this.smoke.update(dt);
    if (this.fountainMats) for (const m of this.fountainMats) m.uniforms.uTime.value = t;
  }

  _updateSway(t) {
    if (this.flagMesh) {
      this.flags.forEach((f, i) => {
        _e.set(Math.sin(t * 2.2 + f.phase) * 0.35, 0, Math.sin(t * 1.3 + f.phase) * 0.1);
        this.flagMesh.setMatrixAt(i, _m.compose(f.pt, _q.setFromEuler(_e), _s.set(1, 1, 1)));
      });
      this.flagMesh.instanceMatrix.needsUpdate = true;
    }
    if (this.clothMesh) {
      this.clothes.forEach((f, i) => {
        _e.set(Math.sin(t * 1.6 + f.phase) * 0.25, 0, Math.sin(t * 1.1 + f.phase) * 0.05);
        this.clothMesh.setMatrixAt(i, _m.compose(f.pt, _q.setFromEuler(_e), _s.set(f.w / 0.5, f.h / 0.6, 1)));
      });
      this.clothMesh.instanceMatrix.needsUpdate = true;
    }
  }

  _updateEmitters(dt, t, pp) {
    const S = this.smoke;
    // Kaminrauch: dicke, weiche Wolken, treiben mit dem Wind nach rechts
    for (const m of this.marks.smoke) {
      if (Math.random() < dt * 2.2) S.emit(m.x + rnd(-0.1, 0.1), m.y, m.z + rnd(-0.1, 0.1), {
        vx: rnd(0.15, 0.35), vy: rnd(0.6, 0.9), vz: rnd(-0.1, 0.1), life: rnd(3.5, 5), size: rnd(1.0, 1.4), grow: 1.5,
        // im goldenen Abendlicht leuchtet der Rauch warm (oben heller, unten etwas grauer)
        color: SMOKE_TINTS[Math.floor(Math.random() * SMOKE_TINTS.length)], alpha: 0.72 });
    }
    // Hexenkessel: grünlicher Dampf + Blubberblasen
    for (const m of this.marks.steam) {
      if (Math.random() < dt * 4) S.emit(m.x + rnd(-0.3, 0.3), m.y, m.z + rnd(-0.3, 0.3), {
        vx: rnd(-0.05, 0.05), vy: rnd(0.5, 0.8), vz: 0, life: rnd(1.4, 2.2), size: rnd(0.45, 0.7), grow: 1.6,
        color: 0xc8f5b0, alpha: 0.7 });
      if (Math.random() < dt * 3) this.game.effects._emit(m.x + rnd(-0.3, 0.3), m.y - 0.05, m.z + rnd(-0.3, 0.3),
        { vx: 0, vy: 0.4, vz: 0, life: 0.6, size: 0.12, color: P.grassLight, drag: 1 });
    }
    // Esse: Glutfunken steigen auf, Licht flackert
    for (const m of this.marks.forge) {
      if (Math.random() < dt * 5) this.game.effects._emit(m.x + rnd(-0.4, 0.4), m.y, m.z + rnd(-0.3, 0.3),
        { vx: rnd(-0.2, 0.2), vy: rnd(0.8, 1.6), vz: rnd(-0.2, 0.2), life: rnd(0.8, 1.5), size: rnd(0.06, 0.12), color: Math.random() < 0.5 ? P.ember : P.gold, drag: 0.6 });
    }
    for (const L of this.lights) L.l.intensity = L.base * (0.8 + Math.sin(t * 13) * 0.08 + Math.sin(t * 7.3) * 0.1 + Math.random() * 0.06);
    // Brunnen: Wasserstrahlen aus der goldenen Kugel
    if (this.fountainMats) {
      const f = this.fountainTop;
      for (let i = 0; i < 2; i++) if (Math.random() < dt * 28) {
        const a = rnd(0, Math.PI * 2), sp = rnd(0.7, 1.0);
        S.emit(f.x, f.y + 0.1, f.z, { vx: Math.cos(a) * sp, vy: rnd(1.6, 2.1), vz: Math.sin(a) * sp, grav: -6, life: 0.75,
          size: rnd(0.22, 0.32), grow: 0.2, color: Math.random() < 0.6 ? 0xbfeeff : P.cream, alpha: 0.9, drag: 0.2 });
      }
      // Wasserspeier: Bogen ins Becken
      const F = FOUNTAIN_FX;
      for (const sp of this.fountainSpouts) if (Math.random() < dt * F.spoutRate) {
        const v = rnd(F.spoutSpeed[0], F.spoutSpeed[1]);
        S.emit(sp.p.x, sp.p.y, sp.p.z, { vx: sp.d.x * v + rnd(-0.05, 0.05), vy: rnd(0.1, 0.35), vz: sp.d.z * v + rnd(-0.05, 0.05), grav: -7, life: 0.42,
          size: rnd(0.12, 0.18), grow: 0.1, color: Math.random() < 0.7 ? 0xbfeeff : P.cream, alpha: 0.85, drag: 0.1 });
      }
      // Überlauf: Tropfen fallen vom Muschelrand
      if (Math.random() < dt * F.dripRate) {
        const a = rnd(0, Math.PI * 2), f = this.fountainTop;
        S.emit(f.x + Math.cos(a) * 1.02, 1.85, f.z + Math.sin(a) * 1.02, { vx: Math.cos(a) * 0.15, vy: -0.2, vz: Math.sin(a) * 0.15, grav: -9, life: 0.5,
          size: rnd(0.07, 0.11), color: 0xd6f4ff, alpha: 0.8 });
      }
      // Kleine Wellenringe-Spritzer im Becken (dort, wo die Strahlen auftreffen)
      if (Math.random() < dt * F.splashRate) {
        const sp = this.fountainSpouts.length ? this.fountainSpouts[Math.floor(Math.random() * this.fountainSpouts.length)] : null;
        const a = sp ? Math.atan2(sp.d.z, sp.d.x) + rnd(-0.15, 0.15) : rnd(0, Math.PI * 2), r = sp ? rnd(1.05, 1.3) : rnd(0.95, 1.4), p = this.fountainPool;
        S.emit(p.x + Math.cos(a) * r, p.y + 0.05, p.z + Math.sin(a) * r, { vx: 0, vy: 0.6, vz: 0, grav: -4, life: 0.35, size: 0.22, grow: 0.5, color: P.cream, alpha: 0.85 });
      }
    }
  }

  _updateButterflies(dt, t) {
    this.butterflies.forEach((b, i) => {
      b.t += dt;
      b.retarget -= dt;
      if (b.retarget <= 0) {
        b.retarget = rnd(2, 5);
        b.target.set(b.home.x + rnd(-4, 4), rnd(0.5, 1.8), b.home.z + rnd(-4, 4));
      }
      _v.subVectors(b.target, b.pos);
      const d = _v.length();
      if (d > 0.1) {
        _v.multiplyScalar(Math.min(1, 1.1 / d) * dt);
        b.pos.add(_v);
        b.yaw = Math.atan2(_v.x, _v.z);
      }
      b.pos.y += Math.sin(b.t * 7) * 0.01;
      const flap = Math.sin(b.t * 22) * 1.1;
      this._wingPose(this.bfL, this.bfR, i, b.pos, b.yaw, 0, flap, 1);
    });
    this.bfL.instanceMatrix.needsUpdate = this.bfR.instanceMatrix.needsUpdate = true;
  }

  /** Flügelpaar setzen: linker Flügel gespiegelt, Drehung um die Längsachse */
  _wingPose(L, R, i, pos, yaw, pitch, flap, scale) {
    _e.set(pitch, yaw, flap, 'YXZ');
    L.setMatrixAt(i, _m.compose(pos, _q.setFromEuler(_e), _s.set(-scale, scale, scale)));
    _e.set(pitch, yaw, -flap, 'YXZ');
    R.setMatrixAt(i, _m.compose(pos, _q.setFromEuler(_e), _s.set(scale, scale, scale)));
  }

  _updateBirds(dt, t, pp) {
    this.birds.forEach((b, i) => {
      b.t += dt;
      const dPlayer = Math.hypot(pp.x - b.pos.x, pp.z - b.pos.z);
      if (b.state === 'ground') {
        if (dPlayer < 4.5) {
          // Aufschrecken: weg vom Spieler und nach oben
          b.state = 'fly';
          b.vel.set(b.pos.x - pp.x, 0, b.pos.z - pp.z).normalize().multiplyScalar(rnd(4, 6));
          b.vel.x += rnd(-1.5, 1.5); b.vel.y = rnd(2.5, 3.5);
          b.timer = 0;
          if (i % 4 === 0) this.game.audio.play('flutter');
        } else if (Math.random() < dt * 0.6) {
          // kleiner Hüpfer
          b.yaw += rnd(-1, 1);
          b.pos.x += Math.sin(b.yaw) * 0.25; b.pos.z += Math.cos(b.yaw) * 0.25;
        }
        const peck = Math.max(0, Math.sin(b.t * 3 + i * 2)) ** 6;
        _p.copy(b.pos); _p.y = 0.1;
        _e.set(peck * 0.8, b.yaw, 0, 'YXZ');
        this.birdBody.setMatrixAt(i, _m.compose(_p, _q.setFromEuler(_e), _s.set(1, 1, 1)));
        _p.y = 0.13;
        this._wingPose(this.birdL, this.birdR, i, _p, b.yaw, peck * 0.8, 0.15, 0.9);
      } else {
        b.timer += dt;
        b.vel.y += dt * 0.8;
        b.pos.addScaledVector(b.vel, dt);
        b.yaw = Math.atan2(b.vel.x, b.vel.z);
        _e.set(-0.3, b.yaw, 0, 'YXZ');
        this.birdBody.setMatrixAt(i, _m.compose(b.pos, _q.setFromEuler(_e), _s.set(1, 1, 1)));
        this._wingPose(this.birdL, this.birdR, i, b.pos, b.yaw, -0.3, Math.sin(b.t * 30) * 1.2, 1);
        // Nach einer Weile kommt der Vogel zurück (landet wieder am Futterplatz)
        if (b.timer > 14 && Math.hypot(pp.x - b.home.x, pp.z - b.home.z) > 8) {
          b.state = 'ground';
          b.pos.set(b.home.x + rnd(-1, 1), 0, b.home.z + rnd(-1, 1));
        }
      }
    });
    for (const m of [this.birdBody, this.birdL, this.birdR]) m.instanceMatrix.needsUpdate = true;
  }

  _updateChickens(dt, t, pp) {
    const A = ANIMALS.chickens.area;
    this.chickens.forEach((c, i) => {
      c.t += dt;
      const dP = Math.hypot(pp.x - c.pos.x, pp.z - c.pos.z);
      if (dP < 2.2 && c.speed < 2) {
        // Gack! Wegrennen
        c.target.set(c.pos.x - (pp.x - c.pos.x) * 2, 0, c.pos.z - (pp.z - c.pos.z) * 2);
        c.target.x = THREE.MathUtils.clamp(c.target.x, A.x0 - 2, A.x1 + 2);
        c.target.z = THREE.MathUtils.clamp(c.target.z, A.z0 - 1, A.z1);
        c.speed = 3.2; c.wait = 0;
        if (Math.random() < 0.5) this.game.audio.play('cluck');
      }
      _v.subVectors(c.target, c.pos); _v.y = 0;
      const d = _v.length();
      let walking = false;
      if (d > 0.15 && c.wait <= 0) {
        walking = true;
        c.pos.addScaledVector(_v.normalize(), Math.min(d, c.speed * dt));
        c.yaw = lerpAngle(c.yaw, Math.atan2(_v.x, _v.z), Math.min(1, dt * 8));
      } else {
        c.speed = 1;
        c.wait -= dt;
        if (c.wait <= -rnd(1, 4)) {
          c.wait = rnd(0.5, 2);
          c.target.set(rnd(A.x0, A.x1), 0, rnd(A.z0, A.z1));
        }
      }
      if (c.m) {   // Skelett: picken, umschauen, putzen, laufen, rennen
        c.m.o.position.set(c.pos.x, 0, c.pos.z); c.m.o.rotation.y = c.yaw;
        driveAnimal(c.m, dt, null, walking ? c.speed : 0);
        return;
      }
      const peck = walking ? 0 : Math.max(0, Math.sin(c.t * 4 + i)) ** 8 * 0.7;
      _p.set(c.pos.x, walking ? Math.abs(Math.sin(c.t * 14)) * 0.05 : 0, c.pos.z);
      _e.set(peck, c.yaw, walking ? Math.sin(c.t * 14) * 0.1 : 0, 'YXZ');
      this.chickenMesh.setMatrixAt(i, _m.compose(_p, _q.setFromEuler(_e), _s.set(1, 1, 1)));
    });
    this.chickenMesh.instanceMatrix.needsUpdate = true;
  }

  _updateCat(dt, t, pp) {
    if (!this.cat) return;
    const near = Math.hypot(pp.x - this.cat.position.x, pp.z - this.cat.position.z) < 2.5;
    if (this.catAnimal) driveAnimal(this.catAnimal, dt, near ? 'lie' : 'sleep');   // schläft; kommt man nah, hebt sie den Kopf
    else {
      this.catTail.rotation.y = Math.sin(t * 1.5) * 0.5;
      this.catTail.rotation.z = 0.3 + Math.sin(t * 0.9) * 0.15;
      this.catBody.scale.y = 1 + Math.sin(t * 1.8) * 0.05;   // atmet
    }
    this._catHearts -= dt;
    if (near && this._catHearts <= 0) {
      this._catHearts = 0.7;
      const c = this.cat.position;
      this.game.effects._emit(c.x + rnd(-0.2, 0.2), c.y + 0.4, c.z + rnd(-0.2, 0.2),
        { vx: rnd(-0.1, 0.1), vy: 0.7, vz: 0, life: 1.2, size: 0.25, color: P.pink, drag: 1 });
      if (Math.random() < 0.3) this.game.audio.play('purr');
    }
  }

  _updatePollen(dt, t, pp) {
    const a = this.pollen.geometry.attributes.position;
    for (let i = 0; i < a.count; i++) {
      const s = this.pollenSeed[i];
      let x = a.array[i * 3] + (Math.sin(t * 0.3 + s) * 0.25 + 0.15) * dt;
      let y = a.array[i * 3 + 1] + Math.sin(t * 0.7 + s * 2) * 0.12 * dt;
      let z = a.array[i * 3 + 2] + Math.cos(t * 0.4 + s) * 0.2 * dt;
      // Pollen bleiben in einer Box um die Figur (was hinausfliegt, kommt auf der anderen Seite wieder)
      if (x - pp.x > 12) x -= 24; else if (x - pp.x < -12) x += 24;
      if (z - pp.z > 10) z -= 20; else if (z - pp.z < -10) z += 20;
      if (y < 0.3) y = 3.5; else if (y > 3.6) y = 0.4;
      a.array[i * 3] = x; a.array[i * 3 + 1] = y; a.array[i * 3 + 2] = z;
    }
    a.needsUpdate = true;
    this.pollen.material.opacity = 0.6 + Math.sin(t * 1.7) * 0.2;
  }

  _updateLeaves(dt, t, pp) {
    const trees = this.world.trees?.items || [];
    this.leaves.forEach((l, i) => {
      l.life -= dt;
      if (l.life <= 0) {
        // neues Blatt von einem Baum in der Nähe der Figur
        const near = trees.filter((tr) => tr.v !== 'tree_pine' && Math.abs(tr.x - pp.x) < 14 && Math.abs(tr.z - pp.z) < 11);
        if (!near.length || Math.random() > 0.02) { l.pos.y = -10; l.life = rnd(0.1, 0.5); }
        else {
          const tr = near[Math.floor(Math.random() * near.length)];
          l.pos.set(tr.x + rnd(-1, 1) * tr.s, tr.y + rnd(2.2, 3.2) * tr.s, tr.z + rnd(-1, 1) * tr.s);
          l.life = 7;
        }
      }
      if (l.pos.y > 0.02) {
        l.t += dt;
        l.pos.x += (Math.sin(l.t * 1.8) * 0.8 + 0.25) * dt;
        l.pos.y -= 0.55 * dt;
        l.pos.z += Math.cos(l.t * 1.3) * 0.3 * dt;
      }
      _e.set(Math.sin(l.t * l.spin) * 0.8, l.t * 0.7, Math.cos(l.t * l.spin) * 0.6);
      this.leafMesh.setMatrixAt(i, _m.compose(l.pos, _q.setFromEuler(_e), _s.set(1, 1, 1)));
    });
    this.leafMesh.instanceMatrix.needsUpdate = true;
  }

  _updateVillagers(dt, t, pp) {
    for (const v of this.villagers) {
      v.t += dt;
      const P = v.parts, d = v.def;
      const dPlayer = Math.hypot(pp.x - v.pos.x, pp.z - v.pos.z);
      v.waved -= dt;
      // Winken, wenn die Figur vorbeikommt (dann eine Weile nicht nochmal)
      if (dPlayer < 3.6 && v.waved <= 0 && v.wave <= 0) { v.wave = 1.8; v.waved = 12; }
      let moving = false;
      if (v.wave > 0) {
        v.wave -= dt;
        v.yaw = lerpAngle(v.yaw, Math.atan2(pp.x - v.pos.x, pp.z - v.pos.z), Math.min(1, dt * 6));
        P.arm.rotation.set(0, 0, 2.5 + Math.sin(v.t * 12) * 0.35);
      } else if (d.work === 'sell') {
        // Händler: zum Platz schauen, ab und zu rufen/winken (v.call)
        v.yaw = lerpAngle(v.yaw, Math.atan2(-d.at.x, -d.at.z), Math.min(1, dt * 3));
        v.call = (v.call ?? rnd(0, SELLER_CALL[1])) - dt;
        if (v.call < 0) { v.call = rnd(SELLER_CALL[0], SELLER_CALL[1]); v.calling = 1.4; }
        v.calling = Math.max(0, (v.calling || 0) - dt);
        P.arm.rotation.set(0, 0, v.calling > 0 ? 2.3 + Math.sin(v.t * 10) * 0.3 : 0);
      } else if (d.work === 'sweep') {
        P.arm.rotation.set(Math.sin(v.t * 3) * 0.35, Math.sin(v.t * 3) * 0.4, 0.15);
        P.body.rotation.y = Math.sin(v.t * 3) * 0.12;
        v.yaw = lerpAngle(v.yaw, 0.8, dt);
      } else if (d.route) {
        P.arm.rotation.set(0, 0, 0);
        const wp = d.route[v.wp % d.route.length];
        _v.set(wp.x - v.pos.x, 0, wp.z - v.pos.z);
        const dist = _v.length();
        if (dist < 0.25) v.wp++;
        // Nicht in die Figur hineinlaufen: kurz warten
        else if (dPlayer > 1.3) {
          _v.normalize();
          v.pos.addScaledVector(_v, (d.speed || 1.4) * dt);
          v.yaw = lerpAngle(v.yaw, Math.atan2(_v.x, _v.z), Math.min(1, dt * 6));
          moving = true;
        }
      }
      P.group.visible = !tooFar(dPlayer);   // weit weg (niedrige Grafikstufen): nicht zeichnen, nicht animieren
      if (P.anim) {
        if (!P.group.visible) { P.group.rotation.y = v.yaw; continue; }
        // Blender-Figur: Animation passend zum Tun
        P.anim.play(v.wave > 0 || v.calling > 0 ? 'wave' : d.work === 'sweep' ? 'work' : moving ? 'walk' : 'idle');
        if (P.anim.current) P.anim.current.timeScale = moving ? (d.speed || 1.4) / 1.4 : 1;
        P.anim.update(dt);
        P.group.rotation.y = v.yaw;
        continue;
      }
      if (moving) v.leg += dt * 9 * (d.speed || 1.4) / 1.4;
      else v.leg *= 0.85;
      const sw = Math.sin(v.leg);
      P.footL.position.z = sw * 0.2;
      P.footR.position.z = -sw * 0.2;
      P.body.position.y = Math.abs(sw) * 0.06 + (moving ? 0 : Math.sin(v.t * 2) * 0.02);
      P.group.rotation.y = v.yaw;
    }
  }

  /** Schmied hämmert (Funken + Klang), Hexe rührt im Kessel */
  _updateNpcWork(dt, t, pp) {
    for (const n of this.village.npcs) {
      const arm = n.parts.arm;
      if (n.id === 'apprentice' && this.marks.sparks.length) {
        // Hammer heben und schlagen; beim Aufprall Funken
        const near = Math.hypot(pp.x - n.position.x, pp.z - n.position.z) < 3.2;
        const anim = n.parts.anim;
        let hitNow;
        if (anim) {
          // Blender-Animation „Hammer“: beginnt und endet mit dem Schlag auf den Amboss
          anim.play(near ? 'idle' : 'work');
          const dur = anim.current?.getClip?.().duration || 1;
          const ph = anim.current && anim.state === 'work' ? (anim.current.time % dur) / dur : 0;
          hitNow = !near && this._lastPh > 0.8 && ph < 0.2;
          this._lastPh = ph;
        } else {
          const cycle = (this.time * 1.25 + 0.3) % 1;
          const up = cycle < 0.7 ? cycle / 0.7 : 1 - (cycle - 0.7) / 0.3;
          arm.rotation.x = near ? 0 : -0.4 - up * 1.6;
          const hit = Math.floor(this.time * 1.25 + 0.3);
          hitNow = hit !== this._lastHit && !near;
          this._lastHit = hit;
        }
        if (hitNow) {
          const s = this.marks.sparks[0];
          for (let i = 0; i < 14; i++) this.game.effects._emit(s.x, s.y + 0.05, s.z,
            { vx: rnd(-2, 2), vy: rnd(1.5, 3.2), vz: rnd(-2, 2), life: rnd(0.35, 0.7), size: rnd(0.07, 0.12), color: i % 3 ? P.gold : P.ember, grav: -9, drag: 1.2 });
          const dist = Math.hypot(pp.x - s.x, pp.z - s.z);
          if (dist < 16) this.game.audio.play('clank', Math.max(0.08, 1 - dist / 16));
        }
      } else if (n.id === 'witch' && this.marks.steam.length) {
        arm.rotation.set(-0.9 + Math.sin(this.time * 2.5) * 0.25, Math.cos(this.time * 2.5) * 0.35, 0);
      }
    }
  }
}

// --- Helfer ---------------------------------------------------------------------

/** Geometrie mit einer festen Vertex-Farbe (zum Zusammenfügen bunter Tiere in EIN Mesh) */
function colored(geo, hex) {
  const g = geo.index ? geo.toNonIndexed() : geo;
  const c = new THREE.Color(hex), n = g.attributes.position.count, arr = new Float32Array(n * 3);
  for (let i = 0; i < n; i++) arr.set([c.r, c.g, c.b], i * 3);
  g.setAttribute('color', new THREE.BufferAttribute(arr, 3));
  g.deleteAttribute('uv');
  return g;
}

function lerpAngle(a, b, k) {
  let d = b - a;
  while (d > Math.PI) d -= Math.PI * 2;
  while (d < -Math.PI) d += Math.PI * 2;
  return a + d * k;
}

/**
 * Weiche Cartoon-Wolken (Rauch, Dampf, Wassertropfen): runde Punkte mit klarem Rand,
 * normale (nicht leuchtende) Mischung. Ein Draw-Call für alle.
 */
export class PuffSystem {
  constructor(root, max) {
    this.max = max;
    this.pos = new Float32Array(max * 3);
    this.col = new Float32Array(max * 4);
    this.size = new Float32Array(max);
    this.parts = Array.from({ length: max }, () => ({ life: 0 }));
    this.next = 0;
    const geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.BufferAttribute(this.pos, 3));
    geo.setAttribute('pcolor', new THREE.BufferAttribute(this.col, 4));
    geo.setAttribute('size', new THREE.BufferAttribute(this.size, 1));
    const mat = new THREE.ShaderMaterial({
      uniforms: { scale: { value: innerHeight / 2 }, ...THREE.UniformsLib.fog },
      fog: true, transparent: true, depthWrite: false,
      vertexShader: `
        attribute float size; attribute vec4 pcolor; varying vec4 vCol;
        uniform float scale;
        #include <fog_pars_vertex>
        void main() {
          vCol = pcolor;
          vec4 mvPosition = modelViewMatrix * vec4(position, 1.0);
          gl_PointSize = size * scale / -mvPosition.z;
          gl_Position = projectionMatrix * mvPosition;
          #include <fog_vertex>
        }`,
      fragmentShader: `
        varying vec4 vCol;
        #include <fog_pars_fragment>
        void main() {
          vec2 c = gl_PointCoord - 0.5;
          float d = length(c) * 2.0;
          if (d > 1.0) discard;
          // Cartoon: heller Kern, Schattenseite unten rechts, klarer Rand
          float shade = smoothstep(0.1, 0.9, dot(normalize(c + 0.0001), vec2(0.7, 0.7)) * d);
          vec3 col = mix(vCol.rgb, vCol.rgb * vec3(0.82, 0.8, 0.95), shade);
          gl_FragColor = vec4(col, vCol.a * smoothstep(1.0, 0.85, d));
          #include <fog_fragment>
        }`,
    });
    this.points = new THREE.Points(geo, mat);
    this.points.frustumCulled = false;
    this.points.renderOrder = 2;
    root.add(this.points);
    this._c = new THREE.Color();
    this._onResize = () => { mat.uniforms.scale.value = innerHeight / 2; };
    addEventListener('resize', this._onResize);
  }

  emit(x, y, z, o) {
    if (!Quality.particle()) return;   // Grafikstufe: weniger Rauch/Staub
    const i = this.next;
    this.next = (this.next + 1) % this.max;
    const p = this.parts[i];
    this._c.setHex(o.color);
    Object.assign(p, { life: o.life, max: o.life, vx: o.vx, vy: o.vy, vz: o.vz, grav: o.grav || 0, drag: o.drag ?? 0.5,
      size: o.size, grow: o.grow ?? 1, alpha: o.alpha ?? 1, r: this._c.r, g: this._c.g, b: this._c.b });
    this.pos[i * 3] = x; this.pos[i * 3 + 1] = y; this.pos[i * 3 + 2] = z;
  }

  update(dt) {
    for (let i = 0; i < this.max; i++) {
      const p = this.parts[i];
      if (p.life <= 0) { this.size[i] = 0; continue; }
      p.life -= dt;
      const damp = Math.exp(-p.drag * dt);
      p.vx *= damp; p.vz *= damp; p.vy = p.vy * damp + p.grav * dt;
      this.pos[i * 3] += p.vx * dt; this.pos[i * 3 + 1] += p.vy * dt; this.pos[i * 3 + 2] += p.vz * dt;
      const k = 1 - Math.max(0, p.life) / p.max;          // 0 .. 1 über die Lebenszeit
      this.size[i] = p.size * (1 + p.grow * k) * Math.min(1, k * 8 + 0.3);
      this.col[i * 4] = p.r; this.col[i * 4 + 1] = p.g; this.col[i * 4 + 2] = p.b;
      this.col[i * 4 + 3] = p.alpha * (1 - k * k);
    }
    const a = this.points.geometry.attributes;
    a.position.needsUpdate = a.pcolor.needsUpdate = a.size.needsUpdate = true;
  }
}
