import * as THREE from 'three';
import { Settings } from './Settings.js';
import { Quality } from './Quality.js';
import { ARROWS } from '../data/combat.js';
import { SpellFx } from './SpellFx.js';
import { SPELL_SIZES } from '../data/vfx.js';

const ORB_GEO = new THREE.IcosahedronGeometry(1, 1);
const ARROW_GEO = new THREE.BoxGeometry(0.06, 0.06, 0.7);

/**
 * Geschosse der Figur (Zauberblitze, Pfeile, Feuerbälle) und
 * verzögerte Flächenangriffe (Pfeilregen, Dornenranken) mit Bodenmarkierung.
 */
export class Projectiles {
  constructor(scene, game) {
    this.scene = scene; this.game = game;
    this.list = [];
    this.zones = [];
    // Zauberlicht: wenige feste Punktlichter, die Zaubern folgen und bei Explosionen aufblitzen.
    // Sie bleiben immer in der Szene (Intensität 0 = aus), damit keine Shader neu gebaut werden.
    this.lights = [];
    if (Quality.g.lights >= 4) {
      for (let i = 0; i < 3; i++) {
        const l = new THREE.PointLight(0xffffff, 0, 6, 1.6);
        scene.add(l);
        this.lights.push({ l, owner: null, flash: 0 });
      }
    }
  }

  /** Freies Licht holen (oder das älteste Blitzlicht) */
  _light(owner) {
    const L = this.lights.find((x) => !x.owner && x.flash <= 0) || this.lights.find((x) => !x.owner);
    if (L) L.owner = owner;
    return L;
  }

  /** Kurzer heller Lichtblitz (Explosion) */
  flash(at, color, power = 14) {
    const L = this.lights.find((x) => !x.owner && x.flash <= 0) || this.lights.find((x) => !x.owner);
    if (!L) return;
    L.l.color.setHex(color); L.l.position.copy(at).setY(Math.max(at.y, 0.8));
    L.flash = 0.35; L.power = power;
  }

  /** Alle Geschosse & Flächen entfernen (Gebietswechsel, Ohnmacht) */
  clear() {
    for (const p of this.list) { this.scene.remove(p.mesh); this.game.spellFx?.detach(p); }
    for (const L of this.lights) { L.owner = null; L.flash = 0; L.l.intensity = 0; }
    for (const z of this.zones) this.scene.remove(z.mesh, z.fill);
    this.list = []; this.zones = [];
  }

  spawn(origin, dir, def, owner) {
    let mesh;
    // Köcher-Pfeile: Farbe und Leuchtspur nach Pfeiltyp (Brand orange, Frost eisblau, Blitz gelb)
    const kind = def.arrow && def.quiverArrow?.kind;
    if (kind) def = { ...def, color: ARROWS[kind].color, glowArrow: true };
    if (def.arrow) {
      const m = new THREE.MeshBasicMaterial({ color: def.color });
      if (kind) m.color.multiplyScalar(1.8);   // überhell → leuchtet im Bloom
      mesh = new THREE.Mesh(ARROW_GEO, m);
    } else {
      // Überhell (>1), damit das Bloom die Zauberkugel leuchten lässt
      const m = new THREE.MeshBasicMaterial({ color: def.color });
      m.color.multiplyScalar(2.2);
      mesh = new THREE.Mesh(ORB_GEO, m);
      mesh.scale.setScalar(def.size);
    }
    mesh.position.copy(origin);
    mesh.lookAt(origin.clone().add(dir));
    this.scene.add(mesh);
    const pr = { mesh, dir: dir.clone(), def, owner, travelled: 0, trail: 0, hitSet: new Set() };
    if (!def.arrow || kind) {
      pr.light = this._light(pr);
      if (pr.light) { pr.light.l.color.setHex(def.color); pr.light.l.intensity = 5; }
    }
    // Zauber-Schichten: Leuchthof, Schweif, Rauch, Lichtfleck am Boden (src/systems/SpellFx.js)
    this.game.spellFx?.attach(pr);
    this.list.push(pr);
  }

  /** Flächenangriff: Leuchtkreis am Boden, nach def.delay Sekunden Schaden */
  zone(at, def, owner) {
    const mesh = new THREE.Mesh(new THREE.RingGeometry(0.85, 1, 32),
      new THREE.MeshBasicMaterial({ color: def.color, transparent: true, opacity: 0.8, depthWrite: false }));
    mesh.rotation.x = -Math.PI / 2;
    mesh.position.set(at.x, 0.07, at.z);
    mesh.scale.setScalar(def.radius);
    const fill = new THREE.Mesh(new THREE.CircleGeometry(1, 32),
      new THREE.MeshBasicMaterial({ color: def.color, transparent: true, opacity: 0.2, depthWrite: false }));
    fill.rotation.x = -Math.PI / 2; fill.position.copy(mesh.position); fill.scale.setScalar(0.01);
    this.scene.add(mesh, fill);
    this.zones.push({ mesh, fill, def, owner, timer: 0, pos: new THREE.Vector3(at.x, 0, at.z), waves: def.waves || 1 });
  }

  update(dt) {
    const { enemies, effects, world } = this.game;
    for (const L of this.lights) if (!L.owner && L.flash > 0) {
      L.flash -= dt;
      L.l.intensity = Math.max(0, L.flash / 0.35) * L.power;
    }
    for (let i = this.list.length - 1; i >= 0; i--) {
      const pr = this.list[i];
      const step = pr.def.speed * dt;
      pr.mesh.position.addScaledVector(pr.dir, step);
      pr.travelled += step;
      if (!pr.def.arrow) pr.mesh.rotation.x += dt * 10;
      if (pr.light) pr.light.l.position.copy(pr.mesh.position);
      this.game.spellFx?.flight(pr, dt);
      // Leuchtspur
      pr.trail -= dt;
      if (pr.trail <= 0) {
        pr.trail = pr.def.glowArrow ? 0.015 : 0.03;
        effects.trail(pr.mesh.position, pr.def.color);
        if (pr.def.quiverArrow?.kind === 'fire' && Math.random() < 0.4) effects.trail(pr.mesh.position, 0x5a5550);   // Rauch
        if (pr.def.fx === 'fireball') {   // Flammenschweif
          const q = pr.mesh.position;
          effects._emit(q.x, q.y, q.z, { life: 0.35, vx: (Math.random() - 0.5), vy: 0.8, vz: (Math.random() - 0.5), size: 0.45, color: Math.random() < 0.5 ? 0xffa040 : 0xe8783a, drag: 1 });
          if (Math.random() < 0.5) effects.trail(q, 0x5a5550);
        }
        if (pr.def.fx === 'orb') effects.trail(pr.mesh.position, 0xffffff);
      }

      let hit = null;
      for (const e of enemies.enemies) {
        if (pr.hitSet.has(e) || e.untargetable) continue;
        if (e.position.distanceTo(pr.mesh.position.clone().setY(0)) < e.radius + (pr.def.size ?? 0.2)) { hit = e; break; }
      }
      // Durchschlagende Geschosse fliegen weiter und treffen jeden Gegner einmal
      if (hit && pr.def.pierce) {
        pr.hitSet.add(hit);
        enemies.damage(hit, pr.def, pr.owner, pr.mesh.position);
        hit = null;
      }
      const blk = world.obstacles.find((o) =>
        Math.hypot(o.x - pr.mesh.position.x, o.z - pr.mesh.position.z) < o.r);
      const blocked = !!blk;
      // Zerbrechliches (Fass, Topf …) zerspringt beim Treffer, Explosionen erledigen das über hitArea
      if (blk?.brk && !pr.def.explode) this.game.breakables?.hit(blk.brk, pr.dir, pr.def);
      if (blk?.chest && !pr.def.explode) this.game.loot.thawHit(blk.chest, pr.def);   // eingefrorene Truhe
      if (hit || blocked || pr.travelled > pr.def.range) {
        if (pr.light) { pr.light.owner = null; pr.light.l.intensity = 0; pr.light = null; }
        if (pr.def.explode) {
          this.flash(pr.mesh.position, pr.def.color);
          enemies.hitArea(pr.mesh.position, null, pr.def.explode, Math.PI, pr.def, pr.owner);
          effects.ring(pr.mesh.position, pr.def.explode, pr.def.color);
          effects.puff(pr.mesh.position, [pr.def.color, 0xffe14d, 0xffffff]);
          if (pr.def.root) effects.ring(pr.mesh.position, pr.def.explode, 0xffffff);
        } else if (hit) {
          enemies.damage(hit, pr.def, pr.owner, pr.mesh.position);
        } else if (pr.def.arrow && !blocked && this.game.classFx) {
          this.game.classFx.stickArrow(pr.mesh.position.clone().setY(0), pr.dir, pr.def.glowArrow ? pr.def.color : null);   // bleibt im Boden stecken
        } else effects.hitSpark(pr.mesh.position);
        if (pr.def.fx) this.game.classFx?.onImpact(pr.def, pr.mesh.position.clone());
        // Einschlag + Nachwirkung in Element-Farbe: Explosionen groß, Treffer klein, Verfehlen am Boden mittel
        const sfx = pr.sfx, SF = this.game.spellFx;
        if (sfx && SF && (hit || pr.def.explode || blocked || !pr.def.arrow)) {
          const at = pr.mesh.position.clone();
          const big = !!pr.def.explode, scale = big ? 1 : sfx.arrow ? SPELL_SIZES.arrow : 0.6;
          SF.impact(at, sfx.el, scale, pr.def.explode || 1.2);
          if (big || !hit) SF.after(at.clone().setY(0), sfx.el, scale, pr.def.explode || 1.0);
          if (big) this.game.audio?.play({ fire: 'elFire', frost: 'elFrost', lightning: 'elLightning', nature: 'elNature', arcane: 'elArcane' }[sfx.el], 1);
        }
        SF?.detach(pr);
        this.scene.remove(pr.mesh);
        pr.mesh.material.dispose();
        this.list.splice(i, 1);
      }
    }

    for (let i = this.zones.length - 1; i >= 0; i--) {
      const z = this.zones[i];
      z.timer += dt;
      const k = Math.min(1, z.timer / z.def.delay);
      z.fill.scale.setScalar(z.def.radius * k);       // füllt sich bis zum Einschlag
      z.mesh.material.opacity = 0.5 + Math.sin(z.timer * 20) * 0.3;
      if (k >= 1) {
        enemies.hitArea(z.pos, null, z.def.radius, Math.PI, z.def, z.owner);
        if (z.def.arrows) this.game.classFx?.arrowRain(z.pos, z.def.radius);   // Pfeilregen: echte Pfeile
        else if (z.def.fx === 'roots') this.game.classFx?.roots(z.pos, z.def.radius);
        effects.rain(z.pos, z.def.radius, z.def.color);
        if (z.def.heal) { // Sonnenstrahl heilt die Figur
          const o = z.owner;
          o.health = Math.min(o.maxHealth, o.health + z.def.heal);
          effects.number(o.position, `+${z.def.heal}`, 'heal');
        }
        // Weitere Wellen (Sternenregen, Wolkenbruch)
        if (--z.waves > 0) { z.timer = z.def.delay * 0.35; continue; }
        this.scene.remove(z.mesh, z.fill);
        z.mesh.geometry.dispose(); z.mesh.material.dispose();
        z.fill.geometry.dispose(); z.fill.material.dispose();
        this.zones.splice(i, 1);
      }
    }
  }
}
