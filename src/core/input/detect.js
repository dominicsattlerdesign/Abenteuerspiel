/** Vorschlag für die Eingabeart: Touch-Gerät → Touch, Controller angeschlossen → Controller, sonst Maus & Tastatur */
export function suggestInputMode(padConnected = false) {
  if (padConnected) return 'controller';
  const coarse = matchMedia?.('(pointer: coarse)').matches;
  const fine = matchMedia?.('(any-pointer: fine)').matches;
  if ((navigator.maxTouchPoints > 0 || 'ontouchstart' in window) && coarse && !fine) return 'touch';
  if (coarse && navigator.maxTouchPoints > 0) return 'touch';
  return 'keyboard';
}

/** Gerät (keyboard, xbox, playstation, generic, touch) → Eingabeart (keyboard, controller, touch) */
export const modeOf = (device) => (device === 'keyboard' || device === 'touch' ? device : 'controller');
