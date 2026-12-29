import * as THREE from 'three';
import { ToonMaterial } from './Materials.js';
import { AREAS, VILLAGE, PLACEMENT } from '../data/areas.js';
import { FOREST, forestPathX, forestClearings, zoneAt } from '../data/forest.js';
import { forestCamps } from '../data/spawns.js';
import { Sky } from './Sky.js';
import { Terrain } from './Terrain.js';
import { Vegetation, WIND } from './Vegetation.js';
import { Trees } from './Trees.js';
import { PALETTE } from '../data/palette.js';
import { reserveAreaHouses } from './AreaHouses.js';
import { Quality } from './Quality.js';
import { GRAPHICS, LOD_BUFFER, SHADOW_AHEAD, CULLING, TREE_HEIGHT } from '../data/graphics.js';
import { InstanceCuller } from './InstanceCuller.js';
import { Atmosphere, clearAtmosphere } from './Atmosphere.js';
import { ravineZ } from '../data/forestDetail.js';
import { BACKLIGHT_SUN, WINTER_SUN } from '../data/lighting.js';

/** Gras/Blumen werden mit dieser Dichte gebaut und je Grafikstufe ausgedünnt (ohne Neubau umschaltbar) */
const GRASS_BUILD = Math.max(...Object.values(GRAPHICS).map((g) => g.grass));

/**
 * Baut eine Waldlichtung aus Three.js-Grundformen (Platzhalter,
 * bis in Phase 9 echte Blender-Modelle kommen).
 * Stimmung: warmes Spätnachmittagslicht, satte, leicht gedämpfte Farben.
 * Liefert außerdem Hindernisse (Kreise) für einfache Kollision.
 */
const lambert = (color, extra = {}) => new ToonMaterial({ color, flatShading: true, ...extra });

const _ahead = new THREE.Vector3();

export class World {
  /** @param {'forest'|'village'} areaId */
  constructor(scene, areaId = 'forest') {
    this.scene = scene;
    this.areaId = areaId;
    this.area = AREAS[areaId];
    // Rechteckiges Gebiet (Dorf: Quadrat, Funkelwald: langer Streifen)
    const b = this.bounds = this.area.bounds;
    this.w = b.maxX - b.minX; this.l = b.maxZ - b.minZ;
    this.cx = (b.minX + b.maxX) / 2; this.cz = (b.minZ + b.maxZ) / 2;
    // Zonen (Kronenfarben, Licht) – Funkelwald aus forest.js, andere Gebiete bringen eigene mit
    this.zoneAt = this.area.zoneAt || zoneAt;
    if (this.area.decor === 'density') {
      // Menge der Deko aus der Dichte × Fläche
      const k = (this.w * this.l) / 1000;
      this.cfg = { edgeOnly: false };
      for (const [key, v] of Object.entries(this.area.decorDensity || FOREST.decorDensity)) this.cfg[key] = Math.round(v * k);
      this.clearings = this.area.clearings ? this.area.clearings() : [...forestClearings(), ...forestCamps()];
    } else this.cfg = { ...this.area.decor };
    // Alles kommt in eine Gruppe, damit man das Gebiet beim Reisen leicht wieder entfernen kann
    this.root = new THREE.Group();
    scene.add(this.root);
    this.obstacles = []; // { x, z, r }
    this.floors = [];    // (x, z) => Höhe oder -Infinity: ersetzt die Grundhöhe 0 (Hängebrücken)
    this.walkways = [];  // (x, z) => Höhe oder -Infinity: begehbare Flächen über dem Boden (Turmtreppe)
    this.tickers = [];   // (dt, t) => …: kleine Animationen (Mühlrad, Leuchten)
    this.disposers = []; // () => …: Aufräumen beim Verlassen (Geräusche, gemeinsame Werte)
    this.fadeables = []; // Bäume, die durchsichtig werden, wenn sie die Figur verdecken
    this.treeSets = [];  // Baum-Sammlungen (Trees) mit Tafeln in der Ferne
    clearAtmosphere();   // Atmosphäre des vorigen Gebiets aus (auch beim Backen der Baum-Tafeln)
    // Gegenlicht (Funkelwald): Sonne hinter dem Bild; sonst tief von links vorne
    const SO = this.area.backlight === 'winter' ? WINTER_SUN : this.area.backlight ? BACKLIGHT_SUN : null;
    this.sunOffset = SO ? new THREE.Vector3(SO.x, SO.y, SO.z) : SUN_OFFSET.clone();
    this._buildLights();
    this.reserve(this.area.portal.x, this.area.portal.z, 4);
    this.reserve(this.area.spawn.x, this.area.spawn.z, 4);
    for (const q of this.area.reserved || []) this.reserve(q.x, q.z, q.r);   // Gebiets-Orte (z. B. Handelsposten)
    reserveAreaHouses(this, areaId);   // begehbare Häuser (src/data/areaHouses.js)
    const R = this.area.ravine;   // Schlucht: dort wachsen keine Bäume
    if (R) for (let x = b.minX - 30; x <= b.maxX + 30; x += 1.5) this.reserve(x, ravineZ(R, x), R.top + 1.2);
    if (areaId === 'village') {
      // Dorf: Platz für Häuser, Bewohner, Brunnen und Lagertruhe freihalten
      const V = VILLAGE;
      for (const b of V.buildings) this.reserve(b.x, b.z, Math.max(b.w, b.d) * 0.75 + 1);
      for (const q of [V.smith, V.witch, V.elder, V.stash, V.townPortal, V.travelStation]) this.reserve(q.x, q.z, 2.5);
      this.reserve(0, 0, V.plaza.r + 0.5);   // Gras wächst bis an die Randsteine
    }
    this.terrain = new Terrain(this);
    this.heightAt = (x, z) => this.terrain.heightAt(x, z);
    if (Trees.available()) this._buildModelTrees();
    else { this._buildTrees(); this._buildPines(); }
    // Gras & Co. so dicht bauen, wie die aktuelle Stufe höchstens braucht (mind. 1): beim Umschalten
    // wird nur ausgedünnt. Auf Handys (Stufe Niedrig) spart das Bauzeit und Speicher.
    this.grassBuilt = Math.min(GRASS_BUILD, Math.max(1, Quality.g.grass));
    this.vegetation = new Vegetation(this, this.terrain, this.grassBuilt);
    this._buildFireflies();
    this._collectCullables();
    this.applyQuality();
    if (this.area.moods) this.atmosphere = new Atmosphere(this);   // Licht & Atmosphäre (Funkelwald)
  }

  /**
   * Abschnitte (Chunks) sammeln, die je nach Entfernung zur Figur gezeichnet werden:
   * Gras-Abschnitte bis grassDistance, Bäume und übrige Deko bis viewDistance (Grafikstufe).
   */
  _collectCullables() {
    this.cullables = [];
    this.culler ||= new InstanceCuller();
    this.root.traverse((o) => {
      if (!o.isInstancedMesh || !o.userData.cull || o.userData.cull === 'none') return;
      if (!o.boundingSphere) o.computeBoundingSphere();
      o.userData.full ??= o.count;     // volle Anzahl (wird je Stufe ausgedünnt, wenn userData.thin)
      o.userData.shown = true;
      // Unbewegliches: pro Stück nach Bild + Sichtweite (InstanceCuller); Bewegliches (Bäume …): ganze Sammlung nach Entfernung
      o.userData.perInstance = this.culler.track(o);
      this.cullables.push(o);
    });
    this._cullT = 0;
    this.culler.force();
  }

  /** Grafikstufe anwenden, soweit ohne Neubau möglich (Grasdichte, Glühwürmchen, Schatten) */
  applyQuality() {
    const G = Quality.g;
    this.atmosphere?.applyQuality();
    const k = Math.min(1, G.grass / this.grassBuilt);
    for (const o of this.cullables) {
      if (!o.userData.thin) continue;
      const n = Math.round(o.userData.full * k);
      if (!this.culler.setUse(o, n)) o.count = n;
    }
    if (this.fireflies) this.fireflies.geometry.setDrawRange(0, Quality.count(this.cfg.fireflies || 0));
    this.sun.castShadow = G.shadows > 0;
    const sh = G.shadows || 512;
    if (this.sun.shadow.mapSize.x !== sh) {
      this.sun.shadow.mapSize.set(sh, sh);
      this.sun.shadow.map?.dispose(); this.sun.shadow.map = null;
    }
    const span = G.shadowSpan ?? 19;
    if (span !== this.shadowSpan) {
      this.shadowSpan = span;
      Object.assign(this.sun.shadow.camera, { left: -span, right: span, top: span, bottom: -span });
      this.sun.shadow.camera.updateProjectionMatrix();
    }
    this._cullT = 0; this._lodFocus = null;
  }

  /** Entfernte Abschnitte ausblenden, ferne Bäume als Tafel (alle 0,25 s, mit Pufferzone gegen Flackern) */
  _updateDetail(focus) {
    const now = performance.now(), G0 = Quality.g;
    if (this._cam && this.culler?.items.length) {
      this.culler.update(focus, this._cam, { now, grass: G0.grassDistance, view: G0.viewDistance, shadows: this.sun.castShadow,
        shadowSpan: this.shadowSpan, shadowFocus: this.sun.target.position });
    }
    if (now < this._cullT) return;
    this._cullT = now + 250;
    const G = Quality.g;
    for (const o of this.cullables) {
      if (o.userData.perInstance) { o.userData.hidden = (o.userData.tier || 0) > (G.detailTier ?? 3); continue; }
      const s = o.boundingSphere;
      const d = Math.max(0, Math.hypot(s.center.x - focus.x, s.center.z - focus.z) - s.radius);
      const limit = o.userData.cull === 'grass' ? G.grassDistance : G.viewDistance;
      const show = (o.userData.tier || 0) <= (G.detailTier ?? 3) && (o.userData.shown ? d <= limit + LOD_BUFFER : d <= limit);
      if (show !== o.userData.shown) { o.userData.shown = show; o.visible = show; }
    }
    const vis = this._treeVis(focus);
    for (const T of this.treeSets) T.updateLod(focus, G.impostorDistance, vis);
  }

  /** Baum im Bild (mit Rand) oder Schattenwerfer im Schattenbereich? (null = keine Kamera: alles zeigen) */
  _treeVis(focus) {
    const cam = this._cam;
    if (!cam || this.culler?.off) return null;
    cam.updateMatrixWorld();
    const F = (this._treeFrustum ||= new THREE.Frustum());
    F.setFromProjectionMatrix((this._treePm ||= new THREE.Matrix4()).multiplyMatrices(cam.projectionMatrix, cam.matrixWorldInverse));
    const sph = (this._treeSph ||= new THREE.Sphere()), sf = this.sun.target.position;
    const span = this.shadowSpan * CULLING.shadowReach, shadows = this.sun.castShadow, far = Quality.g.viewDistance;
    return (it) => {
      const h = TREE_HEIGHT * (it.s || 1);
      const dx = it.x - focus.x, dz = it.z - focus.z;
      if (dx * dx + dz * dz > (far + h) * (far + h)) return false;
      sph.center.set(it.x, it.y + h * 0.5, it.z); sph.radius = h * 0.6 + CULLING.margin;
      if (F.intersectsSphere(sph)) return true;
      return shadows && Math.abs(it.x - sf.x) < span + h && Math.abs(it.z - sf.z) < span + h;
    };
  }

  /** Weitere Baum-Sammlung anmelden (z. B. Kakteen und Palmen der Glutsand-Weiten): Sichtweite + Tafeln */
  registerTrees(T) {
    if (!this.treeSets.includes(T)) this.treeSets.push(T);
    this._collectCullables();
    this.applyQuality();
  }

  /** Debug-Anzeige: gezeichnete Abschnitte und Bäume */
  detailStats() {
    const shown = this.cullables.filter((o) => o.visible).length, t = { full: 0, far: 0 };
    for (const T of this.treeSets) { const s = T.lodStats(); t.full += s.full; t.far += s.far; }
    const c = this.culler?.stats;
    return { chunks: `${shown}/${this.cullables.length}`, pieces: c ? `${c.drawn}/${c.total}` : '', ...t };
  }

  _buildLights() {
    // Kühles Himmelslicht + dunkles Moos-Bodenlicht = weiche, leicht dämmrige Grundstimmung
    const L = this.area.light;
    this.hemi = new THREE.HemisphereLight(L.sky, L.ground, L.hemi);
    this.root.add(this.hemi);
    // Warme, tiefer stehende Sonne -> lange, weiche Schatten
    const sun = new THREE.DirectionalLight(L.sun, L.sunPower);
    sun.castShadow = true;
    const size = Quality.g.shadows || 512;
    sun.shadow.mapSize.set(size, size);
    sun.castShadow = Quality.g.shadows > 0;
    // Enger Schattenbereich um die Figur (folgt ihr) -> scharfe Schatten
    const s = this.shadowSpan = Quality.g.shadowSpan ?? 19;   // je Grafikstufe (graphics.js)
    Object.assign(sun.shadow.camera, { left: -s, right: s, top: s, bottom: -s, near: 1, far: 80 });
    sun.shadow.bias = -0.0004;
    sun.shadow.normalBias = 0.03;
    sun.shadow.radius = 3; // weicher Rand (PCFSoft)
    this.root.add(sun, sun.target);
    this.sun = sun;
    // Leichter Dunst in der Ferne
    this.scene.fog = new THREE.Fog(L.fog, L.fogNear, L.fogFar);
    this.scene.background = new THREE.Color(L.fog);
    // Himmel mit Wolken und wandernden Wolkenschatten
    this.sky = new Sky(this.root, { horizon: L.fog, top: L.skyTop, area: this.area,
      sunDir: this.sunOffset.clone().normalize(), shadows: this.area.cloudShadows ?? (this.areaId === 'village' ? 6 : 10) });
  }

  /** Wie weit innen (positiv) bzw. außerhalb (negativ) des Gebiets ein Punkt liegt */
  _insideDist(x, z) {
    const b = this.bounds;
    return Math.min(x - b.minX, b.maxX - x, z - b.minZ, b.maxZ - z);
  }

  /** Zufälliger Punkt im Gebiet (pad = zusätzlicher Rand nach außen) */
  _randXZ(pad = 0) {
    const b = this.bounds;
    return [b.minX - pad + Math.random() * (this.w + pad * 2), b.minZ - pad + Math.random() * (this.l + pad * 2)];
  }

  /** Abstand zur Wegmitte (für ForestBuilder) */
  _pathDist(x, z) { return this.terrain.pathDist(x, z) + 1.6; }

  /** Auf/an einem Weg, im Bach oder auf dem Feld? (dort wächst nichts Großes) */
  _isOnPath(x, z) {
    const T = this.terrain;
    return T.pathDist(x, z) < 1.4 || T.isWet(x, z, 0.6) || T.inField(x, z, 1);
  }

  /** Zufallsposition abseits der Wege und des Startpunkts */
  _randomSpot(margin = 2, ring = false, kind = 'tree', r = 0.5) {
    for (let i = 0; i < 60; i++) {
      const [x, z] = this._randXZ(ring ? 6 : -margin);
      const d = this._insideDist(x, z);
      if (ring && d > 2) continue;
      // Im Dorf bleibt die Mitte frei (Deko nur am Rand)
      if (this.cfg.edgeOnly && !ring && d > 6) continue;
      if (!ring && this.area.decorAllowed && !this.area.decorAllowed(x, z, kind)) continue;   // z. B. Dorf: Bauplätze frei
      const sp = this.area.spawn;
      if (ring && i < 40 && !this.isClear(x, z, r, PLACEMENT.treeGap)) continue;   // auch am Rand nicht ineinander
      if (!ring && !this.isClear(x, z, r, PLACEMENT.treeGap)) continue;            // Abstand zu Bäumen, Felsen …
      if (!this._isOnPath(x, z) && Math.hypot(x - sp.x, z - sp.z) > 6 && !this._nearReserved(x, z)) return { x, z };
    }
    return { x: this.bounds.maxX - 3, z: this.bounds.maxZ - 3 };
  }

  /**
   * Ist hier Platz für ein Objekt mit Radius r? Nein, wenn ein Hindernis (Baum, Fels, Stamm, Fass …) näher als
   * r + dessen Radius + gap liegt (src/data/areas.js → PLACEMENT). Raster mit 4-m-Zellen, wird beim Abfragen
   * um neu hinzugekommene Hindernisse ergänzt.
   */
  isClear(x, z, r = 0.5, gap = PLACEMENT.gap) {
    const G = this._occGrid(), C = 4, reach = r + gap + G.max;
    const x0 = Math.floor((x - reach) / C), x1 = Math.floor((x + reach) / C), z0 = Math.floor((z - reach) / C), z1 = Math.floor((z + reach) / C);
    for (let cx = x0; cx <= x1; cx++) for (let cz = z0; cz <= z1; cz++) {
      const list = G.cells.get(cx * 100003 + cz);
      if (list) for (const o of list) if (Math.hypot(o.x - x, o.z - z) < o.r + r + gap) return false;
    }
    return true;
  }
  _occGrid() {
    const obs = this.obstacles;
    let G = this._occ;
    if (!G || G.src !== obs || G.n > obs.length) G = this._occ = { src: obs, n: 0, cells: new Map(), max: 0 };
    for (; G.n < obs.length; G.n++) {
      const o = obs[G.n], k = Math.floor(o.x / 4) * 100003 + Math.floor(o.z / 4);
      let l = G.cells.get(k);
      if (!l) G.cells.set(k, l = []);
      l.push(o);
      if (o.r > G.max) G.max = o.r;
    }
    return G;
  }

  /** Plätze, an denen nichts wachsen soll (Portal, Häuser …) */
  reserve(x, z, r) { (this.reserved ||= []).push({ x, z, r }); }
  _nearReserved(x, z) { return (this.reserved || []).some((q) => Math.hypot(q.x - x, q.z - z) < q.r); }

  _addObstacle(x, z, r, inside) { if (inside) this.obstacles.push({ x, z, r }); }

  /** Bäume aus den Blender-Varianten (instanziert, mit Raster-Ausblenden) */
  _buildModelTrees() {
    const T = this.trees = new Trees(this.root);
    T.lights = { hemi: this.hemi, sun: this.sun, key: this.areaId, offset: this.sunOffset };
    this.treeSets.push(T);
    const village = this.areaId === 'village';
    const leafs = [PALETTE.leaf, PALETTE.grass, 0x63804a, 0x4f6e40, 0x7a8a4a];
    const colFor = (i, z) => this.clearings ? this.zoneAt(z).crowns[i % this.zoneAt(z).crowns.length] : leafs[i % leafs.length];
    const leafVariants = village ? ['tree_round', 'tree_fruit', 'tree_round', 'tree_tall'] : ['tree_round', 'tree_tall', 'tree_round'];
    const n = this.cfg.trees;
    for (let i = 0; i < n; i++) {
      const inside = i < n * 0.65;
      const { x, z } = this._randomSpot(2, !inside);
      const s = 0.85 + Math.random() * 0.7;
      const v = leafVariants[i % leafVariants.length];
      T.add(v, x, this.heightAt(x, z) - 0.05, z, s, Math.random() * 6, colFor(i, z), inside, 1.6 * s);
      this._addObstacle(x, z, 0.4 * s, inside);
    }
    for (let i = 0; i < this.cfg.pines; i++) {
      const inside = i < this.cfg.pines * 0.5;
      const { x, z } = this._randomSpot(2, !inside, 'pine');
      const s = 0.9 + Math.random() * 0.8;
      const pc = this.area.pineColor?.(x, z, i) ?? [0x3a5a40, 0x33503e, 0x46623e][i % 3];
      T.add('tree_pine', x, this.heightAt(x, z) - 0.05, z, s, Math.random() * 6, pc, inside, 1.3 * s);
      this._addObstacle(x, z, 0.4 * s, inside);
    }
    T.build();
  }

  _buildTrees() {
    // Laubbäume: Stamm + 2–3 übereinander liegende "Wolken"-Kronen
    const trunkGeo = new THREE.CylinderGeometry(0.22, 0.38, 1.6, 6);
    const crownGeo = new THREE.IcosahedronGeometry(1.2, 0);
    const trunkMat = lambert(0x6a5038);
    const crownMats = [0x53733f, 0x62804a, 0x45663f, 0x7a8a4c, 0x4c6a3a].map((c) => lambert(c));
    // Im Funkelwald: Kronenfarben passend zur Zone (wird dunkler und lila Richtung Spinnenweg)
    const zoneMats = new Map();
    const crownFor = (i, z) => {
      if (!this.clearings) return crownMats[i % crownMats.length];
      const cols = this.zoneAt(z).crowns, col = cols[i % cols.length];
      if (!zoneMats.has(col)) zoneMats.set(col, lambert(col));
      return zoneMats.get(col);
    };
    const n = this.cfg.trees;
    for (let i = 0; i < n; i++) {
      const inside = i < n * 0.65;
      const { x, z } = this._randomSpot(2, !inside);
      const s = 0.85 + Math.random() * 0.8;
      const tree = new THREE.Group();
      const trunk = new THREE.Mesh(trunkGeo, trunkMat);
      trunk.position.y = 0.8;
      tree.add(trunk);
      const mat = crownFor(i, z);
      const blobs = 2 + (i % 2);
      for (let b = 0; b < blobs; b++) {
        const crown = new THREE.Mesh(crownGeo, mat);
        crown.position.set((Math.random() - 0.5) * 0.9, 2.1 + b * 0.75, (Math.random() - 0.5) * 0.9);
        crown.scale.setScalar(1 - b * 0.22);
        crown.rotation.set(Math.random(), Math.random(), 0);
        tree.add(crown);
      }
      tree.traverse((o) => { if (o.isMesh) o.castShadow = true; });
      if (inside) this._makeFadeable(tree, x, z, 2.2 * s);
      tree.scale.setScalar(s);
      tree.position.set(x, this.heightAt(x, z) - 0.05, z);
      this.root.add(tree);
      this._addObstacle(x, z, 0.5 * s, inside);
    }
  }

  /** Gibt dem Objekt eigene Materialien, damit es einzeln durchsichtig werden kann */
  _makeFadeable(obj, x, z, r) {
    const mats = [];
    obj.traverse((o) => {
      if (!o.isMesh) return;
      o.material = o.material.clone();
      o.material.transparent = true;
      mats.push(o.material);
    });
    this.fadeables.push({ x, z, r, mats, opacity: 1 });
  }

  _buildPines() {
    // Tannen für etwas dunklere, waldige Akzente
    const coneGeo = new THREE.ConeGeometry(1.2, 1.8, 7);
    const trunkGeo = new THREE.CylinderGeometry(0.15, 0.25, 1, 5);
    const mats = [lambert(0x3a5a40), lambert(0x33503e), lambert(0x46623e)];
    const trunkMat = lambert(0x54402e);
    for (let i = 0; i < this.cfg.pines; i++) {
      const inside = i < this.cfg.pines * 0.5;
      const { x, z } = this._randomSpot(2, !inside, 'pine');
      const s = 0.9 + Math.random() * 0.9;
      const g = new THREE.Group();
      const t = new THREE.Mesh(trunkGeo, trunkMat); t.position.y = 0.5; g.add(t);
      for (let k = 0; k < 3; k++) {
        const c = new THREE.Mesh(coneGeo, mats[i % 3]);
        c.position.y = 1.4 + k * 0.85; c.scale.setScalar(1 - k * 0.25);
        g.add(c);
      }
      g.traverse((o) => { if (o.isMesh) o.castShadow = true; });
      if (inside) this._makeFadeable(g, x, z, 1.6 * s);
      g.scale.setScalar(s); g.position.set(x, this.heightAt(x, z) - 0.05, z); g.rotation.y = Math.random() * 3;
      this.root.add(g);
      this._addObstacle(x, z, 0.45 * s, inside);
    }
  }

  _buildFireflies() {
    // Warme Glühwürmchen, die sanft schweben
    const n = this.cfg.fireflies;
    const pos = new Float32Array(n * 3);
    this._fireBase = new Float32Array(n * 3);
    for (let i = 0; i < n; i++) {
      const [x, z] = this._randXZ(0);
      pos[i * 3] = x;
      pos[i * 3 + 1] = this.heightAt(x, z) + 0.6 + Math.random() * 2.5;
      pos[i * 3 + 2] = z;
    }
    this._fireBase.set(pos);
    const geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.BufferAttribute(pos, 3));
    this.fireflies = new THREE.Points(geo, new THREE.PointsMaterial({
      color: 0xffe58a, size: 0.22, map: glowTexture(), transparent: true,
      depthWrite: false, blending: THREE.AdditiveBlending, fog: false,
    }));
    this.root.add(this.fireflies);
  }

  /** Höhe, auf der eine Figur an (x, z) steht: Boden = 0, auf Treppen und Absätzen darüber */
  standHeight(x, z) {
    let h = 0;
    // Böden, die die Grundhöhe ersetzen (auch tiefer als 0, z. B. durchhängende Hängebrücke)
    for (const f of this.floors) { const v = f(x, z); if (v > -Infinity) { h = v; break; } }
    for (const w of this.walkways) h = Math.max(h, w(x, z));
    return h;
  }

  update(dt, t, camera) {
    if (camera) this._cam = camera;   // Blickrichtung für den Schattenbereich (followTarget)
    for (const f of this.tickers) f(dt, t);
    if (camera) this.sky.update(dt, camera);
    this.atmosphere?.update(dt, t, camera);
    WIND.value = t;
    this.terrain.update(t);
    const p = this.fireflies.geometry.attributes.position, b = this._fireBase;
    for (let i = 0; i < p.count; i++) {
      p.array[i * 3] = b[i * 3] + Math.sin(t * 0.7 + i) * 0.6;
      p.array[i * 3 + 1] = b[i * 3 + 1] + Math.sin(t * 1.3 + i * 2) * 0.3;
      p.array[i * 3 + 2] = b[i * 3 + 2] + Math.cos(t * 0.6 + i) * 0.6;
    }
    p.needsUpdate = true;
    this.fireflies.material.opacity = 0.75 + Math.sin(t * 2.5) * 0.25;
  }

  /** Schiebt einen Kreis (Spieler/Gegner) aus Hindernissen und hält ihn im Spielfeld. */
  resolveCollision(pos, radius) {
    for (const o of this.obstacles) {
      const dx = pos.x - o.x, dz = pos.z - o.z;
      const d = Math.hypot(dx, dz), min = o.r + radius;
      if (d < min && d > 0.0001) {
        pos.x = o.x + (dx / d) * min;
        pos.z = o.z + (dz / d) * min;
      }
    }
    const b = this.bounds;
    pos.x = Math.max(b.minX + 1, Math.min(b.maxX - 1, pos.x));
    pos.z = Math.max(b.minZ + 1, Math.min(b.maxZ - 1, pos.z));
  }

  /**
   * Bäume zwischen Kamera und Figur werden halb durchsichtig,
   * damit man die Figur (und Gegner) immer sieht.
   */
  updateFading(dt, target) {
    for (const T of this.treeSets) T.updateFading(dt, target);
    for (const f of this.fadeables) {
      const dz = f.z - target.z;            // Kamera steht auf der +Z-Seite
      const hides = dz > -1 && dz < 7 && Math.abs(f.x - target.x) < f.r + 0.6;
      const goal = hides ? 0.28 : 1;
      if (Math.abs(f.opacity - goal) < 0.01) continue;
      f.opacity += (goal - f.opacity) * Math.min(1, dt * 8);
      for (const m of f.mats) {
        m.opacity = f.opacity;
        m.depthWrite = f.opacity > 0.95;
      }
    }
  }

  /** Gebiet entfernen (beim Reisen) und Speicher freigeben */
  dispose() {
    for (const f of this.disposers) f();
    this.atmosphere?.dispose();
    this.scene.remove(this.root);
    this.root.traverse((o) => {
      if (o.geometry) o.geometry.dispose();
      if (o.material) (Array.isArray(o.material) ? o.material : [o.material]).forEach((m) => m.dispose());
    });
  }

  /** Lässt den Sonnenschatten dem Spieler folgen (spart Schattenauflösung). */
  followTarget(target) {
    // Schattenbereich etwas in Blickrichtung vor die Figur schieben (dort sieht man mehr vom Boden)
    let focus = target;
    if (this._cam && SHADOW_AHEAD) {
      const f = this._cam.getWorldDirection(_ahead);
      f.y = 0;
      if (f.lengthSq() > 1e-4) focus = f.normalize().multiplyScalar(SHADOW_AHEAD).add(target);
    }
    const p = snapToShadowTexels(focus, (this.shadowSpan * 2) / this.sun.shadow.mapSize.x, this.snapShadow ?? true, this.sunOffset);
    this.sun.position.copy(p).add(this.sunOffset);
    this.sun.target.position.copy(p);
    if (this.atmosphere) this.atmosphere.focus.copy(target);
    else if (this.clearings) this._updateMood(target.z);
    if (this.cullables) this._updateDetail(target);
  }

  /** Funkelwald: Nebelfarbe & Licht weich an die aktuelle Zone anpassen */
  _updateMood(z) {
    const L = this.zoneAt(z).light, k = 0.03;
    this._fogCol ||= new THREE.Color();
    this._fogCol.setHex(L.fog);
    this.scene.fog.color.lerp(this._fogCol, k);
    this.scene.background.lerp(this._fogCol, k);
    this.hemi.intensity += (L.hemi - this.hemi.intensity) * k;
    this.sun.intensity += (L.sun - this.sun.intensity) * k;
  }
}

// --- kleine Helfer ---------------------------------------------------------

/** Richtung zur Sonne (relativ zur Figur): tief von links vorne -> lange, weiche Schatten */
const SUN_OFFSET = new THREE.Vector3(-17, 17, 11);

/**
 * Schattenkamera auf ihr eigenes Texelraster einrasten.
 * Die Schattenkarte liegt schräg (in Sonnenrichtung) über der Welt: Ihr Raster verläuft entlang
 * der Achsen der Sonnenkamera, nicht entlang Welt-x/z. Früher wurde in Welt-x/z gerundet – dadurch
 * verschob sich das Raster bei jedem Schritt um Bruchteile eines Texels und alle Schattenkanten
 * (vor allem auf kleinen Dingen wie Truhen) krochen und flimmerten beim Laufen.
 * Jetzt: Position in die Achsen der Sonnenkamera zerlegen, dort auf ganze Texel runden, zurückrechnen.
 * mode: true = richtig einrasten, 'alt' = altes Verhalten (für Vorher/Nachher), false = gar nicht.
 */
const _bases = new Map();
function lightBasis(offset) {
  const key = offset.toArray().join();
  if (!_bases.has(key)) {
    const m = new THREE.Matrix4().lookAt(offset, new THREE.Vector3(), new THREE.Vector3(0, 1, 0));
    const b = { x: new THREE.Vector3(), y: new THREE.Vector3(), z: new THREE.Vector3() };
    m.extractBasis(b.x, b.y, b.z);
    _bases.set(key, b);
  }
  return _bases.get(key);
}
const _snapped = new THREE.Vector3();
export function snapToShadowTexels(target, step, mode = true, offset = SUN_OFFSET) {
  if (mode === false) return _snapped.set(target.x, 0, target.z);
  if (mode === 'alt') return _snapped.set(Math.round(target.x / step) * step, 0, Math.round(target.z / step) * step);
  const B = lightBasis(offset), t = _snapped.set(target.x, 0, target.z);
  const u = Math.round(t.dot(B.x) / step) * step, v = Math.round(t.dot(B.y) / step) * step, w = t.dot(B.z);
  return t.copy(B.x).multiplyScalar(u).addScaledVector(B.y, v).addScaledVector(B.z, w);
}

let _glow = null;
/** Runder, weicher Leuchtpunkt als Textur (für Glühwürmchen und Funken) */
export function glowTexture() {
  if (_glow) return _glow;
  const cv = document.createElement('canvas'); cv.width = cv.height = 64;
  const g = cv.getContext('2d');
  const grd = g.createRadialGradient(32, 32, 0, 32, 32, 32);
  grd.addColorStop(0, 'rgba(255,255,255,1)');
  grd.addColorStop(0.3, 'rgba(255,255,255,0.6)');
  grd.addColorStop(1, 'rgba(255,255,255,0)');
  g.fillStyle = grd; g.fillRect(0, 0, 64, 64);
  _glow = new THREE.CanvasTexture(cv);
  return _glow;
}
