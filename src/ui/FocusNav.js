/**
 * Fokus-Navigation für alle Menüs – per Steuerkreuz, linkem Stick,
 * Pfeiltasten oder Maus. Bedienbare Elemente tragen das Attribut `data-nav`.
 * Der Fokus springt räumlich zum nächsten Element in Pfeilrichtung und wird
 * mit einem dicken, leuchtenden Rahmen (CSS-Klasse .focused) angezeigt.
 */
export class FocusNav {
  constructor(input) {
    this.input = input;
    this.root = null;
    this.items = [];
    this.current = null;
    this.repeat = 0;      // Wiederholung beim Gedrückthalten des Sticks
    this.lastDir = null;
    this.onBack = null;
  }

  /** Neue Elemente übernehmen (z. B. wenn ein Menü geöffnet wird) */
  setRoot(root, preferred) {
    this.root = root;
    this.refresh();
    this.focus(preferred && this.items.includes(preferred) ? preferred : this.items[0]);
  }

  refresh() {
    this.items = [...this.root.querySelectorAll('[data-nav]')].filter((el) => !el.disabled && el.offsetParent !== null);
    for (const el of this.items) {
      if (!el._navHooked) {
        el._navHooked = true;
        // Touch löst nach dem Tippen auch Maus-Ereignisse aus: dort wählt erst das Tippen selbst aus
        el.addEventListener('mouseenter', () => { if (this.input.mode !== 'touch') this.focus(el); });
      }
    }
  }

  focus(el) {
    if (!el) return;
    if (this.current && this.current !== el && this.current.isConnected) FocusNav.onMove?.(); // leiser Klick
    if (this.current) this.current.classList.remove('focused');
    this.current = el;
    el.classList.add('focused');
    el.scrollIntoView?.({ block: 'nearest' });
  }

  /** Nächstes Element in Richtung (dx, dy) suchen */
  move(dx, dy) {
    if (!this.current) { this.focus(this.items[0]); return; }
    const a = this.current.getBoundingClientRect();
    const ax = a.left + a.width / 2, ay = a.top + a.height / 2;
    let best = null, bestScore = Infinity;
    for (const el of this.items) {
      if (el === this.current) continue;
      const b = el.getBoundingClientRect();
      const bx = b.left + b.width / 2, by = b.top + b.height / 2;
      const along = (bx - ax) * dx + (by - ay) * dy;   // Abstand in Pfeilrichtung
      if (along <= 4) continue;
      const side = Math.abs((bx - ax) * dy) + Math.abs((by - ay) * dx); // seitlicher Versatz
      // Liegt das Element in derselben Zeile/Spalte (Überlappung quer zur Richtung)?
      const overlap = dx !== 0
        ? b.top < a.bottom && b.bottom > a.top
        : b.left < a.right && b.right > a.left;
      if (!overlap && side > along) continue; // nur innerhalb eines 45°-Kegels suchen
      const score = overlap ? along : along + side * 2.5 + 1000;
      if (score < bestScore) { bestScore = score; best = el; }
    }
    if (best) this.focus(best);
  }

  update(dt) {
    const inp = this.input;
    let dir = null;
    if (inp.pressed('up')) dir = [0, -1];
    else if (inp.pressed('down')) dir = [0, 1];
    else if (inp.pressed('left')) dir = [-1, 0];
    else if (inp.pressed('right')) dir = [1, 0];
    if (dir) this.move(...dir);

    // Stick: einmal sofort, dann mit Wiederholung
    const { x, y } = inp.stick;
    let sdir = null;
    if (Math.hypot(x, y) > 0.55) sdir = Math.abs(x) > Math.abs(y) ? [Math.sign(x), 0] : [0, -Math.sign(y)];
    const key = sdir ? sdir.join() : null;
    if (key !== this.lastDir) {
      this.lastDir = key;
      if (sdir) { this.move(...sdir); this.repeat = 0.4; }
    } else if (sdir) {
      this.repeat -= dt;
      if (this.repeat <= 0) { this.move(...sdir); this.repeat = 0.13; }
    }

    if (inp.pressed('confirm') && this.current) this.current.click();
    if (inp.pressed('back') && this.onBack) this.onBack();
  }
}
