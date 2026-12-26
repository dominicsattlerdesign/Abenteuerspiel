import { placeQuarterDecor } from './QuarterDecor.js';
import * as THREE from 'three';
import { Models, mergeStatic } from './Models.js';
import { addOutline, toon, cellKey } from './Materials.js';
import { placeModel, scanMarks } from './VillageBuilder.js';
import { buildCharacter } from '../entities/PlayerModel.js';
import { RESCUE_NPCS, rescueById, npcColors } from '../data/npcs.js';
import { PLOTS, plotOfNpc, plotBuildingDef, JOB_BOARD, QUARTERS, BERG_DECOR } from '../data/village.js';
import { PALETTE as P } from '../data/palette.js';

const ROT = { s: 0, e: Math.PI / 2, w: -Math.PI / 2 };
const _v = new THREE.Vector3();

/**
 * Neue Bewohner von Sonnental (Teil E3/E4):
 *  - merkt sich je geretteter Person: gefunden, gerettet, Baustufe ('leer' → 'geruest' → 'fertig')
 *  - baut im Dorf Zäune, Schilder, Gerüste und fertige Häuser auf die Bauplätze (src/data/village.js)
 *  - lässt fertige Bewohner einen kleinen Tagesablauf laufen (vor dem Haus arbeiten, zum Dorfplatz gehen)
 *  - Einweihung (Musik + Funken), wenn ein Haus fertig wird
 * Spielstand: save.settlement = { npc: { id: { found, rescued, stage } } }
 */
export class Settlement {
  constructor(game) {
    this.game = game;
    this.reset();
  }

  reset() {
    this.npc = {};
    for (const r of RESCUE_NPCS) this.npc[r.id] = { found: false, rescued: false, stage: 'leer' };
    this.events = [];      // Baufortschritt seit der letzten Ankunft im Dorf (für Meldungen/Einweihung)
    this.people = [];      // Bewohner im Dorf (Tagesablauf)
    this.party = null;     // laufende Einweihung
  }

  toSave() { return { npc: JSON.parse(JSON.stringify(this.npc)) }; }
  fromSave(d) {
    this.reset();
    for (const [id, v] of Object.entries(d?.npc || {})) if (this.npc[id]) Object.assign(this.npc[id], v);
  }

  stage(id) { return this.npc[id]?.stage || 'leer'; }
  rescued(id) { return !!this.npc[id]?.rescued; }
  rescuedCount() { return RESCUE_NPCS.filter((r) => this.npc[r.id].rescued).length; }
  get total() { return RESCUE_NPCS.length; }
  /** Noch nicht gerettete Leute in einem Gebiet; unentdeckt = noch nicht gefunden */
  openIn(area) {
    const list = RESCUE_NPCS.filter((r) => r.herkunft === area && !this.npc[r.id].rescued);
    return { left: list.length, unknown: list.filter((r) => !this.npc[r.id].found).length };
  }

  markFound(id) { if (this.npc[id] && !this.npc[id].found) { this.npc[id].found = true; return true; } return false; }
  markRescued(id) { const s = this.npc[id]; if (s) { s.found = true; s.rescued = true; } }

  /** Rückkehr ins Dorf (aus einem Gebiet): jede gerettete Person kommt eine Baustufe weiter */
  advanceOnReturn() {
    this.events = [];
    for (const r of RESCUE_NPCS) {
      const s = this.npc[r.id];
      if (!s.rescued) continue;
      if (s.stage === 'geruest') { s.stage = 'fertig'; this.events.push({ id: r.id, stage: 'fertig' }); }
      else if (s.stage === 'leer') { s.stage = 'geruest'; this.events.push({ id: r.id, stage: 'geruest' }); }
    }
    return this.events;
  }

  // =========================================================================
  //  Im Dorf aufbauen
  // =========================================================================
  /**
   * Bauplätze, Gerüste, Häuser und Bewohner ins Dorf stellen.
   * @param village Rückgabe von buildVillage (npcs, buildings werden ergänzt)
   */
  build(world, village) {
    this.world = world;
    this.people = [];
    this.houses = {};
    const temp = new THREE.Group();
    world.root.add(temp);
    for (const plot of PLOTS) {
      const id = plot.npc, st = id ? this.stage(id) : 'leer';
      if (st === 'fertig' && plot.house) this._house(world, village, plot);
      else {
        this._fence(temp, plot);
        if (st === 'geruest' && plot.house) this._part(world, temp, `scaffold_${plot.house.id}`, plot.x, plot.z - (plot.house.door === 's' ? 0.6 : 0), ROT[plot.house.door], true);
      }
      if (id && st !== 'leer') this._resident(world, village, plot, st);
    }
    this._quarterDecor(world, temp);
    this.quarterTrees = placeQuarterDecor(world, temp);   // Deko je Viertel (viertel.glb)
    // Auftragstafel am Dorfplatz
    const jb = this._part(world, temp, 'job_board', JOB_BOARD.x, JOB_BOARD.z, JOB_BOARD.rot, true);
    if (!jb) this._fallbackBoard(world, temp);
    world.obstacles.push({ x: JOB_BOARD.x, z: JOB_BOARD.z, r: 1.0 });
    this._merge(world, temp);
  }

  /** Teil aus settlement.glb aufstellen (in die Sammelgruppe → wird zusammengefügt) */
  _part(world, group, name, x, z, rot, collide = false) {
    // Teile aus settlement.glb, Bergviertel-Teile aus bergviertel.glb (blender/build_bergviertel.py)
    const file = /^(bv_|scaffold_(berghuette|kristall|fischer))/.test(name) ? 'bergviertel' : 'settlement';
    if (!Models.has(file)) return null;
    const obj = Models.part(file, name);
    if (!obj) return null;
    const holder = new THREE.Group();
    holder.add(obj);
    holder.position.set(x, world.heightAt(x, z), z);
    holder.rotation.y = rot;
    group.add(holder);
    if (collide) scanMarks(world, holder);
    else holder.updateMatrixWorld(true);
    return holder;
  }

  /** Zaun mit Lücke an der Wegseite + Schild „Bauplatz“ */
  _fence(group, plot) {
    const w = this.world;
    const gate = plot.house?.door || (plot.z < 0 ? 's' : 'n');
    const hw = plot.w / 2, hd = plot.d / 2;
    const sides = [
      { side: 's', ax: -hw, az: hd, bx: hw, bz: hd },
      { side: 'n', ax: -hw, az: -hd, bx: hw, bz: -hd },
      { side: 'w', ax: -hw, az: -hd, bx: -hw, bz: hd },
      { side: 'e', ax: hw, az: -hd, bx: hw, bz: hd },
    ];
    const hasFence = Models.has('props');
    for (const s of sides) {
      const len = Math.hypot(s.bx - s.ax, s.bz - s.az), n = Math.max(1, Math.round(len / 2));
      const rot = s.side === 's' || s.side === 'n' ? 0 : Math.PI / 2;
      for (let i = 0; i < n; i++) {
        const k = (i + 0.5) / n;
        const x = plot.x + s.ax + (s.bx - s.ax) * k, z = plot.z + s.az + (s.bz - s.az) * k;
        // Tor: zwei Zaunstücke in der Mitte der Wegseite frei lassen
        if (s.side === gate && Math.abs(k - 0.5) < 1.1 / n) continue;
        if (hasFence) {
          const obj = Models.part('props', 'fence');
          const h = new THREE.Group(); h.add(obj);
          h.position.set(x, w.heightAt(x, z), z); h.rotation.y = rot; h.scale.x = len / n / 2;
          group.add(h);
        }
      }
      // Kollision entlang des Zauns (Tor frei)
      for (let i = 0; i <= len; i += 1.2) {
        const k = i / len;
        if (s.side === gate && Math.abs(k - 0.5) < 1.1 / n + 0.02) continue;
        w.obstacles.push({ x: plot.x + s.ax + (s.bx - s.ax) * k, z: plot.z + s.az + (s.bz - s.az) * k, r: 0.35 });
      }
    }
    // Schild „Bauplatz“ am Tor, etwas seitlich
    const gp = { s: [hw * 0.55, hd + 0.9], n: [hw * 0.55, -hd - 0.9], w: [-hw - 0.9, hd * 0.55], e: [hw + 0.9, hd * 0.55] }[gate];
    const sign = this._part(w, group, 'plot_sign', plot.x + gp[0], plot.z + gp[1], gate === 'n' ? Math.PI : gate === 'w' ? -0.5 : gate === 'e' ? 0.5 : 0, true);
    if (!sign) w.obstacles.push({ x: plot.x + gp[0], z: plot.z + gp[1], r: 0.5 });
  }

  /** Fertiges Haus: wie die Dorfhäuser (Tür, Innenraum, Karte) */
  _house(world, village, plot) {
    const def = plotBuildingDef(plot);
    const m = placeModel(world, def.model, def.x, def.z, ROT[def.door]);
    let object;
    if (m) object = m.object;
    else {
      // Platzhalter, falls die Blender-Datei fehlt
      object = new THREE.Mesh(new THREE.BoxGeometry(def.w, 3, def.d), toon(P.plaster));
      object.position.set(def.x, 1.5, def.z);
      world.root.add(object);
      world.obstacles.push({ x: def.x, z: def.z, r: Math.min(def.w, def.d) / 2 });
    }
    const b = { def, object, marks: m ? m.marks : {}, mats: m ? m.mats : [], plot };
    village.buildings.push(b);
    this.houses[plot.npc] = b;
  }

  /** Bewohner vor dem Gerüst bzw. vor dem fertigen Haus */
  _resident(world, village, plot, st) {
    const r = rescueById(plot.npc);
    const parts = buildCharacter({ hat: null, weapon: null, shield: false, model: { npc: r.id } }, npcColors(r.id), {}, { npc: r.id });
    parts.ring.visible = false;
    const sx = plot.x + plot.stand.dx, sz = plot.z + plot.stand.dz;
    parts.group.position.set(sx, 0, sz);
    parts.group.rotation.y = 0.3;
    world.root.add(parts.group);
    const n = { id: r.id, name: r.name, icon: r.icon, position: parts.group.position, parts, time: Math.random() * 5,
      settler: true, stage: st };
    village.npcs.push(n);
    if (st === 'fertig' && plot.route) {
      // Tagesablauf: vor dem Haus arbeiten → zum Dorfplatz → zurück
      const stand = { x: sx, z: sz };
      const pts = [stand, ...plot.route.map(([x, z]) => ({ x, z }))];
      n.routine = { pts, i: 0, dir: 1, wait: 18 + Math.random() * 20, phase: 'work' };
    } else world.obstacles.push({ x: sx, z: sz, r: 0.6 });
    this.people.push(n);
  }

  /** Viertel-Deko: Lehmmauern und Kakteen im Wüstenviertel, Farn und Pilze im Waldviertel */
  _quarterDecor(world, group) {
    const q = QUARTERS.find((x) => x.id === 'wuestenviertel');
    const [x0, z0, x1] = q.rect;
    for (let x = x0 + 2; x < x1 - 1; x += 3.1) {
      if (Math.abs(x - 60) < 2.5 || Math.abs(x - 41) < 2) continue;   // Wege nach Norden frei
      this._part(world, group, 'clay_wall', x, z0 + 0.6, 0, true);
    }
    for (const [x, z] of [[33.5, 5], [35.5, 8], [33.5, 10.5], [37.6, 4], [62.5, 6], [63, 9]]) this._part(world, group, 'cactus_pot', x, z, x * 1.3, true);
    // Bergviertel: Platz mit Feuerschale, Brennholz, Teich mit Steg, Schild, Trockenmauern
    this.bergFires = [];
    for (const d of BERG_DECOR.parts) {
      const h = this._part(world, group, d.part, d.x, d.z, d.rot, true);
      if (h && d.part === 'bv_feuerschale') {
        const f = h.getObjectByName('fx_fire');
        if (f) this.bergFires.push(f.getWorldPosition(new THREE.Vector3()));
      }
    }
    for (const [x, z] of BERG_DECOR.walls) this._part(world, group, 'bv_mauer', x, z, Math.atan2(z - BERG_DECOR.plaza.z, x - BERG_DECOR.plaza.x) + Math.PI / 2, true);
    // Teich: ein großes rundes Hindernis (der Steg ragt nur bis an den Rand)
    const pd = BERG_DECOR.pond;
    world.obstacles.push({ x: pd.x, z: pd.z, r: pd.r - 0.4 });
  }

  _fallbackBoard(world, group) {
    const g = new THREE.Group();
    const post = new THREE.Mesh(new THREE.BoxGeometry(2.2, 1.4, 0.12), toon(P.wood));
    post.position.y = 1.45;
    g.add(post);
    for (let i = 0; i < 3; i++) {
      const note = new THREE.Mesh(new THREE.BoxGeometry(0.4, 0.5, 0.03), toon(P.cream));
      note.position.set(-0.7 + i * 0.7, 1.45, -0.08);
      g.add(note);
    }
    g.position.set(JOB_BOARD.x, 0, JOB_BOARD.z);
    g.rotation.y = JOB_BOARD.rot;
    group.add(g);
  }

  /**
   * Alle Kleinteile nach Material zusammenfügen (wenige Draw-Calls) – je Feld (DECOR_CELL m): Über das ganze Dorf
   * zusammengefügt waren das ~60 000 Dreiecke + Kontur, die jedes Bild komplett gezeichnet wurden, auch wenn man nur
   * einen kleinen Teil sieht. Je Feld fallen unsichtbare Felder beim Zeichnen weg.
   */
  _merge(world, temp) {
    temp.updateMatrixWorld(true);
    const cells = new Map(), box = new THREE.Box3(), c = new THREE.Vector3();
    for (const o of [...temp.children]) {
      box.setFromObject(o);
      if (box.isEmpty()) continue;
      const k = cellKey(box.getCenter(c));
      if (!cells.has(k)) { const g = new THREE.Group(); g.name = 'decorCell'; temp.add(g); cells.set(k, g); }
      cells.get(k).add(o);   // Feldgruppe liegt im Ursprung: Lage im Dorf bleibt gleich
    }
    for (const g of cells.values()) {
      g.updateMatrixWorld(true);
      mergeStatic(g);
      addOutline(g, { width: 0.03 });
    }
  }

  // =========================================================================
  //  Jedes Bild (im Dorf)
  // =========================================================================
  update(dt, player) {
    const pp = player.position;
    for (const n of this.people) {
      const R = n.routine;
      if (!R) continue;
      const near = Math.hypot(pp.x - n.position.x, pp.z - n.position.z) < 3.2;
      n.walking = false;
      if (near) continue;          // stehen bleiben, damit man sprechen kann (dreht sich wie alle zur Figur)
      if (R.wait > 0) { R.wait -= dt; continue; }
      const next = R.pts[R.i + R.dir];
      if (!next) {   // Ende erreicht: umdrehen, eine Weile bleiben
        R.dir = -R.dir;
        R.phase = R.i === 0 ? 'work' : 'plaza';
        R.wait = R.phase === 'work' ? 30 + Math.random() * 25 : 12 + Math.random() * 10;
        continue;
      }
      _v.set(next.x - n.position.x, 0, next.z - n.position.z);
      const d = _v.length();
      if (d < 0.2) { R.i += R.dir; continue; }
      _v.normalize();
      n.position.addScaledVector(_v, Math.min(d, 1.35 * dt));
      n.parts.group.rotation.y = Math.atan2(_v.x, _v.z);
      n.walking = true;
      const anim = n.parts.anim;
      if (anim) { anim.play('walk'); anim.update(dt); }
    }
    this._updateParty(dt);
  }

  // =========================================================================
  //  Einweihung
  // =========================================================================
  /** Nach der Ankunft: Meldungen und Einweihungsfest für fertige Häuser */
  celebrate() {
    const g = this.game, ev = this.events;
    this.events = [];
    if (!ev.length) return;
    const built = ev.filter((e) => e.stage === 'geruest'), done = ev.filter((e) => e.stage === 'fertig');
    let delay = 2.6;
    if (built.length > 2) {   // viele Baustellen auf einmal: ein gemeinsames Banner
      setTimeout(() => g.hud.showBanner(`:build: ${built.length} Baustellen in Sonnental!`, built.map((e) => rescueById(e.id).name).join(', '), 3.4), delay * 1000);
      delay += 3.6;
    } else for (const e of built) {
      const r = rescueById(e.id), plot = plotOfNpc(e.id);
      setTimeout(() => g.hud.showBanner(`:build: ${r.name} baut!`, `${plot.house.name} im ${QUARTERS.find((q) => q.id === plot.quarter).name}`, 3), delay * 1000);
      delay += 3.2;
    }
    if (done.length) {
      setTimeout(() => this.startParty(done.map((e) => e.id)), delay * 1000);
    }
  }

  startParty(ids) {
    const g = this.game;
    const r = rescueById(ids[0]), plot = plotOfNpc(ids[0]);
    this.party = { ids, t: 0, at: new THREE.Vector3(plot.x, 0, plot.z) };
    g.hud.showBanner(ids.length > 1 ? `:celebrate: Einweihung: ${ids.length} neue Häuser!` : `:celebrate: Einweihung: ${plot.house.name}!`,
      ids.length > 1 ? `${ids.map((id) => rescueById(id).name).join(', ')} feiern ihre neuen Häuser` : `${r.name} wohnt jetzt in Sonnental`, 4);
    g.audio.play('fanfare');
    g.music.sting?.('victory');
  }

  _updateParty(dt) {
    const p = this.party, g = this.game;
    if (!p) return;
    p.t += dt;
    p.next = (p.next ?? 0) - dt;
    if (p.next <= 0 && p.t < 5) {
      p.next = 0.35;
      for (const id of p.ids) {
        const plot = plotOfNpc(id);
        const at = new THREE.Vector3(plot.x + (Math.random() - 0.5) * plot.w * 0.6, 4 + Math.random() * 2.5, plot.z + (Math.random() - 0.5) * plot.d * 0.6);
        const cols = [[0xffd84d, 0xff9a2a], [0x7dff8a, 0xffffff], [0x6fc8ff, 0xffe14d], [0xff6fa8, 0xffd84d]][Math.floor(Math.random() * 4)];
        g.effects.puff(at, cols);
        g.effects.sparkleUp?.(new THREE.Vector3(plot.x, 0.5, plot.z + plot.d / 2), cols[0]);
      }
      g.audio.play('firework');
    }
    for (const id of p.ids) {
      const n = this.people.find((q) => q.id === id);
      if (n?.parts.anim && p.t < 4.5) { n.waveT = 0.5; }
    }
    if (p.t > 5.5) {
      for (const id of p.ids) g.hud.toast(`${rescueById(id).icon} ${rescueById(id).name}: Dienste im Dorf freigeschaltet!`);
      this.party = null;
    }
  }

  /** Kartensymbole im Dorf: Häuser/Dienste der Bewohner, Gerüste, freie Bauplätze, Auftragstafel */
  mapSymbols(mini) {
    const out = [{ x: JOB_BOARD.x, z: JOB_BOARD.z, icon: ':board:', label: 'Auftragstafel' }];
    for (const plot of PLOTS) {
      const st = plot.npc ? this.stage(plot.npc) : 'leer';
      if (st === 'fertig') {
        const r = rescueById(plot.npc);
        out.push({ x: plot.x, z: plot.z, icon: r.icon, label: `${plot.house.name} (${r.name})`, ring: 'rgba(255,214,90,.9)' });
      } else if (st === 'geruest') out.push({ x: plot.x, z: plot.z, icon: ':build:', label: `Baustelle: ${plot.house.name}` });
      else if (!mini) out.push({ x: plot.x, z: plot.z, icon: ':build:', dim: true, label: 'Bauplatz' });
    }
    return out;
  }
}
