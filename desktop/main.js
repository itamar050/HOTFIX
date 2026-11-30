// Electron entry point: opens the game in its own window.
// F11 toggles fullscreen. The game itself is unchanged (index.html + src/).
//
// Startup safety (a silent "nothing happens" on some Windows PCs):
// - every startup step and error is written to a log file (userData/hotfix.log, e.g.
//   %APPDATA%\HOTFIX\hotfix.log on Windows), and fatal errors show an error box instead of
//   quitting silently;
// - if the GPU process crashes, the game restarts itself once in software rendering
//   (--disable-gpu); `HOTFIX.exe --safe` starts in software rendering directly.
'use strict';
const { app, BrowserWindow, Menu, dialog } = require('electron');
const fs = require('fs');
const path = require('path');

const SAFE = process.argv.includes('--safe') || process.argv.includes('--disable-gpu');
if (SAFE) app.disableHardwareAcceleration();

let logFile = null;
function log(msg) {
  try {
    if (!logFile) logFile = path.join(app.getPath('userData'), 'hotfix.log');
    fs.mkdirSync(path.dirname(logFile), { recursive: true });
    fs.appendFileSync(logFile, new Date().toISOString() + ' ' + msg + '\n');
  } catch (e) { /* logging must never stop the game */ }
}
function fatal(title, err) {
  log('FATAL ' + title + ': ' + (err && err.stack ? err.stack : err));
  try {
    dialog.showErrorBox('HOTFIX! could not start', title + '\n\n' + (err && err.message ? err.message : String(err)) +
      '\n\nTry starting it again with "--safe" (software rendering).\nLog file: ' + (logFile || 'userData/hotfix.log'));
  } catch (e) { /* no UI available */ }
  app.exit(1);
}
process.on('uncaughtException', (e) => fatal('Unexpected error', e));

function restartInSafeMode(reason) {
  if (SAFE) return false;
  log('restarting in safe mode: ' + reason);
  app.relaunch({ args: process.argv.slice(1).concat(['--safe']) });
  app.exit(0);
  return true;
}

function createWindow() {
  log('start ' + app.getVersion() + ' electron ' + process.versions.electron + ' ' + process.platform + ' ' + process.arch + (SAFE ? ' SAFE' : ''));
  const win = new BrowserWindow({
    width: 960, height: 672, minWidth: 320, minHeight: 224, show: false,
    backgroundColor: '#07050c', title: 'HOTFIX! Nexus Meltdown', autoHideMenuBar: true,
    webPreferences: { contextIsolation: true, nodeIntegration: false, sandbox: true },
  });
  // show the window as soon as it can draw, and at the latest after 3 s (never stay invisible)
  let shown = false;
  const show = () => { if (!shown && !win.isDestroyed()) { shown = true; win.show(); win.focus(); log('window shown'); } };
  win.once('ready-to-show', show);
  setTimeout(show, 3000);
  win.loadFile(path.join(__dirname, '..', 'index.html')).catch((e) => fatal('Could not load the game files', e));
  win.webContents.on('did-fail-load', (e, code, desc) => fatal('Could not load the game files', desc + ' (' + code + ')'));
  win.webContents.on('render-process-gone', (e, d) => {
    log('renderer gone: ' + JSON.stringify(d));
    if (d.reason !== 'clean-exit' && !restartInSafeMode('renderer ' + d.reason)) fatal('The game window crashed', d.reason);
  });
  win.webContents.on('console-message', (e, level, message) => { if (level >= 3) log('console error: ' + message); });
  win.webContents.on('before-input-event', (e, input) => {
    if (input.type === 'keyDown' && input.key === 'F11') { win.setFullScreen(!win.isFullScreen()); e.preventDefault(); }
  });
  // links never navigate the game window away
  win.webContents.setWindowOpenHandler(() => ({ action: 'deny' }));
  win.webContents.on('will-navigate', (e) => e.preventDefault());
}

app.on('child-process-gone', (e, d) => {
  log('child process gone: ' + JSON.stringify(d));
  if (d.type === 'GPU' && d.reason !== 'clean-exit') restartInSafeMode('GPU ' + d.reason);
});

Menu.setApplicationMenu(null);
app.whenReady().then(createWindow).catch((e) => fatal('Startup failed', e));
app.on('window-all-closed', () => app.quit());
