import { drawUiIcon, firstIcon, uiStrip } from './UiIcons.js';
/**
 * Zeichnet einen Kartenausschnitt (für Minikarte und große Karte):
 * Pergament, Draufsicht des Gebiets, Nebel über Unbekanntem, Symbole, Figur.
 */
const PARCH = '#e6d3ab';
const fogCache = new WeakMap();   // Gebiet -> { canvas, stamp }

/** Nebel-Bild (1 Pixel je Rasterfeld, weich hochskaliert) */
function fogCanvas(area) {
  let f = fogCache.get(area);
  if (!f) {
    const c = document.createElement('canvas');
    c.width = area.cols; c.height = area.rows;
    f = { canvas: c, ctx: c.getContext('2d'), img: c.getContext('2d').createImageData(area.cols, area.rows), sum: -1 };
    fogCache.set(area, f);
  }
  // nur neu zeichnen, wenn sich etwas geändert hat (Summe als einfacher Fingerabdruck)
  let sum = 0;
  for (let i = 0; i < area.fog.length; i += 1) sum += area.fog[i];
  if (sum !== f.sum) {
    f.sum = sum;
    const d = f.img.data;
    for (let i = 0; i < area.fog.length; i++) {
      d[i * 4] = 0xd9; d[i * 4 + 1] = 0xc4; d[i * 4 + 2] = 0x98;
      d[i * 4 + 3] = 255 - area.fog[i];
    }
    f.ctx.putImageData(f.img, 0, 0);
  }
  return f.canvas;
}

/**
 * @param ctx      Canvas-2D-Kontext
 * @param area     MapData-Gebiet
 * @param view     { cx, cz, scale (Pixel je Meter), w, h }
 * @param symbols  [{ x, z, icon, size, dim, ring, label }]
 * @param player   { x, z, angle } | null
 */
export function drawMap(ctx, area, view, symbols, player, opts = {}) {
  const { cx, cz, scale, w, h } = view;
  const b = area.bounds;
  const toX = (x) => w / 2 + (x - cx) * scale;
  const toY = (z) => h / 2 + (z - cz) * scale;
  ctx.save();
  ctx.fillStyle = PARCH;
  ctx.fillRect(0, 0, w, h);
  ctx.imageSmoothingEnabled = true;
  const x0 = toX(b.minX), y0 = toY(b.minZ), dw = area.w * scale, dh = area.l * scale;
  ctx.drawImage(area.canvas, x0, y0, dw, dh);
  // Nebel: weich über das Unbekannte
  ctx.drawImage(fogCanvas(area), x0, y0, dw, dh);
  // Rand des Gebiets: Tintenlinie
  ctx.strokeStyle = 'rgba(70,45,25,.55)'; ctx.lineWidth = Math.max(1, scale * 0.25);
  ctx.strokeRect(x0, y0, dw, dh);

  // Symbole (gemaltes Icon mit hellem Kreis darunter)
  for (const s of symbols) {
    const sx = toX(s.x), sy = toY(s.z);
    if (sx < -30 || sy < -30 || sx > w + 30 || sy > h + 30) continue;
    const size = s.size || opts.iconSize || 18;
    if (s.dot) {   // kleiner Punkt (Gegner auf der Minikarte)
      ctx.fillStyle = s.dot; ctx.beginPath(); ctx.arc(sx, sy, size / 2, 0, Math.PI * 2); ctx.fill();
      ctx.strokeStyle = '#2b1d16'; ctx.lineWidth = 1; ctx.stroke();
      continue;
    }
    ctx.globalAlpha = s.dim ? 0.55 : 1;
    ctx.fillStyle = s.ring || 'rgba(255,246,222,.85)';
    ctx.strokeStyle = '#5a3d22'; ctx.lineWidth = 1.5;
    ctx.beginPath(); ctx.arc(sx, sy, size * 0.68, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
    ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
    drawUiIcon(ctx, firstIcon(s.icon) || 'pin', sx, sy, size * 1.12);
    if (s.label && opts.labels) {
      ctx.font = `bold ${Math.round(size * 0.62)}px Alegreya, Georgia, serif`;
      ctx.lineWidth = 3; ctx.strokeStyle = 'rgba(240,226,190,.9)'; ctx.fillStyle = '#3e2a18';
      const lb = uiStrip(s.label); ctx.strokeText(lb, sx, sy + size * 1.15); ctx.fillText(lb, sx, sy + size * 1.15);
    }
    if (s.highlight) {
      ctx.strokeStyle = '#d8902a'; ctx.lineWidth = 3;
      ctx.beginPath(); ctx.arc(sx, sy, size * 1.05 + Math.sin(performance.now() / 200) * 2, 0, Math.PI * 2); ctx.stroke();
    }
    ctx.globalAlpha = 1;
  }

  // Figur: Pfeil in Blickrichtung
  if (player) {
    const px = toX(player.x), py = toY(player.z), r = opts.playerSize || 9;
    ctx.translate(px, py);
    ctx.rotate(-player.angle + Math.PI);
    ctx.fillStyle = '#d23c2a'; ctx.strokeStyle = '#fff6e0'; ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(0, -r * 1.3); ctx.lineTo(r, r); ctx.lineTo(0, r * 0.45); ctx.lineTo(-r, r); ctx.closePath();
    ctx.fill(); ctx.stroke();
  }
  ctx.restore();
}
