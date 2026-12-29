import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { ToonMaterial } from './Materials.js';
import { PALETTE } from '../data/palette.js';

/**
 * Himmel: Farbverlauf-Kuppel mit warmem Sonnenschein am Horizont, weiche Cartoon-Wolken
 * und deren Schatten, die langsam über den Boden ziehen.
 * (Aus der schrägen Spielkamera sieht man vor allem die Wolkenschatten; die Kuppel
 * und die Wolken sieht man im Titelbildschirm und am Rand.)
 */
export class Sky {
  constructor(root, { top = PALETTE.skyTop, horizon = PALETTE.skyHorizon, sunDir, clouds = 14, shadows = 8, area }) {
    this.root = root;
    this.group = new THREE.Group();
    root.add(this.group);

    // --- Kuppel ---
    const dome = new THREE.Mesh(new THREE.SphereGeometry(400, 24, 12), new THREE.ShaderMaterial({
      side: THREE.BackSide, depthWrite: false, fog: false,
      uniforms: {
        top: { value: new THREE.Color(top) }, horizon: { value: new THREE.Color(horizon) },
        sun: { value: new THREE.Color(PALETTE.sunlight) }, sunDir: { value: (sunDir || new THREE.Vector3(-0.6, 0.5, -0.6)).clone().normalize() },
      },
      vertexShader: `varying vec3 vDir; void main(){ vDir = normalize(position); vec4 p = modelViewMatrix * vec4(position,1.0); gl_Position = projectionMatrix * p; gl_Position.z = gl_Position.w; }`,
      fragmentShader: `uniform vec3 top, horizon, sun, sunDir; varying vec3 vDir;
        void main(){
          float h = clamp(vDir.y, 0.0, 1.0);
          vec3 c = mix(horizon, top, pow(h, 0.55));
          float s = max(dot(vDir, sunDir), 0.0);
          c += sun * (pow(s, 6.0) * 0.35 + pow(s, 64.0) * 0.8);   // warmer Schein um die Sonne
          gl_FragColor = vec4(c, 1.0);
          #include <colorspace_fragment>
        }`,
    }));
    dome.renderOrder = -10;
    dome.frustumCulled = false;
    this.dome = dome;
    this.group.add(dome);

    // --- Wolken: Haufen aus abgeflachten Kugeln ---
    const puff = new THREE.IcosahedronGeometry(1, 1);
    const cloudMat = new ToonMaterial({ color: PALETTE.cream, emissive: 0x6f86b8, emissiveIntensity: 0.35, flatShading: true, fog: false });
    this.clouds = [];
    const b = area.bounds, cx = (b.minX + b.maxX) / 2, cz = (b.minZ + b.maxZ) / 2, span = Math.max(b.maxX - b.minX, b.maxZ - b.minZ);
    for (let i = 0; i < clouds; i++) {
      // Eine Wolke = ein Mesh (Kugeln zusammengefügt, spart Draw-Calls)
      const n = 4 + Math.floor(Math.random() * 4), parts = [];
      for (let k = 0; k < n; k++) {
        const s = 2.2 + Math.random() * 2.2;
        parts.push(puff.clone().scale(s * 1.3, s * 0.75, s)
          .translate((k - n / 2) * 2.4 + Math.random(), Math.random() * 1.2, (Math.random() - 0.5) * 2.5));
      }
      const g = new THREE.Mesh(mergeGeometries(parts), cloudMat);
      parts.forEach((q) => q.dispose());
      const a = (i / clouds) * Math.PI * 2;
      const r = span * 0.5 + 25 + Math.random() * 40;
      g.position.set(cx + Math.cos(a) * r, 28 + Math.random() * 18, cz + Math.sin(a) * r);
      g.userData.speed = 0.4 + Math.random() * 0.5;
      this.group.add(g);
      this.clouds.push(g);
    }

    // --- Wolkenschatten: weiche dunkle Flecken, die über den Boden wandern ---
    const tex = shadowTexture();
    // Farbe/Stärke je Gebiet (area.cloudShadow, z. B. kühles Blau auf Schnee statt Violett)
    const CS = area?.cloudShadow || {};
    const shMat = new THREE.MeshBasicMaterial({ color: CS.color ?? 0x2a2668, alphaMap: tex, transparent: true, opacity: CS.opacity ?? 0.17,
      depthWrite: false, fog: false });
    this.shadows = [];
    for (let i = 0; i < shadows; i++) {
      const m = new THREE.Mesh(new THREE.PlaneGeometry(1, 1), shMat);
      m.rotation.x = -Math.PI / 2;
      const s = 14 + Math.random() * 14;
      m.scale.set(s * 1.5, s, 1);
      m.position.set(b.minX + Math.random() * (b.maxX - b.minX), 0.08, b.minZ + Math.random() * (b.maxZ - b.minZ));
      m.renderOrder = 2;
      m.userData = { speed: 0.6 + Math.random() * 0.5 };
      this.group.add(m);
      this.shadows.push(m);
    }
    this.bounds = b;
  }

  /** Farben weich ändern (Lichtstimmungen, src/systems/Atmosphere.js) */
  setColors(horizon, top, sun) {
    const u = this.dome.material.uniforms;
    u.horizon.value.copy(horizon); u.top.value.copy(top); u.sun.value.copy(sun);
  }

  update(dt, camera) {
    // Kuppel folgt der Kamera (wirkt unendlich weit weg)
    this.dome.position.copy(camera.position);
    const b = this.bounds;
    for (const c of this.clouds) { c.position.x += c.userData.speed * dt; c.position.z -= c.userData.speed * 0.4 * dt; }
    for (const s of this.shadows) {
      s.position.x += s.userData.speed * dt;
      s.position.z -= s.userData.speed * 0.4 * dt;
      if (s.position.x > b.maxX + 20) s.position.x = b.minX - 20;
      if (s.position.z < b.minZ - 20) s.position.z = b.maxZ + 20;
    }
  }
}

function shadowTexture() {
  const cv = document.createElement('canvas'); cv.width = cv.height = 128;
  const g = cv.getContext('2d');
  g.fillStyle = '#000'; g.fillRect(0, 0, 128, 128); // Graustufen-Maske: schwarz = durchsichtig
  // Mehrere Kreise = wolkenförmiger Fleck; innen gleichmäßig, nur der äußere Rand weich
  // (früher von der Mitte an verlaufend → wirkte wie ein verschwommener Fleck im Bild)
  for (const [x, y, r] of [[64, 64, 44], [40, 58, 30], [88, 70, 32], [62, 44, 28], [70, 84, 26]]) {
    const grd = g.createRadialGradient(x, y, 0, x, y, r);
    grd.addColorStop(0, 'rgba(255,255,255,0.9)'); grd.addColorStop(0.62, 'rgba(255,255,255,0.85)'); grd.addColorStop(1, 'rgba(255,255,255,0)');
    g.fillStyle = grd; g.beginPath(); g.arc(x, y, r, 0, Math.PI * 2); g.fill();
  }
  return new THREE.CanvasTexture(cv);
}
