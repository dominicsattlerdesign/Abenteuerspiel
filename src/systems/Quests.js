import * as THREE from 'three';
import { ToonMaterial, addOutline } from './Materials.js';
import { QUESTS, QUEST_GIVERS, questById, zoneCenter } from '../data/quests.js';
import { FOREST, forestPathX } from '../data/forest.js';
import { waypointById } from '../data/waypoints.js';
import { generateItem } from './Items.js';

/**
 * Auftragssystem: Zustand je Auftrag (im Spielstand unter quest.log), Fortschritt,
 * Sammelsachen im Wald (Leuchtkräuter, Pauls Holzschwert), Kartensymbole,
 * Tracker-Text und Richtungspfeil.
 *
 * Zustände: (fehlt) = noch nicht angenommen · active · ready (fertig, abgeben) · done
 */
export class Quests {
  constructor(game) {
    this.game = game;
    this.pickups = [];   // Sammelsachen in der Welt: { quest, mesh, pos, taken }
    this.arrow = null;
  }

  get log() { return (this.game.quest.log ||= {}); }
  st(id) { return this.log[id]?.state || null; }
  n(id) { return this.log[id]?.n || 0; }

  /** Kann angenommen werden? */
  available(q) {
    return !this.st(q.id) && (q.requires || []).every((r) => this.st(r) === 'done');
  }

  /** Was hat ein Auftraggeber gerade? { ready, offer, active } (je ein Auftrag oder null) */
  forGiver(giver) {
    const mine = QUESTS.filter((q) => q.giver === giver);
    return {
      ready: mine.find((q) => this.st(q.id) === 'ready' && q.type !== 'deliver') || null,
      offer: mine.find((q) => this.available(q)) || null,
      active: mine.find((q) => this.st(q.id) === 'active') || null,
    };
  }

  /** Aufträge, die bei diesem NPC abgeliefert werden (Botengänge) */
  deliveriesFor(npc) {
    return QUESTS.filter((q) => q.type === 'deliver' && q.target.npc === npc && this.st(q.id) === 'active');
  }

  /** Symbol über einem Auftraggeber: '✅' abgeben, '📜' neu, '' nichts */
  markFor(giver) {
    const f = this.forGiver(giver);
    if (f.ready || this.deliveriesFor(giver).length) return '✅';
    if (f.offer) return '📜';
    return '';
  }

  accept(id) {
    const q = questById(id);
    this.log[id] = { state: 'active', n: 0 };
    // schon erledigt? (z. B. Wegstein vorher schon aktiviert)
    if (q.type === 'reach' && this.game.waypoints.includes(q.target.waypoint)) this._advance(q, 1);
    if (q.type === 'boss' && this.game._areaCtx().bossDefeated(q.target?.boss || 'forest')) this._advance(q, 1);
    if (q.type === 'collect' && q.target.from === 'herb' || q.type === 'find') this.spawnPickups();
  }

  /** Fortschritt +k; true wenn dadurch fertig */
  _advance(q, k = 1) {
    const e = this.log[q.id];
    if (!e || e.state !== 'active') return false;
    e.n = Math.min(q.count, e.n + k);
    if (e.n >= q.count) {
      e.state = q.type === 'deliver' ? 'active' : 'ready';
      this.game._questReady(q);
      return true;
    }
    this.game._questProgress(q, e.n);
    return false;
  }

  // ---------- Ereignisse aus dem Spiel ----------
  onKill(enemy) {
    for (const q of this._active()) {
      const t = q.target || {};
      if (q.type === 'kill') {
        if (t.bounty && enemy.bounty !== t.bounty) continue;   // Kopfgeld: nur der benannte Gegner
        if (t.enemy && enemy.def?.id !== t.enemy) continue;
        if (t.tier && enemy.tierId !== t.tier) continue;
        if (t.minLevel && enemy.level < t.minLevel) continue;
        this._advance(q);
      } else if (q.type === 'collect' && t.from === enemy.def?.id && Math.random() < t.chance) {
        this.game.effects.number(enemy.position, `+1 ${q.thing.icon} ${q.thing.name}`, 'info');
        this.game.audio.play('pickup');
        this._advance(q);
      }
    }
  }

  /** Truhe geöffnet (Aufträge der Auftragstafel: „Öffne 2 Truhen in …“) */
  onChest(areaId) {
    for (const q of this._active()) if (q.type === 'chests' && q.target.area === areaId) this._advance(q);
  }

  onWaypoint(id) {
    for (const q of this._active()) if (q.type === 'reach' && q.target.waypoint === id) this._advance(q);
  }

  /** Boss eines Gebiets besiegt (forest = Königin Kribbelbein, glutsand = Sandtyrann …) */
  onBossDefeated(areaId = 'forest') {
    for (const q of this._active()) if (q.type === 'boss' && (q.target?.boss || 'forest') === areaId) this._advance(q);
  }

  _active() { return QUESTS.filter((q) => this.st(q.id) === 'active'); }

  /** Abgabe: Zustand „done“. Die Belohnung verteilt Game._questReward. */
  finish(id) { this.log[id] = { state: 'done', n: questById(id).count }; }

  // ---------- Belohnung als Liste (für das Belohnungsfenster) ----------
  makeReward(q) {
    const p = this.game.player, r = q.reward || {}, items = [];
    if (r.item) {
      const slots = (r.item.slots || [r.item.slot]).filter((s) => s !== 'shield' || p.classId === 'knight');
      const slot = slots[Math.floor(Math.random() * slots.length)];
      items.push(generateItem({ level: Math.max(2, p.level), rarity: r.item.rarity, slot, classId: p.classId }));
    }
    return { gold: r.gold || 0, xp: r.xp || 0, skillPoint: r.skillPoint || 0, potions: r.potions || null, luck: !!r.luck, items };
  }

  // ---------- Sammelsachen im Wald ----------
  /** Sammelsachen für laufende Aufträge ins aktuelle Gebiet legen (beim Aufbau und beim Annehmen) */
  spawnPickups() {
    const g = this.game, here = g.world?.areaId;
    for (const q of this._active()) {
      if ((q.where?.area || 'forest') !== here) continue;
      if (this.pickups.some((pk) => pk.quest === q && !pk.taken)) continue;
      if (q.type === 'collect' && q.target.from === 'herb') {
        if (!g.forest) continue;
        const zone = FOREST.zones.find((z) => z.id === q.target.zone);
        const need = q.count - this.n(q.id);
        const want = Math.max(need + 2, Math.min(q.target.spawn, need + 3));
        for (let i = 0; i < want; i++) {
          const z = zone.to + 6 + Math.random() * (zone.from - zone.to - 12);
          const side = Math.random() < 0.5 ? -1 : 1;
          const x = forestPathX(z) + side * (3 + Math.random() * 7);
          this._addPickup(q, makeHerb(), x, z);
        }
      } else if (q.type === 'find') {
        // Mehrere Fundorte (spots): nur die noch nicht gefundenen (Fortschritt zählt von vorn)
        const spots = q.target.spots || [q.target.spot];
        const make = { Holzschwert: makeToySword, Wasserflasche: makeFlask, Riesenschuppe: makeScale }[q.thing.name] || makeToySword;
        for (const s of spots.slice(this.n(q.id))) this._addPickup(q, make(), s.x, s.z);
      }
    }
  }

  _addPickup(q, mesh, x, z) {
    const g = this.game;
    const pos = new THREE.Vector3(x, 0, z);
    g.world.resolveCollision(pos, 0.6);
    mesh.position.copy(pos);
    g.world.root.add(mesh);
    this.pickups.push({ quest: q, mesh, pos, taken: false, t: Math.random() * 6 });
  }

  /** Beim Gebietswechsel: Liste leeren (die Meshes verschwinden mit der Welt) */
  clearPickups() { this.pickups = []; }

  update(dt, player) {
    for (const pk of this.pickups) {
      if (pk.taken) continue;
      pk.t += dt;
      pk.mesh.userData.spin && (pk.mesh.userData.spin.rotation.y += dt * 1.5);
      if (pk.mesh.userData.glow) pk.mesh.userData.glow.material.emissiveIntensity = 1.2 + Math.sin(pk.t * 3) * 0.5;
      if (pk.pos.distanceTo(player.position) < 1.3 && this.st(pk.quest.id) === 'active') {
        pk.taken = true;
        pk.mesh.parent?.remove(pk.mesh);
        const g = this.game, q = pk.quest;
        g.effects.sparkleUp(pk.pos, 0x8fe8ff);
        g.audio.play('pickup');
        g.effects.number(pk.pos, `+1 ${q.thing.icon} ${q.thing.name}`, 'info');
        this._advance(q);
      }
    }
    // Übrige Kräuter verschwinden nicht, zählen aber nicht mehr, wenn der Auftrag fertig ist
  }

  // ---------- Ziele, Karte, Tracker ----------
  /** Wo ist das nächste Ziel dieses Auftrags? { area, x, z } */
  targetOf(q) {
    const st = this.st(q.id);
    if (st === 'ready') return this.giverPos(q.giver);
    const w = q.where || {};
    if (w.npc) return this.giverPos(w.npc);
    if (w.waypoint) { const wp = waypointById(w.waypoint); return { area: wp.area, x: wp.x, z: wp.z }; }
    if (q.type === 'find' || q.type === 'collect') {
      // nächstes noch liegendes Sammelstück
      const pp = this.game.player.position;
      const left = this.pickups.filter((pk) => pk.quest === q && !pk.taken)
        .sort((a, b) => a.pos.distanceTo(pp) - b.pos.distanceTo(pp));
      const here = this.game.world.areaId;
      if (left.length && here === (w.area || 'forest')) return { area: here, x: left[0].pos.x, z: left[0].pos.z };
    }
    if (w.zone) return { area: 'forest', ...zoneCenter(w.zone) };
    if (w.x !== undefined) return { area: w.area, x: w.x, z: w.z };
    return null;
  }

  /** Wo steht ein Auftraggeber draußen? (Hausbewohner: vor ihrer Tür) */
  giverPos(id) {
    const g = this.game, G = QUEST_GIVERS[id];
    if (G?.area) return { area: G.area, x: G.at.x, z: G.at.z };     // steht in einem Gebiet (z. B. Handelsposten)
    if (G?.house) {
      const b = g.villageDefs.find((x) => x.id === G.house);
      const d = g.doorOf(b, 1.2);
      return { area: 'village', x: d.x, z: d.z };
    }
    const at = g.villageSpots[id];
    return at ? { area: 'village', x: at.x, z: at.z } : null;
  }

  /** Kartensymbole: Auftraggeber (📜/✅) und Ziele laufender Aufträge (🎯) */
  symbols(areaId) {
    const out = [];
    for (const id of Object.keys(QUEST_GIVERS)) {
      const mark = this.markFor(id), at = this.giverPos(id);
      if (!mark || !at || at.area !== areaId) continue;
      out.push({ x: at.x, z: at.z, icon: mark, ring: mark === '✅' ? 'rgba(255,214,90,.95)' : 'rgba(255,246,222,.95)',
        label: QUEST_GIVERS[id].name });
    }
    for (const q of this._active()) {
      const t = this.targetOf(q);
      if (!t || t.area !== areaId) continue;
      out.push({ x: t.x, z: t.z, icon: '🎯', label: q.title, ring: 'rgba(255,190,170,.95)' });
    }
    return out;
  }

  /** Aufträge für den Tracker (Hauptgeschichte zuerst), höchstens `max` */
  tracked(max = 3) {
    const list = QUESTS.filter((q) => ['active', 'ready'].includes(this.st(q.id)));
    list.sort((a, b) => (b.main ? 1 : 0) - (a.main ? 1 : 0));
    return list.slice(0, max);
  }

  progressText(q) {
    const st = this.st(q.id);
    if (st === 'ready') return `✅ Zurück zu ${QUEST_GIVERS[q.giver].name}`;
    if (q.count > 1) return `${q.goal}: <b>${this.n(q.id)}/${q.count}</b>`;
    return q.goal;
  }

  /** Richtungspfeil am Boden: zeigt zum ersten verfolgten Ziel (im anderen Gebiet: zum Portal) */
  updateArrow(dt) {
    const g = this.game, p = g.player;
    if (!this.arrow) this.arrow = makeArrow(g.scene);
    const q = this.tracked(1)[0];
    let t = q ? this.targetOf(q) : null;
    if (t && t.area !== g.world.areaId) {
      // anderes Gebiet: im Dorf zur Reisestation (Funkelwald: zum Portal), sonst zum Ausgang ins Dorf
      const ts = g.world.areaId === 'village' && t.area !== 'forest' ? g.villageSpots?.travelStation : null;
      const portal = g.portals[0];
      t = ts ? { x: ts.x - 0.9, z: ts.z + 1.1 } : portal ? { x: portal.position.x, z: portal.position.z } : null;
    }
    const show = t && !g.interior && g.state === 'play' && !p.fainted && Math.hypot(t.x - p.position.x, t.z - p.position.z) > 5;
    this.arrow.visible = !!show;
    if (!show) return;
    const a = Math.atan2(t.x - p.position.x, t.z - p.position.z);
    this.arrow.position.set(p.position.x + Math.sin(a) * 1.5, 0.08, p.position.z + Math.cos(a) * 1.5);
    this.arrow.rotation.y = a;
    this.arrow.userData.mat.opacity = 0.6 + Math.sin(g.time * 4) * 0.2;
  }
}

// ---------- kleine Modelle ----------
function makeHerb() {
  const g = new THREE.Group();
  const stem = new ToonMaterial({ color: 0x4c6a3a });
  const glow = new ToonMaterial({ color: 0x9fe8ff, emissive: 0x58c8ff, emissiveIntensity: 1.4 });
  for (let i = 0; i < 5; i++) {
    const leaf = new THREE.Mesh(new THREE.ConeGeometry(0.07, 0.5, 4), stem);
    const a = (i / 5) * Math.PI * 2;
    leaf.position.set(Math.cos(a) * 0.08, 0.22, Math.sin(a) * 0.08);
    leaf.rotation.set(Math.sin(a) * 0.5, 0, -Math.cos(a) * 0.5);
    g.add(leaf);
  }
  const bulb = new THREE.Mesh(new THREE.IcosahedronGeometry(0.12, 0), glow);
  bulb.position.y = 0.52;
  g.add(bulb);
  const bulb2 = bulb.clone(); bulb2.scale.setScalar(0.7); bulb2.position.set(0.12, 0.4, 0.05); g.add(bulb2);
  addOutline(g, { color: 0x2b1d36, width: 0.02 });
  g.userData.glow = bulb;
  g.scale.setScalar(1.3);
  return g;
}

function makeToySword() {
  const g = new THREE.Group(), spin = new THREE.Group();
  const wood = new ToonMaterial({ color: 0xb07a45 }), dark = new ToonMaterial({ color: 0x6b4a2e });
  const blade = new THREE.Mesh(new THREE.BoxGeometry(0.1, 0.75, 0.04), wood);
  blade.position.y = 0.55;
  const guard = new THREE.Mesh(new THREE.BoxGeometry(0.34, 0.06, 0.07), dark); guard.position.y = 0.17;
  const grip = new THREE.Mesh(new THREE.BoxGeometry(0.06, 0.2, 0.06), dark); grip.position.y = 0.05;
  spin.add(blade, guard, grip);
  spin.rotation.z = 0.25;
  spin.position.y = 0.25;
  g.add(spin);
  const ring = new THREE.Mesh(new THREE.RingGeometry(0.45, 0.6, 24),
    new THREE.MeshBasicMaterial({ color: 0xffe27a, transparent: true, opacity: 0.6, side: THREE.DoubleSide }));
  ring.rotation.x = -Math.PI / 2; ring.position.y = 0.04;
  g.add(ring);
  addOutline(spin, { color: 0x2b1d36, width: 0.02 });
  g.userData.spin = spin;
  return g;
}

/** Verlorene Wasserflasche (Kürbisflasche mit Lederriemen), liegt schräg im Sand */
function makeFlask() {
  const g = new THREE.Group(), spin = new THREE.Group();
  const gourd = new ToonMaterial({ color: 0xc89a5a }), strap = new ToonMaterial({ color: 0x6b4a2e });
  const cork = new ToonMaterial({ color: 0x8a6a48 });
  const glint = new ToonMaterial({ color: 0x9fe0ff, emissive: 0x58b8ff, emissiveIntensity: 1.2 });
  const body = new THREE.Mesh(new THREE.SphereGeometry(0.2, 10, 8), gourd); body.scale.set(1, 1.1, 0.8); body.position.y = 0.2;
  const top = new THREE.Mesh(new THREE.SphereGeometry(0.12, 8, 6), gourd); top.position.y = 0.42;
  const neck = new THREE.Mesh(new THREE.CylinderGeometry(0.05, 0.06, 0.12, 6), gourd); neck.position.y = 0.55;
  const plug = new THREE.Mesh(new THREE.CylinderGeometry(0.055, 0.05, 0.07, 6), cork); plug.position.y = 0.64;
  const band = new THREE.Mesh(new THREE.TorusGeometry(0.2, 0.025, 4, 14), strap); band.position.y = 0.2; band.rotation.x = Math.PI / 2;
  const drop = new THREE.Mesh(new THREE.IcosahedronGeometry(0.05, 0), glint); drop.position.set(0.1, 0.33, 0.12);
  spin.add(body, top, neck, plug, band, drop);
  spin.rotation.z = 0.5;
  g.add(spin);
  g.add(questRing(0x9fe0ff), questBeam(0x9fe0ff));
  addOutline(spin, { color: 0x2b1d36, width: 0.02 });
  g.scale.setScalar(1.5);
  g.userData.glow = drop;
  return g;
}

/** Riesige Panzerschuppe des Sandtyrannen: dunkle, gerippte Platte mit glühenden Rissen, halb im Sand */
function makeScale() {
  const g = new THREE.Group(), spin = new THREE.Group();
  const shell = new ToonMaterial({ color: 0x6e3a22 }), ridge = new ToonMaterial({ color: 0xb8743a });
  const ember = new ToonMaterial({ color: 0xffc070, emissive: 0xff7a20, emissiveIntensity: 1.6 });
  const plate = new THREE.Mesh(new THREE.SphereGeometry(0.75, 12, 6, 0, Math.PI * 2, 0, 1.0), shell);
  plate.scale.set(1, 0.42, 0.8);
  spin.add(plate);
  // drei Rippen quer über die Wölbung (wie Panzersegmente)
  for (const [z, w] of [[-0.32, 1.0], [0, 1.25], [0.32, 1.0]]) {
    const r = new THREE.Mesh(new THREE.TorusGeometry(0.62 * w * 0.62, 0.045, 4, 12, Math.PI), ridge);
    r.rotation.y = Math.PI / 2; r.position.set(0, 0.02, z); r.scale.set(1, 0.62, 1);
    spin.add(r);
  }
  // glühende Risse oben auf der Platte
  for (const [x, z, a, l] of [[0, 0.05, 0.5, 0.75], [0.2, -0.15, -0.8, 0.4], [-0.22, 0.2, -0.3, 0.35]]) {
    const c = new THREE.Mesh(new THREE.BoxGeometry(0.07, 0.06, l), ember);
    c.position.set(x, 0.33 - Math.hypot(x, z) * 0.12, z); c.rotation.y = a;
    spin.add(c);
  }
  spin.rotation.set(0.22, 0.6, 0.12);
  spin.position.y = -0.04;
  g.add(spin);
  g.add(questRing(0xffb060, 0.95), questBeam(0xffb060));
  addOutline(spin, { color: 0x2b1d36, width: 0.02 });
  g.userData.glow = spin.children[spin.children.length - 1];   // alle Risse teilen das Material und pulsieren zusammen
  return g;
}

/** Schwacher Lichtstrahl über einem Fundstück (in der hellen Wüste sonst schwer zu sehen) */
function questBeam(color) {
  const m = new THREE.Mesh(new THREE.CylinderGeometry(0.12, 0.35, 3, 10, 1, true),
    new THREE.MeshBasicMaterial({ color, transparent: true, opacity: 0.22, blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide }));
  m.position.y = 1.5;
  return m;
}

/** Leuchtender Ring am Boden um ein Fundstück */
function questRing(color, r = 0.6) {
  const ring = new THREE.Mesh(new THREE.RingGeometry(r * 0.75, r, 24),
    new THREE.MeshBasicMaterial({ color, transparent: true, opacity: 0.55, side: THREE.DoubleSide, depthWrite: false }));
  ring.rotation.x = -Math.PI / 2; ring.position.y = 0.04;
  return ring;
}

function makeArrow(scene) {
  const shape = new THREE.Shape();
  shape.moveTo(0, 0.45); shape.lineTo(0.32, 0); shape.lineTo(0.12, 0); shape.lineTo(0.12, -0.3);
  shape.lineTo(-0.12, -0.3); shape.lineTo(-0.12, 0); shape.lineTo(-0.32, 0); shape.closePath();
  const geo = new THREE.ShapeGeometry(shape);
  geo.rotateX(-Math.PI / 2);   // flach auf den Boden, Spitze nach +Z
  geo.scale(1, 1, -1);
  const mat = new THREE.MeshBasicMaterial({ color: 0xffd36a, transparent: true, opacity: 0.75, depthWrite: false, side: THREE.DoubleSide });
  const m = new THREE.Mesh(geo, mat);
  m.userData.mat = mat;
  m.renderOrder = 5;
  m.visible = false;
  scene.add(m);
  return m;
}
