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
    if (q.type === 'boss' && this.game.quest.bossDefeated) this._advance(q, 1);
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

  onWaypoint(id) {
    for (const q of this._active()) if (q.type === 'reach' && q.target.waypoint === id) this._advance(q);
  }

  onBossDefeated() {
    for (const q of this._active()) if (q.type === 'boss') this._advance(q);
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
  /** Kräuter/Spielzeug für laufende Aufträge in den Wald legen (beim Aufbau und beim Annehmen) */
  spawnPickups() {
    const g = this.game;
    if (!g.forest) return;
    for (const q of this._active()) {
      if (this.pickups.some((pk) => pk.quest === q && !pk.taken)) continue;
      if (q.type === 'collect' && q.target.from === 'herb') {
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
        const s = q.target.spot;
        this._addPickup(q, makeToySword(), s.x, s.z);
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
      if (left.length && this.game.world.areaId === 'forest') return { area: 'forest', x: left[0].pos.x, z: left[0].pos.z };
    }
    if (w.zone) return { area: 'forest', ...zoneCenter(w.zone) };
    if (w.x !== undefined) return { area: w.area, x: w.x, z: w.z };
    return null;
  }

  /** Wo steht ein Auftraggeber draußen? (Hausbewohner: vor ihrer Tür) */
  giverPos(id) {
    const g = this.game, G = QUEST_GIVERS[id];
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
      // anderes Gebiet: zum Ausgang
      const portal = g.portals[0];
      t = portal ? { x: portal.position.x, z: portal.position.z } : null;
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
