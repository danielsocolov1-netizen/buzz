const https = require('node:https');
const fs = require('node:fs');

function parseRepoFullName(fullName) {
  if (typeof fullName !== 'string') {
    throw new Error('Вкажіть репозиторій у форматі owner/repo');
  }
  const match = fullName.trim().match(/^([A-Za-z0-9_.-]+)\/([A-Za-z0-9_.-]+)$/);
  if (!match) {
    throw new Error('Вкажіть репозиторій у форматі owner/repo');
  }
  return { owner: match[1], repo: match[2] };
}

function headersFor(url, token) {
  const headers = {
    Accept: 'application/vnd.github+json',
    'User-Agent': 'github-helper',
    'X-GitHub-Api-Version': '2022-11-28'
  };
  if (token && url.hostname === 'api.github.com') {
    headers.Authorization = `Bearer ${token}`;
  }
  return headers;
}

function requestJson(path, token) {
  const url = new URL(`https://api.github.com${path}`);
  return new Promise((resolve, reject) => {
    const request = https.get(url, { headers: headersFor(url, token) }, response => {
      let body = '';
      response.setEncoding('utf8');
      response.on('data', chunk => {
        body += chunk;
      });
      response.on('end', () => {
        if (response.statusCode < 200 || response.statusCode >= 300) {
          let message = `GitHub API повернув ${response.statusCode}`;
          try {
            const parsed = JSON.parse(body);
            if (parsed.message) message = parsed.message;
          } catch {}
          reject(new Error(message));
          return;
        }
        try {
          resolve(JSON.parse(body));
        } catch {
          reject(new Error('GitHub API повернув некоректні дані'));
        }
      });
    });
    request.on('error', reject);
    request.setTimeout(15000, () => request.destroy(new Error('GitHub API не відповідає')));
  });
}

function downloadFile(urlValue, destination, token, redirects = 0) {
  const url = new URL(urlValue);
  return new Promise((resolve, reject) => {
    const request = https.get(url, { headers: headersFor(url, token) }, response => {
      if (response.statusCode >= 300 && response.statusCode < 400 && response.headers.location) {
        response.resume();
        if (redirects >= 5) {
          reject(new Error('Забагато перенаправлень під час завантаження'));
          return;
        }
        downloadFile(response.headers.location, destination, token, redirects + 1).then(resolve, reject);
        return;
      }
      if (response.statusCode < 200 || response.statusCode >= 300) {
        response.resume();
        reject(new Error(`Завантаження не вдалося: HTTP ${response.statusCode}`));
        return;
      }
      const partial = `${destination}.part`;
      const file = fs.createWriteStream(partial);
      response.pipe(file);
      file.on('finish', () => {
        file.close(error => {
          if (error) {
            reject(error);
            return;
          }
          fs.rename(partial, destination, renameError => {
            if (renameError) reject(renameError);
            else resolve(destination);
          });
        });
      });
      file.on('error', error => {
        fs.unlink(partial, () => {});
        reject(error);
      });
    });
    request.on('error', reject);
    request.setTimeout(30000, () => request.destroy(new Error('Завантаження перевищило час очікування')));
  });
}

function filterIssues(items) {
  return items.filter(item => !item.pull_request);
}

module.exports = { parseRepoFullName, requestJson, downloadFile, filterIssues };
