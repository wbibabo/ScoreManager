import { contextBridge, ipcRenderer } from 'electron'
import { electronAPI } from '@electron-toolkit/preload'

// Custom APIs for renderer
const api = {
  GetInfo: () => ipcRenderer.invoke('getInfo'),
  importExcel: (data: ArrayBuffer) => ipcRenderer.invoke('importExcel', data),
  // 路径由主进程决定（settings.json 放在数据库同目录）
  GetFile: () => ipcRenderer.invoke('GetFile'),
  WriteFile: (content: string) => ipcRenderer.send('WriteFile', content),
  openWindow: (route: string, reuse: boolean) => ipcRenderer.invoke('openWindow', route, reuse),
  db: {
    SQLExec: (sql: string) => ipcRenderer.invoke('SQLExec', sql)
  }
}

// Use `contextBridge` APIs to expose Electron APIs to
// renderer only if context isolation is enabled, otherwise
// just add to the DOM global.
if (process.contextIsolated) {
  try {
    contextBridge.exposeInMainWorld('electron', electronAPI)
    contextBridge.exposeInMainWorld('api', api)
  } catch (error) {
    console.error(error)
  }
} else {
  // @ts-ignore (define in dts)
  window.electron = electronAPI
  // @ts-ignore (define in dts)
  window.api = api
}
