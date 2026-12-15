import meta from '/assets/icons/items.json';
import atlasUrl from '/assets/icons/items_128.webp?url';

/**
 * Gegenstands-Icons aus Blender (blender/render_icons.py → assets/icons/, „npm run icons“).
 * Der Atlas wird einmal als CSS-Hintergrund gesetzt; jedes Icon verschiebt nur die Position.
 * Fehlt ein Icon, bleibt das Emoji des Gegenstands.
 */
let styled = false;
function ensureStyle() {
  if (styled) return;
  styled = true;
  const s = document.createElement('style');
  s.textContent = `.icon-img{display:inline-block;background-image:url("${atlasUrl}");background-repeat:no-repeat;` +
    'image-rendering:auto;filter:drop-shadow(0 2px 2px #0008)}';
  document.head.appendChild(s);
}

export function hasIcon(item) { return !!meta.icons[item?.iconId || item?.modelId]; }

/** HTML für ein Icon in `px` Pixeln (Quadrat) */
export function iconHtml(item, px = 56, cls = 'ic') {
  const pos = meta.icons[item?.iconId || item?.modelId];
  if (!pos) return `<span class="${cls}">${item?.icon ?? ''}</span>`;
  ensureStyle();
  const [c, r] = pos;
  return `<span class="${cls} icon-img" style="width:${px}px;height:${px}px;` +
    `background-size:${meta.cols * px}px ${meta.rows * px}px;background-position:-${c * px}px -${r * px}px"></span>`;
}
