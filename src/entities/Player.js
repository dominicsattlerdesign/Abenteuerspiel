import * as THREE from 'three';
import { PLAYER, POTIONS } from '../data/config.js';
import { CLASSES, CLASS_ORDER } from '../data/classes.js';
import { buildTree, canRemove } from '../data/skilltree.js';
import { Settings } from '../systems/Settings.js';
import { buildCharacter, disposeObject } from './PlayerModel.js';
import { GearManager } from '../systems/GearManager.js';
import { Inventory } from '../systems/Inventory.js';
import { starterWeapon, starterGear, upgradeItem } from '../systems/Items.js';
import { WEAPON } from '../data/items.js';
import { LEVELS, xpToNext } from '../data/progression.js';
import { FAMILIARITY, DUAL_WIELD, BLOCK } from '../data/combat.js';
import { loadout, shieldBlock, blockChanceVs, quiverArrows, isFamiliar, meetsNeeds } from '../systems/Loadout.js';
import { familyOf } from '../data/items.js';

/** Alle Fähigkeiten aller Klassen (Baum: auch fremde Fähigkeiten lernbar) */
const SKILL_INDEX = new Map();
for (const c of CLASS_ORDER) for (const s of CLASSES[c].skills) SKILL_INDEX.set(s.id, { def: s, cls: c });
export const skillDef = (id) => SKILL_INDEX.get(id)?.def;

const SKILL_ACTIONS = ['skill1', 'skill2', 'skill3'];
/** Version des Fertigkeitsbaums im Spielstand (2 = großer gemeinsamer Baum) */
export const TREE_VERSION = 2;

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
    this.inventory.equipment.weapon = starterWeapon(classId);
    Object.assign(this.inventory.equipment, starterGear(classId));
    this.potions = { ...PLAYER.potions };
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
    this.mesh.position.copy(this.position);
    this.mesh.rotation.y = rot;
    this.scene.add(this.mesh);
  }

  /**
   * Alle Werte neu berechnen: Klassen-Grundwerte + angelegte Ausrüstung.
   * + Skilltree-Knoten + Level-Bonus.
   */
  recalcStats() {
    const s = this.def.stats;
    const sum = { damage: 0, attackSpeed: 0, health: 0, mana: 0, crit: 0, moveSpeed: 0, manaRegen: 0, armor: 0, block: 0,
      arrowChance: 0, dualSpeed: 0, healthRegen: 0, dodgeRecharge: 0 };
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
      weaponDamage: w ? w.damage : WEAPON.baseDamage,
      // Blocken nur mit Schild (Grundwert des Schilds + Fertigkeitsbaum), höchstens BLOCK.max
      block: L.shield ? Math.min(BLOCK.max, shieldBlock(L.shield) + (sum.block || 0)) : 0,
      dual: L.dual, offMult, arrows, dodgeRecharge: sum.dodgeRecharge,
      familiarMain: isFamiliar(w, this.familiar),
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
    if (this.target) {
      const d = this.target.position.clone().sub(this.position).setY(0);
      if (d.lengthSq() > 0.01) return d.normalize();
    }
    return new THREE.Vector3(Math.sin(this.facing), 0, Math.cos(this.facing));
  }

  /** Startet Standardangriff (slot = -1) oder Fähigkeit 0..2, falls möglich */
  _tryUse(slot) {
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
    }
    // Angriffstempo macht den Standardangriff schneller
    const duration = slot < 0 ? def.duration / this.stats.attackSpeed : def.duration;
    // Pfeile aus dem Köcher: Standardangriff und Bogen-Fähigkeiten
    if (this.stats.arrows?.kind && def.arrow && (slot < 0 || def.needs === 'bow')) def = { ...def, quiverArrow: this.stats.arrows };
    this.action = { def, timer: 0, duration, cast: false, basic: slot < 0 };
    this.combatT = 5;
  }

  cooldown(id) { return this.cooldownById[id] || 0; }

  /**
   * Standardangriff nach Waffe (nicht nach Klasse): Nahkampfwaffe → Hieb, Bogen → Pfeil, Stab → Zauberkugel.
   * Beidhändig: abwechselnd rechte und linke Hand, die linke mit dem Schaden der zweiten Waffe.
   */
  basicAttack() {
    const L = this.loadout;
    const base = (CLASSES[L.basicClass] || this.def).basic;
    if (!L.dual) return base;
    this.dualLeft = !this.dualLeft;
    return this.dualLeft ? { ...base, handMult: this.stats.offMult, hand: 'L' } : { ...base, hand: 'R' };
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
    this._updateBuffs(dt);
    this.slowTimer = Math.max(0, (this.slowTimer || 0) - dt);
    const st = this.stats;
    this.invulnerable = Math.max(0, this.invulnerable - dt);
    this.mana = Math.min(st.maxMana, this.mana + st.manaRegen * dt);
    const regen = st.healthRegen + (this.buffs.regen ? this.buffs.regen.value : 0);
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
    if (input.pressed('dodge') && this.dodgeTimer <= 0 && !this.dash && this.dodgeCharges > 0) this._startDodge(moving ? mv : null, target);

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
      // schnell am Anfang, sanft auslaufend (die Strecke ergibt genau d.dist)
      const d = this.dodgeMove, t0 = 1 - this.dodgeTimer / D.time;
      this.dodgeTimer -= dt;
      const t1 = 1 - Math.max(0, this.dodgeTimer) / D.time, ease = (t) => 1 - (1 - t) ** 2;
      this.position.addScaledVector(this.dodgeDir, d * (ease(t1) - ease(t0)));
      if (this.dodgeTimer <= 0 && this.specials.sparkStep) this.addBuff({ speed: 1.6, time: 2 }, 0xfff27a);
      if (!P.anim) P.body.position.y = Math.sin(t1 * Math.PI) * 0.25; // einfache Figur: kleiner Hüpfer
      if (targetAngle !== null && target) this.facing = lerpAngle(this.facing, targetAngle, Math.min(1, PLAYER.turnSpeed * dt));
    } else {
      P.body.rotation.x = 0;
      const speedBuff = this.buffs.speed ? this.buffs.speed.value : 1;
      const sticky = this.slowTimer > 0 ? 0.5 : 1; // Spinnennetz: halb so schnell
      this.dodgeRecover = Math.max(0, this.dodgeRecover - dt);
      const speed = st.moveSpeed * speedBuff * sticky * (this.action ? 0.45 : 1) * (this.dodgeRecover > 0 ? 0.5 : 1);
      this.position.addScaledVector(mv, speed * dt);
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
      const state = this.dash ? 'attack' : (this.dodgeTimer > 0 || (this.dodgeRecover > 0 && !act)) ? this.dodgeAnim
        : a === 'shoot' ? 'shoot' : a === 'cast' ? (basic ? 'attack' : 'cast') : a === 'cheer' ? 'cheer'
        : a === 'spin' ? 'spin' : a ? swing
        : this.blockT > 0 ? 'block' : moving ? 'walk' : 'idle';
      const dodging = state === this.dodgeAnim;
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
    // Mit Ziel: genau vor dem Gegner landen statt darüber hinaus
    let dist = def.distance;
    if (this.target) dist = Math.min(dist, Math.max(0.5, this.target.position.distanceTo(this.position) - 0.9));
    this.dash = { dir, speed: dist / def.dashTime, timer: def.dashTime, total: def.dashTime, impact: def.impact };
    this.action = null;
  }

  addBuff(buff, color) {
    for (const key of ['armor', 'speed', 'regen', 'shield']) {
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
    if (this.dodgeCharges === D.charges) this.dodgeCharge = 0;
    this.dodgeCharges--;
    this.action = null; this.queued = null;
    this._dodgeRestart = true; // gleiche Richtung zweimal: Animation neu starten
    this.events.push({ type: 'dodge', dir: this.dodgeDir.clone(), anim: this.dodgeAnim });
  }

  takeDamage(amount, info = {}) {
    if (this.fainted || this.isDodging || this.invulnerable > 0) return 0;
    this.combatT = 5;
    // Schild: Nahkampf und Geschosse können geblockt werden, Sprung- und Bodenangriffe nicht
    if (!info.unblockable && this.tryBlock(info.tier || 'normal')) return 0;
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
  applySlow(time) {
    if (this.fainted || this.isDodging) return;
    if (!(this.slowTimer > 0)) this.events.push({ type: 'sticky' });
    this.slowTimer = Math.max(this.slowTimer || 0, time);
  }

  /** Nach der Ohnmacht am Startpunkt aufwachen */
  wakeUp() {
    this.fainted = false;
    this.health = this.maxHealth;
    this.mana = this.maxMana;
    this.position.copy(this.spawn);
    this.action = null; this.dodgeTimer = 0; this.dodgeRecover = 0; this.dodgeSafe = 0; this.dash = null; this.buffs = {}; this.slowTimer = 0;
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
