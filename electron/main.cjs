/**
 * Music Rec desktop: one window showing the web app, served from a local port so ES modules,
 * the analysis worker and song search all work exactly as in the browser build.
 */
const { app, BrowserWindow, shell, session, systemPreferences, nativeTheme } = require('electron');
const path = require('node:path');
const { startServer } = require('./server.cjs');

app.setName('Music Rec');

let serverHandle = null;
let mainWindow = null;

async function appUrl() {
  if (process.env.MUSIC_REC_DEV_URL) return process.env.MUSIC_REC_DEV_URL;
  if (!serverHandle) serverHandle = await startServer(path.join(__dirname, '..', 'dist'));
  return `http://127.0.0.1:${serverHandle.port}/app.html`;
}

async function createWindow() {
  const url = await appUrl();
  mainWindow = new BrowserWindow({
    width: 1280,
    height: 880,
    minWidth: 900,
    minHeight: 620,
    title: 'Music Rec',
    backgroundColor: nativeTheme.shouldUseDarkColors ? '#333231' : '#eeecea',
    show: false,
    webPreferences: {
      contextIsolation: true,
      nodeIntegration: false,
      sandbox: true,
      spellcheck: false,
    },
  });
  mainWindow.once('ready-to-show', () => mainWindow.show());
  mainWindow.webContents.setWindowOpenHandler(({ url: target }) => {
    if (/^https?:/i.test(target)) shell.openExternal(target);
    return { action: 'deny' };
  });
  mainWindow.webContents.on('will-navigate', (e, target) => {
    if (new URL(target).origin !== new URL(url).origin) { e.preventDefault(); shell.openExternal(target); }
  });
  mainWindow.on('closed', () => { mainWindow = null; });
  await mainWindow.loadURL(url);
}

app.whenReady().then(async () => {
  // Microphone: let the page record; macOS asks the user once through the system dialog.
  session.defaultSession.setPermissionRequestHandler((_wc, permission, callback) => {
    callback(permission === 'media' || permission === 'clipboard-read' || permission === 'fullscreen');
  });
  session.defaultSession.setPermissionCheckHandler((_wc, permission) => permission === 'media');
  if (process.platform === 'darwin' && systemPreferences.askForMediaAccess) {
    systemPreferences.askForMediaAccess('microphone').catch(() => undefined);
  }
  await createWindow();
  app.on('activate', () => { if (BrowserWindow.getAllWindows().length === 0) createWindow(); });
});

app.on('window-all-closed', () => { app.quit(); });
app.on('before-quit', () => { if (serverHandle) serverHandle.close(); });
