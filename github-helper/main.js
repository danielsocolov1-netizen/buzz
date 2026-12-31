const { app, BrowserWindow, ipcMain, dialog, shell } = require('electron');
const path = require('node:path');
const { execFile } = require('node:child_process');
const { promisify } = require('node:util');
const { parseRepoFullName, requestJson, downloadFile, filterIssues } = require('./lib/github');

const execFileAsync = promisify(execFile);
let tokenCache;

async function getToken() {
  if (tokenCache !== undefined) return tokenCache;
  try {
    const { stdout } = await execFileAsync('gh', ['auth', 'token'], { timeout: 5000 });
    tokenCache = stdout.trim();
  } catch {
    tokenCache = null;
  }
  return tokenCache;
}

function repoPath(fullName, suffix = '') {
  const { owner, repo } = parseRepoFullName(fullName);
  return `/repos/${encodeURIComponent(owner)}/${encodeURIComponent(repo)}${suffix}`;
}

function register(channel, handler) {
  ipcMain.handle(channel, async (event, ...args) => {
    try {
      return { ok: true, data: await handler(...args) };
    } catch (error) {
      return { ok: false, error: error.message || 'Сталася помилка' };
    }
  });
}

register('github:auth-status', async () => ({ authenticated: Boolean(await getToken()) }));

register('github:my-repositories', async () => {
  return requestJson('/user/repos?per_page=20&sort=updated', await getToken());
});

register('github:search', async query => {
  const value = String(query || '').trim();
  if (!value) throw new Error('Введіть пошуковий запит');
  return requestJson(`/search/repositories?q=${encodeURIComponent(value)}&per_page=12`, await getToken());
});

register('github:repository', async fullName => {
  return requestJson(repoPath(fullName), await getToken());
});

register('github:pulls', async fullName => {
  return requestJson(repoPath(fullName, '/pulls?state=open&per_page=20'), await getToken());
});

register('github:issues', async fullName => {
  const issues = await requestJson(repoPath(fullName, '/issues?state=open&per_page=30'), await getToken());
  return filterIssues(issues);
});

register('github:releases', async fullName => {
  return requestJson(repoPath(fullName, '/releases?per_page=10'), await getToken());
});

register('github:download', async fullName => {
  const { owner, repo } = parseRepoFullName(fullName);
  const result = await dialog.showSaveDialog({
    title: 'Зберегти репозиторій',
    defaultPath: path.join(app.getPath('downloads'), `${repo}.zip`),
    filters: [{ name: 'ZIP archive', extensions: ['zip'] }]
  });
  if (result.canceled || !result.filePath) return { canceled: true };
  const url = `https://api.github.com/repos/${encodeURIComponent(owner)}/${encodeURIComponent(repo)}/zipball`;
  await downloadFile(url, result.filePath, await getToken());
  return { canceled: false, filePath: result.filePath };
});

register('app:open-external', async value => {
  const url = new URL(value);
  if (url.protocol !== 'https:' || !['github.com', 'www.github.com'].includes(url.hostname)) {
    throw new Error('Недозволене посилання');
  }
  await shell.openExternal(url.toString());
});

function createWindow() {
  const window = new BrowserWindow({
    width: 1280,
    height: 850,
    minWidth: 900,
    minHeight: 600,
    backgroundColor: '#0d1117',
    title: 'GitHub Helper',
    autoHideMenuBar: true,
    webPreferences: {
      preload: path.join(__dirname, 'preload.js'),
      contextIsolation: true,
      nodeIntegration: false,
      sandbox: true
    }
  });
  window.loadFile('index.html');
}

app.whenReady().then(() => {
  createWindow();
  app.on('activate', () => {
    if (BrowserWindow.getAllWindows().length === 0) createWindow();
  });
});

app.on('window-all-closed', () => {
  if (process.platform !== 'darwin') app.quit();
});
