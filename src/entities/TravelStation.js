import * as THREE from 'three';
import { ToonMaterial, addOutline } from '../systems/Materials.js';
import { drawBase } from '../ui/WorldMapArt.js';
import { WORLD_HOME } from '../data/areas.js';

/**
 * Reisestation auf dem Dorfplatz: große Karte auf einem Holzständer mit kleinem Schindeldach,
 * Laterne und Wegweiser. Mit A (RT/F) öffnet sich dort die Weltkarte zum Reisen.
 * Die Karte auf dem Brett ist dieselbe Zeichnung wie die Weltkarte (in klein).
 */
export function buildTravelStation(parent, x, z, areas, rotY = 0) {
  const g = new THREE.Group();
  g.position.set(x, 0, z);
  g.rotation.y = rotY;
  const wood = new ToonMaterial({ color: 0x6e4c30, flatShading: true });
  const woodDark = new ToonMaterial({ color: 0x4e3422, flatShading: true });
  const roof = new ToonMaterial({ color: 0x8a4e3a, flatShading: true });
  const add = (geo, mat, px, py, pz, rx = 0, ry = 0, rz = 0) => {
    const m = new THREE.Mesh(geo, mat);
    m.position.set(px, py, pz); m.rotation.set(rx, ry, rz);
    m.castShadow = true; m.receiveShadow = true;
    g.add(m); return m;
  };
  // Zwei Pfosten + Querbalken
  for (const s of [-1, 1]) add(new THREE.BoxGeometry(0.18, 2.7, 0.18), wood, s * 1.12, 1.35, 0);
  add(new THREE.BoxGeometry(2.6, 0.14, 0.22), woodDark, 0, 2.62, 0);
  add(new THREE.BoxGeometry(2.4, 0.12, 0.16), woodDark, 0, 0.55, 0.02);
  // Kartenbrett (leicht nach hinten geneigt) mit der Weltkarte
  const art = drawBase(areas, WORLD_HOME, 0.7).canvas;
  const tex = new THREE.CanvasTexture(art);
  tex.colorSpace = THREE.SRGBColorSpace;
  // Texturfilter: Grafikstufe (THREE.Texture.DEFAULT_ANISOTROPY, gesetzt in PostFX.setLevel)
  const board = add(new THREE.BoxGeometry(2.1, 1.5, 0.08), woodDark, 0, 1.55, 0.04, -0.12);
  const face = new THREE.Mesh(new THREE.PlaneGeometry(1.94, 1.36), new ToonMaterial({ map: tex }));
  face.position.set(0, 0, 0.045);
  face.userData.noOutline = true;
  board.add(face);
  // kleines Schindeldach
  for (const s of [-1, 1]) add(new THREE.BoxGeometry(2.8, 0.08, 0.62), roof, 0, 2.86, s * 0.2, s * 0.55);
  // Laterne
  const lantern = add(new THREE.BoxGeometry(0.2, 0.26, 0.2), new ToonMaterial({ color: 0xffd28a, emissive: 0xffb050, emissiveIntensity: 0.9 }), 1.12, 2.35, 0.24);
  lantern.userData.noOutline = true;
  const light = new THREE.PointLight(0xffc070, 3, 5, 2);
  light.position.set(1.12, 2.3, 0.5);
  g.add(light);
  // Wegweiser-Arm mit Pfeilbrett
  const arm = add(new THREE.BoxGeometry(0.9, 0.22, 0.06), wood, -1.65, 2.0, 0.0, 0, 0, 0.05);
  add(new THREE.BoxGeometry(0.2, 0.2, 0.06), wood, -2.15, 2.03, 0.0, 0, 0, Math.PI / 4);
  arm.userData.noOutline = false;
  addOutline(g);
  parent.add(g);
  return { group: g, lantern, light };
}
