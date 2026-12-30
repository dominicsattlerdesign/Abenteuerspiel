# PC-Version (Windows / Linux / Mac)

Das Spiel läuft als eigenes Programm mit Electron: eigenes Fenster bzw. Vollbild, keine Browserleiste, direkte Nutzung der
Grafikkarte. Der Spielcode ist derselbe wie im Browser.

## Bauen

```bash
npm install
npm run desktop          # Spiel bauen und als Programm starten (mit Debug, Strg+Umschalt+I = Entwicklerwerkzeuge)
npm run desktop:win      # Windows: release/Kaladronien-<version>-Windows-portable.exe und -Setup.exe
npm run desktop:build    # Windows + Linux (AppImage)
```

Unter Windows bauen setzt auch das Programm-Icon in die .exe. Unter Linux wird das übersprungen (`signAndEditExecutable: false`
in `electron-builder.yml`), das Fenster-Icon stimmt trotzdem.

## Aufbau

- **`electron/main.cjs`**
  - Fenster, Vollbild (F11 oder Alt+Enter) und gemerkte Fenstergröße.
  - Grafikkarten-Schalter: starke Grafikkarte, keine Sperrliste.
  - Lädt das Spiel aus `dist-desktop/` über `app://kaladronien/`.
- **`electron/preload.cjs`:** schmale Brücke `window.kaladronienDesktop` mit Beenden und Vollbild. Sonst hat das Spiel keinen
  Zugriff auf den PC.
- **Im Spiel (`src/systems/Mobile.js` → `DESKTOP`):**
  - Der Schalter „Vollbild“ in den Optionen steuert das Programmfenster.
  - Im Pause-Menü gibt es „Spiel beenden“, das vorher speichert.
- **Spielstände und Einstellungen:** im Benutzerordner, sie bleiben bei Updates erhalten.
  - Windows: `%APPDATA%\Abenteuer in Kaladronien`
  - Linux: `~/.config/Abenteuer in Kaladronien`
