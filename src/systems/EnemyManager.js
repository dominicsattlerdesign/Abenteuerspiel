import * as THREE from 'three';
import { Enemy } from '../entities/Enemy.js';
import { Boss } from '../entities/Boss.js';
import { SandBoss } from '../entities/SandBoss.js';
import { ShadowFx } from './ShadowFx.js';

/** Ereignisse, die das Spiel (Sound, Kamera, Licht, Banner) vom Boss bekommt */
const BOSS_EVENTS = new Set(['phase', 'roar', 'telegraph', 'sweep', 'rain', 'summon', 'land', 'bossLand', 'hiss', 'snap',
  'lunge', 'leap', 'spit', 'splat', 'steam', 'skitter', 'introName', 'introEnd', 'dying', 'eyeOut', 'dissolve', 'motes', 'sting', 'burrow', 'quake', 'spines',
  // Gletscherherz (src/entities/IceBoss.js)
  'golemRoar', 'golemStep', 'wallBreak', 'golemSlam', 'golemThrow', 'golemImpact', 'golemBreath', 'golemStorm', 'golemAvalanche', 'golemNova',
  'golemFree', 'stuck', 'plates', 'regrow', 'iceSpikeUp', 'golemCollapse']);
import { ENEMIES, ACTIVE_RANGE } from '../data/enemies.js';
import { IceBoss } from '../entities/IceBoss.js';
import { SPAWNS, forestCamps } from '../data/spawns.js';
import { housesIn } from '../data/areaHouses.js';
import { GROUPS } from '../data/groups.js';
import { ELEMENTS, ELEMENT_ORDER, ELEMENT_RULES, elementOf } from '../data/elements.js';
import { FEEL } from '../data/attacks.js';
import { STUN_BAR } from '../data/combat.js';
import { BOSS_EFFECTS } from '../data/items.js';
import { HIT_MATERIAL, ENEMY_FX } from '../data/vfx.js';
import { glowTexture } from './World.js';

const FEEL_ORDER = ['ranged', 'light', 'skill', 'medium', 'heavy', 'finisher', 'slam'];

const SHOT_GEO = new THREE.IcosahedronGeometry(1, 1);
const SHOT_MAT = new THREE.MeshBasicMaterial({ color: 0xfffbe8 });
const WEB_MAT = new THREE.MeshBasicMaterial({ color: 0xe8dcff });
/** Wüste: Kaktusstachel (längliche Spitze) und Giftspucke der Schlange */
const SPINE_GEO = new THREE.ConeGeometry(0.28, 1.6, 4).rotateX(Math.PI / 2);
const SPINE_MAT = new THREE.MeshBasicMaterial({ color: 0xf2e6c2 });
const VENOM_MAT = new THREE.MeshBasicMaterial({ color: 0x9aff5a });
const PUDDLE_GEO = new THREE.CircleGeometry(1, 24);
/** Frostzinnen: Schneebrocken der Schneebestie, Eisklumpen (stark/Elite) */
const SNOW_MAT = new THREE.MeshLambertMaterial({ color: 0xf4f7fa, flatShading: true });
const ICECHUNK_GEO = new THREE.IcosahedronGeometry(1, 0);
const ICECHUNK_MAT = new THREE.MeshStandardMaterial({ color: 0xbfe4f2, emissive: 0x2e5a70, roughness: 0.2, flatShading: true });
const SHOT_LOOK = {
  snowball: { geo: SHOT_GEO, mat: SNOW_MAT, size: 0.42, trail: 0xffffff, puff: [0xffffff, 0xdfe8f0, 0xc8d6e2], spin: true, snow: true },
  iceChunk: { geo: ICECHUNK_GEO, mat: ICECHUNK_MAT, size: 0.5, trail: 0xbfe4f2, puff: [0xd8f0fa, 0x9cc8e0, 0xffffff], spin: true, snow: true },
  spine: { geo: SPINE_GEO, mat: SPINE_MAT, size: 0.32, trail: 0xe8dcb4, puff: [0xe8dcb4, 0xc8a878], spin: false },
  venom: { geo: SHOT_GEO, mat: VENOM_MAT, size: 0.26, trail: 0x8aff4a, puff: [0x9aff5a, 0x4a8a2a], spin: true },
  web: { geo: SHOT_GEO, mat: WEB_MAT, size: 0.42, trail: 0xffffff, puff: [0xffffff, 0xfdfcf0], spin: true },
  puff: { geo: SHOT_GEO, mat: SHOT_MAT, size: 0.3, trail: 0xffffff, puff: [0xffffff, 0xfdfcf0], spin: true },
};
/** Eisspitzen (Bodenschlag des Frostbären) */
const SPIKE_GEO = new THREE.ConeGeometry(0.22, 1.1, 5).translate(0, 0.55, 0);
const SPIKE_MAT = new THREE.MeshStandardMaterial({ color: 0xc8ecf8, emissive: 0x3a7a96, emissiveIntensity: 0.5, roughness: 0.15, flatShading: true });
/** Schnee- und Eisfarben für Staub, Wolken und Splitter */
const SNOW_COLS = [0xffffff, 0xe6eef5, 0xcfdde8];
const ICE_COLS = [0xd8f0fa, 0xa8d4ea, 0x7fb4d4];

/** Eisblock um eingefrorene Gegner (Frostpfeile) */
const ICE_GEO = new THREE.IcosahedronGeometry(1, 0);
const ICE_MAT = new THREE.MeshStandardMaterial({ color: 0xbfe6f2, emissive: 0x3a6a80, roughness: 0.15,
  transparent: true, opacity: 0.55, depthWrite: false, flatShading: true });

/** Ranken um die Füße festgehaltener Gegner (Natur): gebogene Dornenranken, Höhe 1 = Gegnergröße */
const VINE_MAT = new THREE.MeshStandardMaterial({ color: 0x4f7a3a, emissive: 0x1c3a14, roughness: 0.8, flatShading: true });
function makeVines() {
  const g = new THREE.Group();
  const geo = new THREE.ConeGeometry(0.09, 1, 5);
  geo.translate(0, 0.5, 0);
  for (let i = 0; i < 7; i++) {
    const a = i / 7 * Math.PI * 2;
    const m = new THREE.Mesh(geo, VINE_MAT);
    m.position.set(Math.sin(a) * 0.75, 0, Math.cos(a) * 0.75);
    m.rotation.set(Math.cos(a) * -0.5, 0, Math.sin(a) * 0.5);   // zur Mitte geneigt
    m.scale.setScalar(0.7 + (i % 3) * 0.2);
    g.add(m);
  }
  const ring = new THREE.Mesh(new THREE.TorusGeometry(0.75, 0.06, 4, 14), VINE_MAT);
  ring.rotation.x = Math.PI / 2; ring.position.y = 0.15;
  g.add(ring);
  g.visible = false;
  return g;
}

/** Gewichtete Zufallsauswahl aus { name: gewicht } */
function pickWeighted(mix) {
  const total = Object.values(mix).reduce((a, b) => a + b, 0);
  let x = Math.random() * total;
  for (const [k, w] of Object.entries(mix)) { x -= w; if (x <= 0) return k; }
  return Object.keys(mix)[0];
}
const randInt = (a, b) => a + Math.floor(Math.random() * (b - a + 1));

/** Verwaltet alle Gegner: Erzeugen, Aktualisieren, Treffer, Besiegen. */
export class EnemyManager {
  constructor(scene, world, effects) {
    this.scene = scene; this.world = world; this.effects = effects;
    this.enemies = [];
    this.groups = [];
    this.shots = [];   // Pusteball-Geschosse der Gegner
    this.puddles = []; // Giftpfützen der Elite-Schlange
    this.defeated = 0;
    this.hits = 0; // Treffer seit dem letzten Frame (für Vibration)
    this.hitFeel = null; // stärkster Treffer seit dem letzten Frame (Hit Stop, Kamerawackeln, Geräusch)
    this.hitCrit = false;
    this.shadowFx = new ShadowFx(scene);   // Schattenrauch der Schattenwölfe
    this.dissolving = [];                  // besiegte Schattenwölfe, die sich gerade auflösen
    this.spikes = [];                      // Eisspitzen-Ringe (Frostbär)
    this.blasts = [];                      // Eisringe zerspringender Elite-Splitterlinge
  }

  /** Alle Gegnergruppen des Funkelwalds erzeugen (beim Betreten) – Lager & Mengen aus spawns.js */
  spawnForest(world, cleared = {}) {
    this.clear();
    this.world = world;
    const now = Date.now(), keep = SPAWNS.respawnMinutes * 60000;
    forestCamps().forEach((c, campId) => {
      // Besiegte Lager bleiben eine Weile leer (Spielstand: quest.clearedCamps) – sonst ist der Wald
      // nach jedem Besuch im Dorf wieder voll, und Erfahrung/Beute verdoppeln sich
      if (cleared[campId] && now - cleared[campId] < keep) return;
      const cfg = SPAWNS.zones[c.zone.id];
      this._awayFromHouses(world, c);
      this._spawnGroup({ zone: c.zone, cfg, x: c.x, z: c.z, count: c.size, guardian: c.guardian,
        elite: c.guardian || Math.random() < cfg.elite, campId });
    });
  }

  /**
   * Gegner-Lager eines beliebigen Gebiets erzeugen (z. B. aus einem Szenen-Modul unter src/areas/).
   * @param camps [{ x, z, size, zone: { mix: { gegnerId: Gewicht }, level: [von, bis] }, strong?, elite?, eliteType?, guardian? }]
   */
  spawnCamps(world, camps) {
    this.clear();
    this.world = world;
    for (const c of camps) {
      this._awayFromHouses(world, c);
      this._spawnGroup({ zone: c.zone, cfg: { strong: c.strong ?? 0.1 }, x: c.x, z: c.z, count: c.size,
        guardian: !!c.guardian, elite: !!c.elite, eliteType: c.eliteType });
    }
  }

  /** Lager nicht in ein begehbares Haus stellen: zu nah → vom Haus weg an dessen Rand schieben */
  _awayFromHouses(world, c) {
    for (const h of housesIn(world?.areaId)) {
      const dx = c.x - h.x, dz = c.z - h.z, d = Math.hypot(dx, dz), min = h.r + 9;   // auch vor der Tür Platz
      if (d >= min) continue;
      const k = d > 0.01 ? min / d : 1;
      c.x = h.x + (d > 0.01 ? dx : 0) * k; c.z = h.z + (d > 0.01 ? dz : min) * k;
    }
  }

  /**
   * Bewohner eines Hauses (src/data/areaHouses.js) auf ihre Plätze im Innenraum stellen.
   * @param spots [{ pos, yaw }] aus dem Innenraum (spot_foe…), zone { mix, level, cap }
   */
  spawnAtSpots(world, spots, zone, { elite = false, strong = 0.2, campId } = {}) {
    this.world = world;
    const g = { zone, cfg: { strong }, alive: [], campId };
    spots.forEach((s, i) => {
      const type = pickWeighted(zone.mix);
      const tier = elite && i === 0 ? 'elite' : Math.random() < strong ? 'strong' : 'normal';
      const level = Math.min(zone.cap ?? Infinity, randInt(...zone.level));
      const e = new Enemy(this.scene, ENEMIES[type], s.pos.x, s.pos.z, { level, tier });
      e.group = g; e.manager = this;
      if (e.mesh) e.mesh.rotation.y = s.yaw ?? 0;
      g.alive.push(e);
      this.enemies.push(e);
    });
    this.groups.push(g);
    return g;
  }

  /** Gegner draußen beiseitelegen (beim Betreten eines Hauses) – unsichtbar, ohne Update */
  stash() {
    const s = { enemies: this.enemies, groups: this.groups, world: this.world };
    for (const e of s.enemies) if (e.mesh) e.mesh.visible = false;
    this.enemies = []; this.groups = [];
    return s;
  }

  /** Gegner im Haus entfernen, die von draußen zurückholen */
  restore(s) {
    for (const e of this.enemies) { this._dropStatus(e); e.dispose(); }
    for (const e of this.dissolving) e.dispose();
    this.dissolving = [];
    this.enemies = s.enemies; this.groups = s.groups; this.world = s.world;
    for (const e of this.enemies) if (e.mesh && !e.dead) e.mesh.visible = true;
  }

  /** Alle Gegner entfernen (Gebietswechsel, z. B. ins Dorf) */
  clear(world) {
    for (const e of this.enemies) { this._dropStatus(e); e.dispose(); }
    for (const e of this.dissolving) e.dispose();
    this.dissolving = [];
    for (const s of this.shots) { this.scene.remove(s.mesh); if (s.halo) { this.scene.remove(s.halo); s.halo.material.dispose(); } }
    this.shots = [];
    for (const p of this.puddles) { this.scene.remove(p.mesh); p.mesh.material.dispose(); }
    this.puddles = [];
    for (const sp of this.spikes) this.scene.remove(sp.g);
    this.spikes = [];
    for (const b of this.blasts) { this.scene.remove(b.mesh); b.mesh.material.dispose(); b.fill.material.dispose(); }
    this.blasts = [];
    this.enemies = [];
    this.groups = [];
    if (world) this.world = world;
  }

  /**
   * Eine Gruppe erzeugen.
   * @param g { zone, cfg, x, z, count, elite, guardian }
   */
  _spawnGroup(g) {
    g.alive = [];
    const zone = g.zone;
    // Schattenwölfe jagen im Rudel: ist einer dabei, kommt ein zweiter mit
    const types = Array.from({ length: g.count }, () => pickWeighted(zone.mix));
    if (g.elite && g.eliteType) types[0] = g.eliteType;   // z. B. Elite-Skorpion für einen Auftrag
    if (types.includes('schattenwolf') && types.length < SPAWNS.maxGroup) types.push('schattenwolf');
    types.forEach((type, i) => {
      const a = (i / types.length) * Math.PI * 2;
      const pos = new THREE.Vector3(g.x + Math.cos(a) * 1.8, 0, g.z + Math.sin(a) * 1.8);
      this.world.resolveCollision(pos, 0.7);
      const tier = g.elite && i === 0 ? 'elite' : Math.random() < (g.cfg?.strong ?? 0) ? 'strong' : 'normal';
      // Wächter sind 1 Level höher, aber nie über dem höchsten Gegnerlevel des Gebiets (zone.cap)
      const level = Math.min(zone.cap ?? Infinity, randInt(...zone.level) + (g.guardian ? 1 : 0));
      const e = new Enemy(this.scene, ENEMIES[type], pos.x, pos.z, { level, tier });
      e.group = g;
      e.manager = this;
      g.alive.push(e);
      this.enemies.push(e);
    });
  }

  /** Darf noch ein Gegner angreifen? (zählt ihn gleich mit) */
  requestEngage() {
    if (this.engaged >= SPAWNS.maxAttackers) return false;
    this.engaged++;
    return true;
  }

  /** Nächster lebender Gegner im Radius (für die Auto-Zielerkennung) */
  nearest(pos, range) {
    let best = null, bestD = range;
    for (const e of this.enemies) {
      if (e.untargetable) continue;   // eingegraben / abgetaucht
      // Große Gegner (Boss) zählen ab ihrem Rand, nicht ab der Mitte
      const d = e.position.distanceTo(pos) - (e.heavy ? e.radius - 0.6 : 0);
      if (d < bestD) { best = e; bestD = d; }
    }
    return best;
  }

  /**
   * Fügt einem Gegner Schaden zu (mit Krit-Chance, Zahl, Funken, Zuständen).
   * @param def    Angriffs-Definition mit damage [von, bis], optional slow/root
   * @param owner  die Spielfigur (für Krit-Chance & Schadensbonus)
   */
  damage(e, def, owner, fromPos, quiet = false) {
    if (e.dead || e.untargetable) return;
    if (e.invulnerable > 0) { // Boss beim Brüllen: kein Schaden
      if (Math.random() < 0.15) this.effects.number(e.position, ':sk_shield:', 'info');
      return;
    }
    const st = owner.stats;
    const crit = Math.random() < st.critChance;
    const el = elementOf(def);
    // handMult: Hieb der zweiten Waffe (beidhändig) mit deren eigenem Schaden
    let dmg = (def.damage[0] + Math.random() * (def.damage[1] - def.damage[0])) * st.damageMult * (def.handMult || 1);
    if (crit) dmg *= st.critMultiplier;
    // Elementarschaden aus dem Fertigkeitsbaum (+ % für Treffer dieses Elements)
    if (el !== 'physical' && !def.isElemFx) dmg *= 1 + (st.elem?.[el]?.more || 0) / 100;
    // Elementtrank von Wilma: eine Weile mehr Schaden mit einem Element
    const pot = owner.buffs?.elemPotion;
    if (pot && pot.el === el) dmg *= 1 + pot.value / 100;
    // Olafs Pilzpfanne: mehr Schaden mit allen Elementen
    const meal = owner.buffs?.meal;
    if (meal?.elem && el !== 'physical') dmg *= 1 + meal.elem / 100;
    const base = dmg;
    dmg = Math.max(1, Math.round(dmg * this._elemFactor(e, el, !def.isElemFx)));
    // Panzerschnecke im Haus: viel weniger Schaden (Blitze zucken trotzdem hindurch)
    if (e.inShell && el !== e.def.shell.pierce) {
      dmg = Math.max(1, Math.round(dmg * (1 - e.def.shell.guard)));
      const now = performance.now() / 1000;
      if (now - (e.shellHintAt || -9) > ELEMENT_RULES.hintGap) { e.shellHintAt = now; this.effects.number(e.position, ':shell: Im Haus!', 'resist'); }
    }
    // Schlagstärke (src/data/attacks.js → FEEL): bestimmt Rückstoß, Taumeln, Funken, Hit Stop
    const feelId = def.feel || (def.type === 'projectile' || def.arrow ? 'ranged' : 'skill');
    const feel = FEEL[feelId] || FEEL.skill;
    const now = performance.now() / 1000;
    // Elite-Frostbär im Eispanzer: wenig Schaden, bis die Betäubungsleiste voll ist (dann bricht der Panzer)
    if (e.shellUp) {
      dmg = Math.max(1, Math.round(dmg * (1 - e.def.iceShell.guard)));
      if (now - (e.shellHintAt || -9) > ELEMENT_RULES.hintGap) { e.shellHintAt = now; this.effects.number(e.position, ':ice_block: Eispanzer!', 'resist'); }
    }
    // Splitterling: schwere Treffer (Wucht) zerschlagen ihn schneller
    const brittle = e.def?.brittle && e.def.brittle.feels.includes(feelId);
    if (brittle) {
      dmg = Math.round(dmg * e.def.brittle.damage);
      if (now - (e.hintAt || -9) > ELEMENT_RULES.hintGap) { e.hintAt = now; this.effects.number(e.position, ':hammer: Wucht!', 'weak'); }
    }
    // Schwer betäubt: nimmt mehr Schaden (src/data/combat.js → STUN_BAR.vulnerable)
    if (e.isBroken) dmg = Math.round(dmg * (STUN_BAR.vulnerable[e.heavy ? 'boss' : e.tierId] ?? 1.3));
    e.takeDamage(dmg, fromPos, feel, feelId);
    // Betäubungsleiste: starke Treffer, schwere Waffen, Finisher und Bodenstampfen füllen sie besonders
    if (!def.isElemFx && e.addStun) {
      const fam = owner.loadout?.family, heavyW = fam === 'axe' || fam === 'mace';
      let fill = (STUN_BAR.fill[feelId] ?? STUN_BAR.fill.skill) * (heavyW && def.type !== 'projectile' ? STUN_BAR.heavyWeapon : 1);
      if (e.shellUp) fill *= e.def.iceShell.stunFill;
      if (brittle || (heavyW && e.def?.brittle)) fill *= e.def.brittle.stun;
      if (!e.dead && e.addStun(fill)) {
        if (e.shellUp) this._breakShell(e);
        const top = (e.top || 1) * (e.scale || 1);
        this.effects.stunBurst({ x: e.position.x, y: top, z: e.position.z }, e.radius);
        this.effects.number(e.position, e.heavy ? ':st_stun: Am Boden!' : ':st_stun: Betäubt!', 'info');
        this.sound?.('stunBreak', e.heavy ? 1 : 0.7);
        this.stunBreak = e.heavy ? 'boss' : 'enemy';   // für Hit Stop / Kamerawackeln im Spiel
        if (!quiet) this.hitFeel = 'finisher';
      }
    }
    if (def.slow) e.applySlow(def.slow.amount, def.slow.time);
    if (def.root) e.applyRoot(def.root.time);
    if (def.stun) e.applyStun(def.stun);
    this.effects.hitSpark(e.position, feel, fromPos, e.radius, def.isArrowFx ? null : (def.sparkColor ?? (el !== 'physical' ? ELEMENTS[el].color : null)));
    this.effects.number(e.position, crit ? `${dmg}!` : `${dmg}`, crit ? 'crit' : (el === 'physical' ? 'dmg' : `el-${el}`), el === 'physical' ? null : el);
    // Elementtreffer im Nahkampf: kleiner Einschlag in Element-Farbe (Geschosse haben ihren eigenen, src/systems/SpellFx.js)
    if (el !== 'physical' && !def.isElemFx && def.type !== 'projectile' && !def.arrow) this.spellFx?.meleeHit(e, el, fromPos);
    if (!quiet) {
      this.hits++;
      if (!this.hitFeel || FEEL_ORDER.indexOf(feelId) > FEEL_ORDER.indexOf(this.hitFeel)) this.hitFeel = feelId;
      if (crit) this.hitCrit = true;
      // für die Geräusch-Schichten (Material des Gegners, Element des Treffers; src/data/vfx.js → HIT_LAYERS)
      this.hitMat = e.isBoss ? HIT_MATERIAL.boss : HIT_MATERIAL[e.def?.id] || null;
      if (el !== 'physical') this.hitEl = el;
    }
    // Wirkung des Elements (Fähigkeiten mit Element wirken immer, effectChance kann das senken)
    if (el !== 'physical' && !def.isElemFx && Math.random() * 100 < (def.effectChance ?? 100)) {
      this.applyElement(e, el, base, owner, def.effectPower || 1);
    }
    // Elementarschaden aus dem Baum, der auf ALLE Angriffe wirkt (add = % Zusatzschaden, chance = % Wirkung)
    if (!def.isElemFx && !def.isRainbow && st.elem) {
      for (const k of ELEMENT_ORDER) {
        const x = st.elem[k];
        if (!x || (!x.add && !x.chance) || k === el) continue;
        if (x.add) {
          const extra = Math.max(1, Math.round(base * x.add / 100 * this._elemFactor(e, k, false)));
          e.takeDamage(extra, fromPos, null);
          this.effects.number(e.position, `${extra}`, `el-${k}`);
          if (def.type !== 'projectile') this.spellFx?.meleeHit(e, k, fromPos);
          if (!quiet) this.hitEl = this.hitEl || k;
        }
        if (x.chance && Math.random() * 100 < x.chance) this.applyElement(e, k, base, owner, 1);
      }
    }
    // Legendäre Effekte
    if (owner.specials.heartLeech && !def.isRainbow) owner.health = Math.min(owner.maxHealth, owner.health + 2);
    if (owner.specials.rainbow && !def.isRainbow && Math.random() < 0.35) this._rainbow(e.position, dmg, owner);
    // Boss-Waffen (src/data/items.js → BOSS_EFFECTS)
    if (!def.isElemFx && !def.isRainbow && !def.isBossFx && owner.specials) this._bossWeapon(e, owner, base, crit, fromPos);
    // Köcher: Brand-, Frost- oder Blitzpfeile (Chance pro Treffer)
    const q = def.quiverArrow;
    if (q?.kind && !def.isArrowFx && Math.random() * 100 < q.chance) {
      this.applyElement(e, ELEMENT_RULES.arrowKinds[q.kind], dmg, owner, q.power, q.kind === 'spark' ? q.jumps : null);
    }
  }

  /**
   * Spezialeffekte der legendären Boss-Waffen:
   *  webBite     Netz: verlangsamt + Gift (Natur-Wirkung)
   *  venomBurst  manchmal Gift-Explosion um das Ziel
   *  crystalNova kritischer Treffer → Kristall-Nova (Frost, friert ein), kurze Abklingzeit
   */
  _bossWeapon(e, owner, base, crit, fromPos) {
    const sp = owner.specials;
    if (sp.webBite) {
      const W = BOSS_EFFECTS.webBite;
      if (!e.dead) {
        e.applySlow(W.slow.amount, W.slow.time);
        this.applyElement(e, 'nature', base, owner, W.poison);
        this.effects.ring(e.position, (e.radius || 0.6) + 0.5, 0xe8e2d2);
      }
    }
    if (sp.venomBurst && Math.random() * 100 < BOSS_EFFECTS.venomBurst.chance) {
      const V = BOSS_EFFECTS.venomBurst;
      this._burst(e.position, V.radius, base * V.damage, 'nature', owner, fromPos, 0x9cc84a, 0.7);
    }
    const now = performance.now() / 1000;
    if (sp.crystalNova && crit && now - (this._novaAt || -9) > BOSS_EFFECTS.crystalNova.cooldown) {
      this._novaAt = now;
      const N = BOSS_EFFECTS.crystalNova;
      this._burst(e.position, N.radius, base * N.damage, 'frost', owner, fromPos, 0xbfe8ff, 2.2);
      this.effects.shatter?.({ x: e.position.x, y: 0.9, z: e.position.z }, 22, ICE_COLS, 1.1);
      this.sound?.('shatter', 0.7);
    }
  }

  /** Element-Explosion um einen Punkt (Boss-Waffen): Schaden + Wirkung auf alle Gegner im Radius */
  _burst(at, radius, amount, el, owner, fromPos, color, power = 1) {
    this.effects.ring(at, radius, color);
    for (let i = 0; i < 14; i++) {
      const a = Math.random() * Math.PI * 2, d = Math.random() * radius * 0.8;
      this.effects._emit?.(at.x + Math.cos(a) * d, 0.3, at.z + Math.sin(a) * d, { life: 0.6 + Math.random() * 0.4,
        vx: Math.cos(a) * 1.5, vy: 1 + Math.random() * 1.5, vz: Math.sin(a) * 1.5, size: 0.22, color, drag: 2 });
    }
    for (const o of this.enemies) {
      if (o.dead || o.untargetable || o.invulnerable > 0) continue;
      if (o.position.distanceTo(at) > radius + (o.radius || 0.5)) continue;
      const n = Math.max(1, Math.round(amount * this._elemFactor(o, el, false)));
      o.takeDamage(n, fromPos || at, null);
      this.effects.number(o.position, `${n}`, `el-${el}`);
      this.applyElement(o, el, amount, owner, power);
    }
  }

  /** Eispanzer des Elite-Frostbären zerbricht: Splitter, Klirren, ab jetzt voller Schaden */
  _breakShell(e) {
    e.shellUp = false;
    const top = (e.top || 1) * e.scale;
    this.effects.shatter?.({ x: e.position.x, y: top * 0.75, z: e.position.z }, 30, ICE_COLS, 1.2 * e.scale);
    this.effects.ring(e.position, 2.6, 0xbfe8ff);
    this.effects.number(e.position, ':impact: Panzer gebrochen!', 'weak');
    this.sound?.('shatter', 1);
  }

  /**
   * Schadensfaktor für Schwäche/Widerstand und kleiner Hinweis am Gegner
   * („Schwachstelle!“ bzw. „Widersteht“, höchstens alle ELEMENT_RULES.hintGap Sekunden).
   */
  _elemFactor(e, el, hint) {
    const weak = e.weak === el, resist = e.resist === el;
    if (!weak && !resist) return 1;
    if (hint) {
      const now = performance.now() / 1000;
      if (now - (e.hintAt || -9) > ELEMENT_RULES.hintGap) {
        e.hintAt = now;
        this.effects.number(e.position, weak ? `${ELEMENTS[el].icon} Schwachstelle!` : `${ELEMENTS[el].icon} Widersteht`, weak ? 'weak' : 'resist');
      }
    }
    return weak ? ELEMENT_RULES.weak : ELEMENT_RULES.resist;
  }

  /**
   * Element-Wirkung auslösen (Werte: src/data/elements.js). Wirkungen stapeln nicht:
   * ein neuer Brand erneuert nur die Dauer (höchstens maxDps), Einfrieren und Festhalten haben eine Pause.
   *  fire       brennt nach (Gegner glüht orange und raucht)
   *  frost      verlangsamt (Reif); mehrere Frost-Treffer hintereinander frieren im Eisblock ein
   *  lightning  springt auf weitere Gegner über
   *  nature     Ranken halten kurz fest, Gift macht Schaden über Zeit
   */
  applyElement(e, el, dmg, owner, power = 1, jumps = null) {
    if (e.dead) return;
    const A = ELEMENTS[el]?.effect;
    if (!A) return;
    if (e.resist === el) power *= ELEMENT_RULES.effectResist;
    const now = performance.now() / 1000;
    if (el === 'fire') {
      const more = 1 + (owner?.stats?.elem?.fire?.burnMore || 0) / 100;
      const dps = Math.min(A.maxDps * more, Math.max(1, dmg * A.dps * power * more));
      const had = !!e.burn;
      e.burn = { time: A.time, dps: Math.max(dps, e.burn?.dps || 0), acc: e.burn?.acc || 0, owner, smoke: 0 };
      if (!had) this.effects.number(e.position, ':el_fire:', 'info');
    } else if (el === 'frost') {
      e.applySlow(A.slow, A.time * Math.min(1.5, power));
      e.frostT = A.time * Math.min(1.5, power);   // Reif-Anzeige
      if (now < (e.freezeImmune || 0)) return;
      e.frostHits = now - (e.frostAt || 0) < A.time + 0.5 ? (e.frostHits || 0) + 1 : 1;
      e.frostAt = now;
      if (e.frostHits >= Math.max(1, A.freezeHits - (owner?.stats?.elem?.frost?.freezeLess || 0)) && !e.isBoss) {
        e.frostHits = 0;
        const t = A.freeze * Math.min(1.5, 0.6 + power * 0.4);
        e.freezeImmune = now + t + A.immune;
        this._freeze(e, t);
      }
    } else if (el === 'lightning') {
      const hitDef = { damage: [dmg * A.damage * power, dmg * A.damage * power], element: 'lightning', isArrowFx: true, isElemFx: true, isRainbow: true };
      const done = new Set([e]);
      let cur = e;
      for (let j = 0; j < (jumps ?? A.jumps + (owner?.stats?.elem?.lightning?.jumps || 0)); j++) {
        let best = null, bd = A.range;
        for (const o of this.enemies) {
          if (done.has(o) || o.dead) continue;
          const d = o.position.distanceTo(cur.position);
          if (d < bd) { bd = d; best = o; }
        }
        if (!best) break;
        const from = cur.position.clone().setY(1), to = best.position.clone().setY(1);
        this.effects.lightning(from, to, ELEMENTS.lightning.color);
        done.add(best);
        this.damage(best, hitDef, owner, cur.position, true);
        cur = best;
      }
      e.sparkT = 0.5;   // knisternde Funken am Gegner
    } else if (el === 'nature') {
      if (now >= (e.rootImmune || 0)) {
        const t = A.root * Math.min(1.6, power) * (1 + (owner?.stats?.elem?.nature?.rootMore || 0) / 100);
        e.applyRoot(t);
        e.rootImmune = now + t + A.rootImmune;
        e.vineT = t;
      }
      const dps = Math.min(A.maxDps, Math.max(1, dmg * A.dps * power));
      e.poison = { time: A.time, dps: Math.max(dps, e.poison?.dps || 0), acc: e.poison?.acc || 0, owner, bub: 0 };
    }
  }

  /** Gegner friert im Eisblock ein (bewegt sich und greift nicht an) */
  _freeze(e, time) {
    e.frozenT = time;
    e.applyStun(time);
    if (!e.ice) {
      e.ice = new THREE.Mesh(ICE_GEO, ICE_MAT);
      this.scene.add(e.ice);
    }
    const r = e.radius * 1.35;
    e.ice.scale.set(r, r * 1.3, r);
    e.ice.visible = true;
    this.effects.puff(e.position, [0xffffff, 0xbfe6f2, 0x9fd4e8]);
    this.effects.number(e.position, ':st_frozen: Eingefroren!', 'info');
  }

  /** Nachbrennen und Eisblöcke (pro Frame für alle aktiven Gegner) */
  _updateStatus(e, dt) {
    if (e.burn) {
      const b = e.burn;
      b.time -= dt; b.acc += b.dps * dt; b.smoke -= dt;
      if (b.acc >= 1 && !e.dead) {
        const n = Math.floor(b.acc); b.acc -= n;
        if (Math.random() < 0.35) this.effects.number(e.position, `${n}`, 'dmg');
        e.takeDamage(n, e.position.clone().add(new THREE.Vector3(0, 0, 0.01)));
      }
      if (b.smoke <= 0) {   // Rauchwölkchen und Glut
        b.smoke = 0.18;
        this.effects.trail(e.position.clone().setY(1.2 + Math.random() * 0.6), Math.random() < 0.5 ? 0x5a5550 : 0xe8783a);
      }
      // Flammen züngeln am Körper hoch
      if (Math.random() < dt * 22) {
        const r = e.radius * 0.8, a = Math.random() * Math.PI * 2, h = (e.top || 1) * (e.scale || 1);
        this.effects._emit(e.position.x + Math.cos(a) * r, 0.2 + Math.random() * h * 0.7, e.position.z + Math.sin(a) * r,
          { life: 0.35 + Math.random() * 0.2, vx: 0, vy: 1.6 + Math.random(), vz: 0, size: 0.3 + Math.random() * 0.2,
            color: [0xffa040, 0xffd070, 0xe8783a][(Math.random() * 3) | 0], drag: 1 });
      }
      e.burnT = b.time;
      if (b.time <= 0) { e.burn = null; e.burnT = 0; }
    }
    if (e.poison) {   // Natur-Gift: grüne Bläschen
      const p = e.poison;
      p.time -= dt; p.acc += p.dps * dt; p.bub -= dt;
      if (p.acc >= 1 && !e.dead) {
        const n = Math.floor(p.acc); p.acc -= n;
        if (Math.random() < 0.35) this.effects.number(e.position, `${n}`, 'el-nature');
        e.takeDamage(n, e.position.clone().add(new THREE.Vector3(0, 0, 0.01)));
      }
      if (p.bub <= 0) { p.bub = 0.22; this.effects.trail(e.position.clone().setY(0.8 + Math.random() * 0.8), Math.random() < 0.5 ? 0x7fb85a : 0xb8d870); }
      e.poisonT = p.time;
      if (p.time <= 0) { e.poison = null; e.poisonT = 0; }
    }
    if (e.sparkT > 0) {   // Blitz: kurze Funken springen am Gegner
      e.sparkT -= dt;
      if (Math.random() < dt * 14) {
        const a = e.position.clone().setY(0.5 + Math.random() * e.radius * 2);
        const b = a.clone().add(new THREE.Vector3((Math.random() - 0.5) * 1.2, Math.random() * 0.8, (Math.random() - 0.5) * 1.2));
        this.effects.lightning(a, b, ELEMENTS.lightning.color);
      }
    }
    if (e.frostT > 0) {   // Frost: Reif-Flocken
      e.frostT -= dt;
      if (Math.random() < dt * 8) this.effects.trail(e.position.clone().add(new THREE.Vector3((Math.random() - 0.5) * e.radius * 2, 0.4 + Math.random() * e.radius * 1.6, (Math.random() - 0.5) * e.radius * 2)), 0xd8f0f8);
      // Eiskristalle blitzen auf der Reifschicht
      if (Math.random() < dt * 5) this.effects.impact.glint(e.position.clone().add(new THREE.Vector3((Math.random() - 0.5) * e.radius * 1.6, 0.4 + Math.random() * e.radius * 1.4, (Math.random() - 0.5) * e.radius * 1.6)), 0.35);
    }
    if (e.vineT > 0) {   // Ranken um die Füße
      e.vineT -= dt;
      if (!e.vines) { e.vines = makeVines(); this.scene.add(e.vines); }
      e.vines.visible = true;
      const k = Math.min(1, (e.vineT) * 4) * Math.min(1, e.radius * 1.6);
      e.vines.position.copy(e.position).setY(0.02);
      e.vines.scale.set(e.radius * 1.4, Math.max(0.05, k) * e.radius * 1.6, e.radius * 1.4);
      if (e.vineT <= 0) e.vines.visible = false;
    }
    if (e.frozenT > 0) {
      e.frozenT -= dt;
      if (e.ice) { e.ice.position.copy(e.position).setY(e.radius * 0.9); e.ice.rotation.y += dt * 0.2; }
      if (e.frozenT <= 0 && e.ice) {
        e.ice.visible = false;
        this.effects.puff(e.position, [0xffffff, 0xbfe6f2]);
      }
    }
  }

  /** Eisblock entfernen, wenn der Gegner verschwindet */
  _dropStatus(e) {
    if (e.ice) { this.scene.remove(e.ice); e.ice = null; }
    if (e.vines) { this.scene.remove(e.vines); e.vines = null; }
  }

  /** Regenbogen-Funken: kleiner bunter Zusatzschaden rund um den Treffer */
  _rainbow(at, dmg, owner) {
    const center = at.clone();
    this.effects.puff(center, [0xff4d4d, 0xff9a2a, 0xffe14d, 0x6fdc5a, 0x4da6ff, 0xa66bff]);
    const extra = Math.max(1, Math.round(dmg * 0.5));
    const def = { damage: [extra, extra], isRainbow: true };
    for (const e of [...this.enemies]) {
      if (e.position.distanceTo(center) < 2.5) this.damage(e, def, owner, center, true);
    }
  }

  /**
   * Trifft alle Gegner in einem Kreis (dir = null) oder Kreisausschnitt vor `center`.
   * @returns {number} Anzahl getroffener Gegner
   */
  hitArea(center, dir, range, arc, def, owner) {
    let count = 0;
    for (const e of [...this.enemies]) {
      const to = e.position.clone().sub(center).setY(0);
      const d = to.length();
      if (d > range + e.radius) continue;
      if (dir && arc < Math.PI && d > 0.3 && dir.angleTo(to) > arc) continue;
      this.damage(e, def, owner, center);
      count++;
    }
    // Fässer, Kisten, Töpfe … zerbrechen mit (hitArea kommt nur von der Figur und ihren Helfern)
    this.breakables?.hitArea(center, dir, range, arc, def);
    this.rescue?.hitArea(center, range, def);   // Eisblock mit Gefangenen (Frostzinnen)
    this.loot?.hitArea(center, range, def);   // eingefrorene Truhen auftauen (Frostzinnen)
    return count;
  }

  update(dt, player, camera, onPlayerHit) {
    // Nur Gegner in der Nähe rechnen; weit entfernte schlafen (unsichtbar)
    const active = this.active = [];
    for (const e of this.enemies) {
      const far = Math.abs(e.position.z - player.position.z) > ACTIVE_RANGE;
      e.setAsleep(far);
      if (!far) active.push(e);
    }
    this.player = player;
    // Rudelführer Silberzahn stärkt Schattenwölfe in seiner Nähe
    const leaders = active.filter((e) => e.def.pack && e.tierId === 'elite' && !e.hidden);
    for (const e of active) {
      if (!e.def.pack) continue;
      e.packBuff = leaders.some((l) => l !== e && l.position.distanceTo(e.position) < l.def.pack.radius) ? 1 : 0;
    }
    this._groupTactics(active, player);
    // Wie viele greifen gerade an? (höchstens SPAWNS.maxAttackers, s. requestEngage)
    this.engaged = 0;
    for (const e of active) if (e.state !== 'idle' && !e.heavy) this.engaged++;
    for (const e of active) {
      const dmg = e.update(dt, player, this.world, camera);
      for (const ev of e.events) if (ev.type === 'shot') ev.tier = e.blockTier || e.tierId;
      if (e.burn || e.frozenT > 0 || e.poison || e.sparkT > 0 || e.frostT > 0 || e.vineT > 0) this._updateStatus(e, dt);
      if (dmg > 0) {
        onPlayerHit(dmg, { tier: e.blockTier || e.tierId, unblockable: !!e.hitUnblockable, from: e, cold: e.hitCold, slow: e.hitSlow });
        e.hitCold = e.hitSlow = 0;   // Frostatem: Kälte + Verlangsamung nur einmal
      }
      // Wer kämpft, ruft nahe Gruppenmitglieder zu Hilfe
      if (e.state !== 'idle' && e.group) {
        for (const o of e.group.alive) if (o.state === 'idle' && o.position.distanceTo(e.position) < SPAWNS.helpRange) o.alert();
      }
      for (const ev of e.events) this._enemyEvent(ev);
      e.events.length = 0;
    }
    this._updateShots(dt, player, onPlayerHit);
    if (this.puddles.length) this._updatePuddles(dt, player, onPlayerHit);
    // Gegner nicht ineinander schieben lassen
    for (let i = 0; i < active.length; i++) {
      for (let j = i + 1; j < active.length; j++) {
        const a = active[i], b = active[j];
        if (a.state === 'action' || b.state === 'action') continue;
        if (a.heavy || b.heavy) { // vom Boss werden kleine Gegner einfach weggeschoben
          const big = a.heavy ? a : b, small = a.heavy ? b : a;
          const dx = small.position.x - big.position.x, dz = small.position.z - big.position.z;
          const d = Math.hypot(dx, dz), min = big.radius + small.radius;
          if (d < min && d > 0.001) { small.position.x = big.position.x + dx / d * min; small.position.z = big.position.z + dz / d * min; }
          continue;
        }
        const dx = b.position.x - a.position.x, dz = b.position.z - a.position.z;
        const d = Math.hypot(dx, dz), min = a.radius + b.radius;
        if (d < min && d > 0.001) {
          const push = (min - d) / 2;
          a.position.x -= dx / d * push; a.position.z -= dz / d * push;
          b.position.x += dx / d * push; b.position.z += dz / d * push;
        }
      }
    }
    // Besiegte Gegner verpuffen in einer bunten Sternchenwolke (Schattenwölfe lösen sich in Rauch auf)
    for (let i = this.enemies.length - 1; i >= 0; i--) {
      const e = this.enemies[i];
      if (!e.dead) continue;
      if (e.def.dissolve && e.custom) {
        const dc = e.def.dissolveColors;
        this.shadowFx.smoke(e.position, 14, { size: 1.2 * e.scale, spread: 0.6 * e.scale, up: 0.8, life: 1.2, color: dc?.[0] });
        this.effects.puff(e.position, dc || [0x8a6bd8, 0xc9a8ff]);
        if (dc) this.sound?.('frostWail', 0.5);
        e.startDissolve();
        this.dissolving.push(e);
      } else if (!e.heavy && e.startDeath) {
        // Fällt mit Wucht in Schlagrichtung und löst sich dann von außen nach innen auf (Enemy.startDeath)
        if (e.tierId !== 'normal') this.effects.puff(e.position, [0xffffff, e.tierId === 'elite' ? 0xffd23a : 0x5ea8ff]);
        this._frostDeath(e);
        e.startDeath();
        e.deathMode = 'fall';
        this.dissolving.push(e);
      } else {
        this.effects.puff(e.position, e.def.puff);
        if (e.tierId !== 'normal') this.effects.puff(e.position, [0xffffff, e.tierId === 'elite' ? 0xffd23a : 0x5ea8ff]);
      }
      if (this.onDefeat) this.onDefeat(e);
      this._dropStatus(e);
      e._dropAura?.();
      if (!this.dissolving.includes(e)) e.dispose();
      this.enemies.splice(i, 1);
      const g = e.group;
      if (g) {
        g.alive.splice(g.alive.indexOf(e), 1);
        if (!g.alive.length && g.campId !== undefined) this.onCampCleared?.(g.campId);
      }
      this.defeated++;
    }
    for (let i = this.dissolving.length - 1; i >= 0; i--) {
      const e = this.dissolving[i];
      const done = e.deathMode === 'fall' ? e.updateDeath(dt, this.world, this.effects, this.shadowFx) : e.updateDissolve(dt, this.shadowFx);
      if (done) { e.dispose(); this.dissolving.splice(i, 1); }
    }
    if (this.spikes.length) this._updateSpikes(dt);
    if (this.blasts.length) this._updateBlasts(dt, player, onPlayerHit);
    this.shadowFx.update(dt);
    // Hinweis: Besiegte Gegner kommen erst beim nächsten Betreten des Walds wieder.
  }

  /**
   * Gruppentaktik (src/data/groups.js): verteilt kämpfende Nahkämpfer auf Plätze rund um die Figur
   * (Umzingeln), Fernkämpfer auf einen Bogen im Wunschabstand, und gibt Elite-Gegnern ihre Aura.
   */
  _groupTactics(active, player) {
    const G = GROUPS, px = player.position.x, pz = player.position.z;
    const melee = [], ranged = [];
    for (const e of active) {
      e.slotAngle = null; e.auraBuff = 0; e.auraSource = false;
      if (e.heavy || e.hidden || e.dead || e.state === 'idle') continue;
      const kind = G.kinds.melee.includes(e.def.ai) ? melee : G.kinds.ranged.includes(e.def.ai) ? ranged : null;
      if (!kind || Math.hypot(e.position.x - px, e.position.z - pz) > G.surround.range) continue;
      kind.push(e);
    }
    const assign = (list, spacing) => {
      if (list.length < 2) return;
      const ang = (e) => Math.atan2(e.position.z - pz, e.position.x - px);
      list.sort((a, b) => ang(a) - ang(b));
      // Drehung so wählen, dass alle möglichst wenig laufen müssen (Kreismittel der Abweichungen)
      let sx = 0, sz = 0;
      list.forEach((e, i) => { const d = ang(e) - i * spacing; sx += Math.cos(d); sz += Math.sin(d); });
      const base = Math.atan2(sz, sx);
      list.forEach((e, i) => { e.slotAngle = base + i * spacing; });
    };
    assign(melee, (Math.PI * 2) / Math.max(2, melee.length));
    assign(ranged, Math.min((Math.PI * 2) / Math.max(2, ranged.length), G.ranged.spread));
    // Elite-Aura: Gruppenmitglieder in der Nähe werden stärker und schneller (Wölfe: eigene Rudel-Aura)
    for (const el of active) {
      if (el.tierId !== 'elite' || el.dead || el.heavy || el.def.pack || !el.group) continue;
      el.auraSource = true;
      for (const o of el.group.alive) {
        if (o !== el && !o.dead && o.position.distanceTo(el.position) < G.aura.radius) o.auraBuff = 1;
      }
    }
  }

  /** Darf dieser Schattenwolf jetzt springen? Nur einer aus dem Rudel zugleich (abwechselnd angreifen) */
  packFree(wolf) {
    for (const o of this.active || this.enemies) {
      if (o === wolf || !o.isWolf || o.dead) continue;
      if ((o.state === 'windup' || o.state === 'action') && o.position.distanceTo(wolf.position) < 14) return false;
    }
    return true;
  }

  /** Endboss in der Arena erscheinen lassen */
  spawnBoss(center, level, opts = {}) {
    const id = opts.cfg?.id;
    const boss = id === 'sandtyrann' ? new SandBoss(this.scene, center, level, opts)
      : id === 'gletscherherz' ? new IceBoss(this.scene, center, level, { ...opts, fx: this.effects })
      : new Boss(this.scene, center, level, opts);
    this.enemies.push(boss);
    return boss;
  }

  /** Ereignisse der Gegner: Geschosse, Sprung-Landung, Spinnchen rufen; Boss-Ereignisse gehen ans Spiel */
  _enemyEvent(ev) {
    if (ev.type === 'auraMote') {   // Elite-Aura: goldene Funken steigen an gestärkten Gegnern auf
      const a = Math.random() * Math.PI * 2, r = 0.3 + Math.random() * 0.4;
      this.effects._emit(ev.at.x + Math.cos(a) * r, 0.15, ev.at.z + Math.sin(a) * r,
        { life: 0.9, vx: 0, vy: 1.4 + Math.random(), vz: 0, size: 0.16, color: GROUPS.aura.color, drag: 1 });
      return;
    }
    if (ev.type === 'shot') {
      const look = SHOT_LOOK[ev.kind] || SHOT_LOOK.puff;
      const mesh = new THREE.Mesh(look.geo, look.mat);
      const def = ev.speed ? ev : ENEMIES.pusteblume.shot;
      mesh.scale.setScalar(look.size);
      mesh.position.copy(ev.from);
      if (!look.spin) mesh.lookAt(mesh.position.clone().add(ev.dir));
      this.scene.add(mesh);
      // Gegner-Geschosse haben immer einen rot-orangen Leuchthof (src/data/vfx.js → ENEMY_FX): sofort als Gefahr erkennbar
      const halo = new THREE.Sprite(new THREE.SpriteMaterial({ map: glowTexture(), color: ENEMY_FX.halo, transparent: true,
        opacity: 0.75, depthWrite: false, blending: THREE.AdditiveBlending }));
      halo.scale.setScalar(look.size * ENEMY_FX.haloSize * 2);
      halo.position.copy(mesh.position);
      this.scene.add(halo);
      this.shots.push({ mesh, halo, look, dir: ev.dir, damage: ev.damage, travelled: 0, speed: def.speed, range: def.range,
        radius: def.radius, slow: ev.slow || 0, puddle: ev.puddle || null, t: 0, tier: ev.tier || 'normal' });
    } else if (ev.type === 'dust') {
      // Sand: aufgewirbelt beim Eingraben, Wellenlinie der Schlange, Sandhügel des Skorpions
      this.effects.dust(ev.at, ev.n || 4, { low: ev.low });
    } else if (ev.type === 'land' && ev.snow) {
      // Schneebestie landet: Schneewolke, Ring, Kamerawackeln
      this.effects.ring(ev.at, ev.radius, 0xdff2ff);
      this.effects.puff(ev.at, SNOW_COLS);
      this.effects.dust(ev.at, 26, { colors: SNOW_COLS });
      this.sound?.('thump', 0.9); this.sound?.('flump', 0.8);
      if (ev.big) this.effects.ring(ev.at, ev.radius * 1.4, 0xffffff);
      this.landed = ev.big ? 'big' : true;
    } else if (ev.type === 'land') {
      this.effects.ring(ev.at, ev.radius, ev.sand ? 0xffd08a : 0xd8c8ff);
      this.effects.puff(ev.at, ev.sand ? [0xd8bc88, 0xc8a070, 0xf0e0b8] : [0xd9c8a0, 0xffffff, 0xb8a888]);
      if (ev.sand) this.effects.dust(ev.at, 24);
      if (ev.big) { this.effects.ring(ev.at, ev.radius * 1.4, 0xffffff); this.effects.puff(ev.at, [0xb784ff, 0xffffff]); this.distort?.(ev.at, ev.radius * 1.4, 0.8); }
      this.landed = ev.big ? 'big' : true; // für Kamerawackeln
    } else if (ev.type === 'thud') {
      // Weggeschleuderter Gegner schlägt auf dem Boden oder an einer Wand auf
      this.effects.dust(ev.at, ev.big ? 12 : 6, { low: !ev.wall });
      if (ev.wall || ev.big) this.effects.impact?.dustRing(ev.at, ev.big ? 1.6 : 1.0, ev.big ? 16 : 10);
      this.sound?.('thump', ev.big ? 0.8 : 0.45);
    } else if (ev.type === 'smoke') {
      this.shadowFx.smoke(ev.at, ev.big ? 2 : 1, { size: ev.big ? 1.1 : 0.9, spread: 0.25, up: 0.45, life: 1.0, alpha: 0.8 });
    } else if (ev.type === 'howl') {
      // Auftauchen: Schattenschwaden aus der Pfütze, dazu ein verzerrtes, hallendes Heulen
      this.shadowFx.smoke(ev.at, 16, { size: 1.1, spread: 0.7, up: 1.4, life: 1.0 });
      const p = this.player?.position;
      const d = p ? Math.hypot(p.x - ev.at.x, p.z - ev.at.z) : 0;
      const now = performance.now();
      if (now - (this.howlAt || 0) > 900) { this.howlAt = now; this.sound?.('howl', Math.max(0.25, 1 - d / 30)); }
    } else if (ev.type === 'frostCry') {
      // Rufe und Geräusche der Frostgegner (leiser, je weiter weg)
      const p = this.player?.position;
      const d = p ? Math.hypot(p.x - ev.at.x, p.z - ev.at.z) : 0;
      const vol = Math.max(0.2, 1 - d / 28);
      const name = { yeti: 'yetiRoar', throw: 'grunt', jump: 'grunt', wail: 'frostWail', vanish: 'mistWhoosh', breath: 'frostBreath',
        storm: 'frostWail', growl: 'bearGrowl', clink: 'iceClink', roll: 'iceRoll' }[ev.kind];
      if (name) this.sound?.(name, vol * (ev.big ? 1 : 0.85));
      if (ev.kind === 'yeti') this.effects.dust(ev.at, 10, { colors: SNOW_COLS, low: true });
      if (ev.kind === 'storm') this.effects.ring(ev.at, 3, 0xdff2ff);
    } else if (ev.type === 'frostCall') {
      // Elite-Schneebestie ruft: alle Schneebestien in der Nähe kommen, dazu bis zu max neue aus dem Schnee
      const from = ev.from;
      this.sound?.('yetiRoar', 1);
      this.effects.ring(from.position, 4, 0xdff2ff);
      let near = 0;
      for (const o of this.enemies) {
        if (o === from || o.dead || o.def.id !== ev.kind || o.position.distanceTo(from.position) > ev.radius) continue;
        near++;
        if (o.state === 'idle') o.alert();
      }
      const add = Math.max(0, Math.min(ev.max - (from.called || 0), 3 - near));
      for (let i = 0; i < add; i++) {
        const a = Math.random() * Math.PI * 2;
        const at = { x: from.position.x + Math.cos(a) * 4.5, z: from.position.z + Math.sin(a) * 4.5 };
        const e = new Enemy(this.scene, ENEMIES[ev.kind], at.x, at.z, { level: from.level, tier: 'normal' });
        this.world.resolveCollision(e.position, e.radius);
        e.group = from.group; e.minion = true;   // gerufen: wenig XP, keine Gegenstände
        e.group?.alive.push(e);
        e.roared = true;
        e.alert();
        this.enemies.push(e);
        this.effects.puff(e.position, SNOW_COLS);
        this.effects.dust(e.position, 18, { colors: SNOW_COLS });
        from.called = (from.called || 0) + 1;
      }
    } else if (ev.type === 'snowBurst') {
      // Schnee/Nebel aufgewirbelt: Frostgeist taucht auf oder verschwindet, Ansturm und Rollen
      const cols = ev.mist ? [0xe4f2fa, 0xb8d8ec, 0xffffff] : ev.ice ? ICE_COLS : SNOW_COLS;
      this.effects.dust(ev.at, ev.n || 4, { low: ev.low, colors: cols });
      if (ev.mist) this.shadowFx.smoke({ x: ev.at.x, y: 0.8, z: ev.at.z }, 8, { size: 1.1, spread: 0.5, up: 0.9, life: 0.9, alpha: 0.55, color: 0xdff0fa });
    } else if (ev.type === 'frostBreath') {
      // eisblauer Atemstrom nach vorn
      for (let i = 0; i < 3; i++) {
        const s = 4.5 + Math.random() * 2.5, side = (Math.random() - 0.5) * 0.9;
        const dx = ev.dir.x + -ev.dir.z * side, dz = ev.dir.z + ev.dir.x * side;
        this.effects._emit(ev.at.x + ev.dir.x * 0.4, ev.at.y, ev.at.z + ev.dir.z * 0.4, {
          life: ev.range / s, vx: dx * s, vy: -0.9 - Math.random(), vz: dz * s, size: 0.45 + Math.random() * 0.4,
          color: i % 2 ? 0xd8f0ff : 0x9fd4f2, drag: 0.6 });
      }
    } else if (ev.type === 'blizzard') {
      // kleiner Schneesturm um den Elite-Frostgeist: Flocken wirbeln im Kreis
      for (let i = 0; i < 3; i++) {
        const a = Math.random() * Math.PI * 2, r = Math.random() * ev.r;
        const x = ev.at.x + Math.cos(a) * r, z = ev.at.z + Math.sin(a) * r;
        this.effects._emit(x, 0.5 + Math.random() * 2.5, z, { life: 0.9, vx: -Math.sin(a) * 6, vy: -0.6, vz: Math.cos(a) * 6,
          size: 0.12 + Math.random() * 0.12, color: 0xffffff, drag: 0.3 });
      }
    } else if (ev.type === 'iceSpikes') {
      this._addSpikes(ev.at, ev.radius, ev.big);
    } else if (ev.type === 'summon') {
      const boss = this.enemies.find((e) => e.isBoss);
      for (const at of ev.at) {
        const sand = ev.kind === 'skorpion';
        this.effects.puff(at, sand ? [0xd8bc88, 0xc8a070, 0xf0e0b8] : [0xd8c8ff, 0xffffff, 0x8a6bd8]);
        if (sand) this.effects.dust(at, 10);
        const e = new Enemy(this.scene, ENEMIES[ev.kind] || ENEMIES.spinnchen, at.x, at.z, { level: ev.level, tier: 'normal' });
        e.group = boss ? boss.minions : null;
        e.minion = true;   // Helfer des Bosses: wenig XP, keine Gegenstände (siehe Game._enemyDefeated)
        e.group?.alive.push(e);
        e.alert();
        this.enemies.push(e);
      }
    }
    if (this.onBossEvent && BOSS_EVENTS.has(ev.type)) this.onBossEvent(ev);
  }

  /** Frostgegner besiegt: Schnee, Eissplitter (Splitterling zerspringt), Elite-Splitterling hinterlässt einen Eisring */
  _frostDeath(e) {
    const id = e.def.id, top = (e.top || 1) * e.scale;
    if (id === 'schneebestie' || id === 'frostbaer') {
      this.effects.dust(e.position, 16, { colors: SNOW_COLS });
      if (id === 'frostbaer' && e.tierId !== 'normal') this.effects.shatter?.({ x: e.position.x, y: top * 0.7, z: e.position.z }, 14, ICE_COLS, 0.8);
      this.sound?.('flump', 0.8);
    } else if (id === 'splitterling') {
      this.effects.shatter?.({ x: e.position.x, y: top * 0.5, z: e.position.z }, 26, [...ICE_COLS, 0x4a4e58, 0x6a6e78], 0.9 * e.scale);
      this.sound?.('shatter', 0.8);
      const B = e.def.burst;
      if (e.tierId === 'elite' && B) this._addBlast(e.position, B.radius * e.scale / 1.4 + 0.6, B.delay, Math.round(e._rollDamage() * B.damage), e.tierId);
    }
  }

  /** Eisspitzen brechen im Ring aus dem Boden (wachsen schnell, bleiben kurz, sinken zurück) */
  _addSpikes(at, radius, big) {
    const g = new THREE.Group();
    g.position.set(at.x, 0, at.z);
    const rings = [[radius * 0.45, 6], [radius * 0.8, 11], ...(big ? [[radius * 1.05, 14]] : [])];
    for (const [r, n] of rings) {
      for (let i = 0; i < n; i++) {
        const a = (i / n) * Math.PI * 2 + Math.random() * 0.3;
        const m = new THREE.Mesh(SPIKE_GEO, SPIKE_MAT);
        m.position.set(Math.cos(a) * r, -0.05, Math.sin(a) * r);
        m.rotation.set(Math.sin(a) * 0.35, Math.random(), -Math.cos(a) * 0.35);
        m.userData.h = 0.7 + Math.random() * 0.7;
        m.scale.set(1, 0.01, 1);
        g.add(m);
      }
    }
    this.scene.add(g);
    this.spikes.push({ g, t: 0 });
    this.effects.ring(at, radius, 0xbfe8ff);
    this.effects.dust(at, 20, { colors: ICE_COLS });
    this.sound?.('iceSpikes', 1);
    this.landed = big ? 'big' : true;
  }

  _updateSpikes(dt) {
    for (let i = this.spikes.length - 1; i >= 0; i--) {
      const sp = this.spikes[i];
      sp.t += dt;
      const k = sp.t < 0.12 ? sp.t / 0.12 : sp.t < 0.7 ? 1 : Math.max(0, 1 - (sp.t - 0.7) / 0.35);
      for (const m of sp.g.children) m.scale.set(0.6 + k * 0.4, Math.max(0.01, k * m.userData.h), 0.6 + k * 0.4);
      if (sp.t > 1.05) { this.scene.remove(sp.g); this.spikes.splice(i, 1); }
    }
  }

  /** Eisring eines zerspringenden Elite-Splitterlings: Warnring füllt sich, dann Schaden */
  _addBlast(at, r, delay, damage, tier) {
    const mesh = new THREE.Mesh(new THREE.RingGeometry(0.9, 1, 36), new THREE.MeshBasicMaterial({ color: ENEMY_FX.rim, transparent: true, opacity: 0.7, depthWrite: false }));
    mesh.rotation.x = -Math.PI / 2; mesh.position.set(at.x, 0.08, at.z); mesh.scale.setScalar(r);
    const fill = new THREE.Mesh(PUDDLE_GEO, new THREE.MeshBasicMaterial({ color: 0x9fd8ff, transparent: true, opacity: 0.2, depthWrite: false }));
    fill.position.z = -0.005; fill.scale.setScalar(0.1);
    mesh.add(fill);
    this.scene.add(mesh);
    this.blasts.push({ mesh, fill, at: at.clone(), r, t: delay, max: delay, damage, tier });
  }

  _updateBlasts(dt, player, onPlayerHit) {
    for (let i = this.blasts.length - 1; i >= 0; i--) {
      const b = this.blasts[i];
      b.t -= dt;
      const k = 1 - Math.max(0, b.t) / b.max;
      b.fill.scale.setScalar(Math.max(0.05, k));
      b.mesh.material.opacity = 0.5 + Math.sin(k * 30) * 0.2;
      if (b.t > 0) continue;
      const p = player.position;
      if (!player.fainted && !player.isDodging && Math.hypot(p.x - b.at.x, p.z - b.at.z) < b.r + 0.3) {
        onPlayerHit(b.damage, { tier: b.tier, unblockable: false, shot: true, cold: 10 });
      }
      this._addSpikes(b.at, b.r, false);
      this.effects.shatter?.({ x: b.at.x, y: 0.6, z: b.at.z }, 24, ICE_COLS, 1.4);
      this.sound?.('iceBurst', 1);
      this.scene.remove(b.mesh); b.mesh.material.dispose(); b.fill.material.dispose(); b.mesh.geometry.dispose();
      this.blasts.splice(i, 1);
    }
  }

  /** Pusteball-Geschosse: fliegen langsam geradeaus, man kann gut ausweichen */
  _updateShots(dt, player, onPlayerHit) {
    for (let i = this.shots.length - 1; i >= 0; i--) {
      const s = this.shots[i];
      s.t += dt;
      const step = s.speed * dt;
      s.mesh.position.addScaledVector(s.dir, step);
      s.mesh.position.y = Math.max(0.5, s.mesh.position.y - dt * 0.5) + Math.sin(s.t * 10) * 0.01;
      if (s.look.spin) s.mesh.rotation.y += dt * 6;
      s.travelled += step;
      if (Math.random() < 0.5) this.effects.trail(s.mesh.position, s.look.trail);
      if (s.halo) { s.halo.position.copy(s.mesh.position); s.halo.material.opacity = 0.6 + Math.sin(s.t * 18) * 0.2; }
      const p = player.position;
      const hit = !player.fainted && !player.isDodging && Math.hypot(p.x - s.mesh.position.x, p.z - s.mesh.position.z) < s.radius + 0.45;
      if (hit) {
        onPlayerHit(s.damage, { tier: s.tier, unblockable: false, shot: true });
        if (s.slow) player.applySlow(s.slow); // Netz klebt: kurz langsamer
      }
      if (hit || s.travelled > s.range) {
        this.effects.puff(s.mesh.position, s.look.puff);
        if (s.look.snow) { this.effects.dust(s.mesh.position, 10, { colors: s.look.puff }); this.sound?.(s.look === SHOT_LOOK.iceChunk ? 'iceCrack' : 'flump', 0.6); }
        if (s.puddle) this._addPuddle(s.mesh.position, s.puddle, s.tier);
        this.scene.remove(s.mesh);
        if (s.halo) { this.scene.remove(s.halo); s.halo.material.dispose(); }
        this.shots.splice(i, 1);
      }
    }
  }

  /** Giftpfütze (Elite-Schlange): grün blubbernd, kleiner Schaden, solange man drinsteht */
  _addPuddle(at, P, tier) {
    const mesh = new THREE.Mesh(PUDDLE_GEO, new THREE.MeshBasicMaterial({ color: 0x7ad83a, transparent: true, opacity: 0, depthWrite: false }));
    mesh.rotation.x = -Math.PI / 2;
    mesh.position.set(at.x, 0.06, at.z);
    mesh.scale.setScalar(P.radius);
    mesh.renderOrder = 1;
    // rot-oranger Rand: Gefahr am Boden
    const rim = new THREE.Mesh(new THREE.RingGeometry(0.9, 1, 32), new THREE.MeshBasicMaterial({ color: ENEMY_FX.rim, transparent: true, opacity: 0, depthWrite: false }));
    mesh.add(rim);
    this.scene.add(mesh);
    this.puddles.push({ mesh, rim, r: P.radius, life: P.time, max: P.time, damage: P.damage, tick: 0, tier });
  }

  _updatePuddles(dt, player, onPlayerHit) {
    for (let i = this.puddles.length - 1; i >= 0; i--) {
      const p = this.puddles[i];
      p.life -= dt;
      const age = p.max - p.life;
      p.mesh.material.opacity = 0.55 * Math.min(1, age * 4) * Math.min(1, p.life * 2);
      if (p.rim) p.rim.material.opacity = p.mesh.material.opacity * (1.2 + Math.sin(age * 8) * 0.3);
      p.mesh.scale.setScalar(p.r * (1 + Math.sin(age * 5) * 0.04));
      if (Math.random() < dt * 6) this.effects.trail({ x: p.mesh.position.x + (Math.random() - 0.5) * p.r * 1.4, y: 0.15, z: p.mesh.position.z + (Math.random() - 0.5) * p.r * 1.4 }, 0x9aff5a);
      p.tick -= dt;
      const pp = player.position;
      if (p.tick <= 0 && !player.fainted && Math.hypot(pp.x - p.mesh.position.x, pp.z - p.mesh.position.z) < p.r) {
        p.tick = 0.6;
        onPlayerHit(p.damage, { tier: p.tier, unblockable: true, shot: true, poison: true });
      }
      if (p.life <= 0) { this.scene.remove(p.mesh); p.mesh.material.dispose(); p.rim?.geometry.dispose(); p.rim?.material.dispose(); this.puddles.splice(i, 1); }
    }
  }
}
