import { iconHtml } from './Icons.js';
import { UiScale } from '../systems/UiScale.js';
import { requiredLevel } from '../data/scaling.js';
import { FocusNav } from './FocusNav.js';
import { RARITIES, INVENTORY, SHOP } from '../data/items.js';
import { itemScore } from '../systems/Items.js';
import { itemTooltipHtml } from './InventoryScreen.js';

/**
 * Schmied (Kaufen/Verkaufen) und Lagertruhe (Einlagern/Herausnehmen).
 * Links: Angebot bzw. Truhe · Rechts: eigener Rucksack · Unten: Tooltip mit Vergleich.
 *   Schmied:     A auf Angebot = Kaufen-Menü, A im Rucksack = Verkaufen-Menü
 *   Lagertruhe:  A verschiebt den Gegenstand sofort auf die andere Seite
 */
export class ShopScreen {
  constructor(root, input, hud, { onChange, onClose, sound }) {
    this.input = input; this.hud = hud;
    this.onChange = onChange; this.onClose = onClose; this.sound = sound;
    this.nav = new FocusNav(input);
    this.nav.onBack = () => (this.menuOpen ? this._closeMenu() : this.close());
    this.el = document.createElement('div');
    this.el.className = 'inv shop';
    this.el.style.display = 'none';
    root.appendChild(this.el);
    this.isOpen = false;

    this.el.addEventListener('click', (ev) => {
      const b = ev.target.closest('button');
      if (!b) return;
      if (b.dataset.menu) { this._menuAction(b.dataset.menu); return; }
      if (b.dataset.side) {
        // Touch: erstes Tippen zeigt die Werte, zweites Tippen öffnet Kaufen/Verkaufen
        if (this.input.mode === 'touch' && this.nav.current !== b) { this.nav.focus(b); this._tooltip(b); return; }
        this._pick(b.dataset.side, +b.dataset.i, b);
      }
    });
    this.el.addEventListener('mouseover', (ev) => {
      const b = ev.target.closest('button[data-side]');
      if (b && !this.menuOpen) this._tooltip(b);
    });
  }

  /**
   * @param mode   'smith' (Laden: kaufen/verkaufen) | 'stash'
   * @param list   Array mit dem Angebot (smith) bzw. Truhenfeldern (stash) – wird direkt verändert
   * @param look   eigener Titel/Untertitel eines Ladens, z. B. { title: ':basket: Händlerin Samira', sub: '…' }
   */
  open(mode, player, list, look = null) {
    this.mode = mode; this.player = player; this.list = list; this.look = look;
    this.isOpen = true; this.menuOpen = false;
    this.el.style.display = '';
    this._render();
    this.nav.setRoot(this.el.querySelector('.inv-main'), this.el.querySelector('[data-side="left"][data-i="0"]'));
    this._tooltip(this.nav.current);
  }

  close() {
    this.isOpen = false; this.menuOpen = false;
    this.el.style.display = 'none';
    this.onClose();
  }

  price(item) { return Math.round(item.value * SHOP.buyFactor); }

  _slot(item, side, i) {
    if (!item) return `<button class="slot-btn empty" data-nav data-side="${side}" data-i="${i}"><span class="ic"></span></button>`;
    const p = this.player;
    let arrow = '';
    if (!p.inventory.canEquip(item, p.classId)) arrow = '<span class="arrow no">:no:</span>';
    else if (requiredLevel(item) > p.level) arrow = '<span class="arrow no">:lock:</span>';
    else {
      const diff = itemScore(item) - itemScore(p.inventory.equipment[p.inventory.targetSlot(item)]);
      if (diff > 0.5) arrow = '<span class="arrow up">:arr_up:</span>';
      else if (diff < -0.5) arrow = '<span class="arrow down">:arr_down:</span>';
    }
    const price = side === 'left' && this.mode === 'smith'
      ? `<span class="slot-price ${p.inventory.gold < this.price(item) ? 'poor' : ''}">${this.price(item)}</span>` : '';
    return `<button class="slot-btn r-${item.rarity}" data-nav data-side="${side}" data-i="${i}"
      style="--rc:${RARITIES[item.rarity].color}">${iconHtml(item, 54)}${arrow}${price}</button>`;
  }

  _render() {
    const inv = this.player.inventory;
    const smith = this.mode === 'smith';
    const leftCols = smith ? 5 : INVENTORY.columns;
    this.el.innerHTML = `
      <div class="inv-main">
        <div class="inv-left shop-left">
          <h2>${this.look?.title || (smith ? ':hammer: Schmied Bruno' : ':crate: Lagertruhe')}</h2>
          <div class="shop-sub">${this.look?.sub || (smith ? 'Neue Ware nach jedem Ausflug in den Wald!' : 'Hier ist alles sicher aufbewahrt.')}</div>
          <div class="bag-grid" style="grid-template-columns: repeat(${leftCols}, 1fr)">
            ${this.list.map((it, i) => this._slot(it, 'left', i)).join('')}</div>
        </div>
        <div class="inv-right">
          <h2>:backpack: Rucksack <span class="inv-gold">:coin: ${inv.gold}</span></h2>
          <div class="bag-grid" style="grid-template-columns: repeat(${INVENTORY.columns}, 1fr)">
            ${inv.bag.map((it, i) => this._slot(it, 'bag', i)).join('')}</div>
          <div class="tooltip"></div>
        </div>
      </div>
      <div class="inv-menu"></div>
      <div class="inv-hint"><span>${this.hud.btn('nav')} Auswählen</span>
        <span>${this.hud.btn('confirm')} ${smith ? 'Kaufen / Verkaufen' : 'Verschieben'}</span>
        <span>${this.hud.btn('back')} Zurück</span></div>`;
  }

  _itemOf(side, i) { return side === 'left' ? this.list[i] : this.player.inventory.bag[i]; }

  _tooltip(btn) {
    const tip = this.el.querySelector('.tooltip');
    if (!btn || !tip || !btn.dataset.side) return;
    const item = this._itemOf(btn.dataset.side, +btn.dataset.i);
    if (!item) { tip.innerHTML = '<div class="tt-empty">Leeres Feld</div>'; return; }
    let extra = '';
    if (this.mode === 'smith') {
      extra = btn.dataset.side === 'left'
        ? `<div class="tt-value">Preis: ${this.price(item)} :coin:</div>`
        : `<div class="tt-value">Verkaufen für: ${item.value} :coin:</div>`;
    }
    tip.innerHTML = itemTooltipHtml(item, { other: this.player.inventory.equipment[this.player.inventory.targetSlot(item)] }, this.player, extra);
  }

  /** A auf einem Feld */
  _pick(side, i, btn) {
    const item = this._itemOf(side, i);
    if (!item) return;
    const inv = this.player.inventory;
    if (this.mode === 'stash') {
      // Sofort verschieben
      if (side === 'left') {
        if (!inv.add(item)) { this.hud.toast('Dein Rucksack ist voll! :backpack:'); this.sound('error'); return; }
        this.list[i] = null;
      } else {
        const free = this.list.indexOf(null);
        if (free < 0) { this.hud.toast('Die Truhe ist voll! :crate:'); this.sound('error'); return; }
        this.list[free] = item; inv.bag[i] = null;
      }
      this.sound('click');
      this._refresh(side, i);
      return;
    }
    // Schmied: Bestätigungsmenü
    this.menuTarget = { side, i };
    const opts = side === 'left'
      ? [['buy', `:coin: Kaufen (${this.price(item)})`], ['cancel', ':back: Zurück']]
      : [['sell', `:coin: Verkaufen (+${item.value})`], ['cancel', ':back: Zurück']];
    const menu = this.el.querySelector('.inv-menu');
    menu.innerHTML = `<div class="menu-title" style="color:${RARITIES[item.rarity].color}">${item.name}</div>` +
      opts.map(([k, t]) => `<button class="menu-btn" data-nav data-menu="${k}">${t}</button>`).join('');
    const r = btn.getBoundingClientRect();
    menu.style.left = `${Math.min(UiScale.vw - 300, UiScale.hudX(r.right) + 8)}px`;
    menu.style.top = `${Math.max(8, Math.min(UiScale.vh - 200, UiScale.hudY(r.top)))}px`;
    menu.classList.add('show');
    this.menuOpen = true;
    this.nav.setRoot(menu);
  }

  _menuAction(kind) {
    const { side, i } = this.menuTarget;
    const inv = this.player.inventory, item = this._itemOf(side, i);
    if (kind === 'buy') {
      const cost = this.price(item);
      if (inv.gold < cost) { this.hud.toast('Nicht genug Gold! :coin:'); this.sound('error'); }
      else if (!inv.add(item)) { this.hud.toast('Dein Rucksack ist voll! :backpack:'); this.sound('error'); }
      else { inv.gold -= cost; this.list[i] = null; this.hud.toast(`${item.name} gekauft!`); this.sound('coin'); }
    } else if (kind === 'sell') {
      inv.bag[i] = null; inv.gold += item.value;
      this.list.push(item); // Verkauftes kann man zurückkaufen
      this.hud.toast(`Verkauft für ${item.value} :coin:`); this.sound('coin');
    }
    this._closeMenu();
  }

  _closeMenu() {
    this.menuOpen = false;
    this.el.querySelector('.inv-menu').classList.remove('show');
    const t = this.menuTarget;
    this._refresh(t.side, t.i);
  }

  _refresh(side, i) {
    // Lücken im Angebot entfernen, damit die Ware zusammenrückt
    if (this.mode === 'smith') for (let k = this.list.length - 1; k >= 0; k--) if (!this.list[k]) this.list.splice(k, 1);
    this.onChange();
    this._render();
    const sel = this.el.querySelector(`[data-side="${side}"][data-i="${Math.min(i, side === 'left' ? Math.max(0, this.list.length - 1) : i)}"]`);
    this.nav.setRoot(this.el.querySelector('.inv-main'), sel);
    this._tooltip(this.nav.current);
  }

  update(dt) {
    const before = this.nav.current;
    this.nav.update(dt);
    if (this.nav.current !== before && !this.menuOpen) this._tooltip(this.nav.current);
    if (this.isOpen && !this.menuOpen && this.input.pressed('inventory')) this.close();
  }
}
