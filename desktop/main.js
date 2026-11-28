// MD-442 desktop: the MD|442 web app in its own window, with WebMIDI for the
// M-VAVE SMK-37 Elite / Pro, FM-1 and any other USB or Bluetooth MIDI controller.
const { app, BrowserWindow, protocol, net, session, shell, Menu, dialog } = require('electron');
const path = require('path'), url = require('url'), fs = require('fs');
const SITE = 'https://music.nestgroup.space';
const WEB = path.join(__dirname, 'web');   // the copy built into the app, for the very first start offline
// Updates, part 1: the machine itself always comes from the live site, so a change on the site shows up the next
// time the app opens (or on View > Reload), without a new download. Every file that loads is kept in CACHE, so the
// app still opens offline with the newest version it has seen; WEB is the last resort.
const CACHE = () => path.join(app.getPath('userData'), 'web-cache');
// Updates, part 2: the app shell (this file, the window, MIDI permissions) is checked against the "desktop" release.
const RELEASE = 'https://github.com/mathewdunn89-ggw/MD-MODULE/releases/download/desktop/';

protocol.registerSchemesAsPrivileged([{ scheme: 'md442', privileges: { standard: true, secure: true, supportFetchAPI: true, stream: true, corsEnabled: true } }]);

const TYPES = { '.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css', '.json': 'application/json', '.webmanifest': 'application/manifest+json',
  '.png': 'image/png', '.svg': 'image/svg+xml', '.webp': 'image/webp', '.ico': 'image/x-icon', '.wav': 'audio/wav', '.mp3': 'audio/mpeg', '.pdf': 'application/pdf' };
const typeOf = f => TYPES[path.extname(f).toLowerCase()] || 'application/octet-stream';
const inside = (root, rel) => { const f = path.normalize(path.join(root, rel)); return f.startsWith(root + path.sep) ? f : null; };

// Newest from the site, with a short timeout so a bad connection falls back to the cache quickly.
async function live(u, req, rel) {
  const ctl = new AbortController(), t = setTimeout(() => ctl.abort(), 6000);
  try {
    const headers = new Headers(req.headers); headers.delete('origin');
    const res = await net.fetch(SITE + u.pathname + u.search, { headers, signal: ctl.signal, cache: 'no-cache' });
    if (!res.ok) return null;
    const buf = Buffer.from(await res.arrayBuffer());
    const file = inside(CACHE(), rel);
    if (file) fs.promises.mkdir(path.dirname(file), { recursive: true }).then(() => fs.promises.writeFile(file, buf)).catch(() => {});
    return new Response(buf, { status: 200, headers: { 'content-type': res.headers.get('content-type') || typeOf(rel), 'cache-control': 'no-cache' } });
  } catch (e) { return null; } finally { clearTimeout(t); }
}

function serve() {
  protocol.handle('md442', async req => {
    const u = new URL(req.url);
    // Sign-up and other API calls go to the live site.
    if (u.pathname.startsWith('/api/')) { const headers = new Headers(req.headers); headers.delete('origin'); return net.fetch(SITE + u.pathname + u.search, { method: req.method, headers, body: req.body, duplex: 'half' }); }
    let rel = decodeURIComponent(u.pathname).replace(/^\/md442\/?/, '/');
    if (rel.endsWith('/')) rel += 'index.html';
    if (req.method === 'GET') { const r = await live(u, req, rel); if (r) return r; }
    for (const root of [CACHE(), WEB]) {
      const file = inside(root, rel);
      if (file && fs.existsSync(file)) return new Response(fs.readFileSync(file), { status: 200, headers: { 'content-type': typeOf(file) } });
    }
    return new Response('not found', { status: 404 });
  });
}

// ---- App updates. Windows: downloads in the background and installs with one click (electron-updater, reading
// latest.yml from the release). Mac: the app is not signed with an Apple Developer ID, and macOS only lets signed
// apps replace themselves, so it says a new version is out and opens the download.
const newer = (a, b) => { const x = a.split('.').map(Number), y = b.split('.').map(Number); for (let i = 0; i < 3; i++) if ((x[i] || 0) !== (y[i] || 0)) return (x[i] || 0) > (y[i] || 0); return false; };
let asked = false;
async function checkMac(byHand) {
  try {
    const res = await net.fetch(RELEASE + 'latest.yml', { cache: 'no-cache' });
    const v = res.ok && ((await res.text()).match(/^version:\s*['"]?([\d.]+)/m) || [])[1];
    if (v && newer(v, app.getVersion())) {
      if (asked && !byHand) return; asked = true;
      const { response } = await dialog.showMessageBox({ type: 'info', buttons: ['Download', 'Later'], defaultId: 0, cancelId: 1,
        message: `MD-442 ${v} is available`, detail: `You have ${app.getVersion()}. Download it, then drag MD-442 into Applications to replace this one. Your beats stay where they are.` });
      if (response === 0) shell.openExternal(RELEASE + 'md442-mac.dmg');
    } else if (byHand) dialog.showMessageBox({ type: 'info', message: 'MD-442 is up to date', detail: `Version ${app.getVersion()}. The machine itself updates from the site every time the app opens.` });
  } catch (e) { if (byHand) dialog.showMessageBox({ type: 'warning', message: 'Could not check for updates', detail: 'Check the internet connection and try again.' }); }
}
let updater = null;
function setupWindows() {
  try { updater = require('electron-updater').autoUpdater; } catch (e) { return; }
  updater.autoDownload = true; updater.autoInstallOnAppQuit = true;
  updater.on('update-downloaded', async info => {
    if (asked) return; asked = true;
    const { response } = await dialog.showMessageBox({ type: 'info', buttons: ['Restart now', 'Later'], defaultId: 0, cancelId: 1,
      message: `MD-442 ${info.version} is ready`, detail: 'Restart to finish the update, or it installs the next time you close MD-442.' });
    if (response === 0) updater.quitAndInstall(true, true);
  });
  updater.on('error', () => {});
}
function checkForUpdates(byHand) {
  if (!app.isPackaged) return;
  if (process.platform === 'darwin') return checkMac(byHand);
  if (updater) updater.checkForUpdates().then(r => {
    if (byHand && !(r && r.updateInfo && newer(r.updateInfo.version, app.getVersion()))) dialog.showMessageBox({ type: 'info', message: 'MD-442 is up to date', detail: `Version ${app.getVersion()}.` });
  }).catch(() => { if (byHand) dialog.showMessageBox({ type: 'warning', message: 'Could not check for updates', detail: 'Check the internet connection and try again.' }); });
}

function createWindow() {
  const win = new BrowserWindow({
    width: 1440, height: 900, minWidth: 1000, minHeight: 640,
    backgroundColor: '#0a0a0a', title: 'MD-442', autoHideMenuBar: true,
    webPreferences: { preload: path.join(__dirname, 'preload.js'), contextIsolation: true, sandbox: true, backgroundThrottling: false }
  });
  win.loadURL('md442://app/md442/');
  // Links to other pages open in the normal browser.
  win.webContents.setWindowOpenHandler(({ url }) => { shell.openExternal(url); return { action: 'deny' }; });
  win.webContents.on('will-navigate', (e, to) => { if (!to.startsWith('md442://')) { e.preventDefault(); shell.openExternal(to); } });
}

app.commandLine.appendSwitch('autoplay-policy', 'no-user-gesture-required');
app.whenReady().then(() => {
  const ok = new Set(['midi', 'midiSysex', 'fullscreen', 'clipboard-sanitized-write']);
  session.defaultSession.setPermissionRequestHandler((wc, perm, cb) => cb(ok.has(perm)));
  session.defaultSession.setPermissionCheckHandler((wc, perm) => ok.has(perm));
  serve();
  // Beats (.md442.json) and MIDI clips (.mid) save to Documents/MD-442/Beats, the same folder as the plugin.
  session.defaultSession.on('will-download', (e, item) => {
    const name = item.getFilename();
    if (!/\.(md442\.json|mid)$/i.test(name)) return;
    const dir = path.join(app.getPath('documents'), 'MD-442', 'Beats');
    fs.mkdirSync(dir, { recursive: true });
    let file = path.join(dir, name), n = 2;
    while (fs.existsSync(file)) file = path.join(dir, name.replace(/(\.md442\.json|\.mid)$/i, ` ${n++}$1`));
    item.setSavePath(file);
  });
  if (process.platform === 'darwin') Menu.setApplicationMenu(Menu.buildFromTemplate([
    { label: app.name, submenu: [{ role: 'about' }, { label: 'Check for Updates…', click: () => checkForUpdates(true) }, { type: 'separator' },
      { role: 'services' }, { type: 'separator' }, { role: 'hide' }, { role: 'hideOthers' }, { role: 'unhide' }, { type: 'separator' }, { role: 'quit' }] },
    { role: 'editMenu' }, { role: 'viewMenu' }, { role: 'windowMenu' }]));
  else Menu.setApplicationMenu(null);
  if (process.platform === 'win32') setupWindows();
  createWindow();
  // Check a few seconds after start, then every 6 hours while the app stays open.
  setTimeout(() => checkForUpdates(false), 5000);
  setInterval(() => checkForUpdates(false), 6 * 60 * 60 * 1000);
  app.on('activate', () => { if (!BrowserWindow.getAllWindows().length) createWindow(); });
});
app.on('window-all-closed', () => { if (process.platform !== 'darwin') app.quit(); });
