import * as THREE from 'three';
import { STOMP } from '../data/attacks.js';
import { WeaponTrail } from './WeaponTrail.js';
import { makeGlow } from './ImpactFx.js';
import { ELEMENTS, ELEMENT_ORDER } from '../data/elements.js';
import { REGION_FX } from '../data/vfx.js';
import { RegionAura } from './RegionAura.js';

/**
 * Darstellung der Angriffe der Spielfigur (die Spielregeln stehen in Player.js):
 *   Waffenspur während Schlag und Nachschwingen (beidhändig: beide Klingen)
 *   „Wusch“ zu Beginn des Schlags, Staub beim Ausfallschritt
 *   Wirbelschlag: durchgehende Kreisspur + Staubwirbel
 *   Bodenstampfen: Landemarker, glühende Waffe, angesaugter Staub, Zeitlupe am höchsten Punkt,
 *                  Aufprall mit Druckwelle, Rissen, Erdbrocken, Staubwolke, „Wumms“
 *   Bogen/Stäbe: Licht an der Stabspitze, Blätter und Licht steigen auf
 */
export class AttackFx {
  constructor(game) {
    this.game = game;
    this.trailR = new WeaponTrail(game.scene);
    this.trailL = new WeaponTrail(game.scene);
    this.glow = makeGlow(0xfff2c4, 1.4);
    this.tipGlow = makeGlow(0xd8c4ff, 0.9);
    this._weapon = null; this._off = null;
    this.marker = null;
    this._v = new THREE.Vector3();
    this.aura = new RegionAura(game.scene);   // Teilchen der Regionswaffen
  }

  /** Nach Neuaufbau der Figur: Waffen für die Spur neu bestimmen */
  _bindWeapons(p) {
    const g = p.parts.gear || {};
    const w = g.weapon || null, o = p.loadout?.dual ? g.offhand || null : null;
    // Elementarschaden auf allen Angriffen (Fertigkeitsbaum): die Spur leuchtet in der Farbe des stärksten Elements
    let el = null, best = 0;
    for (const k of ELEMENT_ORDER) { const a = p.stats?.elem?.[k]?.add || 0; if (a > best) { best = a; el = k; } }
    if (w === this._weapon && o === this._off && el === this.elem) return;
    this._weapon = w; this._off = o; this.elem = el;
    this.elemColor = el ? ELEMENTS[el].color : null;
    const eq = p.inventory.equipment;
    this.trailR.setWeapon(w, eq.weapon?.rarity === 'legendary', this.elemColor);
    this.trailL.setWeapon(o, eq.offhand?.rarity === 'legendary', this.elemColor);
    this.glow.removeFromParent(); this.tipGlow.removeFromParent();
    if (w && this.trailR.tip) {
      w.add(this.glow); this.glow.position.copy(this.trailR.tip);
      w.add(this.tipGlow); this.tipGlow.position.copy(this.trailR.tip);
    }
  }

  /**
   * Regionswaffe in der Hand: Blätter/Sporen (Wald), Hitzeflimmern/Glut (Wüste), Frostnebel/Glitzern (Frost)
   * steigen von der Waffe auf (Werte: src/data/vfx.js → REGION_FX; je Grafikstufe weniger über Effects._emit).
   */
  _regionAura(dt) {
    this.aura.update(dt);
    const p = this.game.player, w = this._weapon, it = p.inventory.equipment.weapon;
    const R = it?.region && REGION_FX[it.region];
    if (!R || !w || !this.trailR.tip || !w.visible) { this._auraAcc = 0; return; }
    const k = it.boss ? 3 : Math.min(3, it.tier || 0);
    this._auraAcc = (this._auraAcc || 0) + dt * R.rate[k];
    if (this._auraAcc < 1) return;
    w.updateWorldMatrix(true, false);
    const base = this.trailR.base || this.trailR.tip, A = this.aura;
    const j = () => (Math.random() - 0.5);
    const one = (o, vy, color) => {
      const at = this._v.copy(base).lerp(this.trailR.tip, Math.random()).applyMatrix4(w.matrixWorld);
      A.emit(at.x, at.y, at.z, { life: o.life * (0.8 + Math.random() * 0.4), vx: j() * 0.5, vy, vz: j() * 0.5,
        size: o.size * (0.8 + Math.random() * 0.4), color, alpha: o.alpha, drag: 1.2, wob: o.wob });
    };
    while (this._auraAcc >= 1) {
      this._auraAcc -= 1;
      if (it.region === 'wald') {
        if (k >= R.spore.from && Math.random() < 0.45) one(R.spore, R.spore.rise, R.spore.color);
        else one(R.leaf, R.leaf.fall, R.leaf.colors[(Math.random() * R.leaf.colors.length) | 0]);
      } else if (it.region === 'wueste') {
        if (k >= R.ember.from && Math.random() < 0.35) one(R.ember, R.ember.rise, R.ember.colors[(Math.random() * 2) | 0]);
        else one(R.shimmer, R.shimmer.rise, R.shimmer.color);
      } else if (k >= R.glitter.from && Math.random() < 0.4) one(R.glitter, 0.1, R.glitter.color);
      else one(R.mist, R.mist.fall, R.mist.color);
    }
  }

  /** Ereignisse der Figur (aus Player.events, vor dem Leeren durch Game) */
  onEvent(ev) {
    const G = this.game, fx = G.effects.impact, p = G.player;
    switch (ev.type) {
      case 'bash':
        G.audio.play('bash');
        break;
      case 'teleport':
        G.classFx.teleport(ev.at);
        G.audio.play(ev.arrive ? 'cast' : 'dodge');
        break;
      case 'chargeShot':
        G.rig.shake(0.15 + ev.k * 0.3); G.input.rumble(0.4 + ev.k * 0.5, 120 + ev.k * 100);
        break;
      case 'leapShot':
        fx.dustRing(p.position, 0.9, 10);
        G.audio.play('jump');
        break;
      case 'attackStep':
        fx.dustStep(p.position, ev.dir);
        break;
      case 'stompStart':
        this.marker?.remove();
        this.marker = fx.marker(ev.to, ev.range, ev.fire ? 0xffb070 : 0xfff0c8);
        G.audio.play('stompCharge');
        break;
      case 'stompImpact': {
        const r = ev.range;
        this.marker?.remove(); this.marker = null;
        fx.shockwave(ev.at, r * 1.15, ev.fire ? 0xffc080 : 0xfff0c8);
        fx.cracks(ev.at, 2.2 + r * 0.75, STOMP.cracks, ev.fire);
        fx.chunks(ev.at, STOMP.chunks + Math.round(r * 2), r);
        fx.dustCloud(ev.at, r);
        G.effects.ring(ev.at, r, ev.fire ? 0xff9a50 : 0xf0dcb0);
        if (ev.fire) for (let i = 0; i < 24; i++) {
          const a = Math.random() * Math.PI * 2, d = Math.random() * r * 0.8;
          G.effects._emit(ev.at.x + Math.cos(a) * d, 0.2, ev.at.z + Math.sin(a) * d, { life: 0.8 + Math.random() * 0.5,
            vx: 0, vy: 1.5 + Math.random() * 2.5, vz: 0, size: 0.25, color: i % 2 ? 0xffa040 : 0xffe080, drag: 1 });
        }
        G.postfx.distort(ev.at, r * 1.25, 1);
        G.audio.play('wumms');
        G.audio.play('crumble');
        G.rig.shake(1, new THREE.Vector3(0, -1, 0));
        G.input.rumble(1, 380);
        G.hitStop = Math.max(G.hitStop, 0.12);
        break;
      }
    }
  }

  update(dt) {
    const G = this.game, p = G.player, a = p.action, fx = G.effects.impact;
    this._bindWeapons(p);
    const d = a?.def;
    const melee = d && (d.type === 'melee' || d.anim === 'whirl' || d.anim === 'stomp' || (d.tm && d.combo && !d.arrow && d.type !== 'projectile'));
    // Spur: nur im eigentlichen Schlag + Nachschwingen
    let onR = false, onL = false, long = false;
    if (melee && a.striking) {
      if (d.anim === 'whirl') { onR = true; onL = !!this._off; long = true; }
      else if (d.anim === 'stomp') onR = a.leap?.phase === 'fall' || a.leap?.phase === 'impact';
      else { onR = d.hand !== 'L'; onL = d.hand === 'L' || d.hand === 'X'; }
    }
    this.trailR.setActive(onR, long); this.trailL.setActive(onL, long);
    this.trailR.pivot = this.trailL.pivot = long ? G.player.position : null;
    this.trailR.update(G.hitStop > 0 ? 0 : dt); this.trailL.update(G.hitStop > 0 ? 0 : dt);
    // Element auf der Waffe: Funken in Element-Farbe sprühen von der Klingenspitze
    if (this.elemColor && onR && this._weapon && this.trailR.tip && Math.random() < 0.7) {
      const at = this._v.copy(this.trailR.tip).applyMatrix4(this._weapon.matrixWorld);
      G.effects._emit(at.x, at.y, at.z, { life: 0.3, vx: (Math.random() - 0.5) * 2, vy: this.elem === 'fire' ? 1.5 : 0.3,
        vz: (Math.random() - 0.5) * 2, size: 0.16, color: this.elemColor, drag: 3 });
    }

    this._regionAura(dt);

    // Wusch zum Schlagbeginn (einmal pro Schlag)
    if (a && a.striking && !a.whooshed && melee && d.anim !== 'stomp') {
      a.whooshed = true;
      const heavy = d.feel === 'finisher' || d.feel === 'heavy' || p.loadout.family === 'axe' || p.loadout.family === 'mace';
      G.audio.play(d.anim === 'whirl' ? 'whirl' : heavy ? 'whooshHeavy' : 'whoosh');
    }

    // Wirbelschlag: Staubwirbel
    if (d?.anim === 'whirl' && a.striking) fx.dustSwirl(p.position, a.spinAngle + Math.PI / 2, 1.6);

    // Bodenstampfen
    let glow = 0;
    if (d?.anim === 'stomp' && a.leap) {
      const ph = a.leap.phase;
      if (ph === 'antic') {
        glow = Math.min(1, a.timer / STOMP.antic);
        fx.dustGather(p.position, 2.2);
        this.marker?.set(glow * 0.6);
      } else if (ph === 'rise' || ph === 'apex' || ph === 'fall') {
        glow = 1;
        this.marker?.set(0.6 + (ph === 'fall' ? 0.4 : 0.2));
        if (ph === 'apex' && !a.slowed) { a.slowed = true; G.slowMo(STOMP.apexSlow.scale, STOMP.apex + 0.03); }
        if (ph === 'rise' && !a.jumped) {
          a.jumped = true;
          fx.dustRing(a.leap.from, 1.2, 14);
          G.audio.play('jump');
        }
        if (ph === 'fall' && !a.fallWhoosh) { a.fallWhoosh = true; G.audio.play('whooshHeavy'); }
      } else glow = Math.max(0, 1 - (a.timer - (STOMP.antic + STOMP.rise + STOMP.apex + STOMP.fall)) * 5);
    } else if (this.marker && !(d?.anim === 'stomp')) { this.marker.remove(); this.marker = null; }
    this.glow.setGlow(glow * (0.75 + Math.sin(G.time * 30) * 0.15));

    // Bogen: Sehne knarzt beim Spannen (die schnelle Variante ist zu kurz dafür)
    if (/^(Attack_Bow$|Combo_Bow_[13]|Bow_)/.test(d?.clip || '') && !a.drew) { a.drew = true; G.audio.play('bowDraw'); }

    // Zauberstab: Licht sammelt sich an der Spitze, beim Abfeuern kurz hell
    let tip = 0;
    const staffGlow = /^(Attack_Staff|Combo_Staff_[13]|Cast_Fireball)$/.test(d?.clip || '') || (d?.type === 'projectile' && !d.arrow && !!d.tm);
    if (staffGlow && a.def.tm) {
      const tm = a.def.tm, t = a.timer * tm.total / a.duration;
      tip = t < tm.antic ? (t / tm.antic) ** 1.5 : Math.max(0, 1 - (t - tm.antic) * 6);
      this.tipGlow.material.color.setHex(d.color ?? 0xd8c4ff);
      if (t < tm.antic && Math.random() < 0.6 && this.trailR.tip && this._weapon) {
        const at = this._v.copy(this.trailR.tip).applyMatrix4(this._weapon.matrixWorld);
        const ang = Math.random() * Math.PI * 2, r = d.clip === 'Cast_Fireball' ? 1.0 : 0.6;
        G.effects._emit(at.x + Math.cos(ang) * r, at.y + (Math.random() - 0.5) * 0.4, at.z + Math.sin(ang) * r,
          { life: 0.22, vx: -Math.cos(ang) * r / 0.22, vy: 0, vz: -Math.sin(ang) * r / 0.22, size: 0.18, color: d.color ?? 0xd8c4ff, drag: 0 });
      }
      if (!a.charged) { a.charged = true; G.audio.play('staffCharge'); }
    }
    // Aufgeladener Schuss: Pfeilspitze leuchtet immer heller, solange gespannt wird
    if (d?.type === 'charge' && a.def.charge) {
      tip = a.charging ? 0.3 + 0.9 * (a.charge / a.def.charge.max) : Math.max(0, tip);
      this.tipGlow.material.color.setHex(0xffe08a);
      if (a.charging && Math.random() < 0.5 && this._weapon && this.trailR.tip) {
        const at = this._v.copy(this.trailR.tip).applyMatrix4(this._weapon.matrixWorld);
        G.effects._emit(at.x, at.y, at.z, { life: 0.3, vx: (Math.random() - 0.5) * 2, vy: 1, vz: (Math.random() - 0.5) * 2, size: 0.12, color: 0xffe08a, drag: 2 });
      }
      if (a.charging && !a.creak) { a.creak = true; G.audio.play('bowDraw'); }
    }
    this.tipGlow.setGlow(tip);
    // Naturstab: Stab in den Boden – Blätter und Licht steigen auf
    if (/^(Attack_Nature|Combo_Nature_3|Cast_Slam|Cast_Raise)$/.test(d?.clip || '') && a.def.tm) {
      const tm = a.def.tm, t = a.timer * tm.total / a.duration;
      if (t >= tm.antic && !a.rose) {
        a.rose = true;
        const fwd = new THREE.Vector3(Math.sin(p.facing), 0, Math.cos(p.facing));
        const base = p.position.clone().addScaledVector(fwd, 0.7);
        for (let i = 0; i < 18; i++) {
          const ang = Math.random() * Math.PI * 2, r = Math.random() * 0.7;
          G.effects._emit(base.x + Math.cos(ang) * r, 0.1, base.z + Math.sin(ang) * r, { life: 0.7 + Math.random() * 0.5,
            vx: Math.cos(ang) * 0.6, vy: 2 + Math.random() * 2.5, vz: Math.sin(ang) * 0.6, size: 0.22 + Math.random() * 0.15,
            color: [0x8fe07a, 0xd8f59a, 0xfff3b0, 0x5fbf5f][i % 4], drag: 1.2 });
        }
        fx.dustRing(base, 0.6, 8, 0xc8d8a0);
        G.audio.play('natureRise');
      }
    }
  }
}
