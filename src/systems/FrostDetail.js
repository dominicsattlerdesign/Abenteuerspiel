import * as THREE from 'three';
import { Models } from './Models.js';
import { Trees } from './Trees.js';
import { Quality } from './Quality.js';
import { instancePart } from './ForestDetail.js';
import { FROST_DETAIL } from '../data/frostDetail.js';
import { FROST, frostPathX } from '../data/frostzinnen.js';
import { PALETTE as P } from '../data/palette.js';

/**
 * Landschaft der Frostzinnen aus frostzinnen.glb (Werte: src/data/frostDetail.js):
 *  - verschneite Tannen, junge und tote Tannen, Felsen mit Schneekappen (Trees: Tafeln in der Ferne, ausblenden, wenn verdeckend)
 *  - Latschen, Baumstümpfe, umgestürzte Stämme, Schneewehen, Berggras, Eisbrocken (instanziert, in Abschnitte geteilt)
 *  - Bergbach: Eisränder an beiden Ufern, Steine, Holzsteg am Weg
 *  - Zäune auf den Bergwiesen, Wegkreuze am Weg
 *  - Eis-Materialien: leuchten auf höheren Stufen kühl von innen
 * Merkt sich Plätze für Tiere (rockSpots, treeSpots) und Schnee von Ästen.
 */
const rand = (a, b) => a + Math.random() * (b - a);

export class FrostDetail {
  constructor(world) {
    this.world = world;
    this.T = world.terrain;
    this.D = FROST_DETAIL;
    this.root = new THREE.Group(); this.root.name = 'frostDetail';
    world.root.add(this.root);
    this._m = new THREE.Matrix4(); this._q = new THREE.Quaternion(); this._e = new THREE.Euler();
    this._p = new THREE.Vector3(); this._s = new THREE.Vector3();
    this.rockSpots = []; this.treeSpots = []; this.logs = [];
    if (!Models.has('frostzinnen')) return;
    this._iceLook();
    if (this.T.ravine) this._brook();
    this.fires = [];   // { x, y, z, s } Flammen (FrostLife) und Wärmequellen (cold.js)
    this._fences();
    this._crosses();
    this._walls();
    this._pathProps();
    this.flora = this._flora();
    this._small();
  }

  _matrix(x, y, z, s, ry = Math.random() * 6.28, sy = s) {
    return this._m.compose(this._p.set(x, y, z), this._q.setFromEuler(this._e.set(0, ry, 0)), this._s.set(s, sy, s)).clone();
  }
  _instanced(part, mats, opts = {}) { return instancePart(this.root, opts.file || 'frostzinnen', part, mats, { prefix: 'fz', ...opts }); }
  _orte(part, mats, opts = {}) { return this._instanced(part, mats, { file: 'frostorte', shadow: true, ...opts }); }
  /** Drehung, bei der die lokale x-Achse eines Teils entlang des Wegs zeigt */
  _along(z) { return Math.atan2(1, frostPathX(z - 0.5) - frostPathX(z + 0.5)); }
  _obstacle(x, z, r) { if (this.world._insideDist(x, z) > 0.5) this.world.obstacles.push({ x, z, r }); }

  /** Eis (Wasserfall, Eisränder, Runen-Kristalle …): auf höheren Stufen leuchtet es kühl von innen */
  _iceLook() {
    const full = Quality.g.ice === 'full';
    for (const m of [...(Models.materials?.('frostzinnen') || []), ...(Models.materials?.('frostorte') || [])]) {
      if (!/^ice/i.test(m.name) || !m.emissive) continue;
      m.emissive.setHex(P.iceDeep);
      m.emissiveIntensity = full ? 0.38 : 0.18;
    }
  }

  /** Zufälliger Platz in einer Zone (etwas über den Rand hinaus, damit der Rand nicht leer wirkt) */
  _spot(zn, pad, reserved = true, wide = 6) {
    const B = this.world.bounds;
    for (let i = 0; i < 16; i++) {
      const x = rand(B.minX - wide, B.maxX + wide), z = rand(zn.to, zn.from);
      if (this.T.pathDist(x, z) < pad || this.T.isWet(x, z, 0.6)) continue;
      if (reserved && this.world._nearReserved(x, z)) continue;
      return { x, z, y: this.world.heightAt(x, z) };
    }
    return null;
  }

  // --- Tannen, Felsen (Trees) und Kleinzeug (instanziert) ---------------------------------
  _flora() {
    const T = new Trees(this.world.root, 'frostzinnen', 64);
    T.lights = { hemi: this.world.hemi, sun: this.world.sun, key: 'frostzinnen' };
    this.small = {};
    for (const zn of FROST.zones) {
      const area1000 = (FROST.width + 12) * (zn.from - zn.to) / 1000;
      for (const [kind, dens] of Object.entries(this.D.cover[zn.id] || {})) {
        const F = this.D.flora[kind];
        for (let i = 0, n = Math.round(dens * area1000); i < n; i++) {
          const p = this._spot(zn, F.r ? 2.4 : 0.6, true, F.tall ? 9 : 5);
          if (!p) continue;
          const inside = this.world._insideDist(p.x, p.z) > 0.5;
          if (F.r && !this.world.isClear(p.x, p.z, F.r * (F.tall ? 1 : 1.2))) continue;   // Abstand: src/data/areas.js → PLACEMENT
          const s = rand(...F.scale), ry = Math.random() * 6.28, v = F.parts[Math.floor(Math.random() * F.parts.length)];
          if (F.tall) {
            T.add(v, p.x, p.y - 0.05, p.z, s, ry, 0xffffff, !!F.fade && inside, 1.6 * s);
            if (kind === 'tanne' && inside) this.treeSpots.push({ x: p.x, z: p.z, s });
            if (kind === 'fels') this.rockSpots.push({ x: p.x, z: p.z, y: p.y, r: 0.9 * s });
          } else if (kind === 'stamm') {
            if (!inside || this.T.pathDist(p.x, p.z) < 4) continue;
            (this.small.fz_stamm ||= []).push(this._matrix(p.x, p.y - 0.08, p.z, s, ry));
            // Hindernisse entlang des Stamms (5 m lang, entlang der lokalen x-Achse)
            for (let k = -2; k <= 2; k++) this._obstacle(p.x + Math.cos(ry) * k * 1.1 * s, p.z - Math.sin(ry) * k * 1.1 * s, 0.4 * s);
            this.logs.push(p);
            continue;
          } else {
            const sy = kind === 'wehe' ? s * rand(0.7, 1.1) : s;
            (this.small[v] ||= []).push(this._matrix(p.x, p.y - (kind === 'wehe' ? 0.12 : 0.04), p.z, s, ry, sy));
            if (F.file) (this.smallFile ||= {})[v] = F.file;
          }
          if (F.r && inside) this._obstacle(p.x, p.z, F.r * s);
        }
      }
    }
    T.build();
    this.world.registerTrees?.(T);
    return T;
  }

  _small() {
    for (const [part, mats] of Object.entries(this.small)) {
      const thin = part === 'fz_gras';
      this._instanced(part, mats, { shadow: !thin && part !== 'fz_wehe', thin, sway: thin ? 0.05 : 0, file: this.smallFile?.[part] });
    }
  }

  // --- Bergbach -------------------------------------------------------------------------
  _brook() {
    const T = this.T, R = T.ravine, b = this.world.bounds, bx = T.bridgeX;
    const angle = (x) => Math.atan2(T.ravineZ(x + 0.5) - T.ravineZ(x - 0.5), 1);
    const yW = -R.depth + 0.32;
    const ice = [], rocks = [], banks = [], drifts = [];
    for (let x = b.minX - 12; x <= b.maxX + 12; x += rand(1.1, 2.0)) {
      const zc = T.ravineZ(x), a = angle(x), near = Math.abs(x - bx) < 2.2;
      for (const s of [-1, 1]) {
        // Eisränder: Platten am Wasserrand, ragen ein Stück über das Wasser
        if (Math.random() < 0.45) ice.push(this._matrix(x + rand(-0.4, 0.4), yW + 0.03, zc + s * (R.water - rand(0.0, 0.2)), rand(0.55, 0.95), -a + rand(-0.3, 0.3), 1));
        // Ufer: verschneite Felsen an der Böschung
        if (!near && Math.random() < 0.45) {
          const z = zc + s * rand(R.water + 0.3, R.top - 0.2);
          banks.push(this._matrix(x + rand(-0.5, 0.5), T.heightAt(x, z) - 0.25, z, rand(0.35, 0.6), Math.random() * 6));
        }
        if (!near && Math.random() < 0.3) {
          const z = zc + s * (R.top + rand(0.2, 1.0));
          drifts.push(this._matrix(x, T.heightAt(x, z) - 0.15, z, rand(0.5, 0.8), -a + (s > 0 ? Math.PI : 0), rand(0.5, 0.8)));
        }
      }
      if (Math.random() < 0.4) rocks.push(this._matrix(x, yW - 0.18, zc + rand(-R.water, R.water) * 0.8, rand(0.25, 0.45), Math.random() * 6, rand(0.35, 0.55)));
    }
    this._instanced('fz_eisrand', ice, { cull: 'view' });
    this._instanced('fz_fels_3', [...banks, ...rocks], { shadow: true });
    this._instanced('fz_wehe', drifts, {});
    // Holzsteg: der Weg führt drüber (Lauffläche und Geländer: Terrain._buildRavine)
    const zc = T.ravineZ(bx), span = (R.top + 1.4) * 2;
    const m = this._m.compose(this._p.set(bx, R.bridge.height - 0.05, zc), this._q.identity(), this._s.set(R.bridge.half / 0.85, 1, span / 5)).clone();
    this._instanced('fz_steg', [m], { shadow: true });
    this.water = { yW, bx, zc };
    // Wasser: kühler und dunkler als im Wald, mit Eisglanz
    const wm = T.waterMat;
    if (wm?.uniforms) {
      for (const k of ['uDeep', 'uColorDeep', 'deep']) wm.uniforms[k]?.value?.setHex?.(0x2e4a62);
      for (const k of ['uShallow', 'uColorShallow', 'shallow']) wm.uniforms[k]?.value?.setHex?.(0x6a92ac);
    }
  }

  // --- Zäune und Wegkreuze ---------------------------------------------------------------
  _fences() {
    const mats = [];
    for (const f of this.D.fences) {
      for (let i = 0; i < f.n; i++) {
        const d = (i - (f.n - 1) / 2) * 3;
        const x = f.x + Math.cos(f.rot) * d, z = f.z - Math.sin(f.rot) * d;
        if (this.T.pathDist(x, z) < 2.2 || this.world._nearReserved(x, z)) continue;
        mats.push(this._matrix(x, this.world.heightAt(x, z) - 0.05, z, 1, f.rot + (Math.random() - 0.5) * 0.06));
        for (let k = -1; k <= 1; k++) this._obstacle(x + Math.cos(f.rot) * k * 1.2, z - Math.sin(f.rot) * k * 1.2, 0.3);
      }
    }
    this._instanced('fz_zaun', mats, { shadow: true });
  }

  _crosses() {
    const mats = [];
    for (const c of this.D.crosses) {
      const x = frostPathX(c.z) + c.side * 3.2;
      mats.push(this._matrix(x, this.world.heightAt(x, c.z) - 0.05, c.z, 1, c.side > 0 ? -Math.PI / 2 - 0.3 : Math.PI / 2 + 0.3));
      this._obstacle(x, c.z, 0.35);
      this.world.reserve(x, c.z, 1.5);
    }
    this._instanced('fz_wegkreuz', mats, { shadow: true });
  }

  // --- Trockenmauern am Pass und Gipfelgrat ------------------------------------------------
  _walls() {
    const mats = [];
    for (const W of this.D.walls) {
      for (let z = W.from; z > W.to; z -= 3.1) {
        for (const side of [-1, 1]) {
          if (Math.random() > W.chance) continue;
          const zz = z + rand(-0.3, 0.3), x = frostPathX(zz) + side * (W.offset + rand(0, 0.5));
          if (this.world._nearReserved(x, zz)) continue;
          const ry = this._along(zz) + rand(-0.08, 0.08);
          mats.push(this._matrix(x, this.world.heightAt(x, zz) - 0.06, zz, 1, ry, rand(0.85, 1.15)));
          for (let k = -1; k <= 1; k++) this._obstacle(x + Math.cos(ry) * k * 1.05, zz - Math.sin(ry) * k * 1.05, 0.45);
          this.world.reserve(x, zz, 1.8);
        }
      }
    }
    this._orte('fz_mauer', mats);
  }

  // --- Gebetsfahnen, Laternen, Feuerschalen, Wegweiser -----------------------------------
  _pathProps() {
    const D = this.D, flags = [], lanterns = [], fires = [], signs = [];
    for (const f of D.flags) {
      const x = frostPathX(f.z) + (f.across ? 0 : f.side * 5.5), ry = this._along(f.z) + (f.across ? Math.PI / 2 : 0);
      flags.push(this._matrix(x, this.world.heightAt(x, f.z) - 0.05, f.z, 1, ry));
      for (const s of [-1, 1]) this._obstacle(x + Math.cos(ry) * s * 3, f.z - Math.sin(ry) * s * 3, 0.3);
    }
    for (const l of D.lanterns) {
      const x = frostPathX(l.z) + l.side * 2.6, ry = l.side > 0 ? Math.PI : 0;   // Lampe hängt zum Weg hin
      lanterns.push(this._matrix(x, this.world.heightAt(x, l.z) - 0.04, l.z, 1, ry));
      this._obstacle(x, l.z, 0.25);
      this.fires.push({ x: x - l.side * 0.42, y: 1.55, z: l.z, s: 0.45, lantern: true });
    }
    for (const f of D.fires) {
      const x = frostPathX(f.z) + f.side * f.offset;
      if (this.world._nearReserved(x, f.z)) continue;
      fires.push(this._matrix(x, this.world.heightAt(x, f.z) - 0.04, f.z, 1, Math.random() * 6));
      this._obstacle(x, f.z, 0.6);
      this.world.reserve(x, f.z, 3);
      this.fires.push({ x, y: 1.15, z: f.z, s: 1, warm: true });
    }
    // Feuerschalen der Boss-Arena (Gletschertempel, Markierungen fx_bowl in frostorte.glb): wärmen im Kampf
    for (const f of this.world.arenaFires || []) {
      fires.push(this._matrix(f.x, f.y - 0.04, f.z, 1.15, Math.random() * 6));
      this._obstacle(f.x, f.z, 0.7);
      this.fires.push({ x: f.x, y: f.y + 1.3, z: f.z, s: 1.15, warm: true });
    }
    for (const g of D.signs) {
      const x = frostPathX(g.z) + g.side * 2.8;
      signs.push(this._matrix(x, this.world.heightAt(x, g.z) - 0.04, g.z, 1, g.side > 0 ? Math.PI * 0.8 : -0.3));
      this._obstacle(x, g.z, 0.25);
    }
    this._orte('fz_gebetsfahnen', flags);
    this._orte('fz_laterne', lanterns);
    this._orte('fz_feuerschale', fires);
    this._orte('fz_wegweiser', signs);
  }

  /** Weichheit des Bodens für Spuren: 1 = tiefer Schnee, 0 = Eis/Wasser/fester Weg */
  soft(x, z) {
    if (this.T.isWet(x, z, -0.2)) return 0;
    const pd = this.T.pathDist(x, z);
    let k = pd < 1.4 ? 0.45 : 1;
    if (z > -40) k *= 0.6 + 0.4 * Math.min(1, (-z + 10) / 50);   // Bergwiesen: weniger Schnee
    return k;
  }
}
