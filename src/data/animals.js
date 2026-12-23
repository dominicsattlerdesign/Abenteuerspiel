/**
 * Umgebungstiere (nicht angreifbar), organisch modelliert in blender/build_animals.py.
 * Jedes Tier: Modell (models.js „tier_<id>“, mit schlanker Fassung für Handys), Gebiet, Animationen.
 * Die Tier-Galerie (?galerie=tiere) zeigt alle Einträge nebeneinander mit der Spielfigur.
 */

/** Blender-Aktion je Zustand (Animator in Models.js) */
export const ANIMAL_ANIMS = {
  idle: ['Idle'], graze: ['Graze'], alert: ['Alert'], walk: ['Walk'], trot: ['Trot'], run: ['Run'], jump: ['Jump'],
};

/** Kontur (m, wie bei den Figuren, etwas dünner wegen der schlanken Beine) */
export const ANIMAL_LOOK = { outline: 0.03 };

export const ANIMALS = {
  reh:    { name: 'Reh',    model: 'tier_reh',    area: 'forest', anims: ['idle', 'graze', 'alert', 'walk', 'trot', 'run', 'jump'] },
  hirsch: { name: 'Hirsch', model: 'tier_hirsch', area: 'forest', anims: ['idle', 'graze', 'alert', 'walk', 'trot', 'run', 'jump'] },
};

/**
 * Rehe und Hirsche im Funkelwald (ForestLife): Anteil Hirsche, Tempo (m/s) je Gangart und wie schnell
 * die Animation dazu läuft (1 = wie in Blender), Schreckzeit vor der Flucht (s).
 */
export const DEER = {
  stagShare: 0.34,
  speed: { walk: 1.1, run: 7.5 },
  animSpeed: { walk: 0.95, run: 1.1 },
  alertTime: 0.45,
  grazeShare: 0.6,       // Anteil der Ruhezeit mit gesenktem Kopf (grasen)
};
