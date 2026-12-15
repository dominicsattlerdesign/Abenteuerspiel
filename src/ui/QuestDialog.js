/**
 * Auftrags-Dialog auf Pergament: Porträt (aus dem 3D-Modell gerendert), Name,
 * Text erscheint Buchstabe für Buchstabe (A überspringt), darunter Knöpfe
 * („Annehmen“ / „Später“ …). Links/Rechts wählt, A bestätigt, B = letzter Knopf.
 */
export class QuestDialog {
  constructor(root, input, hud) {
    this.input = input; this.hud = hud;
    this.el = document.createElement('div');
    this.el.className = 'qdialog';
    this.el.style.display = 'none';
    this.el.innerHTML = `
      <div class="qd-sheet">
        <div class="qd-portrait"><img alt=""><div class="qd-ph"></div></div>
        <div class="qd-main">
          <div class="qd-head"><span class="qd-name"></span><span class="qd-quest"></span></div>
          <div class="qd-text"></div>
          <div class="qd-extra"></div>
          <div class="qd-buttons"></div>
        </div>
      </div>`;
    root.appendChild(this.el);
    this.q = (s) => this.el.querySelector(s);
    this.isOpen = false;
  }

  /**
   * opts: { name, icon, portrait (dataURL|null), questTitle, text, extra (HTML, nach dem Tippen),
   *         buttons: [{ label, action, primary }], sound(name) }
   */
  open(opts) {
    this.opts = opts;
    this.isOpen = true;
    this.el.style.display = '';
    const img = this.q('.qd-portrait img'), ph = this.q('.qd-ph');
    img.style.display = opts.portrait ? '' : 'none';
    if (opts.portrait) img.src = opts.portrait;
    ph.style.display = opts.portrait ? 'none' : '';
    ph.textContent = opts.icon || '🙂';
    this.q('.qd-name').textContent = `${opts.icon || ''} ${opts.name}`;
    this.q('.qd-quest').innerHTML = opts.questTitle ? `📜 ${opts.questTitle}` : '';
    this.full = opts.text;
    this.shown = 0;
    this.q('.qd-text').textContent = '';
    this.q('.qd-extra').innerHTML = '';
    this.q('.qd-extra').style.display = 'none';
    this.sel = Math.max(0, opts.buttons.findIndex((b) => b.primary));
    this._renderButtons(false);
    this.tick = 0;
  }

  close() { this.isOpen = false; this.el.style.display = 'none'; }

  get typing() { return this.shown < this.full.length; }

  _renderButtons(on) {
    const wrap = this.q('.qd-buttons');
    wrap.innerHTML = this.opts.buttons.map((b, i) =>
      `<button class="qd-btn ${i === this.sel ? 'sel' : ''} ${b.primary ? 'primary' : ''}" data-i="${i}">${b.label}</button>`).join('') +
      `<span class="qd-hint">${this.hud.btn('confirm')} ${on ? 'wählen' : 'überspringen'}</span>`;
    wrap.style.opacity = on ? 1 : 0.45;
    wrap.querySelectorAll('.qd-btn').forEach((b) => b.addEventListener('click', () => {
      if (this.typing) { this._finishTyping(); return; }
      this.sel = +b.dataset.i; this._activate();
    }));
  }

  _finishTyping() {
    this.shown = this.full.length;
    this.q('.qd-text').textContent = this.full;
    if (this.opts.extra) { this.q('.qd-extra').innerHTML = this.opts.extra; this.q('.qd-extra').style.display = ''; }
    this._renderButtons(true);
  }

  _activate() {
    const b = this.opts.buttons[this.sel];
    this.opts.sound?.('click');
    b?.action();
  }

  update(dt) {
    if (!this.isOpen) return;
    const inp = this.input;
    if (this.typing) {
      this.tick += dt;
      const speed = 55;   // Zeichen pro Sekunde
      const before = this.shown;
      this.shown = Math.min(this.full.length, Math.floor(this.tick * speed));
      if (this.shown !== before) {
        this.q('.qd-text').textContent = this.full.slice(0, this.shown);
        if (this.shown % 4 === 0 && /\S/.test(this.full[this.shown - 1] || '')) this.opts.sound?.('talk');
      }
      if (!this.typing) this._finishTyping();
      if (inp.pressed('confirm') || inp.pressed('attack') || inp.pressed('interact')) this._finishTyping();
      return;
    }
    const n = this.opts.buttons.length;
    const step = (inp.pressed('right') || inp.pressed('down') ? 1 : 0) - (inp.pressed('left') || inp.pressed('up') ? 1 : 0);
    if (step) { this.sel = (this.sel + step + n) % n; this._renderButtons(true); this.opts.sound?.('nav'); }
    if (inp.pressed('confirm') || inp.pressed('interact')) this._activate();
    else if (inp.pressed('back')) { this.sel = n - 1; this._activate(); }
  }
}
