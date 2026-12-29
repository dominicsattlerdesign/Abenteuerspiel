import { ravineZ } from '../data/forestDetail.js';
import * as THREE from 'three';
import { ToonMaterial, toon, puddleMaterial, PUDDLE_TIME } from './Materials.js';
import { PALETTE as P } from '../data/palette.js';
import { VILLAGE, doorOf, streamZ } from '../data/areas.js';
import { forestPathX } from '../data/forest.js';
import { VILLAGE_PATHS, PLAZA_LOOK, PATH_LOOK } from '../data/village.js';
import { buildVillagePaths } from './VillagePaths.js';
import { Models } from './Models.js';
import { GROUND_TILE, GROUND_PATH_EDGE } from '../data/graphics.js';

/**
 * Boden eines Gebiets:
 *  - innerhalb des Spielfelds fast flach (Figuren laufen auf y = 0),
 *    außerhalb sanfte Hügel, die das Gebiet wie ein Tal einrahmen
 *  - Farben per Vertex-Farbe: sonniges/schattiges Gras, Erdwege, Ränder
 *  - Dorf: gepflasterter Platz (gezeichnete Pflaster-Textur), Bach mit
 *    animiertem Wasser (Schaum, Glitzern) und Holzbrücke
 */
export class Terrain {
  constructor(world) {
    this.world = world;
    this.village = world.areaId === 'village';
    this.ravine = world.area.ravine || null;
    this.root = world.root;
    this._buildPathGraph();
    this._buildGround();
    if (this.village) {
      this._buildPlaza();
      buildVillagePaths(this);     // Pflastersteine auf den Hauptwegen, Pfützen in den Wagenspuren
      this._buildStream();
      this._buildBridge();
    }
    if (this.ravine) this._buildRavine();
  }

  // ---------------------------------------------------------------------------
  //  Schlucht mit Bach (Funkelwald, src/data/forestDetail.js → ravine)
  // ---------------------------------------------------------------------------
  /** Mittellinie der Schlucht bei x */
  ravineZ(x) { return ravineZ(this.ravine, x); }
  /** Abstand zur Mitte der Schlucht (99 = keine Schlucht) */
  ravineDist(x, z) { return this.ravine ? Math.abs(z - this.ravineZ(x)) : 99; }
  /** x der Brücke: dort, wo der Weg die Schlucht kreuzt */
  get bridgeX() {
    if (this._bx !== undefined) return this._bx;
    const px = this.world.area.pathX;
    let x = px(this.ravine.z);
    for (let i = 0; i < 4; i++) x = px(this.ravineZ(x));
    return (this._bx = x);
  }

  _buildRavine() {
    const R = this.ravine, b = this.world.bounds, W = this.world;
    // Wasser: Band entlang der Mittellinie, etwas über dem Grund
    const x0 = b.minX - 40, x1 = b.maxX + 40, steps = 140, hw = R.water + 0.35;
    const pos = [], uv = [], idx = [];
    for (let i = 0; i <= steps; i++) {
      const x = x0 + (x1 - x0) * (i / steps), z = this.ravineZ(x);
      const dz = this.ravineZ(x + 0.1) - this.ravineZ(x - 0.1), len = Math.hypot(0.2, dz);
      const nx = -dz / len, nz = 0.2 / len;
      pos.push(x - nx * hw, 0, z - nz * hw, x + nx * hw, 0, z + nz * hw);
      uv.push(x * 0.25, 0, x * 0.25, 1);
      if (i < steps) { const a = i * 2; idx.push(a, a + 1, a + 2, a + 1, a + 3, a + 2); }
    }
    const geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
    geo.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
    geo.setIndex(idx);
    geo.computeVertexNormals();
    this.waterMat = waterMaterial();
    const water = new THREE.Mesh(geo, this.waterMat);
    water.position.y = -R.depth + 0.32;
    water.name = 'ravineWater';
    this.root.add(water);
    // Nicht hineinfallen: Kreise entlang beider Kanten, Lücke nur auf der Brücke (Geländer aus Kreisen)
    const bx = this.bridgeX, half = R.bridge.half;
    for (let x = b.minX - 1; x <= b.maxX + 1; x += 0.5) {
      if (Math.abs(x - bx) < half + 0.05) continue;
      for (const s of [-1, 1]) W.obstacles.push({ x, z: this.ravineZ(x) + s * (R.top - 0.35), r: 0.45 });
    }
    const zc = this.ravineZ(bx);
    for (let z = zc - R.top - 0.2; z <= zc + R.top + 0.2; z += 0.45) {
      for (const s of [-1, 1]) W.obstacles.push({ x: bx + s * (half + 0.42), z, r: 0.38 });
    }
    // Brücke trägt die Figur: Lauffläche auf dem Stamm, an den Enden sanft auf Bodenhöhe
    W.walkways.push((x, z) => {
      if (Math.abs(x - bx) > half + 0.15) return -Infinity;
      const d = Math.abs(z - this.ravineZ(bx));
      if (d > R.top + 1.6) return -Infinity;
      return R.bridge.height * (1 - smooth(R.top - 0.3, R.top + 1.6, d));
    });
  }

  // ---------------------------------------------------------------------------
  //  Wege
  // ---------------------------------------------------------------------------

  /** Dorf: Wege als Liniensegmente vom Platz zu jeder Haustür, zum Portal und zur Brücke */
  _buildPathGraph() {
    this.segments = [];
    if (!this.village) return;
    const seg = (a, b, w = 1.5, paved = false) => this.segments.push({ a, b, w, paved });
    const V = VILLAGE, portal = this.world.area.portal;
    for (const b of V.buildings) {
      const d = doorOf(b, 0.3), out = doorOf(b, 2.2);
      seg(d, out, 1.1);
      // Weg knickt zum Platz hin ab (sieht natürlicher aus als eine Gerade)
      const dir = Math.hypot(out.x, out.z) || 1;
      const edge = { x: (out.x / dir) * (V.plaza.r - 0.5), z: (out.z / dir) * (V.plaza.r - 0.5) };
      seg(out, edge, 1.3);
    }
    seg({ x: 0, z: -V.plaza.r + 0.5 }, { x: portal.x, z: portal.z }, 1.6, true);   // Nordweg zum Portal (gepflastert)
    seg({ x: 0, z: V.plaza.r - 0.5 }, { x: V.stream.bridgeX, z: streamZ(0) - 2 }, 1.6, true); // Südweg zur Brücke
    const fz = V.fields.z, south = streamZ(0) + 2;
    seg({ x: V.stream.bridgeX, z: south }, { x: 0, z: 26 }, 1.4, true);
    seg({ x: 0, z: fz - V.fields.d / 2 - 1 }, { x: V.fields.x + V.fields.w / 2, z: fz - V.fields.d / 2 - 1 }, 1.1);
    seg({ x: 0, z: 22 }, { x: 14, z: 23 }, 1.1);
    // Wege in die neuen Viertel (src/data/village.js)
    for (const p of VILLAGE_PATHS) {
      for (let i = 1; i < p.pts.length; i++) {
        const [ax, az] = p.pts[i - 1], [bx, bz] = p.pts[i];
        seg({ x: ax, z: az }, { x: bx, z: bz }, p.w, !!p.paved);
      }
    }
  }

  /** Abstand zum nächsten Weg (Dorf: Wege + Platz; Wald: gewundener Hauptweg + Lichtungen) */
  pathDist(x, z) {
    if (this.village) {
      let d = Math.hypot(x, z) - VILLAGE.plaza.r;
      for (const s of this.segments) d = Math.min(d, segDist(x, z, s.a, s.b) - s.w);
      return d;
    }
    const A = this.world.area;
    let d = Math.abs(x - (A.pathX || forestPathX)(z)) - 1.6;
    if (A.pathEnd !== undefined && z < A.pathEnd) d += (A.pathEnd - z) * 2;   // Weg endet (z. B. im Tempel)
    for (const c of this.world.clearings || []) d = Math.min(d, Math.hypot(x - c.x, z - c.z) - c.r);
    // Nebenwege eines Gebiets (area.paths: [{ a: {x, z}, b: {x, z}, w }], z. B. zur Oase)
    for (const s of this.world.area.paths || []) d = Math.min(d, segDist(x, z, s.a, s.b) - s.w);
    return d;
  }

  /** Dorf: liegt (x, z) auf einem gepflasterten Weg? Wie stark in einer Wagenspur (0…1)? */
  _wayInfo(x, z) {
    let best = 99, paved = false, rut = 0;
    for (const s of this.segments) {
      const dx = s.b.x - s.a.x, dz = s.b.z - s.a.z, L = Math.hypot(dx, dz) || 1;
      const t = ((x - s.a.x) * dx + (z - s.a.z) * dz) / L;
      const side = ((x - s.a.x) * dz - (z - s.a.z) * dx) / L;
      const d = segDist(x, z, s.a, s.b) - s.w;
      if (d < best) { best = d; paved = s.paved; }
      if (!s.paved && s.w >= PATH_LOOK.rutMinWidth && t > 0 && t < L) {
        rut = Math.max(rut, 1 - smooth(0.05, 0.17, Math.abs(Math.abs(side) - s.w * PATH_LOOK.rutOffset)));
      }
    }
    return { paved: paved && best < 0.1, rut };
  }

  /** Abstand zur Mitte des Bachs (nur Dorf) */
  streamDist(x, z) { return this.village ? Math.abs(z - streamZ(x)) : 99; }

  /** Liegt der Punkt im/am Wasser (oder in der Schlucht)? (keine Deko, kein Gras) */
  isWet(x, z, pad = 0) {
    if (this.ravine && this.ravineDist(x, z) < this.ravine.top + 0.3 + pad) return true;
    return this.streamDist(x, z) < VILLAGE.stream.width / 2 + 0.5 + pad;
  }

  /** Feld-Rechteck im Dorf */
  inField(x, z, pad = 0) {
    if (!this.village) return false;
    const F = VILLAGE.fields;
    return Math.abs(x - F.x) < F.w / 2 + pad && Math.abs(z - F.z) < F.d / 2 + pad;
  }

  // ---------------------------------------------------------------------------
  //  Höhe
  // ---------------------------------------------------------------------------

  /** Bodenhöhe an (x, z). Im Spielfeld ≈ 0, außerhalb sanft ansteigende Hügel. */
  heightAt(x, z) {
    const out = -this.world._insideDist(x, z); // > 0 außerhalb
    // feine Unebenheit (Gebiete können sie abschalten: area.groundNoise = 0, z. B. Wüste – auf einfarbigem
    // Sand machen schon wenige Zentimeter mit dem Toon-Licht harte Hell-Dunkel-Stufen)
    let h = (fbm(x * 0.08, z * 0.08) - 0.5) * (this.world.area.groundNoise ?? 0.08);
    if (this.world.area.outerHeight) h += this.world.area.outerHeight(x, z, out, fbm, smooth);   // z. B. Dünen
    else if (out > -2) {
      const k = smooth(-2, 16, out);
      h += k * k * (3.5 + fbm(x * 0.05 + 3, z * 0.05 - 2) * 5);
    }
    if (this.ravine) {
      // Schlucht: steile Wände, flacher Grund
      const d = this.ravineDist(x, z), R = this.ravine;
      if (d < R.top) h -= R.depth * (1 - smooth(R.floor, R.top, d)) ** 0.8;
    }
    // Gebiete können Mulden und Spalten eingraben (area.heightAdd, z. B. Schluchten und Seemulde der Frostzinnen)
    if (this.world.area.heightAdd) h += this.world.area.heightAdd(x, z, smooth);
    if (this.village) {
      // Bachbett: Ufer fallen zum Wasser hin ab
      const sd = this.streamDist(x, z), hw = VILLAGE.stream.width / 2;
      const bank = 1 - smooth(hw - 0.4, hw + 1.1, sd);
      h = h * (1 - bank) - bank * 0.7;
    }
    return h;
  }

  // ---------------------------------------------------------------------------
  //  Boden-Mesh
  // ---------------------------------------------------------------------------

  _buildGround() {
    const w = this.world, pad = 44;
    const gw = w.w + pad * 2, gl = w.l + pad * 2;
    const res = this.village ? 0.7 : this.ravine ? 0.8 : 1.1;   // Schlucht braucht ein feineres Netz
    const nx = Math.ceil(gw / res), nz = Math.ceil(gl / res);
    const geo = new THREE.PlaneGeometry(gw, gl, nx, nz);
    geo.rotateX(-Math.PI / 2);
    geo.translate(w.cx, 0, w.cz);
    const pos = geo.attributes.position;
    // Zwei Farben je Bodenpunkt (Gras-Seite und Weg-Seite) + ein Weg-Anteil, der linear über mehrere Punkte läuft.
    // Der Shader setzt den Wegrand daraus pro Bildpunkt (scharf statt über 1,5 m verwaschen), siehe pathEdgeShader.
    const colors = new Float32Array(pos.count * 3), pathColors = new Float32Array(pos.count * 3), pathMask = new Float32Array(pos.count);
    const C = (hex) => new THREE.Color(hex);
    // Bodenfarben: Gebiete können eigene mitbringen (area.ground, z. B. Schnee oder Sand)
    const G = w.area.ground || {};
    const gLight = C(G.light ?? P.grassLight), gMid = C(G.mid ?? P.grass), gDark = C(G.dark ?? P.grassDark);
    const dirt = C(G.path ?? P.dirt), dirtDark = C(G.pathDark ?? P.dirtDark), mud = G.mud != null ? C(G.mud) : C(P.dirtDark).lerp(C(P.stoneDark), 0.4);
    const joint = C(PATH_LOOK.joint);
    const furrowA = C(P.dirtDark), furrowB = C(P.dirt).lerp(C(P.dirtDark), 0.4);
    const soft = w.area.pathSoft || 0;          // breiterer, weicher Wegrand (z. B. Wüste ohne Gras am Rand)
    const E = GROUND_PATH_EDGE;
    const c = new THREE.Color(), t = new THREE.Color(), base = new THREE.Color();
    // alles, was nach dem Weg kommt (Ufer, Feld, Schlucht, Gebietsfarbe, Rand) – für Gras- und Weg-Seite gleich
    const finish = (c, x, z, n2, p) => {
      if (this.village) {
        // Ufer: feuchte Erde
        const sd = this.streamDist(x, z), hw = VILLAGE.stream.width / 2;
        c.lerp(mud, 1 - smooth(hw, hw + 0.9 + n2 * 0.5, sd));
        // Feld: Furchen
        if (this.inField(x, z)) {
          const F = VILLAGE.fields, rows = Math.sin((z - F.z) * 3.4) * 0.5 + 0.5;
          c.copy(furrowA).lerp(furrowB, rows);
        }
      }
      if (this.ravine) {
        // Schlucht: dunkler, feuchter Grund und Steinwände
        const d = this.ravineDist(x, z), R = this.ravine;
        c.lerp(mud, 1 - smooth(R.floor - 0.4, R.top - 0.2, d));
        c.lerp(gDark, (1 - smooth(R.top - 0.2, R.top + 1.2, d)) * 0.5);
      }
      // Gebiete können den Boden zusätzlich einfärben (area.groundTint, z. B. Sandrippeln)
      w.area.groundTint?.(x, z, c, fbm, smooth, p);
      // Rand des Spielfelds etwas dunkler/kühler (Hügel im Abendlicht)
      const out = -w._insideDist(x, z);
      c.lerp(gDark, smooth(0, 14, out) * 0.45);
    };
    for (let i = 0; i < pos.count; i++) {
      const x = pos.getX(i), z = pos.getZ(i);
      // Gras: große sonnige/schattige Flecken + feine Sprenkel
      const n1 = fbm(x * 0.07, z * 0.07), n2 = fbm(x * 0.35 + 9, z * 0.35);
      base.copy(gMid).lerp(gLight, smooth(0.45, 0.75, n1) * 0.85);
      base.lerp(gDark, smooth(0.55, 0.85, 1 - n1) * 0.55);
      base.lerp(n2 > 0.5 ? gLight : gDark, Math.abs(n2 - 0.5) * 0.35);
      // Erdwege mit leicht ausgefranstem Rand: Mitte des Rands bei pd = E.center, Anteil linear über E.ramp Meter
      const pd = this.pathDist(x, z) + (n2 - 0.5) * 0.7;
      const m = THREE.MathUtils.clamp(0.5 - (pd - E.center) / (E.ramp + soft * 2), 0, 1);
      pathMask[i] = m;
      c.copy(base); finish(c, x, z, n2, 0);
      colors.set([c.r, c.g, c.b], i * 3);
      if (m > 0) {
        t.copy(dirt).lerp(dirtDark, smooth(0.3, 0.8, fbm(x * 0.5, z * 0.5)) * 0.45);
        if (this.village) {
          // Wagenspuren in Erdwegen, dunkle Fugen-Erde unter Pflaster
          const W = this._wayInfo(x, z);
          if (W.paved) t.lerp(joint, 0.75);
          else t.lerp(dirtDark, W.rut * 0.6);
        }
        finish(t, x, z, n2, 1);
      } else t.copy(c);
      pathColors.set([t.r, t.g, t.b], i * 3);
      pos.setY(i, this.heightAt(x, z));
    }
    geo.setAttribute('pathColor', new THREE.BufferAttribute(pathColors, 3));
    geo.setAttribute('pathMask', new THREE.BufferAttribute(pathMask, 1));
    geo.setAttribute('color', new THREE.BufferAttribute(colors, 3));
    geo.computeVertexNormals();
    // In Kacheln schneiden (Normalen/Farben vorher auf der ganzen Fläche → keine Nähte): Die Kamera sieht nur einen
    // kleinen Ausschnitt, und unsichtbare Kacheln fallen beim Zeichnen weg. Als eine Fläche liefen im Dorf jedes Bild
    // ~170 000 Dreiecke durch die Grafikkarte – auf Handys der größte Einzelposten.
    const mat = new ToonMaterial({ vertexColors: true });
    const edge = E.width + soft * 0.3;
    mat.onBeforeCompile = (sh) => pathEdgeShader(sh, edge);
    mat.customProgramCacheKey = () => `ground|${edge}`;
    const step = Math.max(4, Math.round(GROUND_TILE / res));
    for (const tile of splitGrid(geo, nx, nz, step)) {
      const ground = new THREE.Mesh(tile, mat);
      ground.receiveShadow = true;
      ground.name = 'ground';
      this.root.add(ground);
    }
    geo.dispose();
  }

  // ---------------------------------------------------------------------------
  //  Dorfplatz
  // ---------------------------------------------------------------------------

  _buildPlaza() {
    if (Models.has('dorfplatz')) return this._buildPlazaModel();
    const R = VILLAGE.plaza.r;
    const tex = cobbleTexture();
    tex.wrapS = tex.wrapT = THREE.RepeatWrapping;
    tex.repeat.set(R / 1.3, R / 1.3);
    const geo = new THREE.CircleGeometry(R, 48);
    geo.rotateX(-Math.PI / 2);
    const mat = new ToonMaterial({ map: tex, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2 });
    const plaza = new THREE.Mesh(geo, mat);
    plaza.position.y = 0.02;
    plaza.receiveShadow = true;
    this.root.add(plaza);
    // Randsteine rund um den Platz
    const n = Math.round(R * Math.PI * 2 / 0.42);
    const curb = new THREE.InstancedMesh(new THREE.DodecahedronGeometry(0.24, 0), toon(0xffffff), n);
    const m = new THREE.Matrix4(), q = new THREE.Quaternion(), e = new THREE.Euler(), s = new THREE.Vector3(), p = new THREE.Vector3();
    const col = new THREE.Color();
    for (let i = 0; i < n; i++) {
      const a = (i / n) * Math.PI * 2;
      p.set(Math.cos(a) * R, 0.02, Math.sin(a) * R);
      e.set(Math.random(), Math.random() * 6, Math.random());
      s.set(0.9 + Math.random() * 0.4, 0.45, 0.9 + Math.random() * 0.3);
      curb.setMatrixAt(i, m.compose(p, q.setFromEuler(e), s));
      curb.setColorAt(i, col.setHex(P.stone).lerp(col.clone().setHex(P.stoneDark), Math.random() * 0.3));
    }
    curb.receiveShadow = true;
    this.root.add(curb);
  }

  /** Dorfplatz aus Blender: einzelne Steine, Fugen mit Moos, Randsteine, Pfützen, Grasbüschel (ohne Kontur) */
  _buildPlazaModel() {
    const m = Models.create('dorfplatz');
    const P = VILLAGE.plaza;
    m.object.position.set(P.x, 0, P.z);
    m.object.traverse((o) => {
      if (!o.isMesh) return;
      o.receiveShadow = true;
      o.castShadow = false;
      if (/puddle/.test(o.material.name)) {
        // Pfütze: spiegelt den hellen Himmel, leicht durchscheinend
        o.material = puddleMaterial(PLAZA_LOOK);
        o.renderOrder = 1;
      }
    });
    this.root.add(m.object);   // 5 Meshes (Steine, Fugen, Rand, Pfützen, Gras) – Farben pro Ecke bleiben erhalten
  }

  // ---------------------------------------------------------------------------
  //  Bach + Brücke
  // ---------------------------------------------------------------------------

  _buildStream() {
    const S = VILLAGE.stream, b = this.world.bounds;
    const x0 = b.minX - 40, x1 = b.maxX + 40, steps = 160;
    const pos = [], uv = [], idx = [];
    const hw = S.width / 2 + 0.25;
    for (let i = 0; i <= steps; i++) {
      const x = x0 + (x1 - x0) * (i / steps), z = streamZ(x);
      // Normale der Mittellinie (Bach bleibt gleich breit, auch in Kurven)
      const dz = streamZ(x + 0.1) - streamZ(x - 0.1), len = Math.hypot(0.2, dz);
      const nx = -dz / len, nz = 0.2 / len;
      pos.push(x - nx * hw, 0, z - nz * hw, x + nx * hw, 0, z + nz * hw);
      uv.push(x * 0.25, 0, x * 0.25, 1);
      if (i < steps) { const a = i * 2; idx.push(a, a + 1, a + 2, a + 1, a + 3, a + 2); }
    }
    const geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
    geo.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
    geo.setIndex(idx);
    geo.computeVertexNormals();
    this.waterMat = waterMaterial();
    const water = new THREE.Mesh(geo, this.waterMat);
    water.position.y = -0.32;
    water.receiveShadow = false;
    this.root.add(water);
    // Kollision: Kreise entlang des Bachs, Lücke an der Brücke
    for (let x = b.minX - 1; x <= b.maxX + 1; x += 0.9) {
      if (Math.abs(x - S.bridgeX) < 1.7) continue;
      this.world.obstacles.push({ x, z: streamZ(x), r: S.width / 2 + 0.15 });
    }
    // Ufersteine
    const rocks = [];
    for (let x = b.minX - 6; x < b.maxX + 6; x += 0.7 + Math.random() * 1.4) {
      if (Math.abs(x - S.bridgeX) < 2.4) continue;
      const side = Math.random() < 0.5 ? -1 : 1;
      rocks.push({ x, z: streamZ(x) + side * (S.width / 2 + Math.random() * 0.4), s: 0.2 + Math.random() * 0.35 });
    }
    const inst = new THREE.InstancedMesh(new THREE.DodecahedronGeometry(1, 0), toon(P.stone), rocks.length);
    const m = new THREE.Matrix4(), q = new THREE.Quaternion(), e = new THREE.Euler(), sc = new THREE.Vector3(), p = new THREE.Vector3();
    const col = new THREE.Color();
    rocks.forEach((r, i) => {
      p.set(r.x, this.heightAt(r.x, r.z) + r.s * 0.2, r.z);
      e.set(Math.random(), Math.random() * 6, 0);
      inst.setMatrixAt(i, m.compose(p, q.setFromEuler(e), sc.set(r.s * 1.3, r.s * 0.7, r.s)));
      inst.setColorAt(i, col.setHex(P.stone).lerp(col.clone().setHex(P.stoneDark), 0.2 + Math.random() * 0.6));
    });
    inst.castShadow = inst.receiveShadow = true;
    this.root.add(inst);
  }

  _buildBridge() {
    const S = VILLAGE.stream, x = S.bridgeX, z = streamZ(x);
    const g = new THREE.Group();
    const len = S.width + 2.8, wid = 2.6, n = 11;
    const plankC = [P.wood, 0x9a7650, 0x84643e];
    // Gewölbte Planken quer zum Bach
    for (let i = 0; i < n; i++) {
      const k = i / (n - 1) - 0.5;
      const plank = new THREE.Mesh(new THREE.BoxGeometry(wid, 0.12, len / n - 0.04), toon(plankC[i % 3]));
      plank.position.set((Math.random() - 0.5) * 0.08, 0.05 + (1 - (k * 2) ** 2) * 0.32, k * len);
      plank.rotation.x = -k * 0.55;
      plank.rotation.y = (Math.random() - 0.5) * 0.04;
      g.add(plank);
    }
    // Tragbalken + Geländer
    const beamMat = toon(P.woodDark);
    for (const sx of [-1, 1]) {
      const beam = new THREE.Mesh(new THREE.BoxGeometry(0.18, 0.22, len + 0.2), beamMat);
      beam.position.set(sx * (wid / 2 - 0.15), -0.05, 0);
      g.add(beam);
      const posts = [-0.5, -0.17, 0.17, 0.5];
      for (const k of posts) {
        const y = 0.05 + (1 - (k * 2) ** 2) * 0.32;
        const post = new THREE.Mesh(new THREE.BoxGeometry(0.16, 0.9, 0.16), beamMat);
        post.position.set(sx * (wid / 2 + 0.02), y + 0.45, k * len);
        g.add(post);
        const cap = new THREE.Mesh(new THREE.SphereGeometry(0.13, 6, 4), toon(P.wood));
        cap.position.set(sx * (wid / 2 + 0.02), y + 0.95, k * len);
        g.add(cap);
      }
      // Geländer als gebogene Latten zwischen den Pfosten
      for (let j = 0; j < posts.length - 1; j++) {
        const a = posts[j], b = posts[j + 1];
        const ya = 0.05 + (1 - (a * 2) ** 2) * 0.32 + 0.78, yb = 0.05 + (1 - (b * 2) ** 2) * 0.32 + 0.78;
        const dl = (b - a) * len;
        const rail = new THREE.Mesh(new THREE.BoxGeometry(0.1, 0.1, Math.hypot(dl, yb - ya) + 0.1), toon(P.wood));
        rail.position.set(sx * (wid / 2 + 0.02), (ya + yb) / 2, ((a + b) / 2) * len);
        rail.rotation.x = -Math.atan2(yb - ya, dl);
        g.add(rail);
      }
    }
    g.traverse((o) => { if (o.isMesh) o.castShadow = o.receiveShadow = true; });
    g.position.set(x, 0, z);
    this.root.add(g);
    // Geländer: Kollision, damit man nicht seitlich ins Wasser läuft
    for (const sx of [-1, 1]) for (const k of [-0.5, 0, 0.5]) {
      this.world.obstacles.push({ x: x + sx * (wid / 2 + 0.25), z: z + k * len, r: 0.3 });
    }
  }

  update(t) { PUDDLE_TIME.value = t; if (this.waterMat) this.waterMat.uniforms.uTime.value = t; }
}

// -----------------------------------------------------------------------------
//  Wasser-Shader: Strömung, heller Schaum am Ufer, Glitzerpunkte im Sonnenlicht
// -----------------------------------------------------------------------------
export function waterMaterial(radial = false) {
  return new THREE.ShaderMaterial({
    defines: radial ? { RADIAL: 1 } : {},
    fog: true,
    transparent: true,
    depthWrite: false,
    uniforms: THREE.UniformsUtils.merge([THREE.UniformsLib.fog, {
      uTime: { value: 0 },
      uDeep: { value: new THREE.Color(P.waterDeep) },
      uShallow: { value: new THREE.Color(P.water) },
      uFoam: { value: new THREE.Color(P.cream) },
    }]),
    vertexShader: /* glsl */`
      #include <common>
      #include <fog_pars_vertex>
      varying vec2 vUv;
      varying vec3 vWorld;
      void main() {
        vUv = uv;
        vec4 wp = modelMatrix * vec4(position, 1.0);
        vWorld = wp.xyz;
        vec4 mvPosition = viewMatrix * wp;
        gl_Position = projectionMatrix * mvPosition;
        #include <fog_vertex>
      }`,
    fragmentShader: /* glsl */`
      #include <common>
      #include <fog_pars_fragment>
      uniform float uTime;
      uniform vec3 uDeep, uShallow, uFoam;
      varying vec2 vUv;
      varying vec3 vWorld;
      float h21(vec2 p) { return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }
      float vnoise(vec2 p) {
        vec2 i = floor(p), f = fract(p); f = f * f * (3.0 - 2.0 * f);
        return mix(mix(h21(i), h21(i + vec2(1, 0)), f.x), mix(h21(i + vec2(0, 1)), h21(i + vec2(1, 1)), f.x), f.y);
      }
      void main() {
        #ifdef RADIAL
          float edge = length(vUv - 0.5) * 2.0;          // Brunnen: rund
        #else
          float edge = abs(vUv.y - 0.5) * 2.0;           // Bach: 0 Mitte .. 1 Ufer
        #endif
        vec2 flow = vec2(vWorld.x * 0.9 - uTime * 0.9, vWorld.z * 1.6);
        float n = vnoise(flow) * 0.6 + vnoise(flow * 2.3 + 7.0) * 0.4;
        vec3 col = mix(uDeep, uShallow, smoothstep(0.1, 0.95, edge) * 0.8 + n * 0.25);
        // Hellere Strömungsstreifen (Cartoon-Stufen)
        float band = step(0.62, vnoise(vec2(vWorld.x * 0.6 - uTime * 1.2, vWorld.z * 3.0)));
        col = mix(col, uShallow * 1.15, band * 0.35);
        // Schaum am Ufer, leicht wabernd
        float foamLine = 0.78 + (vnoise(vec2(vWorld.x * 1.5 - uTime * 0.8, uTime * 0.3)) - 0.5) * 0.18;
        float foam = step(foamLine, edge);
        col = mix(col, uFoam, foam * 0.9);
        // Glitzern: kleine Punkte, die auf- und abblitzen
        vec2 sp = vec2(vWorld.x * 4.0 - uTime * 2.2, vWorld.z * 4.0);
        float sparkle = step(0.965, h21(floor(sp))) * step(0.5, sin(uTime * 6.0 + h21(floor(sp) + 3.0) * 30.0));
        col += vec3(1.0, 0.95, 0.8) * sparkle * (1.0 - foam) * 1.4;
        gl_FragColor = vec4(col, 0.92);
        #include <fog_fragment>
      }`,
  });
}

// -----------------------------------------------------------------------------
//  Pflaster-Textur (Canvas): runde, leicht unregelmäßige Steine mit Fugen
// -----------------------------------------------------------------------------
function cobbleTexture() {
  const S = 256, cv = document.createElement('canvas');
  cv.width = cv.height = S;
  const g = cv.getContext('2d');
  const hex = (c) => '#' + c.toString(16).padStart(6, '0');
  g.fillStyle = hex(0xa58f78); // Fugen (warmes Graubraun)
  g.fillRect(0, 0, S, S);
  const base = new THREE.Color(P.stone), dark = new THREE.Color(P.stoneDark), warm = new THREE.Color(P.dirt);
  const rows = 6, size = S / rows;
  let seed = 7;
  const rnd = () => ((seed = (seed * 16807) % 2147483647) / 2147483647);
  for (let r = 0; r < rows; r++) {
    const off = (r % 2) * size * 0.5;
    for (let k = -1; k <= rows; k++) {
      const cx = k * size + off + (rnd() - 0.5) * 4, cy = r * size + size / 2 + (rnd() - 0.5) * 4;
      const c = base.clone().lerp(dark, rnd() * 0.35).lerp(warm, rnd() * 0.25);
      const w = size * (0.42 + rnd() * 0.04), h = size * (0.4 + rnd() * 0.05);
      for (const dx of [-S, 0, S]) {
        g.fillStyle = hex(c.getHex());
        roundRect(g, cx + dx - w, cy - h, w * 2, h * 2, size * 0.22);
        g.fill();
        // Licht oben links, Schatten unten rechts → leichte Wölbung
        g.fillStyle = 'rgba(255,248,230,0.22)';
        roundRect(g, cx + dx - w * 0.8, cy - h * 0.85, w * 1.2, h * 0.7, size * 0.15);
        g.fill();
      }
    }
  }
  const tex = new THREE.CanvasTexture(cv);
  tex.colorSpace = THREE.SRGBColorSpace;
  // Texturfilter: Grafikstufe (THREE.Texture.DEFAULT_ANISOTROPY, gesetzt in PostFX.setLevel)
  return tex;
}
function roundRect(g, x, y, w, h, r) {
  g.beginPath();
  g.moveTo(x + r, y); g.arcTo(x + w, y, x + w, y + h, r); g.arcTo(x + w, y + h, x, y + h, r);
  g.arcTo(x, y + h, x, y, r); g.arcTo(x, y, x + w, y, r); g.closePath();
}

// --- Helfer ---------------------------------------------------------------------
function segDist(x, z, a, b) {
  const dx = b.x - a.x, dz = b.z - a.z, l2 = dx * dx + dz * dz || 1;
  const t = Math.max(0, Math.min(1, ((x - a.x) * dx + (z - a.z) * dz) / l2));
  return Math.hypot(x - a.x - dx * t, z - a.z - dz * t);
}
export function smooth(a, b, v) {
  const t = Math.max(0, Math.min(1, (v - a) / (b - a)));
  return t * t * (3 - 2 * t);
}
function hash(x, z) { const s = Math.sin(x * 127.1 + z * 311.7) * 43758.5453; return s - Math.floor(s); }
function vnoise(x, z) {
  const ix = Math.floor(x), iz = Math.floor(z), fx = x - ix, fz = z - iz;
  const ux = fx * fx * (3 - 2 * fx), uz = fz * fz * (3 - 2 * fz);
  const a = hash(ix, iz), b = hash(ix + 1, iz), c = hash(ix, iz + 1), d = hash(ix + 1, iz + 1);
  return a + (b - a) * ux + (c - a) * uz + (a - b - c + d) * ux * uz;
}
/** Weiches Wert-Rauschen 0..1 (zwei Oktaven) */
export function fbm(x, z) { return vnoise(x, z) * 0.65 + vnoise(x * 2.1 + 5.2, z * 2.1 - 1.3) * 0.35; }

/**
 * Ein Gitter aus THREE.PlaneGeometry ((nx+1)×(nz+1) Punkte, zeilenweise) in Kacheln zu je `step` Feldern schneiden.
 * Alle Attribute (Lage, Normale, Farbe, UV) werden übernommen; Randpunkte gehören beiden Nachbarkacheln.
 */
/**
 * Boden-Shader: mischt Gras- und Wegfarbe pro Bildpunkt. Der Weg-Anteil kommt linear interpoliert an und wird hier
 * auf `edge` (Anteil um 0,5) zusammengezogen → scharfer, trotzdem weicher Toon-Rand (wie ein Distanzfeld).
 */
function pathEdgeShader(sh, edge) {
  sh.vertexShader = sh.vertexShader
    .replace('#include <common>', '#include <common>\nattribute vec3 pathColor; attribute float pathMask; varying vec3 vPathColor; varying float vPathMask;')
    .replace('#include <color_vertex>', '#include <color_vertex>\nvPathColor = pathColor; vPathMask = pathMask;');
  sh.fragmentShader = sh.fragmentShader
    .replace('#include <common>', '#include <common>\nvarying vec3 vPathColor; varying float vPathMask;')
    .replace('#include <color_fragment>', `diffuseColor.rgb *= mix(vColor, vPathColor, smoothstep(${(0.5 - edge).toFixed(3)}, ${(0.5 + edge).toFixed(3)}, vPathMask));`);
}

function splitGrid(geo, nx, nz, step) {
  const out = [], attrs = Object.entries(geo.attributes);
  for (let z0 = 0; z0 < nz; z0 += step) for (let x0 = 0; x0 < nx; x0 += step) {
    const z1 = Math.min(nz, z0 + step), x1 = Math.min(nx, x0 + step), w = x1 - x0 + 1, h = z1 - z0 + 1;
    const g = new THREE.BufferGeometry();
    for (const [name, a] of attrs) {
      const n = a.itemSize, arr = new a.array.constructor(w * h * n);
      for (let j = 0; j < h; j++) {
        const src = ((z0 + j) * (nx + 1) + x0) * n;
        arr.set(a.array.subarray(src, src + w * n), j * w * n);
      }
      g.setAttribute(name, new THREE.BufferAttribute(arr, n, a.normalized));
    }
    const idx = [];
    for (let j = 0; j < h - 1; j++) for (let i = 0; i < w - 1; i++) {
      const a = j * w + i, b = a + w, c = b + 1, d = a + 1;
      idx.push(a, b, d, b, c, d);   // gleiche Dreiecksrichtung wie THREE.PlaneGeometry
    }
    g.setIndex(idx);
    g.computeBoundingSphere(); g.computeBoundingBox();
    out.push(g);
  }
  return out;
}
