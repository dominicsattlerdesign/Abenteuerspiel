/**
 * Verspielte Soundeffekte, komplett mit der Web Audio API erzeugt (keine Dateien).
 * Browser erlauben Ton erst nach einer Nutzeraktion – wir starten beim ersten Tastendruck/Klick.
 * In Phase 9 kommen Musik und mehr Effekte dazu.
 */
export class Audio {
  constructor() {
    this.ctx = null;
    this.volume = 0.35;
    const unlock = () => this._ensure();
    addEventListener('keydown', unlock);
    addEventListener('mousedown', unlock);
    addEventListener('touchstart', unlock);
  }

  _ensure() {
    if (!this.ctx) {
      const AC = window.AudioContext || window.webkitAudioContext;
      if (!AC) return null;
      this.ctx = new AC();
      this.master = this.ctx.createGain();
      this.master.gain.value = this.volume;
      this.master.connect(this.ctx.destination);
    }
    if (this.ctx.state === 'suspended') this.ctx.resume().catch(() => {});
    return this.ctx;
  }

  /** Einzelner Ton mit Hüllkurve */
  _tone(freq, start, dur, { type = 'sine', vol = 0.5, slide = 0 } = {}) {
    const c = this.ctx;
    const o = c.createOscillator(), g = c.createGain();
    o.type = type;
    o.frequency.setValueAtTime(freq, start);
    if (slide) o.frequency.exponentialRampToValueAtTime(Math.max(30, freq * slide), start + dur);
    g.gain.setValueAtTime(0.0001, start);
    g.gain.exponentialRampToValueAtTime(vol, start + 0.01);
    g.gain.exponentialRampToValueAtTime(0.0001, start + dur);
    o.connect(g); g.connect(this.master);
    o.start(start); o.stop(start + dur + 0.02);
  }

  play(name) {
    const c = this._ensure();
    if (!c || c.state !== 'running') return;
    const t = c.currentTime;
    switch (name) {
      case 'levelUp': // fröhliche Fanfare: C-E-G-C
        [523, 659, 784, 1047].forEach((f, i) => this._tone(f, t + i * 0.11, 0.35, { type: 'triangle', vol: 0.4 }));
        [1319, 1568].forEach((f, i) => this._tone(f, t + 0.5 + i * 0.08, 0.5, { type: 'sine', vol: 0.25 }));
        break;
      case 'coin':
        this._tone(988, t, 0.08, { type: 'square', vol: 0.12 });
        this._tone(1319, t + 0.07, 0.18, { type: 'square', vol: 0.12 });
        break;
      case 'pickup':
        this._tone(660, t, 0.12, { type: 'triangle', vol: 0.3, slide: 1.5 });
        break;
      case 'chest':
        [392, 494, 587, 784, 988].forEach((f, i) => this._tone(f, t + i * 0.06, 0.25, { type: 'triangle', vol: 0.3 }));
        break;
      case 'hit':
        this._tone(220 + Math.random() * 60, t, 0.08, { type: 'square', vol: 0.08, slide: 0.5 });
        break;
      case 'hurt':
        this._tone(330, t, 0.18, { type: 'sawtooth', vol: 0.12, slide: 0.5 });
        break;
      case 'poof': // Gegner verpufft
        this._tone(500, t, 0.25, { type: 'sine', vol: 0.2, slide: 2.2 });
        break;
      case 'unlock': // neue Fähigkeit
        [784, 988, 1175, 1568].forEach((f, i) => this._tone(f, t + i * 0.09, 0.4, { type: 'sine', vol: 0.3 }));
        break;
      case 'roar': // Königin brüllt (tief, rutschend – eher lustig als gruselig)
        this._tone(180, t, 0.7, { type: 'sawtooth', vol: 0.18, slide: 0.45 });
        this._tone(240, t + 0.05, 0.6, { type: 'square', vol: 0.08, slide: 0.5 });
        break;
      case 'thump': // schwere Landung
        this._tone(90, t, 0.35, { type: 'sine', vol: 0.45, slide: 0.4 });
        break;
      case 'web': // Netzschuss
        this._tone(900, t, 0.15, { type: 'triangle', vol: 0.12, slide: 0.4 });
        break;
      case 'victory': // große Siegesfanfare
        [523, 659, 784, 1047, 784, 1047, 1319].forEach((f, i) => this._tone(f, t + i * 0.15, 0.45, { type: 'triangle', vol: 0.35 }));
        [262, 330, 392, 523].forEach((f) => this._tone(f, t + 1.05, 1.2, { type: 'sine', vol: 0.2 }));
        break;
      case 'firework':
        this._tone(300 + Math.random() * 600, t, 0.3, { type: 'sine', vol: 0.12, slide: 2.5 });
        break;
      case 'click':
        this._tone(880, t, 0.05, { type: 'triangle', vol: 0.15 });
        break;
      case 'error':
        this._tone(200, t, 0.15, { type: 'square', vol: 0.1 });
        break;
    }
  }
}
