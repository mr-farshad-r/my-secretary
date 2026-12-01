const { contextBridge, ipcRenderer } = require('electron');

contextBridge.exposeInMainWorld('api', {
  app: {
    checkForUpdate: () => ipcRenderer.invoke('app:checkForUpdate'),
    openRelease: (releaseUrl) => ipcRenderer.invoke('app:openRelease', releaseUrl),
    openExternal: (externalUrl) => ipcRenderer.invoke('app:openExternal', externalUrl),
  },
  ai: {
    getSettings: () => ipcRenderer.invoke('ai:getSettings'),
    saveProvider: (input) => ipcRenderer.invoke('ai:saveProvider', input),
    removeProvider: (id) => ipcRenderer.invoke('ai:removeProvider', id),
    discoverModels: (id) => ipcRenderer.invoke('ai:discoverModels', id),
    setSummaryLanguage: (language) => ipcRenderer.invoke('ai:setSummaryLanguage', language),
    setDefault: (selection) => ipcRenderer.invoke('ai:setDefault', selection),
    ask: (input) => ipcRenderer.invoke('ai:ask', input),
    cancel: (requestId) => ipcRenderer.invoke('ai:cancel', requestId),
  },
  tasks: {
    export: (payload) => ipcRenderer.invoke('tasks:export', payload),
    create: (task) => ipcRenderer.invoke('tasks:create', task),
    getAll: () => ipcRenderer.invoke('tasks:getAll'),
    get: (id) => ipcRenderer.invoke('tasks:get', id),
    update: (id, updates) => ipcRenderer.invoke('tasks:update', id, updates),
    delete: (id) => ipcRenderer.invoke('tasks:delete', id),
    archiveAllDone: () => ipcRenderer.invoke('tasks:archiveAllDone'),
    getDraft: (id) => ipcRenderer.invoke('tasks:getDraft', id),
    saveDraft: (id, data) => ipcRenderer.invoke('tasks:saveDraft', id, data),
    deleteDraft: (id) => ipcRenderer.invoke('tasks:deleteDraft', id),
  },
  comments: {
    getAll: (taskId) => ipcRenderer.invoke('comments:getAll', taskId),
    add: (taskId, body) => ipcRenderer.invoke('comments:add', taskId, body),
    delete: (taskId, commentId) => ipcRenderer.invoke('comments:delete', taskId, commentId),
    getCounts: () => ipcRenderer.invoke('comments:getCounts'),
  },
  categories: {
    getAll: () => ipcRenderer.invoke('categories:getAll'),
    create: (name) => ipcRenderer.invoke('categories:create', name),
    update: (id, name) => ipcRenderer.invoke('categories:update', id, name),
    delete: (id) => ipcRenderer.invoke('categories:delete', id),
  },
  settings: {
    get: () => ipcRenderer.invoke('settings:get'),
    setOpenAtLogin: (enabled) => ipcRenderer.invoke('settings:setOpenAtLogin', enabled),
    exportAll: () => ipcRenderer.invoke('settings:exportAll'),
    importAll: () => ipcRenderer.invoke('settings:importAll'),
  },
  calendar: {
    fetchIcs: (calendarUrl) => ipcRenderer.invoke('calendar:fetchIcs', calendarUrl),
    getContributions: () => ipcRenderer.invoke('calendar:getContributions'),
    notify: (title, time) => ipcRenderer.invoke('calendar:notify', title, time),
  },
});
