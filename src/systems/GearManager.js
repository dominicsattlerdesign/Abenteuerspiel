/**
 * AUSRÜSTUNGS-MANAGER – entscheidet als einzige Stelle, wo Waffen, Schild und Köcher
 * der Spielfigur hängen und ob sie zu sehen sind. Kein anderer Code-Teil ändert die
 * Sichtbarkeit oder den Halter von Waffen direkt (siehe FEHLERBERICHT.md).
 *
 * Regeln:
 *  - Im Kampfgebiet (Funkelwald und alle anderen Gebiete) bleibt die Waffe immer in der Hand.
 *  - Nur an friedlichen Orten (Dorf, Häuser) wird nach einer kurzen Pause weggesteckt:
 *    Schwert/Axt/Kolben an den Gürtel, Stab und Bogen schräg über den Rücken (oben schaut
 *    das Ende über die Schulter, damit man es auch von vorne sieht), Schild auf den Rücken.
 *  - Blinken nach einem Treffer gibt es nur im laufenden Spiel; in Menüs, Dialogen und
 *    beim Reisen ist die Figur immer ganz zu sehen.
 *  - Waffen werden nie vom Frustum Culling ausgeblendet (an Knochen hängende Teile).
 */

/** Wo weggesteckt wird: [Andockpunkt, Versatz, Drehung] je Waffenart */
const VERSTAUT = {
  sword: ['hip', [0, -0.065, 0], [0, 0, 0]],
  axe: ['hip', [0.03, 0.12, 0], [0, 0, Math.PI]],
  mace: ['hip', [0.03, 0.1, 0], [0, 0, Math.PI]],
  staff: ['back', [0.02, -0.02, 0.03], [0, 0, 0.62]],
  nature: ['back', [0.02, -0.02, 0.03], [0, 0, 0.62]],
  bow: ['back', [0.02, 0.02, 0.03], [0, Math.PI / 2, -0.55]],
  shield: ['back_shield', [0, 0, 0], [0, 0, 0]],
};

const kindOf = (obj) => obj.name.replace(/^gear_/, '').split('_')[0];

export class GearManager {
  constructor() {
    this.parts = null;
    this.mode = null;        // 'hand' | 'verstaut'
    this.calmT = 0;          // wie lange schon friedlich
  }

  /** Neues Figur-Modell übernehmen (nach jedem Neubau der Figur) */
  attach(parts) {
    this.parts = parts;
    this.mode = null;
    for (const obj of Object.values(parts?.gear || {})) {
      obj.traverse((o) => { o.frustumCulled = false; });
    }
    // Gehäutete Teile der Figur ebenfalls nie ausblenden (Hüllkugel stammt aus der Ruhehaltung)
    parts?.custom?.object.traverse((o) => { if (o.isSkinnedMesh) o.frustumCulled = false; });
  }

  /**
   * Jedes Bild aufrufen (in allen Spielzuständen).
   * @param {object} c { player, playing (Spielzustand 'play'), peaceful (Dorf/Haus) }
   */
  update(dt, { player, playing, peaceful }) {
    const P = this.parts;
    if (!P) return;
    // Treffer-Blinken: nur im laufenden Spiel
    P.body.visible = !playing || player.invulnerable <= 0 || Math.floor(player.invulnerable * 20) % 2 === 0;

    const fighting = !!player.action || player.combatT > 0 || player.blockT > 0 || player.dodgeTimer > 0;
    this.calmT = fighting || !peaceful ? 0 : this.calmT + dt;
    const want = peaceful && this.calmT > 1.5 ? 'verstaut' : 'hand';
    if (want !== this.mode) { this.mode = want; GearManager.place(P, want); }

    // Absicherung: Waffen immer sichtbar und an der Figur
    for (const obj of Object.values(P.gear || {})) {
      if (!obj.visible) obj.visible = true;
      if (!obj.parent && obj.userData.hand) { this.mode = null; }
    }
  }

  /** Waffen in die Hand ('hand') oder wegstecken ('verstaut') – auch für die Vorschau im Inventar */
  static place(parts, mode) {
    const c = parts?.custom;
    if (!c || !parts.gear) return;
    for (const slot of ['weapon', 'offhand']) {
      const obj = parts.gear[slot];
      if (!obj) continue;
      let v = VERSTAUT[kindOf(obj)];
      if (slot === 'offhand' && v?.[0] === 'hip') v = ['hip_r', v[1], v[2]];
      const stow = mode === 'verstaut' && v;
      const sock = stow ? c.find(`socket_${v[0]}`) : obj.userData.hand;
      if (!sock) continue;
      sock.add(obj);
      if (stow) { obj.position.fromArray(v[1]); obj.rotation.set(...v[2]); }
      else { obj.position.set(0, 0, 0); obj.rotation.set(0, 0, 0); }
      obj.visible = true;
    }
  }
}
