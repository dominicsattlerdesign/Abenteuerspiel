import * as THREE from 'three';
import { AREAS } from '../data/areas.js';
import { ENEMIES, TIERS } from '../data/enemies.js';
import { enemyHealthMult, enemyDamageMult } from '../data/scaling.js';
import { BOSS } from '../data/boss.js';
import { SANDBOSS } from '../data/sandboss.js';
import { SandBoss } from '../entities/SandBoss.js';
import { ICEBOSS } from '../data/iceboss.js';
import { IceBoss } from '../entities/IceBoss.js';
import { Models } from '../systems/Models.js';
import { CLASSES, PALETTES } from '../data/classes.js';
import { CLASS_LOOK_DEFAULTS } from '../data/heroes.js';
import { enemyXp } from '../data/progression.js';
import { registerArea } from '../systems/AreaLoader.js';
import { Enemy } from '../entities/Enemy.js';
import { Boss } from '../entities/Boss.js';
import galerie from '../areas/galerie/index.js';
import { BOUNTIES } from '../data/board.js';
import { bountyLook } from '../systems/Board.js';

/**
 * GEGNER-GALERIE (Aufruf: ?galerie, oder F9 im Debug-Modus)
 *
 * Zeigt jeden Gegnertyp in jeder Stufe (Stufe 1, Stufe 2, Elite), Königin Kribbelbein in
 * allen 3 Phasen, Sandtyrann Glutstachel, die Kopfgeld-Gegner der Auftragstafel und die Spinnen-Helfer –
 * immer mit der Spielfigur daneben als Größenvergleich.
 * Drei Ansichten: normale Spielkamera, Nahaufnahme ¾ von vorne, Angriff (mitten in der Bewegung).
 *
 * Steuerung: ←/→ Gegner · ↑/↓ Stufe · Q/E (LB/RB) Ansicht · Esc (B) zurück ins Spiel
 * In der Browser-Konsole: __galerie.show('grummelpilz', 'stufe1', 'nah')
 */
export const ANSICHTEN = ['spiel', 'nah', 'angriff'];
const ANSICHT_NAME = { spiel: 'Spielkamera', nah: 'Nahaufnahme ¾', angriff: 'Angriff' };
const STUFEN = [['stufe1', 'normal', 'Stufe 1'], ['stufe2', 'strong', 'Stufe 2'], ['elite', 'elite', 'Elite']];
const DT = 1 / 30;

/** Alle Einträge: [{ id, gegner, stufe, stufeName, … }] */
function buildEntries() {
  const list = [];
  for (const [id, def] of Object.entries(ENEMIES)) {
    if (def.bountyOnly) continue;   // nur als Kopfgeld (Eintrag unten)
    for (const [stufe, tier, stufeName] of STUFEN) list.push({ id, gegner: id, name: def.name, stufe, tier, stufeName, level: 1 });
  }
  for (let ph = 1; ph <= 3; ph++) {
    list.push({ id: 'kribbelbein', gegner: 'kribbelbein', name: BOSS.name, stufe: `phase${ph}`, stufeName: `Phase ${ph}`, boss: true, phase: ph, level: BOSS.level });
  }
  for (let ph = 1; ph <= 3; ph++) {
    list.push({ id: 'sandtyrann', gegner: 'sandtyrann', name: SANDBOSS.name, stufe: `phase${ph}`, stufeName: `Phase ${ph}`, boss: true, sand: true, phase: ph, level: SANDBOSS.level });
  }
  for (let ph = 1; ph <= 3; ph++) {
    list.push({ id: 'gletscherherz', gegner: 'gletscherherz', name: ICEBOSS.name, stufe: `phase${ph}`, stufeName: `Phase ${ph}`, boss: true, ice: true, phase: ph, level: ICEBOSS.level });
  }
  // Kopfgeld-Gegner der Auftragstafel (benannte, eingefärbte Elite mit mehr Leben)
  for (const b of BOUNTIES) list.push({ id: `kg_${b.id}`, gegner: b.enemy, name: b.name, stufe: 'kopfgeld', tier: 'elite', stufeName: 'Kopfgeld', level: b.level, bounty: b });
  list.push({ id: 'spinnenhelfer', gegner: 'spinnchen', name: 'Spinnen-Helfer', stufe: 'helfer', tier: 'normal', stufeName: 'Helfer (Boss)', level: BOSS.level - 3 });   // wie Boss.js: Boss-Level − 3
  return list;
}

export class Gallery {
  constructor(game) {
    this.game = game;
    this.entries = buildEntries();
    this.ready = Promise.all(['sandtyrann', 'gletscherherz', 'gletscherarena'].map((m) => Models.load(m)));   // Boss-Modelle laden sonst erst mit dem Gebiet
    this.ids = [...new Set(this.entries.map((e) => e.id))];
    this.index = 0;
    this.view = 'spiel';
    this.current = null;     // Enemy oder Boss
    this.clean = /[?&]clean/.test(location.search); // ohne Beschriftung (für Screenshots)
    this.frozen = false;
    this._start();
    window.__galerie = this;
  }

  _start() {
    const g = this.game;
    const area = galerie();
    AREAS.galerie = { ...area.scene, id: 'galerie' };
    registerArea('galerie', area);
    g.state = 'gallery';
    g.hud.root.style.visibility = 'hidden';
    const dc = CLASSES.knight.defaultColors;   // Farb-Nummern wie in der Figurenerstellung
    g.player.setup('knight', { skin: PALETTES.skin[dc.skin], hair: PALETTES.hair[dc.hair], cloth: PALETTES.cloth[dc.cloth],
      ...CLASS_LOOK_DEFAULTS.knight }, 'Maßstab');
    g._buildArea('galerie', { x: 0, z: 0 });
    this.ui = document.createElement('div');
    this.ui.className = 'galerie-ui';
    this.ui.style.cssText = 'position:fixed;left:16px;top:16px;z-index:50;padding:10px 14px;border-radius:10px;'
      + 'background:rgba(40,32,24,.82);color:#f0e6d2;font:14px/1.45 system-ui,sans-serif;max-width:360px;pointer-events:none';
    document.body.appendChild(this.ui);
    this.ui.hidden = this.clean;
    this.show(this.entries[0].id, this.entries[0].stufe, 'spiel');
  }

  /** Einträge mit Werten (für Übersicht und GEGNER.md) */
  list() {
    return this.entries.map((e) => ({ id: e.id, name: e.name, stufe: e.stufe, stufeName: e.stufeName, ...this.stats(e) }));
  }

  /** Leben, Schaden, XP eines Eintrags (Gegnerlevel wie in e.level) */
  stats(e) {
    if (e.boss) {
      const C = e.sand ? SANDBOSS : BOSS;
      const P = C.phases[e.phase - 1], next = C.phases[e.phase];
      const hp = C.health;
      const dmg = Object.entries(C.damage).map(([k, v]) => `${k} ${v[0]}–${v[1]}`).join(', ');
      const all = Object.values(C.damage).flat();
      return { level: C.level, leben: `${Math.round(hp * (next ? P.from - next.from : P.from))} (${Math.round(P.from * 100)}–${Math.round((next?.from || 0) * 100)} % von ${hp})`,
        lebenZahl: hp, schaden: dmg, schadenKurz: `${Math.min(...all)}–${Math.max(...all)}`, xp: enemyXp('boss', C.level, C.level) };
    }
    const def = ENEMIES[e.gegner], T = TIERS[e.tier];
    const hp = Math.round(def.health * enemyHealthMult(e.level) * T.health * (e.bounty?.hpMult || 1));
    const mult = enemyDamageMult(e.level) * T.damage;
    const d = `${Math.round(def.damage[0] * mult)}–${Math.round(def.damage[1] * mult)}`;
    return { level: e.level, leben: String(hp), lebenZahl: hp, schaden: d, schadenKurz: d, xp: enemyXp(e.tier, e.level, e.level) };
  }

  // ---------------------------------------------------------------------------
  /** Gegner `id` in Stufe `stufe` mit Ansicht `view` zeigen (friert ein Standbild ein, wenn freeze) */
  show(id, stufe, view = this.view, freeze = false) {
    const idx = this.entries.findIndex((e) => e.id === id && (!stufe || e.stufe === stufe));
    if (idx < 0) throw new Error(`Unbekannt: ${id} ${stufe}`);
    this.index = idx; this.view = view;
    this._spawn(this.entries[idx]);
    this._pose(view);
    this.frozen = freeze || view === 'angriff';
    this._label();
    return this.entries[idx];
  }

  _clear() {
    if (!this.current) return;
    this.current.dispose();
    this.current = null;
  }

  _spawn(e) {
    this._clear();
    const scene = this.game.scene;
    if (e.boss) {
      const b = e.sand ? new SandBoss(scene, new THREE.Vector3(0, 0, 3), SANDBOSS.level)
        : e.ice ? new IceBoss(scene, new THREE.Vector3(0, 0, 0), ICEBOSS.level, { shortIntro: true, fx: this.game.effects })
        : new Boss(scene, new THREE.Vector3(0, 0, 0), BOSS.level);
      if (e.ice) { b.position.set(0, 0, 0); b.mesh.visible = true; b.untargetable = false; }
      b.phase = e.phase; b.state = 'move'; b.invulnerable = 0; b.jumpY = 0;
      if (e.sand) { b.position.set(0, 0, 0); b.mesh.visible = true; b.untargetable = false; b.rig?.plantAll(); }
      b.thread.visible = false;
      this.current = b;
    } else {
      this.current = new Enemy(scene, ENEMIES[e.gegner], 0, 0, { tier: e.tier, level: e.level });
      if (e.bounty) { bountyLook(this.current, e.bounty); this.current.scale *= e.bounty.scale; this.current.radius *= e.bounty.scale; }
      this.current.hidden = false;   // Schattenwolf: nicht in der Pfütze verstecken
      // Wüste: Schlange aufgetaucht, Kaktus wach (Gesicht zu sehen), nichts eingegraben
      Object.assign(this.current, this.current.ai ? { sink: 0, camo: 0, awake: true, untargetable: false } : {});
    }
    this.entry = e;
  }

  /** Größe des Gegners (Höhe, Radius) */
  _size() {
    const c = this.current;
    if (c.isBoss) return c.C?.id === 'sandtyrann' ? { h: 5.2, r: 4.2 } : c.C?.id === 'gletscherherz' ? { h: 10.5, r: 4.5 } : { h: 4.2, r: c.radius };
    return { h: (c.top || 1) * c.scale, r: c.radius };
  }

  _placePlayer(x, z, facing) {
    const p = this.game.player;
    p.position.set(x, 0, z); p.facing = facing;
    p.mesh.position.copy(p.position); p.mesh.rotation.y = facing;
    p.parts.anim?.play('idle');
  }

  _place(x, z, facing) {
    const c = this.current;
    c.position.set(x, 0, z); c.facing = facing;
    c.mesh.position.set(x, c.jumpY || 0, z); c.mesh.rotation.y = facing;
  }

  /** Stellung und Kamera für eine Ansicht */
  _pose(view) {
    const c = this.current, { h, r } = this._size();
    const g = this.game, cam = g.rig.camera;
    const gap = r + 1.1;
    if (view !== 'angriff') {
      this._placePlayer(-0.6, 0, 0.45);
      this._place(-0.6 + gap + 0.4, -0.2, -0.35);
      this._idleFrames(24);
    }
    const mid = new THREE.Vector3((g.player.position.x + c.position.x) / 2, 0, (g.player.position.z + c.position.z) / 2);
    if (view === 'spiel' || view === 'angriff') {
      if (view === 'angriff') this._attackPose();
      mid.set((g.player.position.x + c.position.x) / 2, 0, (g.player.position.z + c.position.z) / 2);
      // Spiel: echte Spielkamera (Bosskampf etwas weiter weg); Angriff: etwas näher, damit die Bewegung gut lesbar ist
      g.rig.zoom = g.rig.zoomTarget = (c.C?.id === 'gletscherherz' ? 2.1 : c.isBoss ? 1.3 : 1) * (view === 'angriff' ? 0.72 : 1);
      g.rig.snapTo(mid);
    } else {
      // Nahaufnahme ¾ von vorne: Kamera vorne-rechts vom Gegner, leicht erhöht
      const f = c.facing + 0.75;
      const dist = Math.max(2.4, h * 1.9 + r * 0.8);
      const look = new THREE.Vector3(c.position.x, h * 0.5, c.position.z);
      cam.position.set(look.x + Math.sin(f) * dist, h * 0.5 + dist * 0.42, look.z + Math.cos(f) * dist);
      cam.lookAt(look.x, h * 0.42, look.z);
    }
    if (c.hpBar) c.hpBar.visible = c.tierId === 'elite' && view !== 'nah';
    if (c.hpBar?.visible) c.hpBar.quaternion.copy(c.mesh.quaternion).invert().multiply(cam.quaternion);
    g.world.followTarget(c.position);
  }

  /** Ruhige Stand-Animation einschwingen lassen */
  _idleFrames(n) {
    const c = this.current;
    for (let i = 0; i < n; i++) {
      if (c.isBoss) c._animate(DT, false); else c._animate(DT, 0);
      this.game.player.parts.anim?.update(DT);
    }
  }

  /** Mitten im Angriff: typischer Angriff je Verhalten, Ankündigung am Boden sichtbar */
  _attackPose() {
    const c = this.current, p = this.game.player, world = this.game.world;
    this._placePlayer(0, 0, Math.PI / 2);
    p.parts.anim?.play('idle');
    if (c.isBoss) {
      const sand = c.C?.id === 'sandtyrann';
      const ice = c.C?.id === 'gletscherherz';
      const atk = (ice ? ['slam', 'breath', 'double'] : sand ? ['sweep', 'sting', 'rain'] : ['sweep', 'web', 'rain'])[c.phase - 1];
      const x = { sweep: sand ? 5.2 : 4.4, web: 7.5, rain: 6.5, sting: 6.5, slam: 6, breath: 8, double: 5.5 }[atk];
      this._place(x, -0.5, -Math.PI / 2);
      c.center.set(x * 0.5, 0, 0);
      for (let i = 0; i < 40 && c.attack !== atk; i++) { c.attack = null; c._chooseAttack(p, x); }
      c.facing = -Math.PI / 2;
      const steps = Math.round((c.windupTime * 0.8) / DT);
      for (let i = 0; i < steps; i++) { c.stateTimer -= DT; c._animateTele(); c._windupPose?.(); c._animate(DT, false); }
      c.mesh.position.set(c.position.x, 0, c.position.z); c.mesh.rotation.y = c.facing;
      return;
    }
    const d = c.def;
    const toward = (dist) => { this._place(dist, 0, -Math.PI / 2); return new THREE.Vector3(-dist, 0, 0); };
    if (c.ai) {
      // Wüstengegner: Ankündigung zu 85 % (Zielkreis, Schatten, Warnstreifen sichtbar)
      const dist = c.ai.pose(c, new THREE.Vector3(0, 0, 0));
      this._place(dist, 0, -Math.PI / 2);
      const steps = Math.round((c.windupT * 0.85) / DT);
      for (let i = 0; i < steps; i++) { c.stateTimer -= DT; c._animate(DT, 0); }
      c.mesh.position.set(c.position.x, c.flyY || 0, c.position.z);
      c.mesh.rotation.y = c.facing;
      return;
    }
    if (d.ai === 'melee' || d.ai === 'ranged') {
      const dist = d.ai === 'melee' ? Math.max(1.2, d.attackRange * 0.9 + (c.radius - d.radius)) : 6.2;
      c._startWindup(p, toward(dist));
      const steps = Math.round((d.windup * 0.85) / DT);
      for (let i = 0; i < steps; i++) { c.stateTimer -= DT; c._animate(DT, 0); }
    } else {
      // Rollen / Springen: Ankündigung ganz durchlaufen, dann mitten in die Bewegung
      const dist = d.ai === 'charge' ? 6 : 4.8;
      c._startWindup(p, toward(dist));
      const steps = Math.round(d.windup / DT);
      for (let i = 0; i < steps; i++) { c.stateTimer -= DT; c._animate(DT, 0); }
      c._releaseAttack(dist, 0, new THREE.Vector3(-dist, 0, 0));
      const t = d.ai === 'charge' ? d.charge.time * 0.25 : d.leap.time * 0.5;
      for (let i = 0; i < Math.round(t / DT); i++) {
        c.stateTimer -= DT;
        if (d.ai === 'charge') c.position.addScaledVector(c.lockDir, d.charge.speed * DT);
        else c._updateAction(0, { position: new THREE.Vector3(99, 0, 99) }, world);
        c._animate(DT, 0);
      }
    }
    c.mesh.position.set(c.position.x, d.ai === 'leap' || d.ai === 'prowl' ? c.jumpY : 0, c.position.z);
    c.mesh.rotation.y = c.facing;
  }

  _label() {
    const e = this.entry, s = this.stats(e);
    this.ui.innerHTML = `<b style="font-size:17px">${e.name}</b> · ${e.stufeName}<br>
      Ansicht: ${ANSICHT_NAME[this.view]}<br>
      :heart: ${s.leben} · :swords: ${s.schaden} · :sparkle: ${s.xp} XP<br>
      <span style="opacity:.7">←/→ Gegner · ↑/↓ Stufe · Q/E Ansicht · Esc zurück</span>`;
  }

  // ---------------------------------------------------------------------------
  update(dt) {
    const I = this.game.input, g = this.game;
    const e = this.entry;
    if (I.pressed('left') || I.pressed('right')) {
      const k = this.ids.indexOf(e.id) + (I.pressed('right') ? 1 : -1);
      const id = this.ids[(k + this.ids.length) % this.ids.length];
      this.show(id, null, this.view);
    } else if (I.pressed('up') || I.pressed('down')) {
      const same = this.entries.filter((x) => x.id === e.id);
      const k = same.indexOf(e) + (I.pressed('down') ? 1 : -1);
      this.show(e.id, same[(k + same.length) % same.length].stufe, this.view);
    } else if (I.pressed('tabL') || I.pressed('tabR')) {
      const k = ANSICHTEN.indexOf(this.view) + (I.pressed('tabR') ? 1 : -1);
      this.show(e.id, e.stufe, ANSICHTEN[(k + 3) % 3]);
    } else if (I.pressed('back')) {
      location.search = location.search.replace(/[?&]galerie/, '').replace(/^&/, '?');
      return;
    }
    if (this.frozen) return;
    // Ansichten „Spiel“ und „Nah“: Gegner atmet/wackelt in der Stand-Animation
    const c = this.current;
    if (c.isBoss) c._animate(dt, false); else c._animate(dt, 0);
    c.mesh.position.set(c.position.x, 0, c.position.z);
    g.player.parts.anim?.update(dt);
  }
}
