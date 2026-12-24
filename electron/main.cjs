const { app, BrowserWindow, ipcMain, session, shell } = require('electron');
const path = require('path');
const fs = require('fs');
const https = require('https');

const isDev = Boolean(process.env.VITE_DEV_SERVER_URL);

function getHistoryFilePath() {
  return path.join(app.getPath('userData'), 'qr-studio-history.json');
}

function createWindow() {
  const isSmokeTest = process.argv.includes('--smoke-test');
  const iconPath = path.join(__dirname, '..', 'build', 'icon.png');
  const win = new BrowserWindow({
    width: 1320,
    height: 860,
    minWidth: 1024,
    minHeight: 680,
    show: !isSmokeTest,
    title: 'QR Studio Pro — NTQ TECH',
    icon: fs.existsSync(iconPath) ? iconPath : undefined,
    backgroundColor: '#f8fafc',
    autoHideMenuBar: true,
    webPreferences: {
      preload: path.join(__dirname, 'preload.cjs'),
      contextIsolation: true,
      nodeIntegration: false,
      sandbox: false,
    },
  });

  if (isSmokeTest) {
    const errors = [];
    win.webContents.on('console-message', (_e, level, message) => {
      if (level >= 3) errors.push(message);
    });
    win.webContents.on('did-fail-load', (_e, code, desc) => {
      errors.push(`did-fail-load: ${code} ${desc}`);
    });
    win.webContents.once('did-finish-load', async () => {
      try {
        await new Promise((r) => setTimeout(r, 800));
        const info = await win.webContents.executeJavaScript(`({
          title: document.title,
          hasRoot: Boolean(document.getElementById('root') && document.getElementById('root').innerHTML.length > 200),
          isElectron: Boolean(window.electronAPI && window.electronAPI.isElectron),
          hasAuthor: document.body.innerText.includes('NTQ TECH')
        })`);
        console.log('ELECTRON_SMOKE_RESULT:', JSON.stringify({ ...info, errors }));
        app.exit(info.hasRoot && info.isElectron && info.hasAuthor && errors.length === 0 ? 0 : 1);
      } catch (err) {
        console.error('ELECTRON_SMOKE_ERROR:', err);
        app.exit(1);
      }
    });
  }

  // Open target="_blank" or window.open links safely in user's default browser
  win.webContents.setWindowOpenHandler(({ url }) => {
    if (/^https?:\/\//i.test(url) || /^mailto:/i.test(url) || /^tel:/i.test(url)) {
      shell.openExternal(url);
    }
    return { action: 'deny' };
  });

  if (isDev) {
    win.loadURL(process.env.VITE_DEV_SERVER_URL);
  } else {
    win.loadFile(path.join(__dirname, '..', 'dist', 'index.html'));
  }
}

app.whenReady().then(() => {
  // Grant Webcam / Camera and Clipboard permissions for desktop QR scanning
  session.defaultSession.setPermissionRequestHandler((_webContents, permission, callback) => {
    const allowed = ['media', 'clipboard-read', 'clipboard-sanitized-write'];
    callback(allowed.includes(permission));
  });

  ipcMain.handle('open-external', async (_evt, url) => {
    if (typeof url === 'string' && (/^https?:\/\//i.test(url) || /^mailto:/i.test(url) || /^tel:/i.test(url))) {
      await shell.openExternal(url);
    }
  });

  ipcMain.handle('history:load', async () => {
    try {
      const fp = getHistoryFilePath();
      if (!fs.existsSync(fp)) return null;
      const raw = fs.readFileSync(fp, 'utf-8');
      return JSON.parse(raw);
    } catch {
      return null;
    }
  });

  ipcMain.handle('history:save', async (_evt, items) => {
    try {
      const fp = getHistoryFilePath();
      fs.writeFileSync(fp, JSON.stringify(items, null, 2), 'utf-8');
      return true;
    } catch {
      return false;
    }
  });

  // Safe auto-download & launch Windows installer from official NTQ TECH GitHub Releases
  ipcMain.handle('updater:downloadAndInstall', async (evt, downloadUrl, filename) => {
    try {
      if (
        typeof downloadUrl !== 'string' ||
        !/^https:\/\/(github\.com\/ntq-tech-95\/qr-studio-pro\/|objects\.githubusercontent\.com\/|release-assets\.githubusercontent\.com\/)/i.test(
          downloadUrl
        )
      ) {
        return { ok: false, error: 'Đường dẫn tải cập nhật không thuộc nguồn phát hành chính thức.' };
      }

      const safeFile = String(filename || 'QR-Studio-Pro-Update.exe').replace(/[^a-zA-Z0-9._-]/g, '_');
      const destPath = path.join(app.getPath('downloads'), safeFile);

      const downloadWithRedirects = (urlStr, redirectsLeft = 5) =>
        new Promise((resolve, reject) => {
          https
            .get(urlStr, { headers: { 'User-Agent': 'QR-Studio-Pro-Updater' } }, (res) => {
              if (res.statusCode >= 300 && res.statusCode < 400 && res.headers.location) {
                res.resume();
                if (redirectsLeft <= 0) {
                  reject(new Error('Quá nhiều lượt chuyển hướng khi tải tệp.'));
                  return;
                }
                downloadWithRedirects(res.headers.location, redirectsLeft - 1)
                  .then(resolve)
                  .catch(reject);
                return;
              }
              if (res.statusCode !== 200) {
                res.resume();
                reject(new Error(`Máy chủ trả về mã lỗi HTTP ${res.statusCode}`));
                return;
              }

              const totalBytes = parseInt(res.headers['content-length'] || '0', 10) || 0;
              let downloadedBytes = 0;
              const fileStream = fs.createWriteStream(destPath);

              res.on('data', (chunk) => {
                downloadedBytes += chunk.length;
                if (totalBytes > 0) {
                  const percent = Math.min(100, Math.round((downloadedBytes / totalBytes) * 100));
                  evt.sender.send('updater:progress', { percent, downloadedBytes, totalBytes });
                }
              });

              res.pipe(fileStream);
              fileStream.on('finish', () => {
                fileStream.close(() => resolve(destPath));
              });
              fileStream.on('error', (err) => {
                fs.unlink(destPath, () => {});
                reject(err);
              });
            })
            .on('error', reject);
        });

      await downloadWithRedirects(downloadUrl);
      evt.sender.send('updater:progress', { percent: 100, downloadedBytes: 1, totalBytes: 1 });
      const openErr = await shell.openPath(destPath);
      if (openErr) {
        return { ok: false, error: `Đã tải về ${destPath} nhưng không thể tự mở: ${openErr}` };
      }
      setTimeout(() => app.quit(), 600);
      return { ok: true, path: destPath };
    } catch (err) {
      return { ok: false, error: err instanceof Error ? err.message : 'Lỗi tải bản cập nhật' };
    }
  });

  createWindow();

  app.on('activate', () => {
    if (BrowserWindow.getAllWindows().length === 0) {
      createWindow();
    }
  });
});

app.on('window-all-closed', () => {
  if (process.platform !== 'darwin') {
    app.quit();
  }
});
