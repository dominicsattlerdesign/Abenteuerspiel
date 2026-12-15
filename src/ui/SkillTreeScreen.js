import { FocusNav } from './FocusNav.js';
import { NODE_STAT_TEXT } from '../data/progression.js';
import { meetsNeeds, needsText } from '../systems/Loadout.js';

const SLOT_NAMES = ['skill1', 'skill2', 'skill3'];

/** Reiter oben in den Menüs (Inventar | Skilltree), umschaltbar mit LB/RB */
export function tabsHtml(hud, active) {
  return `<div class="menu-tabs">${hud.btn('tabL')}
    <span class="tab ${active === 'inventory' ? 'active' : ''}">🎒 Inventar</span>
    <span class="tab ${active === 'skills' ? 'active' : ''}">🌳 Skilltree</span>${hud.btn('tabR')}</div>`;
}

/**
 * Skilltree: Netz aus Knoten. Gelernte Knoten leuchten, lernbare pulsieren.
 * A/✕ auf einem lernbaren Knoten: lernen (1 Skillpunkt).
 * A/✕ auf einer freigeschalteten Fähigkeit: auf X, Y oder B legen.
 */
export class SkillTreeScreen {
  constructor(root, input, hud, { onChange, onClose, onTab, sound }) {
    this.input = input; this.hud = hud;
    this.onChange = onChange; this.onClose = onClose; this.onTab = onTab; this.sound = sound;
    this.nav = new FocusNav(input);
    this.nav.onBack = () => (this.menuOpen ? this._closeMenu() : this.close());
    this.el = document.createElement('div');
    this.el.className = 'tree-screen';
    this.el.style.display = 'none';
    root.appendChild(this.el);
    this.isOpen = false;

    this.el.addEventListener('click', (ev) => {
      const b = ev.target.closest('button');
      if (!b) return;
      if (b.dataset.assign !== undefined) { this._assign(+b.dataset.assign); return; }
      if (b.dataset.menu === 'cancel') { this._closeMenu(); return; }
      if (b.dataset.node) this._nodeAction(b.dataset.node, b);
      else if (b.dataset.skill) this._openMenu(b.dataset.skill, b);
    });
    this.el.addEventListener('mouseover', (ev) => {
      const b = ev.target.closest('button');
      if (b) this._info(b);
    });
  }

  open(player, focusId) {
    this.player = player;
    this.isOpen = true;
    this.el.style.display = '';
    this._render();
    const pref = this.el.querySelector(`[data-node="${focusId || this._firstAvailable() || 'start'}"]`);
    this.nav.setRoot(this.el.querySelector('.tree-main'), pref);
    this._info(this.nav.current);
  }

  close() {
    this.isOpen = false; this.menuOpen = false;
    this.el.style.display = 'none';
    this.onClose();
  }

  _firstAvailable() {
    return this.player.tree.nodes.find((n) => this.player.canAllocate(n.id))?.id;
  }

  _render() {
    const p = this.player, t = p.tree;
    // Maßstab so wählen, dass der ganze Baum in die Fläche passt
    const areaH = innerHeight * 0.8, areaW = innerWidth * 0.6;
    const unit = Math.min(areaH / 14.5, areaW / 15.5);
    const cx = areaW / 2, cy = areaH / 2;
    const pos = (n) => [cx + n.x * unit, cy + n.y * unit];
    const lines = t.links.map(([a, b]) => {
      const A = t.nodes.find((n) => n.id === a), B = t.nodes.find((n) => n.id === b);
      const on = p.allocated.has(a) && p.allocated.has(b);
      const [x1, y1] = pos(A), [x2, y2] = pos(B);
      return `<line x1="${x1}" y1="${y1}" x2="${x2}" y2="${y2}" class="${on ? 'on' : ''}"/>`;
    }).join('');
    const nodes = t.nodes.map((n) => {
      const [x, y] = pos(n);
      const state = p.allocated.has(n.id) ? 'taken' : p.canAllocate(n.id) ? 'available' : 'locked';
      const up = n.upgrade !== undefined ? 'upgrade' : '';
      return `<button class="node ${n.kind} ${state} ${up}" data-nav data-node="${n.id}"
        style="left:${x}px; top:${y}px; --nc:${n.color || '#ffd84a'}">${n.icon}</button>`;
    }).join('');
    const slots = p.skillSlots.map((id, i) => {
      const s = id ? p.skill(id) : null;
      return `<div class="key-slot">${this.hud.btn(SLOT_NAMES[i])}<span>${s ? `${s.icon} ${s.name}` : '— frei —'}</span></div>`;
    }).join('');
    const skills = p.def.skills.filter((s) => p.unlocked.has(s.id)).map((s) =>
      `<button class="skill-btn" data-nav data-skill="${s.id}">${s.icon} ${s.name}</button>`).join('');

    this.el.innerHTML = `
      ${tabsHtml(this.hud, 'skills')}
      <div class="tree-main">
        <div class="tree-area" style="width:${areaW}px; height:${areaH}px">
          <svg width="${areaW}" height="${areaH}">${lines}</svg>${nodes}
        </div>
        <div class="tree-side">
          <div class="tree-points">🌟 Skillpunkte: <b>${p.skillPoints}</b> <small>· Level ${p.level}</small></div>
          <div class="tree-info"></div>
          <div class="side-title">Deine Tasten</div>
          ${slots}
          <div class="side-title">Gelernte Fähigkeiten <small>(A: auf Taste legen)</small></div>
          <div class="skill-list">${skills}</div>
        </div>
      </div>
      <div class="tree-menu"></div>
      <div class="inv-hint"><span>${this.hud.btn('nav')} Auswählen</span><span>${this.hud.btn('confirm')} Lernen / Legen</span>
        <span>${this.hud.btn('back')} Zurück</span></div>`;
  }

  /** Infotext für Knoten oder Fähigkeit */
  _info(btn) {
    const box = this.el.querySelector('.tree-info');
    if (!btn || !box) return;
    const p = this.player;
    let html = '';
    if (btn.dataset.node) {
      const n = p.tree.nodes.find((x) => x.id === btn.dataset.node);
      const state = p.allocated.has(n.id) ? '<span class="ok">✔ gelernt</span>'
        : p.canAllocate(n.id) ? '<span class="can">A: Lernen (1 Punkt)</span>'
        : p.skillPoints <= 0 ? '<span class="no">Kein Skillpunkt übrig</span>' : '<span class="no">Erst einen Nachbarknoten lernen</span>';
      if (n.kind === 'start') html = `<div class="ti-name">${n.icon} Start</div><div>Hier beginnt dein Weg, ${p.name}!</div>`;
      else if (n.kind === 'small') {
        const lines = Object.entries(n.stats).map(([k, v]) => NODE_STAT_TEXT[k](v)).join('<br>');
        html = `<div class="ti-name" style="color:${n.color}">${n.icon} ${n.arm}</div><div class="ti-stat">${lines}</div>`;
      } else if (n.unlock) {
        html = `<div class="ti-name big">${n.icon} Neue Fähigkeit: ${n.name}</div><div>${n.text}</div>${this._skillValues(n.unlock)}`;
      } else {
        html = `<div class="ti-name big">${n.icon} Verbesserung: ${n.name}</div><div>${n.text}</div>`;
      }
      html += `<div class="ti-state">${state}</div>`;
    } else if (btn.dataset.skill) {
      const s = p.def.skills.find((x) => x.id === btn.dataset.skill);
      html = `<div class="ti-name big">${s.icon} ${s.name}</div><div>${s.text}</div>${this._skillValues(s.id)}`;
    }
    box.innerHTML = html;
  }

  _skillValues(id) {
    const s = this.player.skill(id);
    const parts = [];
    if (s.damage) {
      const m = this.player.stats.damageMult;
      parts.push(`Schaden ${Math.round(s.damage[0] * m)}–${Math.round(s.damage[1] * m)}`);
    }
    parts.push(`${this.player.manaCost(s)} Mana`, `${s.cooldown.toFixed(1)} s Abklingzeit`);
    const need = s.needs ? `<div class="ti-needs${meetsNeeds(s.needs, this.player.inventory.equipment) ? '' : ' bad'}">⚔️ benötigt ${needsText(s.needs)}</div>` : '';
    return `<div class="ti-values">${parts.join(' · ')}</div>${need}`;
  }

  _nodeAction(id, btn) {
    const p = this.player;
    const n = p.tree.nodes.find((x) => x.id === id);
    if (p.canAllocate(id)) {
      p.allocate(id);
      this.sound(n.unlock ? 'unlock' : 'click');
      if (n.unlock) {
        const slot = p.skillSlots.indexOf(n.unlock);
        this.hud.showBanner(`${n.icon} ${n.name}!`, slot >= 0
          ? `Neue Fähigkeit – liegt auf ${this.hud.btn(SLOT_NAMES[slot])}`
          : 'Neue Fähigkeit – lege sie unten rechts auf eine Taste!', 3);
      }
      this.onChange();
      this._render();
      this.nav.setRoot(this.el.querySelector('.tree-main'), this.el.querySelector(`[data-node="${id}"]`));
      this._info(this.nav.current);
    } else if (n.unlock && p.allocated.has(id)) {
      this._openMenu(n.unlock, btn);
    } else this.sound('error');
  }

  _openMenu(skillId, btn) {
    const p = this.player;
    this.menuSkill = skillId; this.menuReturn = btn.dataset.node ? `[data-node="${btn.dataset.node}"]` : `[data-skill="${skillId}"]`;
    const s = p.def.skills.find((x) => x.id === skillId);
    const menu = this.el.querySelector('.tree-menu');
    menu.innerHTML = `<div class="menu-title">${s.icon} ${s.name} auf Taste legen:</div>` +
      p.skillSlots.map((id, i) => {
        const cur = id ? p.def.skills.find((x) => x.id === id) : null;
        return `<button class="menu-btn" data-nav data-assign="${i}">${this.hud.btn(SLOT_NAMES[i])} ${cur ? `${cur.icon} ${cur.name}` : 'frei'}</button>`;
      }).join('') + '<button class="menu-btn" data-nav data-menu="cancel">↩️ Zurück</button>';
    const r = btn.getBoundingClientRect();
    menu.style.left = `${Math.min(innerWidth - 340, r.right + 10)}px`;
    menu.style.top = `${Math.max(10, Math.min(innerHeight - 300, r.top - 40))}px`;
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
    this._render();
    this.nav.setRoot(this.el.querySelector('.tree-main'), this.el.querySelector(this.menuReturn));
    this._info(this.nav.current);
  }

  update(dt) {
    const before = this.nav.current;
    this.nav.update(dt);
    if (this.nav.current !== before && !this.menuOpen) this._info(this.nav.current);
    if (!this.isOpen || this.menuOpen) return;
    if (this.input.pressed('tabL') || this.input.pressed('tabR')) this.onTab('inventory');
    else if (this.input.pressed('inventory') || this.input.pressed('skilltree')) this.close();
  }
}
