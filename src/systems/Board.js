import * as THREE from 'three';
import { QUESTS, deutscheFelder } from '../data/quests.js';
import { BOARD, JOB_TEMPLATES, BOUNTIES, bountyById, jobTemplate } from '../data/board.js';
import { AREA_LEVELS } from '../data/areas.js';
import { xpPenalty } from '../data/scaling.js';
import { forestPathX } from '../data/forest.js';
import { glutsandPathX } from '../data/glutsand.js';
import { frostPathX, FROST_CHESTS } from '../data/frostzinnen.js';
import { generateItem } from './Items.js';
import { Stats } from './Stats.js';

const PATH_X = { forest: forestPathX, glutsand: glutsandPathX, frostzinnen: frostPathX };
const AREA_NAME = { forest: 'Funkelwald', glutsand: 'Glutsand-Weiten', frostzinnen: 'Frostzinnen' };
const areaLevel = (id) => { const L = AREA_LEVELS[id]?.enemies || [1, 1]; return Math.round((L[0] + L[1]) / 2); };

/**
 * Auftragstafel + Kopfgelder (Teil E1).
 * Aufträge sind normale Einträge in QUESTS (giver 'board', typ 'auftragstafel' / 'kopfgeld'),
 * damit Tracker, Questlog, Karte und Belohnungsfenster sie wie alle anderen behandeln.
 * Spielstand: quest.board = { seq, jobs: [{ qid, tpl, level }] }
 */
export class Board {
  constructor(game) {
    this.game = game;
    this.bountyEnemies = [];
    this._barOn = false;
  }

  get state() { return (this.game.quest.board ||= { seq: 0, jobs: [] }); }

  // ---------------------------------------------------------------- Aufträge erzeugen
  _jobQuest(tpl, level, qid) {
    const gold = Math.round((BOARD.goldBase + BOARD.goldPerLevel * level) * tpl.gold);
    return {
      id: qid, giver: 'board', typ: 'auftragstafel', area: tpl.gebiet, gebiet: tpl.gebiet, board: true, tpl: tpl.id, level,
      type: tpl.typ, target: { ...tpl.target }, count: tpl.count, thing: tpl.thing,
      title: tpl.title, icon: tpl.icon, goal: tpl.goal,
      where: { area: tpl.gebiet, hint: tpl.hint },
      text: {
        offer: `${tpl.goal} – ${tpl.count} Stück. (${AREA_NAME[tpl.gebiet]}: ${tpl.hint})`,
        active: `Noch nicht fertig: ${tpl.goal}. Tipp: ${tpl.hint}.`,
        done: 'Auftrag erledigt! Die Belohnung liegt hinter dem Zettel.',
      },
      reward: { gold, xp: 0, xpBase: Math.round(BOARD.xpPerLevel * level * tpl.xp),
        item: Math.random() < BOARD.itemChance ? { slots: ['weapon', 'helm', 'body', 'gloves', 'boots'], rarity: 'magic' } : null },
    };
  }

  _bountyQuest(b) {
    const x = PATH_X[b.gebiet](b.at.path) + b.at.dx, z = b.at.path;
    return {
      id: `kg_${b.id}`, giver: 'board', typ: 'kopfgeld', area: b.gebiet, gebiet: b.gebiet, board: true, bounty: b.id, level: b.level,
      type: 'kill', target: { bounty: b.id }, count: 1,
      title: `Kopfgeld: ${b.name}`, icon: b.icon, goal: `Besiege ${b.name}`,
      where: { area: b.gebiet, x, z, hint: AREA_NAME[b.gebiet] },
      text: { offer: b.text, active: `${b.name} wartet noch auf dich – ${AREA_NAME[b.gebiet]}.`, done: `${b.name} ist besiegt! Hier ist das Kopfgeld.` },
      reward: { gold: b.gold, xp: 0, xpBase: Math.round(BOARD.xpPerLevel * b.level * b.xp) },
    };
  }

  _add(q) { if (!QUESTS.some((x) => x.id === q.id)) QUESTS.push(deutscheFelder(q)); return q; }
  _remove(id) {
    const i = QUESTS.findIndex((x) => x.id === id);
    if (i >= 0) QUESTS.splice(i, 1);
    delete this.game.quests.log[id];
  }

  /** Spielstand geladen / neues Spiel: dynamische Aufträge wieder in QUESTS eintragen */
  restore() {
    for (let i = QUESTS.length - 1; i >= 0; i--) if (QUESTS[i].board) QUESTS.splice(i, 1);
    for (const j of this.state.jobs) {
      const tpl = jobTemplate(j.tpl);
      if (tpl) { const q = this._add(this._jobQuest(tpl, j.level, j.qid)); if (j.reward) q.reward = j.reward; }
    }
    for (const b of BOUNTIES) this._add(this._bountyQuest(b));
    this.refill();
  }

  /** Nach jeder Rückkehr ins Dorf: nicht angenommene und erledigte Zettel durch neue ersetzen */
  refresh() {
    const Q = this.game.quests, S = this.state;
    S.jobs = S.jobs.filter((j) => {
      const st = Q.st(j.qid);
      if (st === 'active' || st === 'ready') return true;
      this._remove(j.qid);
      return false;
    });
    // erledigte Kopfgelder kommen wieder (neu ausgeschrieben)
    for (const b of BOUNTIES) if (Q.st(`kg_${b.id}`) === 'done') delete Q.log[`kg_${b.id}`];
    this.refill();
  }

  refill() {
    const g = this.game, S = this.state;
    const open = JOB_TEMPLATES.filter((t) => g.areaOpen(t.gebiet) && !S.jobs.some((j) => j.tpl === t.id) && this._possible(t));
    while (S.jobs.length < BOARD.slots && open.length) {
      const tpl = open.splice(Math.floor(Math.random() * open.length), 1)[0];
      const level = areaLevel(tpl.gebiet), qid = `job_${++S.seq}`;
      const q = this._add(this._jobQuest(tpl, level, qid));
      S.jobs.push({ qid, tpl: tpl.id, level, reward: q.reward });
    }
  }

  /** Auftaue-Auftrag nur, wenn noch genug eingefrorene Truhen übrig sind */
  _possible(t) {
    if (t.typ !== 'thaw') return true;
    const q = this.game.quest, done = new Set([...(q.thawedChests || []), ...(q.openedChests || [])]);
    return FROST_CHESTS.filter((c) => c.frozen && !done.has(c.id)).length >= t.count;
  }

  bounties() { return BOUNTIES.filter((b) => this.game.areaOpen(b.gebiet)); }

  /** XP der Belohnung erst bei der Abgabe ausrechnen (XP-Abzug, wenn die Figur viel stärker ist) */
  prepareReward(q) {
    if (!q.board) return;
    const gap = this.game.player.level - (q.level || 1);
    q.reward.xp = Math.round((q.reward.xpBase || 0) * xpPenalty(gap));
  }

  // ---------------------------------------------------------------- Tafel (Menü)
  open() {
    const g = this.game, Q = g.quests;
    const line = (q) => {
      const st = Q.st(q.id);
      const tag = st === 'ready' ? ':quest_done: abgeben' : st === 'active' ? `:time: ${Q.n(q.id)}/${q.count}` : ':quest: neu';
      const where = AREA_NAME[q.gebiet] || '';
      return { label: `${q.icon} ${q.title} <small>(${where} · ${tag})</small>`,
        disabled: st === 'done',
        action: () => { g._leaveMenu(); g._questDialog('board', q, st === 'ready' ? 'done' : st === 'active' ? 'active' : 'offer'); } };
    };
    const jobs = this.state.jobs.map((j) => QUESTS.find((q) => q.id === j.qid)).filter(Boolean);
    const bounties = this.bounties().map((b) => QUESTS.find((q) => q.id === `kg_${b.id}`)).filter(Boolean);
    g._showMenu({
      icon: ':board:', title: 'Auftragstafel',
      text: 'Zettel von den Leuten aus Sonnental. Nach jedem Ausflug hängen neue an der Tafel!'
        + `<br><small>Bewohner von Sonnental: ${g.settlement.rescuedCount()} / ${g.settlement.total} gerettet</small>`,
      options: [...jobs.map(line), ...bounties.map(line), { label: ':talk: Weggehen', action: () => g.menu.close() }],
    });
  }

  /** Jorin bietet das Wolfs-Kopfgeld auch selbst an */
  bountyOptions(npcId) {
    const g = this.game;
    return this.bounties().filter((b) => b.giver === npcId).map((b) => {
      const q = QUESTS.find((x) => x.id === `kg_${b.id}`), st = g.quests.st(q.id);
      return { label: `${b.icon} Kopfgeld: ${b.name} <small>(${st === 'ready' ? ':quest_done: abgeben' : st === 'active' ? 'läuft' : 'neu'})</small>`,
        action: () => { g._leaveMenu(); g._questDialog('board', q, st === 'ready' ? 'done' : st === 'active' ? 'active' : 'offer'); } };
    });
  }

  // ---------------------------------------------------------------- Kopfgeld-Gegner
  /** Beim Aufbau eines Gebiets: angenommene Kopfgelder dieses Gebiets erscheinen lassen */
  spawn(world, areaId) {
    const g = this.game;
    this.bountyEnemies = [];
    this._bar(null);
    for (const b of BOUNTIES) {
      if (b.gebiet !== areaId || g.quests.st(`kg_${b.id}`) !== 'active') continue;
      const x = PATH_X[areaId](b.at.path) + b.at.dx, z = b.at.path;
      const grp = { zone: { mix: { [b.escort || b.enemy]: 1 }, level: [b.level - 1, b.level - 1] }, cfg: { strong: 0.5 },
        x, z, count: 1 + b.escorts, elite: true, eliteType: b.enemy };   // escort: Begleiter einer anderen Art
      g.enemies._spawnGroup(grp);
      const e = grp.alive[0];
      e.level = b.level;
      e.bounty = b.id;
      e.name = b.name;
      bountyLook(e, b);
      this.bountyEnemies.push({ e, b });
    }
  }

  /** Namensbalken (wie beim Boss), sobald man nah genug ist */
  update() {
    const g = this.game, pp = g.player.position;
    if (g.bossFight?.boss && !g.bossFight.boss.dead) return;
    let show = null;
    for (const { e, b } of this.bountyEnemies) {
      if (e.dead) continue;
      if (Math.hypot(e.position.x - pp.x, e.position.z - pp.z) < 20) show = { e, b };
    }
    this._bar(show ? { name: show.b.name, health: show.e.health, maxHealth: show.e.maxHealth, C: { icon: show.b.icon }, sub: `Kopfgeld · Level ${show.e.level}` } : null);
  }

  _bar(v) {
    if (!v && !this._barOn) return;
    this._barOn = !!v;
    this.game.hud.setBoss(v);
  }

  /** Kopfgeld-Gegner besiegt: sichere Beute, Meldung */
  onKill(e) {
    if (!e.bounty) return;
    const g = this.game, b = bountyById(e.bounty), p = g.player;
    this.bountyEnemies = this.bountyEnemies.filter((x) => x.e !== e);
    this._bar(null);
    for (let i = 0; i < b.loot.count; i++) {
      const it = generateItem({ level: Math.max(e.level, p.level), rarity: i === 0 ? b.loot.rarity : 'magic', classId: p.classId });
      Stats.item('kopfgeld', it.rarity);
      g.loot.dropItem(it, e.position.clone().add(new THREE.Vector3(Math.cos(i * 2.4) * 0.8, 0, Math.sin(i * 2.4) * 0.8)));
    }
    const who = b.giver === 'hedda' ? 'bei Kommandantin Hedda oder an der Auftragstafel' : 'an der Auftragstafel in Sonnental';
    g.hud.showBanner(`${b.icon} ${b.name} besiegt!`, `Hol dir das Kopfgeld ${who}`, 3.2);
    g.audio.play('victory');
    g.effects.puff(e.position.clone().setY(1.2), [0xffd84d, 0xffffff]);
  }
}

/** Kopfgeld-Gegner: mehr Leben, größer, eigene Farbe (auch für die Gegner-Galerie) */
export function bountyLook(e, b) {
  e.maxHealth = Math.round(e.maxHealth * b.hpMult);
  e.health = e.maxHealth;
  e.mesh.scale.multiplyScalar(b.scale);
  const tint = new THREE.Color(b.tint);
  e.mesh.traverse((o) => {
    if (!o.isMesh || !o.material?.color || o.material.transparent || o.material.userData?.isOutline) return;   // Kontur nicht anfassen (Klon verliert den Shader)
    o.material = o.material.clone();
    o.material.color.lerp(tint, b.tintMix ?? 0.35);
  });
}
