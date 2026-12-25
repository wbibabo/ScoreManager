import { contextBridge, ipcRenderer } from 'electron'

/**
 * 插件窗口专用 preload：只暴露白名单内的 IPC 通道，
 * 不暴露 nodeIntegration / 任意 ipcRenderer。
 */
const call = (action: string, ...args: unknown[]) =>
  ipcRenderer.invoke('plugin:call', action, ...args)

export interface SMPluginAPI {
  /** 当前插件信息 */
  getPluginInfo: () => Promise<{ pkg_name: string; name: string; desc: string[]; enabled: boolean; path: string }>
  /** 学生列表（与 student 表一致） */
  getStudents: () => Promise<any[]>
  /** 执行 SQL 语句（与主进程共享 sql.db） */
  sql: (statement: string) => Promise<void>
  /** 读取积分记录 */
  getRecords: (from?: number, limits?: number) => Promise<any>
  /** 读取全部积分记录 */
  getAllRecords: () => Promise<any[]>
  /** 写入一条积分记录 */
  addRecord: (payload: any, studentId?: number) => Promise<void>
  /** 每个插件独立的持久化存储 */
  storage: {
    get: <T = unknown>(key: string) => Promise<T | undefined>
    set: (key: string, value: unknown) => Promise<void>
    remove: (key: string) => Promise<void>
  }
  /** 插件窗口控制 */
  window: {
    close: () => Promise<void>
    setTitle: (title: string) => Promise<void>
  }
}

const api: SMPluginAPI = {
  getPluginInfo: () => call('info'),
  getStudents: () => call('getStudents'),
  sql: (statement) => call('sql', statement),
  getRecords: (from, limits) => call('getRecords', from, limits),
  getAllRecords: () => call('getAllRecords'),
  addRecord: (payload, studentId = 0) => call('addRecord', payload, studentId),
  storage: {
    get: (key) => call('storage:get', key),
    set: (key, value) => call('storage:set', key, value),
    remove: (key) => call('storage:remove', key)
  },
  window: {
    close: () => call('window:close'),
    setTitle: (title) => call('window:setTitle', title)
  }
}

contextBridge.exposeInMainWorld('SMplugin', api)
