/**
 * GEGNER-GALERIE – keine Spielwelt, sondern eine leere Fläche zum Anschauen aller Gegner
 * (Aufruf: ?galerie in der Adresse, oder F9 im Debug-Modus). Gesteuert von src/debug/Gallery.js.
 *
 * Neutraler, ebener Boden ohne Deko, aber mit dem Licht und Dunst des Funkelwalds,
 * damit die Gegner genauso aussehen wie im Spiel.
 */
export default function galerie() {
  const scene = {
    name: 'Gegner-Galerie',
    bounds: { minX: -40, maxX: 40, minZ: -40, maxZ: 40 },
    spawn: { x: 0, z: 0 },
    arrive: { x: 0, z: 0 },
    portal: { x: 0, z: -60 },        // kein Portal (liegt weit außerhalb)
    light: { sky: 0xb4c0cc, ground: 0x34432a, hemi: 1.15, sun: 0xffe2b0, sunPower: 2.6,
      fog: 0x6a8480, skyTop: 0x5f7f98, fogNear: 34, fogFar: 80 },
    // gedämpftes, gleichmäßiges Moosgrün – lenkt nicht von den Gegnern ab
    ground: { light: 0x7d8a62, mid: 0x6e7c56, dark: 0x5f6c4a, path: 0x8a7a5e, pathDark: 0x6e604a },
    music: 'forest',
    decor: 'density',
    decorDensity: { trees: 0, pines: 0, bushes: 0, flowers: 0, grass: 0, rocks: 0, fireflies: 0 },
    pathX: () => 999,                // kein Weg
    zoneAt: () => ({ crowns: [0x4f6e40], light: { fog: 0x6a8480, hemi: 1.15, sun: 2.6 } }),
    clearings: () => [],
  };
  return { scene, waypoints: [], build() {} };
}
