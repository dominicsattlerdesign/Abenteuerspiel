import * as THREE from 'three';
import { Models } from './Models.js';
import { scanMarks } from './VillageBuilder.js';
import { buildCharacter } from '../entities/PlayerModel.js';
import { RESCUE_NPCS, npcColors } from '../data/npcs.js';
import { forestPathX } from '../data/forest.js';
import { glutsandPathX } from '../data/glutsand.js';
import { frostPathX } from '../data/frostzinnen.js';
import { WAYPOINT_LIST } from '../data/waypoints.js';
import { SERVICES } from '../data/services.js';
import { elementOf } from '../data/elements.js';

const PATH_X = { forest: forestPathX, glutsand: glutsandPathX, frostzinnen: frostPathX };
const _v = new THREE.Vector3();

/** Wo die gefangene Person im Käfig-Modell steht (Blender-Koordinaten: +z = vorne) und ob man sie sieht */
const HOLD = {
  kokon: { at: [0.9, 0, 0.9], hidden: true, free: ['fx_web'] },
  baum: { at: [0, 0, -0.1], hidden: false, free: ['cage_rock'] },
  wagen: { at: [-0.2, 0, 1.25], hidden: false, free: ['fx_rope'] },
  tuer: { at: [0, 0, -0.6], hidden: true, free: ['cage_sand'] },
  felsnadel: { at: 'spot_top', hidden: false, free: [], show: ['cage_rope'] },
  // Frostzinnen (bergviertel.glb, blender/build_bergviertel.py)
  lawine: { at: [0, 0, -0.95], hidden: false, free: ['cage_snow'], model: 'bergviertel' },
  scholle: { at: [0, 0.25, 0], hidden: false, free: [], show: ['cage_plank'], model: 'bergviertel', spot: 4.2, block: 3.2 },
  eisblock: { at: [0, 0, 0], hidden: false, free: ['cage_ice'], model: 'bergviertel', spot: 2.6, smash: { hp: 8, fire: 3 }, glass: 'cage_ice' },
};

/** Stelle eines Käfigs: fester Ort (ort.at) oder Weg-Position (path + dx) */
export function cagePos(r, pathX) {
  if (r.ort.at) return { x: r.ort.at.x, z: r.ort.at.z };
  return { x: pathX(r.ort.path) + r.ort.dx, z: r.ort.path };
}

/**
 * Gefangene Leute in den Gebieten befreien (Teil E3):
 *  1. finden (Meldung, :quest_new: über dem Kopf, Symbol auf Karte/Minikarte)
 *  2. Wachen besiegen, dann A/F gedrückt halten (Fortschrittskreis)
 *  3. Dank-Dialog: die Person will nach Sonnental ziehen
 *  4. sie läuft zum nächsten Wegstein und verschwindet in einem Lichtstrahl → „X zieht nach Sonnental!“
 * Baustufen danach: Settlement.advanceOnReturn().
 */
export class Rescue {
  constructor(game) {
    this.game = game;
    this.list = [];
    this.beams = [];
    this._ring = null;
  }

  clear() {
    this.list = [];
    for (const b of this.beams) b.mesh.removeFromParent();
    this.beams = [];
    this.setHold(0);
  }

  /** Beim Aufbau eines Gebiets: Käfige, Gefangene und Wachen hinstellen */
  build(world, areaId) {
    this.clear();
    const pathX = PATH_X[areaId];
    if (!pathX) return;
    const g = this.game, st = g.settlement;
    for (const r of RESCUE_NPCS) {
      if (r.herkunft !== areaId || st.rescued(r.id)) continue;
      const { x, z } = cagePos(r, pathX);
      const face = r.ort.face ?? Math.atan2(pathX(z) - x, 0.0001) * 0.6;   // Käfig schaut ungefähr zum Weg
      const H = HOLD[r.ort.art] || HOLD.kokon;
      const holder = new THREE.Group();
      holder.position.set(x, world.heightAt(x, z), z);
      holder.rotation.y = face;
      const file = H.model || 'settlement';
      const cage = Models.has(file) ? Models.part(file, `cage_${r.ort.art}`) : null;
      if (cage) holder.add(cage);
      world.root.add(holder);
      if (cage) scanMarks(world, holder); else holder.updateMatrixWorld(true);
      if (H.block) world.obstacles.push({ x, z, r: H.block });     // Wasser um die Eisscholle
      if (H.glass) {   // durchscheinendes Eis: man sieht die Person darin
        holder.getObjectByName(H.glass)?.traverse((o) => {
          if (!o.isMesh) return;
          o.material = o.material.clone();
          o.material.transparent = true; o.material.opacity = 0.55; o.material.depthWrite = false;
          o.renderOrder = 4;
        });
      }
      for (const name of H.show || []) { const o = holder.getObjectByName(name); if (o) o.visible = false; }
      // Gefangene Person
      const parts = buildCharacter({ hat: null, weapon: null, shield: false, model: { npc: r.id } }, npcColors(r.id), {}, { npc: r.id });
      parts.ring.visible = false;
      if (H.at === 'spot_top') {
        const top = holder.getObjectByName('spot_top');
        parts.group.position.copy(top ? top.getWorldPosition(new THREE.Vector3()) : holder.position);
      } else {
        _v.set(...H.at).applyAxisAngle(new THREE.Vector3(0, 1, 0), face).add(holder.position);
        parts.group.position.copy(_v);
      }
      parts.group.rotation.y = face;
      parts.group.visible = !H.hidden;
      world.root.add(parts.group);
      const n = { id: r.id, name: r.name, icon: r.icon, position: parts.group.position, parts, time: Math.random() * 5, fixed: true, rescue: true };
      g.areaNpcs.push(n);
      // Wachen
      const grp = { zone: { mix: r.wachen.mix, level: r.wachen.level }, cfg: { strong: 0.2 },
        x: x + Math.sin(face) * 4.5, z: z + Math.cos(face) * 4.5, count: r.wachen.anzahl };
      g.enemies._spawnGroup(grp);
      const sd = H.spot || 2.2;
      const R = { r, n, holder, H, guards: grp, state: 'caged', holdT: 0, spot: new THREE.Vector3(x + Math.sin(face) * sd, 0, z + Math.cos(face) * sd),
        at: new THREE.Vector3(x, 0, z), hp: H.smash?.hp || 0 };
      R.it = { pos: R.spot, range: SERVICES.rescue.freeRange, npc: n, rescue: R, label: '', action: () => this._blocked(R) };
      this._label(R);
      g.interactables.push(R.it);
      this.list.push(R);
    }
  }

  guardsLeft(R) { return R.guards.alive.filter((e) => !e.dead).length; }
  isCaged(id) { return this.list.some((R) => R.r.id === id && R.state === 'caged'); }

  _label(R) {
    const left = this.guardsLeft(R);
    if (R.H.smash) {   // Eisblock: kein Gedrückthalten, sondern zerschlagen (Feuer wirkt stärker)
      R.it.hold = null;
      R.it.label = left ? `Befreien: ${R.r.name} (erst ${left} Wache${left > 1 ? 'n' : ''} besiegen!)` : `${R.r.befreien.text} (angreifen – Feuer taut schneller!)`;
      return;
    }
    R.it.hold = left ? null : { time: R.r.befreien.dauer, done: () => this._free(R) };
    R.it.label = left ? `Befreien: ${R.r.name} (erst ${left} Wache${left > 1 ? 'n' : ''} besiegen!)` : `${R.r.befreien.text}`;
  }

  _blocked(R) {
    const g = this.game;
    if (R.H.smash && !this.guardsLeft(R)) { g.hud.toast(':el_fire: Schlag auf den Eisblock – mit Feuer schmilzt er am schnellsten!'); return; }
    g.audio.play('nope');
    g.hud.toast(`:swords: Besiege zuerst die Wachen! (${this.guardsLeft(R)} übrig)`);
  }

  /** Treffer der Figur (EnemyManager.hitArea): Eisblöcke zerschlagen oder abtauen */
  hitArea(center, range, def) {
    const g = this.game;
    for (const R of this.list) {
      if (R.state !== 'caged' || !R.H.smash) continue;
      if (Math.hypot(center.x - R.at.x, center.z - R.at.z) > range + 1.1) continue;
      if (this.guardsLeft(R)) {
        if (!R._warned || g.time - R._warned > 3) { R._warned = g.time; g.hud.toast(`:swords: Die Splitterlinge lassen dich nicht ans Eis! (${this.guardsLeft(R)} übrig)`); }
        continue;
      }
      const fire = elementOf(def) === 'fire';
      R.hp -= fire ? R.H.smash.fire : 1;
      const p = R.at.clone(); p.y = g.world.heightAt(p.x, p.z) + 1.2;
      if (fire) g.effects.puff(p, [0xffffff, 0xd8ecff]); else g.effects.impact?.chunks?.(p, 6, 0.9);
      g.frostLife?.puffs?.powder?.(p.x, p.y - 0.6, p.z, 6, 1.2);
      g.audio.play(fire ? 'elFire' : 'matIce', 0.9);
      const ice = R.holder.getObjectByName(R.H.glass);
      if (ice) { const k = Math.max(0.35, R.hp / R.H.smash.hp); ice.scale.set(1, 0.4 + 0.6 * k, 1); }
      if (R.hp <= 0) {
        g.effects.impact?.chunks?.(p, 14, 1.4);
        g.audio.play('shatter');
        this._free(R);
      } else if (!R._hint) { R._hint = true; g.hud.toast(fire ? ':el_fire: Das Eis schmilzt! Weiter so!' : ':ice_block: Knack! Noch ein paar Schläge – Feuer taut schneller.'); }
    }
  }

  /** Jedes Bild im Gebiet */
  update(dt, player) {
    const g = this.game, pp = player.position;
    for (const R of this.list) {
      const d = Math.hypot(pp.x - R.spot.x, pp.z - R.spot.z);
      if (R.state === 'caged') {
        if (d < SERVICES.rescue.foundRange && g.settlement.markFound(R.r.id)) {
          g.hud.showBanner(`${R.r.icon} ${R.r.name}`, 'Jemand ist gefangen!', 2.6);
          g.hud.toast(`${R.r.icon} „${R.r.dialoge.gefunden}“`);
          g.audio.play('questNew');
          g._refreshLabels();
        }
        const had = !!R.it.hold;
        this._label(R);
        if (had !== !!R.it.hold) {
          g._refreshLabels();
          if (R.it.hold && g.settlement.npc[R.r.id].found) g.hud.toast(`:sparkle: Die Wachen sind besiegt! Jetzt befreien: ${R.r.befreien.text} (Taste gedrückt halten)`);
        }
      } else if (R.state === 'leaving') this._walkAway(R, dt);
    }
    for (let i = this.beams.length - 1; i >= 0; i--) {
      const b = this.beams[i];
      b.t += dt;
      const k = b.t / SERVICES.rescue.beamTime;
      b.mesh.material.opacity = Math.sin(Math.min(1, k) * Math.PI) * 0.85;
      b.mesh.scale.set(1 - k * 0.6, 1, 1 - k * 0.6);
      if (k >= 1) { b.mesh.removeFromParent(); b.mesh.geometry.dispose(); b.mesh.material.dispose(); this.beams.splice(i, 1); }
    }
  }

  /** Fortschrittskreis beim Gedrückthalten (0 = aus) */
  setHold(k) {
    if (!this._ring) {
      const el = document.createElement('div');
      el.className = 'hold-ring';
      el.style.cssText = 'position:fixed;left:50%;bottom:23%;width:74px;height:74px;margin-left:-37px;border-radius:50%;'
        + 'pointer-events:none;z-index:30;display:none;box-shadow:0 2px 10px rgba(0,0,0,.35);';
      el.innerHTML = '<div style="position:absolute;inset:9px;border-radius:50%;background:rgba(30,24,18,.85);display:flex;align-items:center;justify-content:center;font-size:28px">:hand:</div>';
      document.body.appendChild(el);
      this._ring = el;
    }
    this._ring.style.display = k > 0 ? 'block' : 'none';
    if (k > 0) this._ring.style.background = `conic-gradient(#ffd45a ${k * 360}deg, rgba(255,255,255,.18) 0)`;
  }

  /** Gedrückthalten fertig → frei! */
  _free(R) {
    const g = this.game, r = R.r, p = g.player;
    R.state = 'freed';
    g.interactables.splice(g.interactables.indexOf(R.it), 1);
    for (const name of R.H.free) { const o = R.holder.getObjectByName(name); if (o) o.visible = false; }
    for (const name of R.H.show || []) { const o = R.holder.getObjectByName(name); if (o) o.visible = true; }
    const n = R.n;
    n.parts.group.visible = true;
    // aus dem Käfig heraus, neben den Weg
    const out = R.spot.clone(); out.y = g.world.heightAt(out.x, out.z);
    if (R.H.at === 'spot_top') g.effects.puff(n.position.clone(), [0xe8d2b0, 0xffffff]);
    n.position.copy(out);
    n.fixed = false;
    g.effects.puff(out.clone().setY(out.y + 1), [0xffe14d, 0xffffff]);
    g.effects.sparkleUp(out, 0xfff3b0);
    g.audio.play('unlock');
    // kleine Belohnung
    const gold = SERVICES.rescue.gold, xp = SERVICES.rescue.xpPerLevel * p.level;
    p.inventory.gold += gold;
    if (p.gainXp(xp) > 0) g._levelUp();
    g.hud.setPlayer(p);
    g.settlement.markRescued(r.id);
    g.quests.onRescue?.(r.id);   // Hauptgeschichte Frostzinnen: „Spuren im Schnee“ (Bergführerin Frieda)
    g._refreshLabels();
    g._showMenu({
      icon: r.icon, title: r.name,
      text: `„${r.dialoge.dank}“<br><small>+${gold} :coin: · Sonnental: ${g.settlement.rescuedCount()} / ${g.settlement.total} Bewohner gerettet</small>`,
      options: [{ label: ':home: Gute Reise nach Sonnental!', action: () => { g.menu.close(); this._leave(R); } }],
    });
  }

  /** Zum nächsten Wegstein gehen und dort im Lichtstrahl verschwinden */
  _leave(R) {
    const g = this.game, n = R.n;
    let best = null, bd = Infinity;
    for (const w of WAYPOINT_LIST) {
      if (w.area !== g.world.areaId) continue;
      const d = Math.hypot(w.x - n.position.x, w.z - n.position.z);
      if (d < bd) { bd = d; best = w; }
    }
    R.target = best ? new THREE.Vector3(best.x + 1.6, 0, best.z + 1.6) : n.position.clone().add(new THREE.Vector3(0, 0, 6));
    R.walkT = 0;
    R.state = 'leaving';
    g._save(false);
  }

  _walkAway(R, dt) {
    const n = R.n, g = this.game;
    R.walkT += dt;
    _v.set(R.target.x - n.position.x, 0, R.target.z - n.position.z);
    const d = _v.length();
    if (d > 0.5 && R.walkT < SERVICES.rescue.walkTime) {
      _v.normalize();
      n.position.addScaledVector(_v, Math.min(d, 2.4 * dt));
      n.position.y = g.world.heightAt(n.position.x, n.position.z);
      n.parts.group.rotation.y = Math.atan2(_v.x, _v.z);
      n.walking = true;
      n.parts.anim?.play('walk'); n.parts.anim?.update(dt);
      return;
    }
    // Lichtstrahl
    n.walking = false;
    const beam = new THREE.Mesh(new THREE.CylinderGeometry(0.9, 0.9, 30, 20, 1, true),
      new THREE.MeshBasicMaterial({ color: 0xfff1b8, transparent: true, opacity: 0, depthWrite: false, blending: THREE.AdditiveBlending, side: THREE.DoubleSide }));
    beam.position.set(n.position.x, n.position.y + 15, n.position.z);
    g.world.root.add(beam);
    this.beams.push({ mesh: beam, t: 0 });
    g.effects.sparkleUp(n.position.clone(), 0xfff3b0);
    g.effects.ring(n.position, 2.5, 0xffe7a0);
    g.audio.play('waypoint');
    n.parts.group.removeFromParent();
    g.areaNpcs.splice(g.areaNpcs.indexOf(n), 1);
    R.state = 'gone';
    g.hud.showBanner(`${R.r.icon} ${R.r.name} zieht nach Sonnental!`, 'Schau bei deiner nächsten Rückkehr ins Dorf vorbei', 3.2);
  }

  /** Karte/Minikarte: gefundene Gefangene mit Symbol, unentdeckte als „?“ (nur große Karte) */
  mapSymbols(areaId, mini) {
    const out = [], st = this.game.settlement, pathX = PATH_X[areaId];
    if (!pathX) return out;
    for (const r of RESCUE_NPCS) {
      if (r.herkunft !== areaId || st.rescued(r.id)) continue;
      const { x, z } = cagePos(r, pathX);
      if (st.npc[r.id].found) out.push({ x, z, icon: r.icon, label: `Gefangen: ${r.name}`, ring: 'rgba(255,214,90,.95)' });
      else if (!mini) out.push({ x, z, icon: ':quest_done:', dim: true, label: 'Hier ruft jemand um Hilfe …' });
    }
    return out;
  }
}
