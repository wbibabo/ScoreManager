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
    }
  }
}
