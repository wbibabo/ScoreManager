import { join } from 'path'
import { BrowserWindow, ipcMain } from 'electron'
import { is } from '@electron-toolkit/utils'

export interface AlertOptions {
  title?: string
  message: string
  type?: 'info' | 'warning' | 'error'
  showCancel?: boolean
  confirmText?: string
  cancelText?: string
}

/** 打开自定义提示弹窗，返回用户点了确定还是取消 */
export function showAlert(
  parent: BrowserWindow | null,
  options: AlertOptions
): Promise<{ confirmed: boolean }> {
  return new Promise((resolve) => {
    const params = new URLSearchParams({
      title: options.title ?? '提示',
      message: options.message ?? '',
      type: options.type ?? 'info',
      showCancel: options.showCancel ? '1' : '0',
      confirmText: options.confirmText ?? '确定',
      cancelText: options.cancelText ?? '取消'
    })
    const base =
      is.dev && process.env['ELECTRON_RENDERER_URL']
        ? `${process.env['ELECTRON_RENDERER_URL']}/tk/alert/index.html`
        : `file:///${join(__dirname, '../renderer/tk/alert/index.html').replace(/\\/g, '/')}`

    const lines = String(options.message ?? '').split('\n').length
    const height = Math.min(360, Math.max(170, 130 + lines * 22))

    const win = new BrowserWindow({
      width: 380,
      height,
      show: false,
      frame: false,
      transparent: true,
      alwaysOnTop: true,
      resizable: false,
      autoHideMenuBar: true,
      ...(parent ? { parent, modal: true } : {}),
      webPreferences: {
        nodeIntegration: true,
        contextIsolation: false,
        sandbox: false
      }
    })

    let settled = false
    const finish = (confirmed: boolean) => {
      if (settled) return
      settled = true
      resolve({ confirmed })
    }

    const onClose = (event: Electron.IpcMainInvokeEvent, confirmed: boolean) => {
      if (BrowserWindow.fromWebContents(event.sender) !== win) return
      finish(!!confirmed)
      win.close()
    }
    ipcMain.handle('alert:close', onClose)

    win.on('closed', () => {
      ipcMain.removeHandler('alert:close')
      finish(false)
    })

    win.once('ready-to-show', () => win.show())
    win.loadURL(`${base}?${params.toString()}`)
  })
}
