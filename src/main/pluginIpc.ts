import { mkdirSync, readFileSync, writeFileSync } from 'fs'
import { join } from 'path'
import { BrowserWindow, dialog, ipcMain } from 'electron'
import type { DatabaseSync } from 'node:sqlite'
import {
  createPluginWindow,
  getPluginsDir,
  initPlugins,
  installPluginFromBuffer,
  listPlugins,
  openPluginsFolder,
  registerPluginSchemes,
  setPluginEnabled,
  uninstallPlugin,
  type PluginWindow
} from './plugins'

export { registerPluginSchemes }

/** 在 app.whenReady() 之后调用：初始化插件目录/协议并注册全部插件 IPC */
export function initPluginSystem(ctx: {
  db: DatabaseSync
  recDb: DatabaseSync
  dataDir: string
}): void {
  const { db, recDb, dataDir } = ctx
  initPlugins(dataDir)

  const pluginStorageDir = join(dataDir, 'plugin-storage')
  mkdirSync(pluginStorageDir, { recursive: true })

  const pluginStorageFile = (pkg: string) => join(pluginStorageDir, `${pkg}.json`)
  const readPluginStorage = (pkg: string): Record<string, unknown> => {
    try {
      return JSON.parse(readFileSync(pluginStorageFile(pkg), 'utf-8')) || {}
    } catch {
      return {}
    }
  }
  const writePluginStorage = (pkg: string, data: Record<string, unknown>) => {
    writeFileSync(pluginStorageFile(pkg), JSON.stringify(data, null, 2), 'utf-8')
  }

  ipcMain.handle('plugin:list', () => listPlugins())
  ipcMain.handle('plugin:getDir', () => getPluginsDir())
  ipcMain.handle('plugin:openFolder', () => openPluginsFolder())
  ipcMain.handle('plugin:install', (_event, buffer: ArrayBuffer | Uint8Array) =>
    installPluginFromBuffer(buffer)
  )
  ipcMain.handle('plugin:installFile', async () => {
    const { canceled, filePaths } = await dialog.showOpenDialog({
      title: '选择插件 zip 包',
      filters: [{ name: '插件包', extensions: ['zip'] }],
      properties: ['openFile']
    })
    if (canceled || !filePaths.length) return { ok: false, canceled: true }
    return installPluginFromBuffer(readFileSync(filePaths[0]))
  })
  ipcMain.handle('plugin:uninstall', (_event, pkgName: string) => uninstallPlugin(pkgName))
  ipcMain.handle('plugin:setEnabled', (_event, pkgName: string, enabled: boolean) => {
    setPluginEnabled(pkgName, enabled)
    return listPlugins()
  })
  ipcMain.handle('plugin:open', (_event, pkgName: string) =>
    createPluginWindow(pkgName, join(__dirname, '../preload/plugin.js'))
  )

  // 插件窗口 API（window.SMplugin）：只响应来自插件窗口的调用，按包名隔离存储
  ipcMain.handle('plugin:call', (event, action: string, ...args: any[]) => {
    const win = BrowserWindow.fromWebContents(event.sender) as PluginWindow | undefined
    const pkg = win?.pluginPkgName
    if (!pkg) return { ok: false, error: '仅插件窗口可调用' }
    switch (action) {
      case 'info':
        return listPlugins().find((p) => p.pkg_name === pkg)
      case 'getStudents':
        return db.prepare(`
          SELECT s.id, s.name, s.score, COALESCE(g.name, '') AS "group"
          FROM students s
          LEFT JOIN groups g ON s.group_id = g.id
          ORDER BY s.id DESC
        `).all()
      case 'sql':
        db.exec(String(args[0] ?? ''))
        return
      case 'getRecords': {
        const from = Number(args[0])
        const limits = Number(args[1])
        if (Number.isInteger(from) && Number.isInteger(limits)) {
          return recDb.prepare('SELECT * FROM record ORDER BY time desc LIMIT ? OFFSET ?').all(limits, from)
        }
        return recDb.prepare('SELECT * FROM record ORDER BY time desc').all()
      }
      case 'getAllRecords':
        return recDb.prepare('select * from record order by time desc').all()
      case 'addRecord': {
        const payload = args[0]
        const studentId = Number(args[1]) || 0
        const insert = recDb.prepare(`insert into record (info,time,student_id) values (?,datetime('now','localtime'),?)`)
        insert.run(
          payload && typeof payload === 'object' && !Array.isArray(payload)
            ? JSON.stringify(payload)
            : String(payload),
          studentId
        )
        return
      }
      case 'storage:get':
        return readPluginStorage(pkg)[String(args[0])]
      case 'storage:set': {
        const data = readPluginStorage(pkg)
        data[String(args[0])] = args[1]
        writePluginStorage(pkg, data)
        return
      }
      case 'storage:remove': {
        const data = readPluginStorage(pkg)
        delete data[String(args[0])]
        writePluginStorage(pkg, data)
        return
      }
      case 'window:close':
        win?.close()
        return
      case 'window:setTitle':
        win?.setTitle(String(args[0] ?? ''))
        return
      default:
        return { ok: false, error: `未知操作：${action}` }
    }
  })
}
