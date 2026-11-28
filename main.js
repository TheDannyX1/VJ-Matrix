const { app, BrowserWindow, ipcMain, dialog, shell } = require('electron');
const fs = require('fs');
const path = require('path');
const { createArtnetSender } = require('./artnet');

// Verhindert, dass Animationen im Hintergrund oder bei verdecktem Fenster gedrosselt werden
app.commandLine.appendSwitch('autoplay-policy', 'no-user-gesture-required');
app.commandLine.appendSwitch('disable-renderer-backgrounding');
app.commandLine.appendSwitch('disable-background-timer-throttling');

// --- Eigene Effekte: Ordner „effekte“ neben der EXE ---
function effectsDir() {
  const base = process.env.PORTABLE_EXECUTABLE_DIR || (app.isPackaged ? path.dirname(process.execPath) : __dirname);
  const d = path.join(base, 'effekte');
  try { fs.mkdirSync(d, { recursive: true }); } catch (e) {}
  return d;
}
function ensureExample() {
  const d = effectsDir();
  try { if (!fs.readdirSync(d).some(f => /\.js$/i.test(f))) fs.writeFileSync(path.join(d, 'beispiel-effekt.js'), require('./exampleEffect')); } catch (e) {}
}
ipcMain.handle('fx-dir', () => effectsDir());
ipcMain.handle('fx-open', async () => { ensureExample(); const d = effectsDir(); await shell.openPath(d); return d; });
ipcMain.handle('fx-list', () => { ensureExample(); const d = effectsDir(); try { return fs.readdirSync(d).filter(f => /\.js$/i.test(f)).map(f => ({ file: f, code: fs.readFileSync(path.join(d, f), 'utf8') })); } catch (e) { return []; } });
ipcMain.handle('fx-save', (e, file, code) => { try { let n = path.basename(String(file)).replace(/[^\w.\- äöüÄÖÜß]/g, '_'); if (!/\.js$/i.test(n)) n += '.js'; fs.writeFileSync(path.join(effectsDir(), n), String(code)); return true; } catch (er) { return false; } });
ipcMain.handle('fx-delete', (e, file) => { try { fs.unlinkSync(path.join(effectsDir(), path.basename(String(file)))); return true; } catch (er) { return false; } });
ipcMain.handle('license-text', () => fs.readFileSync(path.join(app.getAppPath(), 'LICENSE'), 'utf8'));

let art;
ipcMain.on('artnet-send', (e, ip, data) => { if (art) art.send(ip, 6454, data); });

function createWindow() {
  const win = new BrowserWindow({
    width: 1500, height: 900, backgroundColor: '#0b0d10', autoHideMenuBar: true, title: 'VJ Matrix Pro',
    webPreferences: { preload: path.join(__dirname, 'preload.js'), contextIsolation: true, backgroundThrottling: false }
  });
  win.loadFile(path.join(__dirname, 'index.html'));
  // Titelleiste zeigt Version und Pfad der laufenden EXE (hilft, alte EXE zu erkennen)
  win.on('page-title-updated', e => e.preventDefault());
  win.setTitle('VJ Matrix Pro v' + app.getVersion() + '  -  ' + (process.env.PORTABLE_EXECUTABLE_FILE || process.execPath));

  // Zusatzfenster (Ausgabe-Bildschirme) erlauben
  win.webContents.setWindowOpenHandler(() => ({
    action: 'allow',
    overrideBrowserWindowOptions: { autoHideMenuBar: true, backgroundColor: '#000000', webPreferences: { backgroundThrottling: false } }
  }));

  // Mikrofon, Kamera, Serial, Vollbild erlauben
  const ses = win.webContents.session;
  ses.setPermissionRequestHandler((wc, permission, cb) => cb(true));
  ses.setPermissionCheckHandler(() => true);
  ses.setDevicePermissionHandler(d => d.deviceType === 'serial');

  // USB-Serial: Port-Auswahl per Dialog
  ses.on('select-serial-port', (event, portList, wc, callback) => {
    event.preventDefault();
    if (!portList.length) return callback('');
    if (portList.length === 1) return callback(portList[0].portId);
    const labels = portList.map(p => (p.displayName || 'Port') + ' (' + p.portName + ')');
    const i = dialog.showMessageBoxSync(win, { type: 'question', buttons: [...labels, 'Abbrechen'], cancelId: labels.length, title: 'USB-Serial', message: 'Port wählen' });
    callback(i < labels.length ? portList[i].portId : '');
  });
}

app.whenReady().then(() => {
  art = createArtnetSender();
  createWindow();
  app.on('activate', () => { if (BrowserWindow.getAllWindows().length === 0) createWindow(); });
});
app.on('window-all-closed', () => { if (art) art.close(); app.quit(); });
