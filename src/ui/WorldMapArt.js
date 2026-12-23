/**
 * Zeichnet die Weltkarte als alte Pergamentkarte (Canvas 2D, ohne Bilddateien):
 * Tusche-Linien, kleine Berge, Wälder, Fluss, Küste mit Wellen, Kompassrose, Titel-Band.
 *
 * Koordinaten: Kartenpunkte x 0…1000 (Osten), y 0…700 (Süden) – wie `position` in areas.js.
 * Das Grundbild wird einmal in hoher Auflösung gezeichnet (`drawBase`); Nebel, Wolken,
 * Wege und Gebiets-Plaketten kommen jedes Bild neu darüber (WorldMapScreen.js).
 * Gezeichnet wird mit festem Zufall – die Karte sieht also jedes Mal gleich aus.
 */
export const MAP_W = 1000, MAP_H = 700;

/** Gedämpfte Kartenfarben (ART_STYLE.md: erdig, warm, keine grellen Töne) */
export const INK = '#4a3826';
const C = {
  paper: '#e8d6ac', paperLight: '#f0e2bf', paperDark: '#c9ae7c',
  sea: '#a7b4a4', seaDeep: '#93a495', shore: '#d9c79a',
  forest: '#7f9660', forestDark: '#62784a', forestLight: '#9aad72',
  mountain: '#cdbd96', mountainShade: '#a8977a', snow: '#f3ebd6',
  sand: '#e0c48c', sandDark: '#c7a66e', swamp: '#8d9468', swampWater: '#8ea09a',
  water: '#8fa6a2', roof: '#a8644a', roofDark: '#8a4e3a', grass: '#b7b981',
};

/** Fester Zufall */
export function rng(seed) {
  return () => {
    seed = (seed + 0x6d2b79f5) | 0;
    let t = Math.imul(seed ^ (seed >>> 15), 1 | seed);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

/** Unregelmäßiger, runder Umriss (für Gebiete, Inseln, Pfützen) */
export function blob(cx, cy, r, seed, rough = 0.22, n = 28, squash = 0.8) {
  const R = rng(seed), k = [R() * 6, R() * 6, R() * 6];
  const pts = [];
  for (let i = 0; i < n; i++) {
    const a = (i / n) * Math.PI * 2;
    const f = 1 + rough * (Math.sin(a * 2 + k[0]) * 0.5 + Math.sin(a * 3 + k[1]) * 0.35 + Math.sin(a * 5 + k[2]) * 0.2);
    pts.push([cx + Math.cos(a) * r * f, cy + Math.sin(a) * r * f * squash]);
  }
  return pts;
}

/** Weicher, geschlossener Pfad durch Punkte */
export function smoothPath(ctx, pts, closed = true) {
  const n = pts.length;
  const mid = (a, b) => [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2];
  ctx.beginPath();
  if (closed) {
    let m = mid(pts[n - 1], pts[0]);
    ctx.moveTo(m[0], m[1]);
    for (let i = 0; i < n; i++) { m = mid(pts[i], pts[(i + 1) % n]); ctx.quadraticCurveTo(pts[i][0], pts[i][1], m[0], m[1]); }
    ctx.closePath();
  } else {
    ctx.moveTo(pts[0][0], pts[0][1]);
    for (let i = 1; i < n - 1; i++) { const m = mid(pts[i], pts[i + 1]); ctx.quadraticCurveTo(pts[i][0], pts[i][1], m[0], m[1]); }
    ctx.lineTo(pts[n - 1][0], pts[n - 1][1]);
  }
}

// ---------------------------------------------------------------------------
//  Küste und Fluss
// ---------------------------------------------------------------------------
/** Küstenlinie: westlich davon liegt das Meer */
const COAST = [[0, 178], [60, 165], [120, 150], [190, 128], [250, 108], [310, 96], [360, 86], [410, 82],
  [450, 90], [490, 120], [530, 170], [570, 240], [610, 285], [650, 305], [700, 318]];
export function coastPoints() {
  const R = rng(91), pts = [];
  for (let y = 0; y <= MAP_H; y += 8) {
    let x = 0;
    for (let i = 0; i < COAST.length - 1; i++) {
      const [y0, x0] = COAST[i], [y1, x1] = COAST[i + 1];
      if (y >= y0 && y <= y1) { const t = (y - y0) / (y1 - y0); x = x0 + (x1 - x0) * (t * t * (3 - 2 * t)); break; }
    }
    x += Math.sin(y * 0.09) * 7 + Math.sin(y * 0.31 + 2) * 3 + (R() - 0.5) * 5;
    pts.push([x, y]);
  }
  return pts;
}
/** Liegt ein Punkt im Meer? */
export function inSea(x, y, coast) {
  const i = Math.max(0, Math.min(coast.length - 1, Math.round(y / 8)));
  return x < coast[i][0] - 6;
}

const RIVER = [[600, 150], [585, 205], [556, 258], [548, 312], [560, 360], [552, 420], [530, 478], [500, 528],
  [452, 566], [400, 600], [345, 632], [300, 652]];

// ---------------------------------------------------------------------------
//  Kleine Zeichen (Tusche + gedämpfte Farbe)
// ---------------------------------------------------------------------------
function stroke(ctx, w = 1.4, col = INK, a = 1) { ctx.lineWidth = w; ctx.strokeStyle = col; ctx.globalAlpha = a; ctx.stroke(); ctx.globalAlpha = 1; }

function mountain(ctx, x, y, s, R, snow, color) {
  const px = x + (R() - 0.5) * s * 0.3, py = y - s * (1.15 + R() * 0.35);
  ctx.beginPath(); ctx.moveTo(x - s, y); ctx.lineTo(px, py); ctx.lineTo(x + s, y); ctx.closePath();
  ctx.fillStyle = color ? C.mountain : C.paperLight; ctx.fill();
  // Schattenseite (rechts) schraffiert
  ctx.save(); ctx.clip();
  ctx.fillStyle = color ? C.mountainShade : 'rgba(120,95,65,.25)';
  ctx.beginPath(); ctx.moveTo(px, py); ctx.lineTo(x + s, y); ctx.lineTo(px + s * 0.1, y); ctx.closePath(); ctx.fill();
  ctx.beginPath();
  for (let i = 1; i < 6; i++) { const t = i / 6; ctx.moveTo(px + (x + s - px) * t, py + (y - py) * t); ctx.lineTo(px + (x + s - px) * t - s * 0.25, y); }
  stroke(ctx, 0.7, INK, 0.45);
  if (snow) {
    ctx.fillStyle = C.snow;
    ctx.beginPath(); ctx.moveTo(px, py);
    const sy = py + (y - py) * 0.32;
    ctx.lineTo(px - s * 0.34, sy); ctx.lineTo(px - s * 0.12, sy - 3); ctx.lineTo(px + s * 0.04, sy + 2);
    ctx.lineTo(px + s * 0.18, sy - 2); ctx.lineTo(px + s * 0.36, sy); ctx.closePath(); ctx.fill();
  }
  ctx.restore();
  ctx.beginPath(); ctx.moveTo(x - s, y); ctx.lineTo(px, py); ctx.lineTo(x + s, y);
  stroke(ctx, 1.5);
}

function tree(ctx, x, y, s, R, color) {
  ctx.beginPath(); ctx.moveTo(x, y); ctx.lineTo(x, y - s * 0.9); stroke(ctx, 1.1);
  ctx.beginPath(); ctx.arc(x, y - s * 1.05, s * 0.62, 0, Math.PI * 2);
  ctx.fillStyle = color ? [C.forest, C.forestDark, C.forestLight][Math.floor(R() * 3)] : C.paperLight;
  ctx.fill(); stroke(ctx, 1.2);
  ctx.beginPath(); ctx.arc(x + s * 0.18, y - s * 0.95, s * 0.34, 0.2, 1.6); stroke(ctx, 0.7, INK, 0.5);
}

function pine(ctx, x, y, s, R, color) {
  ctx.beginPath(); ctx.moveTo(x, y - s * 1.9); ctx.lineTo(x - s * 0.6, y - s * 0.2); ctx.lineTo(x + s * 0.6, y - s * 0.2); ctx.closePath();
  ctx.fillStyle = color ? (R() < 0.5 ? C.forestDark : C.forest) : C.paperLight; ctx.fill(); stroke(ctx, 1.1);
  ctx.beginPath(); ctx.moveTo(x, y - s * 0.2); ctx.lineTo(x, y); stroke(ctx, 1.1);
}

function hill(ctx, x, y, s) {
  ctx.beginPath(); ctx.moveTo(x - s, y); ctx.quadraticCurveTo(x, y - s * 0.9, x + s, y); stroke(ctx, 1.1, INK, 0.7);
  ctx.beginPath(); ctx.moveTo(x + s * 0.1, y - s * 0.35); ctx.quadraticCurveTo(x + s * 0.5, y - s * 0.3, x + s * 0.7, y - s * 0.05); stroke(ctx, 0.7, INK, 0.4);
}

function house(ctx, x, y, s, R) {
  ctx.fillStyle = C.paperLight;
  ctx.fillRect(x - s * 0.6, y - s * 0.8, s * 1.2, s * 0.8);
  ctx.strokeStyle = INK; ctx.lineWidth = 1.1; ctx.strokeRect(x - s * 0.6, y - s * 0.8, s * 1.2, s * 0.8);
  ctx.beginPath(); ctx.moveTo(x - s * 0.78, y - s * 0.78); ctx.lineTo(x, y - s * 1.45); ctx.lineTo(x + s * 0.78, y - s * 0.78); ctx.closePath();
  ctx.fillStyle = R() < 0.5 ? C.roof : C.roofDark; ctx.fill(); stroke(ctx, 1.1);
  ctx.fillStyle = INK; ctx.fillRect(x - s * 0.12, y - s * 0.38, s * 0.24, s * 0.38);
}

function reed(ctx, x, y, s) {
  ctx.beginPath();
  for (let i = -1; i <= 1; i++) { ctx.moveTo(x + i * s * 0.25, y); ctx.quadraticCurveTo(x + i * s * 0.35, y - s * 0.6, x + i * s * 0.55, y - s); }
  stroke(ctx, 1, INK, 0.85);
  ctx.beginPath(); ctx.ellipse(x + s * 0.55, y - s * 1.05, s * 0.09, s * 0.2, 0.4, 0, Math.PI * 2); ctx.fillStyle = INK; ctx.fill();
}

function deadTree(ctx, x, y, s) {
  ctx.beginPath(); ctx.moveTo(x, y); ctx.lineTo(x, y - s * 1.4);
  ctx.moveTo(x, y - s * 0.8); ctx.lineTo(x - s * 0.5, y - s * 1.2);
  ctx.moveTo(x, y - s * 1.0); ctx.lineTo(x + s * 0.45, y - s * 1.45);
  stroke(ctx, 1.3, INK, 0.9);
}

function dune(ctx, x, y, s) {
  ctx.beginPath(); ctx.moveTo(x - s, y); ctx.quadraticCurveTo(x - s * 0.2, y - s * 0.55, x + s, y - s * 0.1);
  stroke(ctx, 1.1, INK, 0.75);
  ctx.beginPath(); ctx.moveTo(x - s * 0.1, y - s * 0.28); ctx.quadraticCurveTo(x + s * 0.4, y - s * 0.2, x + s * 0.7, y - s * 0.05); stroke(ctx, 0.7, INK, 0.4);
}

function cactus(ctx, x, y, s, color) {
  ctx.beginPath(); ctx.moveTo(x, y); ctx.lineTo(x, y - s);
  ctx.moveTo(x, y - s * 0.55); ctx.lineTo(x - s * 0.3, y - s * 0.55); ctx.lineTo(x - s * 0.3, y - s * 0.8);
  ctx.moveTo(x, y - s * 0.4); ctx.lineTo(x + s * 0.28, y - s * 0.4); ctx.lineTo(x + s * 0.28, y - s * 0.7);
  ctx.lineCap = 'round'; stroke(ctx, s * 0.22, color ? '#7a8a54' : INK, color ? 1 : 0.6);
  ctx.lineWidth = 1; ctx.lineCap = 'butt';
}

function palm(ctx, x, y, s, color) {
  ctx.beginPath(); ctx.moveTo(x, y); ctx.quadraticCurveTo(x + s * 0.3, y - s * 0.7, x + s * 0.1, y - s * 1.3); stroke(ctx, 1.4);
  const tx = x + s * 0.1, ty = y - s * 1.3;
  for (const a of [-2.6, -1.9, -1.2, -0.5, 0.2]) {
    ctx.beginPath(); ctx.moveTo(tx, ty);
    ctx.quadraticCurveTo(tx + Math.cos(a) * s * 0.5, ty + Math.sin(a) * s * 0.5 - s * 0.15, tx + Math.cos(a) * s * 0.85, ty + Math.sin(a) * s * 0.5 + s * 0.2);
    stroke(ctx, 1.6, color ? C.forestDark : INK, color ? 1 : 0.7);
  }
}

function wave(ctx, x, y, s) {
  ctx.beginPath(); ctx.moveTo(x - s, y);
  ctx.quadraticCurveTo(x - s * 0.5, y - s * 0.45, x, y); ctx.quadraticCurveTo(x + s * 0.5, y + s * 0.45, x + s, y);
  stroke(ctx, 1, INK, 0.45);
}

function shell(ctx, x, y, s) {
  ctx.beginPath(); ctx.moveTo(x, y + s * 0.5);
  for (let i = 0; i <= 4; i++) { const a = Math.PI + (i / 4) * Math.PI; ctx.lineTo(x + Math.cos(a) * s * 0.6, y + Math.sin(a) * s * 0.6); ctx.moveTo(x, y + s * 0.5); }
  stroke(ctx, 0.9, INK, 0.7);
  ctx.beginPath(); ctx.arc(x, y, s * 0.6, Math.PI, 0); stroke(ctx, 1, INK, 0.8);
}

function lighthouse(ctx, x, y, s) {
  ctx.beginPath(); ctx.moveTo(x - s * 0.35, y); ctx.lineTo(x - s * 0.2, y - s * 1.5); ctx.lineTo(x + s * 0.2, y - s * 1.5); ctx.lineTo(x + s * 0.35, y); ctx.closePath();
  ctx.fillStyle = C.paperLight; ctx.fill(); stroke(ctx, 1.2);
  ctx.beginPath(); ctx.moveTo(x - s * 0.28, y - s * 0.5); ctx.lineTo(x + s * 0.28, y - s * 0.5); ctx.moveTo(x - s * 0.24, y - s * 1.0); ctx.lineTo(x + s * 0.24, y - s * 1.0);
  stroke(ctx, 2.2, C.roof);
  ctx.beginPath(); ctx.moveTo(x - s * 0.3, y - s * 1.5); ctx.lineTo(x, y - s * 1.85); ctx.lineTo(x + s * 0.3, y - s * 1.5); ctx.closePath();
  ctx.fillStyle = C.roofDark; ctx.fill(); stroke(ctx, 1.1);
}

/** Schwebender Felsen mit Wiese oben und hängenden Wurzeln */
function floatingRock(ctx, x, y, s, R, color) {
  // Schatten am Boden
  ctx.beginPath(); ctx.ellipse(x + 6, y + s * 1.55, s * 0.75, s * 0.16, 0, 0, Math.PI * 2);
  ctx.fillStyle = 'rgba(74,56,38,.16)'; ctx.fill();
  ctx.beginPath();
  ctx.moveTo(x - s, y); ctx.quadraticCurveTo(x - s * 0.7, y + s * 0.5, x - s * 0.2, y + s * 0.95);
  ctx.lineTo(x, y + s * 1.2); ctx.lineTo(x + s * 0.25, y + s * 0.85); ctx.quadraticCurveTo(x + s * 0.8, y + s * 0.45, x + s, y);
  ctx.closePath();
  ctx.fillStyle = color ? C.mountain : C.paperLight; ctx.fill(); stroke(ctx, 1.5);
  ctx.beginPath();
  for (let i = 0; i < 6; i++) { const t = -0.7 + i * 0.28; ctx.moveTo(x + t * s, y + s * 0.15); ctx.lineTo(x + t * s * 0.6, y + s * (0.6 + R() * 0.3)); }
  stroke(ctx, 0.7, INK, 0.45);
  ctx.beginPath(); ctx.ellipse(x, y, s, s * 0.22, 0, 0, Math.PI * 2);
  ctx.fillStyle = color ? C.grass : C.paperLight; ctx.fill(); stroke(ctx, 1.4);
  tree(ctx, x - s * 0.35, y + 2, s * 0.32, R, color); tree(ctx, x + s * 0.3, y, s * 0.28, R, color);
  house(ctx, x + s * 0.02, y + 1, s * 0.26, R);
}

/** Kleine Tuschewolke (für Himmelsfels) */
export function inkCloud(ctx, x, y, s, fill = '#f4ead2', alpha = 1, outline = true) {
  ctx.globalAlpha = alpha;
  ctx.beginPath();
  ctx.arc(x - s * 0.55, y, s * 0.42, Math.PI * 0.5, Math.PI * 1.5);
  ctx.arc(x - s * 0.15, y - s * 0.32, s * 0.45, Math.PI, Math.PI * 1.9);
  ctx.arc(x + s * 0.35, y - s * 0.2, s * 0.4, Math.PI * 1.1, Math.PI * 2.05);
  ctx.arc(x + s * 0.65, y + s * 0.05, s * 0.3, Math.PI * 1.5, Math.PI * 0.5);
  ctx.closePath();
  ctx.fillStyle = fill; ctx.fill();
  if (outline) { ctx.lineWidth = 1.2; ctx.strokeStyle = INK; ctx.stroke(); }
  ctx.globalAlpha = 1;
}

/** Kompassrose */
function compass(ctx, x, y, s) {
  ctx.save(); ctx.translate(x, y);
  ctx.beginPath(); ctx.arc(0, 0, s * 0.62, 0, Math.PI * 2); stroke(ctx, 1.2, INK, 0.8);
  ctx.beginPath(); ctx.arc(0, 0, s * 0.56, 0, Math.PI * 2); stroke(ctx, 0.6, INK, 0.6);
  for (let i = 0; i < 8; i++) {
    const a = (i / 8) * Math.PI * 2 - Math.PI / 2, long = i % 2 === 0, L = long ? s : s * 0.55, w = long ? s * 0.16 : s * 0.1;
    for (const side of [-1, 1]) {
      ctx.beginPath(); ctx.moveTo(0, 0);
      ctx.lineTo(Math.cos(a) * L, Math.sin(a) * L);
      ctx.lineTo(Math.cos(a + side * Math.PI / 2) * w, Math.sin(a + side * Math.PI / 2) * w);
      ctx.closePath();
      ctx.fillStyle = side < 0 ? INK : (i === 0 ? '#a8644a' : C.paperLight); ctx.fill(); stroke(ctx, 0.9);
    }
  }
  ctx.beginPath(); ctx.arc(0, 0, s * 0.07, 0, Math.PI * 2); ctx.fillStyle = C.paperLight; ctx.fill(); stroke(ctx, 1);
  ctx.fillStyle = INK; ctx.font = `bold ${s * 0.32}px Alegreya, Georgia, serif`; ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
  ctx.fillText('N', 0, -s * 1.2); ctx.font = `${s * 0.22}px Alegreya, Georgia, serif`;
  ctx.fillText('S', 0, s * 1.15); ctx.fillText('O', s * 1.16, 0); ctx.fillText('W', -s * 1.18, 0);
  ctx.restore();
}

/** Schriftband mit Titel */
function ribbon(ctx, x, y, w, text) {
  const h = 34;
  ctx.save(); ctx.translate(x, y);
  for (const side of [-1, 1]) {   // Bandenden
    ctx.beginPath();
    ctx.moveTo(side * (w / 2 - 6), -h / 2 + 8); ctx.lineTo(side * (w / 2 + 22), -h / 2 + 8);
    ctx.lineTo(side * (w / 2 + 12), 4 + 8); ctx.lineTo(side * (w / 2 + 22), h / 2 + 8); ctx.lineTo(side * (w / 2 - 6), h / 2 + 8);
    ctx.closePath(); ctx.fillStyle = '#d7c294'; ctx.fill(); stroke(ctx, 1.2);
  }
  ctx.beginPath(); ctx.moveTo(-w / 2, -h / 2); ctx.quadraticCurveTo(0, -h / 2 - 8, w / 2, -h / 2);
  ctx.lineTo(w / 2, h / 2); ctx.quadraticCurveTo(0, h / 2 - 8, -w / 2, h / 2); ctx.closePath();
  ctx.fillStyle = C.paperLight; ctx.fill(); stroke(ctx, 1.4);
  ctx.fillStyle = INK; ctx.font = 'italic bold 21px Alegreya, Georgia, serif'; ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
  ctx.fillText(text, 0, 0);
  ctx.restore();
}

/**
 * Überschrift der Weltkarte in verzierter Kartenschrift: großes Band, rote Schmuck-Initiale,
 * gesperrte Buchstaben, kleine Zierranken links und rechts.
 */
function mapTitle(ctx, x, y, text) {
  ribbon(ctx, x, y + 4, 270, '');
  ctx.save(); ctx.translate(x, y + 4);
  ctx.textBaseline = 'middle';
  const first = text[0], rest = text.slice(1);
  ctx.font = 'bold 26px Alegreya, Georgia, serif';
  const sp = 2.2;   // Sperrung
  const restW = [...rest].reduce((w, ch) => w + ctx.measureText(ch).width + sp, -sp);
  ctx.font = 'bold 38px Alegreya, Georgia, serif';
  const firstW = ctx.measureText(first).width;
  let cx = -(firstW + 3 + restW) / 2;
  ctx.fillStyle = '#7a2e22'; ctx.textAlign = 'left';
  ctx.fillText(first, cx, 1);
  ctx.strokeStyle = 'rgba(60,30,15,.6)'; ctx.lineWidth = 0.8; ctx.strokeText(first, cx, 1);
  cx += firstW + 3;
  ctx.font = 'bold 26px Alegreya, Georgia, serif'; ctx.fillStyle = INK;
  for (const ch of rest) { ctx.fillText(ch, cx, 3); cx += ctx.measureText(ch).width + sp; }
  // Zierranken: kleine Spirale + Punkt auf jeder Seite
  ctx.strokeStyle = INK; ctx.lineWidth = 1.3; ctx.fillStyle = INK;
  for (const side of [-1, 1]) {
    const bx = side * 118;
    ctx.beginPath(); ctx.moveTo(bx, 3);
    ctx.bezierCurveTo(bx + side * 6, -8, bx + side * 14, -4, bx + side * 10, 3);
    ctx.bezierCurveTo(bx + side * 7, 8, bx + side * 3, 4, bx + side * 6, 1);
    ctx.stroke();
    ctx.beginPath(); ctx.arc(bx - side * 6, 3, 1.6, 0, Math.PI * 2); ctx.fill();
  }
  ctx.restore();
}

// ---------------------------------------------------------------------------
//  Grundbild
// ---------------------------------------------------------------------------
/**
 * Zeichnet das ganze Grundbild.
 * @param areas  [{ id, position:{x,y}, landschaft, umriss, open }] – offene Gebiete werden farbig gezeichnet
 * @param home   { position }  das Dorf in der Mitte
 * @param scale  Pixel pro Kartenpunkt
 */
export function drawBase(areas, home, scale = 2) {
  const cv = document.createElement('canvas');
  cv.width = MAP_W * scale; cv.height = MAP_H * scale;
  const ctx = cv.getContext('2d');
  ctx.scale(scale, scale);
  const R = rng(1234);
  const coast = coastPoints();

  // Pergament
  ctx.fillStyle = C.paper; ctx.fillRect(0, 0, MAP_W, MAP_H);
  for (let i = 0; i < 70; i++) {   // Flecken und hellere Stellen
    const x = R() * MAP_W, y = R() * MAP_H, r = 30 + R() * 120;
    const g = ctx.createRadialGradient(x, y, 0, x, y, r);
    const dark = R() < 0.55;
    g.addColorStop(0, dark ? 'rgba(160,120,70,.10)' : 'rgba(255,248,225,.16)');
    g.addColorStop(1, 'rgba(0,0,0,0)');
    ctx.fillStyle = g; ctx.fillRect(x - r, y - r, r * 2, r * 2);
  }

  // Meer (westlich der Küste) mit Uferlinien und Wellen
  ctx.beginPath(); ctx.moveTo(0, 0);
  for (const [x, y] of coast) ctx.lineTo(x, y);
  ctx.lineTo(0, MAP_H); ctx.closePath();
  ctx.fillStyle = C.sea; ctx.globalAlpha = 0.75; ctx.fill(); ctx.globalAlpha = 1;
  for (let k = 1; k <= 3; k++) {          // Uferlinien parallel zur Küste
    ctx.beginPath();
    coast.forEach(([x, y], i) => (i ? ctx.lineTo(x - k * 7, y) : ctx.moveTo(x - k * 7, y)));
    stroke(ctx, 0.8, INK, 0.38 - k * 0.09);
  }
  ctx.beginPath(); coast.forEach(([x, y], i) => (i ? ctx.lineTo(x, y) : ctx.moveTo(x, y)));
  stroke(ctx, 1.8);
  for (let i = 0; i < 60; i++) {
    const x = R() * 420, y = R() * MAP_H;
    if (inSea(x + 18, y, coast) && !(Math.hypot(x - 150, y - 625) < 90)) wave(ctx, x, y, 6 + R() * 5);
  }

  const areaOf = (type) => areas.filter((a) => a.landschaft === type);
  const inside = (pts, x, y) => {   // Punkt im Umriss?
    let c = false;
    for (let i = 0, j = pts.length - 1; i < pts.length; j = i++) {
      const [xi, yi] = pts[i], [xj, yj] = pts[j];
      if ((yi > y) !== (yj > y) && x < ((xj - xi) * (y - yi)) / (yj - yi) + xi) c = !c;
    }
    return c;
  };
  const regions = areas.map((a, i) => ({ a, pts: blob(a.position.x, a.position.y, a.umriss, 50 + i * 17) }));
  const inRegion = (x, y, pad = 0) => regions.some((r) => Math.hypot(x - r.a.position.x, y - r.a.position.y) < r.a.umriss + pad);

  // Gebietsflächen: leicht getönt (offen = Landschaftsfarbe, unerforscht = nur Papier)
  for (const { a, pts } of regions) {
    if (a.landschaft === 'insel' || a.landschaft === 'himmel') continue;
    smoothPath(ctx, pts);
    const tint = { wald: C.forestLight, berge: C.mountain, wueste: C.sand, sumpf: C.swamp, kueste: C.shore }[a.landschaft];
    ctx.fillStyle = tint || C.paperLight; ctx.globalAlpha = a.open ? 0.45 : 0.18; ctx.fill(); ctx.globalAlpha = 1;
  }

  // Fluss: von den Bergen am Dorf vorbei durchs Moor ins Meer
  smoothPath(ctx, RIVER, false);
  ctx.lineCap = 'round';
  stroke(ctx, 7.5, INK, 0.9); stroke(ctx, 5, C.water); ctx.lineCap = 'butt';
  ctx.beginPath(); ctx.setLineDash([4, 7]); smoothPath(ctx, RIVER.map(([x, y]) => [x - 1, y]), false); stroke(ctx, 0.7, '#f3ead2', 0.7); ctx.setLineDash([]);

  // --- Landschaften ---
  for (const a of areaOf('berge')) {
    const { x, y } = a.position, list = [];
    for (let i = 0; i < 34; i++) {
      const ang = R() * Math.PI * 2, d = Math.sqrt(R()) * a.umriss * 0.95;
      list.push([x + Math.cos(ang) * d * 1.25, Math.max(70, y + Math.sin(ang) * d * 0.55), 15 + R() * 16]);
    }
    list.sort((p, q) => p[1] - q[1]);
    for (const [mx, my, s] of list) mountain(ctx, mx, my, s, R, my < y + 10, a.open);
  }
  // Ein paar Hügel und Berge außerhalb (Ausläufer)
  for (let i = 0; i < 14; i++) {
    const x = 400 + R() * 360, y = 150 + R() * 70;
    if (!inRegion(x, y, 8) && !inSea(x, y, coast) && Math.hypot(x - home.position.x, y - home.position.y) > 90) mountain(ctx, x, y, 9 + R() * 7, R, false, false);
  }
  for (const a of areaOf('wald')) {
    const { x, y } = a.position, list = [];
    for (let i = 0; i < 95; i++) {
      const ang = R() * Math.PI * 2, d = Math.sqrt(R()) * a.umriss * 0.92;
      list.push([x + Math.cos(ang) * d * 1.15, y + Math.sin(ang) * d * 0.75, 8 + R() * 6, R() < 0.35]);
    }
    list.sort((p, q) => p[1] - q[1]);
    for (const [tx, ty, s, isPine] of list) { if (inSea(tx, ty, coast)) continue; (isPine ? pine : tree)(ctx, tx, ty, s, R, a.open); }
  }
  for (const a of areaOf('wueste')) {
    const { x, y } = a.position;
    for (let i = 0; i < 26; i++) {
      const ang = R() * Math.PI * 2, d = Math.sqrt(R()) * a.umriss;
      dune(ctx, x + Math.cos(ang) * d * 1.1, y + Math.sin(ang) * d * 0.8, 14 + R() * 12);
    }
    for (let i = 0; i < 9; i++) { const ang = R() * Math.PI * 2, d = Math.sqrt(R()) * a.umriss * 0.8; cactus(ctx, x + Math.cos(ang) * d, y + Math.sin(ang) * d * 0.7, 12 + R() * 5, a.open); }
    // Steinbogen
    ctx.beginPath(); ctx.moveTo(x + 28, y + 30); ctx.quadraticCurveTo(x + 46, y - 12, x + 66, y + 30); stroke(ctx, 6, a.open ? C.sandDark : C.paperDark); stroke(ctx, 1.2);
  }
  for (const a of areaOf('sumpf')) {
    const { x, y } = a.position;
    for (let i = 0; i < 14; i++) {
      const ang = R() * Math.PI * 2, d = Math.sqrt(R()) * a.umriss * 0.85;
      const px = x + Math.cos(ang) * d * 1.15, py = y + Math.sin(ang) * d * 0.7;
      smoothPath(ctx, blob(px, py, 9 + R() * 12, 300 + i, 0.3, 14, 0.55));
      ctx.fillStyle = a.open ? C.swampWater : 'rgba(150,160,150,.35)'; ctx.fill(); stroke(ctx, 1, INK, 0.7);
    }
    for (let i = 0; i < 30; i++) { const ang = R() * Math.PI * 2, d = Math.sqrt(R()) * a.umriss; reed(ctx, x + Math.cos(ang) * d * 1.1, y + Math.sin(ang) * d * 0.75, 9 + R() * 5); }
    for (let i = 0; i < 6; i++) { const ang = R() * Math.PI * 2, d = Math.sqrt(R()) * a.umriss * 0.8; deadTree(ctx, x + Math.cos(ang) * d, y + Math.sin(ang) * d * 0.7, 12 + R() * 6); }
  }
  for (const a of areaOf('kueste')) {
    const { x, y } = a.position;
    // Sandstrand entlang der Küste
    ctx.beginPath();
    const band = coast.filter(([, cy]) => Math.abs(cy - y) < a.umriss * 0.9);
    band.forEach(([cx, cy], i) => (i ? ctx.lineTo(cx + 2, cy) : ctx.moveTo(cx + 2, cy)));
    for (let i = band.length - 1; i >= 0; i--) ctx.lineTo(band[i][0] + 26 + Math.sin(i) * 6, band[i][1]);
    ctx.closePath(); ctx.fillStyle = a.open ? C.sand : 'rgba(220,200,160,.5)'; ctx.fill();
    for (let i = 0; i < 12; i++) shell(ctx, x - 40 + R() * 80, y - 70 + R() * 140, 4 + R() * 2);
    lighthouse(ctx, x - 52, y - 40, 22);
    for (let i = 0; i < 8; i++) palm(ctx, x - 10 + R() * 70, y - 60 + R() * 130, 14 + R() * 6, a.open);
  }
  for (const a of areaOf('insel')) {
    const { x, y } = a.position, pts = blob(x, y, a.umriss * 0.75, 777, 0.18, 24, 0.7);
    for (let k = 3; k >= 1; k--) {   // Uferlinien um die Insel
      smoothPath(ctx, blob(x, y, a.umriss * 0.75 + k * 7, 777, 0.18, 24, 0.7)); stroke(ctx, 0.8, INK, 0.34 - k * 0.08);
    }
    smoothPath(ctx, pts); ctx.fillStyle = a.open ? C.shore : C.paperLight; ctx.fill(); stroke(ctx, 1.6);
    // Schildkrötenkopf + Panzermuster
    ctx.beginPath(); ctx.ellipse(x + a.umriss * 0.78, y - 6, 12, 9, 0, 0, Math.PI * 2); ctx.fillStyle = a.open ? C.grass : C.paperLight; ctx.fill(); stroke(ctx, 1.3);
    ctx.beginPath(); ctx.arc(x + a.umriss * 0.82, y - 9, 1.6, 0, Math.PI * 2); ctx.fillStyle = INK; ctx.fill();
    ctx.beginPath();
    for (let i = 0; i < 6; i++) { const ang = (i / 6) * Math.PI * 2; ctx.moveTo(x, y); ctx.lineTo(x + Math.cos(ang) * a.umriss * 0.5, y + Math.sin(ang) * a.umriss * 0.35); }
    stroke(ctx, 0.8, INK, 0.4);
    for (let i = 0; i < 5; i++) palm(ctx, x - 30 + R() * 55, y - 14 + R() * 30, 12 + R() * 4, a.open);
  }
  for (const a of areaOf('himmel')) {
    const { x, y } = a.position;
    floatingRock(ctx, x, y - 10, 46, R, a.open);
    inkCloud(ctx, x - 52, y + 38, 26); inkCloud(ctx, x + 48, y + 30, 22);
  }

  // Einzelne Bäume und Hügel in der freien Landschaft
  for (let i = 0; i < 160; i++) {
    const x = R() * MAP_W, y = 30 + R() * (MAP_H - 60);
    if (inSea(x, y, coast) || inRegion(x, y, 14) || Math.hypot(x - home.position.x, y - home.position.y) < 70) continue;
    if (x > 905 && y > 520) continue;  // Kompass
    const k = R();
    if (k < 0.45) tree(ctx, x, y, 5 + R() * 3, R, true);
    else if (k < 0.6) pine(ctx, x, y, 4 + R() * 2.5, R, true);
    else hill(ctx, x, y, 9 + R() * 8);
  }

  // Dorf Sonnental: kleine Häuser um den Platz
  const hx = home.position.x, hy = home.position.y;
  ctx.beginPath(); ctx.arc(hx, hy, 34, 0, Math.PI * 2); ctx.fillStyle = 'rgba(205,180,120,.55)'; ctx.fill();
  ctx.beginPath(); ctx.arc(hx, hy + 2, 6, 0, Math.PI * 2); ctx.fillStyle = C.water; ctx.fill(); stroke(ctx, 1);
  const houses = [[-20, -10], [0, -22], [20, -12], [-26, 10], [24, 12], [-8, 22], [12, 24]];
  houses.sort((p, q) => p[1] - q[1]);
  for (const [dx, dy] of houses) house(ctx, hx + dx, hy + dy + 4, 9, R);

  // Rand: dünne Doppel-Tuschelinie + gedunkelte Ränder
  const vg = ctx.createRadialGradient(MAP_W / 2, MAP_H / 2, MAP_H * 0.45, MAP_W / 2, MAP_H / 2, MAP_W * 0.62);
  vg.addColorStop(0, 'rgba(0,0,0,0)'); vg.addColorStop(1, 'rgba(110,70,30,.32)');
  ctx.fillStyle = vg; ctx.fillRect(0, 0, MAP_W, MAP_H);
  ctx.strokeStyle = INK; ctx.lineWidth = 2; ctx.strokeRect(10, 10, MAP_W - 20, MAP_H - 20);
  ctx.lineWidth = 0.8; ctx.strokeRect(16, 16, MAP_W - 32, MAP_H - 32);

  compass(ctx, 930, 600, 46);
  mapTitle(ctx, 172, 58, 'Kaladronien');
  return { canvas: cv, regions, coast };
}
