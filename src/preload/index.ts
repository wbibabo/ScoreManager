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
  getScssFiles: () => ipcRenderer.invoke('getScssFiles'),
  readScssFile: (name: string) => ipcRenderer.invoke('readScssFile', name),
  writeScssFile: (name: string, content: string) => ipcRenderer.send('writeScssFile', name, content),
  openScssFolder: () => ipcRenderer.invoke('openScssFolder'),
  downloadScssTemplate: () => ipcRenderer.invoke('downloadScssTemplate'),
  getBackgroundImages: () => ipcRenderer.invoke('getBackgroundImages'),
  getBackgroundImageUrl: (name: string) => ipcRenderer.invoke('getBackgroundImageUrl', name),
  openBgFolder: () => ipcRenderer.invoke('openBgFolder'),
  db: {
    SQLExec: (sql: string) => ipcRenderer.invoke('SQLExec', sql)
  },
<<<<<<< HEAD
  alertShow: (options: {
    title?: string
    message: string
    type?: 'info' | 'warning' | 'error'
    showCancel?: boolean
    confirmText?: string
    cancelText?: string
  }) => ipcRenderer.invoke('alert:show', options),
=======
>>>>>>> d850da0fe755b5fa6eedb942a69431d227403687
  // 插件管理
  pluginList: () => ipcRenderer.invoke('plugin:list'),
  pluginGetDir: () => ipcRenderer.invoke('plugin:getDir'),
  pluginOpenFolder: () => ipcRenderer.invoke('plugin:openFolder'),
  pluginInstall: (buffer: ArrayBuffer | Uint8Array) => ipcRenderer.invoke('plugin:install', buffer),
  pluginInstallFile: () => ipcRenderer.invoke('plugin:installFile'),
  pluginUninstall: (pkgName: string) => ipcRenderer.invoke('plugin:uninstall', pkgName),
  pluginSetEnabled: (pkgName: string, enabled: boolean) =>
    ipcRenderer.invoke('plugin:setEnabled', pkgName, enabled),
  pluginOpen: (pkgName: string) => ipcRenderer.invoke('plugin:open', pkgName)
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
