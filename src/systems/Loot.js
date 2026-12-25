import { UiScale } from './UiScale.js';
import * as THREE from 'three';
import { Gear } from './Gear.js';
import { addOutline } from './Materials.js';
import { ToonMaterial } from './Materials.js';
import { RARITIES, CHEST_TYPES, INVENTORY, familyOfModel, regionOfArea, REGIONS, BOSS_WEAPONS, bossItemsOf } from '../data/items.js';
import { randomLoot, bossItem } from './Items.js';
import { LootRoller } from './LootTable.js';
import { Chest } from '../entities/Chest.js';
import { Settings } from './Settings.js';
import { Stats } from './Stats.js';
import { CHEST_RULES, CHEST_COUNT } from '../data/chests.js';
import { LOOT_SHOW } from '../data/loot.js';
import { glowTexture } from './World.js';
import { CRYSTALS, CRYSTAL_RULES, randomCrystal } from '../data/crystals.js';
import { elementOf } from '../data/elements.js';

const COIN_GEO = new THREE.CylinderGeometry(0.16, 0.16, 0.05, 10);
const COIN_MAT = new ToonMaterial({ color: 0xffd23a, emissive: 0x7a5200, emissiveIntensity: 0.4 });
const POTION_GEO = new THREE.SphereGeometry(0.2, 10, 8);
const BEAM_GEO = new THREE.CylinderGeometry(0.22, 0.32, 1, 12, 1, true);
BEAM_GEO.translate(0, 0.5, 0);

const PICKUP_RANGE = 1.8;

/**
 * Alles, was am Boden liegt: Gold, Tränke, Gegenstände – und die Truhen.
 * Gold & Tränke werden beim Darüberlaufen aufgesammelt,
 * Gegenstände und Truhen per Taste (RT / F).
 */
export class Loot {
  constructor(scene, game, hudRoot) {
    this.scene = scene; this.game = game;
    this.drops = [];   // { kind: 'gold'|'potion'|'item', mesh, pos, vel, ... }
    this.chests = [];
    this.labelLayer = document.createElement('div');
    this.labelLayer.className = 'loot-labels';
    hudRoot.prepend(this.labelLayer);
    // Bildschirmrand leuchtet bei legendärer Beute kurz auf
    this.edge = document.createElement('div');
    this.edge.className = 'loot-edge';
    document.body.appendChild(this.edge);
    this.focus = null; // was gerade per Taste aufgehoben/geöffnet werden kann
  }

  /**
   * Truhen eines Gebiets aufstellen – mit Platzierungsprüfung (Regeln: src/data/chests.js):
   *  - mindestens CHEST_RULES.minSpacing Meter zwischen zwei Truhen, nie zwei an derselben Stelle
   *  - steht auf dem Boden: Raycast nach unten (Boden oder begehbarer Stimmungsort) –
   *    kleine Abweichungen werden angeglichen, schwebend/versunken = Fehler
   *  - keine Überschneidung mit Hindernissen (Felsen, Büsche, Wände, Kisten)
   * Verstöße werden in der Konsole gemeldet; die Truhe wird dann NICHT erzeugt.
   * Bereits geöffnete Truhen (Spielstand: quest.openedChests) stehen offen da.
   * @param spots [{ id, type, x, z, y?, level }]
   * @returns {{ placed: Chest[], rejected: [{ id, reason }] }}
   */
  placeForestChests(world, spots) {
    const R = CHEST_RULES, placed = [], rejected = [];
    const opened = new Set(this.game.quest?.openedChests || []);
    const ray = new THREE.Raycaster(), down = new THREE.Vector3(0, -1, 0);
    const grounds = [];
    world.root.traverse((o) => { if (o.name === 'ground' || /^lm_/.test(o.name)) grounds.push(o); });
    world.root.updateMatrixWorld(true);
    const obstacles = [...world.obstacles];
    for (const c of spots) {
      const fail = (reason) => { rejected.push({ id: c.id, reason }); console.warn(`[Truhe] ${c.id || c.type} bei (${c.x?.toFixed(1)}, ${c.z?.toFixed(1)}) nicht erzeugt: ${reason}`); };
      if (!Number.isFinite(c.x) || !Number.isFinite(c.z)) { fail('keine Position'); continue; }
      const near = placed.find((p) => Math.hypot(p.position.x - c.x, p.position.z - c.z) < R.minSpacing);
      if (near) { fail(`nur ${Math.hypot(near.position.x - c.x, near.position.z - c.z).toFixed(1)} m neben ${near.id || near.type} (mind. ${R.minSpacing} m)`); continue; }
      // Boden suchen: von etwas über der Soll-Höhe nach unten
      const wantY = c.y ?? world.heightAt(c.x, c.z);
      ray.set(new THREE.Vector3(c.x, wantY + 1.2, c.z), down);
      ray.far = 4;
      const hit = ray.intersectObjects(grounds, true)[0];
      if (!hit) { fail('kein Boden darunter (schwebend)'); continue; }
      if (Math.abs(hit.point.y - wantY) > R.maxGroundGap) {
        fail(hit.point.y < wantY ? `schwebt ${(wantY - hit.point.y).toFixed(2)} m über dem Boden` : `steckt ${(hit.point.y - wantY).toFixed(2)} m im Boden`);
        continue;
      }
      // Überschneidung mit Hindernissen (nur am Boden; oben auf dem Turm trägt der Absatz)
      if (hit.point.y < 0.5) {
        const o = obstacles.find((o) => Math.hypot(o.x - c.x, o.z - c.z) < o.r + R.clearance);
        if (o) { fail(`überschneidet ein Hindernis bei (${o.x.toFixed(1)}, ${o.z.toFixed(1)}, r ${o.r.toFixed(2)})`); continue; }
      }
      const chest = new Chest(world.root, c.type, c.x, c.z);
      chest.id = c.id; chest.level = c.level; chest.where = c.where;
      chest.position.y = hit.point.y; chest.mesh.position.y = hit.point.y;
      if (c.id && opened.has(c.id)) { chest.opened = true; chest.openTime = 0.999; }
      else if (c.frozen && !(this.game.quest?.thawedChests || []).includes(c.id)) this._freeze(chest);
      placed.push(chest);
    }
    this.chests = placed;
    // Truhen oben (Turm-Absatz): kleiner Kreis, sonst schiebt er die Figur vom schmalen Absatz
    for (const c of placed) {
      c.obstacle = { x: c.position.x, z: c.position.z, r: c.ice ? 0.95 : c.position.y > 0.5 ? 0.3 : 0.6, chest: c };
      world.obstacles.push(c.obstacle);
    }
    return { placed, rejected };
  }

  // ---------------------------------------------------------------- eingefrorene Truhen (Frostzinnen)
  /** Truhe in einen Eisblock packen: erst auftauen (Feuer) oder zerschlagen, dann öffnen */
  _freeze(chest) {
    const mat = new ToonMaterial({ color: 0xbfe6f6, emissive: 0x6fb8d8, emissiveIntensity: 0.18, transparent: true, opacity: 0.6, flatShading: true, depthWrite: false });
    const ice = new THREE.Group();
    const geo = new THREE.IcosahedronGeometry(1, 0);
    for (const [x, y, z, sx, sy, sz, r] of [[0, 0.5, 0, 0.95, 0.72, 0.78, 0], [0.42, 0.95, 0.12, 0.42, 0.5, 0.4, 0.6], [-0.48, 0.3, -0.2, 0.4, 0.45, 0.42, 1.3], [0.1, 1.05, -0.3, 0.32, 0.38, 0.3, 2.1]]) {
      const m = new THREE.Mesh(geo, mat);
      m.position.set(x, y, z); m.scale.set(sx, sy, sz); m.rotation.set(r * 0.4, r, r * 0.2);
      m.renderOrder = 4;
      ice.add(m);
    }
    chest.mesh.add(ice);
    chest.ice = ice;
    chest.iceHp = 7;
  }

  /** Treffer der Figur auf eine eingefrorene Truhe. Feuer taut 3× so schnell. */
  thawHit(chest, def) {
    if (!chest?.ice || chest.opened) return;
    const g = this.game, fire = (def && elementOf(def) === 'fire') || def?.quiverArrow?.kind === 'fire';
    const now = g.time ?? performance.now() / 1000;   // Spielzeit (Zeitlupe/Hit Stop zählen mit)
    if (now - (chest.thawHitAt || 0) < 0.15) return;   // ein Schlag zählt einmal (Combo-Treffer kommen dicht hintereinander)
    chest.thawHitAt = now;
    chest.iceHp -= fire ? 3 : 1;
    const p = chest.position.clone(); p.y += 0.9;
    if (fire) g.effects.puff(p, [0xffffff, 0xd8ecff]); else g.effects.impact?.chunks?.(p, 6, 0.8);
    g.audio.play(fire ? 'elFire' : 'matIce', 0.8);
    const k = Math.max(0.3, chest.iceHp / 7);
    chest.ice.scale.set(1, k, 1);
    if (chest.iceHp > 0) {
      if (!chest.thawHint) { chest.thawHint = true; g.hud.toast(fire ? ':el_fire: Das Eis schmilzt!' : ':ice_block: Knack! Noch ein paar Schläge – Feuer taut schneller.'); }
      return;
    }
    // aufgetaut!
    chest.mesh.remove(chest.ice);
    chest.ice.traverse((o) => o.geometry?.dispose?.());
    chest.ice = null;
    if (chest.obstacle) chest.obstacle.r = 0.6;
    g.effects.impact?.chunks?.(p, 14, 1.3);
    g.audio.play('shatter');
    g.hud.toast(':ice_block: Die Truhe ist aufgetaut – jetzt kannst du sie öffnen!');
    if (chest.id) { const q = g.quest; (q.thawedChests ||= []).includes(chest.id) || q.thawedChests.push(chest.id); }
    g.quests?.onThaw?.(g.world?.areaId);
  }

  /** Nahkampf/Explosionen (EnemyManager.hitArea) */
  hitArea(center, range, def) {
    for (const c of this.chests) {
      if (c.ice && Math.hypot(center.x - c.position.x, center.z - c.position.z) < range + 0.95) this.thawHit(c, def);
    }
  }

  /** Anzahl je Truhenart mit der Soll-Anzahl vergleichen (Meldung in der Konsole) */
  checkChestCount(areaId) {
    const want = CHEST_COUNT[areaId];
    if (!want) return true;
    let ok = true;
    for (const [type, [lo, hi]] of Object.entries(want)) {
      const n = this.chests.filter((c) => c.type === type).length;
      if (n < lo || n > hi) { ok = false; console.warn(`[Truhe] ${areaId}: ${n}× ${type}, erlaubt ${lo}–${hi}`); }
    }
    return ok;
  }

  /** Alles vom Boden entfernen (Gebietswechsel) */
  clear() {
    for (const d of [...this.drops]) this._remove(d);
    this.chests = [];
    this.focus = null;
  }

  /** Gegenstand oder Gold aus Position `at` herausspringen lassen */
  _spawn(kind, at, extra) {
    let mesh;
    if (kind === 'gold') {
      mesh = new THREE.Group();
      const n = Math.min(4, 1 + Math.floor(extra.amount / 4));
      for (let i = 0; i < n; i++) {
        const c = new THREE.Mesh(COIN_GEO, COIN_MAT);
        c.position.set((Math.random() - 0.5) * 0.3, 0.05 + i * 0.06, (Math.random() - 0.5) * 0.3);
        mesh.add(c);
      }
    } else if (kind === 'potion') {
      const color = extra.potion === 'health' ? 0xff4d6d : 0x4d8dff;
      mesh = new THREE.Mesh(POTION_GEO, new ToonMaterial({ color, emissive: color, emissiveIntensity: 0.4 }));
    } else if (kind === 'quest' || kind === 'crystal') {
      if (kind === 'crystal') extra.color = CRYSTALS[extra.el].color;
      mesh = new THREE.Group();
      const crystal = new THREE.Mesh(new THREE.OctahedronGeometry(0.32, 0),
        new ToonMaterial({ color: extra.color, emissive: extra.color, emissiveIntensity: 1.6, flatShading: true }));
      crystal.scale.set(0.8, 1.5, 0.8);
      const glow = new THREE.Sprite(new THREE.SpriteMaterial({ map: glowTexture(), color: extra.color, transparent: true,
        depthWrite: false, blending: THREE.AdditiveBlending, opacity: 0.8 }));
      glow.scale.setScalar(1.8);
      mesh.add(crystal, glow);
      mesh.userData.shape = crystal;
    } else {
      mesh = this._itemMesh(extra.item);
    }
    mesh.position.set(at.x, 0.6, at.z);
    this.scene.add(mesh);
    // Im Bogen herausspringen (Gegenstände höher als Gold und Tränke)
    const J = LOOT_SHOW.jump, a = Math.random() * Math.PI * 2;
    const sp = J.side[0] + Math.random() * (J.side[1] - J.side[0]);
    const up = kind === 'item' ? J.up[0] + Math.random() * (J.up[1] - J.up[0]) : 5 + Math.random();
    const d = { kind, mesh, pos: mesh.position, vel: new THREE.Vector3(Math.cos(a) * sp, up, Math.sin(a) * sp),
      landed: false, touched: false, age: 0, beamT: 0, ...extra };
    if (kind === 'item') this._addLabel(d);
    this.drops.push(d);
    return d;
  }

  /** Erstes Aufkommen am Boden: Staub, Aufprall-Geräusch, Klang je Seltenheit, legendär mit Bildschirmrand */
  _land(d) {
    const G = this.game, at = d.pos.clone().setY(0);
    if (d.kind === 'gold') { if (Math.random() < 0.7) G.audio.play('coinLand', 0.8); return; }
    if (d.kind === 'potion') { G.audio.play('dropLand', 0.6); return; }
    if (d.kind === 'quest') { G.audio.play('dropRare'); G.effects.sparkleUp?.(at, 0x6fd0ff); G.effects.ring(at, 1.6, 0x9fe8ff); return; }
    if (d.kind === 'crystal') { G.audio.play('dropMagic'); G.effects.sparkleUp?.(at, d.color); return; }
    const r = d.item.rarity;
    G.effects.impact?.dustRing(at, 0.6, 8);
    G.audio.play('dropLand');
    const snd = LOOT_SHOW.sound[r];
    if (snd) G.audio.play(snd);
    if (r === 'rare' || r === 'legendary') G.effects.sparkleUp?.(at, RARITIES[r].hex);
    if (r === 'legendary') {
      G.projectiles?.flash(at.clone().setY(1), RARITIES[r].hex, 22);
      G.effects.ring(at, 2.6, RARITIES[r].hex);
      G.rig?.shake(0.12);
      G.input?.rumble(0.4, 220);
      this.flashEdge(RARITIES[r].color);
    }
  }

  /** Bildschirmrand kurz in einer Farbe aufleuchten lassen (legendäre Beute) */
  flashEdge(color) {
    const e = this.edge;
    e.style.setProperty('--edge', color);
    e.style.animationDuration = `${LOOT_SHOW.edgeFlash}s`;
    e.classList.remove('on'); void e.offsetWidth; e.classList.add('on');
  }

  /** Modell des Gegenstands (wie am Helden) + Lichtsäule in der Seltenheitsfarbe */
  _itemMesh(item) {
    const g = new THREE.Group();
    const m = new ToonMaterial({ color: item.tint, flatShading: true,
      emissive: RARITIES[item.rarity].hex, emissiveIntensity: item.rarity === 'common' ? 0.05 : 0.3 });
    let shape = itemModel(item);
    if (!shape) switch (item.slot) {
      case 'shield': shape = new THREE.Mesh(new THREE.CylinderGeometry(0.3, 0.3, 0.06, 10), m); break;
      case 'weapon': shape = new THREE.Mesh(new THREE.BoxGeometry(0.12, 0.08, 0.9), m); break;
      case 'helm': shape = new THREE.Mesh(new THREE.SphereGeometry(0.28, 10, 6, 0, Math.PI * 2, 0, Math.PI / 2), m); break;
      case 'body': shape = new THREE.Mesh(new THREE.BoxGeometry(0.5, 0.18, 0.45), m); break;
      case 'gloves': shape = new THREE.Mesh(new THREE.SphereGeometry(0.17, 8, 6), m); break;
      default: shape = new THREE.Mesh(new THREE.BoxGeometry(0.22, 0.22, 0.38), m);
    }
    if (!shape.userData.model) { shape.position.y = 0.15; shape.castShadow = true; }
    g.add(shape);
    const r = item.rarity;
    const beam = new THREE.Mesh(BEAM_GEO, new THREE.MeshBasicMaterial({
      color: RARITIES[r].hex, transparent: true, opacity: r === 'common' ? 0.12 : 0.28,
      blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide }));
    beam.scale.y = 0.001;                       // wächst nach der Landung hoch (LOOT_SHOW.beamGrow)
    beam.material.opacity = LOOT_SHOW.beamOpacity[r];
    beam.visible = false;
    g.add(beam);
    g.userData.beam = beam; g.userData.shape = shape;
    g.userData.beamH = LOOT_SHOW.beam[r];
    g.userData.beamO = LOOT_SHOW.beamOpacity[r];
    if (r === 'legendary') beam.scale.x = beam.scale.z = 1.35;
    // Leuchtfleck am Boden in der Seltenheitsfarbe
    if (LOOT_SHOW.glow[r]) {
      const glow = new THREE.Mesh(new THREE.PlaneGeometry(1, 1), new THREE.MeshBasicMaterial({ map: glowTexture(), color: RARITIES[r].hex,
        transparent: true, opacity: 0, blending: THREE.AdditiveBlending, depthWrite: false }));
      glow.rotation.x = -Math.PI / 2; glow.position.y = 0.04; glow.scale.setScalar(LOOT_SHOW.glow[r]);
      g.add(glow); g.userData.glow = glow;
    }
    return g;
  }

  _addLabel(d) {
    const el = document.createElement('div');
    el.className = `loot-label r-${d.item.rarity}`;
    el.textContent = d.item.name;
    this.labelLayer.appendChild(el);
    d.label = el;
  }

  _remove(d) {
    this.scene.remove(d.mesh);
    if (d.label) d.label.remove();
    this.drops.splice(this.drops.indexOf(d), 1);
  }

  /** Zähler für den Glücksbonus (steht im Spielstand) */
  get roller() {
    const st = (this.game.lootState ??= { sinceLegendary: 0 });
    if (this._roller?.state !== st) this._roller = new LootRoller(st);
    return this._roller;
  }

  /** Gegenstände einer Seltenheit erzeugen (passend zur Klasse bevorzugt, siehe loot.js) */
  _items(at, rarities, level, source = 'sonstiges') {
    const cls = this.game.player.classId;
    // Regionswaffen fallen nur in ihrer Region (Dorf: keine)
    const region = regionOfArea(this.game.world?.areaId);
    for (const r of rarities) { Stats.item(source, r); this._spawn('item', at, { item: randomLoot(level, r, cls, region) }); }
  }

  /** Beute eines besiegten Gegners würfeln (Chancen: src/data/loot.js) */
  enemyDrop(at, level, tierId = 'normal', { noItems = false } = {}) {
    const p = this.game.player;
    // Schwierigkeit „Mutig“: mehr Beute; Pauls Glücksstein: noch etwas mehr
    const more = Settings.difficulty.loot * (this.game.quest?.luck ? 1.3 : 1);
    const d = this.roller.enemy(tierId, level, { more, goldMore: p.specials.goldMagnet ? 1.5 : 1 });
    if (d.gold) { Stats.gold('gegner', d.gold); this._spawn('gold', at, { amount: d.gold }); }
    if (d.potions) this._spawn('potion', at, { potion: Math.random() < 0.6 ? 'health' : 'mana' });
    if (!noItems) this._items(at, d.items, level, `gegner ${tierId}`);
    this.maybeCrystal(at, CRYSTAL_RULES.drop[tierId] ?? CRYSTAL_RULES.drop.normal);
  }

  /** Seltener Element-Kristall (Chance in %) */
  maybeCrystal(at, chance) {
    if (Math.random() * 100 >= chance) return null;
    Stats.item?.('kristall', 'magic');
    return this._spawn('crystal', at, { el: randomCrystal() });
  }

  /**
   * Legendäre Boss-Waffe (nur von diesem Boss): beim ersten Sieg sicher, danach mit BOSS_WEAPONS.chance %.
   * Bevorzugt die Waffe, die zur Klasse der Figur passt. Zähler pro Boss im Spielstand (lootState.bossWeapons).
   */
  _bossWeapon(at, level) {
    const region = regionOfArea(this.game.world?.areaId);
    const boss = region && REGIONS[region].boss;
    const list = boss ? bossItemsOf(boss) : [];
    if (!list.length) return;
    const st = (this.game.lootState ??= { sinceLegendary: 0 });
    const got = (st.bossWeapons ??= {});
    const chance = got[boss] ? BOSS_WEAPONS.chance : BOSS_WEAPONS.first;
    if (Math.random() * 100 >= chance) return;
    const cls = this.game.player.classId;
    const own = list.filter((t) => t.klasse.includes(cls));
    const pool = own.length && Math.random() * 100 < BOSS_WEAPONS.ownClass ? own : list;
    const t = pool[Math.floor(Math.random() * pool.length)];
    got[boss] = (got[boss] || 0) + 1;
    Stats.item('boss-waffe', 'legendary');
    this._spawn('item', at, { item: bossItem(t, level) });
  }

  /** Beute des Endbosses: 2–3 Gegenstände (mind. 1× selten), viel Gold, Tränke */
  bossDrop(at, level, over = null) {
    const d = this.roller.boss(over);
    for (let i = 0; i < 5; i++) this._spawn('gold', at, { amount: Math.round(d.gold / 5) });
    Stats.gold('boss', d.gold);
    this._items(at, d.items, level, 'boss');   // Gegenstandslevel = Gegnerlevel
    this._bossWeapon(at, level);
    for (let i = 0; i < d.potions; i++) this._spawn('potion', at, { potion: i % 2 ? 'mana' : 'health' });
    this.maybeCrystal(at, CRYSTAL_RULES.drop.boss);
  }

  /**
   * Quest-Gegenstand (z. B. Herzsplitter des Gletscherherz): leuchtender Kristall, schwebt am Boden,
   * wird beim Darüberlaufen aufgesammelt → onPick()
   */
  dropQuestItem(at, { color = 0x6fd0ff, onPick } = {}) {
    return this._spawn('quest', at, { color, onPick });
  }

  /** Gegenstand bewusst fallen lassen (Wegwerfen im Inventar) */
  dropItem(item, at) { this._spawn('item', at, { item }); }

  openChest(chest) {
    if (chest.ice) return 'Eingefrorene Truhe';   // erst auftauen (interact() zeigt den Hinweis)
    chest.opened = true;
    // im Spielstand merken: bleibt offen, auch nach dem Neuladen des Gebiets
    if (chest.id) { const q = this.game.quest; (q.openedChests ||= []).includes(chest.id) || q.openedChests.push(chest.id); }
    this.game.quests?.onChest(this.game.world?.areaId);
    const d = chest.def, p = this.game.player, fx = this.game.effects;
    const level = chest.level ?? 1;
    const colors = { wood: [0xffd84a, 0xffffff], silver: [0xdfe8ff, 0x9fd0ff, 0xffffff], gold: [0xffd84a, 0xff9a2a, 0xfff6b0] }[chest.type];
    fx.puff(chest.position, colors);
    fx.sparkleUp(chest.position, colors[0]);
    const loot = this.roller.chest(chest.type);
    Stats.chest(chest.type); Stats.gold(`truhe ${chest.type}`, loot.gold);
    this._spawn('gold', chest.position, { amount: loot.gold });
    this._items(chest.position, loot.items, level + (chest.type === 'gold' ? 1 : 0), `truhe ${chest.type}`);
    if (loot.potions) this._spawn('potion', chest.position, { potion: 'health' });
    this.maybeCrystal(chest.position, chest.type === 'gold' ? CRYSTAL_RULES.drop.goldChest : CRYSTAL_RULES.drop.chest);
    this.game.input.rumble(0.5, 200);
    return CHEST_TYPES[chest.type].name;
  }

  update(dt, t, camera) {
    const p = this.game.player;
    const inv = p.inventory;
    const magnet = p.specials.goldMagnet ? LOOT_SHOW.goldMagnetSkill : LOOT_SHOW.goldMagnet;
    for (const c of this.chests) c.update(dt, t);

    for (const d of [...this.drops]) {
      d.age += dt;
      if (!d.landed) {
        // Herausspringen im Bogen, beim ersten Aufkommen kurz abprallen
        d.vel.y -= LOOT_SHOW.jump.gravity * dt;
        d.pos.addScaledVector(d.vel, dt);
        if (d.kind === 'item' || d.kind === 'quest') { const sh = d.mesh.userData.shape; sh.rotation.y += dt * 9; sh.rotation.z = Math.sin(d.age * 12) * 0.4; }
        if (d.pos.y <= 0.05) {
          d.pos.y = 0.05;
          if (!d.touched) this._land(d);
          if (!d.touched && d.vel.y < -4) {
            d.touched = true;
            d.vel.y *= -LOOT_SHOW.jump.bounce; d.vel.x *= 0.45; d.vel.z *= 0.45;
          } else {
            d.touched = true; d.landed = true;
            this.game.world.resolveCollision(d.pos, 0.3);
            if (d.kind === 'item') { d.mesh.userData.shape.rotation.z = 0; d.mesh.userData.beam.visible = true; }
          }
        }
        continue;
      }
      const dist = Math.hypot(d.pos.x - p.position.x, d.pos.z - p.position.z);
      if (d.kind === 'gold') {
        d.mesh.rotation.y += dt * 3;
        if (dist < magnet && !p.fainted) {
          // Gold fliegt zur Figur
          const to = p.position.clone().sub(d.pos).setY(0);
          d.pos.addScaledVector(to.normalize(), Math.min(dist, (LOOT_SHOW.goldSpeed + d.age * 4) * dt));
          // kleiner Hüpfer auf dem Weg + Glitzerspur
          d.magT = (d.magT || 0) + dt;
          d.pos.y = 0.05 + Math.sin(Math.min(1, d.magT * 2.2) * Math.PI) * 0.7;
          if (Math.random() < 0.6) this.game.effects.trail(d.pos.clone().setY(d.pos.y + 0.15), 0xffd23a);
          if (dist < 0.5) {
            inv.gold += d.amount;
            this.game.audio.play('coins');
            this.game.effects.number(p.position, `+${d.amount} :coin:`, 'gold');
            this._remove(d);
          }
        }
      } else if (d.kind === 'quest') {
        const sh = d.mesh.userData.shape;
        sh.rotation.y += dt * 1.8; sh.rotation.z = 0;
        sh.position.y = 0.7 + Math.sin(t * 2.2) * 0.12;
        if (Math.random() < dt * 6) this.game.effects.trail(d.pos.clone().setY(0.7 + Math.random() * 0.6), d.color);
        if (dist < 1.1 && !p.fainted) {
          this.game.audio.play('questDone');
          this.game.effects.sparkleUp?.(d.pos.clone().setY(0), d.color);
          d.onPick?.();
          this._remove(d);
        }
      } else if (d.kind === 'crystal') {
        // Element-Kristall (src/data/crystals.js): schwebt, wird beim Darüberlaufen eingesammelt
        d.mesh.userData.shape.rotation.y += dt * 2;
        d.pos.y = 0.35 + Math.sin(t * 2.5 + d.age) * 0.08;
        // in der Nähe fliegt er zur Figur (wie Gold)
        if (dist < 2.6 && !p.fainted) {
          const k = Math.min(1, dt * 7);
          d.pos.x += (p.position.x - d.pos.x) * k; d.pos.z += (p.position.z - d.pos.z) * k;
        }
        if (dist < 1.0 && !p.fainted) {
          const C = CRYSTALS[d.el];
          p.crystals[d.el] = (p.crystals[d.el] || 0) + 1;
          this.game.effects.number(p.position, `+1 ${C.name}`, `el-${d.el}`);
          this.game.hud.toast(`${C.icon} ${C.name} gefunden! Kristallschleifer Linus kann ihn in eine Waffe setzen.`);
          this.game.audio.play('pickup');
          this._remove(d);
        }
      } else if (d.kind === 'potion') {
        d.pos.y = 0.25 + Math.sin(t * 3 + d.age) * 0.08;
        if (dist < 0.9 && !p.fainted && p.potions[d.potion] < INVENTORY.maxPotions) {
          p.potions[d.potion]++;
          this.game.effects.number(p.position, d.potion === 'health' ? '+1 Lebenstrank' : '+1 Manatrank', d.potion === 'health' ? 'heal' : 'mana');
          this._remove(d);
        }
      } else {
        const U = d.mesh.userData, sh = U.shape;
        sh.rotation.y += dt * 1.5;
        sh.position.y = 0.2 + Math.sin(t * 2.5 + d.age) * 0.06;
        // Lichtsäule wächst nach der Landung hoch (mit kleinem Überschwingen) und pulsiert bei seltener Beute
        d.beamT += dt;
        const k = Math.min(1, d.beamT / LOOT_SHOW.beamGrow);
        const ease = 1 + 2.2 * Math.pow(k - 1, 3) + 1.2 * Math.pow(k - 1, 2);
        U.beam.scale.y = Math.max(0.001, U.beamH * ease);
        const pulse = d.item.rarity === 'legendary' || d.item.rarity === 'rare' ? 0.82 + Math.sin(t * 4 + d.age) * 0.18 : 1;
        // Aufleuchten direkt nach der Landung, dann normal
        const burst = 1 + Math.max(0, 1 - d.beamT / 0.6) * (d.item.rarity === 'legendary' ? 1.2 : 0.5);
        U.beam.material.opacity = U.beamO * pulse * burst;
        if (U.glow) U.glow.material.opacity = Math.min(1, k * 0.55 * pulse * burst);
      }
    }

    // Was ist in Reichweite für die Taste? (nächster Gegenstand oder Truhe)
    let best = null, bestD = PICKUP_RANGE;
    for (const d of this.drops) {
      if (d.kind !== 'item' || !d.landed) continue;
      const dist = Math.hypot(d.pos.x - p.position.x, d.pos.z - p.position.z);
      if (dist < bestD) { best = { type: 'item', drop: d }; bestD = dist; }
    }
    for (const c of this.chests) {
      if (c.opened) continue;
      const dist = c.position.distanceTo(p.position);
      if (dist < 2.6 && dist < bestD + 0.8) { best = { type: 'chest', chest: c }; bestD = dist; }
    }
    this.focus = best;

    // Namensschilder über den Gegenständen
    const v = new THREE.Vector3();
    for (const d of this.drops) {
      if (!d.label) continue;
      const far = d.pos.distanceTo(p.position) > 16;
      v.set(d.pos.x, 0.9, d.pos.z).project(camera);
      if (far || v.z > 1) { d.label.style.display = 'none'; continue; }
      d.label.style.display = '';
      d.label.style.transform = `translate(${UiScale.ndcX(v.x)}px, ${UiScale.ndcY(v.y)}px) translate(-50%, -100%)`;
      d.label.classList.toggle('focus', best?.drop === d);
    }
  }

  /** Taste gedrückt: Gegenstand aufheben oder Truhe öffnen */
  interact() {
    const f = this.focus;
    if (!f) return null;
    if (f.type === 'chest' && f.chest.ice) return { msg: ':ice_block: Eingefroren! Schlag das Eis kaputt – mit Feuer taut es schneller.', full: true };
    if (f.type === 'chest') return { msg: `${this.openChest(f.chest)} geöffnet! :sparkle:` };
    const inv = this.game.player.inventory;
    if (!inv.add(f.drop.item)) return { msg: 'Dein Rucksack ist voll! :backpack:', full: true };
    const item = f.drop.item;
    this._remove(f.drop);
    return { item };
  }
}

/**
 * Dasselbe Modell wie am Helden: Waffen und Schilde liegen flach am Boden, Rüstungsteile
 * stehen aufrecht. Mitte auf den Ursprung, Unterkante knapp über dem Boden.
 */
export function itemModel(item, flat = true) {
  const m = item?.modelId && Gear.create(item.modelId, { legendary: item.rarity === 'legendary' });
  if (!m) return null;
  const lying = flat && ['sword', 'axe', 'mace', 'shield', 'bow', 'staff', 'nature', 'quiver'].includes(familyOfModel(item.modelId));
  if (lying) m.rotation.x = -Math.PI / 2;
  const box = new THREE.Box3().setFromObject(m);
  const c = box.getCenter(new THREE.Vector3());
  const holder = new THREE.Group();
  m.position.sub(c);
  m.position.y += (box.max.y - box.min.y) / 2 + 0.05;
  holder.add(m);
  holder.scale.setScalar(/_(helm|gloves|boots)_/.test(item.modelId) ? 1.5 : 1.15);
  holder.userData.model = true;
  addOutline(holder);
  return holder;
}
