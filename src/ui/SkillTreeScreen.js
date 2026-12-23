import { FocusNav } from './FocusNav.js';
import { attachGestures } from './Gestures.js';
import { UiScale } from '../systems/UiScale.js';
import { AREAS, NODE_STAT_TEXT, TREE_RULES, TREE_RADIUS, INNER_RADIUS, pathTo, recommendedPath } from '../data/skilltree.js';

/**
 * Filter-Knöpfe: heben passende Knoten hervor, der Rest wird blass.
 * keys = Werte-Schlüssel (Anfang genügt), skills = Fähigkeiten/Verbesserungen/Startknoten
 */
export const TREE_FILTERS = [
  { id: 'all', name: 'Alle', icon: ':tree:' },
  { id: 'skills', name: 'Fähigkeiten', icon: ':sparkle:', skills: true },
  { id: 'life', name: 'Leben & Schutz', icon: ':heart:', keys: ['health', 'armor', 'block', 'healthRegen'] },
  { id: 'attack', name: 'Angriff', icon: ':impact:', keys: ['damage', 'crit', 'attackSpeed', 'dualSpeed', 'arrowChance'] },
  { id: 'mana', name: 'Mana & Tempo', icon: ':mana:', keys: ['mana', 'manaRegen', 'moveSpeed', 'dodgeRecharge'] },
  { id: 'fire', name: 'Feuer', icon: ':el_fire:', keys: ['fire'] },
  { id: 'frost', name: 'Frost', icon: ':st_frozen:', keys: ['frost'] },
  { id: 'lightning', name: 'Blitz', icon: ':el_lightning:', keys: ['lightning'] },
  { id: 'nature', name: 'Natur', icon: ':el_nature:', keys: ['nature'] },
];
const matchesFilter = (n, f) => {
  if (!f || f.id === 'all') return true;
  if (f.skills) return !!(n.unlock || n.upgrade);
  return Object.keys(n.stats || {}).some((k) => f.keys.some((p) => k.startsWith(p)));
};
import { FAMILIARITY, WEAPON_FAMILIES } from '../data/combat.js';
import { meetsNeeds, needsText } from '../systems/Loadout.js';
import { skillDef } from '../entities/Player.js';
import { CLASSES } from '../data/classes.js';

const SLOT_NAMES = ['skill1', 'skill2', 'skill3'];
const UNIT = 52;                         // Pixel pro Baum-Einheit bei Zoom 1
const SIZE = { small: 30, medium: 46, large: 58, master: 62 };
const ZOOM = { min: 0.3, max: 1.6, step: 1.18 };

/** Reiter oben in den Menüs (Inventar | Fertigkeiten), umschaltbar mit LB/RB */
export function tabsHtml(hud, active) {
  // Im Baum zoomen LB/RB – dort wechselt Select zum Inventar
  const [l, r] = active === 'skills' ? ['inventory', 'inventory'] : ['tabL', 'tabR'];
  return `<div class="menu-tabs">${hud.btn(l)}
    <span class="tab ${active === 'inventory' ? 'active' : ''}" data-tab="inventory">:backpack: Inventar</span>
    <span class="tab ${active === 'skills' ? 'active' : ''}" data-tab="skills">:tree: Fertigkeiten</span>${hud.btn(r)}</div>`;
}

/**
 * Großer gemeinsamer Fertigkeitsbaum (Daten: src/data/skilltree.js).
 *
 * Steuerung (Controller):
 *   linker Stick / Steuerkreuz  von Knoten zu Knoten springen
 *   rechter Stick               Ansicht verschieben
 *   LB / RB                     herauszoomen / hineinzoomen
 *   A                           lernen (auch einen ganzen Weg, wenn genug Punkte da sind) · gelernte Fähigkeit auf Taste legen
 *   X                           empfohlenen Weg zeigen/ausblenden
 *   RT                          Filter weiterschalten (Alle, Fähigkeiten, Leben, Angriff, Mana, Feuer, Frost, Blitz, Natur)
 *   Y                           zurück zum Startknoten
 *   Select                      zum Inventar · B: schließen
 * Maus/Tastatur: ziehen = verschieben, Mausrad = Zoom, Pfeile/WASD = Knoten, 1 = Empfehlung, 2 = Start, Q/E = Zoom, F = Filter.
 */
export class SkillTreeScreen {
  constructor(root, input, hud, { onChange, onClose, onTab, sound, gold }) {
    this.input = input; this.hud = hud;
    this.onChange = onChange; this.onClose = onClose; this.onTab = onTab; this.sound = sound;
    this.nav = new FocusNav(input);          // nur für das kleine Menü (Taste wählen)
    this.nav.onBack = () => this._closeMenu();
    this.el = document.createElement('div');
    this.el.className = 'tree-screen';
    this.el.style.display = 'none';
    root.appendChild(this.el);
    this.isOpen = false;
    this.zoom = 0.85; this.pan = { x: 0, y: 0 };
    this.showRec = true;
    this.stickT = 0;
    this.filter = 0;

    this.el.addEventListener('click', (ev) => {
      const tab = ev.target.closest('[data-tab]');
      if (tab) { if (tab.dataset.tab === 'inventory') this.onTab('inventory'); return; }
      const b = ev.target.closest('button');
      if (!b || this.gest.moved) return;
      if (b.dataset.assign !== undefined) { this._assign(+b.dataset.assign); return; }
      if (b.dataset.menu) { this._menuAction(b.dataset.menu); return; }
      if (b.dataset.filter !== undefined) { this._setFilter(+b.dataset.filter); return; }
      if (b.dataset.node) {
        // Touch: erstes Tippen zeigt den Knoten, zweites Tippen lernt (kein versehentliches Lernen)
        const again = this.sel === b.dataset.node;
        this._select(b.dataset.node);
        if (this.input.mode !== 'touch' || again) this._nodeAction(b.dataset.node);
      }
      else if (b.dataset.skill) this._openMenu(b.dataset.skill, b);
    });
    this.el.addEventListener('mouseover', (ev) => {
      const b = ev.target.closest('[data-node]');
      if (b && !this.menuOpen && !this.gest.moved && this.input.mode !== 'touch') this._select(b.dataset.node, false);
    });
    // Wischen/Ziehen = verschieben, zwei Finger oder Mausrad = Zoom (um den Finger-/Mauspunkt)
    this.gest = attachGestures(this.el, {
      accept: (e) => this.isOpen && !this.menuOpen && !!e.target.closest('.tree-area') && !e.target.closest('.tree-filters'),
      onPan: (dx, dy) => {
        const k = UiScale.value;   // Bildschirm-Pixel → HUD-Pixel
        this.pan.x += dx / k; this.pan.y += dy / k;
        this.follow = false; this.target = null; this._applyView();
      },
      onPinch: (f, cx, cy) => this._zoomBy(f, cx, cy),
    });
    this.el.addEventListener('wheel', (ev) => {
      if (!this.isOpen || !ev.target.closest('.tree-area')) return;
      ev.preventDefault();
      this._zoomBy(ev.deltaY < 0 ? ZOOM.step : 1 / ZOOM.step, ev.clientX, ev.clientY);
    }, { passive: false });
  }

  open(player, focusId) {
    this.player = player;
    this.isOpen = true; this.menuOpen = false;
    this.el.style.display = '';
    this.rec = new Set(recommendedPath(player.classId));
    this._render();
    this.sel = focusId || this._firstAvailable() || player.startNode;
    this.follow = true;
    this._centerOn(this.sel, true);
    this._refresh();
  }

  close() {
    this.isOpen = false; this.menuOpen = false;
    this.el.style.display = 'none';
    this.onClose();
  }

  _firstAvailable() {
    const p = this.player;
    // zuerst der empfohlene Weg, sonst irgendein lernbarer Knoten
    return [...this.rec].find((id) => p.canAllocate(id)) || p.tree.nodes.find((n) => p.canAllocate(n.id))?.id;
  }

  // ------------------------------------------------------------------ Aufbau
  _render() {
    const t = this.player.tree;
    let minX = 0, minY = 0, maxX = 0, maxY = 0;
    for (const n of t.nodes) { minX = Math.min(minX, n.x); maxX = Math.max(maxX, n.x); minY = Math.min(minY, n.y); maxY = Math.max(maxY, n.y); }
    const pad = 2.5;
    this.off = { x: (-minX + pad) * UNIT, y: (-minY + pad) * UNIT };
    const W = (maxX - minX + pad * 2) * UNIT, H = (maxY - minY + pad * 2) * UNIT;
    this.worldSize = { W, H };
    const P = (n) => [this.off.x + n.x * UNIT, this.off.y + n.y * UNIT];
    // Bereiche: Tortenstücke (Klassen breit, Elemente schmal) + Namen außen, Mitte als Scheibe
    const cx0 = this.off.x, cy0 = this.off.y, R0 = INNER_RADIUS * UNIT, R1 = TREE_RADIUS * UNIT;
    const pt = (deg, r) => `${(cx0 + Math.cos(deg * Math.PI / 180) * r).toFixed(1)} ${(cy0 + Math.sin(deg * Math.PI / 180) * r).toFixed(1)}`;
    const wedges = Object.values(AREAS).filter((a) => a.angle !== undefined).map((a) => {
      const h = a.element ? 13 : 31;
      return `<path class="tree-wedge" style="fill:${a.color}" d="M ${pt(a.angle - h, R0)} L ${pt(a.angle - h, R1)}
        A ${R1} ${R1} 0 0 1 ${pt(a.angle + h, R1)} L ${pt(a.angle + h, R0)} A ${R0} ${R0} 0 0 0 ${pt(a.angle - h, R0)} Z"/>`;
    }).join('') + `<circle class="tree-core" cx="${cx0}" cy="${cy0}" r="${R0 - 6}"/>`;
    const areas = Object.values(AREAS).filter((a) => a.angle !== undefined).map((a) => {
      const r = (TREE_RADIUS + (a.element ? 0.4 : 1.4)) * UNIT, d = a.angle * Math.PI / 180;
      return `<div class="tree-zone-name${a.element ? ' el' : ''}" style="left:${cx0 + Math.cos(d) * r}px;top:${cy0 + Math.sin(d) * r}px;color:${a.color}">${a.name}</div>`;
    }).join('');
    const lines = t.links.map(([a, b]) => {
      const [x1, y1] = P(t.byId.get(a)), [x2, y2] = P(t.byId.get(b));
      return `<line data-l="${a}|${b}" x1="${x1}" y1="${y1}" x2="${x2}" y2="${y2}"/>`;
    }).join('');
    const nodes = t.nodes.map((n) => {
      const [x, y] = P(n), a = AREAS[n.area];
      const kind = n.kind;
      return `<button class="tnode ${kind}${n.start ? ' start' : ''}${n.weapon ? ' weapon' : ''}${n.upgrade ? ' upgrade' : ''}" data-node="${n.id}"
        style="left:${x}px;top:${y}px;--nc:${a.color};--nd:${a.dark};width:${SIZE[kind]}px;height:${SIZE[kind]}px">
        <span class="ti">${n.icon}</span>${kind !== 'small' ? `<span class="tl">${n.name}</span>` : ''}</button>`;
    }).join('');

    this.el.innerHTML = `
      ${tabsHtml(this.hud, 'skills')}
      <div class="tree-main">
        <div class="tree-area">
          <div class="tree-world" style="width:${W}px;height:${H}px">
            ${areas}
            <svg width="${W}" height="${H}">${wedges}${lines}</svg>${nodes}
          </div>
          <div class="tree-filters">${TREE_FILTERS.map((f, i) => `<button class="tf${i === this.filter ? ' on' : ''}" data-filter="${i}">${f.icon} ${f.name}</button>`).join('')}
            <span class="tf-key">${this.hud.btn('interact')} Filter</span></div>
          <div class="tree-legend">${this.input.mode === 'touch' ? `
            <span>:touch_tap: Wischen: verschieben</span><span>:pinch: Zwei Finger: Zoom</span><span>:touch_tap: Antippen: ansehen · nochmal: lernen</span>
            <span>${this.hud.btn('skill1')} Empfehlung</span><span>${this.hud.btn('skill2')} Start</span>` : `
            <span>${this.hud.btn('nav')} Knoten</span><span>:touch_stick: rechts: verschieben</span>
            <span>${this.hud.btn('tabL')}${this.hud.btn('tabR')} Zoom</span>
            <span>${this.hud.btn('skill1')} Empfehlung</span><span>${this.hud.btn('skill2')} Start</span>`}
          </div>
        </div>
        <div class="tree-side">
          <div class="tree-points"></div>
          <div class="tree-info"></div>
          <div class="side-title">Deine Tasten <small>(3 Fähigkeiten + Angriff)</small></div>
          <div class="tree-keys"></div>
          <div class="side-title">Gelernte Fähigkeiten <small>(A: auf Taste legen)</small></div>
          <div class="skill-list"></div>
        </div>
      </div>
      <div class="tree-menu"></div>
      <div class="inv-hint"><span>${this.hud.btn('confirm')} Lernen / Legen</span>
        <span>${this.hud.btn('inventory')} Inventar</span><span>${this.hud.btn('back')} Schließen</span></div>`;
    this.world = this.el.querySelector('.tree-world');
    this.area = this.el.querySelector('.tree-area');
    // der Browser darf den Bereich nie selbst rollen (z. B. beim Fokus eines Knotens) – verschoben wird nur über pan
    this.area.addEventListener('scroll', () => { this.area.scrollTop = 0; this.area.scrollLeft = 0; });
    this.nodeEls = new Map([...this.el.querySelectorAll('[data-node]')].map((b) => [b.dataset.node, b]));
    this.lineEls = [...this.el.querySelectorAll('line')].map((l) => ({ el: l, ab: l.dataset.l.split('|') }));
  }

  /** Zustände (gelernt/lernbar/Weg-Vorschau) und Seitenleiste aktualisieren */
  _refresh() {
    const p = this.player;
    this.preview = new Set(this.sel ? pathTo(p.allocated, this.sel) : []);
    for (const [id, b] of this.nodeEls) {
      const taken = p.allocated.has(id);
      b.classList.toggle('taken', taken);
      b.classList.toggle('available', !taken && p.canAllocate(id));
      b.classList.toggle('path', this.preview.has(id));
      b.classList.toggle('rec', this.showRec && this.rec.has(id) && !taken);
      b.classList.toggle('focused', id === this.sel);
      b.classList.toggle('dim', !matchesFilter(this.player.tree.byId.get(id), TREE_FILTERS[this.filter]));
    }
    for (const { el, ab: [a, b] } of this.lineEls) {
      const ta = p.allocated.has(a), tb = p.allocated.has(b);
      const pa = this.preview.has(a) || (ta && this.preview.has(b)), pb = this.preview.has(b) || (tb && this.preview.has(a));
      el.setAttribute('class', ta && tb ? 'on' : pa && pb ? 'path'
        : this.showRec && (this.rec.has(a) || ta) && (this.rec.has(b) || tb) ? 'rec' : '');
    }
    this.el.querySelector('.tree-points').innerHTML = `:skillpoint: Skillpunkte: <b>${p.skillPoints}</b> <small>· Level ${p.level}</small>`;
    this.el.querySelector('.tree-keys').innerHTML = p.skillSlots.map((id, i) => {
      const s = id ? skillDef(id) : null;
      const bad = s && !meetsNeeds(s.needs, p.inventory.equipment);
      return `<div class="key-slot${bad ? ' bad' : ''}">${this.hud.btn(SLOT_NAMES[i])}<span>${s ? `${s.icon} ${s.name}` : '— frei —'}</span></div>`;
    }).join('');
    this.el.querySelector('.skill-list').innerHTML = [...p.unlocked].map((id) => {
      const s = skillDef(id);
      return `<button class="skill-btn" data-skill="${id}">${s.icon} ${s.name}</button>`;
    }).join('');
    this._info();
  }

  /** Filter wählen (Knöpfe oben im Baum, Controller: RT) */
  _setFilter(i) {
    this.filter = (i + TREE_FILTERS.length) % TREE_FILTERS.length;
    this.sound('click');
    this.el.querySelectorAll('.tf').forEach((b, k) => b.classList.toggle('on', k === this.filter));
    this._refresh();
  }

  // ------------------------------------------------------------------ Ansicht
  _applyView() {
    if (!this.world) return;
    this.world.style.transform = `translate(${this.pan.x}px, ${this.pan.y}px) scale(${this.zoom})`;
  }

  /** Knoten in die Mitte der Ansicht holen */
  _centerOn(id, instant = false) {
    const n = this.player.tree.byId.get(id);
    if (!n || !this.area) return;
    const r = this.area.getBoundingClientRect(), k = UiScale.value;
    const tx = r.width / k / 2 - (this.off.x + n.x * UNIT) * this.zoom;
    const ty = r.height / k / 2 - (this.off.y + n.y * UNIT) * this.zoom;
    if (instant) { this.pan.x = tx; this.pan.y = ty; } else this.target = { x: tx, y: ty };
    this._applyView();
  }

  /** Zoomen um einen Bildschirmpunkt (Finger, Maus) oder ohne Punkt um die Mitte der Ansicht */
  _zoomBy(f, sx, sy) {
    const r = this.area.getBoundingClientRect(), k = UiScale.value;
    const old = this.zoom;
    this.zoom = Math.max(ZOOM.min, Math.min(ZOOM.max, this.zoom * f));
    const cx = sx === undefined ? r.width / 2 / k : (sx - r.left) / k;
    const cy = sy === undefined ? r.height / 2 / k : (sy - r.top) / k;
    this.pan.x = cx - (cx - this.pan.x) * (this.zoom / old);
    this.pan.y = cy - (cy - this.pan.y) * (this.zoom / old);
    this.target = null;
    this._applyView();
  }

  _select(id, center = true) {
    if (this.sel === id) return;
    this.sel = id;
    this.sound('nav');
    if (center && this.follow !== false) this._centerOn(id);
    this._refresh();
  }

  /** Nächster Knoten in Stick-Richtung (alle Knoten, bevorzugt verbundene) */
  _step(dx, dy) {
    const t = this.player.tree, cur = t.byId.get(this.sel);
    const len = Math.hypot(dx, dy); dx /= len; dy /= len;
    const linked = new Set(t.adj.get(cur.id));
    let best = null, bestScore = Infinity;
    for (const n of t.nodes) {
      if (n === cur) continue;
      const vx = n.x - cur.x, vy = n.y - cur.y, d = Math.hypot(vx, vy);
      const cos = (vx * dx + vy * dy) / d;
      if (cos < 0.5) continue;                               // höchstens 60° neben der Richtung
      const score = d * (1 + (1 - cos) * 3) * (linked.has(n.id) ? 0.7 : 1);
      if (score < bestScore) { bestScore = score; best = n; }
    }
    if (best) { this.follow = true; this._select(best.id); }
  }

  // ------------------------------------------------------------------ Infos
  _info() {
    const box = this.el.querySelector('.tree-info');
    const p = this.player, n = p.tree.byId.get(this.sel);
    if (!box || !n) return;
    const a = AREAS[n.area];
    let html = `<div class="ti-area" style="color:${a.color}">${a.name}${n.kind === 'master' ? ' · Meister-Knoten' : ''}</div>`;
    if (n.kind === 'small' || (n.stats && !n.unlock)) {
      const lines = Object.entries(n.stats).map(([k, v]) => NODE_STAT_TEXT[k](v)).join('<br>');
      html += `<div class="ti-name">${n.icon} ${n.name || 'Kleiner Knoten'}</div>${n.text ? `<div>${n.text}</div>` : ''}<div class="ti-stat">${lines}</div>`;
      if (n.weapon) {
        const fams = FAMILIARITY.byClass[n.area].filter((f) => WEAPON_FAMILIES[f].hands).map((f) => WEAPON_FAMILIES[f].name).join(', ');
        html += `<div class="ti-weapon">:swords: wirkt nur mit vertrauten Waffen: ${fams}</div>`;
      }
    } else if (n.start) {
      const fams = FAMILIARITY.byClass[n.familiar].map((f) => WEAPON_FAMILIES[f].name).join(', ');
      html += `<div class="ti-name big">${n.icon} ${n.name}</div><div>Waffen vertraut: <b>${fams}</b> (+${FAMILIARITY.bonus} % Schaden)</div>
        <div>Fähigkeit: ${skillDef(n.unlock).icon} ${skillDef(n.unlock).name}</div>${this._skillValues(n.unlock)}`;
    } else if (n.unlock) {
      html += `<div class="ti-name big">${n.icon} Neue Fähigkeit: ${n.name}</div><div>${n.text}</div>${this._skillValues(n.unlock)}`;
    } else if (n.upgrade) {
      html += `<div class="ti-name big">${n.icon} Verbesserung: ${n.name}</div><div>${n.text}</div>`;
      const skillId = CLASSES[n.upgrade.cls].upgrades[n.upgrade.index].skill;
      if (skillId && !p.unlocked.has(skillId)) html += '<div class="ti-weapon">Wirkt erst, wenn du die Fähigkeit gelernt hast</div>';
    }
    // Zustand + Wegvorschau
    const need = this.preview.size;
    let state;
    if (p.allocated.has(n.id)) {
      state = '<span class="ok">:confirm: gelernt</span>';
      if (p.canRefund(n.id)) state += ` <span class="refund">· A: Punkt zurück (${TREE_RULES.refundGold} :coin:)</span>`;
    } else if (!need) state = '<span class="no">Nicht erreichbar</span>';
    else if (need <= p.skillPoints) state = `<span class="can">A: ${need === 1 ? 'Lernen (1 Punkt)' : `Ganzen Weg lernen (${need} Punkte)`}</span>`;
    else state = `<span class="no">Weg: ${need} Punkte – du hast ${p.skillPoints}</span>`;
    html += `<div class="ti-state">${state}</div>`;
    box.innerHTML = html;
  }

  _skillValues(id) {
    const s = this.player.skill(id);
    const parts = [];
    if (s.damage) {
      const m = this.player.stats.damageMult;
      parts.push(`Schaden ${Math.round(s.damage[0] * m)}–${Math.round(s.damage[1] * m)}`);
    }
    if (s.manaCost !== undefined) parts.push(`${this.player.manaCost(s)} Mana`);
    if (s.cooldown) parts.push(`${s.cooldown.toFixed(1)} s Abklingzeit`);
    const need = s.needs ? `<div class="ti-needs${meetsNeeds(s.needs, this.player.inventory.equipment) ? '' : ' bad'}">:swords: ${s.name} – benötigt ${needsText(s.needs)}</div>` : '';
    return `<div class="ti-values">${parts.join(' · ')}</div>${need}`;
  }

  // ------------------------------------------------------------------ Aktionen
  _nodeAction(id) {
    const p = this.player, n = p.tree.byId.get(id);
    if (p.allocated.has(id)) {
      const opts = [];
      if (n.unlock) opts.push(['assign', `${n.icon} Auf Taste legen`]);
      if (p.canRefund(id)) opts.push(['refund', `:back: Punkt zurück (${TREE_RULES.refundGold} :coin:)`]);
      if (!opts.length) { this.sound('error'); return; }
      this._openNodeMenu(n, opts);
      return;
    }
    const path = pathTo(p.allocated, id);
    if (!path.length) { this.sound('error'); return; }
    if (path.length > p.skillPoints) {
      this.sound('error');
      this.hud.toast(`Dafür brauchst du ${path.length} Punkte – du hast ${p.skillPoints}.`);
      return;
    }
    let lastUnlock = null;
    for (const nid of path) { const got = p.allocate(nid); if (got?.unlock) lastUnlock = got; }
    this.sound(lastUnlock ? 'unlock' : 'click');
    if (lastUnlock) {
      const slot = p.skillSlots.indexOf(lastUnlock.unlock);
      this.hud.showBanner(`${lastUnlock.icon} ${skillDef(lastUnlock.unlock).name}!`, slot >= 0
        ? `Neue Fähigkeit – liegt auf ${this.hud.btn(SLOT_NAMES[slot])}`
        : 'Neue Fähigkeit – lege sie rechts auf eine Taste!', 3);
    } else if (n.familiar && n.familiar !== p.classId) {
      this.hud.showBanner(`${n.icon} ${n.name}`, 'Neue Waffen vertraut!', 3);
    }
    this.onChange();
    this._refresh();
  }

  _openNodeMenu(n, opts) {
    this.menuNode = n.id;
    const menu = this.el.querySelector('.tree-menu');
    menu.innerHTML = `<div class="menu-title">${n.icon} ${n.name || 'Knoten'}</div>` +
      opts.map(([k, t]) => `<button class="menu-btn" data-nav data-menu="${k}">${t}</button>`).join('') +
      '<button class="menu-btn" data-nav data-menu="cancel">:back: Zurück</button>';
    this._showMenu(menu);
  }

  _menuAction(kind) {
    const p = this.player, n = p.tree.byId.get(this.menuNode);
    if (kind === 'cancel') { this._closeMenu(); return; }
    if (kind === 'assign') { this._openMenu(n.unlock); return; }
    if (kind === 'refund') {
      if (p.inventory.gold < TREE_RULES.refundGold) { this.sound('error'); this.hud.toast('Nicht genug Gold! :coin:'); }
      else if (p.refund(n.id)) {
        p.inventory.gold -= TREE_RULES.refundGold;
        this.sound('coin');
        this.hud.toast('Punkt zurück! :skillpoint:');
        this.onChange();
      }
      this._closeMenu();
    }
  }

  _openMenu(skillId) {
    const p = this.player;
    this.menuSkill = skillId;
    const s = skillDef(skillId);
    const menu = this.el.querySelector('.tree-menu');
    menu.innerHTML = `<div class="menu-title">${s.icon} ${s.name} auf Taste legen:</div>` +
      p.skillSlots.map((id, i) => {
        const cur = id ? skillDef(id) : null;
        return `<button class="menu-btn" data-nav data-assign="${i}">${this.hud.btn(SLOT_NAMES[i])} ${cur ? `${cur.icon} ${cur.name}` : 'frei'}</button>`;
      }).join('') + '<button class="menu-btn" data-nav data-menu="cancel">:back: Zurück</button>';
    this._showMenu(menu);
  }

  _showMenu(menu) {
    const r = this.el.querySelector('.tree-side').getBoundingClientRect();
    menu.style.left = `${UiScale.hudX(r.left) - 330}px`;
    menu.style.top = `${UiScale.hudY(r.top) + 60}px`;
    menu.classList.add('show');
    this.menuOpen = true;
    this.nav.setRoot(menu);
  }

  _assign(slot) {
    this.player.assignSkill(this.menuSkill, slot);
    this.sound('click');
    this.onChange();
    this._closeMenu();
  }

  _closeMenu() {
    this.menuOpen = false;
    this.el.querySelector('.tree-menu').classList.remove('show');
    this._refresh();
  }

  update(dt) {
    if (!this.isOpen) return;
    if (this.menuOpen) { this.nav.update(dt); return; }
    const I = this.input;
    // Knoten wechseln: Steuerkreuz/Pfeile sofort, Stick mit Wiederholung
    const dirs = [['up', 0, -1], ['down', 0, 1], ['left', -1, 0], ['right', 1, 0]];
    for (const [a, x, y] of dirs) if (I.pressed(a)) this._step(x, y);
    const mx = I.move.x, my = -I.move.y;
    if (Math.hypot(mx, my) > 0.5) {
      this.stickT -= dt;
      if (this.stickT <= 0) { this._step(mx, my); this.stickT = this.stickHeld ? 0.16 : 0.32; this.stickHeld = true; }
    } else { this.stickT = 0; this.stickHeld = false; }
    // Rechter Stick verschiebt die Ansicht
    const rs = I.rstick;
    if (Math.hypot(rs.x, rs.y) > 0.2) {
      this.pan.x -= rs.x * 700 * dt; this.pan.y += rs.y * 700 * dt;
      this.target = null; this.follow = false; this._applyView();
    }
    if (I.pressed('tabL')) this._zoomBy(1 / ZOOM.step);
    if (I.pressed('tabR')) this._zoomBy(ZOOM.step);
    if (I.pressed('skill1')) { this.showRec = !this.showRec; this.sound('click'); this._refresh(); }
    if (I.pressed('skill2')) { this.follow = true; this._select(this.player.startNode); this._centerOn(this.player.startNode); }
    if (I.pressed('interact')) this._setFilter(this.filter + 1);
    if (I.pressed('confirm') && this.sel) this._nodeAction(this.sel);
    else if (I.pressed('back')) this.close();
    else if (I.pressed('inventory')) this.onTab('inventory');
    else if (I.pressed('skilltree')) this.close();
    // weich zum Ziel gleiten
    if (this.target) {
      const k = Math.min(1, dt * 10);
      this.pan.x += (this.target.x - this.pan.x) * k; this.pan.y += (this.target.y - this.pan.y) * k;
      if (Math.hypot(this.target.x - this.pan.x, this.target.y - this.pan.y) < 0.5) this.target = null;
      this._applyView();
    }
  }
}
