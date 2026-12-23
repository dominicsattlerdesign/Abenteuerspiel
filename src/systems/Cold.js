import * as THREE from 'three';
import { COLD } from '../data/cold.js';
import { LAKE, lakeE, MOUNTAIN_POST, FROST_WAYPOINTS, FROST_LANDMARKS } from '../data/frostzinnen.js';
import { FROST_DETAIL } from '../data/frostDetail.js';
import { glowTexture } from './World.js';

/**
 * Kälte, Rutscheis und dünnes Seeeis in den Frostzinnen (Werte: src/data/cold.js).
 *
 *  - Kälte (player.cold, 0–100) steigt im Schneesturm (FrostLife.storm) und sinkt an Wärmequellen.
 *    Stufen bremsen die Figur (player.coldMul), ganz durchgefroren kostet langsam Leben (nie unter COLD.minHealth).
 *    Feuer-Fähigkeiten wärmen ein Stück (player.fireCasts).
 *  - Rutscheis: world.slipAt(x, z) → 0…1 (Bergsee, gefrorene Pfützen); Player.js gleitet dort mit Schwung.
 *  - Dünnes Eis: helle Stellen im See knacken unter der Figur; bleibt sie stehen, bricht das Eis ein:
 *    Platschen, kurz absinken, dann am Ufer heraus – danach stark durchgefroren. Das Loch friert wieder zu.
 */
const rand = (a, b) => a + Math.random() * (b - a);

/** Gefrorene Pfütze: glattes, glänzendes Eis mit Schneerand und ein paar Kratzern */
function puddleTexture() {
  const S = 256, cv = document.createElement('canvas'); cv.width = cv.height = S;
  const g = cv.getContext('2d');
  const grd = g.createRadialGradient(S / 2, S / 2, S * 0.1, S / 2, S / 2, S * 0.5);
  grd.addColorStop(0, 'rgba(150,196,222,0.92)'); grd.addColorStop(0.78, 'rgba(178,214,234,0.9)');
  grd.addColorStop(0.9, 'rgba(232,242,248,0.95)'); grd.addColorStop(1, 'rgba(240,244,248,0)');
  g.fillStyle = grd; g.beginPath(); g.arc(S / 2, S / 2, S / 2, 0, Math.PI * 2); g.fill();
  // Glanzstreifen und Kratzer (Schlittspuren)
  g.strokeStyle = 'rgba(255,255,255,0.55)'; g.lineCap = 'round';
  for (let i = 0; i < 7; i++) {
    const a = rand(-0.5, 0.5), r = rand(20, 70), cx = S / 2 + rand(-40, 40), cy = S / 2 + rand(-40, 40);
    g.lineWidth = rand(1, 3);
    g.beginPath(); g.moveTo(cx - Math.cos(a) * r, cy - Math.sin(a) * r); g.lineTo(cx + Math.cos(a) * r, cy + Math.sin(a) * r); g.stroke();
  }
  const t = new THREE.CanvasTexture(cv); t.colorSpace = THREE.SRGBColorSpace; return t;
}

/** Dünnes Eis: dunkel und klar (man sieht das Wasser), mit hellem Rand – wirkt gefährlich */
function thinTexture() {
  const S = 256, cv = document.createElement('canvas'); cv.width = cv.height = S;
  const g = cv.getContext('2d');
  const grd = g.createRadialGradient(S / 2, S / 2, 0, S / 2, S / 2, S * 0.5);
  grd.addColorStop(0, 'rgba(20,44,66,0.62)'); grd.addColorStop(0.72, 'rgba(34,66,92,0.5)');
  grd.addColorStop(0.88, 'rgba(210,232,246,0.45)'); grd.addColorStop(1, 'rgba(210,232,246,0)');
  g.fillStyle = grd; g.fillRect(0, 0, S, S);
  const t = new THREE.CanvasTexture(cv); t.colorSpace = THREE.SRGBColorSpace; return t;
}

/** Risse: helle Zickzack-Strahlen von der Mitte aus (wachsen mit dem Knacken) */
function crackTexture() {
  const S = 256, cv = document.createElement('canvas'); cv.width = cv.height = S;
  const g = cv.getContext('2d'); g.lineCap = 'round';
  const ray = (x, y, a, len, w, depth) => {
    const n = 6;
    for (let i = 0; i < n; i++) {
      a += rand(-0.4, 0.4);
      const nx = x + Math.cos(a) * len / n, ny = y + Math.sin(a) * len / n;
      g.strokeStyle = 'rgba(30,60,85,0.6)'; g.lineWidth = w * 2.4; g.beginPath(); g.moveTo(x, y); g.lineTo(nx, ny); g.stroke();
      g.strokeStyle = 'rgba(250,253,255,0.95)'; g.lineWidth = w; g.beginPath(); g.moveTo(x, y); g.lineTo(nx, ny); g.stroke();
      if (depth > 0 && Math.random() < 0.35) ray(nx, ny, a + rand(-1, 1), len * 0.4, w * 0.7, depth - 1);
      x = nx; y = ny;
    }
  };
  for (let i = 0; i < 9; i++) ray(S / 2, S / 2, (i / 9) * Math.PI * 2 + rand(-0.2, 0.2), rand(80, 122), rand(1.6, 2.6), 2);
  // Ringriss
  g.strokeStyle = 'rgba(250,253,255,0.7)'; g.lineWidth = 1.5; g.beginPath();
  for (let i = 0; i <= 24; i++) { const a = (i / 24) * Math.PI * 2, r = 58 + rand(-8, 8); g[i ? 'lineTo' : 'moveTo'](S / 2 + Math.cos(a) * r, S / 2 + Math.sin(a) * r); }
  g.stroke();
  return new THREE.CanvasTexture(cv);
}

/** Eisloch: dunkles Wasser mit gezacktem, weißem Eisrand */
function holeTexture() {
  const S = 256, cv = document.createElement('canvas'); cv.width = cv.height = S;
  const g = cv.getContext('2d');
  const pts = [];
  for (let i = 0; i < 22; i++) { const a = (i / 22) * Math.PI * 2; pts.push([a, rand(0.62, 0.9)]); }
  const path = (k) => { g.beginPath(); pts.forEach(([a, r], i) => g[i ? 'lineTo' : 'moveTo'](S / 2 + Math.cos(a) * r * k * S / 2, S / 2 + Math.sin(a) * r * k * S / 2)); g.closePath(); };
  g.fillStyle = 'rgba(236,246,252,0.95)'; path(1.1); g.fill();
  g.fillStyle = '#16304a'; path(1); g.fill();
  const grd = g.createRadialGradient(S / 2, S / 2, 0, S / 2, S / 2, S * 0.4);
  grd.addColorStop(0, 'rgba(10,26,42,0.9)'); grd.addColorStop(1, 'rgba(40,80,110,0.4)');
  g.fillStyle = grd; path(0.98); g.fill();
  const t = new THREE.CanvasTexture(cv); t.colorSpace = THREE.SRGBColorSpace; return t;
}

export class Cold {
  constructor(game, world, life) {
    this.game = game; this.world = world; this.life = life;
    this.C = COLD;
    this.root = new THREE.Group(); this.root.name = 'cold';
    world.root.add(this.root);
    this.mats = []; this.geos = [];
    const disc = new THREE.CircleGeometry(1, 32).rotateX(-Math.PI / 2);
    this.geos.push(disc);
    const pz = world.area.pathX;

    // --- Gefrorene Pfützen ---
    const pm = new THREE.MeshLambertMaterial({ map: puddleTexture(), transparent: true, depthWrite: false,
      emissive: 0x2a4a66, emissiveIntensity: 0.15, polygonOffset: true, polygonOffsetFactor: -2 });
    this.mats.push(pm);
    this.patches = COLD.patches.map((p) => {
      const x = pz(p.z) + p.dx, z = p.z;
      const m = new THREE.Mesh(disc, pm);
      m.scale.set(p.rx, 1, p.rz); m.rotation.y = p.rot;
      m.position.set(x, world.heightAt(x, z) + 0.035, z);
      m.renderOrder = 2; m.receiveShadow = true;
      this.root.add(m);
      return { x, z, rx: p.rx, rz: p.rz, c: Math.cos(p.rot), s: Math.sin(p.rot) };
    });

    // --- Dünnes Eis im Bergsee ---
    const tm = new THREE.MeshBasicMaterial({ map: thinTexture(), transparent: true, depthWrite: false });
    this.crackTex = crackTexture(); this.holeTex = holeTexture();
    this.mats.push(tm);
    this.thin = COLD.thin.map((t) => {
      const x = LAKE.x + t.dx, z = LAKE.z + t.dz;
      const base = new THREE.Mesh(disc, tm); base.scale.set(t.r, 1, t.r); base.position.set(x, 0.045, z); base.renderOrder = 4;
      const cm = new THREE.MeshBasicMaterial({ map: this.crackTex, transparent: true, depthWrite: false, opacity: 0 });
      const crack = new THREE.Mesh(disc, cm); crack.position.set(x, 0.05, z); crack.renderOrder = 5; crack.visible = false;
      crack.rotation.y = rand(0, 6.28);
      const hm = new THREE.MeshBasicMaterial({ map: this.holeTex, transparent: true, depthWrite: false, opacity: 0 });
      const hole = new THREE.Mesh(disc, hm); hole.position.set(x, 0.055, z); hole.renderOrder = 6; hole.visible = false;
      hole.scale.setScalar(t.r * 0.8);
      this.mats.push(cm, hm);
      this.root.add(base, crack, hole);
      return { x, z, r: t.r, base, crack, hole, k: 0, broken: 0, nextCrack: 0 };
    });

    // --- Wärmequellen (Feuer aus FrostLife.flames, Wegpunkte, Hütten) ---
    const W = COLD.warmth;
    this.sources = [
      ...FROST_WAYPOINTS.map((w) => ({ x: w.x, z: w.z, r: W.waypoint })),
      ...[...FROST_DETAIL.huts, ...FROST_LANDMARKS.filter((l) => /huette/.test(l.id))].map((h) => ({ x: h.x, z: h.z, r: W.hut })),
    ];

    // Wärmeschimmer um die Figur, solange sie sich aufwärmt
    this.glow = new THREE.Sprite(new THREE.SpriteMaterial({ map: glowTexture(), color: 0xffa860, transparent: true,
      depthWrite: false, blending: THREE.AdditiveBlending, opacity: 0 }));
    this.glow.scale.setScalar(2.6);
    this.root.add(this.glow);
    this.mats.push(this.glow.material);

    // Welt: Rutscheis und Boden im Eisloch (absinken)
    world.slipAt = (x, z) => this.slipAt(x, z);
    world.slipAccel = [COLD.slip.ground, COLD.slip.ice];
    world.slipCarry = COLD.slip.dodgeCarry;
    this._floor = (x, z) => {
      const f = this.fall;
      return f && Math.hypot(x - f.spot.x, z - f.spot.z) < f.spot.r * 0.8 ? -1.1 : -Infinity;
    };
    world.floors.unshift(this._floor);

    const pl = game.player;
    pl.cold = pl.cold || 0;
    this._fireCasts = pl.fireCasts || 0;
    this.hurtT = 0; this.stormWarned = false; this.warming = false;
    this.fall = null;
  }

  /** 0…1: wie glatt der Boden an (x, z) ist */
  slipAt(x, z) {
    const e = lakeE(x, z);
    if (e < 0.97) {
      for (const t of this.thin) if (t.broken > 0 && Math.hypot(x - t.x, z - t.z) < t.r * 0.8) return 0;
      return Math.min(1, (0.97 - e) * 12);
    }
    for (const p of this.patches) {
      const dx = x - p.x, dz = z - p.z;
      if (Math.abs(dx) > p.rx + 0.5 || Math.abs(dz) > p.rx + 0.5) continue;
      const lx = dx * p.c - dz * p.s, lz = dx * p.s + dz * p.c;
      const q = (lx / p.rx) ** 2 + (lz / p.rz) ** 2;
      if (q < 0.85) return Math.min(1, (0.85 - q) * 5);
    }
    return 0;
  }

  /** Wärmequelle in der Nähe? (Feuer, Bergposten-Hof, Wegpunkte, Hütten) */
  _warmAt(x, z) {
    const f = this.life?.flames?.nearest(x, z);
    if (f && f.d < this.C.warmth.fire * (f.fire.s || 1)) return true;
    if (Math.hypot(x - MOUNTAIN_POST.x, z - MOUNTAIN_POST.z) < MOUNTAIN_POST.r - 1.5) return true;
    for (const s of this.sources) if (Math.abs(x - s.x) < s.r && Math.abs(z - s.z) < s.r && Math.hypot(x - s.x, z - s.z) < s.r) return true;
    return false;
  }

  _stage(v) {
    let st = this.C.stages[0];
    for (const s of this.C.stages) if (v >= s.at) st = s;
    return st;
  }

  update(dt) {
    const G = this.game, pl = G.player, C = this.C, p = pl.position;
    if (pl.fainted) { pl.cold = 0; this.fall = null; }
    // Schneesturm: Wetter (FrostLife) oder ein Elite-Frostgeist in der Nähe (player.localStorm, src/entities/frostAI.js)
    const storm = Math.max(this.life?.storm || 0, pl.localStorm || 0);
    pl.localStorm = Math.max(0, (pl.localStorm || 0) - dt * 0.8);

    // --- Kälte ---
    const warm = !this.fall && this._warmAt(p.x, p.z);
    if (warm) pl.cold = Math.max(0, pl.cold - C.warmRate * dt);
    else if (storm > 0.05) {
      // Pelzware (Wärme %) und heißer Kräutertee bremsen die Kälte
      const shield = (1 - (pl.stats?.warmth || 0) / 100) * (pl.teaT > 0 ? C.tea.mult : 1) * (1 - (pl.buffs?.meal?.warm || 0) / 100);   // Olafs Räucherforelle
      pl.cold = Math.min(C.max, pl.cold + (C.stormRate * storm + C.calmRate) * dt * shield);
    } else pl.cold = Math.max(0, pl.cold - C.thaw * dt);
    if (pl.teaT > 0) pl.teaT = Math.max(0, pl.teaT - dt);
    if ((pl.fireCasts || 0) > this._fireCasts) { pl.cold = Math.max(0, pl.cold - C.fireSkill); }
    this._fireCasts = pl.fireCasts || 0;
    this.warming = warm && pl.cold > 0.5;
    const st = this._stage(pl.cold);
    pl.coldMul = st.speed;
    // durchgefroren: langsam Leben verlieren (nie unter minHealth)
    if (st.hurt && !pl.fainted) {
      this.hurtT += dt;
      if (this.hurtT >= st.every) {
        this.hurtT = 0;
        const floor = pl.maxHealth * C.minHealth;
        if (pl.health > floor) { pl.health = Math.max(floor, pl.health - pl.maxHealth * st.hurt); G.hud.hurtFlash?.(); G.audio?.play('crunch', 0.4); }
      }
    } else this.hurtT = 0;
    // Hinweis beim ersten Sturm
    if (storm > 0.5 && !this.stormWarned) {
      this.stormWarned = true;
      G.hud.toast(':cloud: Schneesturm! Dir wird kalt – wärme dich an Feuern, Wegsteinen und im Bergposten auf.');
    }
    if (pl.cold >= C.max && !this._fullWarned) { this._fullWarned = true; G.hud.toast(':face: Durchgefroren! Schnell zu einem Feuer.'); }
    if (pl.cold < 60) this._fullWarned = false;
    G.hud.setCold(pl.cold / C.max, this.warming, st.name);
    // Wärmeschimmer
    const gm = this.glow.material;
    gm.opacity += ((this.warming ? 0.35 : 0) - gm.opacity) * Math.min(1, dt * 4);
    this.glow.visible = gm.opacity > 0.01;
    if (this.glow.visible) this.glow.position.set(p.x, p.y + 0.9, p.z);

    this._thinIce(dt, pl);
  }

  _thinIce(dt, pl) {
    const G = this.game, C = this.C, p = pl.position;
    const nearLake = Math.abs(p.z - LAKE.z) < LAKE.rz + 4;
    // Einbrechen: kurz absinken, dann am Ufer heraus
    if (this.fall) {
      const f = this.fall;
      f.t += dt;
      pl.holdTimer = Math.max(pl.holdTimer || 0, 0.2);
      if (f.t > 0.25 && !f.splashed) { f.splashed = true; this._splash(p.x, p.z); }
      if (f.t > 1.1 && !f.out) {
        f.out = true;
        G.hud.setFade(1);
        // nächster Uferpunkt (Richtung von der Seemitte zur Figur, etwas außerhalb der Ellipse)
        const a = Math.atan2((p.z - LAKE.z) / LAKE.rz, (p.x - LAKE.x) / LAKE.rx);
        const x = LAKE.x + Math.cos(a) * LAKE.rx * 1.1, z = LAKE.z + Math.sin(a) * LAKE.rz * 1.1;
        pl.position.set(x, 0, z); pl.slideVel?.set(0, 0, 0);
        this.world.resolveCollision(pl.position, pl.radius);   // nicht in Felsen oder Zelt am Ufer
        G.rig?.snapTo?.(pl.position);
        pl.cold = Math.min(C.max, pl.cold + C.breakCold);
        G.hud.toast(':mana: Eingebrochen! Brrr – schnell zum Feuer, bevor du durchfrierst.');
      }
      if (f.out) {
        G.hud.setFade(Math.max(0, 1 - (f.t - 1.1) / 0.5));
        if (f.t > 1.6) { G.hud.setFade(0); this.fall = null; }
      }
    }

    for (const t of this.thin) {
      if (t.broken > 0) {
        // Loch friert langsam wieder zu
        t.broken -= dt;
        const k = Math.min(1, t.broken / 3);
        t.hole.material.opacity = k;
        t.hole.visible = k > 0.01;
        if (t.broken <= 0) { t.k = 0; t.crack.visible = false; t.crack.material.opacity = 0; }
        continue;
      }
      if (!nearLake) continue;
      const on = !this.fall && Math.hypot(p.x - t.x, p.z - t.z) < t.r && !pl.isDodging;
      if (on) {
        const moving = (pl.slideVel?.lengthSq() || 0) > 1;
        t.k += dt / C.crackTime * (moving ? 0.5 : 1);
        // Knacken: immer schneller, je näher am Bruch
        t.nextCrack -= dt;
        if (t.nextCrack <= 0) {
          t.nextCrack = 0.7 - t.k * 0.5;
          G.audio?.play('iceCrack', 0.5 + t.k * 0.5);
          if (t.k > 0.3) G.rig?.shake?.(0.06 + t.k * 0.08);
        }
        if (t.k >= 1) this._break(t);
      } else t.k = Math.max(0, t.k - dt * C.crackHeal);
      t.crack.visible = t.k > 0.02;
      t.crack.material.opacity = Math.min(1, t.k * 1.6);
      t.crack.scale.setScalar(t.r * (0.35 + t.k * 0.7));
    }
  }

  _break(t) {
    const G = this.game;
    t.broken = this.C.refreeze; t.k = 1;
    t.hole.visible = true; t.hole.material.opacity = 1;
    t.crack.material.opacity = 1; t.crack.scale.setScalar(t.r * 1.05);
    G.audio?.play('iceCrack', 1); G.audio?.play('avalanche', 0.25);
    G.rig?.shake?.(0.25);
    this.fall = { t: 0, spot: t };
  }

  _splash(x, z) {
    const G = this.game, puffs = this.life?.puffs, fx = G.effects;
    G.audio?.play('splash', 1); G.audio?.play('flump', 0.8);
    // Wasserspritzer (fallen zurück) und ein Hauch Eisnebel
    if (fx?._emit) for (let i = 0; i < 18; i++) {
      const a = rand(0, 6.28), s = rand(1, 3);
      fx._emit(x, 0.2, z, { life: rand(0.5, 0.8), vx: Math.cos(a) * s, vy: rand(2.5, 5), vz: Math.sin(a) * s,
        size: rand(0.12, 0.22), color: i % 3 ? 0xbfe2f6 : 0xffffff, drag: 1.5, grav: -12 });
    }
    puffs?.powder(x, 0.1, z, 10, 1.4);
  }

  dispose() {
    const w = this.world;
    const i = w.floors.indexOf(this._floor); if (i >= 0) w.floors.splice(i, 1);
    w.slipAt = null;
    const pl = this.game.player;
    pl.coldMul = 1; pl.cold = 0; pl.slideVel?.set(0, 0, 0);
    this.game.hud.setCold(null);
    this.game.hud.setFade(0);
    for (const m of this.mats) { m.map?.dispose(); m.dispose(); }
    for (const g of this.geos) g.dispose();
    this.root.removeFromParent();
  }
}
