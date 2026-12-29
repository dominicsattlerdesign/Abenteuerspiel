import { setOutlinesVisible, setOutlineFix } from '../systems/Materials.js';

/**
 * Render-Debug (nur mit ?debug, Taste F8): schaltet Effekte einzeln ab, um Flackern einzugrenzen.
 *
 *   Schatten · Kontaktschatten (N8AO) · Leuchten (Bloom) · Konturen · Kantenglättung (MSAA/SMAA/FXAA)
 *   · Kachel-Ausblendung (das Spiel hat kein LOD; das Nächste daran ist das Ausblenden ganzer Kacheln)
 *   · Nebel · Einrasten der Schattenkamera
 *
 * audit() zählt doppelte Objekte, Transparenz ohne Grund und meldet Kamera-Nah/Fern-Ebene.
 * Wird von Game.js nur im Debug-Modus nachgeladen und landet so nicht im normalen Spielstart.
 */
export const TOGGLES = [
  ['shadows', 'Schatten'],
  ['ao', 'Kontaktschatten (N8AO)'],
  ['bloom', 'Leuchten (Bloom)'],
  ['outline', 'Konturen'],
  ['outlineMin', 'Konturen-Mindestbreite (1,3 px)'],
  ['aa', 'Kantenglättung'],
  ['chunks', 'Ausdünnen pro Stück (nur Sichtbares zeichnen)'],
  ['fog', 'Nebel'],
  ['snap', 'Schatten einrasten'],
];

export class RenderDebug {
  constructor(game) {
    this.game = game;
    this.on = Object.fromEntries(TOGGLES.map(([k]) => [k, true]));
    this.el = null;
  }

  /** Effekt k an/aus */
  set(k, v) {
    const g = this.game;
    this.on[k] = v;
    switch (k) {
      case 'shadows':
        g.scene.traverse((o) => { if (o.isDirectionalLight || o.isSpotLight) { o.userData.dbgShadow ??= o.castShadow; o.castShadow = v && o.userData.dbgShadow; } });
        break;
      case 'ao': case 'bloom': case 'aa':
        if (v) g.postfx.off.delete(k); else g.postfx.off.add(k);
        g.postfx.setLevel(g.postfx.level);
        break;
      case 'outline': setOutlinesVisible(v); break;
      case 'outlineMin': setOutlineFix(v); break;
      case 'chunks': { const c = g.world.culler; if (c) { c.off = !v; if (!v) c.showAll(); c.force(); } break; }
      case 'fog': {
        const f = g.scene.fog; if (!f) break;
        if (!v) { f.userData = { near: f.near, far: f.far }; f.near = 1e5; f.far = 2e5; }
        else if (f.userData?.near !== undefined) { f.near = f.userData.near; f.far = f.userData.far; f.userData = {}; }
        break;
      }
      case 'snap': g.world.snapShadow = v; break;
    }
    this._sync();
  }

  /** Bestandsaufnahme der Szene: Doppelte, unnötige Transparenz, Nah/Fern */
  audit() {
    const g = this.game, scene = g.scene, cam = g.rig.camera;
    scene.updateMatrixWorld(true);
    const at = new Map(), p = cam.position.clone();
    let meshes = 0, hulls = 0, transparentOpaque = [];
    scene.traverse((o) => {
      if (!o.isMesh || !o.visible) return;
      if (o.material?.userData?.isOutline) { hulls++; return; }
      meshes++;
      for (const m of [o.material].flat()) {
        if (m?.transparent && m.opacity >= 1 && !m.map && !m.alphaMap && !m.isShaderMaterial)
          transparentOpaque.push(o.name || o.parent?.name || m.type);
      }
      if (o.isInstancedMesh) return;
      o.getWorldPosition(p);
      const k = `${o.geometry.uuid}|${p.x.toFixed(2)},${p.y.toFixed(2)},${p.z.toFixed(2)}`;
      at.set(k, (at.get(k) || 0) + 1);
    });
    const duplicates = [...at.values()].filter((n) => n > 1).length;
    return { meshes, outlineHulls: hulls, duplicates, transparentOpaque, near: cam.near, far: cam.far,
      depthRatio: Math.round(cam.far / cam.near) };
  }

  toggle() {
    if (this.el) { this.el.remove(); this.el = null; return; }
    const el = this.el = document.createElement('div');
    el.className = 'render-debug';
    el.style.cssText = 'position:fixed;left:8px;top:60px;z-index:99;background:rgba(32,26,20,.88);color:#f1e6cc;font:13px/1.6 sans-serif;padding:8px 12px;border-radius:8px';
    el.innerHTML = '<b>Render-Debug</b><br>' + TOGGLES.map(([k, n]) =>
      `<label><input type="checkbox" data-k="${k}"> ${n}</label>`).join('<br>') + '<br><label><input type="checkbox" data-a="slow"> Zeitlupe 25 % (F7)</label><br><button data-a="audit">Szene prüfen</button><pre style="margin:4px 0 0;font-size:11px"></pre>';
    el.addEventListener('change', (e) => {
      const k = e.target.dataset.k; if (k) this.set(k, e.target.checked);
      if (e.target.dataset.a === 'slow') this.game.debugSlow = e.target.checked;
    });
    el.querySelector('[data-a=audit]').onclick = () => { el.querySelector('pre').textContent = JSON.stringify(this.audit(), null, 1); };
    document.body.appendChild(el);
    this._sync();
  }

  _sync() {
    const slow = this.el?.querySelector('input[data-a=slow]'); if (slow) slow.checked = !!this.game.debugSlow;
    this.el?.querySelectorAll('input[data-k]').forEach((i) => { i.checked = this.on[i.dataset.k]; });
  }
}
