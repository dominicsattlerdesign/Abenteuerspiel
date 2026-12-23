import { FocusNav } from './FocusNav.js';
import { TOUCH } from '../data/touch.js';

/**
 * Allgemeines Dialog-/Listenmenü, komplett mit dem Controller bedienbar.
 * Wird benutzt für: Pausenmenü, Titelbildschirm, Kräuterhexe, Gespräche mit Oma Linde,
 * Steuerungsübersicht.
 *
 *   menu.show({
 *     icon: ':potion_life:', title: 'Kräuterhexe Mathilda', text: 'Hallo!',      // text darf HTML enthalten
 *     options: [{ label: 'Kaufen', action: () => …, disabled: false, note: '15 :coin:' }],
 *     onBack: () => …,          // B/Esc (Standard: schließen)
 *     closeOn: ['pause'],       // weitere Tasten, die das Menü schließen
 *     focus: 0,                 // welche Option zuerst den Fokus hat
 *     variant: 'dialog' | 'title' | 'wide',
 *   });
 */
export class MenuScreen {
  constructor(root, input, hud) {
    this.input = input; this.hud = hud;
    this.nav = new FocusNav(input);
    this.nav.onBack = () => this.opts?.onBack ? this.opts.onBack() : this.close();
    this.el = document.createElement('div');
    this.el.className = 'menu-screen';
    this.el.style.display = 'none';
    root.appendChild(this.el);
    this.isOpen = false;
    this.onClose = null; // vom Spiel gesetzt

    this.el.addEventListener('click', (ev) => {
      const b = ev.target.closest('button[data-opt]');
      if (!b || b.disabled) return;
      const o = this.opts.options[+b.dataset.opt];
      o?.action?.();
    });
  }

  show(opts) {
    this.opts = opts;
    this.isOpen = true;
    this.el.style.display = '';
    this.el.className = `menu-screen v-${opts.variant || 'dialog'}`;
    const h = this.hud;
    const options = opts.options.map((o, i) => `<button class="mbtn" data-nav data-opt="${i}" ${o.disabled ? 'disabled' : ''}>
        <span>${o.label}</span>${o.note ? `<span class="mnote">${o.note}</span>` : ''}</button>`).join('');
    this.el.innerHTML = `<div class="mbox">
        ${opts.title ? `<div class="mtitle">${opts.icon ? `<span class="micon">${opts.icon}</span>` : ''}${opts.title}</div>` : ''}
        ${opts.text ? `<div class="mtext">${opts.text}</div>` : ''}
        <div class="mopts${opts.options.length >= TOUCH.menuTwoColumns ? ' many' : ''}">${options}</div>
      </div>
      <div class="inv-hint"><span>${h.btn('nav')} Auswählen</span><span>${h.btn('confirm')} OK</span>
        <span>${h.btn('back')} Zurück</span></div>`;
    const btns = [...this.el.querySelectorAll('button[data-opt]')];
    const want = btns[opts.focus ?? 0];
    this.nav.setRoot(this.el, want && !want.disabled ? want : btns.find((b) => !b.disabled));
  }

  close() {
    if (!this.isOpen) return;
    this.isOpen = false;
    this.el.style.display = 'none';
    this.onClose?.();
  }

  update(dt) {
    if (!this.isOpen) return;
    for (const a of this.opts.closeOn || []) if (this.input.pressed(a)) { this.close(); return; }
    this.nav.update(dt);
  }
}
