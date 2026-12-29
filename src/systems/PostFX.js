import { MOOD_GRADE } from './Atmosphere.js';
import * as THREE from 'three';
import { EffectComposer } from 'three/addons/postprocessing/EffectComposer.js';
import { RenderPass } from 'three/addons/postprocessing/RenderPass.js';
import { UnrealBloomPass } from 'three/addons/postprocessing/UnrealBloomPass.js';
import { OutputPass } from 'three/addons/postprocessing/OutputPass.js';
import { ShaderPass } from 'three/addons/postprocessing/ShaderPass.js';
import { SMAAPass } from 'three/addons/postprocessing/SMAAPass.js';
import { BokehPass } from 'three/addons/postprocessing/BokehPass.js';
import { FXAAShader } from 'three/addons/shaders/FXAAShader.js';
import { N8AOPass } from 'n8ao';
import { GRAPHICS, AUTO_GRAPHICS, CSS_VIGNETTE } from '../data/graphics.js';
import { Quality } from './Quality.js';
import { setOutlineViewport } from './Materials.js';
import { DISTORTION } from '../data/vfx.js';
import { fxLevel } from './SpellFx.js';

/**
 * Nachbearbeitung (Post-Processing) je nach Grafikstufe (src/data/graphics.js → GRAPHICS):
 *   Szene → [Kontaktschatten N8AO] → Bloom (nur Leuchtendes) → Tonemapping (ACES)
 *         → Farbkorrektur + Vignette → Kantenglättung (SMAA/FXAA)
 * Stufen ohne `post` (Sehr niedrig, Niedrig) rendern direkt ohne Nachbearbeitung.
 */
const GradeShader = {
  uniforms: {
    tDiffuse: { value: null },
    vignette: { value: 0.35 },
    saturation: { value: 0.8 },
    warmth: { value: 0.06 },
    heat: { value: 0 },          // Hitzeflimmern (Wüste): 0 = aus
    time: { value: 0 },
    glow: { value: 0 },          // Gegenlicht-Schein im Dunst (Funkelwald, src/systems/Atmosphere.js)
    glowColor: { value: new THREE.Color(1, 1, 1) },
    glowPos: { value: new THREE.Vector2(0.5, 1.1) },
    vigTint: { value: new THREE.Color(0.92, 0.88, 1.06) },   // Farbe der Bildränder
    // Druckwellen (Luftverzerrung bei großen Einschlägen): x, y = Bildmitte der Welle (0…1), z = Radius, w = Stärke
    waves: { value: [new THREE.Vector4(), new THREE.Vector4(), new THREE.Vector4(), new THREE.Vector4()] },
    aspect: { value: 1.6 },
    waveWidth: { value: 0.05 },
  },
  vertexShader: /* glsl */`
    varying vec2 vUv;
    void main() { vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }`,
  fragmentShader: /* glsl */`
    uniform sampler2D tDiffuse; uniform float vignette, saturation, warmth, heat, time, glow;
    uniform vec3 glowColor, vigTint; uniform vec2 glowPos;
    uniform vec4 waves[4]; uniform float aspect, waveWidth;
    varying vec2 vUv;
    void main() {
      vec2 uv = vUv;
      // Druckwellen: ein Ring, der das Bild kurz nach außen verbiegt (wie flimmernde Luft)
      for (int i = 0; i < 4; i++) {
        vec4 w = waves[i];
        if (w.w <= 0.0) continue;
        vec2 d = (vUv - w.xy) * vec2(aspect, 1.0);
        float dist = length(d);
        float x = (dist - w.z) / waveWidth;
        float ring = exp(-x * x) * x;   // vorne hinaus, hinten herein: wirkt wie Lichtbrechung
        uv -= d / max(dist, 1e-4) / vec2(aspect, 1.0) * ring * w.w;
      }
      if (heat > 0.0) {
        // Hitzeflimmern: feine, langsam wandernde Wellen, nur in der Ferne (obere Bildhälfte)
        float far = smoothstep(0.45, 1.0, uv.y);
        uv.x += sin(uv.y * 90.0 + time * 2.6) * sin(uv.y * 23.0 - time * 1.3) * 0.0016 * heat * far;
        uv.y += sin(uv.x * 60.0 + time * 1.9) * 0.0008 * heat * far;
      }
      vec4 c = texture2D(tDiffuse, uv);
      float l = dot(c.rgb, vec3(0.299, 0.587, 0.114));
      c.rgb = mix(vec3(l), c.rgb, saturation);              // etwas gedämpftere, natürlichere Farben
      if (glow > 0.0) {
        // Gegenlicht im Dunst: großer, weicher, heller Schein oben in der Bildmitte (hellt auf wie Nebel, ohne zu überstrahlen)
        float gd = length((vUv - glowPos) * vec2(1.1, 1.6));
        float g = glow * exp(-gd * gd * 2.2);
        c.rgb = mix(c.rgb, glowColor, g * 0.75) + glowColor * g * 0.25;
      }
      c.rgb += vec3(warmth, warmth * 0.4, -warmth);          // warmer Nachmittagsstich
      vec2 d = vUv - 0.5;
      float v = smoothstep(0.85, 0.25, length(d * vec2(1.0, 0.85)));
      c.rgb *= mix(1.0 - vignette, 1.0, v);                  // weiche Vignette
      c.rgb = mix(c.rgb, c.rgb * vigTint, (1.0 - v) * 0.6);   // Ränder leicht bläulich (Wald: moosgrün)
      gl_FragColor = c;
    }`,
};

/**
 * Nachschärfen (letzter Schritt): hebt Kanten und Muster leicht an, ohne helle/dunkle Säume –
 * das Ergebnis bleibt zwischen dem hellsten und dunkelsten Nachbarpunkt (gleicht das Weichzeichnen der
 * Kantenglättung und der leicht gesenkten Auflösung aus). Stärke je Grafikstufe: GRAPHICS[].sharpen.
 */
const SharpenShader = {
  uniforms: { tDiffuse: { value: null }, texel: { value: new THREE.Vector2(1 / 1280, 1 / 720) }, amount: { value: 0.3 } },
  vertexShader: /* glsl */`
    varying vec2 vUv;
    void main() { vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }`,
  fragmentShader: /* glsl */`
    uniform sampler2D tDiffuse; uniform vec2 texel; uniform float amount;
    varying vec2 vUv;
    void main() {
      vec4 c = texture2D(tDiffuse, vUv);
      vec3 n = texture2D(tDiffuse, vUv + vec2(0.0, texel.y)).rgb, s = texture2D(tDiffuse, vUv - vec2(0.0, texel.y)).rgb;
      vec3 e = texture2D(tDiffuse, vUv + vec2(texel.x, 0.0)).rgb, w = texture2D(tDiffuse, vUv - vec2(texel.x, 0.0)).rgb;
      vec3 lo = min(c.rgb, min(min(n, s), min(e, w))), hi = max(c.rgb, max(max(n, s), max(e, w)));
      vec3 sharp = c.rgb + (c.rgb - (n + s + e + w) * 0.25) * amount * 4.0;
      gl_FragColor = vec4(clamp(sharp, lo, hi), c.a);
    }`,
};

export class PostFX {
  constructor(renderer, scene, camera) {
    this.renderer = renderer; this.scene = scene; this.camera = camera;
    this.composer = null;
    this.level = null;
    this.scale = 1;      // dynamische Auflösung (0.6…1), siehe setScale
    this.off = new Set(); // Debug: einzeln abgeschaltete Effekte ('ao' | 'bloom' | 'aa'), siehe src/debug/RenderDebug.js
  }

  /** Höchste Auflösung der Stufe (Bildschirm-Pixel je CSS-Pixel) */
  maxRatio() { return Quality.maxPixelRatio(GRAPHICS[this.level] ? this.level : 'medium'); }

  /**
   * Dynamische Auflösung: bei zu wenig Bildern pro Sekunde etwas gröber rechnen (statt Effekte abzuschalten).
   * k = Anteil der vollen Auflösung der Stufe.
   */
  setScale(k) {
    k = Math.max(AUTO_GRAPHICS.minScale, Math.min(1, k));
    if (Math.abs(k - this.scale) < 1e-3) return;
    this.scale = k;
    const r = this.renderer;
    r.setPixelRatio(this.maxRatio() * k);
    this.composer?.setPixelRatio(r.getPixelRatio());
    this.resize();
  }

  /** Grafikstufe anwenden ('low' | 'medium' | 'high') */
  setLevel(level) {
    const G = GRAPHICS[level] || GRAPHICS.medium;
    this.level = level;
    const r = this.renderer;
    r.setPixelRatio(this.maxRatio() * this.scale);
    setOutlineViewport(innerHeight * r.getPixelRatio());
    r.shadowMap.enabled = G.shadows > 0;
    r.shadowMap.type = G.softShadows ? THREE.PCFSoftShadowMap : THREE.PCFShadowMap;
    this.shadowSize = G.shadows;
    this._setAnisotropy(G.anisotropy || 1);
    this.composer?.dispose();
    this.composer = null;
    this.passes = {};
    this._cssVignette(!G.post);
    if (!G.post) { r.toneMapping = THREE.ACESFilmicToneMapping; return; }

    const w = innerWidth, h = innerHeight;
    // HalfFloat-Ziel: Helligkeiten über 1 bleiben erhalten -> Bloom nur für wirklich Leuchtendes
    const target = new THREE.WebGLRenderTarget(w, h, { type: THREE.HalfFloatType, samples: this.off.has('aa') ? 0 : G.msaa });
    const c = this.composer = new EffectComposer(r, target);
    c.setPixelRatio(r.getPixelRatio());
    c.setSize(w, h);
    if (G.ao && !this.off.has('ao')) {
      const ao = new N8AOPass(this.scene, this.camera, w, h);
      // N8AO zeichnet die Szene in ein eigenes Bild – ohne Kantenglättung flimmern dünne Kanten beim Laufen
      ao.beautyRenderTarget.samples = this.off.has('aa') ? 0 : G.msaa;
      Object.assign(ao.configuration, {
        aoRadius: 1.2, distanceFalloff: 0.6, intensity: 2.2, color: new THREE.Color(0x2b1d36),
        gammaCorrection: false, halfRes: G.ao === 'half', aoSamples: 12, denoiseSamples: 6, denoiseRadius: 10,
      });
      c.addPass(ao); this.passes.ao = ao;
    } else c.addPass(new RenderPass(this.scene, this.camera));
    // Tiefenunschärfe: nur in der Charaktererstellung an (Porträt mit unscharfem Hintergrund, setFocus)
    const bokeh = new BokehPass(this.scene, this.camera, { focus: 4, aperture: 0.004, maxblur: 0.008 });
    bokeh.enabled = !!this.focus;
    c.addPass(bokeh); this.passes.bokeh = bokeh;
    if (this.focus) this.setFocus(this.focus);
    // Bloom: Schwelle über normal beleuchteten Flächen, nur Emissive-Teile (Fenster, Magie, Loot) leuchten
    if (G.bloom && !this.off.has('bloom')) {
      const bloom = new UnrealBloomPass(new THREE.Vector2(w / 2, h / 2), 0.4, 0.5, 1.0);
      c.addPass(bloom); this.passes.bloom = bloom;
    }
    c.addPass(new OutputPass());       // ACES-Tonemapping + sRGB
    r.toneMapping = THREE.ACESFilmicToneMapping;
    const grade = new ShaderPass(GradeShader);
    c.addPass(grade); this.passes.grade = grade;
    grade.uniforms.heat.value = G.distortion ? this.heat || 0 : 0;
    if (this.off.has('aa')) { /* Debug: ohne Kantenglättung */ }
    else if (G.aa === 'smaa') c.addPass(new SMAAPass(w * r.getPixelRatio(), h * r.getPixelRatio()));
    else if (G.aa === 'fxaa') {
      const fx = new ShaderPass(FXAAShader);
      fx.material.uniforms.resolution.value.set(1 / (w * r.getPixelRatio()), 1 / (h * r.getPixelRatio()));
      c.addPass(fx); this.passes.fxaa = fx;
    }
    if (G.sharpen > 0) {
      const sh = new ShaderPass(SharpenShader);
      sh.uniforms.amount.value = G.sharpen;
      c.addPass(sh); this.passes.sharpen = sh;
      this._sharpenTexel();
    }
  }

  /**
   * Stufen ohne Nachbearbeitung: Vignette als Bild-Ebene über dem Spiel (kostet die Grafikkarte nichts),
   * damit der Bildrand wie auf den höheren Stufen weich abdunkelt (Teil des Looks).
   */
  _cssVignette(on) {
    let el = this.vignetteEl;
    if (on && !el) {
      el = this.vignetteEl = document.createElement('div');
      el.style.cssText = 'position:fixed;inset:0;pointer-events:none;'
        + `background:radial-gradient(ellipse 80% 78% at 50% 50%, rgba(0,0,0,0) 58%, ${CSS_VIGNETTE.color} 100%);`;
      this.renderer.domElement.insertAdjacentElement('afterend', el);
    }
    if (el) el.style.display = on ? '' : 'none';
  }

  /** Nachschärfen: Abstand eines Bildpunkts (nach Auflösungsänderung neu) */
  _sharpenTexel() {
    const sh = this.passes?.sharpen, r = this.renderer;
    if (sh) sh.uniforms.texel.value.set(1 / (innerWidth * r.getPixelRatio()), 1 / (innerHeight * r.getPixelRatio()));
  }

  /**
   * Texturfilter für schräg gesehene Flächen: gilt für neue Texturen (Standardwert) und alle schon geladenen.
   * Höher = Boden, Wege und Wände in der Ferne schärfer statt verwaschen.
   */
  _setAnisotropy(a) {
    a = Math.max(1, Math.min(a, this.renderer.capabilities.getMaxAnisotropy?.() || 1));
    THREE.Texture.DEFAULT_ANISOTROPY = a;
    const keys = ['map', 'normalMap', 'roughnessMap', 'metalnessMap', 'aoMap', 'emissiveMap', 'bumpMap', 'alphaMap'];
    this.scene.traverse((o) => {
      const ms = Array.isArray(o.material) ? o.material : o.material ? [o.material] : [];
      for (const m of ms) for (const k of keys) {
        const t = m[k];
        if (t && t.isTexture && !t.isRenderTargetTexture && t.anisotropy !== a) { t.anisotropy = a; t.needsUpdate = true; }
      }
    });
  }

  /**
   * Porträt-Unschärfe: scharf in `distance` Metern vor der Kamera, davor und dahinter weich (null = aus).
   * Nur auf Stufen mit Nachbearbeitung; Werte in src/data/config.js → CREATION_PORTRAIT.
   */
  setFocus(distance, aperture = 0.004, maxblur = 0.008) {
    this.focus = distance || null;
    const b = this.passes?.bokeh;
    if (!b) return;
    b.enabled = !!distance;
    if (distance) {
      b.uniforms.focus.value = distance;
      b.uniforms.aperture.value = aperture;
      b.uniforms.maxblur.value = maxblur;
    }
  }

  /**
   * Druckwelle an einem Weltpunkt (große Einschläge, Explosionen). radius in Metern, strength 0…1.
   * Nur bei Stufen mit `distortion` und wenn die Effektstärke es erlaubt (src/data/vfx.js → DISTORTION, FX_LEVELS).
   */
  distort(at, radius = 3, strength = 1) {
    if (!GRAPHICS[this.level]?.distortion || !this.passes?.grade) return;
    const k = fxLevel().distort;
    if (k <= 0) return;
    this.waves ||= [];
    if (this.waves.length >= DISTORTION.max) this.waves.shift();
    this.waves.push({ at: new THREE.Vector3(at.x, Math.max(0.3, at.y ?? 0.5), at.z), radius, s: strength * k, t: 0 });
  }

  /** Druckwellen weiterlaufen lassen (Spielzeit, damit Hit Stop und Zeitlupe mitwirken) */
  updateWaves(dt) {
    const u = this.passes?.grade?.uniforms;
    if (!u) return;
    const W = this.waves || [], cam = this.camera, v = this._wv ||= new THREE.Vector3(), v2 = this._wv2 ||= new THREE.Vector3();
    const right = this._wr ||= new THREE.Vector3();
    right.setFromMatrixColumn(cam.matrixWorld, 0);
    u.aspect.value = innerWidth / innerHeight;
    u.waveWidth.value = DISTORTION.width;
    for (let i = W.length - 1; i >= 0; i--) { W[i].t += dt / DISTORTION.life; if (W[i].t >= 1) W.splice(i, 1); }
    for (let i = 0; i < 4; i++) {
      const w = W[i], o = u.waves.value[i];
      if (!w) { o.w = 0; continue; }
      v.copy(w.at).project(cam);
      v2.copy(w.at).addScaledVector(right, w.radius).project(cam);
      const r = Math.hypot((v2.x - v.x) * 0.5 * u.aspect.value, (v2.y - v.y) * 0.5);
      const e = 1 - (1 - w.t) ** 3;
      o.set(v.x * 0.5 + 0.5, v.y * 0.5 + 0.5, r * (0.1 + e * 0.9), DISTORTION.strength * w.s * (1 - w.t) ** 1.5);
    }
  }

  /** Vignette/Bloom an die Umgebung anpassen (z. B. Innenräume etwas stärker) */
  setMood({ vignette, bloom, heat } = {}) {
    if (this.passes?.grade && vignette !== undefined) this.passes.grade.uniforms.vignette.value = vignette;
    if (heat !== undefined) this.heat = heat;
    if (this.passes?.grade) this.passes.grade.uniforms.heat.value = GRAPHICS[this.level]?.distortion ? this.heat || 0 : 0;
    if (this.passes?.bloom && bloom !== undefined) this.passes.bloom.strength = bloom;
  }

  resize() {
    const r = this.renderer, w = innerWidth, h = innerHeight;
    r.setSize(w, h);
    setOutlineViewport(h * r.getPixelRatio());
    if (!this.composer) return;
    this.composer.setSize(w, h);
    this.passes.ao?.setSize?.(w, h);
    this.passes.fxaa?.material.uniforms.resolution.value.set(1 / (w * r.getPixelRatio()), 1 / (h * r.getPixelRatio()));
    this._sharpenTexel();
  }

  render() {
    const gr = this.passes?.grade;
    if (gr) {
      const u = gr.uniforms;
      u.time.value = performance.now() / 1000;
      // Lichtstimmung (Funkelwald) überschreibt die Farbkorrektur; sonst die gewohnten Werte
      if (MOOD_GRADE.active) {
        u.saturation.value = MOOD_GRADE.saturation; u.warmth.value = MOOD_GRADE.warmth; u.vignette.value = MOOD_GRADE.vignette;
        u.glow.value = MOOD_GRADE.glow; u.glowColor.value.copy(MOOD_GRADE.glowColor); u.glowPos.value.copy(MOOD_GRADE.glowPos);
        u.vigTint.value.copy(MOOD_GRADE.vigTint);
        if (this.passes.bloom) this.passes.bloom.strength = MOOD_GRADE.bloom;
        this._moodOn = true;
      } else if (this._moodOn) {
        this._moodOn = false;
        u.saturation.value = 0.8; u.warmth.value = 0.06; u.vignette.value = 0.35; u.glow.value = 0; u.vigTint.value.setRGB(0.92, 0.88, 1.06);
        if (this.passes.bloom) this.passes.bloom.strength = 0.4;
      }
    }
    if (this.composer) this.composer.render();
    else this.renderer.render(this.scene, this.camera);
  }
}
