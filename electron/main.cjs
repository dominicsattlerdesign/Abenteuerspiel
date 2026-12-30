/**
 * Kaladronien als PC-Programm (Electron): eigenes Fenster/Vollbild, ohne Browserleiste.
 *
 * Das Spiel selbst ist dasselbe wie im Browser (vite build → dist-desktop/). Es wird über das eigene Schema
 * app://kaladronien/ geladen (ES-Module, fetch der Modelle und Spielstände funktionieren wie auf einer Webseite).
 * Spielstände und Einstellungen (localStorage) liegen im Benutzerordner:
 *   Windows: %APPDATA%\Abenteuer in Kaladronien   ·   Linux: ~/.config/Abenteuer in Kaladronien
 *
 * Tasten: F11 oder Alt+Enter = Vollbild an/aus · Strg+Umschalt+I = Entwicklerwerkzeuge (nur mit --dev)
 */
const { app, BrowserWindow, protocol, net, ipcMain, Menu, screen } = require('electron');
const path = require('node:path');
const fs = require('node:fs');
const { pathToFileURL } = require('node:url');

const DEV = process.argv.includes('--dev');
const ROOT = path.join(__dirname, '..', 'dist-desktop');
const SETTINGS = () => path.join(app.getPath('userData'), 'fenster.json');

// Grafik: immer die Grafikkarte nutzen (auch wenn Chromium sie auf einer Sperrliste führt), keine Bremse im Hintergrund
app.commandLine.appendSwitch('ignore-gpu-blocklist');
app.commandLine.appendSwitch('enable-gpu-rasterization');
app.commandLine.appendSwitch('force_high_performance_gpu');   // Laptops: die starke Grafikkarte statt der im Prozessor
app.commandLine.appendSwitch('disable-renderer-backgrounding');
app.commandLine.appendSwitch('autoplay-policy', 'no-user-gesture-required');   // Musik sofort

protocol.registerSchemesAsPrivileged([{ scheme: 'app', privileges: { standard: true, secure: true, supportFetchAPI: true, stream: true } }]);

function readWin() { try { return JSON.parse(fs.readFileSync(SETTINGS(), 'utf8')); } catch { return { fullscreen: true }; } }
function saveWin(win) {
  try {
    const b = win.isFullScreen() ? (readWin().bounds || win.getNormalBounds()) : win.getNormalBounds();
    fs.writeFileSync(SETTINGS(), JSON.stringify({ fullscreen: win.isFullScreen(), maximized: win.isMaximized(), bounds: b }));
  } catch { /* Schreibfehler: beim nächsten Start Standardwerte */ }
}

function createWindow() {
  const st = readWin(), area = screen.getPrimaryDisplay().workAreaSize;
  const win = new BrowserWindow({
    width: Math.min(1600, area.width), height: Math.min(900, area.height), ...(st.bounds || {}),
    minWidth: 960, minHeight: 540,
    fullscreen: st.fullscreen !== false,
    backgroundColor: '#1d1a16', title: 'Abenteuer in Kaladronien', show: false,
    icon: path.join(__dirname, 'icon.png'),
    autoHideMenuBar: true,
    webPreferences: {
      preload: path.join(__dirname, 'preload.cjs'),
      contextIsolation: true, sandbox: true, nodeIntegration: false,
      backgroundThrottling: false, spellcheck: false, devTools: DEV,
    },
  });
  if (st.maximized && !st.fullscreen) win.maximize();
  win.once('ready-to-show', () => win.show());
  win.on('close', () => saveWin(win));
  win.webContents.on('before-input-event', (e, input) => {
    if (input.type !== 'keyDown') return;
    if (input.key === 'F11' || (input.alt && input.key === 'Enter')) { win.setFullScreen(!win.isFullScreen()); e.preventDefault(); }
    if (DEV && input.control && input.shift && input.key.toLowerCase() === 'i') win.webContents.toggleDevTools();
  });
  // Links nach draußen nie im Spielfenster öffnen
  win.webContents.setWindowOpenHandler(() => ({ action: 'deny' }));
  win.webContents.on('will-navigate', (e, url) => { if (!url.startsWith('app://kaladronien/')) e.preventDefault(); });
  win.loadURL('app://kaladronien/index.html' + (DEV ? '?debug' : ''));
  return win;
}

app.whenReady().then(() => {
  Menu.setApplicationMenu(null);
  // app://kaladronien/<pfad> → Datei aus dist-desktop (nie außerhalb)
  protocol.handle('app', (req) => {
    const u = new URL(req.url);
    let p = decodeURIComponent(u.pathname);
    if (p === '/' || p === '') p = '/index.html';
    const file = path.normalize(path.join(ROOT, p));
    if (!file.startsWith(ROOT)) return new Response('Nicht erlaubt', { status: 403 });
    return net.fetch(pathToFileURL(file).toString());
  });
  ipcMain.handle('kaladronien:quit', () => app.quit());
  ipcMain.handle('kaladronien:fullscreen', (e, on) => {
    const w = BrowserWindow.fromWebContents(e.sender);
    if (typeof on === 'boolean') w.setFullScreen(on);
    return w.isFullScreen();
  });
  createWindow();
});

app.on('window-all-closed', () => app.quit());
