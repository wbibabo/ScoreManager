// src/preload/index.d.ts
import { ElectronAPI } from '@electron-toolkit/preload'

declare global {
  interface Window {
    electron: ElectronAPI
    api: {
      GetInfo: () => Promise<any>
      importExcel: (data: ArrayBuffer) => Promise<{ ok: boolean; count: number; error?: string }>
      GetFile: () => Promise<string>
      WriteFile: (content: string) => void
      openWindow: (route: string, reuse: boolean) => Promise<void>
      // 个性化：SCSS 样式
      getScssFiles: () => Promise<string[]>
      readScssFile: (name: string) => Promise<string>
      writeScssFile: (name: string, content: string) => void
      openScssFolder: () => Promise<void>
      downloadScssTemplate: () => Promise<boolean>
      // 个性化：背景图片
      getBackgroundImages: () => Promise<string[]>
      getBackgroundImageUrl: (name: string) => Promise<string>
      openBgFolder: () => Promise<void>
      db: {
        SQLExec: (sql: string) => Promise<any>
      }
<<<<<<< HEAD
      alertShow: (options: {
        title?: string
        message: string
        type?: 'info' | 'warning' | 'error'
        showCancel?: boolean
        confirmText?: string
        cancelText?: string
      }) => Promise<{ confirmed: boolean }>
=======
>>>>>>> d850da0fe755b5fa6eedb942a69431d227403687
      // 插件管理
      pluginList: () => Promise<PluginInfo[]>
      pluginGetDir: () => Promise<string>
      pluginOpenFolder: () => Promise<void>
      pluginInstall: (buffer: ArrayBuffer | Uint8Array) => Promise<PluginResult>
      pluginInstallFile: () => Promise<PluginResult & { canceled?: boolean }>
      pluginUninstall: (pkgName: string) => Promise<{ ok: boolean; error?: string }>
      pluginSetEnabled: (pkgName: string, enabled: boolean) => Promise<PluginInfo[]>
      pluginOpen: (pkgName: string) => Promise<{ ok: boolean; error?: string }>
    }
  }

  interface PluginInfo {
    pkg_name: string
    name: string
    desc: string[]
    enabled: boolean
    hasEntry: boolean
    path: string
    readme: string
  }

  interface PluginResult {
    ok: boolean
    info?: PluginInfo
    error?: string
  }
}
