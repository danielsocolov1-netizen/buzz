const { contextBridge, ipcRenderer } = require('electron');

function invoke(channel, ...args) {
  return ipcRenderer.invoke(channel, ...args);
}

contextBridge.exposeInMainWorld('githubHelper', {
  authStatus: () => invoke('github:auth-status'),
  myRepositories: () => invoke('github:my-repositories'),
  search: query => invoke('github:search', query),
  repository: fullName => invoke('github:repository', fullName),
  pulls: fullName => invoke('github:pulls', fullName),
  issues: fullName => invoke('github:issues', fullName),
  releases: fullName => invoke('github:releases', fullName),
  downloadRepository: fullName => invoke('github:download', fullName),
  openExternal: url => invoke('app:open-external', url)
});
