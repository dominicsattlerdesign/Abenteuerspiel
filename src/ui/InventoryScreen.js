import { CRYSTALS } from '../data/crystals.js';
import { iconHtml } from './Icons.js';
import { UiScale } from '../systems/UiScale.js';
import { TOUCH } from '../data/touch.js';
import { requiredLevel } from '../data/scaling.js';
import { CharacterPreview } from './CharacterPreview.js';
import { FocusNav } from './FocusNav.js';
import { tabsHtml } from './SkillTreeScreen.js';
import { RARITIES, INVENTORY, EQUIP_SLOTS, EQUIP_ORDER, REGIONS } from '../data/items.js';
import { CLASSES } from '../data/classes.js';
import { ELEMENTS } from '../data/elements.js';
import { ARROWS, BLOCK, FAMILIARITY, WEAPON_FAMILIES } from '../data/combat.js';
import { affixText, specialText, itemStats, itemScore, STAT_LABELS } from '../systems/Items.js';
import { handsOf, offhandHint, quiverArrows, shieldBlock, isFamiliar, isFreeItem } from '../systems/Loadout.js';
import { familyOf } from '../data/items.js';

/**
 * Inventar & Ausrüstung. Öffnen mit Select/Share (oder I/Tab).
 * Steuerkreuz/Stick: Feld wählen · A: Aktionen (Ausrüsten, Verkaufen, Wegwerfen) · B: zurück/schließen
 * Tooltip zeigt Werte und den Vergleich zur angelegten Ausrüstung (:arr_up: grün besser, :arr_down: rot schlechter).
 */
export class InventoryScreen {
  constructor(root, input, hud, { onChange, onDrop, onClose, onTab, canSell }) {
    this.canSell = canSell || (() => true);
    this.input = input; this.hud = hud; this.onTab = onTab;
    this.onChange = onChange; this.onDrop = onDrop; this.onClose = onClose;
    this.nav = new FocusNav(input);
    this.nav.onBack = () => (this.menuOpen ? this._closeMenu() : this.close());
    this.el = document.createElement('div');
    this.el.className = 'inv';
    this.el.style.display = 'none';
    root.appendChild(this.el);
    this.isOpen = false;
    this.menuOpen = false;
    this.preview = new CharacterPreview();

    this.el.addEventListener('click', (ev) => {
      if (this.dragJustEnded) return;   // nach dem Ziehen kein Klick
      const tab = ev.target.closest('[data-tab]');
      if (tab) { if (tab.dataset.tab === 'skills') this.onTab('skills'); return; }
      let b = ev.target.closest('button');
      if (!b) return;
      if (b.dataset.menu) { this._menuAction(b.dataset.menu); return; }
      if (b.dataset.act === 'close') { this.close(); return; }
      if (b.dataset.bag === undefined && !b.dataset.eq) return;
      // Touch: erstes Tippen wählt aus (Werte + Vergleich), zweites Tippen öffnet die Aktionen
      if (this.input.mode === 'touch' && this.nav.current !== b) {
        if (this.menuOpen) {   // Menü zu (zeichnet neu) und das gleiche Feld wiederfinden
          const sel = b.dataset.eq ? `[data-eq="${b.dataset.eq}"]` : `[data-bag="${b.dataset.bag}"]`;
          this._closeMenu(false);
          b = this.el.querySelector(sel);
        }
        this.nav.focus(b); this._showTooltipFor(b); return;
      }
      if (b.dataset.bag !== undefined) this._openMenu({ where: 'bag', index: +b.dataset.bag }, b);
      else this._openMenu({ where: 'eq', slot: b.dataset.eq }, b);
    });
    this._dragSetup();
    this.el.addEventListener('mouseover', (ev) => {
      const b = ev.target.closest('button');
      if (b) this._showTooltipFor(b);
    });
  }

  open(player) {
    this.player = player;
    this.isOpen = true;
    this.el.style.display = '';
    this.preview.setPlayer(player);
    this._render();
    this.nav.setRoot(this.el.querySelector('.inv-main'), this.el.querySelector('[data-bag="0"]'));
    this._showTooltipFor(this.nav.current);
  }

  close() {
    this.isOpen = false; this.menuOpen = false;
    this.el.style.display = 'none';
    this.onClose();
  }

  // ---------------------------------------------------------------------
  _slotHtml(item, attrs, extraClass = '', emptyIcon = '') {
    if (!item) return `<button class="slot-btn empty ${extraClass}" data-nav ${attrs}><span class="ic">${emptyIcon}</span></button>`;
    const r = RARITIES[item.rarity];
    let arrow = '';
    if (extraClass.includes('bag')) {
      const p = this.player;
      if (!p.inventory.canEquip(item, p.classId)) arrow = '<span class="arrow no">:no:</span>';
      else if (requiredLevel(item) > p.level) arrow = '<span class="arrow no">:lock:</span>';
      else {
        const cur = p.inventory.equipment[p.inventory.targetSlot(item)];
        const diff = itemScore(item) - itemScore(cur);
        if (!cur || diff > 0.5) arrow = '<span class="arrow up">:arr_up:</span>';
        else if (diff < -0.5) arrow = '<span class="arrow down">:arr_down:</span>';
      }
    }
    return `<button class="slot-btn r-${item.rarity} ${extraClass}" data-nav ${attrs}
      style="--rc:${r.color}">${iconHtml(item, extraClass.includes('eq') ? 64 : 54)}${arrow}</button>`;
  }

  _render() {
    const p = this.player, inv = p.inventory, st = p.stats;
    // Nebenhand: leeres Feld zeigt, was gerade erlaubt ist (Schild/Einhandwaffe, Köcher zum Bogen, frei bei Stab)
    const hint = offhandHint(inv.equipment.weapon);
    const locked = !inv.equipment.offhand && handsOf(inv.equipment.weapon) === 2 && familyOf(inv.equipment.weapon) !== 'bow';
    const eq = EQUIP_ORDER.map((slot) => `<div class="eq-cell eq-${slot}${slot === 'offhand' && locked ? ' locked' : ''}">
        <div class="eq-label">${EQUIP_SLOTS[slot].name}</div>
        ${this._slotHtml(inv.equipment[slot], `data-eq="${slot}"`, 'eq', EQUIP_SLOTS[slot].icon)}
        ${slot === 'offhand' && !inv.equipment.offhand ? `<div class="eq-hint">${hint}</div>` : ''}</div>`).join('');
    const bag = inv.bag.map((it, i) => this._slotHtml(it, `data-bag="${i}"`, 'bag')).join('');
    const pct = (v) => Math.round(v * 100);
    this.el.innerHTML = `
      ${tabsHtml(this.hud, 'inventory')}
      <div class="inv-main">
        <div class="inv-left">
          <h2>${p.def.icon} ${p.name}</h2>
          <div class="eq-grid">${eq}<div class="eq-preview"><span class="prev-hint">:refresh: ${{ keyboard: 'Maus ziehen', touch: 'Finger ziehen' }[this.input.device] || 'rechter Stick'}</span></div></div>
          <div class="inv-stats">
            <div>:heart: Leben <b>${st.maxHealth}</b></div>
            <div>:mana: Mana <b>${st.maxMana}</b></div>
            <div>:swords: Waffenschaden <b>${st.weaponDamage[0]}–${st.weaponDamage[1]}</b></div>
            <div>:impact: Schadensstärke <b>${pct(st.damageMult)} %</b></div>
            <div>:el_lightning: Angriffstempo <b>${pct(st.attackSpeed)} %</b></div>
            <div>:target: Krit. Treffer <b>${pct(st.critChance)} %</b></div>
            <div>:sk_shield: Rüstung <b>${st.armor}</b> <small>(−${pct(p.armorReduction)} % Schaden)</small></div>
            <div>:badge: Blocken <b>${st.block} %</b> <small>${st.block ? '(mit Schild)' : st.dual ? '(beidhändig: kein Blocken)' : '(nur mit Schild)'}</small></div>
            ${st.dual ? `<div>:swords::swords: Beidhändig <b>+15 %</b> <small>Angriffstempo</small></div>` : ''}
            ${st.arrows?.kind ? `<div>${ARROWS[st.arrows.kind].icon} ${ARROWS[st.arrows.kind].name} <b>${st.arrows.chance} %</b></div>` : ''}
            ${st.familiarMain ? '' : '<div class="tt-unfamiliar">:warning: Waffe nicht vertraut <small>(kein +20 % Schaden)</small></div>'}
            <div>:boots: Lauftempo <b>${st.moveSpeed.toFixed(1)}</b></div>
          </div>
        </div>
        <div class="inv-right">
          <h2>:backpack: Rucksack <span class="inv-gold">:coin: ${inv.gold}</span></h2>
          <div class="bag-grid" style="grid-template-columns: repeat(${INVENTORY.columns}, 1fr)">${bag}</div>
          <div class="tooltip"></div>
        </div>
      </div>
      <div class="inv-menu"></div>
      <div class="inv-hint">
        <span>${this.hud.btn('nav')} Auswählen</span><span>${this.hud.btn('confirm')} Aktion</span>
        <span>${this.hud.btn('back')} Zurück</span>
      </div>`;
    this.preview.mount(this.el.querySelector('.eq-preview'));
  }

  _itemAt(target) {
    const inv = this.player.inventory;
    return target.where === 'bag' ? inv.bag[target.index] : inv.equipment[target.slot];
  }

  _showTooltipFor(btn) {
    const tip = this.el.querySelector('.tooltip');
    if (!btn || !tip) return;
    let item = null, compare = null;
    const inv = this.player.inventory;
    if (btn.dataset.bag !== undefined) {
      item = inv.bag[+btn.dataset.bag];
      if (item) compare = { other: inv.equipment[inv.targetSlot(item)] };
    } else if (btn.dataset.eq) item = inv.equipment[btn.dataset.eq];
    tip.innerHTML = item ? this._tooltipHtml(item, compare) : '<div class="tt-empty">Leeres Feld</div>';
  }

  _tooltipHtml(item, compare) { return itemTooltipHtml(item, compare, this.player); }

  // --- Ziehen: Gegenstand auf ein Ausrüstungsfeld (anlegen) oder in den Rucksack (ablegen) ----
  _dragSetup() {
    let d = null;
    const slotOf = (el) => el?.closest?.('button[data-bag], button[data-eq]');
    const targetAt = (x, y) => {
      const el = document.elementFromPoint(x, y);
      return { btn: slotOf(el), eqArea: !!el?.closest?.('.eq-grid'), bagArea: !!el?.closest?.('.bag-grid') };
    };
    const clearMarks = () => this.el.querySelectorAll('.drop-ok').forEach((e) => e.classList.remove('drop-ok'));
    this.el.addEventListener('pointerdown', (e) => {
      if (this.menuOpen || (e.pointerType === 'mouse' && e.button !== 0)) return;
      const b = slotOf(e.target);
      if (!b || b.classList.contains('empty')) return;
      d = { b, x: e.clientX, y: e.clientY, from: b.dataset.eq ? { where: 'eq', slot: b.dataset.eq } : { where: 'bag', index: +b.dataset.bag } };
    });
    addEventListener('pointermove', (e) => {
      if (!d || !this.isOpen) return;
      if (!d.ghost) {
        if (Math.hypot(e.clientX - d.x, e.clientY - d.y) < TOUCH.drag.start) return;
        // Ziehen beginnt: Bild des Gegenstands folgt dem Finger, Werte + Vergleich bleiben sichtbar
        d.ghost = document.createElement('div');
        d.ghost.className = 'inv-ghost';
        d.ghost.innerHTML = d.b.innerHTML;
        document.body.appendChild(d.ghost);
        d.b.classList.add('dragging');
        this.nav.focus(d.b); this._showTooltipFor(d.b);
        // passende Felder leuchten
        const item = this._itemAt(d.from), inv = this.player.inventory;
        if (d.from.where === 'bag') {
          const slots = [inv.targetSlot(item)];
          if (inv.canDual?.(item)) slots.push('offhand');
          for (const s of slots) this.el.querySelector(`[data-eq="${s}"]`)?.classList.add('drop-ok');
        } else this.el.querySelector('.bag-grid')?.classList.add('drop-ok');
      }
      d.ghost.style.left = `${e.clientX}px`; d.ghost.style.top = `${e.clientY}px`;
    });
    const end = (e) => {
      if (!d) return;
      const drag = d; d = null;
      if (!drag.ghost) return;
      drag.ghost.remove(); drag.b.classList.remove('dragging'); clearMarks();
      this.dragJustEnded = true; setTimeout(() => { this.dragJustEnded = false; }, 0);
      if (e.type !== 'pointerup' || !this.isOpen) return;
      const t = targetAt(e.clientX, e.clientY), inv = this.player.inventory;
      const item = this._itemAt(drag.from);
      if (drag.from.where === 'bag' && (t.eqArea || t.btn?.dataset.eq)) {
        const off = t.btn?.dataset.eq === 'offhand' && item.slot === 'weapon' && inv.canDual?.(item);
        this._doAction(off ? 'equipOff' : 'equip', drag.from);
      } else if (drag.from.where === 'eq' && (t.bagArea || t.btn?.dataset.bag !== undefined)) {
        if (drag.from.slot === 'weapon') this.hud.toast('Die Haupthand braucht immer eine Waffe :swords:');
        else this._doAction('unequip', drag.from);
      }
    };
    addEventListener('pointerup', end);
    addEventListener('pointercancel', end);
  }

  // --- Aktionsmenü --------------------------------------------------------
  _openMenu(target, btn) {
    const item = this._itemAt(target);
    if (!item) return;
    const p = this.player;
    this.menuTarget = target; this.menuBtn = btn;
    const opts = [];
    if (target.where === 'bag') {
      if (p.inventory.canEquip(item, p.classId)) {
        opts.push(['equip', item.slot === 'weapon' ? ':confirm: In Haupthand' : ':confirm: Ausrüsten']);
        if (p.inventory.canDual(item)) opts.push(['equipOff', ':hand: In Nebenhand']);   // zweite Einhandwaffe
      }
      if (this.canSell()) opts.push(['sell', `:coin: Verkaufen (+${item.value})`]); // nur im Dorf
      opts.push(['drop', ':trash: Wegwerfen']);
    } else if (target.slot !== 'weapon') opts.push(['unequip', ':arr_down: Ablegen']);
    opts.push(['cancel', ':back: Zurück']);
    const menu = this.el.querySelector('.inv-menu');
    menu.innerHTML = `<div class="menu-title" style="color:${RARITIES[item.rarity].color}">${item.name}</div>` +
      opts.map(([k, t]) => `<button class="menu-btn" data-nav data-menu="${k}">${t}</button>`).join('');
    const r = btn.getBoundingClientRect();
    menu.style.left = `${Math.min(UiScale.vw - 300, UiScale.hudX(r.right) + 8)}px`;
    menu.style.top = `${Math.max(8, Math.min(UiScale.vh - 60 - opts.length * 56, UiScale.hudY(r.top)))}px`;
    menu.classList.add('show');
    this.menuOpen = true;
    this.nav.setRoot(menu);
  }

  _closeMenu(focusBack = true) {
    this.menuOpen = false;
    this.el.querySelector('.inv-menu').classList.remove('show');
    const t = this.menuTarget;
    this._render();
    const sel = t.where === 'bag' ? `[data-bag="${t.index}"]` : `[data-eq="${t.slot}"]`;
    this.nav.setRoot(this.el.querySelector('.inv-main'), focusBack ? this.el.querySelector(sel) : null);
    this._showTooltipFor(this.nav.current);
  }

  _menuAction(kind) {
    this._doAction(kind, this.menuTarget);
    this._closeMenu();
  }

  /** Aktion mit einem Gegenstand (aus dem Menü oder durch Ziehen) */
  _doAction(kind, t) {
    const p = this.player, inv = p.inventory;
    const item = this._itemAt(t);
    if (!item) return;
    if (kind === 'equip' || kind === 'equipOff') {
      if (inv.equipFromBag(t.index, kind === 'equipOff' ? 'offhand' : undefined)) {
        this.hud.toast(`${item.name} angelegt!`);
        this.onChange();
        this.preview.setPlayer(p);
      } else this.hud.toast(`${inv.lastProblem} :face:`);
    } else if (kind === 'unequip') {
      if (!inv.unequip(t.slot)) this.hud.toast('Dein Rucksack ist voll! :backpack:');
      else { this.onChange(); this.preview.setPlayer(p); }
    } else if (kind === 'sell') {
      inv.removeFromBag(t.index);
      inv.gold += item.value;
      this.hud.toast(`Verkauft für ${item.value} :coin:`);
    } else if (kind === 'drop') {
      inv.removeFromBag(t.index);
      this.onDrop(item);
    }
    if (!this.menuOpen) {   // beim Ziehen: neu zeichnen, Auswahl bleibt
      this._render();
      this.nav.setRoot(this.el.querySelector('.inv-main'));
      this._showTooltipFor(this.nav.current);
    }
  }

  update(dt) {
    this.preview.update(dt, this.input);
    const before = this.nav.current;
    this.nav.update(dt);
    if (this.nav.current !== before && !this.menuOpen) this._showTooltipFor(this.nav.current);
    if (!this.isOpen || this.menuOpen) return;
    if (this.input.pressed('tabL') || this.input.pressed('tabR') || this.input.pressed('skilltree')) this.onTab('skills');
    else if (this.input.pressed('inventory')) this.close();
  }
}

/**
 * Tooltip eines Gegenstands mit Vergleich zur angelegten Ausrüstung.
 * Wird auch vom Schmied und der Lagertruhe benutzt.
 * @param compare { other } oder null; extra = zusätzliche Zeile (z. B. Preis)
 */
export function itemTooltipHtml(item, compare, p, extra = '') {
  const r = RARITIES[item.rarity];
  const lines = [];
  if (item.damage) lines.push(`<div class="tt-main">Schaden: <b>${item.damage[0]}–${item.damage[1]}</b></div>`);
  if (item.armor) lines.push(`<div class="tt-main">Rüstung: <b>${item.armor}</b></div>`);
  lines.push(...combatLines(item, p));
  for (const a of item.affixes) lines.push(`<div class="tt-affix">${affixText(a)}</div>`);
  if (item.special) lines.push(`<div class="tt-special">:sparkle: ${specialText(item)}</div>`);
  let cmp = '';
  if (compare) {
    if (!p.inventory.canEquip(item, p.classId)) {
      cmp = `<div class="tt-cmp"><div class="tt-no">:no: Nur für ${CLASSES[item.classId].name} – kannst du verkaufen</div></div>`;
    } else if (p.inventory.problem(item)) {
      cmp = `<div class="tt-cmp"><div class="tt-no">:hand: ${p.inventory.problem(item)}</div></div>`;
    } else {
      const a = itemStats(item), b = itemStats(compare.other);
      const rows = [];
      for (const k of new Set([...Object.keys(a), ...Object.keys(b)])) {
        const d = Math.round(((a[k] || 0) - (b[k] || 0)) * 10) / 10;
        if (!d) continue;
        rows.push(`<div class="${d > 0 ? 'better' : 'worse'}">${d > 0 ? ':arr_up: +' : ':arr_down: '}${d} ${STAT_LABELS[k]}</div>`);
      }
      if (item.special && compare.other?.special !== item.special) rows.push('<div class="better">:arr_up: Spezialeffekt</div>');
      if (!item.special && compare.other?.special) rows.push('<div class="worse">:arr_down: Spezialeffekt fehlt</div>');
      cmp = `<div class="tt-cmp"><div class="tt-cmp-title">Im Vergleich zu ${compare.other ? compare.other.name : '„nichts angelegt“'}:</div>
        ${rows.join('') || '<div>gleich gut</div>'}</div>`;
    }
  }
  return `<div class="tt-col"><div class="tt-head r-${item.rarity}">${iconHtml(item, 104, 'tt-icon')}<div>
    <div class="tt-name" style="color:${r.ink}">${item.name}</div>
    <div class="tt-type">${item.type} · Level ${item.level} · <span style="color:${r.ink}">${r.name}</span></div></div></div>
    ${reqLine(item, p)}${lines.join('')}${item.crystal ? `<div class="tt-main">${CRYSTALS[item.crystal.el].icon} ${CRYSTALS[item.crystal.el].name}: <b>+${item.crystal.add} %</b> Zusatzschaden</div>` : ''}
    ${item.elem ? `<div class="tt-main">${ELEMENTS[item.elem.el].icon} ${ELEMENTS[item.elem.el].name}: <b>+${item.elem.add} %</b> Zusatzschaden, <b>${item.elem.chance} %</b> Wirkung</div>` : ''}
    ${item.region ? `<div class="tt-type">${item.boss ? 'Boss-Waffe' : 'Regionsware'}: ${REGIONS[item.region].name}</div>` : ''}
    ${extra || `<div class="tt-value">Wert: ${item.value} :coin:</div>`}</div>${cmp}`;
}

/** „Benötigt Level X“ – rot, wenn die Figur noch zu niedrig ist */
function reqLine(item, p) {
  const need = requiredLevel(item);
  if (!need) return '';
  const ok = (p?.level || 1) >= need;
  return `<div class="tt-req${ok ? '' : ' tt-req-no'}">${ok ? '' : ':lock: '}Benötigt Level ${need}</div>`;
}

/**
 * Kampf-Zeilen im Tooltip: Ein-/Zweihand, Vertrautheit, Blockchance (Schild), Pfeiltyp (Köcher).
 */
function combatLines(item, p) {
  const out = [];
  if (!isFreeItem(item)) return out;
  const fam = WEAPON_FAMILIES[familyOf(item)];
  if (item.slot === 'weapon') {
    out.push(`<div class="tt-hands">${handsOf(item) === 2 ? ':hand::hand: Zweihandwaffe' : ':hand: Einhandwaffe – auch für die Nebenhand'}</div>`);
  }
  if (item.slot === 'shield') {
    const b = shieldBlock(item);
    out.push(`<div class="tt-main">Blockchance: <b>${b} %</b></div>`,
      `<div class="tt-small">Gegen starke Gegner seltener (Elite ×${BLOCK.vsTier.elite}, Boss ×${BLOCK.vsTier.boss}). Sprung- und Bodenangriffe kann man nicht blocken.</div>`);
  }
  if (item.slot === 'quiver') {
    const q = quiverArrows(item);
    out.push(`<div class="tt-main">Bogenschaden: <b>+${q.bonus} %</b></div>`);
    if (q.kind) {
      const A = ARROWS[q.kind];
      const what = { fire: 'Gegner brennen und rauchen', frost: `verlangsamt; ${ELEMENTS.frost.effect.freezeHits} Treffer frieren ein`,
        spark: `Blitz springt auf ${q.jumps} Gegner` }[q.kind];
      out.push(`<div class="tt-arrow tt-arrow-${q.kind}">${A.icon} ${A.name}: <b>${q.chance} %</b> – ${what}</div>`);
    } else out.push('<div class="tt-small">Normale Pfeile (kein Pfeiltyp)</div>');
    out.push('<div class="tt-small">Nur zusammen mit einem Bogen</div>');
  }
  if (p && fam && !isFamiliar(item, p.familiar)) {
    out.push(`<div class="tt-unfamiliar">Weniger Schaden: Waffe nicht vertraut <small>(${fam.name} geben dir kein +${FAMILIARITY.bonus} %)</small></div>`);
  } else if (p && fam && item.slot === 'weapon') {
    out.push(`<div class="tt-familiar">Vertraut: +${FAMILIARITY.bonus} % Schaden</div>`);
  }
  return out;
}
