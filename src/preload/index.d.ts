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
      db: {
        SQLExec: (sql: string) => Promise<any>
      }
    }
  }
}
