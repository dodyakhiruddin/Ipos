import { app, BrowserWindow, ipcMain, Menu, Tray, net, nativeImage, dialog } from 'electron';
import os from 'os';
import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';
import pkg from 'electron-updater/out/main.js';
const { autoUpdater } = pkg;
import { checkLicenseStatus, activateSerial } from './licenseManager.js';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

// Cegah membuka 2 proses .exe sekaligus yang memicu error EADDRINUSE port 3010
const gotTheLock = app.requestSingleInstanceLock();
if (!gotTheLock) {
  app.quit();
  process.exit(0);
}

function getSafeIcon() {
  const candidates = [
    path.join(__dirname, 'icon.png'),
    path.join(__dirname, 'icon.ico'),
    path.join(__dirname, 'public', 'icon.png'),
    path.join(__dirname, 'public', 'favicon.ico'),
    path.join(__dirname, 'assets', 'icon.png')
  ];
  for (const p of candidates) {
    if (fs.existsSync(p)) {
      const img = nativeImage.createFromPath(p);
      if (!img.isEmpty()) return img;
    }
  }
  return nativeImage.createEmpty();
}

// Jalankan server backend EraPOS khusus desktop pada port 3010
const userDataDir = app.getPath('userData');
fs.mkdirSync(path.join(userDataDir, 'databases'), { recursive: true });
process.env.USER_DATA_PATH = userDataDir;
process.env.ERAPOS_DATA_DIR = path.join(userDataDir, '.data');
process.env.DB_DIR = path.join(userDataDir, 'databases');
process.env.PORT = '3010';
import('./server.js').catch((err) => {
  console.error('Gagal menjalankan server:', err);
  dialog.showErrorBox('Server EraPOS Error', String(err && err.stack ? err.stack : err));
});

let mainWindow = null;
const extraWindows = new Set();
let activationWin = null;
let serverPanelWin = null;
let tray = null;
let isQuitting = false;

// Jendela khusus halaman aktivasi lisensi (activation.html memakai require('electron') langsung)
function openActivationWindow() {
  if (activationWin && !activationWin.isDestroyed()) {
    activationWin.show();
    activationWin.focus();
    return;
  }
  activationWin = new BrowserWindow({
    width: 680,
    height: 520,
    resizable: false,
    autoHideMenuBar: true,
    title: 'EraPOS - Aktivasi Lisensi',
    icon: getSafeIcon(),
    webPreferences: {
      nodeIntegration: true,
      contextIsolation: false
    }
  });
  activationWin.loadFile('activation.html');
  activationWin.on('closed', () => {
    activationWin = null;
  });
}

// Mengizinkan semua pop-up cetak faktur/struk (window.open) di dalam aplikasi .exe
function configurePrintPopupHandler(targetWin) {
  if (!targetWin || targetWin.isDestroyed()) return;
  targetWin.webContents.setWindowOpenHandler(() => ({
    action: 'allow',
    overrideBrowserWindowOptions: {
      width: 900,
      height: 700,
      autoHideMenuBar: true,
      icon: getSafeIcon(),
      webPreferences: {
        nodeIntegration: false,
        contextIsolation: true,
        sandbox: true
      }
    }
  }));
}

// Membuka jendela kasir tambahan untuk database berbeda secara bersamaan
function openNewDatabaseWindow() {
  const lic = checkLicenseStatus(app.getPath('userData'));
  if (lic.status === 'EXPIRED') {
    openActivationWindow();
    return;
  }

  const titleSuffix = lic.status === 'ACTIVE'
    ? 'EraPOS - Jendela Database Tambahan'
    : `EraPOS - VERSI TRIAL (${lic.usedTrx || 0}/${lic.maxTrx || 50} Transaksi)`;

  const win = new BrowserWindow({
    width: 1280,
    height: 800,
    title: titleSuffix,
    icon: getSafeIcon(),
    webPreferences: {
      nodeIntegration: false,
      contextIsolation: true,
      sandbox: true
    }
  });

  extraWindows.add(win);
  configurePrintPopupHandler(win);
  win.loadURL('http://localhost:3010/databases');

  win.on('closed', () => {
    extraWindows.delete(win);
  });
}

function createCashierWindow() {
  if (mainWindow && !mainWindow.isDestroyed()) {
    mainWindow.show();
    mainWindow.focus();
    return;
  }

  const lic = checkLicenseStatus(app.getPath('userData'));
  if (lic.status === 'EXPIRED') {
    openActivationWindow();
    return;
  }

  const titleSuffix = lic.status === 'ACTIVE'
    ? 'EraPOS - Sistem Kasir, Stok FIFO & Akuntansi'
    : `EraPOS - VERSI TRIAL (${lic.usedTrx || 0}/${lic.maxTrx || 50} Transaksi)`;

  mainWindow = new BrowserWindow({
    width: 1280,
    height: 800,
    title: titleSuffix,
    icon: getSafeIcon(),
    webPreferences: {
      nodeIntegration: false,
      contextIsolation: true,
      sandbox: true
    }
  });

  configurePrintPopupHandler(mainWindow);
  mainWindow.loadURL('http://localhost:3010/databases');

  let retryCount = 0;
  const MAX_RETRIES = 3;

  mainWindow.webContents.on('did-fail-load', (_event, _errorCode, errorDescription) => {
    if (retryCount < MAX_RETRIES) {
      retryCount++;
      setTimeout(() => {
        if (mainWindow && !mainWindow.isDestroyed()) {
          mainWindow.loadURL('http://localhost:3010/databases');
        }
      }, 1000);
    } else {
      console.error('Gagal terhubung ke http://localhost:3010:', errorDescription);
    }
  });

  // Suntikkan banner merah ala IPOS 5 selama belum aktivasi Serial Key
  mainWindow.webContents.on('did-finish-load', () => {
    const currentLic = checkLicenseStatus(app.getPath('userData'));
    if (currentLic.status !== 'ACTIVE') {
      mainWindow.webContents.executeJavaScript(`
        (() => {
          if (document.getElementById('erapos-trial-banner')) return;
          const banner = document.createElement('div');
          banner.id = 'erapos-trial-banner';
          banner.style.cssText = 'position:fixed;top:52px;left:50%;transform:translateX(-50%);z-index:99999;text-align:center;color:#dc2626;font-weight:800;font-size:18px;line-height:1.35;text-shadow:0 1px 0 rgba(255,255,255,0.85);pointer-events:none;font-family:Segoe UI,Tahoma,sans-serif;';
          banner.innerHTML = 'ERROR : SERVER LISENSI TIDAK DITEMUKAN !<br>PROGRAM DALAM MODE TRIAL (${currentLic.usedTrx || 0}/${currentLic.maxTrx || 50} TRANSAKSI)';
          document.body.appendChild(banner);
        })();
      `).catch(() => {});
    }
  });

  let exitConfirmActive = false;
  mainWindow.on('close', async (e) => {
    if (isQuitting) return;
    e.preventDefault();
    if (exitConfirmActive) return;
    exitConfirmActive = true;
    try {
      let dirtyTitles = [];
      try {
        dirtyTitles = await mainWindow.webContents.executeJavaScript(
          'typeof window.getUnsavedTabsSummary === "function" ? window.getUnsavedTabsSummary() : []',
          true
        );
      } catch (_) {}
      const hasDirty = Array.isArray(dirtyTitles) && dirtyTitles.length > 0;
      const msg = hasDirty
        ? `Masih ada perubahan yang belum disimpan (${dirtyTitles.slice(0, 3).join(', ')}${dirtyTitles.length > 3 ? `, +${dirtyTitles.length - 3} tab lain` : ''}).\n\nApakah Anda yakin akan keluar dari program EraPos Profesional?`
        : 'Apakah Anda yakin akan keluar dari program EraPos Profesional?';
      const { response } = await dialog.showMessageBox(mainWindow, {
        type: 'question',
        buttons: ['Yes', 'No'],
        defaultId: 0,
        cancelId: 1,
        noLink: true,
        title: 'EraPos Profesional',
        message: msg
      });
      if (response === 0) {
        isQuitting = true;
        mainWindow.destroy();
      }
    } finally {
      exitConfirmActive = false;
    }
  });

  mainWindow.on('closed', () => {
    mainWindow = null;
  });
}

// Jika user klik ikon EraPOS di desktop saat aplikasi sudah jalan, munculkan jendela yang ada
app.on('second-instance', () => {
  createCashierWindow();
});

function openServerPanel() {
  if (serverPanelWin && !serverPanelWin.isDestroyed()) {
    serverPanelWin.show();
    serverPanelWin.focus();
    return;
  }

  serverPanelWin = new BrowserWindow({
    width: 510,
    height: 405,
    resizable: false,
    minimizable: true,
    maximizable: false,
    title: `EraPOS Lisensi Server, Versi : [${app.getVersion()}]`,
    icon: getSafeIcon(),
    autoHideMenuBar: true,
    webPreferences: {
      nodeIntegration: true,
      contextIsolation: false
    }
  });

  serverPanelWin.loadFile('license-server.html');

  serverPanelWin.on('close', (e) => {
    if (!isQuitting) {
      e.preventDefault();
      serverPanelWin.hide();
    }
  });
}

function createTray() {
  tray = new Tray(getSafeIcon());
  const contextMenu = Menu.buildFromTemplate([
    { label: 'Buka EraPOS Lisensi Server', click: () => openServerPanel() },
    { label: 'Buka Aplikasi Kasir EraPOS', click: () => createCashierWindow() },
    { label: 'Buka Database Lain (Jendela Baru)', click: () => openNewDatabaseWindow() },
    { type: 'separator' },
    {
      label: 'Keluar Sepenuhnya',
      click: () => {
        isQuitting = true;
        app.quit();
      }
    }
  ]);
  tray.setToolTip(`EraPOS Lisensi Server v${app.getVersion()}`);
  tray.setContextMenu(contextMenu);
  tray.on('double-click', () => openServerPanel());
}

app.whenReady().then(() => {
  ipcMain.handle('get-license-info', () => {
    return checkLicenseStatus(app.getPath('userData'));
  });

  ipcMain.handle('submit-serial', (_e, serial) => {
    const res = activateSerial(app.getPath('userData'), serial);
    if (res.success) {
      if (activationWin && !activationWin.isDestroyed()) {
        activationWin.close();
        activationWin = null;
      }
      if (mainWindow && !mainWindow.isDestroyed()) {
        mainWindow.setTitle('EraPOS - Sistem Kasir, Stok FIFO & Akuntansi');
        mainWindow.loadURL('http://localhost:3010/databases');
        mainWindow.show();
        mainWindow.focus();
      } else {
        createCashierWindow();
      }
      if (serverPanelWin && !serverPanelWin.isDestroyed()) {
        serverPanelWin.reload();
      }
    }
    return res;
  });

  ipcMain.handle('get-server-panel-info', async () => {
    const lic = checkLicenseStatus(app.getPath('userData'));
    const nets = os.networkInterfaces();
    const localIps = [];
    for (const name of Object.keys(nets)) {
      for (const iface of nets[name]) {
        if (iface.family === 'IPv4' && !iface.internal) {
          localIps.push(`[${iface.address}]`);
        }
      }
    }
    const ipLocalList = localIps.length ? localIps.join('; ') : '[127.0.0.1]';

    let ipPublic = '', isp = '', city = '', timezone = '';
    let online = false;
    try {
      const resp = await net.fetch('http://ip-api.com/json/?fields=status,query,isp,city,timezone');
      if (resp.ok) {
        const json = await resp.json();
        if (json.status === 'success') {
          ipPublic = json.query;
          isp = json.isp;
          city = json.city;
          timezone = json.timezone;
          online = true;
        }
      }
    } catch {
      online = false;
    }

    return {
      ipLocalList,
      ipPublic,
      isp,
      city,
      timezone,
      online,
      version: app.getVersion(),
      licenseStatus: lic.status,
      usedTrx: lic.usedTrx,
      maxTrx: lic.maxTrx,
      remainingTrx: lic.remainingTrx
    };
  });

  ipcMain.on('open-device-activation', () => {
    openActivationWindow();
  });

  ipcMain.on('open-cashier-window', () => {
    createCashierWindow();
  });

  ipcMain.on('hide-server-panel', () => {
    if (serverPanelWin && !serverPanelWin.isDestroyed()) {
      serverPanelWin.hide();
    }
  });

  autoUpdater.autoDownload = true;
  autoUpdater.autoInstallOnAppQuit = true;

  autoUpdater.on('update-available', (info) => {
    serverPanelWin?.webContents.send('update-status', {
      latestVersion: info.version,
      message: `Versi ${info.version} ditemukan! Mengunduh pembaruan...`,
      done: false
    });
  });

  autoUpdater.on('update-not-available', (info) => {
    serverPanelWin?.webContents.send('update-status', {
      latestVersion: info.version,
      message: 'Aplikasi sudah menggunakan versi terbaru.',
      done: true
    });
  });

  autoUpdater.on('download-progress', (prog) => {
    const pct = Math.round(prog.percent || 0);
    serverPanelWin?.webContents.send('update-status', {
      message: `Mengunduh pembaruan... ${pct}%`,
      done: false
    });
  });

  autoUpdater.on('update-downloaded', (info) => {
    serverPanelWin?.webContents.send('update-status', {
      latestVersion: info.version,
      message: `Update ${info.version} selesai diunduh & siap dipasang.`,
      done: true,
      readyToInstall: true
    });
  });

  autoUpdater.on('error', (err) => {
    serverPanelWin?.webContents.send('update-status', {
      message: `Gagal cek update: ${err?.message || 'Periksa koneksi internet'}`,
      done: true
    });
  });

  ipcMain.on('check-for-updates', () => {
    if (!app.isPackaged) {
      serverPanelWin?.webContents.send('update-status', {
        message: 'Cek update hanya aktif pada aplikasi hasil installer (.exe).',
        done: true
      });
      return;
    }
    autoUpdater.checkForUpdates().catch(() => {});
  });

  ipcMain.on('quit-and-install-update', () => {
    isQuitting = true;
    autoUpdater.quitAndInstall();
  });

  const menuTemplate = [
    {
      label: 'File',
      submenu: [
        {
          label: 'Buka Database Lain (Jendela Baru)',
          accelerator: 'CmdOrCtrl+N',
          click: () => openNewDatabaseWindow()
        },
        {
          label: 'Ganti Database (Jendela Ini)',
          click: (_item, focusedWindow) => {
            const target = focusedWindow || mainWindow;
            if (target && !target.isDestroyed()) {
              target.loadURL('http://localhost:3010/databases');
            }
          }
        },
        { type: 'separator' },
        {
          label: 'Keluar',
          accelerator: 'Alt+F4',
          click: () => {
            if (mainWindow && !mainWindow.isDestroyed()) {
              mainWindow.close();
            } else {
              isQuitting = true;
              app.quit();
            }
          }
        }
      ]
    },
    { role: 'editMenu' },
    { role: 'viewMenu' },
    { role: 'windowMenu' },
    {
      label: 'Lisensi / Aktivasi',
      submenu: [
        { label: 'Buka EraPOS Lisensi Server', click: () => openServerPanel() },
        {
          label: 'Aktivasi Serial Key',
          click: () => {
            openActivationWindow();
          }
        },
        {
          label: 'Kembali ke Kasir',
          click: () => {
            if (mainWindow && !mainWindow.isDestroyed()) {
              const info = checkLicenseStatus(app.getPath('userData'));
              if (info.status !== 'EXPIRED') {
                mainWindow.loadURL('http://localhost:3010/databases');
              }
            }
          }
        }
      ]
    }
  ];
  Menu.setApplicationMenu(Menu.buildFromTemplate(menuTemplate));

  createTray();
  openServerPanel();
  createCashierWindow();
});

app.on('before-quit', () => {
  isQuitting = true;
});

app.on('window-all-closed', () => {});