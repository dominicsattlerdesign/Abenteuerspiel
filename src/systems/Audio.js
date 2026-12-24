import { Settings } from './Settings.js';
import { MUSIC } from '../data/music.js';

/**
 * Verspielte Soundeffekte, komplett mit der Web Audio API erzeugt (keine Dateien).
 * Browser erlauben Ton erst nach einer Nutzeraktion – wir starten beim ersten Tastendruck,
 * Klick oder Controller-Knopf.
 *
 * Lautstärke-Kette:  Geräusche -> sfxBus ┐
 *                    Musik     -> musicBus ┴-> master -> Lautsprecher
 * (Lautstärken aus den Optionen: Settings.music / Settings.sfx)
 */
const SFX_BASE = 0.4; // Grundlautstärke der Geräusche

export class Audio {
  constructor() {
    this.ctx = null;
    const unlock = () => this.unlock();
    addEventListener('keydown', unlock);
    addEventListener('mousedown', unlock);
    addEventListener('touchstart', unlock);
  }

  /** Ton freischalten (ruft das Spiel auch bei Controller-Eingaben auf) */
  unlock() { return this._ensure(); }

  _ensure() {
    if (!this.ctx) {
      const AC = window.AudioContext || window.webkitAudioContext;
      if (!AC) return null;
      this.ctx = new AC();
      this.master = this.ctx.createGain();
      this.master.connect(this.ctx.destination);
      this.sfxBus = this.ctx.createGain(); this.sfxBus.connect(this.master);
      this.musicBus = this.ctx.createGain(); this.musicBus.connect(this.master);
      this.applyVolumes();
    }
    if (this.ctx.state === 'suspended') this.ctx.resume().catch(() => {});
    return this.ctx;
  }

  /** Lautstärken aus den Optionen übernehmen. `duck` < 1 macht die Musik leiser (Menüs). */
  applyVolumes(duck = this._duck ?? 1) {
    this._duck = duck;
    if (!this.ctx) return;
    const t = this.ctx.currentTime;
    this.sfxBus.gain.setTargetAtTime(Settings.get('sfx') * SFX_BASE, t, 0.05);
    this.musicBus.gain.setTargetAtTime(Settings.get('music') * MUSIC.volume * duck, t, 0.15);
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
    o.connect(g); g.connect(this._out || this.sfxBus);
    o.start(start); o.stop(start + dur + 0.02);
  }

  /** Rauschen mit wanderndem Filter (für „Wusch“-Geräusche) */
  _noiseSweep(start, dur, f0, f1, vol) {
    const c = this.ctx;
    if (!this._noiseBuf) {
      const b = c.createBuffer(1, c.sampleRate * 0.5, c.sampleRate), d = b.getChannelData(0);
      for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
      this._noiseBuf = b;
    }
    const s = c.createBufferSource(), f = c.createBiquadFilter(), g = c.createGain();
    s.buffer = this._noiseBuf;
    f.type = 'bandpass'; f.Q.value = 1.2;
    f.frequency.setValueAtTime(f0, start); f.frequency.exponentialRampToValueAtTime(f1, start + dur);
    g.gain.setValueAtTime(0.0001, start);
    g.gain.exponentialRampToValueAtTime(vol, start + dur * 0.3);
    g.gain.exponentialRampToValueAtTime(0.0001, start + dur);
    s.connect(f); f.connect(g); g.connect(this._out || this.sfxBus);
    s.start(start); s.stop(start + dur + 0.02);
  }

  /**
   * Endloses, gefiltertes Rauschen (z. B. plätschernder Brunnen).
   * Gibt { setGain(v), stop() } zurück; Lautstärke stellt das Spiel je nach Abstand ein.
   */
  loopNoise({ type = 'lowpass', freq = 1200, q = 0.7, gain = 0 } = {}) {
    const c = this._ensure();
    if (!c) return null;
    const len = c.sampleRate * 2, b = c.createBuffer(1, len, c.sampleRate), d = b.getChannelData(0);
    // „Plätschern“: Rauschen mit kleinen, zufälligen Lautstärke-Hüpfern
    let amp = 0.5;
    for (let i = 0; i < len; i++) {
      if (i % 600 === 0) amp = 0.35 + Math.random() * 0.65;
      d[i] = (Math.random() * 2 - 1) * amp;
    }
    const src = c.createBufferSource(), f = c.createBiquadFilter(), g = c.createGain();
    src.buffer = b; src.loop = true;
    f.type = type; f.frequency.value = freq; f.Q.value = q;
    g.gain.value = gain;
    src.connect(f); f.connect(g); g.connect(this.sfxBus);
    src.start();
    return {
      setGain: (v) => g.gain.setTargetAtTime(v, c.currentTime, 0.25),
      stop: () => { try { src.stop(); } catch (e) { /* schon gestoppt */ } g.disconnect(); },
    };
  }

  /** Geräusch abspielen. `vol` < 1 = leiser (z. B. weit weg) */
  play(name, vol = 1) {
    const c = this._ensure();
    if (!c || c.state !== 'running') return;
    const t = c.currentTime;
    this._out = null;
    if (vol < 0.999) {
      this._out = c.createGain();
      this._out.gain.value = Math.max(0, vol);
      this._out.connect(this.sfxBus);
      const out = this._out;
      setTimeout(() => out.disconnect(), 3000);
    }
    switch (name) {
      case 'clank': // Hammer auf Amboss: hell, metallisch
        this._tone(1250, t, 0.25, { type: 'square', vol: 0.06 });
        this._tone(1870, t, 0.35, { type: 'sine', vol: 0.12 });
        this._tone(2730, t, 0.2, { type: 'sine', vol: 0.06 });
        break;
      case 'block': // Schild fängt den Hieb ab: dumpfes Metall-„Klonk“
        this._tone(330, t, 0.18, { type: 'square', vol: 0.07 });
        this._tone(520, t, 0.3, { type: 'triangle', vol: 0.12 });
        this._tone(1240, t + 0.01, 0.16, { type: 'sine', vol: 0.05 });
        this._noiseSweep(t, 0.06, 2600, 900, 0.08);
        break;
      case 'equipMetal': // Rüstung/Waffe aus Metall anlegen: helles Klirren
        this._tone(1480, t, 0.18, { type: 'triangle', vol: 0.1 });
        this._tone(2210, t + 0.05, 0.22, { type: 'sine', vol: 0.08 });
        this._tone(1760, t + 0.12, 0.25, { type: 'sine', vol: 0.06 });
        this._noiseSweep(t, 0.08, 5000, 3000, 0.05);
        break;
      case 'equipLeather': // Leder knarzt
        this._tone(140, t, 0.18, { type: 'sawtooth', vol: 0.04, slide: 1.4 });
        this._noiseSweep(t + 0.02, 0.16, 900, 500, 0.09);
        break;
      case 'equipCloth': // Stoff raschelt
        this._noiseSweep(t, 0.22, 2600, 1400, 0.08);
        this._noiseSweep(t + 0.12, 0.16, 2000, 1200, 0.05);
        break;
      case 'flutter': // Vögel fliegen auf
        for (let i = 0; i < 5; i++) this._noiseSweep(t + i * 0.05, 0.1, 1800, 900, 0.1);
        break;
      case 'chirp': { // Waldvogel: kurze Triller, jedes Mal etwas anders (Amsel, Meise, Fink …)
        const kind = Math.floor(Math.random() * 4), base = 2200 + Math.random() * 1400;
        if (kind === 0) for (let i = 0; i < 3; i++) this._tone(base + i * 180, t + i * 0.09, 0.07, { vol: 0.05, slide: 1.25 });
        else if (kind === 1) { this._tone(base, t, 0.14, { vol: 0.05, slide: 0.7 }); this._tone(base * 1.2, t + 0.18, 0.1, { vol: 0.04, slide: 0.8 }); }
        else if (kind === 2) for (let i = 0; i < 5; i++) this._tone(base * (i % 2 ? 1.12 : 1), t + i * 0.055, 0.045, { vol: 0.035 });
        else { this._tone(base * 0.7, t, 0.22, { vol: 0.045, slide: 1.4 }); this._tone(base * 0.9, t + 0.25, 0.16, { vol: 0.035, slide: 0.75 }); }
        break;
      }
      case 'twig': // Ast knackt unter dem Fuß
        this._noiseSweep(t, 0.035, 4200, 1500, 0.2);
        this._noiseSweep(t + 0.05, 0.03, 3200, 1200, 0.12);
        this._tone(180, t, 0.05, { type: 'triangle', vol: 0.05 });
        break;
      case 'rustle': // Blätter/Farne rascheln
        this._noiseSweep(t, 0.25, 3000, 1800, 0.05);
        this._noiseSweep(t + 0.08, 0.2, 2400, 1500, 0.035);
        break;
      case 'gust': // Windböe in den Baumkronen: anschwellendes, tiefes Rauschen
        this._noiseSweep(t, 2.6, 380, 900, 0.07);
        this._noiseSweep(t + 0.6, 2.2, 600, 1400, 0.05);
        break;
      case 'splash': // Fisch springt
        this._noiseSweep(t, 0.18, 1600, 500, 0.12);
        this._tone(520, t + 0.02, 0.1, { vol: 0.05, slide: 1.6 });
        break;
      case 'hawk': // Falkenschrei hoch oben: langgezogenes, absinkendes „kiii-ah“
        this._tone(2600, t, 0.5, { vol: 0.04, slide: 0.62 });
        this._tone(2900, t + 0.02, 0.45, { vol: 0.02, slide: 0.6 });
        this._noiseSweep(t, 0.4, 3200, 1800, 0.015);
        break;
      case 'creak': // Windrad knarrt
        this._tone(140, t, 0.35, { type: 'sawtooth', vol: 0.025, slide: 1.3 });
        this._tone(190, t + 0.3, 0.25, { type: 'sawtooth', vol: 0.018, slide: 0.8 });
        break;
      case 'scurry': // Eidechse huscht davon: schnelles, leises Kratzen
        for (let i = 0; i < 4; i++) this._noiseSweep(t + i * 0.04, 0.03, 5200, 3000, 0.07);
        break;
      case 'squeak': // Präriehund: kurzer Warnpfiff
        this._tone(1800, t, 0.08, { vol: 0.05, slide: 1.3 });
        this._tone(2100, t + 0.1, 0.07, { vol: 0.04, slide: 0.9 });
        break;
      // --- Frostzinnen ---
      case 'crunch': { // Schritt im Schnee: kurzes, körniges Knirschen (jedes Mal etwas anders)
        const f = 1500 + Math.random() * 900;
        this._noiseSweep(t, 0.07, f * 1.6, f * 0.7, 0.09);
        this._noiseSweep(t + 0.03, 0.05, f, f * 0.5, 0.06);
        break;
      }
      case 'iceCrack': { // Eis knackt: heller, singender Riss mit tiefem Nachklang
        const f = 900 + Math.random() * 500;
        this._noiseSweep(t, 0.05, 6000, 2400, 0.12);
        this._tone(f, t + 0.01, 0.4, { vol: 0.035, slide: 0.55 });
        this._tone(f * 2.3, t + 0.02, 0.3, { vol: 0.02, slide: 0.5 });
        this._tone(110, t + 0.03, 0.5, { type: 'triangle', vol: 0.05, slide: 0.8 });
        break;
      }
      case 'avalanche': // ferne Lawine: langes, tiefes Grollen
        this._noiseSweep(t, 3.2, 160, 70, 0.12);
        this._noiseSweep(t + 0.4, 2.6, 260, 90, 0.07);
        this._tone(48, t + 0.2, 2.4, { type: 'triangle', vol: 0.07, slide: 0.85 });
        break;
      // --- Frostgegner (Gebiet 3) ---
      case 'yetiRoar': { // Schneebestie brüllt und trommelt auf die Brust: tiefes, raues „Hrooaa“ + dumpfe Schläge
        this._tone(150, t, 0.75, { type: 'sawtooth', vol: 0.13, slide: 0.6 });
        this._tone(112, t + 0.04, 0.7, { type: 'square', vol: 0.05, slide: 0.65 });
        this._noiseSweep(t, 0.6, 900, 300, 0.08);
        for (let i = 0; i < 4; i++) this._tone(70, t + 0.55 + i * 0.11, 0.1, { type: 'sine', vol: 0.3, slide: 0.6 });
        break;
      }
      case 'grunt': // Schneebestie wirft/springt: kurzes „Hmpf“
        this._tone(170 + Math.random() * 30, t, 0.16, { type: 'sawtooth', vol: 0.09, slide: 0.65 });
        this._noiseSweep(t, 0.12, 700, 250, 0.06);
        break;
      case 'frostWail': // Frostgeist: hohes, hauchiges Säuseln (eher geheimnisvoll als gruselig)
        this._tone(880, t, 0.9, { type: 'sine', vol: 0.05, slide: 0.75 });
        this._tone(1320, t + 0.1, 0.7, { type: 'sine', vol: 0.03, slide: 0.7 });
        this._noiseSweep(t, 1.0, 3200, 1400, 0.05);
        break;
      case 'mistWhoosh': // verschwindet im Nebel: weiches Wusch nach oben
        this._noiseSweep(t, 0.45, 600, 3800, 0.08);
        this._tone(520, t, 0.35, { type: 'sine', vol: 0.04, slide: 1.8 });
        break;
      case 'frostBreath': // Frostatem: kaltes Fauchen mit glasigem Klirren
        this._noiseSweep(t, 0.75, 5200, 2000, 0.12);
        for (let i = 0; i < 4; i++) this._tone(1800 + Math.random() * 900, t + 0.1 + i * 0.12, 0.12, { type: 'sine', vol: 0.025 });
        break;
      case 'bearGrowl': // Frostbär: tiefes Brummen mit Schnauben
        this._tone(85, t, 0.7, { type: 'sawtooth', vol: 0.12, slide: 0.8 });
        this._tone(128, t + 0.05, 0.55, { type: 'triangle', vol: 0.08, slide: 0.75 });
        this._noiseSweep(t + 0.45, 0.25, 1400, 400, 0.08);
        break;
      case 'iceClink': // Splitterling wacht auf: helles Eisklimpern
        for (let i = 0; i < 3; i++) this._tone(1500 + Math.random() * 1200, t + i * 0.06, 0.15, { type: 'sine', vol: 0.05 });
        break;
      case 'iceRoll': // Splitterling rollt los: knirschendes Rollen
        for (let i = 0; i < 6; i++) this._noiseSweep(t + i * 0.08, 0.07, 2600, 900, 0.05);
        this._tone(140, t, 0.5, { type: 'triangle', vol: 0.06, slide: 0.8 });
        break;
      case 'iceSpikes': // Eisspitzen brechen aus dem Boden: Krachen + klirrendes Splittern
        this._tone(70, t, 0.4, { type: 'sine', vol: 0.4, slide: 0.5 });
        this._noiseSweep(t, 0.25, 6000, 1800, 0.14);
        for (let i = 0; i < 5; i++) this._tone(1200 + Math.random() * 1600, t + 0.03 + i * 0.04, 0.2, { type: 'sine', vol: 0.035, slide: 0.7 });
        break;
      case 'shatter': // Eis zerspringt: helles Klirren in vielen Scherben
        this._noiseSweep(t, 0.2, 7000, 2500, 0.12);
        for (let i = 0; i < 7; i++) this._tone(1400 + Math.random() * 2200, t + Math.random() * 0.18, 0.18, { type: 'sine', vol: 0.035, slide: 0.8 });
        break;
      case 'iceBurst': // Eisring explodiert: dumpfer Schlag + Splittern
        this._tone(60, t, 0.5, { type: 'sine', vol: 0.45, slide: 0.45 });
        this._noiseSweep(t, 0.4, 5000, 900, 0.14);
        for (let i = 0; i < 6; i++) this._tone(1000 + Math.random() * 2000, t + 0.05 + Math.random() * 0.2, 0.2, { type: 'sine', vol: 0.035 });
        break;
      case 'matIce': { // Treffer auf Eis/Stein: glasiges „Klink“
        const f = 1600 + Math.random() * 700;
        this._tone(f, t, 0.12, { type: 'sine', vol: 0.06, slide: 0.85 });
        this._noiseSweep(t, 0.06, 5000, 2000, 0.08);
        break;
      }
      case 'matMist': // Treffer in Nebel: weiches, luftiges „Fff“
        this._noiseSweep(t, 0.16, 2400, 800, 0.07);
        break;
      case 'flump': // Schnee fällt von einem Ast: weiches „Pfff-flump“
        this._noiseSweep(t, 0.35, 2600, 700, 0.06);
        this._noiseSweep(t + 0.22, 0.14, 500, 180, 0.1);
        break;
      case 'eagle': // Adler hoch über dem Grat: rauer, langer Schrei
        this._tone(1900, t, 0.6, { type: 'sawtooth', vol: 0.012, slide: 0.7 });
        this._tone(2300, t, 0.55, { vol: 0.035, slide: 0.66 });
        this._tone(2000, t + 0.65, 0.3, { vol: 0.02, slide: 0.75 });
        break;
      case 'whistle': // Murmeltier warnt: schriller Pfiff
        this._tone(2900, t, 0.16, { vol: 0.06, slide: 1.05 });
        this._tone(2800, t + 0.22, 0.12, { vol: 0.04, slide: 0.95 });
        break;
      case 'grouse': // Schneehühner: knarrendes „kerr-kerr“
        for (let i = 0; i < 3; i++) this._tone(420 + Math.random() * 60, t + i * 0.11, 0.07, { type: 'sawtooth', vol: 0.02, slide: 0.8 });
        break;
      case 'stunBreak': // Betäubungsleiste voll: tiefer Schlag und kreisendes Klingeln („Sternchen“)
        this._tone(90, t, 0.35, { type: 'triangle', vol: 0.35, slide: 0.6 });
        [1320, 1760, 1480, 1980].forEach((f, i) => this._tone(f, t + 0.05 + i * 0.07, 0.18, { vol: 0.08 }));
        break;
      // --- Material-Schicht (unter dem Treffer; je 3 Varianten über v = 0, 1, 2) ---
      case 'matWood': { // Holz/Pilz: hohles „Tock“
        const v = (Math.random() * 3) | 0, f = [240, 300, 270][v] * (0.94 + Math.random() * 0.12);
        this._tone(f, t, 0.07, { type: 'triangle', vol: 0.16, slide: 0.7 });
        this._tone(f * 2.7, t, 0.04, { type: 'sine', vol: 0.05, slide: 0.8 });
        break;
      }
      case 'matShell': { // Schneckenhaus: dumpf-heller Panzer-„Klock“
        const v = (Math.random() * 3) | 0, f = [520, 610, 470][v] * (0.95 + Math.random() * 0.1);
        this._tone(f, t, 0.09, { type: 'square', vol: 0.05, slide: 0.55 });
        this._tone(f * 0.5, t, 0.08, { type: 'triangle', vol: 0.12, slide: 0.6 });
        break;
      }
      case 'matChitin': { // Spinnen-/Skorpionpanzer: trockenes Klacken
        const v = (Math.random() * 3) | 0;
        this._noiseSweep(t, 0.035, [4200, 3600, 4800][v], 2000, 0.09);
        this._tone([900, 1050, 800][v], t, 0.04, { type: 'square', vol: 0.05, slide: 0.5 });
        break;
      }
      case 'matFur': { // Fell/Federn: weiches, gedämpftes „Pff“
        const v = (Math.random() * 3) | 0;
        this._noiseSweep(t, [0.08, 0.1, 0.07][v], [900, 700, 1100][v], 300, 0.08);
        break;
      }
      case 'matPlant': { // Pflanze/Kaktus: saftiges Knacken
        const v = (Math.random() * 3) | 0;
        this._noiseSweep(t, 0.05, [2600, 3000, 2200][v], 800, 0.07);
        this._tone([180, 210, 160][v], t + 0.01, 0.06, { type: 'sine', vol: 0.08, slide: 0.6 });
        break;
      }
      case 'matScale': { // Schuppen: kurzes Schaben
        const v = (Math.random() * 3) | 0;
        this._noiseSweep(t, 0.06, [3600, 3000, 4000][v], 1500, 0.07);
        break;
      }
      case 'matMetal': { // Klinge auf Panzer: helles Klirren
        const v = (Math.random() * 3) | 0, f = [2350, 2700, 2100][v] * (0.97 + Math.random() * 0.06);
        this._tone(f, t, 0.18, { type: 'sine', vol: 0.05, slide: 0.98 });
        this._tone(f * 1.51, t, 0.12, { type: 'sine', vol: 0.025 });
        break;
      }
      // --- Element-Schicht (auch bei Zauber-Einschlägen, dann lauter) ---
      case 'elFire': { // Zischen + Fauchen
        const v = (Math.random() * 3) | 0;
        this._noiseSweep(t, [0.35, 0.45, 0.3][v], 5200, 1400, 0.12);
        this._noiseSweep(t, 0.25, 600, 180, 0.12);
        this._tone(80 + v * 10, t, 0.25, { type: 'sine', vol: vol > 0.8 ? 0.35 : 0.12, slide: 0.5 });
        break;
      }
      case 'elFrost': { // Eis klirrt: helle, glasige Töne
        const v = (Math.random() * 3) | 0, base = [2637, 2349, 2794][v];
        [1, 1.26, 1.5].forEach((m, i) => this._tone(base * m, t + i * 0.035, 0.22, { type: 'sine', vol: 0.05 }));
        this._noiseSweep(t, 0.12, 7000, 4000, 0.06);
        break;
      }
      case 'elLightning': { // Knistern: viele kurze Rausch-Knackser
        const n = 5 + ((Math.random() * 3) | 0);
        for (let i = 0; i < n; i++) this._noiseSweep(t + i * (0.015 + Math.random() * 0.025), 0.02, 6000 + Math.random() * 3000, 2500, 0.08);
        this._tone(120, t, 0.12, { type: 'square', vol: 0.04, slide: 0.6 });
        break;
      }
      case 'elNature': { // Ranken rascheln, leises Blubbern
        const v = (Math.random() * 3) | 0;
        this._noiseSweep(t, 0.18, [2400, 2000, 2800][v], 1200, 0.07);
        this._tone([300, 340, 270][v], t + 0.04, 0.08, { type: 'sine', vol: 0.06, slide: 1.4 });
        break;
      }
      case 'elArcane': { // Zauberkugel platzt: glitzernder Klang
        const v = (Math.random() * 3) | 0;
        [784, 1047, 1319].forEach((f, i) => this._tone(f * [1, 1.06, 0.94][v], t + i * 0.03, 0.25, { type: 'triangle', vol: 0.05 }));
        this._tone(110, t, 0.2, { type: 'sine', vol: 0.2, slide: 0.5 });
        break;
      }
      case 'hop': // Hase hoppelt / Reh springt davon: weiches Klopfen
        this._tone(110, t, 0.06, { type: 'triangle', vol: 0.12 });
        this._tone(90, t + 0.12, 0.06, { type: 'triangle', vol: 0.08 });
        break;
      case 'cluck': // Huhn: „bok-bok“
        this._tone(560, t, 0.07, { type: 'triangle', vol: 0.18, slide: 0.7 });
        this._tone(620, t + 0.11, 0.1, { type: 'triangle', vol: 0.2, slide: 0.6 });
        break;
      case 'door': // Holztür knarrt auf, dumpfes Klacken
        this._tone(180, t, 0.35, { type: 'sawtooth', vol: 0.05, slide: 1.6 });
        this._tone(240, t + 0.08, 0.3, { type: 'triangle', vol: 0.06, slide: 1.3 });
        this._noiseSweep(t, 0.12, 400, 200, 0.12);
        break;
      case 'moo': { // Kuh: tiefes, langgezogenes „Muuh“ (zwei Stimmen, leicht absinkend)
        const f = 120 + Math.random() * 25;
        this._tone(f, t, 1.1, { type: 'sawtooth', vol: 0.05, slide: 0.82 });
        this._tone(f * 2, t + 0.05, 1.0, { type: 'triangle', vol: 0.06, slide: 0.8 });
        this._tone(f * 1.01, t, 1.1, { type: 'sine', vol: 0.12, slide: 0.85 });
        break;
      }
      case 'neigh': // Pferd: wieherndes Tremolo, erst hoch, dann absinkend, Schnauben am Ende
        for (let i = 0; i < 7; i++) this._tone(720 - i * 55, t + i * 0.07, 0.09, { type: 'sawtooth', vol: 0.035, slide: 1.08 });
        this._noiseSweep(t + 0.55, 0.3, 900, 300, 0.06);
        break;
      case 'snort': // Pferd schnaubt
        this._noiseSweep(t, 0.25, 700, 250, 0.08);
        this._noiseSweep(t + 0.2, 0.18, 600, 250, 0.05);
        break;
      case 'honk': { // Gans: nasales „Ga-gak“
        const f = 430 + Math.random() * 60;
        this._tone(f, t, 0.12, { type: 'sawtooth', vol: 0.05, slide: 0.85 });
        this._tone(f * 1.15, t + 0.16, 0.16, { type: 'sawtooth', vol: 0.06, slide: 0.8 });
        this._tone(f * 2.3, t + 0.16, 0.14, { type: 'square', vol: 0.015, slide: 0.8 });
        break;
      }
      case 'bark': // Hofhund: zwei kurze, freundliche „Wuff“
        for (const d of [0, 0.22]) {
          this._tone(300, t + d, 0.1, { type: 'sawtooth', vol: 0.07, slide: 0.6 });
          this._noiseSweep(t + d, 0.08, 1200, 500, 0.06);
        }
        break;
      case 'bell': // Dorfglocke in der Ferne: Grundton + Obertöne, lang ausklingend
        for (const [f, v, d] of [[392, 0.12, 3.2], [784, 0.06, 2.2], [940, 0.04, 1.6], [1176, 0.03, 1.2], [196, 0.05, 3.5]]) this._tone(f, t, d, { type: 'sine', vol: v });
        break;
      case 'chatter': { // Marktgemurmel: viele kurze, weiche Silben in Sprechhöhe
        for (let i = 0; i < 9; i++) {
          const f = 170 + Math.random() * 230;
          this._tone(f, t + i * 0.11 + Math.random() * 0.05, 0.08 + Math.random() * 0.06, { type: 'triangle', vol: 0.018, slide: 0.85 + Math.random() * 0.3 });
        }
        break;
      }
      case 'purr': // Katze schnurrt
        for (let i = 0; i < 6; i++) this._tone(55, t + i * 0.09, 0.08, { type: 'sawtooth', vol: 0.05 });
        break;
      case 'waypoint': // Wegstein erwacht: tiefer Steinklang + aufsteigendes, warmes Glockenspiel
        this._tone(98, t, 0.9, { type: 'sine', vol: 0.3, slide: 1.02 });
        this._tone(147, t, 0.8, { type: 'triangle', vol: 0.12 });
        [587, 740, 880, 1175, 1480].forEach((f, i) => this._tone(f, t + 0.15 + i * 0.09, 0.6, { type: 'sine', vol: 0.18 }));
        this._noiseSweep(t, 0.4, 300, 120, 0.08);
        break;
      case 'questNew': // neuer Auftrag: zwei helle Töne nach oben
        this._tone(659, t, 0.18, { type: 'triangle', vol: 0.25 });
        this._tone(988, t + 0.12, 0.3, { type: 'triangle', vol: 0.25 });
        this._noiseSweep(t, 0.15, 3000, 1500, 0.05);
        break;
      case 'questReady': // Ziel erreicht: kleines Glockenspiel
        [784, 988, 1175].forEach((f, i) => this._tone(f, t + i * 0.08, 0.35, { type: 'sine', vol: 0.22 }));
        break;
      case 'questDone': // Auftrag abgegeben: Fanfare
        [523, 523, 659, 784].forEach((f, i) => this._tone(f, t + i * (i < 2 ? 0.1 : 0.14), 0.3, { type: 'square', vol: 0.12 }));
        [1047, 1319, 1568].forEach((f) => this._tone(f, t + 0.6, 0.9, { type: 'triangle', vol: 0.2 }));
        this._tone(262, t + 0.6, 0.9, { type: 'triangle', vol: 0.25 });
        break;
      case 'talk': // Plappern beim Tippen
        this._tone(380 + Math.random() * 160, t, 0.04, { type: 'triangle', vol: 0.06 });
        break;
      case 'faint': // Ohnmacht: absteigendes „wuuu“ und Sternchen-Klingeln
        this._tone(440, t, 0.9, { type: 'triangle', vol: 0.2, slide: 0.45 });
        [1568, 1319, 1760].forEach((f, i) => this._tone(f, t + 0.35 + i * 0.16, 0.25, { type: 'sine', vol: 0.1 }));
        break;
      case 'paper': // Karte/Pergament aufrollen
        this._noiseSweep(t, 0.18, 3200, 1600, 0.08);
        this._noiseSweep(t + 0.1, 0.14, 2400, 1400, 0.05);
        break;
      case 'nope': // geht nicht
        this._tone(220, t, 0.12, { type: 'square', vol: 0.06, slide: 0.8 });
        break;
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
      // --- Zerbrechen (Schritt 10): je 3 Varianten ---
      case 'breakWood': { // Fass/Kiste/Zaun: Krachen + splitternde Bretter
        const v = (Math.random() * 3) | 0;
        this._noiseSweep(t, 0.22, [1600, 2000, 1300][v], 300, 0.2);
        this._tone([150, 130, 170][v], t, 0.14, { type: 'triangle', vol: 0.26, slide: 0.5 });
        for (let i = 0; i < 4; i++) this._tone(260 + Math.random() * 260, t + 0.03 + i * 0.035, 0.05, { type: 'triangle', vol: 0.09, slide: 0.7 });
        break;
      }
      case 'breakPot': { // Tontopf: helles Scheppern mit Scherben
        const v = (Math.random() * 3) | 0;
        this._noiseSweep(t, 0.16, [4200, 3600, 4800][v], 1500, 0.16);
        this._tone([620, 700, 560][v], t, 0.08, { type: 'square', vol: 0.05, slide: 0.6 });
        for (let i = 0; i < 5; i++) this._tone(1400 + Math.random() * 1600, t + 0.04 + i * 0.03, 0.05, { type: 'sine', vol: 0.05 });
        break;
      }
      case 'breakStone': { // Statue: dumpfes Bröckeln
        const v = (Math.random() * 3) | 0;
        this._tone([90, 80, 105][v], t, 0.25, { type: 'triangle', vol: 0.3, slide: 0.5 });
        this._noiseSweep(t, 0.3, 900, 200, 0.18);
        for (let i = 0; i < 4; i++) this._tone(180 + Math.random() * 160, t + 0.06 + i * 0.05, 0.07, { type: 'triangle', vol: 0.1, slide: 0.6 });
        break;
      }
      // --- Beute landet (Klang je Seltenheit) ---
      case 'dropLand': // Gegenstand plumpst auf den Boden
        this._tone(180 + Math.random() * 40, t, 0.07, { type: 'triangle', vol: 0.14, slide: 0.6 });
        this._noiseSweep(t, 0.06, 1200, 400, 0.05);
        break;
      case 'dropMagic':
        [660, 880].forEach((f, i) => this._tone(f, t + i * 0.07, 0.25, { type: 'sine', vol: 0.12 }));
        break;
      case 'dropRare':
        [587, 784, 988].forEach((f, i) => this._tone(f, t + i * 0.07, 0.35, { type: 'triangle', vol: 0.15 }));
        this._tone(1976, t + 0.22, 0.4, { type: 'sine', vol: 0.05 });
        break;
      case 'dropLegendary': // eigener Klang: tiefer Gong + aufsteigender Glanz
        this._tone(98, t, 1.2, { type: 'sine', vol: 0.32 });
        this._tone(196, t, 0.9, { type: 'triangle', vol: 0.12 });
        [523, 659, 784, 1047, 1319].forEach((f, i) => this._tone(f, t + 0.1 + i * 0.08, 0.6, { type: 'sine', vol: 0.12 }));
        this._noiseSweep(t + 0.05, 0.8, 3000, 9000, 0.05);
        break;
      case 'coinLand': // Münze klimpert beim Aufkommen
        this._tone(1800 + Math.random() * 900, t, 0.05, { type: 'sine', vol: 0.05 });
        break;
      case 'coins': // Gold einsammeln: mehrere Münzen klimpern
        for (let i = 0; i < 4; i++) this._tone(1100 + Math.random() * 900, t + i * 0.045, 0.09, { type: 'square', vol: 0.06 });
        this._tone(1319, t + 0.2, 0.18, { type: 'square', vol: 0.08 });
        break;
      // --- Treffer (geschichtet, mehrere Varianten durch Zufall in Tonhöhe und Filter) ---
      case 'hit': { // normaler Treffer: dumpfes „Tock“ + kurzes Klacken
        const f = 160 + Math.random() * 70;
        this._tone(f, t, 0.09, { type: 'triangle', vol: 0.22, slide: 0.45 });
        this._noiseSweep(t, 0.05, 2600 + Math.random() * 1500, 900, 0.07);
        if (Math.random() < 0.5) this._tone(1200 + Math.random() * 500, t, 0.05, { type: 'sine', vol: 0.03, slide: 0.8 });
        break;
      }
      case 'hitHeavy': { // starker Treffer: tiefer, voller
        const f = 110 + Math.random() * 40;
        this._tone(f, t, 0.16, { type: 'triangle', vol: 0.3, slide: 0.4 });
        this._tone(f * 2.02, t, 0.07, { type: 'square', vol: 0.05, slide: 0.5 });
        this._noiseSweep(t, 0.09, 1800 + Math.random() * 1200, 500, 0.1);
        break;
      }
      case 'hitSoft': // Pfeil/Zauber trifft: weiches „Plopp“
        this._tone(300 + Math.random() * 120, t, 0.07, { type: 'sine', vol: 0.16, slide: 0.55 });
        this._noiseSweep(t, 0.04, 2200, 1200, 0.04);
        break;
      case 'umpf': // tiefes „Umpf“ unter starken Treffern
        this._tone(70 + Math.random() * 18, t + 0.005, 0.22, { type: 'sine', vol: 0.5, slide: 0.55 });
        break;
      case 'critDing': // Kritischer Treffer: helles Glitzern obendrauf
        this._tone(1568 + Math.random() * 200, t + 0.02, 0.18, { type: 'sine', vol: 0.07, slide: 1.3 });
        this._tone(2093, t + 0.06, 0.16, { type: 'triangle', vol: 0.04 });
        break;
      case 'whoosh': { // Schwert-Wusch, jedes Mal etwas anders
        const a = 900 + Math.random() * 700, b = 3000 + Math.random() * 1800;
        this._noiseSweep(t, 0.1 + Math.random() * 0.04, a, b, 0.1);
        break;
      }
      case 'whooshHeavy': { // schwerer, langsamerer Wusch (Abschluss-Schlag, Axt, Kolben)
        const a = 500 + Math.random() * 300, b = 1800 + Math.random() * 900;
        this._noiseSweep(t, 0.2, a, b, 0.14);
        this._noiseSweep(t + 0.06, 0.16, b * 0.8, a, 0.06);
        break;
      }
      case 'whirl': // drei schnelle Wusch-Drehungen
        for (let i = 0; i < 3; i++) this._noiseSweep(t + i * 0.19, 0.17, 700 + i * 150, 3200 + i * 300, 0.09);
        break;
      case 'bash': // Schildstoß: dumpfes Holz/Metall
        this._tone(140, t, 0.12, { type: 'square', vol: 0.08, slide: 0.6 });
        this._tone(95, t, 0.15, { type: 'sine', vol: 0.3, slide: 0.6 });
        break;
      case 'stompCharge': // Ausholen zum Sprung: aufsteigendes Brummen
        this._tone(110, t, 0.3, { type: 'triangle', vol: 0.12, slide: 2.2 });
        this._noiseSweep(t, 0.28, 300, 1400, 0.05);
        break;
      case 'jump': // Absprung
        this._noiseSweep(t, 0.22, 400, 2400, 0.08);
        this._tone(160, t, 0.12, { type: 'sine', vol: 0.18, slide: 1.6 });
        break;
      case 'wumms': // Aufprall: tiefer, langer „Wumms“
        this._tone(58, t, 0.6, { type: 'sine', vol: 0.75, slide: 0.5 });
        this._tone(92, t, 0.35, { type: 'triangle', vol: 0.3, slide: 0.45 });
        this._noiseSweep(t, 0.35, 900, 120, 0.3);
        break;
      case 'crumble': // Steine bröckeln nach
        for (let i = 0; i < 9; i++) {
          const d = 0.06 + i * 0.045 + Math.random() * 0.03;
          this._noiseSweep(t + d, 0.05, 1500 + Math.random() * 2000, 500, 0.05 * (1 - i / 11));
          this._tone(180 + Math.random() * 260, t + d, 0.04, { type: 'triangle', vol: 0.04 });
        }
        break;
      case 'bowDraw': // Sehne spannen: knarzen
        this._tone(90, t, 0.22, { type: 'sawtooth', vol: 0.03, slide: 1.4 });
        this._noiseSweep(t, 0.2, 600, 1000, 0.03);
        break;
      case 'bowRelease': { // Sehne schnalzt, Pfeil zischt los
        const f = 150 + Math.random() * 40;
        this._tone(f, t, 0.12, { type: 'triangle', vol: 0.24, slide: 0.55 });
        this._noiseSweep(t + 0.01, 0.12, 3200, 1300 + Math.random() * 500, 0.06);
        break;
      }
      case 'staffCharge': // Licht sammelt sich an der Stabspitze
        this._tone(440 + Math.random() * 60, t, 0.2, { type: 'sine', vol: 0.06, slide: 1.8 });
        break;
      case 'natureRise': // Stab in den Boden: dumpfer Stoß, Blätter rascheln hoch
        this._tone(120, t, 0.14, { type: 'sine', vol: 0.25, slide: 0.6 });
        this._noiseSweep(t + 0.03, 0.3, 1200, 4200, 0.05);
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
      // --- Königin Kribbelbein ---
      case 'howl': { // Schattenwolf: verzerrtes Heulen mit Hall (drei leiser werdende Echos)
        const c2 = this.ctx;
        [0, 0.32, 0.64].forEach((d, i) => {
          for (const det of [1, 1.013]) {   // zwei leicht verstimmte Stimmen = verzerrt, unheimlich
            const o = c2.createOscillator(), f = c2.createBiquadFilter(), g = c2.createGain();
            const lfo = c2.createOscillator(), lg = c2.createGain();
            o.type = 'sawtooth';
            const s0 = t + d, base = 210 * det;
            o.frequency.setValueAtTime(base, s0);
            o.frequency.exponentialRampToValueAtTime(base * 1.55, s0 + 0.35);
            o.frequency.exponentialRampToValueAtTime(base * 1.4, s0 + 0.9);
            o.frequency.exponentialRampToValueAtTime(base * 0.8, s0 + 1.3);
            lfo.frequency.value = 6.5; lg.gain.value = 9;    // Zittern in der Stimme
            lfo.connect(lg); lg.connect(o.frequency);
            f.type = 'lowpass'; f.frequency.value = 900 - i * 220; f.Q.value = 6;
            const v = 0.05 * Math.pow(0.45, i);
            g.gain.setValueAtTime(0.0001, s0);
            g.gain.exponentialRampToValueAtTime(v, s0 + 0.12);
            g.gain.exponentialRampToValueAtTime(v * 0.7, s0 + 0.9);
            g.gain.exponentialRampToValueAtTime(0.0001, s0 + 1.35);
            o.connect(f); f.connect(g); g.connect(this._out || this.sfxBus);
            o.start(s0); lfo.start(s0); o.stop(s0 + 1.4); lfo.stop(s0 + 1.4);
          }
        });
        break;
      }
      case 'hiss': // Zischen: helles Rauschen, das abfällt
        this._noiseSweep(t, 0.85, 6500, 2600, 0.2);
        this._noiseSweep(t + 0.05, 0.7, 4200, 1800, 0.12);
        break;
      case 'click': // Kieferklauen klacken
        for (let i = 0; i < 3; i++) this._tone(1800 + Math.random() * 500, t + i * 0.07, 0.035, { type: 'square', vol: 0.07, slide: 0.6 });
        break;
      case 'skitter': // viele Beine trippeln
        for (let i = 0; i < 5; i++) this._noiseSweep(t + i * (0.025 + Math.random() * 0.03), 0.03, 3200 + Math.random() * 1500, 1800, 0.06);
        break;
      case 'rumble': // tiefes Grollen
        this._tone(46, t, 1.6, { type: 'sine', vol: 0.4, slide: 0.8 });
        this._tone(69, t + 0.05, 1.3, { type: 'triangle', vol: 0.16, slide: 0.75 });
        this._noiseSweep(t, 1.2, 260, 120, 0.1);
        break;
      case 'spit': // feuchtes Ausspucken
        this._tone(380, t, 0.16, { type: 'sine', vol: 0.18, slide: 0.45 });
        this._noiseSweep(t, 0.18, 1600, 500, 0.12);
        break;
      case 'splat': // Tropfen landet
        this._noiseSweep(t, 0.2, 700, 220, 0.14);
        this._tone(150, t, 0.15, { type: 'sine', vol: 0.15, slide: 0.6 });
        break;
      case 'eyeOut': // ein Auge erlischt: leiser, fallender Ton
        this._tone(520 + Math.random() * 60, t, 0.35, { type: 'sine', vol: 0.09, slide: 0.5 });
        break;
      case 'dissolve': // zerfällt zu Lichtstaub: weiches, aufsteigendes Glitzern
        [392, 523, 659, 784, 1047].forEach((f, i) => this._tone(f, t + i * 0.16, 0.9, { type: 'sine', vol: 0.1 }));
        this._noiseSweep(t, 1.6, 900, 5000, 0.05);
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
      // --- Angriffe & Fähigkeiten ---
      case 'swing': // Schwert-Wusch
        this._noiseSweep(t, 0.12, 1200, 3800, 0.09);
        break;
      case 'spin':
        this._noiseSweep(t, 0.3, 900, 3000, 0.1);
        break;
      case 'cast': // Zauber: glitzerndes Aufsteigen
        this._tone(660, t, 0.18, { type: 'sine', vol: 0.12, slide: 2 });
        this._tone(990, t + 0.04, 0.16, { type: 'triangle', vol: 0.06, slide: 1.6 });
        break;
      case 'shoot': // Bogensehne
        this._tone(180, t, 0.1, { type: 'triangle', vol: 0.18, slide: 0.6 });
        this._noiseSweep(t + 0.02, 0.08, 2500, 1200, 0.05);
        break;
      case 'buff': // Stärkung
        [523, 784, 1047].forEach((f, i) => this._tone(f, t + i * 0.05, 0.25, { type: 'sine', vol: 0.12 }));
        break;
      case 'dodge': // kurzes Luftgeräusch („wusch“)
        this._noiseSweep(t, 0.16, 400, 2600, 0.07);
        this._noiseSweep(t + 0.08, 0.14, 2200, 700, 0.035);
        break;
      case 'drink': // Gluck-gluck
        [330, 392, 494].forEach((f, i) => this._tone(f, t + i * 0.08, 0.09, { type: 'sine', vol: 0.18, slide: 1.4 }));
        break;
      case 'portal':
        this._tone(220, t, 0.7, { type: 'sine', vol: 0.15, slide: 3 });
        this._tone(330, t + 0.1, 0.6, { type: 'triangle', vol: 0.08, slide: 2.5 });
        break;
      case 'nav': // Menü: Fokus wandert
        this._tone(1200, t, 0.03, { type: 'sine', vol: 0.05 });
        break;
      case 'warn': // Elite holt aus
        this._tone(520, t, 0.12, { type: 'triangle', vol: 0.07, slide: 0.8 });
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
