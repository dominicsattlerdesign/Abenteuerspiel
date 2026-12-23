import { CLASSES, CLASS_ORDER, PALETTES, RANDOM_NAMES } from '../data/classes.js';
import { FocusNav } from './FocusNav.js';
import { BODIES, HAIR_STYLES, CLASS_NAMES, CLASS_LOOK_DEFAULTS } from '../data/heroes.js';

const MAX_NAME = 12;
const KEY_ROWS = [
  ['A', 'B', 'C', 'D', 'E', 'F', 'G', 'H', 'I', 'J'],
  ['K', 'L', 'M', 'N', 'O', 'P', 'Q', 'R', 'S', 'T'],
  ['U', 'V', 'W', 'X', 'Y', 'Z', 'Ä', 'Ö', 'Ü', 'ß'],
];

const hex = (n) => `#${n.toString(16).padStart(6, '0')}`;

/**
 * Charaktererstellung: Name (Bildschirmtastatur), Klasse, Farben.
 * Komplett per Controller bedienbar (Steuerkreuz/Stick + A/B), alternativ Maus/Tastatur.
 * Ruft onChange(auswahl) für die 3D-Vorschau und onDone(auswahl) am Ende auf.
 */
export class CharacterCreation {
  constructor(root, input, { onChange, onDone }) {
    this.input = input;
    this.onChange = onChange; this.onDone = onDone;
    this.nav = new FocusNav(input);
    this.choice = { name: '', classId: 'knight', colors: { ...CLASSES.knight.defaultColors }, ...CLASS_LOOK_DEFAULTS.knight };
    this.keyboardOpen = false;
    this.upper = true;

    this.el = document.createElement('div');
    this.el.className = 'creation';
    root.appendChild(this.el);
    this._render();
    this._applyClassDefaults('knight');
    this.nav.setRoot(this.el, this.el.querySelector('[data-class="knight"]'));
    this.nav.onBack = () => { if (this.keyboardOpen) this._deleteChar(); };
  }

  _render() {
    const classCards = CLASS_ORDER.map((id) => {
      const c = CLASSES[id];
      return `<button class="class-card" data-nav data-class="${id}">
        <div class="cc-icon">${c.icon}</div>
        <div class="cc-name">${CLASS_NAMES[id]?.[this.choice?.body || 'm'] || c.name}</div>
        <div class="cc-stats">:heart: ${c.stats.maxHealth} &nbsp; :mana: ${c.stats.maxMana}</div>
      </button>`;
    }).join('');
    const swatches = (kind, label) => `
      <div class="swatch-row"><div class="swatch-label">${label}</div>
        ${PALETTES[kind].map((col, i) =>
          `<button class="swatch" data-nav data-kind="${kind}" data-i="${i}" style="background:${hex(col)}"></button>`).join('')}
      </div>`;
    const keys = KEY_ROWS.map((row) => `<div class="osk-row">${row.map((k) =>
      `<button class="osk-key" data-nav data-key="${k}">${k}</button>`).join('')}</div>`).join('');

    this.el.innerHTML = `
      <div class="creation-panel">
        <h1>:sparkle: Erschaffe deine Heldenfigur :sparkle:</h1>
        <div class="section-title">Name</div>
        <div class="name-row">
          <button class="name-field" data-nav data-act="name"><span class="name-text"></span></button>
          <button class="small-btn" data-nav data-act="random" title="Zufallsname">:dice:</button>
        </div>
        <div class="section-title">Klasse</div>
        <div class="class-grid">${classCards}</div>
        <div class="section-title">Aussehen</div>
        <div class="swatch-row"><div class="swatch-label">Figur</div>
          ${BODIES.map((b) => `<button class="chip" data-nav data-body="${b.id}">${b.icon} ${b.label}</button>`).join('')}
        </div>
        <div class="swatch-row"><div class="swatch-label">Frisur</div>
          ${HAIR_STYLES.map((h) => `<button class="chip" data-nav data-hairstyle="${h.id}">${h.label}</button>`).join('')}
        </div>
        ${swatches('skin', 'Haut')}
        ${swatches('hair', 'Haare')}
        ${swatches('cloth', 'Kleidung')}
        <button class="start-btn" data-nav data-act="start">Los geht's! :arr_right:</button>
      </div>
      <div class="class-info"></div>
      <div class="creation-hint"></div>
      <div class="osk">
        <div class="osk-box">
          <div class="osk-title">Wie heißt deine Figur?</div>
          <div class="osk-display"><span class="osk-text"></span><span class="caret">|</span></div>
          ${keys}
          <div class="osk-row">
            <button class="osk-key wide" data-nav data-key="shift">:arr_up: Groß/klein</button>
            <button class="osk-key wide" data-nav data-key="-">-</button>
            <button class="osk-key wide" data-nav data-key="space">Leerzeichen</button>
            <button class="osk-key wide" data-nav data-key="del">:erase: Löschen</button>
            <button class="osk-key wide ok" data-nav data-key="ok">:confirm: Fertig</button>
          </div>
        </div>
      </div>`;

    // Klicks (kommen von Maus ODER vom Controller über FocusNav -> click())
    this.el.addEventListener('click', (ev) => {
      const b = ev.target.closest('button');
      if (!b) return;
      if (b.dataset.class) this._applyClassDefaults(b.dataset.class);
      else if (b.dataset.kind) { this.choice.colors[b.dataset.kind] = +b.dataset.i; this._update(); }
      else if (b.dataset.body) { this.choice.body = b.dataset.body; this._update(); }
      else if (b.dataset.hairstyle) { this.choice.hairStyle = b.dataset.hairstyle; this._update(); }
      else if (b.dataset.act === 'random') this._randomName();
      else if (b.dataset.act === 'name') this._openKeyboard();
      else if (b.dataset.act === 'start') this._finish();
      else if (b.dataset.key) this._key(b.dataset.key);
    });
  }

  _applyClassDefaults(id) {
    this.choice.classId = id;
    this.choice.colors = { ...CLASSES[id].defaultColors };
    Object.assign(this.choice, CLASS_LOOK_DEFAULTS[id]);
    this._update();
  }

  _randomName() {
    let n;
    do n = RANDOM_NAMES[Math.floor(Math.random() * RANDOM_NAMES.length)]; while (n === this.choice.name);
    this.choice.name = n;
    this._update();
  }

  /** Auswahl in der Oberfläche markieren und Vorschau aktualisieren */
  _update() {
    const c = this.choice, def = CLASSES[c.classId];
    this.el.querySelectorAll('.class-card').forEach((b) => b.classList.toggle('selected', b.dataset.class === c.classId));
    this.el.querySelectorAll('.swatch').forEach((b) => b.classList.toggle('selected', c.colors[b.dataset.kind] === +b.dataset.i));
    this.el.querySelectorAll('[data-body]').forEach((b) => b.classList.toggle('selected', b.dataset.body === c.body));
    this.el.querySelectorAll('[data-hairstyle]').forEach((b) => b.classList.toggle('selected', b.dataset.hairstyle === c.hairStyle));
    this.el.querySelectorAll('.class-card').forEach((b) => {
      b.querySelector('.cc-name').textContent = CLASS_NAMES[b.dataset.class][c.body];
    });
    this.el.querySelector('.name-text').textContent = c.name || '— Namen eingeben —';
    this.el.querySelector('.name-text').classList.toggle('empty', !c.name);
    this.el.querySelector('.osk-text').textContent = c.name;
    this.el.querySelector('.class-info').innerHTML = `
      <div class="ci-title">${def.icon} ${CLASS_NAMES[c.classId][c.body]}</div>
      <div class="ci-desc">${def.description}</div>
      <div class="ci-weapon">Startwaffe: <b>${def.weapon}</b></div>
      <div class="ci-skills"><div class="ci-skill">Startfähigkeit: <span>${def.skills[0].icon}</span> <b>${def.skills[0].name}</b></div>
        <div class="ci-more">Im Skilltree freischalten: ${def.skills.slice(1).map((s) => s.icon).join(' ')}</div></div>`;
    this.onChange(this.result());
  }

  /** Auswahl mit echten Farbwerten */
  result() {
    const c = this.choice;
    return {
      name: c.name.trim() || 'Funkel',
      classId: c.classId,
      colors: { skin: PALETTES.skin[c.colors.skin], hair: PALETTES.hair[c.colors.hair], cloth: PALETTES.cloth[c.colors.cloth],
        body: c.body, hairStyle: c.hairStyle },
    };
  }

  // --- Bildschirmtastatur -------------------------------------------------
  _openKeyboard() {
    this.keyboardOpen = true;
    this.upper = this.choice.name.length === 0;
    this._updateKeys();
    this.el.classList.add('osk-open');
    this.nav.setRoot(this.el.querySelector('.osk'), this.el.querySelector('[data-key="A"]'));
    // Auf echter Tastatur darf man einfach tippen
    this.input.onText = (e) => {
      if (e.key === 'Enter') { this._closeKeyboard(); return true; }
      if (e.key === 'Backspace') { this._deleteChar(); return true; }
      if (e.key.length === 1 && /[a-zA-ZäöüÄÖÜß \-]/.test(e.key)) { this._addChar(e.key); return true; }
      return false;
    };
  }

  _closeKeyboard() {
    this.keyboardOpen = false;
    this.input.onText = null;
    this.el.classList.remove('osk-open');
    this.nav.setRoot(this.el, this.el.querySelector('[data-act="name"]'));
  }

  _updateKeys() {
    this.el.querySelectorAll('.osk-key').forEach((b) => {
      const k = b.dataset.key;
      if (k.length === 1 && k !== '-' && k !== 'ß') b.textContent = this.upper ? k : k.toLowerCase();
    });
  }

  _addChar(ch) {
    if (this.choice.name.length >= MAX_NAME) return;
    this.choice.name += ch;
    if (this.upper && /[A-ZÄÖÜ]/i.test(ch)) { this.upper = false; this._updateKeys(); } // danach klein weiter
    this._update();
  }

  _deleteChar() {
    this.choice.name = this.choice.name.slice(0, -1);
    if (!this.choice.name) { this.upper = true; this._updateKeys(); }
    this._update();
  }

  _key(k) {
    if (k === 'ok') this._closeKeyboard();
    else if (k === 'del') this._deleteChar();
    else if (k === 'shift') { this.upper = !this.upper; this._updateKeys(); }
    else if (k === 'space') { if (this.choice.name && !this.choice.name.endsWith(' ')) this._addChar(' '); }
    else this._addChar(this.upper ? k : k.toLowerCase());
  }

  _finish() {
    if (!this.choice.name.trim()) this._randomName(); // ohne Namen: einen schönen Zufallsnamen geben
    this.el.remove();
    this.input.onText = null;
    this.onDone(this.result());
  }

  /** Tastenhinweise passend zum Gerät */
  setHint(html) { this.el.querySelector('.creation-hint').innerHTML = html; }

  update(dt) {
    this.nav.update(dt);
  }
}
