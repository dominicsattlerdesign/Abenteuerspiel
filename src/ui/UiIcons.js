import LIST from '../data/iconList.json';

/**
 * Einheitliche UI-Icons (gemalter Vektor-Satz, tools/build_icons.mjs → public/icons/ui/).
 *
 * Im Code stehen statt Emojis Kürzel der Form `:id:` (z. B. ':coin: 25 Gold'). Angezeigt werden sie über
 *   uiText(str)          → HTML mit <svg>-Icons (für innerHTML)
 *   icon(id, cls)        → HTML für ein einzelnes Icon
 *   uiStrip(str)         → reiner Text ohne Kürzel (Attribute, Canvas-Beschriftungen)
 *   drawUiIcon(ctx, …)   → Icon auf ein Canvas zeichnen (Karte, Weltkarte)
 * Der Atlas wird einmal beim Start unsichtbar in die Seite gelegt (loadUiIcons); jedes Icon verweist nur darauf.
 * Liste aller Icons: src/data/iconList.json bzw. ICONS.md.
 */
export const UI_ICON_IDS = new Set(Object.keys(LIST));
const BASE = `${import.meta.env.BASE_URL}icons/ui/`;
const TOKEN = /:([a-z][a-z0-9_]*):/g;

let loading = null;
/** Atlas laden und unsichtbar in die Seite einfügen (einmal beim Start) */
export function loadUiIcons() {
  loading ||= fetch(`${BASE}icons.svg`).then((r) => r.text()).then((svg) => {
    const host = document.createElement('div');
    host.id = 'ui-icon-atlas';
    host.setAttribute('aria-hidden', 'true');
    host.style.cssText = 'position:absolute;width:0;height:0;overflow:hidden';
    host.innerHTML = svg;
    document.body.prepend(host);
  }).catch((e) => console.warn('UI-Icons konnten nicht geladen werden', e));
  return loading;
}

/**
 * Pinselstruktur (SVG-Filter) an/aus – auf schwachen Geräten (Grafikstufe ohne Nachbearbeitung) aus,
 * die Icons bleiben dann gleich, nur ohne Körnung.
 */
export function setUiIconDetail(on) { document.documentElement.classList.toggle('ui-ico-flat', !on); }

/** HTML für ein Icon; unbekannte ids ergeben einen leeren String */
export function icon(id, cls = '') {
  if (!UI_ICON_IDS.has(id)) return '';
  return `<svg class="ico${cls ? ` ${cls}` : ''}" viewBox="0 0 64 64" aria-hidden="true"><use href="#i-${id}"/></svg>`;
}

/** Text mit `:id:`-Kürzeln → HTML mit Icons */
export function uiText(str) {
  if (str == null) return '';
  return String(str).replace(TOKEN, (m, id) => (UI_ICON_IDS.has(id) ? icon(id) : m));
}

/** Text ohne Icon-Kürzel (für Attribute, Canvas, Konsole) */
export function uiStrip(str) {
  if (str == null) return '';
  return String(str).replace(TOKEN, (m, id) => (UI_ICON_IDS.has(id) ? '' : m)).replace(/\s{2,}/g, ' ').trim();
}

/** Erstes Icon-Kürzel eines Textes (z. B. für Kartensymbole) oder null */
export function firstIcon(str) {
  for (const m of String(str ?? '').matchAll(TOKEN)) if (UI_ICON_IDS.has(m[1])) return m[1];
  return null;
}

/** Ist der Text nur ein Icon-Kürzel (z. B. icon: ':coin:')? → id, sonst null */
export function iconId(str) {
  const m = /^\s*:([a-z][a-z0-9_]*):\s*$/.exec(str ?? '');
  return m && UI_ICON_IDS.has(m[1]) ? m[1] : null;
}

/** URL der Einzeldatei eines Icons (CSS-Hintergrund, <img>) */
export const iconUrl = (id) => `${BASE}single/${id}.svg`;

// ---- Canvas: jedes Icon einmal je Pixelgröße vorrastern ----
const cache = new Map();
/**
 * Icon mittig bei (x, y) in `size` Pixeln zeichnen. Ist es noch nicht geladen, wird es geladen,
 * `onReady` aufgerufen (zum Neuzeichnen) und false zurückgegeben.
 */
export function drawUiIcon(ctx, id, x, y, size, onReady) {
  if (!UI_ICON_IDS.has(id) || !(size > 0)) return false;
  // in echten Pixeln rastern (Zoom der Karte), auf 8er-Schritte gerundet, damit der Vorrat klein bleibt
  const t = ctx.getTransform?.(), sc = t ? Math.hypot(t.a, t.b) : 1;
  const px = Math.min(256, Math.max(16, Math.ceil((size * sc) / 8) * 8));
  const key = `${id}|${px}`;
  let c = cache.get(key);
  if (!c) {
    c = { ready: false, canvas: null, waiting: [] };
    cache.set(key, c);
    const img = new Image();
    img.onload = () => {
      const cv = document.createElement('canvas');
      cv.width = cv.height = px;
      cv.getContext('2d').drawImage(img, 0, 0, px, px);
      c.canvas = cv; c.ready = true;
      for (const f of c.waiting.splice(0)) f();
    };
    img.src = iconUrl(id);
  }
  if (!c.ready) { if (onReady && !c.waiting.includes(onReady)) c.waiting.push(onReady); return false; }
  ctx.drawImage(c.canvas, x - size / 2, y - size / 2, size, size);
  return true;
}

const esc = (s) => String(s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');

/** Reinen Text (ohne HTML) mit Icon-Kürzeln in ein Element schreiben; ändert das DOM nur, wenn sich der Text ändert */
export function setIconText(el, str) {
  const v = str == null ? '' : String(str);
  if (!el || el._uiText === v) return;
  el._uiText = v;
  el.innerHTML = uiText(esc(v));
}

/** Schreibmaschinen-Text: die ersten n Zeichen als HTML, ohne ein Kürzel mittendrin abzuschneiden */
export function uiSlice(str, n) {
  const s = String(str ?? '');
  for (const m of s.matchAll(TOKEN)) {
    if (m.index < n && n < m.index + m[0].length && UI_ICON_IDS.has(m[1])) { n = m.index + m[0].length; break; }
  }
  return uiText(esc(s.slice(0, n)));
}

// ---- Sicherheitsnetz: Kürzel, die irgendwo als reiner Text im DOM landen, werden automatisch zu Icons ----
const QUICK = /:[a-z][a-z0-9_]*:/;
const PLAIN_PARENTS = new Set(['OPTION', 'TEXTAREA', 'TITLE', 'SCRIPT', 'STYLE']);
const ATTRS = ['title', 'placeholder', 'aria-label', 'alt'];

function convertTextNode(n) {
  const s = n.nodeValue;
  if (!s || !QUICK.test(s)) return;
  const parent = n.parentNode;
  if (!parent || parent.closest?.('svg')) return;
  if (PLAIN_PARENTS.has(parent.nodeName)) { n.nodeValue = uiStrip(s); return; }
  const tpl = document.createElement('template');
  tpl.innerHTML = uiText(esc(s));
  parent.replaceChild(tpl.content, n);
}

function convertTree(root) {
  if (root.nodeType === 3) { convertTextNode(root); return; }
  if (root.nodeType !== 1 || root.id === 'ui-icon-atlas') return;
  for (const a of ATTRS) { const v = root.getAttribute?.(a); if (v && QUICK.test(v)) root.setAttribute(a, uiStrip(v)); }
  if (!QUICK.test(root.textContent || '') && !root.querySelector?.('[title],[placeholder],[aria-label],[alt]')) return;
  const w = document.createTreeWalker(root, NodeFilter.SHOW_TEXT | NodeFilter.SHOW_ELEMENT);
  const texts = [];
  for (let n = w.nextNode(); n; n = w.nextNode()) {
    if (n.nodeType === 3) { if (QUICK.test(n.nodeValue)) texts.push(n); } else for (const a of ATTRS) {
      const v = n.getAttribute(a); if (v && QUICK.test(v)) n.setAttribute(a, uiStrip(v));
    }
  }
  texts.forEach(convertTextNode);
}

let observer = null;
/** Beobachtet die ganze Seite und wandelt übrig gebliebene Kürzel in Icons um (einmal beim Start) */
export function watchUiIcons(root = document.body) {
  if (observer) return;
  convertTree(root);
  observer = new MutationObserver((list) => {
    for (const m of list) {
      if (m.type === 'characterData') convertTextNode(m.target);
      else if (m.type === 'attributes') { const v = m.target.getAttribute(m.attributeName); if (v && QUICK.test(v)) m.target.setAttribute(m.attributeName, uiStrip(v)); }
      else for (const n of m.addedNodes) convertTree(n);
    }
  });
  observer.observe(root, { childList: true, subtree: true, characterData: true, attributes: true, attributeFilter: ATTRS });
}
