import * as THREE from 'three';
import { PLAYER, POTIONS } from '../data/config.js';
import { CLASSES } from '../data/classes.js';
import { buildCharacter, disposeObject } from './PlayerModel.js';

const SKILL_ACTIONS = ['skill1', 'skill2', 'skill3'];

/**
 * Die Spielfigur.
 *
 * Zielen: Es gibt keine manuelle Zielsteuerung. Die Figur richtet sich
 * automatisch zum nächsten Gegner in Reichweite aus (Auto-Zielerkennung).
 *
 * Die eigentliche Wirkung von Angriffen/Fähigkeiten passiert in
 * src/systems/Skills.js – die Figur meldet nur "jetzt wirken!" über pendingCasts.
 */
export class Player {
  constructor(scene) {
    this.scene = scene;
    this.spawn = new THREE.Vector3(0, 0, 4);
    this.position = this.spawn.clone();
    this.facing = Math.PI;
    this.radius = 0.45;
    this.walkTime = 0;
    this.mesh = null;
    this.name = 'Funkel';
    this.potions = { ...PLAYER.potions };
    this.pendingCasts = [];
    this.events = [];
    this.setup('knight', { skin: 0xf5c49c, hair: 0x7a4a24, cloth: 0x3f7fe0 });
  }

  /** Klasse und Aussehen festlegen (Charaktererstellung). Baut das Modell neu. */
  setup(classId, colors, name) {
    this.classId = classId;
    this.def = CLASSES[classId];
    this.colors = colors;
    if (name) this.name = name;
    const s = this.def.stats;
    // Alle Werte, die später Ausrüstung/Skilltree verändern können
    this.stats = {
      maxHealth: s.maxHealth, maxMana: s.maxMana,
      manaRegen: s.manaRegen, healthRegen: s.healthRegen,
      moveSpeed: s.moveSpeed, autoTargetRange: s.autoTargetRange,
      critChance: s.critChance ?? PLAYER.critChance, critMultiplier: PLAYER.critMultiplier,
      damageMult: 1,
    };
    this.health = this.stats.maxHealth;
    this.mana = this.stats.maxMana;
    this.cooldowns = [0, 0, 0];
    this.buffs = {};          // { armor: {value, time}, speed: {...}, regen: {...} }
    this.fainted = false;
    this.invulnerable = 0;
    this.dodgeTimer = 0; this.dodgeCooldown = 0; this.dodgeDir = new THREE.Vector3();
    this.dash = null;
    this.action = null;
    this.queued = null;
    this.target = null;

    if (this.mesh) { this.scene.remove(this.mesh); disposeObject(this.mesh); }
    this.parts = buildCharacter(this.def.look, colors);
    this.mesh = this.parts.group;
    this.mesh.position.copy(this.position);
    this.scene.add(this.mesh);
  }

  get maxHealth() { return this.stats.maxHealth; }
  get maxMana() { return this.stats.maxMana; }
  get isDodging() { return this.dodgeTimer > 0 || !!this.dash; }

  /** Richtung, in die Fähigkeiten wirken (zum Ziel, sonst Blickrichtung) */
  aimDir() {
    if (this.target) {
      const d = this.target.position.clone().sub(this.position).setY(0);
      if (d.lengthSq() > 0.01) return d.normalize();
    }
    return new THREE.Vector3(Math.sin(this.facing), 0, Math.cos(this.facing));
  }

  /** Startet Standardangriff (slot = -1) oder Fähigkeit 0..2, falls möglich */
  _tryUse(slot) {
    const def = slot < 0 ? this.def.basic : this.def.skills[slot];
    if (slot >= 0) {
      if (this.cooldowns[slot] > 0) return;
      if (this.mana < def.manaCost) { this.events.push({ type: 'noMana' }); return; }
      this.mana -= def.manaCost;
      this.cooldowns[slot] = def.cooldown;
    }
    this.action = { def, timer: 0, duration: def.duration, cast: false };
  }

  /**
   * @param {number} dt Zeit seit letztem Frame (s)
   * @param {Input} input
   * @param {Enemy|null} target nächster Gegner (Auto-Zielerkennung) oder null
   * @param {World} world für Kollision
   */
  update(dt, input, target, world) {
    if (this.fainted) return;
    this.target = target;
    this._updateBuffs(dt);
    const st = this.stats;
    this.invulnerable = Math.max(0, this.invulnerable - dt);
    this.mana = Math.min(st.maxMana, this.mana + st.manaRegen * dt);
    const regen = st.healthRegen + (this.buffs.regen ? this.buffs.regen.value : 0);
    this.health = Math.min(st.maxHealth, this.health + regen * dt);
    for (let i = 0; i < 3; i++) this.cooldowns[i] = Math.max(0, this.cooldowns[i] - dt);

    // Kamera schaut von "Süden" -> Bildschirm-oben = Welt -Z
    const mv = new THREE.Vector3(input.move.x, 0, -input.move.y);
    const moving = mv.lengthSq() > 0.0001;

    if (input.pressed('potionHealth')) this._drink('health');
    if (input.pressed('potionMana')) this._drink('mana');

    // Ausweichrolle
    this.dodgeCooldown = Math.max(0, this.dodgeCooldown - dt);
    if (input.pressed('dodge') && !this.isDodging && this.dodgeCooldown <= 0) {
      this.dodgeTimer = PLAYER.dodgeDuration;
      this.dodgeCooldown = PLAYER.dodgeCooldown;
      this.action = null;
      this.dodgeDir.copy(moving ? mv.clone().normalize()
        : new THREE.Vector3(Math.sin(this.facing), 0, Math.cos(this.facing)));
    }

    // Angriffe/Fähigkeiten starten. Fähigkeiten, die während eines laufenden
    // Angriffs gedrückt werden, merken wir uns kurz (Eingabepuffer) –
    // so geht kein Tastendruck verloren.
    const pressedSkill = SKILL_ACTIONS.findIndex((a) => input.pressed(a));
    if (pressedSkill >= 0) this.queued = { slot: pressedSkill, time: 0.5 };
    if (this.queued) { this.queued.time -= dt; if (this.queued.time <= 0) this.queued = null; }
    if (!this.action && !this.isDodging) {
      if (this.queued) { this._tryUse(this.queued.slot); this.queued = null; }
      else if (input.held('attack')) this._tryUse(-1);
    }

    // Auto-Zielerkennung: zum Gegner drehen, sonst in Laufrichtung
    let targetAngle = null;
    if (target) targetAngle = Math.atan2(target.position.x - this.position.x, target.position.z - this.position.z);
    else if (moving) targetAngle = Math.atan2(mv.x, mv.z);

    const P = this.parts;
    if (this.dash) {
      // Schildsprung: schnell nach vorn hüpfen
      const d = this.dash;
      d.timer -= dt;
      this.position.addScaledVector(d.dir, d.speed * dt);
      const k = 1 - Math.max(0, d.timer) / d.total;
      P.body.position.y = Math.sin(k * Math.PI) * 0.9;
      this.facing = Math.atan2(d.dir.x, d.dir.z);
      if (d.timer <= 0) {
        this.dash = null;
        P.body.position.y = 0;
        if (d.impact) this.pendingCasts.push({ def: d.impact });
      }
    } else if (this.dodgeTimer > 0) {
      this.dodgeTimer -= dt;
      this.position.addScaledVector(this.dodgeDir, PLAYER.dodgeSpeed * dt);
      const k = 1 - Math.max(0, this.dodgeTimer) / PLAYER.dodgeDuration;
      P.body.rotation.x = k * Math.PI * 2;
      P.body.position.y = -Math.sin(k * Math.PI) * 0.35;
      this.facing = Math.atan2(this.dodgeDir.x, this.dodgeDir.z);
    } else {
      P.body.rotation.x = 0;
      const speedBuff = this.buffs.speed ? this.buffs.speed.value : 1;
      const speed = st.moveSpeed * speedBuff * (this.action ? 0.45 : 1);
      this.position.addScaledVector(mv, speed * dt);
      if (targetAngle !== null) this.facing = lerpAngle(this.facing, targetAngle, Math.min(1, PLAYER.turnSpeed * dt));
      if (moving) this.walkTime += dt * 10 * mv.length() * speedBuff;
      else this.walkTime *= 0.8;
      const sw = Math.sin(this.walkTime);
      P.body.position.y = Math.abs(sw) * 0.08;
      P.footL.position.z = sw * 0.22;
      P.footR.position.z = -sw * 0.22;
    }

    this._updateAction(dt);

    world.resolveCollision(this.position, this.radius);
    this.mesh.position.copy(this.position);
    this.mesh.rotation.y = this.facing;
    P.body.visible = this.invulnerable <= 0 || Math.floor(this.invulnerable * 20) % 2 === 0;
  }

  /** Animation des laufenden Angriffs + Auslösen der Wirkung */
  _updateAction(dt) {
    const P = this.parts, a = this.action;
    P.body.rotation.y = 0;
    P.arm.rotation.set(0, 0, 0);
    P.swoosh.material.opacity = 0;
    if (!a) return;
    a.timer += dt;
    const k = Math.min(1, a.timer / a.duration);
    const wave = Math.sin(k * Math.PI);
    switch (a.def.anim) {
      case 'swing':
        P.arm.rotation.y = 0.9 - wave * 2.4;
        P.swoosh.rotation.z = Math.PI / 2; P.swoosh.scale.setScalar(1);
        P.swoosh.material.opacity = wave * 0.45;
        break;
      case 'spin':
        P.body.rotation.y = k * Math.PI * 2;
        P.arm.rotation.y = -1.2;
        P.swoosh.rotation.z = k * Math.PI * 2; P.swoosh.scale.setScalar(a.def.range / 2);
        P.swoosh.material.opacity = wave * 0.6;
        break;
      case 'cast': // Stab nach vorn strecken
        P.arm.rotation.x = wave * 1.2;
        break;
      case 'shoot': // Bogen spannen
        P.arm.rotation.y = -wave * 0.3;
        P.body.rotation.y = -wave * 0.25;
        break;
      case 'cheer': // Arm hoch + kleiner Hüpfer
        P.arm.rotation.x = -wave * 1.6;
        P.body.position.y += wave * 0.25;
        break;
    }
    if (!a.cast && k >= (a.def.castAt ?? 0.5)) {
      a.cast = true;
      this.pendingCasts.push({ def: a.def });
    }
    if (k >= 1) this.action = null;
  }

  startDash(def) {
    const dir = this.aimDir();
    this.dash = { dir, speed: def.distance / def.dashTime, timer: def.dashTime, total: def.dashTime, impact: def.impact };
    this.action = null;
  }

  addBuff(buff, color) {
    for (const key of ['armor', 'speed', 'regen']) {
      if (buff[key] !== undefined) this.buffs[key] = { value: buff[key], time: buff.time, color };
    }
  }

  _updateBuffs(dt) {
    let color = null;
    for (const k of Object.keys(this.buffs)) {
      const b = this.buffs[k];
      b.time -= dt;
      if (b.time <= 0) delete this.buffs[k];
      else color = b.color;
    }
    const aura = this.parts.aura;
    if (color !== null) {
      aura.material.color.setHex(color);
      aura.material.opacity = 0.5 + Math.sin(performance.now() / 150) * 0.2;
      aura.rotation.z += dt * 2;
    } else aura.material.opacity = 0;
  }

  _drink(kind) {
    const full = kind === 'health' ? this.health >= this.maxHealth : this.mana >= this.maxMana;
    if (this.potions[kind] <= 0) { this.events.push({ type: 'noPotion', kind }); return; }
    if (full) { this.events.push({ type: 'full', kind }); return; }
    this.potions[kind]--;
    const amount = POTIONS[kind].restore;
    if (kind === 'health') this.health = Math.min(this.maxHealth, this.health + amount);
    else this.mana = Math.min(this.maxMana, this.mana + amount);
    this.events.push({ type: 'drink', kind, amount });
  }

  /** Schaden abbekommen. Gibt den tatsächlichen Schaden zurück (0 = ausgewichen/geschützt). */
  takeDamage(amount) {
    if (this.fainted || this.isDodging || this.invulnerable > 0) return 0;
    if (this.buffs.armor) amount = Math.max(1, Math.round(amount * (1 - this.buffs.armor.value)));
    this.health = Math.max(0, this.health - amount);
    this.invulnerable = PLAYER.hurtInvulnerable;
    if (this.health <= 0) this.fainted = true;
    return amount;
  }

  /** Nach der Ohnmacht am Startpunkt aufwachen */
  wakeUp() {
    this.fainted = false;
    this.health = this.maxHealth;
    this.mana = this.maxMana;
    this.position.copy(this.spawn);
    this.action = null; this.dodgeTimer = 0; this.dash = null; this.buffs = {};
    this.invulnerable = 1.5;
    this.mesh.rotation.z = 0;
    this.parts.body.visible = true;
  }
}

export function lerpAngle(a, b, t) {
  let d = b - a;
  while (d > Math.PI) d -= Math.PI * 2;
  while (d < -Math.PI) d += Math.PI * 2;
  return a + d * t;
}
