/**
 * Hintergrundmusik – wird live im Browser erzeugt (keine Musikdateien nötig).
 *
 * Jedes Stück besteht aus Takten mit 8 Schritten (Achtelnoten):
 *   bpm      Tempo (Schläge pro Minute)
 *   key      Grundton als MIDI-Nummer (60 = C4, 57 = A3)
 *   scale    'major' (fröhlich) | 'minor' (abenteuerlich) | 'pentatonic' (verträumt)
 *   chords   Akkordfolge als Stufen der Tonleiter (0 = Grundakkord, 3 = IV, 4 = V, 5 = vi …), je 1 Takt
 *   melody   Melodie wird aus `seed` erfunden – anderer seed = andere Melodie
 *            inst: Instrument, density: wie viele Noten (0…1), octave: Tonlage
 *   bass     Muster: R = Grundton, r = Quinte, o = Grundton eine Oktave höher, . = Pause
 *   arp      Gebrochene Akkorde: 0/1/2 = Akkordtöne, 3 = Grundton oben, . = Pause
 *   pad      true = weicher Klangteppich unter jedem Akkord
 *   drums    kick/snare/hat: x = Schlag, . = Pause
 *   combat   Zusatz-Spur, die nur bei Kämpfen in der Nähe einblendet (Trommeln & schnelleres Arpeggio)
 *
 * Lautstärken: Musik und Geräusche getrennt im Pausenmenü (⚙️ Optionen).
 */
export const MUSIC = {
  volume: 0.32,       // Grundlautstärke der Musik (wird mit der Optionen-Lautstärke multipliziert)
  crossfade: 2.2,     // Sekunden zum Überblenden zwischen zwei Stücken
  menuDuck: 0.55,     // In Menüs wird die Musik etwas leiser
  combatFade: 1.5,    // Sekunden zum Ein-/Ausblenden der Kampf-Spur
  combatRange: 11,    // Kampf-Spur, wenn ein wacher Gegner näher als das ist

  tracks: {
    title: {
      bpm: 78, key: 62, scale: 'pentatonic', chords: [0, 3, 4, 2],
      melody: { inst: 'bell', seed: 11, density: 0.45, octave: 1 },
      bass: 'R.......', arp: '0.1.2.3.', pad: true,
    },
    village: {
      bpm: 100, key: 60, scale: 'major', chords: [0, 4, 5, 3],
      melody: { inst: 'bell', seed: 3, density: 0.6, octave: 1 },
      bass: 'R...r.R.', arp: '.0.1.2.1', pad: true,
      drums: { kick: 'x...x...', snare: '........', hat: '..x...x.' },
    },
    forest: {
      bpm: 88, key: 57, scale: 'minor', chords: [0, 5, 2, 6],
      melody: { inst: 'flute', seed: 21, density: 0.42, octave: 1 },
      bass: 'R.....r.', arp: '0.2.1.2.', pad: true,
      combat: {
        drums: { kick: 'x..x..x.', snare: '....x...', hat: 'x.x.x.x.' },
        arp: '01210121',
      },
    },
    boss: {
      bpm: 136, key: 50, scale: 'minor', chords: [0, 5, 6, 0, 0, 3, 6, 4],
      melody: { inst: 'lead', seed: 8, density: 0.7, octave: 2 },
      bass: 'RoRoRoRo', arp: '0121', pad: false,
      drums: { kick: 'x...x.x.', snare: '....x...', hat: 'xxxxxxxx' },
    },
    victory: {
      bpm: 112, key: 60, scale: 'major', chords: [0, 3, 4, 0],
      melody: { inst: 'bell', seed: 5, density: 0.75, octave: 1 },
      bass: 'R.r.R.r.', arp: '0123', pad: true,
      drums: { kick: 'x...x...', snare: '....x...', hat: 'x.x.x.x.' },
    },
  },

  /** Vogelgezwitscher im Hintergrund: Sekunden zwischen zwei Vögeln (zufällig in diesem Bereich) */
  birds: { village: [2.5, 6], forest: [4, 10] },
};
