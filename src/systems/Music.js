import { MUSIC } from '../data/music.js';

/**
 * Hintergrundmusik und Vogelgezwitscher, live mit der Web Audio API erzeugt.
 * Die Stücke (Tempo, Akkorde, Muster) stehen in src/data/music.js; die Melodien werden aus
 * einem festen „seed“ erfunden – so klingt jedes Stück jedes Mal gleich.
 *
 * Geplant wird immer ein Takt im Voraus (aus der Spielschleife heraus). Ist der Tab im
 * Hintergrund, läuft die Spielschleife nicht – dann pausiert auch die Musik von selbst.
 */
const SCALES = {
  major: [0, 2, 4, 5, 7, 9, 11],
  minor: [0, 2, 3, 5, 7, 8, 10],
  pentatonic: [0, 2, 4, 7, 9],
  desert: [0, 1, 4, 5, 7, 8, 10],   // Wüste: kleine Sekunde + große Terz (orientalisch, aber hell)
};
const mtof = (m) => 440 * Math.pow(2, (m - 69) / 12);

/** Kleiner Zufallsgenerator mit festem Startwert (gleicher seed = gleiche Melodie) */
function rng(seed) {
  let a = seed * 9301 + 49297;
  return () => {
    a |= 0; a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

const RHYTHMS_SPARSE = ['x.......', 'x...x...', 'x.....x.', 'x..x....'];
const RHYTHMS_DENSE = ['x.x.x...', 'x..x..x.', 'x.x.xx..', 'xx.x.x..', 'x.xxx.x.', 'x..xx.x.'];

/** Erfindet eine 8-taktige Melodie (Form A B A C), die zu den Akkorden passt */
function composeMelody(T) {
  const M = T.melody, rand = rng(M.seed), scale = SCALES[T.scale], n = scale.length;
  const chordAt = (bar) => T.chords[bar % T.chords.length];
  const isChordTone = (idx, deg) => [0, 2, 4].includes((((idx - deg) % n) + n) % n);
  const bars = [];
  let pos = n; // Startton: Grundton eine Oktave über der Melodie-Basis
  for (let bar = 0; bar < 8; bar++) {
    // Takte 4–5 wiederholen 0–1 (A-Teil kommt wieder -> wirkt wie ein echtes Lied)
    if (bar === 4 || bar === 5) { bars.push(bars[bar - 4]); continue; }
    const deg = chordAt(bar);
    const list = rand() < M.density ? RHYTHMS_DENSE : RHYTHMS_SPARSE;
    const rhythm = bar === 7 ? 'x...x...' : list[Math.floor(rand() * list.length)];
    const notes = [];
    for (let s = 0; s < 8; s++) {
      if (rhythm[s] !== 'x') continue;
      if (s === 0 || rand() < 0.35) {
        // betonte Zählzeit: nächsten Akkordton suchen
        let best = pos, bd = 99;
        for (let c = pos - 3; c <= pos + 3; c++) if (isChordTone(c, deg) && Math.abs(c - pos) < bd) { bd = Math.abs(c - pos); best = c; }
        pos = best;
      } else {
        const step = [-2, -1, -1, 1, 1, 2][Math.floor(rand() * 6)];
        pos += step;
      }
      pos = Math.max(2, Math.min(n * 2 + 2, pos));
      notes.push({ s, idx: pos });
    }
    if (bar === 7 && notes.length) notes[notes.length - 1].idx = n + deg; // Schluss auf dem Akkord-Grundton
    // Notenlänge bis zur nächsten Note (höchstens 4 Achtel)
    notes.forEach((nt, i) => { nt.len = Math.min(4, (notes[i + 1]?.s ?? 8) - nt.s); });
    bars.push(notes);
  }
  return bars;
}

export class Music {
  constructor(audio) {
    this.audio = audio;
    this.tracks = {};       // Name -> laufende Instanz
    this.current = null;
    this.combat = 0;        // gewünschte Kampf-Intensität 0…1
    this.birdArea = null;
    this.birdTimer = 2;
    this.ducked = false;
  }

  get ctx() { return this.audio.ctx; }

  /** Zu einem anderen Stück wechseln (weich überblenden). null = Stille. */
  setTrack(name) {
    if (name === this.current) return;
    this.current = name;
    const c = this.ctx;
    if (!c) return; // Audio noch nicht freigeschaltet – wird in update() nachgeholt
    this._applyTrack();
  }

  _applyTrack() {
    const c = this.ctx, now = c.currentTime;
    for (const [name, tr] of Object.entries(this.tracks)) {
      if (name === this.current) continue;
      tr.gain.gain.cancelScheduledValues(now);
      tr.gain.gain.setValueAtTime(tr.gain.gain.value, now);
      tr.gain.gain.linearRampToValueAtTime(0, now + MUSIC.crossfade);
      tr.stopAt = now + MUSIC.crossfade;
    }
    if (!this.current) return;
    let tr = this.tracks[this.current];
    if (!tr) tr = this.tracks[this.current] = this._makeTrack(this.current);
    if (tr.stopAt !== null || !tr.running) {
      // (wieder) starten, von vorne
      tr.stopAt = null; tr.running = true;
      tr.bar = 0; tr.nextBar = now + 0.1;
    }
    tr.gain.gain.cancelScheduledValues(now);
    tr.gain.gain.setValueAtTime(tr.gain.gain.value, now);
    tr.gain.gain.linearRampToValueAtTime(1, now + MUSIC.crossfade * 0.6);
  }

  _makeTrack(name) {
    const T = MUSIC.tracks[name], c = this.ctx;
    const gain = c.createGain(); gain.gain.value = 0;
    gain.connect(this.audio.musicBus);
    const combatGain = c.createGain(); combatGain.gain.value = 0;
    combatGain.connect(gain);
    return { name, T, gain, combatGain, melody: composeMelody(T), bar: 0, nextBar: 0, running: false, stopAt: null };
  }

  /** Kampf-Spur (nur Funkelwald): 0 = ruhig, 1 = Kampf */
  setCombat(v) { this.combat = v; }
  /** Vogelgezwitscher für ein Gebiet (oder null) */
  setBirds(area) { this.birdArea = area; }
  /** In Menüs etwas leiser */
  setDuck(on) {
    if (on === this.ducked) return;
    this.ducked = on;
    this.audio.applyVolumes(on ? MUSIC.menuDuck : 1);
  }

  /** Einmal pro Frame: Takte im Voraus planen, Kampf-Spur blenden, Vögel */
  update(dt) {
    const c = this.ctx;
    if (!c || c.state !== 'running') return;
    if (this.current && !this.tracks[this.current]?.running) this._applyTrack();
    const now = c.currentTime;
    for (const tr of Object.values(this.tracks)) {
      if (!tr.running) continue;
      if (tr.stopAt !== null && now > tr.stopAt) { tr.running = false; continue; }
      // Kampf-Spur weich ein-/ausblenden
      const want = tr.name === this.current ? this.combat : 0;
      tr.combatGain.gain.setTargetAtTime(want, now, MUSIC.combatFade / 3);
      // Falls die Planung zurückgefallen ist (z. B. nach einer Pause): neu ansetzen
      if (tr.nextBar < now) tr.nextBar = now + 0.05;
      while (tr.nextBar < now + 0.6) this._scheduleBar(tr);
    }
    // Vögel
    if (this.birdArea && MUSIC.birds[this.birdArea]) {
      this.birdTimer -= dt;
      if (this.birdTimer <= 0) {
        const [a, b] = MUSIC.birds[this.birdArea];
        this.birdTimer = a + Math.random() * (b - a);
        this._bird(now + 0.05);
      }
    }
    // Wüste: Windböen und ab und zu ein Falkenschrei (MUSIC.winds)
    if (this.birdArea && MUSIC.winds?.[this.birdArea]) {
      this.windTimer = (this.windTimer ?? 1) - dt;
      if (this.windTimer <= 0) {
        const [a, b] = MUSIC.winds[this.birdArea];
        this.windTimer = a + Math.random() * (b - a);
        this._wind(now + 0.05);
        if (Math.random() < 0.35) this._hawk(now + 1 + Math.random() * 2);
      }
    }
  }

  // ---------------------------------------------------------------------
  //  Planung eines Taktes
  // ---------------------------------------------------------------------
  _scheduleBar(tr) {
    const T = tr.T, t0 = tr.nextBar, barLen = (4 * 60) / T.bpm;
    const scale = SCALES[T.scale], n = scale.length;
    const midiOf = (idx, base) => base + scale[((idx % n) + n) % n] + 12 * Math.floor(idx / n);
    const deg = T.chords[tr.bar % T.chords.length];
    const chord = [deg, deg + 2, deg + 4];
    const each = (pattern, fn) => {
      if (!pattern) return;
      const step = barLen / pattern.length;
      for (let i = 0; i < pattern.length; i++) if (pattern[i] !== '.') fn(pattern[i], t0 + i * step, step);
    };
    const out = tr.gain;

    // Klangteppich
    if (T.pad) for (const idx of chord) this._voice(out, 'pad', midiOf(idx, T.key - 12), t0, barLen);
    // Bass
    each(T.bass, (ch, t, step) => {
      const idx = ch === 'r' ? deg + 4 : deg;
      const m = midiOf(idx, T.key - 24) + (ch === 'o' ? 12 : 0);
      this._voice(out, 'bass', m, t, step * 1.6);
    });
    // Arpeggio (+ schnelleres in der Kampf-Spur)
    const arp = (pattern, bus, vel) => each(pattern, (ch, t, step) => {
      const k = +ch;
      const m = k === 3 ? midiOf(deg, T.key) + 12 : midiOf(chord[k], T.key);
      this._voice(bus, 'pluck', m, t, step * 1.5, vel);
    });
    arp(T.arp, out, 1);
    // Melodie
    const step8 = barLen / 8;
    for (const nt of tr.melody[tr.bar % 8]) {
      this._voice(out, T.melody.inst, midiOf(nt.idx, T.key + 12 * (T.melody.octave - 1)), t0 + nt.s * step8, nt.len * step8 * 0.95);
    }
    // Schlagzeug
    const drums = (D, bus) => {
      if (!D) return;
      each(D.kick, (c, t) => this._drum(bus, 'kick', t));
      each(D.snare, (c, t) => this._drum(bus, 'snare', t));
      each(D.hat, (c, t) => this._drum(bus, 'hat', t));
    };
    drums(T.drums, out);
    if (T.combat) { drums(T.combat.drums, tr.combatGain); arp(T.combat.arp, tr.combatGain, 0.7); }

    tr.bar++;
    tr.nextBar += barLen;
  }

  // ---------------------------------------------------------------------
  //  Instrumente
  // ---------------------------------------------------------------------
  _voice(bus, inst, midi, t, dur, vel = 1) {
    const c = this.ctx, f = mtof(midi);
    const g = c.createGain();
    g.connect(bus);
    const osc = (type, freq, detune = 0) => {
      const o = c.createOscillator(); o.type = type; o.frequency.value = freq; o.detune.value = detune;
      return o;
    };
    const env = (peak, attack, release) => {
      g.gain.setValueAtTime(0.0001, t);
      g.gain.exponentialRampToValueAtTime(peak * vel, t + attack);
      g.gain.exponentialRampToValueAtTime(0.0001, t + Math.max(attack + 0.02, release));
    };
    let oscs = [], end = t + dur + 0.1;
    switch (inst) {
      case 'bell': { // Glöckchen: Grundton + leiser Oberton
        env(0.16, 0.01, Math.max(0.6, dur * 1.4));
        const o2g = c.createGain(); o2g.gain.value = 0.25; o2g.connect(g);
        const a = osc('sine', f), b = osc('sine', f * 3);
        a.connect(g); b.connect(o2g); oscs = [a, b]; end = t + Math.max(0.7, dur * 1.5);
        break;
      }
      case 'flute': { // weiche Flöte mit leichtem Vibrato
        g.gain.setValueAtTime(0.0001, t);
        g.gain.exponentialRampToValueAtTime(0.11 * vel, t + 0.06);
        g.gain.setValueAtTime(0.11 * vel, t + Math.max(0.07, dur - 0.08));
        g.gain.exponentialRampToValueAtTime(0.0001, t + dur + 0.12);
        const a = osc('sine', f), lfo = osc('sine', 5.5), lg = c.createGain();
        lg.gain.value = f * 0.006; lfo.connect(lg); lg.connect(a.frequency);
        const b = osc('triangle', f * 2); const bg = c.createGain(); bg.gain.value = 0.12; b.connect(bg); bg.connect(g);
        a.connect(g); oscs = [a, lfo, b]; end = t + dur + 0.15;
        break;
      }
      case 'lead': { // Boss-Melodie: etwas kräftiger, aber weich gefiltert
        env(0.07, 0.01, dur + 0.05);
        const lp = c.createBiquadFilter(); lp.type = 'lowpass'; lp.frequency.value = 2200; lp.connect(g);
        const a = osc('square', f), b = osc('sawtooth', f, 8);
        a.connect(lp); b.connect(lp); oscs = [a, b]; end = t + dur + 0.1;
        break;
      }
      case 'pluck': {
        env(0.07, 0.005, Math.min(0.5, dur + 0.15));
        const lp = c.createBiquadFilter(); lp.type = 'lowpass'; lp.frequency.value = 2600; lp.connect(g);
        const a = osc('triangle', f); a.connect(lp); oscs = [a]; end = t + Math.min(0.55, dur + 0.2);
        break;
      }
      case 'bass': {
        env(0.2, 0.01, Math.min(0.6, dur));
        const lp = c.createBiquadFilter(); lp.type = 'lowpass'; lp.frequency.value = 600; lp.connect(g);
        const a = osc('triangle', f), b = osc('square', f); const bg = c.createGain(); bg.gain.value = 0.25;
        a.connect(lp); b.connect(bg); bg.connect(lp); oscs = [a, b]; end = t + Math.min(0.65, dur + 0.05);
        break;
      }
      case 'pad': { // zwei leicht verstimmte Sägezähne, stark gefiltert, langsam ein- und ausblenden
        g.gain.setValueAtTime(0.0001, t);
        g.gain.linearRampToValueAtTime(0.028 * vel, t + dur * 0.3);
        g.gain.linearRampToValueAtTime(0.0001, t + dur + 0.3);
        const lp = c.createBiquadFilter(); lp.type = 'lowpass'; lp.frequency.value = 900; lp.connect(g);
        const a = osc('sawtooth', f, -7), b = osc('sawtooth', f, 7);
        a.connect(lp); b.connect(lp); oscs = [a, b]; end = t + dur + 0.35;
        break;
      }
    }
    for (const o of oscs) { o.start(t); o.stop(end); }
    oscs[0].onended = () => g.disconnect();
  }

  _noise() {
    if (this._noiseBuf) return this._noiseBuf;
    const c = this.ctx, b = c.createBuffer(1, c.sampleRate * 0.5, c.sampleRate), d = b.getChannelData(0);
    for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
    return (this._noiseBuf = b);
  }

  _drum(bus, kind, t) {
    const c = this.ctx, g = c.createGain();
    g.connect(bus);
    if (kind === 'kick') {
      const o = c.createOscillator(); o.type = 'sine';
      o.frequency.setValueAtTime(130, t); o.frequency.exponentialRampToValueAtTime(42, t + 0.16);
      g.gain.setValueAtTime(0.32, t); g.gain.exponentialRampToValueAtTime(0.0001, t + 0.22);
      o.connect(g); o.start(t); o.stop(t + 0.25); o.onended = () => g.disconnect();
      return;
    }
    const s = c.createBufferSource(); s.buffer = this._noise();
    const f = c.createBiquadFilter();
    if (kind === 'hat') { f.type = 'highpass'; f.frequency.value = 7000; g.gain.setValueAtTime(0.035, t); g.gain.exponentialRampToValueAtTime(0.0001, t + 0.05); }
    else { f.type = 'bandpass'; f.frequency.value = 1800; g.gain.setValueAtTime(0.11, t); g.gain.exponentialRampToValueAtTime(0.0001, t + 0.14); }
    s.connect(f); f.connect(g); s.start(t); s.stop(t + 0.16); s.onended = () => g.disconnect();
  }

  /** Ein Vogel zwitschert irgendwo links oder rechts */
  /** Windböe: gefiltertes Rauschen, schwillt an und ab, wandert von einer Seite zur anderen */
  _wind(t) {
    const c = this.ctx, dur = 3 + Math.random() * 3;
    if (!this._windBuf) {
      const b = c.createBuffer(1, c.sampleRate * 2, c.sampleRate), d = b.getChannelData(0);
      let last = 0;
      for (let i = 0; i < d.length; i++) { last = last * 0.97 + (Math.random() * 2 - 1) * 0.03; d[i] = last * 6; }
      this._windBuf = b;
    }
    const s = c.createBufferSource(), f = c.createBiquadFilter(), g = c.createGain(), pan = c.createStereoPanner();
    s.buffer = this._windBuf; s.loop = true;
    f.type = 'bandpass'; f.Q.value = 1.2;
    f.frequency.setValueAtTime(300, t);
    f.frequency.linearRampToValueAtTime(700 + Math.random() * 500, t + dur * 0.5);
    f.frequency.linearRampToValueAtTime(260, t + dur);
    const side = Math.random() < 0.5 ? -1 : 1;
    pan.pan.setValueAtTime(-0.7 * side, t);
    pan.pan.linearRampToValueAtTime(0.7 * side, t + dur);
    g.gain.setValueAtTime(0.0001, t);
    g.gain.linearRampToValueAtTime(0.11, t + dur * 0.45);
    g.gain.linearRampToValueAtTime(0.0001, t + dur);
    s.connect(f); f.connect(g); g.connect(pan); pan.connect(this.audio.sfxBus);
    s.start(t); s.stop(t + dur + 0.05);
  }

  /** Falkenschrei in der Ferne: fallender Pfeifton, zweimal */
  _hawk(t) {
    const c = this.ctx, g = c.createGain(), pan = c.createStereoPanner();
    pan.pan.value = Math.random() * 1.4 - 0.7;
    g.connect(pan); pan.connect(this.audio.sfxBus);
    for (let i = 0; i < 2; i++) {
      const s = t + i * 0.55, o = c.createOscillator(), og = c.createGain();
      o.type = 'triangle';
      o.frequency.setValueAtTime(2300, s);
      o.frequency.exponentialRampToValueAtTime(1300, s + 0.42);
      og.gain.setValueAtTime(0.0001, s);
      og.gain.exponentialRampToValueAtTime(0.025, s + 0.04);
      og.gain.exponentialRampToValueAtTime(0.0001, s + 0.45);
      o.connect(og); og.connect(g); o.start(s); o.stop(s + 0.5);
    }
    setTimeout(() => g.disconnect(), 2500);
  }

  _bird(t) {
    const c = this.ctx, g = c.createGain(), pan = c.createStereoPanner();
    pan.pan.value = Math.random() * 1.6 - 0.8;
    g.connect(pan); pan.connect(this.audio.sfxBus);
    const notes = 2 + Math.floor(Math.random() * 4), base = 2200 + Math.random() * 1400;
    for (let i = 0; i < notes; i++) {
      const o = c.createOscillator(), og = c.createGain(), s = t + i * (0.09 + Math.random() * 0.05);
      o.type = 'sine';
      o.frequency.setValueAtTime(base * (0.9 + Math.random() * 0.2), s);
      o.frequency.exponentialRampToValueAtTime(base * (1.3 + Math.random() * 0.4), s + 0.06);
      og.gain.setValueAtTime(0.0001, s);
      og.gain.exponentialRampToValueAtTime(0.03, s + 0.01);
      og.gain.exponentialRampToValueAtTime(0.0001, s + 0.07);
      o.connect(og); og.connect(g); o.start(s); o.stop(s + 0.08);
    }
    setTimeout(() => g.disconnect(), 1500);
  }
}
