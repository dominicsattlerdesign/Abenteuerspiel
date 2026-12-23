/**
 * Icon-Atlas für Kaladronien: erzeugt public/icons/ui/icons.svg (ein SVG mit <symbol id="i-…"> je Icon).
 *
 *   node tools/build_icons.mjs [vorschauOrdner]
 *
 * Stil (siehe ICONS.md → „Stil“):
 *  - Raster 64 × 64, 4 px Rand. Kräftiger Umriss in dunkler Tinte (#2e1d14), runde Ecken.
 *  - Flächen „gemalt“: Verlauf von hell (oben links, Licht) über Grundfarbe zu dunkel (unten rechts).
 *  - Cremefarbene Lichtkante oben links, weicher Schlagschatten nach unten rechts → lesbar auf Leder UND Pergament.
 *  - Nur gedämpfte Palettenfarben (ART_STYLE.md), keine Neon- oder Signalfarben.
 * Da alles Vektor ist, bleibt jedes Icon auf jedem Bildschirm scharf (16 px bis 256 px).
 */
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import more from './icons_more.mjs';

const ROOT = path.dirname(path.dirname(fileURLToPath(import.meta.url)));
const INK = '#2e1d14';
const CREAM = '#fff4d8';

// Farbrampen: [hell, Grund, dunkel]
const C = {
  red: ['#e58a7a', '#b8463c', '#73261f'],
  blue: ['#9cc0ea', '#4f82c4', '#28477c'],
  gold: ['#f6e3a0', '#d4ae58', '#8a6a24'],
  iron: ['#eeeae2', '#aea99f', '#5f5a55'],
  wood: ['#c4946a', '#8a6240', '#4f3420'],
  leather: ['#a87a58', '#74503a', '#40291a'],
  green: ['#c2dc96', '#7aa452', '#3d6226'],
  moss: ['#a8bf7a', '#66804a', '#36482a'],
  fire: ['#fbd08a', '#e2894a', '#a3442a'],
  frost: ['#f0f8fc', '#a9d3e8', '#5a8fb2'],
  purple: ['#ccb4e2', '#8b6cab', '#4f3b68'],
  parch: ['#fdf4de', '#e8dbbd', '#b49a6c'],
  bone: ['#fdf7e8', '#e3d7bd', '#a39276'],
  stone: ['#d2cec4', '#928d83', '#57534c'],
  poison: ['#d4e39a', '#93ab4c', '#566a24'],
  dark: ['#6a5442', '#3d2c20', '#1f150e'],
  cream: ['#ffffff', '#f6ead0', '#c9b48a'],
  rust: ['#e0a27e', '#a85e3c', '#62341f'],
  teal: ['#a6dcd0', '#5aa596', '#2c5f56'],
  rose: ['#f0b8c8', '#c47890', '#7c4258'],
  skin: ['#f8dcc0', '#dca880', '#8a5a3c'],
};

// ---------- Formen-Helfer ----------
const circ = (x, y, r) => `M${x - r} ${y}a${r} ${r} 0 1 0 ${2 * r} 0a${r} ${r} 0 1 0 ${-2 * r} 0Z`;
const ell = (x, y, rx, ry) => `M${x - rx} ${y}a${rx} ${ry} 0 1 0 ${2 * rx} 0a${rx} ${ry} 0 1 0 ${-2 * rx} 0Z`;
const rr = (x, y, w, h, r) => `M${x + r} ${y}h${w - 2 * r}a${r} ${r} 0 0 1 ${r} ${r}v${h - 2 * r}a${r} ${r} 0 0 1 ${-r} ${r}h${-(w - 2 * r)}a${r} ${r} 0 0 1 ${-r} ${-r}v${-(h - 2 * r)}a${r} ${r} 0 0 1 ${r} ${-r}Z`;
const f = (n) => +n.toFixed(2);
function star(cx, cy, R, r, n = 5, rot = -90) {
  let d = '';
  for (let i = 0; i < n * 2; i++) {
    const a = ((rot + (i * 180) / n) * Math.PI) / 180, rad = i % 2 ? r : R;
    d += `${i ? 'L' : 'M'}${f(cx + Math.cos(a) * rad)} ${f(cy + Math.sin(a) * rad)}`;
  }
  return d + 'Z';
}
function gear(cx, cy, R, r, teeth = 8) {
  let d = '';
  const step = (Math.PI * 2) / teeth;
  for (let i = 0; i < teeth; i++) {
    const a = i * step - Math.PI / 2;
    const pts = [[a - step * 0.32, r], [a - step * 0.18, R], [a + step * 0.18, R], [a + step * 0.32, r]];
    for (const [ang, rad] of pts) d += `${d ? 'L' : 'M'}${f(cx + Math.cos(ang) * rad)} ${f(cy + Math.sin(ang) * rad)}`;
  }
  return d + 'Z';
}
// Buchstaben als Striche im Feld 10 × 14 (keine Schriftart nötig)
const LET = {
  A: 'M0 14L5 0L10 14M2.2 9H7.8', B: 'M1 0V14M1 0H6C10 0 10 7 6 7H1M6 7C11 7 11 14 6 14H1', X: 'M0 0L10 14M10 0L0 14',
  Y: 'M0 0L5 7L10 0M5 7V14', L: 'M1 0V14H9', R: 'M1 14V0H6C10 0 10 7 6 7H1M5.5 7L10 14', T: 'M0 0H10M5 0V14',
  1: 'M2 3.5L6 0V14', 2: 'M1 3.5C1 -1 9.5 -1 9.5 4C9.5 8 1 9.5 1 14H10',
};
function word(text, x, y, h) { // Wort ab (x,y), Höhe h
  const s = h / 14; let d = '', cx = x;
  for (const ch of text) {
    d += LET[ch].replace(/([MLHVC])([^MLHVCZ]*)/g, (m, cmd, args) => {
      const n = args.trim().split(/[ ,]+|(?=-)/).filter(Boolean).map(Number);
      if (cmd === 'H') return 'H' + f(cx + n[0] * s);
      if (cmd === 'V') return 'V' + f(y + n[0] * s);
      return cmd + n.map((v, i) => f(i % 2 ? y + v * s : cx + v * s)).join(' ');
    });
    cx += 10 * s + h * 0.28;
  }
  return d;
}
const wordW = (text, h) => text.length * (10 * h / 14) + (text.length - 1) * h * 0.28;
const wordC = (text, cx, cy, h) => word(text, cx - wordW(text, h) / 2, cy - h / 2, h);

// ---------- Bausteine eines Icons ----------
// {d, c}            gemalte Fläche mit Tintenumriss (w = Umrissbreite)
// {s, c, w}         gemalter Strich mit Tintenrand (Buchstaben, Haken, Spiralen)
// {hl, w, o}        Lichtkante (creme, halbtransparent)
// {sh, o}           dunkle Schattenfläche innen (Tinte, halbtransparent)
// {fill, d, o}      flache Füllung ohne Umriss
const shapes = (list) => list;

const ICONS = {
  // ---- HUD ----
  heart: { group: 'HUD', name: 'Leben', p: [
    { d: 'M32 55C15 43 6 33 8 21C10 10 23 7 32 18C41 7 54 10 56 21C58 33 49 43 32 55Z', c: 'red' },
    { sh: 'M32 55C44 46 53 37 55 26C52 36 44 44 32 50Z', o: 0.25 },
    { hl: 'M14 22C14 15 20 12 25 15', w: 3.5 } ] },
  mana: { group: 'HUD', name: 'Mana', p: [
    { d: 'M32 6C40 20 51 30 51 41C51 52 42 58 32 58C22 58 13 52 13 41C13 30 24 20 32 6Z', c: 'blue' },
    { hl: 'M20 40C20 33 24 28 27 25', w: 3.5 }, { fill: CREAM, d: circ(23, 46, 2.6), o: 0.7 } ] },
  coin: { group: 'HUD', name: 'Gold', p: [
    { d: circ(32, 33, 23), c: 'gold' }, { d: circ(32, 33, 16), c: 'gold', w: 2, flip: true },
    { d: 'M21 40L28 29L32 34L37 25L44 40Z', c: 'gold', w: 2 },
    { hl: 'M15 27C17 19 23 14 30 13', w: 3 } ] },
  xp: { group: 'HUD', name: 'Erfahrung', p: [
    { d: star(32, 33, 25, 11), c: 'gold' }, { hl: 'M27 27L31 17', w: 2.5 } ] },
  skillpoint: { group: 'HUD', name: 'Fertigkeitspunkt', p: [
    { d: star(32, 32, 26, 7, 4, -90), c: 'purple' }, { d: star(48, 15, 8, 2.5, 4, -90), c: 'gold', w: 2 },
    { d: star(15, 48, 6, 2, 4, -90), c: 'gold', w: 2 } ] },
  potion_life: { group: 'HUD', name: 'Heiltrank', p: [
    { d: rr(25, 8, 14, 9, 2), c: 'wood' },
    { d: 'M27 16H37V24C46 26 52 33 52 42C52 52 43 58 32 58C21 58 12 52 12 42C12 33 18 26 27 24Z', c: 'frost' },
    { d: 'M14.5 40H49.5C50 50 42 55.5 32 55.5C22 55.5 14 50 14.5 40Z', c: 'red', w: 0 },
    { hl: 'M18 38C18 32 22 29 26 28', w: 3 }, { fill: CREAM, d: circ(40, 46, 2), o: 0.6 } ] },
  potion_mana: { group: 'HUD', name: 'Manatrank', p: [
    { d: rr(25, 8, 14, 9, 2), c: 'wood' },
    { d: 'M27 16H37V24C46 26 52 33 52 42C52 52 43 58 32 58C21 58 12 52 12 42C12 33 18 26 27 24Z', c: 'frost' },
    { d: 'M14.5 40H49.5C50 50 42 55.5 32 55.5C22 55.5 14 50 14.5 40Z', c: 'blue', w: 0 },
    { hl: 'M18 38C18 32 22 29 26 28', w: 3 }, { fill: CREAM, d: circ(40, 46, 2), o: 0.6 } ] },
  lock: { group: 'HUD', name: 'Gesperrt', p: [
    { s: 'M22 30V21C22 9 42 9 42 21V30', c: 'iron', w: 5 },
    { d: rr(14, 28, 36, 28, 5), c: 'gold' }, { d: 'M32 36A4 4 0 0 1 34.5 43L36 50H28L29.5 43A4 4 0 0 1 32 36Z', c: 'dark', w: 1.5 },
    { hl: 'M18 34V44', w: 3 } ] },
  defeated: { group: 'HUD', name: 'Besiegt', p: [
    { d: 'M32 8C46 8 54 17 54 29C54 37 50 41 46 43V52H18V43C14 41 10 37 10 29C10 17 18 8 32 8Z', c: 'bone' },
    { d: ell(23, 30, 6, 7), c: 'dark', w: 1.5 }, { d: ell(41, 30, 6, 7), c: 'dark', w: 1.5 },
    { d: 'M32 38L35 44H29Z', c: 'dark', w: 1.5 }, { s: 'M25 47V52M32 47V52M39 47V52', c: 'bone', w: 0.1, ink: 2 },
    { hl: 'M16 25C17 17 22 13 28 12', w: 3 } ] },

  // ---- Menüs ----
  backpack: { group: 'Menüs', name: 'Rucksack', p: [
    { d: 'M14 26C14 16 22 12 32 12C42 12 50 16 50 26V54C50 57 48 58 46 58H18C16 58 14 57 14 54Z', c: 'leather' },
    { s: 'M24 12C24 5 40 5 40 12', c: 'leather', w: 4 },
    { d: 'M14 26C22 31 42 31 50 26V36C42 40 22 40 14 36Z', c: 'wood', w: 2.5 },
    { d: rr(27, 33, 10, 9, 2), c: 'gold', w: 2 }, { d: rr(20, 44, 24, 10, 3), c: 'leather', w: 2.5 },
    { hl: 'M18 26C18 20 22 17 27 16', w: 3 } ] },
  map: { group: 'Menüs', name: 'Karte', p: [
    { d: 'M6 14L22 9L42 15L58 10V50L42 55L22 49L6 54Z', c: 'parch' },
    { sh: 'M22 9L42 15V55L22 49Z', o: 0.12 }, { s: 'M22 9V49M42 15V55', c: 'parch', w: 0.1, ink: 1.8 },
    { fill: '#7a5a3a', d: '', s2: 'M12 42C18 36 22 40 28 33S38 26 44 30', o: 1 },
    { s: 'M45 22L52 29M52 22L45 29', c: 'red', w: 2.6 } ] },
  quest: { group: 'Menüs', name: 'Aufgaben', p: [
    { d: 'M16 12H46C50 12 52 14 52 18V50H20C16 50 14 48 14 46V16C14 14 15 12 16 12Z', c: 'parch' },
    { d: rr(10, 8, 40, 10, 5), c: 'parch', w: 2.5 }, { d: rr(16, 46, 40, 10, 5), c: 'parch', w: 2.5 },
    { s: 'M22 26H42M22 32H44M22 38H36', c: 'wood', w: 0.1, ink: 2 },
    { d: circ(44, 40, 5), c: 'red', w: 2 } ] },
  settings: { group: 'Menüs', name: 'Einstellungen', p: [
    { d: gear(32, 32, 26, 19, 8), c: 'iron' }, { d: circ(32, 32, 8), c: 'dark', w: 2.5 },
    { hl: 'M16 26C18 19 23 15 29 14', w: 3 } ] },
  save: { group: 'Menüs', name: 'Speichern', p: [
    { d: rr(12, 10, 34, 44, 4), c: 'leather' }, { d: rr(16, 14, 32, 40, 3), c: 'parch', w: 2 },
    { d: 'M12 10H20V54H16C14 54 12 52 12 50Z', c: 'leather', w: 2.5 },
    { d: 'M40 40C40 34 50 34 52 38C56 40 56 48 52 50C50 56 40 56 38 50C34 48 34 42 40 40Z', c: 'red', w: 2.5 },
    { d: star(46, 45, 5, 2.2, 5), c: 'rust', w: 1.2 } ] },
  close: { group: 'Menüs', name: 'Schließen', p: [ { s: 'M18 18L46 46M46 18L18 46', c: 'red', w: 7 } ] },
  back: { group: 'Menüs', name: 'Zurück', p: [ { s: 'M44 46C52 34 46 20 30 20H14M24 10L14 20L24 30', c: 'parch', w: 6 } ] },
  confirm: { group: 'Menüs', name: 'Bestätigen', p: [ { s: 'M14 34L27 47L51 18', c: 'green', w: 7 } ] },

  // ---- Quests & Karte ----
  quest_new: { group: 'Quests & Karte', name: 'Neue Aufgabe', p: [
    { s: 'M32 10V38', c: 'gold', w: 9 }, { d: circ(32, 51, 6), c: 'gold' }, { hl: 'M29 13V26', w: 2.5 } ] },
  quest_done: { group: 'Quests & Karte', name: 'Abgeben', p: [
    { s: 'M22 22C22 8 44 8 44 20C44 30 32 30 32 40', c: 'gold', w: 8 }, { d: circ(32, 52, 5.5), c: 'gold' } ] },
  pin: { group: 'Quests & Karte', name: 'Markierung', p: [
    { d: 'M32 58C22 44 14 35 14 25C14 14 22 7 32 7C42 7 50 14 50 25C50 35 42 44 32 58Z', c: 'red' },
    { d: circ(32, 25, 7), c: 'cream', w: 2.5 }, { hl: 'M19 25C19 17 24 12 30 11', w: 3 } ] },
  home: { group: 'Quests & Karte', name: 'Dorf', p: [
    { d: rr(14, 30, 36, 26, 2), c: 'parch' }, { d: 'M8 33L32 10L56 33L50 36L32 19L14 36Z', c: 'red' },
    { d: 'M27 56V44C27 40 37 40 37 44V56Z', c: 'wood', w: 2.5 }, { d: rr(41, 13, 6, 12, 1), c: 'stone', w: 2.5 } ] },
  waypoint: { group: 'Quests & Karte', name: 'Wegpunkt', p: [
    { d: ell(32, 54, 20, 5), c: 'stone', w: 2.5 },
    { d: 'M22 54L24 14C24 9 40 9 40 14L42 54Z', c: 'stone' },
    { s: 'M32 20V40M26 26L32 32L38 26', c: 'teal', w: 3.2 }, { hl: 'M27 18L26 44', w: 2.5 } ] },
  chest: { group: 'Quests & Karte', name: 'Truhe', p: [
    { d: 'M10 28H54V54H10Z', c: 'wood' }, { d: 'M10 28C10 14 54 14 54 28Z', c: 'wood' },
    { s: 'M10 28H54', c: 'gold', w: 3 }, { s: 'M20 18V54M44 18V54', c: 'gold', w: 3 },
    { d: rr(28, 25, 8, 10, 2), c: 'gold', w: 2 } ] },
  boss: { group: 'Quests & Karte', name: 'Boss', p: [
    { d: 'M32 12C46 12 54 21 54 32C54 40 50 44 46 46V54H18V46C14 44 10 40 10 32C10 21 18 12 32 12Z', c: 'bone' },
    { d: 'M14 16L10 4L24 12M50 16L54 4L40 12', c: 'bone', w: 2.5 },
    { d: 'M18 30L29 33L27 39Z', c: 'red', w: 1.5 }, { d: 'M46 30L35 33L37 39Z', c: 'red', w: 1.5 },
    { s: 'M24 46V54M32 46V54M40 46V54', c: 'bone', w: 0.1, ink: 2 } ] },
  smith: { group: 'Quests & Karte', name: 'Schmied', p: [
    { d: 'M8 22H48C52 22 56 25 56 28H44V36H40L42 46H48V54H16V46H22L24 36H20C14 36 8 30 8 22Z', c: 'iron' },
    { hl: 'M12 25H44', w: 2.5 } ] },
  tavern: { group: 'Quests & Karte', name: 'Taverne', p: [
    { s: 'M44 26C54 26 54 44 44 44', c: 'wood', w: 5 }, { d: rr(14, 20, 30, 36, 3), c: 'wood' },
    { s: 'M22 24V52M30 24V52M38 24V52', c: 'wood', w: 0.1, ink: 1.6 },
    { d: 'M12 22C10 12 22 8 26 12C30 6 42 8 44 14C50 14 48 24 44 22Z', c: 'cream' } ] },
  merchant: { group: 'Quests & Karte', name: 'Händler', p: [
    { d: rr(20, 52, 24, 6, 2), c: 'wood' }, { s: 'M32 10V54', c: 'wood', w: 4.5 }, { s: 'M10 18H54', c: 'gold', w: 4 },
    { s: 'M14 18L8 36M14 18L20 36M50 18L44 36M50 18L56 36', c: 'parch', w: 0.1, ink: 1.6 },
    { d: 'M5 36C5 44 23 44 23 36Z', c: 'gold', w: 2.5 }, { d: 'M41 36C41 44 59 44 59 36Z', c: 'gold', w: 2.5 }, { d: circ(32, 10, 4), c: 'gold', w: 2 } ] },

  // ---- Elemente & Zustände ----
  el_nature: { group: 'Elemente & Zustände', name: 'Natur', p: [
    { d: 'M12 52C10 30 24 12 54 10C54 38 38 54 12 52Z', c: 'green' },
    { s: 'M12 52C24 40 34 30 44 20M26 38L24 28M34 30L40 32', c: 'moss', w: 0.1, ink: 2 },
    { hl: 'M18 40C20 28 28 20 38 16', w: 2.5 } ] },
  el_fire: { group: 'Elemente & Zustände', name: 'Feuer', p: [
    { d: 'M32 58C18 58 12 48 14 38C16 28 24 26 24 16C30 20 32 26 32 30C36 24 38 16 36 6C48 14 54 28 52 40C50 50 44 58 32 58Z', c: 'fire' },
    { d: 'M32 56C25 56 22 50 23 45C24 40 28 38 29 33C33 37 33 41 33 44C36 42 38 38 38 35C42 40 43 45 42 49C41 53 37 56 32 56Z', c: 'gold', w: 2 } ] },
  el_frost: { group: 'Elemente & Zustände', name: 'Frost', p: [
    { d: 'M32 4L40 18L32 60L24 18Z', c: 'frost' }, { d: 'M10 26L24 22L28 52Z', c: 'frost', w: 2.5 },
    { d: 'M54 26L40 22L36 52Z', c: 'frost', w: 2.5 }, { hl: 'M30 12L27 22', w: 2.5 } ] },
  st_poison: { group: 'Elemente & Zustände', name: 'Gift', p: [
    { d: 'M30 10C37 22 46 30 46 40C46 50 39 56 30 56C21 56 14 50 14 40C14 30 23 22 30 10Z', c: 'poison' },
    { d: circ(48, 18, 6), c: 'poison', w: 2.5 }, { d: circ(52, 32, 3.5), c: 'poison', w: 2 },
    { d: ell(24, 40, 3.5, 4.5), c: 'dark', w: 1.2 }, { d: ell(36, 40, 3.5, 4.5), c: 'dark', w: 1.2 } ] },
  st_burn: { group: 'Elemente & Zustände', name: 'Brennt', p: [
    { d: 'M20 58C12 58 8 52 10 46C12 40 16 38 16 32C20 36 21 40 21 42C24 38 24 34 23 30C30 34 32 42 31 48C30 54 26 58 20 58Z', c: 'fire', w: 2.5 },
    { d: 'M44 58C36 58 32 52 34 44C36 36 42 34 42 24C48 30 50 34 50 38C54 32 54 26 52 18C60 26 62 38 60 46C58 54 52 58 44 58Z', c: 'fire' } ] },
  st_frozen: { group: 'Elemente & Zustände', name: 'Gefroren', p: [
    { s: 'M32 6V58M9.5 19L54.5 45M9.5 45L54.5 19', c: 'frost', w: 5 },
    { s: 'M26 10L32 16L38 10M26 54L32 48L38 54M10 28L18 26L15 18M54 36L46 38L49 46M10 36L18 38L15 46M54 28L46 26L49 18', c: 'frost', w: 3.2 } ] },
  st_stun: { group: 'Elemente & Zustände', name: 'Betäubt', p: [
    { s: 'M10 40C10 30 54 30 54 40C54 50 10 50 10 40', c: 'parch', w: 3 },
    { d: star(16, 30, 9, 4), c: 'gold', w: 2.5 }, { d: star(46, 26, 11, 4.6), c: 'gold' }, { d: star(32, 50, 8, 3.5), c: 'gold', w: 2.5 } ] },
  st_cold: { group: 'Elemente & Zustände', name: 'Kälte', p: [
    { d: 'M26 12C26 4 38 4 38 12V38C44 41 46 46 46 50C46 57 40 60 32 60C24 60 18 57 18 50C18 46 20 41 26 38Z', c: 'cream' },
    { d: circ(32, 50, 8), c: 'blue', w: 2.5 }, { s: 'M32 44V20', c: 'blue', w: 4.5 },
    { s: 'M42 16H48M42 24H48M42 32H48', c: 'parch', w: 0.1, ink: 2 } ] },

  // ---- Klassen & Fertigkeiten ----
  cls_knight: { group: 'Klassen & Fertigkeiten', name: 'Ritter', p: [
    { d: 'M32 6L54 12V30C54 44 44 54 32 60C20 54 10 44 10 30V12Z', c: 'iron' },
    { d: 'M32 6L54 12V30C54 44 44 54 32 60Z', c: 'blue', w: 2.5 },
    { d: 'M17 24L32 34L47 24V31L32 42L17 31Z', c: 'gold', w: 2.5 }, { hl: 'M15 16V30', w: 3 } ] },
  cls_mage: { group: 'Klassen & Fertigkeiten', name: 'Zauberer', p: [
    { d: 'M18 58L22 46H42L46 58Z', c: 'wood' }, { d: circ(32, 28, 19), c: 'purple' },
    { d: star(38, 22, 6, 2.2, 4), c: 'cream', w: 0 }, { d: star(25, 33, 4, 1.5, 4), c: 'cream', w: 0 },
    { hl: 'M19 25C20 17 26 12 32 11', w: 3.5 } ] },
  cls_ranger: { group: 'Klassen & Fertigkeiten', name: 'Waldläufer', p: [
    { s: 'M18 6C44 14 44 50 18 58', c: 'wood', w: 6 }, { s: 'M18 6V58', c: 'parch', w: 0.1, ink: 1.6 },
    { s: 'M10 32H52', c: 'iron', w: 2.6 }, { d: 'M50 26L60 32L50 38Z', c: 'iron', w: 2.2 },
    { d: 'M8 26L16 32L8 38L12 32Z', c: 'green', w: 2 } ] },
  cls_druid: { group: 'Klassen & Fertigkeiten', name: 'Druide', p: [
    { s: 'M22 60L30 30C32 22 30 14 24 8', c: 'wood', w: 6 },
    { d: 'M30 26C34 14 46 10 56 12C54 24 44 30 30 26Z', c: 'green', w: 2.5 },
    { d: 'M26 18C22 10 12 8 6 10C8 18 16 22 26 18Z', c: 'green', w: 2.5 }, { d: circ(30, 30, 5), c: 'gold', w: 2 } ] },
  sk_sword: { group: 'Klassen & Fertigkeiten', name: 'Schwertangriff', p: [
    { d: 'M46 6L58 6L58 18L26 46L18 38Z', c: 'iron' }, { s: 'M10 34L30 54', c: 'gold', w: 5 },
    { s: 'M20 44L10 54', c: 'leather', w: 5.5 }, { d: circ(8.5, 55.5, 4), c: 'gold', w: 2 }, { hl: 'M50 10L28 30', w: 2.5 } ] },
  sk_whirl: { group: 'Klassen & Fertigkeiten', name: 'Wirbelschlag', p: [
    { d: 'M32 6C47 6 58 17 58 32C56 20 45 13 34 16C22 19 18 34 28 42C16 40 8 30 10 20C13 12 22 6 32 6Z', c: 'blue' },
    { d: 'M32 58C17 58 6 47 6 32C8 44 19 51 30 48C42 45 46 30 36 22C48 24 56 34 54 44C51 52 42 58 32 58Z', c: 'frost' },
    { d: 'M40 24L52 12L56 16L44 28Z', c: 'iron', w: 2.5 } ] },
  sk_dodge: { group: 'Klassen & Fertigkeiten', name: 'Ausweichen', p: [
    { d: 'M30 14H44V38L56 46C58 48 58 54 54 54H26C24 54 22 52 22 50V40Z', c: 'leather' },
    { s: 'M26 46H56', c: 'wood', w: 0.1, ink: 2 }, { s: 'M4 24H18M8 34H20M4 44H16', c: 'parch', w: 3.5 } ] },
  sk_stomp: { group: 'Klassen & Fertigkeiten', name: 'Bodenstampfen', p: [
    { d: ell(32, 50, 26, 8), c: 'stone' }, { s: 'M32 46L28 52L34 55M20 48L14 52M44 48L52 51', c: 'stone', w: 0.1, ink: 2 },
    { d: 'M24 8H40V30L48 36C50 38 50 42 46 42H20C18 42 16 40 18 36L24 30Z', c: 'leather' },
    { s: 'M10 32L4 28M54 32L60 28M14 24L10 18M50 24L54 18', c: 'gold', w: 3.2 } ] },
  sk_shield: { group: 'Klassen & Fertigkeiten', name: 'Schildblock', p: [
    { d: circ(32, 33, 24), c: 'wood' }, { d: circ(32, 33, 24), c: 'none', ring: 'iron' },
    { d: circ(32, 33, 8), c: 'iron', w: 2.5 }, { s: 'M32 9V25M32 41V57M8 33H24M40 33H56', c: 'iron', w: 3 } ] },

  // ---- Controller & Tasten ----
  pad_a: { group: 'Tasten', name: 'Xbox A', p: [{ d: circ(32, 32, 26), c: 'dark' }, { hl: circ(32, 32, 23), w: 1.6, o: 0.45 }, { s: wordC('A', 32, 32, 26), c: 'green', w: 5.5 }] },
  pad_b: { group: 'Tasten', name: 'Xbox B', p: [{ d: circ(32, 32, 26), c: 'dark' }, { hl: circ(32, 32, 23), w: 1.6, o: 0.45 }, { s: wordC('B', 32, 32, 26), c: 'red', w: 5.5 }] },
  pad_x: { group: 'Tasten', name: 'Xbox X', p: [{ d: circ(32, 32, 26), c: 'dark' }, { hl: circ(32, 32, 23), w: 1.6, o: 0.45 }, { s: wordC('X', 32, 32, 26), c: 'blue', w: 5.5 }] },
  pad_y: { group: 'Tasten', name: 'Xbox Y', p: [{ d: circ(32, 32, 26), c: 'dark' }, { hl: circ(32, 32, 23), w: 1.6, o: 0.45 }, { s: wordC('Y', 32, 32, 26), c: 'gold', w: 5.5 }] },
  pad_lb: { group: 'Tasten', name: 'LB', p: [{ d: 'M6 44V30C6 22 14 18 22 18H42C50 18 58 22 58 30V44Z', c: 'dark' }, { hl: 'M9 42V30C9 24 15 21 22 21H42C49 21 55 24 55 30V42Z', w: 1.6, o: 0.45 }, { s: wordC('LB', 32, 32, 16), c: 'cream', w: 4 }] },
  pad_rt: { group: 'Tasten', name: 'RT', p: [{ d: 'M14 58V22C14 10 22 6 32 6C42 6 50 10 50 22V58Z', c: 'dark' }, { hl: 'M17 55V22C17 13 23 9 32 9C41 9 47 13 47 22V55Z', w: 1.6, o: 0.45 }, { s: wordC('RT', 32, 34, 16), c: 'cream', w: 4 }] },
  ps_cross: { group: 'Tasten', name: 'PS Kreuz', p: [{ d: circ(32, 32, 26), c: 'dark' }, { hl: circ(32, 32, 23), w: 1.6, o: 0.45 }, { s: 'M22 22L42 42M42 22L22 42', c: 'blue', w: 4.5 }] },
  ps_circle: { group: 'Tasten', name: 'PS Kreis', p: [{ d: circ(32, 32, 26), c: 'dark' }, { hl: circ(32, 32, 23), w: 1.6, o: 0.45 }, { s: circ(32, 32, 11), c: 'red', w: 4.5 }] },
  ps_square: { group: 'Tasten', name: 'PS Quadrat', p: [{ d: circ(32, 32, 26), c: 'dark' }, { hl: circ(32, 32, 23), w: 1.6, o: 0.45 }, { s: 'M21 21H43V43H21Z', c: 'rose', w: 4.5 }] },
  ps_triangle: { group: 'Tasten', name: 'PS Dreieck', p: [{ d: circ(32, 32, 26), c: 'dark' }, { hl: circ(32, 32, 23), w: 1.6, o: 0.45 }, { s: 'M32 19L45 41H19Z', c: 'teal', w: 4.5 }] },
  ps_r2: { group: 'Tasten', name: 'R2', p: [{ d: 'M14 58V22C14 10 22 6 32 6C42 6 50 10 50 22V58Z', c: 'dark' }, { hl: 'M17 55V22C17 13 23 9 32 9C41 9 47 13 47 22V55Z', w: 1.6, o: 0.45 }, { s: wordC('R2', 32, 34, 16), c: 'cream', w: 4 }] },
  key: { group: 'Tasten', name: 'Taste (Beschriftung per Text)', p: [
    { d: rr(6, 8, 52, 50, 9), c: 'stone' }, { d: rr(11, 10, 42, 38, 7), c: 'cream', w: 2.5 }, { hl: 'M15 16V38', w: 2.5 } ] },
  mouse_l: { group: 'Tasten', name: 'Linke Maustaste', p: [
    { d: 'M14 26C14 12 22 6 32 6C42 6 50 12 50 26V40C50 52 42 58 32 58C22 58 14 52 14 40Z', c: 'cream' },
    { d: 'M14 26C14 12 22 6 32 6V28H14Z', c: 'gold', w: 2.5 }, { s: 'M32 6V28M14 28H50', c: 'cream', w: 0.1, ink: 2 } ] },
  touch_stick: { group: 'Tasten', name: 'Touch-Stick', p: [
    { d: circ(32, 32, 26), c: 'dark', o: 0.85 }, { hl: circ(32, 32, 23), w: 1.6, o: 0.45 }, { d: circ(32, 32, 12), c: 'parch' }, { hl: 'M24 28C25 24 28 22 31 21', w: 2.5 },
    { s: 'M32 4V9M32 55V60M4 32H9M55 32H60', c: 'parch', w: 2.6 } ] },
  touch_tap: { group: 'Tasten', name: 'Tippen', p: [
    { s: circ(30, 18, 11), c: 'parch', w: 2.4 },
    { d: 'M26 20C26 14 34 14 34 20V34L44 36C50 37 52 40 51 46L48 58H28L18 44C16 40 20 37 24 40L26 42Z', c: 'bone' } ] },
};

Object.assign(ICONS, more({ circ, ell, rr, star, wordC }));

// ---------- Ausgabe ----------
function grad(id, [a, b, c]) {
  return `<linearGradient id="g-${id}" x1="0.15" y1="0.05" x2="0.85" y2="0.95"><stop offset="0" stop-color="${a}"/><stop offset="0.5" stop-color="${b}"/><stop offset="1" stop-color="${c}"/></linearGradient>` +
    `<linearGradient id="gs-${id}" gradientUnits="userSpaceOnUse" x1="10" y1="4" x2="54" y2="60"><stop offset="0" stop-color="${a}"/><stop offset="0.5" stop-color="${b}"/><stop offset="1" stop-color="${c}"/></linearGradient>` +
    `<linearGradient id="gf-${id}" x1="0.85" y1="0.95" x2="0.15" y2="0.05"><stop offset="0" stop-color="${a}"/><stop offset="0.55" stop-color="${b}"/><stop offset="1" stop-color="${c}"/></linearGradient>`;
}

function render(p) {
  const shadow = [], body = [];
  for (const it of p) {
    if (it.d !== undefined && it.c !== undefined && it.d) {
      const w = it.w ?? 3.2;
      shadow.push(`<path d="${it.d}"/>`);
      if (it.ring) { body.push(`<path d="${it.d}" fill="none" stroke="${INK}" stroke-width="7"/><path d="${it.d}" fill="none" stroke="url(#gs-${it.ring})" stroke-width="4"/>`); continue; }
      const fill = it.c === 'none' ? 'none' : `url(#${it.flip ? 'gf' : 'g'}-${it.c})`;
      body.push(`<path d="${it.d}" fill="${fill}"${w ? ` stroke="${INK}" stroke-width="${w}"` : ''}${it.o ? ` opacity="${it.o}"` : ''}/>`);
    } else if (it.s) {
      const w = it.w, ink = it.ink;
      shadow.push(`<path d="${it.s}" fill="none" stroke-width="${w + (ink ?? 2.6) * 2}"/>`);
      body.push(`<path d="${it.s}" fill="none" stroke="${INK}" stroke-width="${ink ? ink : w + 5.2}"/>`);
      if (!ink) body.push(`<path d="${it.s}" fill="none" stroke="url(#gs-${it.c})" stroke-width="${w}"/>`);
    } else if (it.s2) {
      body.push(`<path d="${it.s2}" fill="none" stroke="${it.fill}" stroke-width="2.4" stroke-dasharray="4 3.5"/>`);
    } else if (it.hl) {
      body.push(`<path d="${it.hl}" fill="none" stroke="${CREAM}" stroke-width="${it.w ?? 3}" opacity="${it.o ?? 0.6}"/>`);
    } else if (it.sh) {
      body.push(`<path d="${it.sh}" fill="${INK}" opacity="${it.o ?? 0.2}"/>`);
    } else if (it.fill && it.d) {
      body.push(`<path d="${it.d}" fill="${it.fill}" opacity="${it.o ?? 1}"/>`);
    }
  }
  return `<g transform="translate(1.6 2.2)" fill="${INK}" stroke="${INK}" opacity="0.3" stroke-linejoin="round" stroke-linecap="round">${shadow.join('')}</g>` +
    `<g stroke-linejoin="round" stroke-linecap="round" filter="url(#paint)">${body.join('')}</g>`;
}

// „Gemalt“: Kanten minimal verwackelt (wie mit dem Pinsel), dazu feine Körnung in der Farbe
const PAINT = `<filter id="paint" x="-8%" y="-8%" width="116%" height="116%" color-interpolation-filters="sRGB">` +
  `<feTurbulence type="fractalNoise" baseFrequency="0.09" numOctaves="2" seed="4" result="w"/>` +
  `<feDisplacementMap in="SourceGraphic" in2="w" scale="1.3" xChannelSelector="R" yChannelSelector="G" result="d"/>` +
  `<feTurbulence type="fractalNoise" baseFrequency="0.22" numOctaves="3" seed="9" result="n"/>` +
  `<feColorMatrix in="n" type="matrix" values="0 0 0 0 0.16 0 0 0 0 0.1 0 0 0 0 0.06 0 0 0 0.8 -0.52" result="g"/>` +
  `<feComposite in="g" in2="d" operator="in" result="gi"/>` +
  `<feColorMatrix in="n" type="matrix" values="0 0 0 0 1 0 0 0 0 0.97 0 0 0 0 0.88 0 0 0 -0.9 0.36" result="h"/>` +
  `<feComposite in="h" in2="d" operator="in" result="hi"/>` +
  `<feMerge><feMergeNode in="d"/><feMergeNode in="gi"/><feMergeNode in="hi"/></feMerge></filter>`;
const defs = PAINT + Object.entries(C).map(([k, v]) => grad(k, v)).join('');
const symbols = Object.entries(ICONS).map(([id, ic]) => `<symbol id="i-${id}" viewBox="0 0 64 64">${render(ic.p)}</symbol>`).join('\n');
const svg = `<svg xmlns="http://www.w3.org/2000/svg"><defs>${defs}</defs>\n${symbols}\n</svg>\n`;
const outDir = path.join(ROOT, 'public/icons/ui');
fs.mkdirSync(outDir, { recursive: true });
fs.writeFileSync(path.join(outDir, 'icons.svg'), svg);
// Einzeldateien für CSS-Hintergründe und Canvas (Karten): gleiches Bild, eigenständiges SVG
const single = path.join(outDir, 'single');
fs.rmSync(single, { recursive: true, force: true });
fs.mkdirSync(single, { recursive: true });
for (const [id, ic] of Object.entries(ICONS)) {
  const used = new Set([...render(ic.p).matchAll(/url\(#(g[fs]?-[a-z]+|paint)\)/g)].map((m) => m[1]));
  const d = PAINT + Object.entries(C).map(([k, v]) => grad(k, v)).join('').split(/(?=<linearGradient)/).filter((g) => used.has(g.match(/id="([^"]+)"/)?.[1])).join('');
  fs.writeFileSync(path.join(single, `${id}.svg`), `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 64 64" width="64" height="64"><defs>${d}</defs>${render(ic.p)}</svg>\n`);
}
fs.writeFileSync(path.join(ROOT, 'src/data/iconList.json'), JSON.stringify(Object.fromEntries(Object.entries(ICONS).map(([id, ic]) => [id, { group: ic.group, name: ic.name }])), null, 1) + '\n');
console.log(`icons.svg: ${Object.keys(ICONS).length} Icons, ${(svg.length / 1024).toFixed(1)} KB`);

// Vorschau-Seite (Übersichtsbild)
const prev = process.argv[2];
if (prev) {
  const groups = {};
  for (const [id, ic] of Object.entries(ICONS)) (groups[ic.group] ||= []).push([id, ic]);
  const use = (id, s) => `<svg width="${s}" height="${s}"><use href="#i-${id}"/></svg>`;
  const html = `<!doctype html><meta charset="utf-8"><style>
svg.atlas{position:absolute;width:0;height:0}\nbody{margin:0;background:#2a1d15;font-family:Georgia,serif;color:#e8dbbd;padding:28px 34px;width:1560px}
h1{font-size:30px;margin:0 0 4px;color:#e8c77a} .sub{opacity:.8;margin-bottom:18px;font-size:15px}
.grp{background:linear-gradient(#3d2c20,#2f2118);border:2px solid #6b4a2e;border-radius:12px;padding:10px 14px 14px;margin-bottom:14px}
.grp h2{font-size:17px;margin:0 0 8px;color:#d9b766}
.row{display:flex;flex-wrap:wrap;gap:6px}
.it{width:104px;text-align:center;font-size:11.5px;line-height:1.2}
.it svg{display:block;margin:0 auto 3px}
.cmp{display:flex;gap:18px;align-items:flex-end}
.parch{background:#e8dbbd;color:#3b2a1e;border-color:#b49a6c}
.parch h2{color:#7d5f17}
.sz{display:flex;gap:16px;align-items:flex-end}
.emo{font-size:40px;line-height:48px}
</style>${svg.replace('<svg ', '<svg class="atlas" ')}
<h1>Kaladronien – Icon-Stil (Entwurf)</h1>
<div class="sub">Ein Satz für alles: Tintenumriss, gemalte Verläufe (Licht oben links), Lichtkante, weicher Schatten. Vektor-Atlas → überall scharf. ${Object.keys(ICONS).length} Muster-Icons.</div>
${Object.entries(groups).map(([g, list]) => `<div class="grp"><h2>${g}</h2><div class="row">${list.map(([id, ic]) => `<div class="it">${use(id, 64)}${ic.name}</div>`).join('')}</div></div>`).join('')}
<div>
<div class="grp"><h2>Nahaufnahme (128 px)</h2><div class="row">${['heart', 'coin', 'cls_knight', 'el_fire', 'potion_life'].map((id) => use(id, 128)).join('')}</div></div>
<div class="grp"><h2>Größen (16 · 24 · 32 · 48 · 80 px)</h2><div class="sz">${['heart', 'coin', 'quest_new', 'pad_a', 'el_fire'].map((id) => [16, 24, 32, 48, 80].map((s) => use(id, s)).join('')).join('<span style="width:14px"></span>')}</div></div>
</div>
<div style="display:flex;gap:14px">
<div class="grp parch" style="flex:1"><h2>Auf Pergament (Questlog, Tooltip)</h2><div class="row">${['quest_new', 'quest_done', 'coin', 'xp', 'el_nature', 'el_fire', 'el_frost', 'st_poison', 'chest', 'pin', 'home', 'boss'].map((id) => use(id, 48)).join('')}</div></div>
<div class="grp" style="flex:1"><h2>Vorher (Emoji) → nachher</h2><div class="cmp">${[['❤️', 'heart'], ['💧', 'mana'], ['🪙', 'coin'], ['📜', 'quest'], ['🗺️', 'map'], ['🔥', 'el_fire'], ['🛡️', 'cls_knight'], ['🌀', 'sk_whirl']].map(([e, id]) => `<div style="text-align:center"><div class="emo">${e}</div>${use(id, 48)}</div>`).join('')}</div></div>
</div>`;
  fs.writeFileSync(path.join(prev, 'icons_preview.html'), html);
  console.log('Vorschau:', path.join(prev, 'icons_preview.html'));
}
