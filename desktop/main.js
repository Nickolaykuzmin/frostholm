// Desktop shell for Frostholm: one window that serves the game's own files. No game code lives here.
const { app, BrowserWindow, Menu, net, protocol, shell, powerSaveBlocker } = require('electron');
const path = require('path'), fs = require('fs'), { pathToFileURL } = require('url');

const ROOT = app.isPackaged ? path.join(__dirname, 'game') : path.join(__dirname, '..');
const HOME = 'app://frostholm/index.html';
// a fixed address of its own: saves stay in place from version to version
protocol.registerSchemesAsPrivileged([{ scheme: 'app', privileges: { standard: true, secure: true, supportFetchAPI: true, stream: true } }]);
// a game wants the fast graphics chip and must keep running for a friend when its window is not in front
app.commandLine.appendSwitch('force_high_performance_gpu');
app.commandLine.appendSwitch('disable-renderer-backgrounding');

let win = null;
function open() {
  win = new BrowserWindow({
    width: 1440, height: 900, minWidth: 960, minHeight: 600, backgroundColor: '#0b0f16', title: 'Frostholm', show: false,
    webPreferences: { contextIsolation: true, nodeIntegration: false, sandbox: true, backgroundThrottling: false },
  });
  win.once('ready-to-show', () => win.show());
  win.on('closed', () => { win = null; });
  win.webContents.setWindowOpenHandler(({ url }) => { if (/^https:\/\//.test(url)) shell.openExternal(url); return { action: 'deny' }; });
  win.webContents.on('will-navigate', (e, url) => { if (!url.startsWith('app://frostholm/')) e.preventDefault(); });
  // the graphics process can be lost after sleep or a driver update: bring the game back instead of a black window
  win.webContents.on('render-process-gone', (e, d) => { if (d.reason !== 'clean-exit') win?.loadURL(HOME); });
  win.loadURL(HOME);
}

if (!app.requestSingleInstanceLock()) app.quit(); // two copies would overwrite each other's saves
else {
  app.on('second-instance', () => { if (win) { if (win.isMinimized()) win.restore(); win.focus(); } });
  app.whenReady().then(() => {
    protocol.handle('app', req => {
      const file = path.normalize(path.join(ROOT, decodeURIComponent(new URL(req.url).pathname)));
      const ok = ['index.html', 'src' + path.sep, 'vendor' + path.sep].some(p => file.startsWith(path.join(ROOT, p)));
      return ok && fs.existsSync(file) ? net.fetch(pathToFileURL(file).toString()) : new Response('Not found', { status: 404 });
    });
    // no reload or close-window shortcuts: W, R and F5 belong to the game
    Menu.setApplicationMenu(process.platform === 'darwin' ? Menu.buildFromTemplate([
      { label: 'Frostholm', submenu: [{ role: 'about' }, { type: 'separator' }, { role: 'hide' }, { role: 'hideOthers' }, { type: 'separator' }, { role: 'quit' }] },
      { label: 'Edit', submenu: [{ role: 'cut' }, { role: 'copy' }, { role: 'paste' }, { role: 'selectAll' }] },
      { label: 'Window', submenu: [{ role: 'minimize' }, { role: 'togglefullscreen' }] },
    ]) : null);
    powerSaveBlocker.start('prevent-display-sleep');
    open();
    app.on('activate', () => { if (!win) open(); });
  });
  app.on('window-all-closed', () => app.quit());
}
