import * as THREE from 'three';
import { FACE_EVENTS, FACE_COMBAT, HEAD_LOOK } from '../data/heroDetail.js';
import { PLAYER, POTIONS } from '../data/config.js';
import { CLASSES, CLASS_ORDER } from '../data/classes.js';
import { buildTree, canRemove, TREE_VERSION } from '../data/skilltree.js';
import { Settings } from '../systems/Settings.js';
import { buildCharacter, disposeObject } from './PlayerModel.js';
import { GearManager } from '../systems/GearManager.js';
import { Inventory } from '../systems/Inventory.js';
import { starterWeapon, starterGear, upgradeItem } from '../systems/Items.js';
import { WEAPON, BOSS_EFFECTS } from '../data/items.js';
import { LEVELS, xpToNext } from '../data/progression.js';
import { FAMILIARITY, DUAL_WIELD, BLOCK } from '../data/combat.js';
import { loadout, shieldBlock, blockChanceVs, quiverArrows, isFamiliar, meetsNeeds } from '../systems/Loadout.js';
import { familyOf } from '../data/items.js';
import { COMBOS, timingOf, WHIRL, STOMP } from '../data/attacks.js';

/** Alle Fähigkeiten aller Klassen (Baum: auch fremde Fähigkeiten lernbar) */
const SKILL_INDEX = new Map();
for (const c of CLASS_ORDER) for (const s of CLASSES[c].skills) SKILL_INDEX.set(s.id, { def: s, cls: c });
export const skillDef = (id) => SKILL_INDEX.get(id)?.def;

const SKILL_ACTIONS = ['skill1', 'skill2', 'skill3'];
/** Version des Fertigkeitsbaums im Spielstand (2 = großer gemeinsamer Baum) */
export { TREE_VERSION };

/**
 * Die Spielfigur.
 *
 * Zielen: Es gibt keine manuelle Zielsteuerung. Die Figur richtet sich
 * automatisch zum nächsten Gegner in Reichweite aus (Auto-Zielerkennung).
 *
 * Die eigentliche Wirkung von Angriffen/Fähigkeiten passiert in
 * src/systems/Skills.js – die Figur meldet nur "jetzt wirken!" über pendingCasts.
 */
const _want = new THREE.Vector3();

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
    // Neue Figur: Level 1, Startfähigkeit, leerer Rucksack, Startwaffe, Starttränke
    this.level = 1;
    this.xp = 0;
    this.skillPoints = LEVELS.startPoints;
    this.tree = buildTree();
    this.startNode = `${classId}_start`;
    this.allocated = new Set([this.startNode]);   // gelernte Knoten im großen Baum (Start ist geschenkt)
    this.unlocked = new Set([this.def.skills[0].id]);
    this.skillSlots = [this.def.skills[0].id, null, null]; // X, Y, B
    this.cooldownById = {};
    this.inventory = new Inventory();
    this.inventory.ownerLevel = () => this.level;
    this.inventory.equipment.weapon = starterWeapon(classId);
    Object.assign(this.inventory.equipment, starterGear(classId));
    this.potions = { ...PLAYER.potions };
    this.crystals = { fire: 0, frost: 0, lightning: 0, nature: 0 };   // Element-Kristalle (src/data/crystals.js)
    this.recalcStats();
    this.health = this.stats.maxHealth;
    this.mana = this.stats.maxMana;
    this.buffs = {};          // { armor: {value, time}, speed: {...}, regen: {...} }
    this.fainted = false;
    this.invulnerable = 0;
    this.dodgeTimer = 0; this.dodgeRecover = 0; this.dodgeSafe = 0; this.dodgeDir = new THREE.Vector3(); this.dodgeAnim = 'dodgeF';
    this.dodgeCharges = PLAYER.dodge.charges; this.dodgeCharge = 0; // Ladungen + Fortschritt der nächsten (0..1)
    this.dash = null;
    this.action = null;
    this.queued = null;
    this.target = null;

    this.refreshModel();
  }

  /** Modell neu bauen (Klasse, Farben, sichtbare Ausrüstung) */
  refreshModel() {
    const rot = this.mesh ? this.mesh.rotation.y : this.facing;
    const old = this.mesh;
    // Erst das neue Modell bauen, dann das alte entfernen (keine Lücke, keine verwaisten Teile)
    this.parts = buildCharacter(this.def.look, this.colors, this.inventory.equipment, { hero: this.classId });
    if (old) { this.scene.remove(old); disposeObject(old); }
    (this.gearManager ||= new GearManager()).attach(this.parts);
    this.loadoutKey = this._loadoutKey();
    this.equipSeen = { ...this.inventory.equipment };   // für Klang/Glitzern beim nächsten Anlegen
    this.mesh = this.parts.group;
    this.parts.anim?.detail?.setBoot(this.areaId || 'village');   // Staub/Sand/Schnee an den Stiefeln
    this.mesh.position.copy(this.position);
    this.mesh.rotation.y = rot;
    this.scene.add(this.mesh);
  }

  /** Gebiet gewechselt: Stiefel passend einstauben (src/data/heroDetail.js BOOT_DUST) */
  setArea(areaId) {
    this.areaId = areaId;
    this.parts?.anim?.detail?.setBoot(areaId);
  }

  /** Gesichtsausdruck zu einem Ereignis (FACE_EVENTS: attack, hurt, levelUp, loot, dialog, heal) */
  emote(event) {
    const e = FACE_EVENTS[event], face = this.parts?.anim?.face;
    if (e && face) face.express(e[0], e[1], e[2]);
  }

  /**
   * Kopf und Augen zu einem Punkt drehen (naher Gegner oder Bewohner), null = geradeaus/umherschauen.
   * `combat`: Gegner nah → konzentrierter Grundausdruck (FACE_COMBAT).
   */
  lookAt(pos, combat = false) {
    const anim = this.parts?.anim, face = anim?.face;
    if (!anim) return;
    let yaw = null, pitch = 0;
    if (pos && this.mesh) {
      const dx = pos.x - this.position.x, dz = pos.z - this.position.z;
      let a = Math.atan2(dx, dz) - this.mesh.rotation.y;
      a = Math.atan2(Math.sin(a), Math.cos(a));
      if (Math.abs(a) < HEAD_LOOK.ignore) {
        const H = HEAD_LOOK;
        yaw = Math.max(-H.maxYaw, Math.min(H.maxYaw, a));
        pitch = Math.max(-H.maxPitch, Math.min(H.maxPitch, Math.atan2((pos.y || 0) + 1.2 - this.position.y - 1.5, Math.hypot(dx, dz))));
      }
    }
    anim.setLook?.(yaw, pitch);
    if (face) {
      if (yaw !== null) face.lookAt(Math.max(-1, Math.min(1, yaw / HEAD_LOOK.eyeYaw)), Math.max(-1, Math.min(1, pitch / 0.4)));
      else if (this._lookOn) face.lookAt(null);
      if (combat !== this._combatFace) face.setBase(combat ? FACE_COMBAT.expr : null, FACE_COMBAT.amount);
    }
    this._lookOn = yaw !== null; this._combatFace = combat;
  }

  /**
   * Alle Werte neu berechnen: Klassen-Grundwerte + angelegte Ausrüstung.
   * + Skilltree-Knoten + Level-Bonus.
   */
  recalcStats() {
    const s = this.def.stats;
    const sum = { damage: 0, attackSpeed: 0, health: 0, mana: 0, crit: 0, moveSpeed: 0, manaRegen: 0, armor: 0, block: 0,
      arrowChance: 0, dualSpeed: 0, healthRegen: 0, dodgeRecharge: 0, warmth: 0 };
    const specials = {};
    // Vertraute Waffen: aus allen gelernten Startknoten (eigene Klasse + erreichte fremde Klassen)
    this.familiar = new Set();
    for (const id of this.allocated) {
      const n = this.tree.byId.get(id);
      if (n?.familiar) for (const f of FAMILIARITY.byClass[n.familiar]) this.familiar.add(f);
    }
    // Knoten-Werte; Waffen-Knoten wirken nur mit vertrauter Waffe ihres Bereichs
    const mainFam = familyOf(this.inventory.equipment.weapon);
    for (const id of this.allocated) {
      const n = this.tree.byId.get(id);
      if (!n?.stats) continue;
      if (n.weapon && !(FAMILIARITY.byClass[n.area] || []).includes(mainFam)) continue;
      for (const k in n.stats) sum[k] = (sum[k] || 0) + n.stats[k];
    }
    sum.health += LEVELS.healthPerLevel * (this.level - 1);
    sum.mana += LEVELS.manaPerLevel * (this.level - 1);
    for (const it of Object.values(this.inventory.equipment)) {
      if (!it) continue;
      if (it.armor) sum.armor += it.armor;
      for (const a of it.affixes) sum[a.id] += a.value;
      if (it.special) specials[it.special] = true;
    }
    const eq = this.inventory.equipment;
    const w = eq.weapon;
    // Element-Kristalle in den Waffen (Linus, src/data/crystals.js): Zusatzschaden wie die Baum-Knoten
    for (const it of [w, eq.offhand]) if (it?.crystal) sum[`${it.crystal.el}Add`] = (sum[`${it.crystal.el}Add`] || 0) + it.crystal.add;
    // Regionswaffen: eingebautes Element (src/data/items.js → REGION_ELEMENT), wirkt wie die Element-Knoten
    for (const it of [w, eq.offhand]) if (it?.elem) {
      const k = it.elem.el;
      sum[`${k}Add`] = (sum[`${k}Add`] || 0) + it.elem.add;
      sum[`${k}Chance`] = (sum[`${k}Chance`] || 0) + it.elem.chance;
    }
    const L = loadout(eq);
    this.loadout = L;
    const avg = (it) => (it?.damage ? (it.damage[0] + it.damage[1]) / 2 : WEAPON.referenceAvg);
    const fam = (it) => (isFamiliar(it, this.familiar) ? 1 + FAMILIARITY.bonus / 100 : 1);
    const weaponAvg = avg(w) * fam(w);
    // Zweite Waffe: eigener Schaden (abwechselnde Hiebe), +15 % Angriffstempo
    if (L.dual) sum.attackSpeed += DUAL_WIELD.attackSpeed + sum.dualSpeed;
    const offMult = L.dual ? (avg(eq.offhand) * fam(eq.offhand)) / weaponAvg : 1;
    // Köcher: kleiner Bogenschaden-Bonus + Pfeiltyp
    const arrows = quiverArrows(L.quiver);
    if (arrows) { sum.damage += arrows.bonus; if (arrows.kind) arrows.chance = Math.min(90, arrows.chance + sum.arrowChance); }
    const oldMaxH = this.stats?.maxHealth, oldMaxM = this.stats?.maxMana;
    this.stats = {
      maxHealth: s.maxHealth + sum.health,
      maxMana: s.maxMana + sum.mana,
      manaRegen: s.manaRegen + sum.manaRegen,
      healthRegen: s.healthRegen + sum.healthRegen,
      moveSpeed: s.moveSpeed * (1 + sum.moveSpeed / 100),
      autoTargetRange: s.autoTargetRange,
      critChance: (s.critChance ?? PLAYER.critChance) + sum.crit / 100,
      critMultiplier: PLAYER.critMultiplier,
      // Waffenschaden im Verhältnis zur Startwaffe × Schadensbonus
      damageMult: (weaponAvg / WEAPON.referenceAvg) * (1 + sum.damage / 100),
      attackSpeed: 1 + sum.attackSpeed / 100,
      armor: sum.armor,
      warmth: Math.min(60, sum.warmth),   // Pelzware: Kälte steigt um so viel Prozent langsamer (src/systems/Cold.js)
      weaponDamage: w ? w.damage : WEAPON.baseDamage,
      // Blocken nur mit Schild (Grundwert des Schilds + Fertigkeitsbaum), höchstens BLOCK.max
      block: L.shield ? Math.min(BLOCK.max, shieldBlock(L.shield) + (sum.block || 0)) : 0,
      dual: L.dual, offMult, arrows, dodgeRecharge: sum.dodgeRecharge,
      familiarMain: isFamiliar(w, this.familiar),
      // Elementarwerte aus dem Fertigkeitsbaum (src/systems/EnemyManager.js → damage, applyElement)
      elem: {
        fire: { add: sum.fireAdd || 0, chance: sum.fireChance || 0, more: sum.fireMore || 0, burnMore: sum.fireBurn || 0 },
        frost: { add: sum.frostAdd || 0, chance: sum.frostChance || 0, more: sum.frostMore || 0, freezeLess: sum.frostFreeze || 0 },
        lightning: { add: sum.lightningAdd || 0, chance: sum.lightningChance || 0, more: sum.lightningMore || 0, jumps: sum.lightningJumps || 0 },
        nature: { add: sum.natureAdd || 0, chance: sum.natureChance || 0, more: sum.natureMore || 0, rootMore: sum.natureRoot || 0 },
      },
    };
    this.specials = specials;
    // Leben/Mana nicht über das neue Maximum, bei mehr Maximum anteilig auffüllen
    if (oldMaxH) {
      this.health = Math.min(this.stats.maxHealth, this.health + Math.max(0, this.stats.maxHealth - oldMaxH));
      this.mana = Math.min(this.stats.maxMana, this.mana + Math.max(0, this.stats.maxMana - oldMaxM));
    }
  }

  /** Anteil des Schadens, der durch Rüstung abgehalten wird (0..1) */
  get armorReduction() { return this.stats.armor / (this.stats.armor + 60); }

  get maxHealth() { return this.stats.maxHealth; }
  get maxMana() { return this.stats.maxMana; }
  /** Unverwundbar durch Ausweichen oder Schildsprung */
  get isDodging() { return this.dodgeSafe > 0 || !!this.dash; }

  /** Richtung, in die Fähigkeiten wirken (zum Ziel, sonst Blickrichtung) */
  aimDir() {
    // Touch: mit gezogener Fähigkeitstaste gezielt → genau diese Richtung
    if (this.action?.aim) return new THREE.Vector3(this.action.aim.x, 0, this.action.aim.z);
    if (this.target) {
      const d = this.target.position.clone().sub(this.position).setY(0);
      if (d.lengthSq() > 0.01) return d.normalize();
    }
    return new THREE.Vector3(Math.sin(this.facing), 0, Math.cos(this.facing));
  }

  /** Ziel für die laufende Aktion: bei Touch-Zielen nur ein Gegner, der ungefähr in der gezogenen Richtung steht */
  aimTarget() {
    const a = this.action?.aim, t = this.target;
    if (!a || !t) return t;
    const d = t.position.clone().sub(this.position).setY(0).normalize();
    return d.x * a.x + d.z * a.z > 0.87 ? t : null; // höchstens etwa 30° daneben
  }

  /** Startet Standardangriff (slot = -1) oder Fähigkeit 0..2, falls möglich (aim: Touch-Zielrichtung {x, z}) */
  _tryUse(slot, aim = null) {
    let def = this.basicAttack();
    if (slot >= 0) {
      const id = this.skillSlots[slot];
      if (!id) { this.events.push({ type: 'emptySlot' }); return; }
      def = this.skill(id);
      if (this.cooldown(id) > 0) return;
      if (!meetsNeeds(def.needs, this.inventory.equipment)) { this.events.push({ type: 'needsWeapon', needs: def.needs, name: def.name }); return; }
      const cost = this.manaCost(def);
      if (this.mana < cost) { this.events.push({ type: 'noMana' }); return; }
      this.mana -= cost;
      this.cooldownById[id] = def.cooldown;
      this.emote('strain');   // Fähigkeit: angestrengtes Gesicht
      if (def.element === 'fire' || def.fireCracks) this.fireCasts = (this.fireCasts || 0) + 1;   // wärmt in der Kälte (Cold.js)
    }
    // Angriffstempo macht den Standardangriff schneller
    const duration = slot < 0 ? def.duration / this.stats.attackSpeed : def.duration;
    // Pfeile aus dem Köcher: Standardangriff und Bogen-Fähigkeiten
    if (this.stats.arrows?.kind && def.arrow && (slot < 0 || def.needs === 'bow')) def = { ...def, quiverArrow: this.stats.arrows };
    if (slot >= 0) { this.comboStep = null; this.comboT = 0; }
    // Wirbelschlag und Bodenstampfen haben eigene Abläufe (src/data/attacks.js → WHIRL, STOMP)
    let dur = duration;
    if (def.anim === 'whirl') { const t = timingOf(WHIRL.clip); dur = t.total; def = { ...def, castAt: 2, tm: t }; }
    if (def.anim === 'stomp') {
      const S = STOMP;
      dur = S.antic + S.rise + S.apex + S.fall + S.impactHold + S.recover;
      def = { ...def, castAt: 2 };
    }
    // Fähigkeit mit eigener Blender-Animation: Dauer und Wirkungszeitpunkt aus dem Clip
    if (def.clip && !def.tm && slot >= 0 && def.anim !== 'whirl' && def.anim !== 'stomp') {
      const t = timingOf(def.clip);
      dur = t.total;
      def = { ...def, tm: t, castAt: def.type === 'charge' || def.type === 'leapShot' ? 2 : t.hitAt };
    }
    this.action = { def, timer: 0, duration: dur, cast: false, basic: slot < 0, slot, charge: 0, aim, id: ++this._actionId || (this._actionId = 1) };
    this.combatT = 5;
  }

  /** Combo-Art nach Ausrüstung: Schwert / schwere Waffe / beidhändig / Bogen / Stäbe (src/data/attacks.js → COMBOS) */
  _combo() {
    const L = this.loadout;
    if (L.dual) return { c: COMBOS.dual, set: 'Dual' };
    if (L.family === 'bow') return { c: COMBOS.bow };
    if (L.family === 'staff') return { c: COMBOS.staff };
    if (L.family === 'nature') return { c: COMBOS.nature };
    const heavy = L.family === 'axe' || L.family === 'mace';
    return { c: heavy ? COMBOS.heavy : COMBOS.sword, set: L.shield ? 'Shield' : 'Sword' };
  }

  cooldown(id) { return this.cooldownById[id] || 0; }

  /**
   * Standardangriff nach Waffe (nicht nach Klasse): Nahkampfwaffe → Hieb, Bogen → Pfeil, Stab → Zauberkugel.
   * Beidhändig: abwechselnd rechte und linke Hand, die linke mit dem Schaden der zweiten Waffe.
   */
  basicAttack() {
    this.emote('attack');
    const L = this.loadout;
    const base = (CLASSES[L.basicClass] || this.def).basic;
    // Combo: innerhalb des Zeitfensters kommt der nächste Schlag, sonst beginnt sie von vorn
    const { c, set } = this._combo();
    let i = this.comboT > 0 && this.comboStep != null ? this.comboStep + 1 : 0;
    if (i >= c.steps.length) i = c.loopFrom ?? 0;
    this.comboStep = i;
    this.comboT = 0;
    const st = c.steps[i];
    const clip = typeof st.clip === 'number' ? `Combo_${set}_${st.clip}` : st.clip;
    const tm = timingOf(clip);
    const def = { ...base, damage: [base.damage[0] * st.dmg, base.damage[1] * st.dmg], feel: st.feel,
      duration: tm.total / c.tempo, castAt: tm.hitAt, clip, tm,
      combo: { i, of: c.steps.length, step: st.step || 0, ring: !!st.ring, bash: !!st.bash && set === 'Shield', window: c.window } };
    if (st.range) def.range = st.range;
    if (st.arc) def.arc = st.arc;
    // Fernkampf- und Zauber-Combos: eigene Werte je Schlag (src/data/attacks.js → COMBOS)
    for (const k of ['type', 'explode', 'pierce', 'speed', 'size', 'element', 'effectChance', 'fx', 'from']) if (st[k] !== undefined) def[k] = st[k];
    if (L.dual) {
      def.hand = st.hand || 'R';
      if (def.hand === 'L') def.handMult = this.stats.offMult;
      if (def.hand === 'X') def.handMult = (1 + this.stats.offMult) / 2;
    }
    return def;
  }

  /** Bauteile der Ausrüstung, die Haltung/Animation ändern (Neuaufbau des Modells nötig) */
  _loadoutKey() {
    const e = this.inventory.equipment;
    return `${e.weapon?.modelId}|${e.offhand?.modelId}`;
  }

  /**
   * Automatisch blocken (nur mit Schild). tierId: Stufe des Angreifers (normal/strong/elite/boss).
   * @returns {boolean} true = geblockt, kein Schaden
   */
  tryBlock(tierId) {
    if (!this.stats.block || this.fainted || this.isDodging) return false;
    if (Math.random() >= blockChanceVs(this.stats.block, tierId)) return false;
    this.blockT = 0.35;
    this.invulnerable = Math.max(this.invulnerable, BLOCK.pause);
    this.combatT = 5;
    this.events.push({ type: 'block' });
    // Panzer des Sandtyrannen: geblockter Treffer verspritzt Gift ringsum (src/data/items.js → BOSS_EFFECTS.venomGuard)
    if (this.specials?.venomGuard && !(this.venomGuardT > 0)) {
      const V = BOSS_EFFECTS.venomGuard;
      this.venomGuardT = 0.6;
      this.pendingCasts.push({ def: { type: 'nova', range: V.radius, damage: [V.min, V.min * V.damage], element: 'nature',
        color: 0x9cc84a, feel: 'light', isBossFx: true, unblockable: true } });
    }
    return true;
  }

  /**
   * Fähigkeit mit allen gelernten Verbesserungen (große Skilltree-Knoten).
   * Gibt eine Kopie zurück; die Daten in classes.js bleiben unverändert.
   */
  skill(id) {
    const base = skillDef(id);
    const def = { ...base, buff: base.buff ? { ...base.buff } : undefined };
    for (const nid of this.allocated) {
      const n = this.tree.byId.get(nid);
      if (!n?.upgrade) continue;
      const up = CLASSES[n.upgrade.cls].upgrades[n.upgrade.index];
      if (up.skill !== id) continue;
      for (const [k, m] of Object.entries(up.mods || {})) {
        if (Array.isArray(def[k])) def[k] = def[k].map((v) => v * m);
        else if (typeof def[k] === 'number') def[k] *= m;
        else if (def.buff && typeof def.buff[k] === 'number') def.buff[k] *= m;
      }
      if (up.add) Object.assign(def, up.add);
      if (up.countAdd) {
        if (def.type === 'chain') def.jumps += up.countAdd;
        else if (def.type === 'rain') def.waves = (def.waves || 1) + up.countAdd;
        else def.count = (def.count || 1) + up.countAdd;
        if (def.type === 'projectile' && !def.spread) def.spread = 0.25;
      }
    }
    if (def.cooldown && def.cooldown < 0.5) def.cooldown = 0.5;
    return def;
  }

  // --- Erfahrung & Skilltree ------------------------------------------------
  /** XP bekommen. @returns {number} Anzahl Level-Ups */
  gainXp(amount) {
    if (this.level >= LEVELS.maxLevel) return 0;
    this.xp += amount;
    let ups = 0;
    while (this.level < LEVELS.maxLevel && this.xp >= xpToNext(this.level)) {
      this.xp -= xpToNext(this.level);
      this.level++;
      this.emote('levelUp');
      this.skillPoints += LEVELS.pointsPerLevel;
      ups++;
    }
    if (ups) {
      this.recalcStats();
      this.health = this.maxHealth; // Level-Up heilt komplett
      this.mana = this.maxMana;
    }
    return ups;
  }

  get xpNeeded() { return xpToNext(this.level); }

  /** Kann dieser Knoten gelernt werden? (Punkt übrig + mit gelerntem Knoten verbunden) */
  canAllocate(nodeId) {
    if (this.skillPoints <= 0 || this.allocated.has(nodeId) || !this.tree.byId.has(nodeId)) return false;
    return this.tree.adj.get(nodeId).some((nb) => this.allocated.has(nb));
  }

  /** Knoten lernen. @returns {object|null} der Knoten */
  allocate(nodeId) {
    if (!this.canAllocate(nodeId)) return null;
    const node = this.tree.byId.get(nodeId);
    this.allocated.add(nodeId);
    this.skillPoints--;
    if (node.unlock && !this.unlocked.has(node.unlock)) {
      this.unlocked.add(node.unlock);
      const free = this.skillSlots.indexOf(null);
      if (free >= 0) this.skillSlots[free] = node.unlock; // automatisch auf freie Taste legen
    }
    this.recalcStats();
    return node;
  }

  /** Darf dieser Knoten einzeln zurückgenommen werden (ohne andere abzuhängen)? */
  canRefund(nodeId) { return canRemove(this.allocated, nodeId, this.startNode); }

  /** Einen Knoten zurücknehmen (Punkt kommt zurück). @returns {boolean} */
  refund(nodeId) {
    if (!this.canRefund(nodeId)) return false;
    const node = this.tree.byId.get(nodeId);
    this.allocated.delete(nodeId);
    this.skillPoints++;
    if (node.unlock) {
      this.unlocked.delete(node.unlock);
      this.skillSlots = this.skillSlots.map((id) => (id === node.unlock ? null : id));
    }
    this.recalcStats();
    return true;
  }

  /** Gelernte Fähigkeiten aus den Knoten neu bestimmen */
  _syncUnlocked() {
    this.unlocked = new Set();
    for (const id of this.allocated) { const u = this.tree.byId.get(id)?.unlock; if (u) this.unlocked.add(u); }
    this.skillSlots = (this.skillSlots || [null, null, null]).map((id) => (id && this.unlocked.has(id) ? id : null));
    if (!this.skillSlots.some(Boolean)) this.skillSlots[0] = this.def.skills[0].id;
  }

  /** Alle Punkte zurückgeben (bei Oma Linde gegen Gold) */
  resetTree() {
    const spent = this.allocated.size - 1;
    this.allocated = new Set([this.startNode]);
    this.skillPoints += spent;
    const startSkill = this.def.skills[0].id;
    this.unlocked = new Set([startSkill]);
    this.skillSlots = [startSkill, null, null];
    this.recalcStats();
    return spent;
  }

  /** Spielstand der Figur als einfaches Objekt (für localStorage) */
  serialize() {
    return {
      name: this.name, classId: this.classId, colors: this.colors,
      level: this.level, xp: this.xp, skillPoints: this.skillPoints,
      treeVersion: TREE_VERSION, allocated: [...this.allocated], skillSlots: this.skillSlots,
      potions: this.potions,
      crystals: this.crystals,
      inventory: { bag: this.inventory.bag, equipment: this.inventory.equipment, gold: this.inventory.gold },
    };
  }

  /** Spielstand laden */
  restore(d) {
    this.setup(d.classId, d.colors, d.name);
    Object.assign(this, { level: d.level, xp: d.xp, skillPoints: d.skillPoints });
    // Alter Skilltree (vor dem großen gemeinsamen Baum): alle Punkte zurück, Hinweis im Spiel
    if (d.treeVersion !== TREE_VERSION) {
      const spent = Math.max(0, (d.allocated?.length || 1) - 1);
      this.skillPoints += spent;
      this.allocated = new Set([this.startNode]);
      this.skillSlots = [this.def.skills[0].id, null, null];
      this.treeRefunded = spent;            // Game zeigt eine Nachricht
    } else {
      this.allocated = new Set(d.allocated.filter((id) => this.tree.byId.has(id)));
      this.allocated.add(this.startNode);
      this.skillSlots = d.skillSlots;
    }
    this._syncUnlocked();
    this.potions = { ...d.potions };
    this.crystals = { fire: 0, frost: 0, lightning: 0, nature: 0, ...(d.crystals || {}) };
    const inv = this.inventory;
    inv.bag = d.inventory.bag.slice(0, inv.size);
    while (inv.bag.length < inv.size) inv.bag.push(null);
    inv.equipment = { ...inv.equipment, ...d.inventory.equipment };
    // Ältere Spielstände: Datenmodell nachtragen, Schild-Platz → Nebenhand
    for (const it of [...inv.bag, ...Object.values(inv.equipment)]) upgradeItem(it, d.classId);
    inv.migrate();
    if (!inv.equipment.body) inv.equipment.body = starterGear(d.classId).body;
    inv.gold = d.inventory.gold;
    this.recalcStats();
    this.health = this.maxHealth; this.mana = this.maxMana;
    this.refreshModel();
  }

  /** Fähigkeit auf eine Taste (0 = X, 1 = Y, 2 = B) legen; tauscht, falls schon belegt */
  assignSkill(id, slot) {
    if (!this.unlocked.has(id)) return;
    const old = this.skillSlots.indexOf(id);
    if (old >= 0) this.skillSlots[old] = this.skillSlots[slot];
    this.skillSlots[slot] = id;
  }

  /** Manakosten (legendärer Sternen-Effekt: 25 % weniger) */
  manaCost(def) { return Math.round(def.manaCost * (this.specials.manaSaver ? 0.75 : 1)); }

  /**
   * @param {number} dt Zeit seit letztem Frame (s)
   * @param {Input} input
   * @param {Enemy|null} target nächster Gegner (Auto-Zielerkennung) oder null
   * @param {World} world für Kollision
   */
  update(dt, input, target, world) {
    if (this.fainted) { this.parts.anim?.play('faint', true); this.parts.anim?.update(dt); return; }
    this.target = target;
    this._input = input;
    this._updateBuffs(dt);
    this.slowTimer = Math.max(0, (this.slowTimer || 0) - dt);
    this.holdTimer = Math.max(0, (this.holdTimer || 0) - dt);
    const st = this.stats;
    this.invulnerable = Math.max(0, this.invulnerable - dt);
    // Schutz im Sprungangriff: wie unverwundbar, aber ohne Treffer-Blinken (sonst verschwindet die Figur in der Luft)
    this.safeT = Math.max(0, (this.safeT || 0) - dt);
    this.mana = Math.min(st.maxMana, this.mana + st.manaRegen * dt);
    // Olafs Fischsuppe (src/data/meals.js): Prozent des Höchstlebens pro Sekunde
    const regen = st.healthRegen + (this.buffs.regen ? this.buffs.regen.value : 0) + (this.buffs.meal?.regen ? st.maxHealth * this.buffs.meal.regen / 100 : 0);
    this.health = Math.min(st.maxHealth, this.health + regen * dt);
    for (const id in this.cooldownById) this.cooldownById[id] = Math.max(0, this.cooldownById[id] - dt);
    // Außerhalb des Kampfes: Schwert an den Gürtel, Schild/Bogen/Stab auf den Rücken
    this.combatT = Math.max(0, (this.combatT || 0) - dt);
    // Wo die Waffen hängen, entscheidet der Ausrüstungs-Manager (Game.tick → gearManager.update)

    // Kamera schaut von "Süden" -> Bildschirm-oben = Welt -Z
    const mv = new THREE.Vector3(input.move.x, 0, -input.move.y);
    const moving = mv.lengthSq() > 0.0001;

    if (input.pressed('potionHealth')) this._drink('health');
    if (input.pressed('potionMana')) this._drink('mana');

    // Ausweichen: Ladungen füllen sich nacheinander wieder auf
    const D = PLAYER.dodge;
    if (this.dodgeCharges < D.charges) {
      this.dodgeCharge += dt / (D.recharge / (1 + (st.dodgeRecharge || 0) / 100));
      if (this.dodgeCharge >= 1) { this.dodgeCharges++; this.dodgeCharge = this.dodgeCharges < D.charges ? this.dodgeCharge - 1 : 0; }
    }
    this.dodgeSafe = Math.max(0, this.dodgeSafe - dt);
    if (input.pressed('dodge') && !(this.holdTimer > 0) && this.dodgeTimer <= 0 && !this.dash && this.dodgeCharges > 0) this._startDodge(moving ? mv : null, target);

    // Angriffe/Fähigkeiten starten. Fähigkeiten, die während eines laufenden
    // Angriffs gedrückt werden, merken wir uns kurz (Eingabepuffer) –
    // so geht kein Tastendruck verloren.
    const pressedSkill = SKILL_ACTIONS.findIndex((a) => input.pressed(a));
    if (pressedSkill >= 0) this.queued = { slot: pressedSkill, time: 0.5, aim: input.touch?.takeAim(SKILL_ACTIONS[pressedSkill]) || null };
    if (this.queued) { this.queued.time -= dt; if (this.queued.time <= 0) this.queued = null; }
    // Angriff während eines Schlags gedrückt: gemerkt, damit die Combo flüssig weiterläuft
    if (input.pressed('attack')) this.attackBuf = 0.45;
    this.attackBuf = Math.max(0, (this.attackBuf || 0) - dt);
    if (!this.action) this.comboT = Math.max(0, (this.comboT || 0) - dt);
    const act0 = this.action;
    if (act0?.basic && act0.def.tm && !this.queued && !this.isDodging
      && act0.timer >= act0.duration * act0.def.tm.chainAt && (input.held('attack') || this.attackBuf > 0)) {
      // Combo: nach dem Nachschwingen direkt der nächste Schlag (ohne Rückkehr in die Haltung)
      this.action = null; this.comboT = act0.def.combo?.window || 0.3; this.attackBuf = 0;
      this._tryUse(-1);
    } else if (!this.action && !this.isDodging) {
      if (this.queued) { this._tryUse(this.queued.slot, this.queued.aim); this.queued = null; }
      else if (input.held('attack') || this.attackBuf > 0) { this.attackBuf = 0; this._tryUse(-1); }
    }

    // Auto-Zielerkennung: zum Gegner drehen, sonst in Laufrichtung
    let targetAngle = null;
    if (this.action?.aim) targetAngle = Math.atan2(this.action.aim.x, this.action.aim.z);
    else if (target) targetAngle = Math.atan2(target.position.x - this.position.x, target.position.z - this.position.z);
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
      // schnell am Anfang, sanft auslaufend (die Strecke ergibt genau d.dist)
      const d = this.dodgeMove, t0 = 1 - this.dodgeTimer / D.time;
      this.dodgeTimer -= dt;
      const t1 = 1 - Math.max(0, this.dodgeTimer) / D.time, ease = (t) => 1 - (1 - t) ** 2;
      this.position.addScaledVector(this.dodgeDir, d * (ease(t1) - ease(t0)));
      if (this.dodgeTimer <= 0 && world.slipAt?.(this.position.x, this.position.z)) {
        (this.slideVel ||= new THREE.Vector3()).copy(this.dodgeDir).multiplyScalar(world.slipCarry || 6);   // auf Eis: weiterrutschen
      }
      if (this.dodgeTimer <= 0 && this.specials.sparkStep) this.addBuff({ speed: 1.6, time: 2 }, 0xfff27a);
      if (this.dodgeTimer <= 0 && this.teleporting) {
        this.teleporting = false; this.mesh.visible = true;
        this.events.push({ type: 'teleport', at: this.position.clone(), arrive: true });
      }
      if (!P.anim) P.body.position.y = Math.sin(t1 * Math.PI) * 0.25; // einfache Figur: kleiner Hüpfer
      if (targetAngle !== null && target) this.facing = lerpAngle(this.facing, targetAngle, Math.min(1, PLAYER.turnSpeed * dt));
    } else {
      P.body.rotation.x = 0;
      const speedBuff = this.buffs.speed ? this.buffs.speed.value : 1;
      const sticky = this.holdTimer > 0 ? 0 : this.slowTimer > 0 ? 0.5 : 1; // Skorpion packt: fest; Spinnennetz: halb so schnell
      this.dodgeRecover = Math.max(0, this.dodgeRecover - dt);
      // Bogen/Stäbe: Angriff im Laufen (attacks.js → COMBOS.*.mobile), Nahkampf: im Schlag fast stehen (Ausfallschritt übernimmt)
      const mob = this.action?.basic ? this._combo().c.mobile : 0;
      const actMove = !this.action ? 1 : this.action.def.anim === 'stomp' ? 0 : this.action.def.anim === 'whirl' ? WHIRL.moveSpeed
        : mob ? mob : this.action.striking ? 0.15 : 0.45;
      const speed = st.moveSpeed * speedBuff * sticky * actMove * (this.dodgeRecover > 0 ? 0.5 : 1) * (this.coldMul ?? 1);
      // Rutscheis (Cold.js → world.slipAt): Schwung baut sich langsam auf und ab, die Figur gleitet nach
      const slide = this.slideVel ||= new THREE.Vector3();
      const slip = world.slipAt?.(this.position.x, this.position.z) || 0;
      const want = _want.copy(mv).multiplyScalar(speed);
      if (slip > 0) {
        const acc = world.slipAccel || [30, 2.4];
        slide.lerp(want, Math.min(1, dt * (acc[0] + (acc[1] - acc[0]) * slip)));
      } else slide.copy(want);
      this.position.addScaledVector(slide, dt);
      if (this.action?.leap) targetAngle = this.action.leap.angle;
      if (targetAngle !== null) this.facing = lerpAngle(this.facing, targetAngle, Math.min(1, PLAYER.turnSpeed * dt));
      if (moving) this.walkTime += dt * 10 * mv.length() * speedBuff;
      else this.walkTime *= 0.8;
      const sw = Math.sin(this.walkTime);
      P.body.position.y = P.anim ? 0 : Math.abs(sw) * 0.08;   // Blender-Figur läuft selbst
      P.footL.position.z = sw * 0.22;
      P.footR.position.z = -sw * 0.22;
    }

    this._updateAction(dt);

    world.resolveCollision(this.position, this.radius);
    // Treppen und Absätze (z. B. Wachturm im Funkelwald): weich hinauf, beim Heruntertreten schnell hinab
    const stand = world.standHeight?.(this.position.x, this.position.z) ?? 0;
    const dy = stand - this.position.y;
    this.position.y = Math.abs(dy) < 0.01 ? stand : this.position.y + dy * Math.min(1, dt * (dy > 0 ? 14 : 9));
    this.mesh.position.copy(this.position);
    this.mesh.rotation.y = this.facing;

    // Blender-Animationen (nur wenn ein Modell mit Animationen geladen ist)
    if (P.anim) {
      const act = this.action, a = act?.def.anim;
      const basic = act?.basic;
      const swing = act?.def.hand === 'L' ? 'attackL' : 'attack';
      this.blockT = Math.max(0, (this.blockT || 0) - dt);
      this.venomGuardT = Math.max(0, (this.venomGuardT || 0) - dt);
      const state = this.dash ? 'attack' : (this.dodgeTimer > 0 || (this.dodgeRecover > 0 && !act)) ? this.dodgeAnim
        : a === 'shoot' ? 'shoot' : a === 'cast' ? (basic ? 'attack' : 'cast') : a === 'cheer' ? 'cheer'
        : a === 'spin' ? 'spin' : a ? swing
        : this.blockT > 0 ? 'block' : moving ? 'walk' : this.combatT > 0 && P.anim.has(this._readyClip()) ? this._readyClip() : 'idle';
      const dodging = state === this.dodgeAnim;
      // Neue Angriffe (Combo-Schläge, Wirbel, Stampfen): Blender-Aktion direkt, Bild für Bild am Angriffs-Zeitgeber
      // ausgerichtet – so passen Treffer, Hit Stop und Zeitlupe genau zur Pose.
      const clip = act && !this.dash && !dodging ? this._clipFor(act) : null;
      if (clip) {
        // Angriff im Laufen: nur der Oberkörper spielt den Angriff, die Beine laufen weiter (Animator.setLegs)
        const mobile = moving && act.basic && !!this._combo().c.mobile;
        P.anim.play(mobile ? `${clip}#upper` : clip, true, act.id !== this._animActId, 0.07);
        this._animActId = act.id;
        P.anim.setTime(Math.min(P.anim.duration(clip) - 0.001, act.timer * P.anim.duration(clip) / act.duration));
        P.anim.setLegs?.(mobile ? 'walk' : null, Math.max(0.5, mv.length() * (this.buffs.speed ? this.buffs.speed.value : 1)));
        P.anim.update(dt);
        return;
      }
      P.anim.setLegs?.(null);
      P.anim.play(state, dodging || state === 'block', dodging && this._dodgeRestart);
      this._dodgeRestart = false;
      // Tempo: Angriffe passen in ihre Dauer, Laufen passt zur Geschwindigkeit
      if (act && !this.dash && !dodging) P.anim.setSpeed(Math.min(3, P.anim.duration(state) / Math.max(0.25, act.def.duration)));
      else if (dodging) P.anim.setSpeed(P.anim.duration(state) / (D.time + D.recover + 0.06));
      else if (state === 'block') P.anim.setSpeed(P.anim.duration('block') / 0.35);
      else if (state === 'walk') P.anim.setSpeed(Math.max(0.5, mv.length() * (this.buffs.speed ? this.buffs.speed.value : 1)));
      else P.anim.setSpeed(1);
      P.anim.update(dt);
    }
  }

  /** Kampfhaltung der Klasse mit der aktuellen Waffenhaltung (Blender: Ready_<Klasse>_<Haltung>) */
  _readyClip() {
    const cls = { knight: 'Knight', sorceress: 'Sorceress', ranger: 'Ranger', druid: 'Druid' }[this.classId] || 'Knight';
    const hold = this.loadout?.dual ? 'Dual' : { bow: 'Bow', staff: 'Staff', nature: 'Staff' }[this.loadout?.family] || 'Sword';
    return `Ready_${cls}_${hold}`;
  }

  /** Blender-Aktion zum laufenden Angriff (null = alte Zuordnung über den Spielzustand) */
  _clipFor(act) {
    const A = this.parts.anim;
    const d = act.def;
    let name = d.clip;
    if (d.anim === 'whirl') name = this.loadout.dual ? 'Whirl_Dual' : 'Whirl';
    if (d.anim === 'stomp') name = 'Stomp';
    return name && A.has(name) ? name : null;
  }

  /** Animation des laufenden Angriffs + Auslösen der Wirkung */
  _updateAction(dt) {
    const P = this.parts, a = this.action;
    P.body.rotation.y = 0;
    P.arm.rotation.set(0, 0, 0);
    P.swoosh.material.opacity = 0;
    P.swoosh.visible = false;   // unsichtbar = nicht zeichnen
    if (!a) return;
    const t0 = a.timer;
    a.timer += dt;
    const k = Math.min(1, a.timer / a.duration);
    const wave = Math.sin(k * Math.PI);
    if (a.def.anim === 'whirl') return this._updateWhirl(a, t0);
    if (a.def.anim === 'stomp') return this._updateStomp(a, dt);
    // Combo-Schlag: Ausfallschritt während Schlag und Nachschwingen
    const tm = a.def.tm;
    if (tm) {
      const sc = a.duration / tm.total;
      const s0 = tm.antic * sc, s1 = (tm.antic + tm.strike + tm.follow * 0.5) * sc;
      a.striking = a.timer >= s0 * 0.7 && a.timer < s1;
      const step = a.def.combo?.step || 0;
      if (step && a.timer > s0 * 0.6 && t0 < s1) {
        const ease = (x) => 1 - (1 - Math.min(1, Math.max(0, x))) ** 2;
        const f0 = ease((t0 - s0 * 0.6) / (s1 - s0 * 0.6)), f1 = ease((a.timer - s0 * 0.6) / (s1 - s0 * 0.6));
        let dist = step * (f1 - f0);
        // nicht in den Gegner hineinlaufen
        if (this.target) dist = Math.min(dist, Math.max(0, this.target.position.distanceTo(this.position) - (this.target.radius || 0.5) - 0.7));
        const dir = this.aimDir();
        this.position.addScaledVector(dir, dist);
        if (!a.stepped && dist > 0) { a.stepped = true; this.events.push({ type: 'attackStep', dir }); }
      }
      // Mit Schild: der Abschluss-Schlag beginnt mit einem Schildstoß
      if (a.def.combo?.bash && !a.bashed && a.timer >= tm.antic * sc * 0.45) {
        a.bashed = true;
        const d = a.def;
        this.pendingCasts.push({ def: { type: 'melee', anim: 'bash', damage: [d.damage[0] * 0.3, d.damage[1] * 0.3],
          range: 1.7, arc: 1.1, feel: 'medium', stun: 0.3 } });
        this.events.push({ type: 'bash' });
      }
    }
    // Alter flacher Schwung-Bogen nur noch für die Ersatzfigur ohne Animationen (sonst: WeaponTrail)
    const oldFx = !this._clipFor(a);
    switch (a.def.anim) {
      case 'swing':
        P.arm.rotation.y = 0.9 - wave * 2.4;
        P.swoosh.rotation.z = Math.PI / 2; P.swoosh.scale.setScalar(1);
        P.swoosh.material.opacity = oldFx ? wave * 0.45 : 0;
        P.swoosh.visible = oldFx;
        break;
      case 'spin':
        P.body.rotation.y = k * Math.PI * 2;
        P.arm.rotation.y = -1.2;
        P.swoosh.rotation.z = k * Math.PI * 2; P.swoosh.scale.setScalar(a.def.range / 2);
        P.swoosh.material.opacity = oldFx ? wave * 0.6 : 0;
        P.swoosh.visible = oldFx;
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
    if (a.def.type === 'charge') this._updateCharge(a, t0);
    if (a.def.type === 'leapShot') this._updateLeapShot(a, t0);
    if (!a.cast && k >= (a.def.castAt ?? 0.5)) {
      a.cast = true;
      this.pendingCasts.push({ def: a.def });
    }
    if (k >= 1) {
      this.action = null;
      if (a.basic && a.def.combo) this.comboT = a.def.combo.window;
    }
  }

  /**
   * Aufgeladener Schuss: nach dem Spannen hält die Figur die Pose, solange die Taste gedrückt ist
   * (höchstens charge.max Sekunden). Loslassen schießt; Schaden wächst mit der Ladung.
   */
  _updateCharge(a, t0) {
    const tm = a.def.tm, C = a.def.charge, sc = a.duration / tm.total;
    const drawnAt = tm.antic * sc;
    if (!a.fired && a.timer >= drawnAt) {
      const held = a.slot >= 0 && this._input?.held(SKILL_ACTIONS[a.slot]);
      if (held && a.charge < C.max) {
        a.charge = Math.min(C.max, a.charge + (a.timer - Math.max(t0, drawnAt)));
        a.timer = drawnAt;                    // Pose halten
        a.charging = true;
        return;
      }
      a.fired = true; a.charging = false;
      const k = a.charge / C.max, m = 1 + (C.mult - 1) * k;
      const d = a.def;
      this.pendingCasts.push({ def: { ...d, type: 'projectile', damage: [d.damage[0] * m, d.damage[1] * m], pierce: k >= C.pierceAt,
        size: d.size * (1 + k * 0.6), speed: d.speed * (1 + k * 0.4), feel: k > 0.6 ? 'finisher' : 'heavy', chargeK: k, fx: 'chargeShot' } });
      this.events.push({ type: 'chargeShot', k });
    }
  }

  /** Rückwärtssprung-Schuss: Figur springt nach hinten (Blick bleibt beim Ziel) und schießt in der Luft */
  _updateLeapShot(a, t0) {
    const tm = a.def.tm, sc = a.duration / tm.total;
    const s0 = tm.antic * sc, s1 = (tm.antic + tm.strike) * sc;
    if (a.timer > s0 && t0 < s1) {
      const f = (x) => Math.min(1, Math.max(0, (x - s0) / (s1 - s0)));
      const ease = (x) => 1 - (1 - x) ** 2;
      const back = new THREE.Vector3(-Math.sin(this.facing), 0, -Math.cos(this.facing));
      this.position.addScaledVector(back, a.def.distance * (ease(f(a.timer)) - ease(f(t0))));
      this.parts.body.position.y = Math.sin(f(a.timer) * Math.PI) * 0.7;
      this.invulnerable = Math.max(this.invulnerable, 0.1);
      if (!a.jumped) { a.jumped = true; this.events.push({ type: 'leapShot' }); }
    } else if (a.timer >= s1) this.parts.body.position.y = 0;
    const shotAt = (tm.antic + tm.strike * 0.55) * sc;
    if (!a.fired && a.timer >= shotAt) { a.fired = true; this.pendingCasts.push({ def: { ...a.def, type: 'projectile' } }); }
  }

  /** Wirbelschlag: ausholen, mehrere schnelle Drehungen mit je einem Treffer, abfangen */
  _updateWhirl(a, t0) {
    const P = this.parts, W = WHIRL, tm = a.def.tm;
    const s0 = tm.antic, s1 = tm.antic + tm.strike;
    const spinK = Math.min(1, Math.max(0, (a.timer - s0) / tm.strike));
    // weich anlaufen und auslaufen, dazwischen schnell
    const e = spinK < 0.12 ? (spinK / 0.12) ** 2 * 0.06 : spinK > 0.9 ? 1 - ((1 - spinK) / 0.1) ** 2 * 0.05 : 0.06 + (spinK - 0.12) / 0.78 * 0.89;
    P.body.rotation.y = e * Math.PI * 2 * W.spins;   // gegen den Uhrzeigersinn: die Schwerthand führt
    a.striking = a.timer >= s0 && a.timer < s1;
    a.spinAngle = this.facing + P.body.rotation.y;
    for (let i = 0; i < W.spins; i++) {
      const at = s0 + tm.strike * (i + 0.5) / W.spins;
      if (t0 < at && a.timer >= at) {
        const d = a.def;
        this.pendingCasts.push({ def: { ...d, type: 'nova', anim: 'whirlHit', damage: [d.damage[0] * W.dmgPerSpin, d.damage[1] * W.dmgPerSpin],
          feel: W.feel, noRing: true, spin: i } });
      }
    }
    if (a.timer >= a.duration) { this.action = null; P.body.rotation.y = 0; }
  }

  /**
   * Bodenstampfen als Sprungangriff: Ausholen → Sprung zum Ziel (kurze Zeitlupe oben) → Absturz →
   * Aufprall (Druckwelle, Risse, Brocken, Staub) → Waffe herausziehen. Zeiten: src/data/attacks.js → STOMP.
   */
  _updateStomp(a, dt) {
    const S = STOMP, P = this.parts;
    if (!a.leap) {
      const from = this.position.clone();
      let to;
      const tg = this.aimTarget();
      if (tg && tg.position.distanceTo(from) < S.reach + (tg.radius || 0)) {
        const d = tg.position.clone().sub(from).setY(0);
        const len = d.length();
        to = from.clone().addScaledVector(d.normalize(), Math.max(0, len - S.landBefore - (tg.heavy ? (tg.radius || 1) - 0.6 : 0)));
      } else {
        to = from.clone().add(new THREE.Vector3(Math.sin(this.facing), 0, Math.cos(this.facing)).multiplyScalar(S.hop));
      }
      const dir = to.clone().sub(from).setY(0);
      a.leap = { from, to, angle: dir.lengthSq() > 0.01 ? Math.atan2(dir.x, dir.z) : this.facing, phase: 'antic' };
      this.events.push({ type: 'stompStart', to: to.clone(), range: a.def.range, fire: !!a.def.fireCracks });
    }
    const L = a.leap, t = a.timer;
    const tRise = S.antic, tApex = tRise + S.rise, tFall = tApex + S.apex, tLand = tFall + S.fall, tRec = tLand + S.impactHold;
    this.facing = lerpAngle(this.facing, L.angle, Math.min(1, dt * 18));
    let y = 0, h = 0;
    if (t < tRise) { L.phase = 'antic'; }
    else if (t < tLand) {
      // Flug: waagerecht gleichmäßig, senkrecht schnell hoch, oben kurz schweben, dann hinunterstürzen
      const air = (t - tRise) / (tLand - tRise);
      h = air;
      if (t < tApex) { const u = (t - tRise) / S.rise; y = S.height * (1 - (1 - u) ** 2.2); L.phase = 'rise'; }
      else if (t < tFall) { y = S.height; L.phase = 'apex'; }
      else { const u = (t - tFall) / S.fall; y = S.height * (1 - u * u); L.phase = 'fall'; }
      const hx = h < 0.5 ? 2 * h * h : 1 - (-2 * h + 2) ** 2 / 2;
      const p = L.from.clone().lerp(L.to, hx);
      this.position.x = p.x; this.position.z = p.z;
      this.safeT = Math.max(this.safeT || 0, 0.15);
    } else {
      L.phase = t < tRec ? 'impact' : 'recover';
      if (!a.cast) {
        a.cast = true;
        this.position.x = L.to.x; this.position.z = L.to.z;
        this.safeT = Math.max(this.safeT || 0, 0.25);
        this.pendingCasts.push({ def: { ...a.def, type: 'nova', anim: 'stompHit', feel: S.feel, noRing: true, unblockable: true } });
        this.events.push({ type: 'stompImpact', at: this.position.clone(), range: a.def.range, fire: !!a.def.fireCracks });
      }
    }
    P.body.position.y = y;
    a.striking = t >= tRise;
    if (t >= a.duration) { this.action = null; P.body.position.y = 0; }
  }

  startDash(def) {
    const dir = this.aimDir();
    // Mit Ziel: genau vor dem Gegner landen statt darüber hinaus
    let dist = def.distance;
    const tg = this.aimTarget();
    if (tg) dist = Math.min(dist, Math.max(0.5, tg.position.distanceTo(this.position) - 0.9));
    this.dash = { dir, speed: dist / def.dashTime, timer: def.dashTime, total: def.dashTime, impact: def.impact };
    this.action = null;
  }

  addBuff(buff, color) {
    for (const key of ['armor', 'speed', 'regen', 'shield', 'thorns']) {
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
    aura.visible = color !== null;   // unsichtbar = nicht zeichnen (spart einen Zeichenaufruf je Figur)
  }

  _drink(kind) {
    const full = kind === 'health' ? this.health >= this.maxHealth : this.mana >= this.maxMana;
    if (this.potions[kind] <= 0) { this.events.push({ type: 'noPotion', kind }); return; }
    if (full) { this.events.push({ type: 'full', kind }); return; }
    this.potions[kind]--;
    const amount = Math.round(POTIONS[kind].restore * (1 + Settings.difficulty.potionBonus));
    if (kind === 'health') this.health = Math.min(this.maxHealth, this.health + amount);
    else this.mana = Math.min(this.maxMana, this.mana + amount);
    this.events.push({ type: 'drink', kind, amount });
  }

  /** Schaden abbekommen. Gibt den tatsächlichen Schaden zurück (0 = ausgewichen/geschützt). */
  /**
   * Ausweichschritt starten: in Stick-Richtung, ohne Richtung kurz nach hinten (weg vom
   * nächsten Gegner). Bricht einen laufenden Angriff ab. Die Animation (vorne/hinten/links/rechts)
   * richtet sich nach der Blickrichtung.
   */
  _startDodge(mv, target) {
    const D = PLAYER.dodge;
    if (mv) this.dodgeDir.copy(mv).normalize();
    else if (target) this.dodgeDir.copy(this.position).sub(target.position).setY(0).normalize();
    else this.dodgeDir.set(-Math.sin(this.facing), 0, -Math.cos(this.facing));
    if (this.dodgeDir.lengthSq() < 0.01) this.dodgeDir.set(-Math.sin(this.facing), 0, -Math.cos(this.facing));
    this.dodgeMove = mv ? D.distance : D.backDistance;
    // Mit Ziel bleibt der Blick beim Gegner, sonst schaut die Figur in Laufrichtung
    if (!target) this.facing = mv ? Math.atan2(this.dodgeDir.x, this.dodgeDir.z) : this.facing;
    const rel = Math.atan2(this.dodgeDir.x, this.dodgeDir.z) - this.facing;
    const fx = Math.cos(rel), sx = Math.sin(rel); // vorne/hinten, links/rechts (aus Sicht der Figur)
    this.dodgeAnim = Math.abs(fx) >= Math.abs(sx) ? (fx > 0 ? 'dodgeF' : 'dodgeB') : (sx > 0 ? 'dodgeL' : 'dodgeR');
    this.dodgeTimer = D.time; this.dodgeRecover = D.recover; this.dodgeSafe = D.safe;
    // Zauberin: Teleport-Schritt – verschwindet kurz in Funken (classes.js → dodge: 'teleport')
    this.teleporting = this.def?.dodge === 'teleport';
    if (this.teleporting) { this.events.push({ type: 'teleport', at: this.position.clone() }); this.mesh.visible = false; }
    if (this.dodgeCharges === D.charges) this.dodgeCharge = 0;
    this.dodgeCharges--;
    this.action = null; this.queued = null;
    this.comboStep = null; this.comboT = 0; this.attackBuf = 0;   // Ausweichen bricht jede Combo ab
    this.parts.body.rotation.y = 0; this.parts.body.position.y = 0;
    this._dodgeRestart = true; // gleiche Richtung zweimal: Animation neu starten
    this.events.push({ type: 'dodge', dir: this.dodgeDir.clone(), anim: this.dodgeAnim });
  }

  takeDamage(amount, info = {}) {
    if (this.fainted || this.isDodging || this.invulnerable > 0 || this.safeT > 0) return 0;
    this.combatT = 5;
    // Schild: Nahkampf und Geschosse können geblockt werden, Sprung- und Bodenangriffe nicht
    if (!info.unblockable && this.tryBlock(info.tier || 'normal')) return 0;
    this.emote('hurt');
    if (this.buffs.armor) amount *= 1 - this.buffs.armor.value;
    // Schutzschild fängt Schaden ab, bis er aufgebraucht ist
    if (this.buffs.shield) {
      const absorbed = Math.min(this.buffs.shield.value, amount);
      this.buffs.shield.value -= absorbed;
      amount -= absorbed;
      if (this.buffs.shield.value <= 0) delete this.buffs.shield;
      if (amount <= 0) { this.invulnerable = PLAYER.hurtInvulnerable; this.events.push({ type: 'shieldBlock' }); return 0; }
    }
    amount = Math.max(1, Math.round(amount * (1 - this.armorReduction)));
    this.health = Math.max(0, this.health - amount);
    this.invulnerable = PLAYER.hurtInvulnerable;
    if (this.health <= 0) this.fainted = true;
    return amount;
  }

  /** Spinnennetz klebt an der Figur: für `time` Sekunden langsamer */
  applySlow(time, kind = 'web') {
    if (this.fainted || this.isDodging) return;
    if (!(this.slowTimer > 0)) this.events.push({ type: 'sticky', kind });
    this.slowTimer = Math.max(this.slowTimer || 0, time);
  }

  /** Elite-Skorpion packt die Figur mit der Schere: für `time` Sekunden kein Laufen und kein Ausweichen */
  hold(time) {
    if (this.fainted || this.isDodging) return false;
    if (!(this.holdTimer > 0)) this.events.push({ type: 'held' });
    this.holdTimer = Math.max(this.holdTimer || 0, time);
    return true;
  }

  /** Nach der Ohnmacht am Startpunkt aufwachen */
  wakeUp() {
    this.fainted = false;
    this.health = this.maxHealth;
    this.mana = this.maxMana;
    this.position.copy(this.spawn);
    this.action = null; this.dodgeTimer = 0; this.dodgeRecover = 0; this.dodgeSafe = 0; this.dash = null; this.buffs = {}; this.slowTimer = 0; this.holdTimer = 0; this.slideVel?.set(0, 0, 0);
    this.invulnerable = 1.5;
    this.mesh.rotation.z = 0;
  }
}

export function lerpAngle(a, b, t) {
  let d = b - a;
  while (d > Math.PI) d -= Math.PI * 2;
  while (d < -Math.PI) d += Math.PI * 2;
  return a + d * t;
}
