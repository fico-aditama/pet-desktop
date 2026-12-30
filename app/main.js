// Pet Desktop: pets that walk along the bottom of the screen and nag you about your reminders.
const { app, BrowserWindow, Menu, Tray, dialog, ipcMain, nativeImage, powerMonitor, protocol, screen, shell } = require('electron');
const { execFile, spawn } = require('node:child_process');
const { randomUUID } = require('node:crypto');
const { readFile } = require('node:fs/promises');
const fs = require('node:fs');
const path = require('node:path');
const reminders = require('./reminders');
const ANIMALS = require('./www/animals.json');
const STRINGS = require('./www/strings.json');

const LINUX = process.platform === 'linux',
  WAYLAND = LINUX && process.env.XDG_SESSION_TYPE === 'wayland',
  X11 = '--ozone-platform=x11';
// A Wayland window cannot place itself or stay on top, so on Linux this program runs through X11.
// The choice is made before this file runs, so it has to be an argument: without it, start again with it.
if (LINUX && !process.argv.includes(X11)) {
  app.relaunch({ args: [X11, ...process.argv.slice(1)] });
  app.exit(0);
}
app.commandLine.appendSwitch('enable-unsafe-swiftshader'); // draws on the processor if the graphics card refuses; only our own files are loaded
app.commandLine.appendSwitch('autoplay-policy', 'no-user-gesture-required');
app.setName('Pet Desktop');
app.setAppUserModelId('com.github.fico-aditama.pet-desktop');
app.setPath('userData', process.env.PET_DATA || path.join(app.getPath('appData'), 'pet-desktop'));
if (!app.requestSingleInstanceLock()) app.exit(0);

const ROOT = path.join(__dirname, 'www'),
  DATA = app.getPath('userData'),
  PICTURES = path.join(DATA, 'pictures'),
  FILE = path.join(DATA, 'settings.json'),
  AUTOSTART = path.join(app.getPath('appData'), 'autostart', 'pet-desktop.desktop'),
  TYPES = {
    '.html': 'text/html; charset=utf-8', '.js': 'text/javascript; charset=utf-8', '.css': 'text/css; charset=utf-8', '.json': 'application/json',
    '.glb': 'model/gltf-binary', '.mp3': 'audio/mpeg', '.png': 'image/png', '.gif': 'image/gif', '.webp': 'image/webp', '.jpg': 'image/jpeg', '.jpeg': 'image/jpeg',
  },
  PICTURE = ['png', 'gif', 'webp', 'jpg', 'jpeg'],
  MOST = 30, // pets at once
  QUIET = 60 * reminders.MINUTE,
  SNOOZE = 10 * reminders.MINUTE,
  AWAY = 5 * 60; // seconds

protocol.registerSchemesAsPrivileged([{ scheme: 'app', privileges: { standard: true, secure: true, supportFetchAPI: true, stream: true } }]);

let settings = {
  pets: { cat_1: 1, rexb: 1, siberian_husky: 1 }, // animal -> how many
  mine: [], // { id, name, file }: pets made from the user's own pictures
  stickers: [], // { id, file, x, y, w }: x and y are the middle, as a part of the screen; w in pixels
  reminders: [],
  size: 1, follow: 'off', sound: true, climb: true, dance: true, sleep: true, lang: '', quietUntil: 0,
};
const first = !fs.existsSync(FILE);
try {
  if (!first) settings = { ...settings, ...JSON.parse(fs.readFileSync(FILE, 'utf8')) };
} catch (e) {
  console.error('settings.json is damaged; a copy was kept and the defaults are used:', e.message);
  fs.copyFileSync(FILE, FILE + '.damaged');
}
settings.reminders = reminders.wake(settings.reminders, Date.now());

let win, panel, tray, scanner, active, hidden = false, away = false, music = false, covered = false, rects = [], ignoring;
const lang = () => settings.lang || (/^(id|ms|jv|su)/i.test(app.getLocale()) ? 'id' : 'en'),
  t = (k, v = {}) => STRINGS[k][lang() === 'id' ? 1 : 0].replace(/\{(\w)\}/g, (_, n) => v[n]),
  known = (id) => ANIMALS[id] || settings.mine.find((m) => m.id === id),
  nameOf = (id) => (lang() === 'id' && known(id).nameId) || known(id).name,
  total = () => Object.values(settings.pets).reduce((a, b) => a + b, 0),
  isQuiet = () => settings.quietUntil > Date.now(),
  at = (time) => new Date(time).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit', hour12: false });
const cleanPets = (pets) => {
  const out = {};
  let room = MOST;
  for (const [id, n] of Object.entries(pets || {})) {
    const k = Math.min(room, Math.max(0, Math.floor(Number(n)) || 0));
    if (k && known(id)) (out[id] = k), (room -= k);
  }
  return out;
};
settings.pets = cleanPets(settings.pets);

const send = (name, v) => win && win.webContents.send(name, v),
  sendPanel = () => panel && !panel.isDestroyed() && panel.webContents.send('settings', info()),
  state = () => send('state', { hidden, music: music && settings.dance, away: away && settings.sleep, quiet: isQuiet() });
const save = () => {
  fs.mkdirSync(DATA, { recursive: true });
  fs.writeFileSync(FILE + '.new', JSON.stringify(settings, null, 2));
  fs.renameSync(FILE + '.new', FILE);
};
const change = (v) => {
  Object.assign(settings, v);
  save();
  send('settings', { ...settings, lang: lang() });
  state();
  tray?.setContextMenu(menu());
  sendPanel();
};
const info = () => ({ settings: { ...settings, lang: lang() }, most: MOST, linux: LINUX, wayland: WAYLAND, autostart: autostart(), quiet: isQuiet() && at(settings.quietUntil), next: Object.fromEntries(settings.reminders.map((r) => [r.id, at(r.next)])) });

const autostart = (on) => {
  if (!LINUX) {
    if (on !== undefined) app.setLoginItemSettings({ openAtLogin: on });
    return app.getLoginItemSettings().openAtLogin;
  }
  if (on) {
    fs.mkdirSync(path.dirname(AUTOSTART), { recursive: true });
    fs.writeFileSync(AUTOSTART, `[Desktop Entry]\nType=Application\nName=Pet Desktop\nExec="${process.execPath}" ${app.isPackaged ? '' : `"${app.getAppPath()}" `}${X11}\nX-GNOME-Autostart-Delay=8\n`);
  } else if (on === false) fs.rmSync(AUTOSTART, { force: true });
  return fs.existsSync(AUTOSTART);
};
const hide = (v) => {
  if (!win) return;
  hidden = v;
  state();
  v ? win.hide() : win.showInactive();
  tray?.setContextMenu(menu());
};
const quiet = (on) => {
  if (on) calm();
  change({ quietUntil: on ? Date.now() + QUIET : 0 });
};

// ---- Reminders: one at a time, and only when somebody can see it.
const calm = () => {
  if (active) send('unremind', active.id);
  active = null;
};
const remind = (r, trial) => {
  active = { ...r, trial };
  send('remind', { id: r.id, text: r.text, who: r.who, fast: !!trial });
};
const tick = () => {
  if (settings.quietUntil && !isQuiet()) change({ quietUntil: 0 });
  if (active || hidden || away || covered || isQuiet() || !win) return;
  const due = settings.reminders.filter((r) => r.next <= Date.now()).sort((a, b) => a.next - b.next)[0];
  if (due) remind(due);
};
const answer = (id, how) => {
  if (active?.id !== id) return;
  const { trial } = active;
  active = null;
  if (trial) return;
  const now = Date.now();
  change({ reminders: settings.reminders.flatMap((r) => (r.id !== id ? [r] : how === 'snooze' ? [{ ...r, next: now + SNOOZE }] : reminders.after(r, now) || [])) });
};

const radio = (key, options) => options.map(([label, v]) => ({ label: t(label), type: 'radio', checked: settings[key] === v, click: () => change({ [key]: v }) }));
const menu = (id) =>
  Menu.buildFromTemplate([
    ...(id && known(id) ? [{ label: nameOf(id), enabled: false }, { label: t('home'), click: () => change({ pets: cleanPets({ ...settings.pets, [id]: settings.pets[id] - 1 }) }) }, { type: 'separator' }] : []),
    { label: t('open'), click: openPanel },
    { label: t('call'), click: () => send('call') },
    { label: t('follow'), submenu: radio('follow', [['followOff', 'off'], ['followOne', 'one'], ['followAll', 'all']]) },
    { label: t('quiet'), type: 'checkbox', checked: isQuiet(), click: () => quiet(!isQuiet()) },
    { type: 'separator' },
    { label: t(hidden ? 'show' : 'hide'), click: () => hide(!hidden) },
    { label: t('quit'), click: () => app.quit() },
  ]);

const place = () => {
  if (!win) return;
  const a = screen.getPrimaryDisplay().workArea;
  win.setBounds(a);
  send('area', a);
};

const lock = (w) => {
  w.webContents.setWindowOpenHandler(() => ({ action: 'deny' }));
  w.webContents.on('will-navigate', (e) => e.preventDefault());
};
const web = { preload: path.join(__dirname, 'preload.js'), contextIsolation: true, nodeIntegration: false, sandbox: true };
const openPanel = () => {
  if (panel) return panel.isMinimized() ? panel.restore() : panel.focus();
  panel = new BrowserWindow({ width: 780, height: 660, minWidth: 520, minHeight: 420, title: 'Pet Desktop', icon: path.join(__dirname, 'icon.png'), autoHideMenuBar: true, webPreferences: web });
  panel.removeMenu();
  lock(panel);
  panel.loadURL('app://pet/panel.html');
  panel.on('closed', () => (panel = null));
};

const addPicture = async (what) => {
  const { filePaths } = await dialog.showOpenDialog(panel, { properties: ['openFile'], filters: [{ name: t('images'), extensions: PICTURE }] });
  return filePaths[0] ? keepPicture(what, filePaths[0]) : null;
};
const keepPicture = (what, from) => {
  const ext = path.extname(from).toLowerCase();
  if (!PICTURE.includes(ext.slice(1))) return null;
  if (fs.statSync(from).size > 15e6) return t('tooBig');
  const id = 'my_' + randomUUID().slice(0, 8), file = id + ext;
  fs.mkdirSync(PICTURES, { recursive: true });
  fs.copyFileSync(from, path.join(PICTURES, file));
  if (what === 'pet') {
    const name = path.basename(from, path.extname(from)).slice(0, 30);
    settings.mine.push({ id, name, file, kind: 'mine' });
    change({ pets: cleanPets({ [id]: 1, ...settings.pets }) });
  } else change({ stickers: [...settings.stickers, { id, file, x: 0.5, y: 0.5, w: 220 }] });
  return null;
};
const removePicture = (list, id) => {
  const item = settings[list].find((s) => s.id === id);
  if (!item) return;
  change({ [list]: settings[list].filter((s) => s !== item) });
  if (list === 'mine') change({ pets: cleanPets(settings.pets) });
  fs.rmSync(path.join(PICTURES, path.basename(item.file)), { force: true });
};

// ---- What the desktop is doing
// Runs a small command; an error means "do not know", which counts as no music / not away.
const ask = (cmd, args) => new Promise((ok) => execFile(cmd, args, { env: { ...process.env, LC_ALL: 'C' }, timeout: 3000 }, (e, out) => ok(e ? '' : out)));
const watch = async () => {
  if (LINUX) {
    const streams = settings.dance ? (await ask('pactl', ['list', 'sink-inputs'])).split(/^Sink Input #/m).slice(1) : [];
    music = streams.some((s) => /Corked: no/.test(s) && !/Mute: yes/.test(s) && !/application\.name = "(Pet Desktop|pet-desktop)"/.test(s) && !/media\.role = "(phone|event)"/.test(s));
    const out = await ask('gdbus', ['call', '--session', '--dest', 'org.gnome.Mutter.IdleMonitor', '--object-path', '/org/gnome/Mutter/IdleMonitor/Core', '--method', 'org.gnome.Mutter.IdleMonitor.GetIdletime']);
    away = (out ? +(out.match(/uint64 (\d+)/)?.[1] || 0) / 1000 : powerMonitor.getSystemIdleTime()) > AWAY;
  } else away = powerMonitor.getSystemIdleTime() > AWAY;
  if (!process.env.PET_NO_WATCH) state();
  else music = away = false;
  setTimeout(watch, 3000);
};
const scan = () => {
  scanner = spawn('/usr/bin/python3', [path.join(__dirname, 'windows.py'), String(process.pid)], { stdio: ['ignore', 'pipe', 'pipe'] });
  let rest = '';
  scanner.stdout.on('data', (b) => {
    const lines = (rest + b).split('\n');
    rest = lines.pop();
    if (!lines.length) return;
    const all = JSON.parse(lines.at(-1));
    covered = !!all.at(-1)?.full;
    send('windows', all);
  });
  const without = (why) => console.error('Pets cannot climb on windows:', why);
  scanner.stderr.on('data', (b) => /ModuleNotFoundError/.test(b) && without('install python3-xlib'));
  scanner.on('error', (e) => without(e.message));
};

const inside = (p, r) => p.x >= r.x && p.x < r.x + r.width && p.y >= r.y && p.y < r.y + r.height;
let was = '', slow = 0;
const pointer = () => {
  const busy = settings.follow !== 'off' || active;
  if (!hidden && (!LINUX || busy || ++slow % 6 === 0)) {
    const p = screen.getCursorScreenPoint(), a = win.getBounds(), c = { x: p.x - a.x, y: p.y - a.y }, key = `${c.x},${c.y}`;
    if (key !== was) send('cursor', c);
    was = key;
    // Windows: the window lets every click through, except while the pointer is on a pet.
    if (!LINUX) {
      const through = !rects.some((r) => inside(c, r));
      if (through !== ignoring) win.setIgnoreMouseEvents((ignoring = through));
    }
  }
};

app.whenReady().then(() => {
  protocol.handle('app', async (request) => {
    const u = new URL(request.url), own = u.pathname.startsWith('/pictures/'), root = own ? PICTURES : ROOT,
      f = path.normalize(path.join(root, decodeURIComponent(own ? u.pathname.slice(9) : u.pathname)));
    if (!f.startsWith(root + path.sep)) return new Response('', { status: 403 });
    try {
      return new Response(await readFile(f), { headers: { 'content-type': TYPES[path.extname(f).toLowerCase()] || 'application/octet-stream' } });
    } catch {
      return new Response('', { status: 404 });
    }
  });
  win = new BrowserWindow({
    ...screen.getPrimaryDisplay().workArea,
    ...(LINUX && { type: 'dock' }), // not in Alt+Tab, on every workspace, and out of the way of full-screen video
    transparent: true, frame: false, hasShadow: false, resizable: false, focusable: false, skipTaskbar: true, alwaysOnTop: true, show: false,
    title: 'Pet Desktop pets',
    webPreferences: { ...web, backgroundThrottling: false },
  });
  const nothing = [{ x: 0, y: 0, width: 1, height: 1 }];
  if (LINUX) win.setShape(nothing); // until the first pet stands, nothing may catch a click
  else {
    win.setIgnoreMouseEvents((ignoring = true));
    win.setAlwaysOnTop(true, 'screen-saver');
  }
  win.setVisibleOnAllWorkspaces(true);
  lock(win);
  // On Linux the window only exists where something is drawn: everywhere else clicks go to whatever is below.
  ipcMain.on('shape', (_, hit, draw) => {
    if (!win) return;
    rects = hit;
    if (LINUX) win.setShape(hit.length + draw.length ? [...hit, ...draw] : nothing);
  });
  ipcMain.on('menu', (_, what, id) =>
    (what === 'pet' ? menu(id) : Menu.buildFromTemplate([{ label: t('removeSticker'), click: () => removePicture('stickers', id) }])).popup({ window: win }));
  ipcMain.on('answer', (_, id, how) => answer(id, how));
  ipcMain.on('sticker', (_, id, { x, y, w }) => {
    if ([x, y, w].every(Number.isFinite)) change({ stickers: settings.stickers.map((s) => (s.id === id ? { ...s, x, y, w } : s)) });
  });
  ipcMain.handle('info', info);
  ipcMain.handle('change', (_, v) => {
    const ok = {};
    for (const k of ['sound', 'climb', 'dance', 'sleep']) if (typeof v[k] === 'boolean') ok[k] = v[k];
    if ([0.7, 1, 1.4, 2].includes(v.size)) ok.size = v.size;
    if (['off', 'one', 'all'].includes(v.follow)) ok.follow = v.follow;
    if (['en', 'id'].includes(v.lang)) ok.lang = v.lang;
    if (v.pets) ok.pets = cleanPets(v.pets);
    if (typeof v.autostart === 'boolean') autostart(v.autostart);
    change(ok);
  });
  ipcMain.handle('add', (_, what) => addPicture(what));
  ipcMain.handle('remove', (_, what, id) => {
    if (what === 'mine' || what === 'stickers') return removePicture(what, id);
    if (active?.id === id) calm();
    change({ reminders: settings.reminders.filter((r) => r.id !== id) });
  });
  ipcMain.handle('addReminder', (_, v) => {
    const r = reminders.create(v, Date.now(), randomUUID());
    if (r) change({ reminders: [...settings.reminders, r] });
    return !!r;
  });
  ipcMain.handle('tryReminder', (_, v) => {
    if (isQuiet()) quiet(false);
    if (hidden) hide(false);
    calm();
    remind({ id: randomUUID(), text: String(v.text).slice(0, 140), who: v.who }, true);
  });
  ipcMain.handle('credits', () => shell.openPath(path.join(__dirname, 'CREDITS.txt')));
  ipcMain.handle('quiet', (_, on) => quiet(on));
  let started = false;
  ipcMain.on('ready', () => {
    place();
    send('settings', { ...settings, lang: lang() });
    active = null;
    if (started) return;
    started = true;
    win.showInactive();
    if (LINUX) scan();
    watch();
    const timers = [setInterval(pointer, 33), setInterval(tick, 1000)];
    win.on('closed', () => timers.forEach(clearInterval));
    if (first) save(), openPanel();
  });
  win.on('closed', () => {
    win = null;
    app.quit(); // without the pets there is nothing left to do, also when the settings window is still open
  });
  win.loadURL('app://pet/index.html');
  for (const e of ['display-metrics-changed', 'display-added', 'display-removed']) screen.on(e, place);
  tray = new Tray(nativeImage.createFromPath(path.join(__dirname, 'icon.png')).resize({ width: 24, height: 24 }));
  tray.setToolTip('Pet Desktop');
  tray.setContextMenu(menu());
  tray.on('click', openPanel);
});
app.on('second-instance', () => {
  if (hidden) hide(false);
  openPanel();
});
app.on('window-all-closed', () => app.quit());
app.on('will-quit', () => scanner?.kill());
