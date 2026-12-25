import { app, shell, BrowserWindow, ipcMain, dialog, protocol, Notification } from 'electron'
import { join, basename } from 'path'
import { electronApp, optimizer, is } from '@electron-toolkit/utils'
import icon from '../../resources/icon.png?asset'
import { mkdirSync, readFileSync, writeFileSync, unlinkSync, existsSync, readdirSync, fstat, writeFile } from 'fs'
import { DatabaseSync } from 'node:sqlite'
import AdmZip from 'adm-zip'
import * as XLSX from 'xlsx'
import { gzipSync, gunzipSync } from 'fflate'
import * as Splashscreen from "@trodi/electron-splashscreen";
import { FloatScreen } from './FloatButton'
<<<<<<< HEAD
import { showAlert, type AlertOptions } from './alert'
import { initPluginSystem, registerPluginSchemes } from './pluginIpc'
import tem from './htmlTem'
import fs from 'fs'
=======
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
>>>>>>> d850da0fe755b5fa6eedb942a69431d227403687

const config: Splashscreen.Config = {
  windowOpts: {
    width: 1900,
    height: 1000,
    minHeight: 670,
    minWidth: 900,
    show: false,
    autoHideMenuBar: true,
    ...(process.platform === 'linux' ? { icon } : {}),
    webPreferences: {
      nodeIntegration: true,
      contextIsolation: false,
      preload: join(__dirname, '../preload/index.js'),
      sandbox: false
    }
  }, // 主窗口配置
  templateUrl: (join(is.dev ? `${__dirname}/../../` : app.getAppPath(), 'splash-screen.html')), // 闪屏HTML路径
  splashScreenOpts: {
    width: 1000,
    height: 600,
  },
  delay: 500
};

const dataDir = join(app.getPath('userData'), './data')
mkdirSync(dataDir, { recursive: true })
const db = new DatabaseSync(join(dataDir, './sql.db'))

const recDb = new DatabaseSync(join(dataDir, './rec.db'))
// 设置文件与数据库同目录
const settingsPath = join(dataDir, './settings.json')

const lockPath = join(dataDir, './lock.json')

// 个性化目录：scss 样式、背景图片
const scssDir = join(dataDir, './scss')
const bgDir = join(dataDir, './bg-image')
mkdirSync(scssDir, { recursive: true })
mkdirSync(bgDir, { recursive: true })
const SCSS_TEMPLATE = `/* 自定义 SCSS 样式模板：启动时编译后注入。
   改下面的 $变量 即可覆盖全局样式，:root 输出不用动。修改后需重启应用生效。 */

// ===== 基础色板（对应 base.css 的 --ev-*）=====
$ev-c-white: #ffffff;
$ev-c-white-soft: #f8f8f8;
$ev-c-white-mute: #f2f2f2;

$ev-c-black: #1b1b1f;
$ev-c-black-soft: #222222;
$ev-c-black-mute: #282828;

$ev-c-gray-1: #515c67;
$ev-c-gray-2: #414853;
$ev-c-gray-3: #32363f;

$ev-c-text-1: rgba(255, 255, 245, 0.86);
$ev-c-text-2: rgba(235, 235, 245, 0.6);
$ev-c-text-3: rgba(235, 235, 245, 0.38);

// ===== 次要按钮（对应 --ev-button-alt-*）=====
$ev-button-alt-border: transparent;
$ev-button-alt-text: $ev-c-text-1;
$ev-button-alt-bg: $ev-c-gray-3;
$ev-button-alt-hover-border: transparent;
$ev-button-alt-hover-text: $ev-c-text-1;
$ev-button-alt-hover-bg: $ev-c-gray-2;

// ===== 语义色（对应 --color-*，默认引用基础色）=====
$color-background: $ev-c-black;
$color-background-soft: $ev-c-black-soft;
$color-background-mute: $ev-c-black-mute;
$color-text: $ev-c-text-1;

// ===== Element Plus（项目里用到的 --el-*，取官方默认值）=====
$el-card-border-color: #e4e7ed;
$el-card-padding: 20px;
$el-switch-off-color: #c0c4cc;
$el-text-color-primary: #303133;
$el-text-color-regular: #606266;
$el-text-color-secondary: #909399;

// ===== 输出：覆盖全局 CSS 变量 =====
:root {
  --ev-c-white: #{$ev-c-white};
  --ev-c-white-soft: #{$ev-c-white-soft};
  --ev-c-white-mute: #{$ev-c-white-mute};

  --ev-c-black: #{$ev-c-black};
  --ev-c-black-soft: #{$ev-c-black-soft};
  --ev-c-black-mute: #{$ev-c-black-mute};

  --ev-c-gray-1: #{$ev-c-gray-1};
  --ev-c-gray-2: #{$ev-c-gray-2};
  --ev-c-gray-3: #{$ev-c-gray-3};

  --ev-c-text-1: #{$ev-c-text-1};
  --ev-c-text-2: #{$ev-c-text-2};
  --ev-c-text-3: #{$ev-c-text-3};

  --ev-button-alt-border: #{$ev-button-alt-border};
  --ev-button-alt-text: #{$ev-button-alt-text};
  --ev-button-alt-bg: #{$ev-button-alt-bg};
  --ev-button-alt-hover-border: #{$ev-button-alt-hover-border};
  --ev-button-alt-hover-text: #{$ev-button-alt-hover-text};
  --ev-button-alt-hover-bg: #{$ev-button-alt-hover-bg};

  --color-background: #{$color-background};
  --color-background-soft: #{$color-background-soft};
  --color-background-mute: #{$color-background-mute};
  --color-text: #{$color-text};

  --el-card-border-color: #{$el-card-border-color};
  --el-card-padding: #{$el-card-padding};
  --el-switch-off-color: #{$el-switch-off-color};
  --el-text-color-primary: #{$el-text-color-primary};
  --el-text-color-regular: #{$el-text-color-regular};
  --el-text-color-secondary: #{$el-text-color-secondary};
}

// 自定义背景图片：图片放 data/bg-image/，用绝对路径引用（相对路径按 HTML 所在目录解析）
// body {
//   background-image: url('C:/Users/xxx/AppData/Roaming/score_manager_main/data/bg-image/bgimage.jpeg');
// }
`
// 首次启动写入模板文件
const defaultScss = join(scssDir, 'custom.scss')
if (!existsSync(defaultScss)) writeFileSync(defaultScss, SCSS_TEMPLATE, 'utf-8')

// 建表 / schema 引导，首次启动不会因表不存在而崩溃
db.exec(`
  CREATE TABLE IF NOT EXISTS groups (
    id   INTEGER PRIMARY KEY AUTOINCREMENT,
    name TEXT NOT NULL UNIQUE
  );
  CREATE TABLE IF NOT EXISTS students (
    id       INTEGER PRIMARY KEY,
    name     TEXT    NOT NULL,
    score    INTEGER NOT NULL DEFAULT 0,
    group_id INTEGER NOT NULL DEFAULT 0
  );
`)
recDb.exec(`
  CREATE TABLE IF NOT EXISTS record (
    id         INTEGER PRIMARY KEY,
    info       TEXT    NOT NULL,
    time       INTEGER NOT NULL DEFAULT 0,
    student_id INTEGER NOT NULL DEFAULT 0
  );
`)
// 老库兼容：record 补 student_id 列，并把旧 info 文本里的 "(学号)" 回填进去
const recordCols = recDb.prepare('PRAGMA table_info(record)').all() as { name: string }[]
if (!recordCols.some((c) => c.name === 'student_id')) {
  recDb.exec('ALTER TABLE record ADD COLUMN student_id INTEGER NOT NULL DEFAULT 0;')
}
recDb.exec(`
  UPDATE record SET student_id = CAST(
    SUBSTR(info, INSTR(info, '(') + 1, INSTR(info, ')') - INSTR(info, '(') - 1) AS INTEGER
  )
  WHERE student_id = 0 AND INSTR(info, '(') > 0 AND INSTR(info, ')') > INSTR(info, '(');
`)
// 老库兼容：students 已存在时补 group_id 列
const studentCols = db.prepare('PRAGMA table_info(students)').all() as { name: string }[]
if (!studentCols.some((c) => c.name === 'group_id')) {
  db.exec('ALTER TABLE students ADD COLUMN group_id INTEGER NOT NULL DEFAULT 0;')
}

// 首次启动解包 rts：遍历压缩包内每个文件，目标缺哪个就解哪个，已存在的跳过不覆盖
const rtsDir = join(dataDir, './rts')
function unpackRts() {
  const zipPath = join(is.dev ? `${__dirname}/../../` : app.getAppPath(), 'resources/rts.zip')
  if (!existsSync(zipPath)) return
  mkdirSync(rtsDir, { recursive: true })
  const zip = new AdmZip(zipPath)
  for (const entry of zip.getEntries()) {
    if (entry.isDirectory) continue
    const target = join(rtsDir, entry.entryName)
    if (existsSync(target)) continue
    writeFileSync(target, entry.getData())
  }
}

const escapeHtml = (s: unknown) => String(s ?? '')
  .replace(/&/g, '&amp;')
  .replace(/</g, '&lt;')
  .replace(/>/g, '&gt;')
  .replace(/"/g, '&quot;')
  .replace(/'/g, '&#39;')

// 清空积分前生成 HTML 预览备份，保存位置由用户选择
async function createHtmlBackup(): Promise<{ canceled: boolean; file?: string }> {
  const now = Date.now()
  const d = new Date(now)
  const stamp = `${d.getFullYear()}${pad2(d.getMonth() + 1)}${pad2(d.getDate())}-${pad2(d.getHours())}${pad2(d.getMinutes())}${pad2(d.getSeconds())}`
  const defaultName = `backup-${stamp}.html`
  const { canceled, filePath } = await dialog.showSaveDialog({
    title: '保存清空前备份',
    defaultPath: defaultName,
    filters: [{ name: 'HTML 文件', extensions: ['html'] }]
  })
  if (canceled || !filePath) return { canceled: true }
  const rows = db.prepare(`
    SELECT s.id, s.name, s.score, COALESCE(g.name, '') AS "group"
    FROM students s
    LEFT JOIN groups g ON s.group_id = g.id
    ORDER BY s.id ASC
  `).all() as { id: number; name: string; score: number; group: string }[]
  const total = rows.reduce((sum, r) => sum + (Number(r.score) || 0), 0)
  const timeText = `${d.getFullYear()}-${pad2(d.getMonth() + 1)}-${pad2(d.getDate())} ${pad2(d.getHours())}:${pad2(d.getMinutes())}:${pad2(d.getSeconds())}`
  const body = rows.map((r) => {
    const cls = r.score > 0 ? ' pos' : r.score < 0 ? ' neg' : ''
    return `        <tr><td>${escapeHtml(r.id)}</td><td>${escapeHtml(r.name)}</td><td>${escapeHtml(r.group)}</td><td class="score${cls}">${escapeHtml(r.score)}</td></tr>`
  }).join('\n')
  const html = tem.backup
    .replaceAll('{{TIME}}', () => escapeHtml(timeText))
    .replaceAll('{{COUNT}}', () => String(rows.length))
    .replaceAll('{{TOTAL}}', () => String(total))
    .replaceAll('{{ROWS}}', () => body)
  writeFileSync(filePath, html, 'utf-8')
  return { canceled: false, file: filePath }
}

// ===== 数据备份 =====
const backupDir = join(dataDir, './backup')
mkdirSync(backupDir, { recursive: true })
const manifestPath = join(backupDir, 'manifest.json')
const WEEK_MS = 7 * 24 * 60 * 60 * 1000
const BACKUP_INTERVALS = [1, 6, 12, 24, 48]

type BackupEntry = { file: string; time: number; auto: boolean }

function readBackupManifest(): BackupEntry[] {
  try {
    const arr = JSON.parse(readFileSync(manifestPath, 'utf-8'))
    return Array.isArray(arr) ? arr : []
  } catch {
    return []
  }
}

function writeBackupManifest(list: BackupEntry[]) {
  writeFileSync(manifestPath, JSON.stringify(list), 'utf-8')
}

// 自动备份间隔（小时），来自设置页的 backupInterval
function getBackupIntervalHours(): number {
  try {
    const settings = JSON.parse(readFileSync(settingsPath, 'utf-8'))
    const n = Number(settings.backupInterval)
    return BACKUP_INTERVALS.includes(n) ? n : 24
  } catch {
    return 24
  }
}

const pad2 = (n: number) => String(n).padStart(2, '0')

// 生成一次备份：VACUUM INTO 一致性快照 → gzip 压缩 → backup/<时间戳>.backup
function createBackup(auto: boolean): BackupEntry {
  new Notification({
    title:'积分管理系统 - 备份',
    body:'开始备份',
  }).show()
  const now = Date.now()
  const d = new Date(now)
  const stamp = `${d.getFullYear()}${pad2(d.getMonth() + 1)}${pad2(d.getDate())}-${pad2(d.getHours())}${pad2(d.getMinutes())}${pad2(d.getSeconds())}-${String(d.getMilliseconds()).padStart(3, '0')}`
  const file = `backup-${stamp}.backup`
  const tmpDb = join(backupDir, `_snapshot_${stamp}.db`)
  try {
    // VACUUM INTO 不能在路径里带单引号，转义成两个单引号
    db.exec(`VACUUM INTO '${tmpDb.replace(/'/g, "''")}'`)
    writeFileSync(join(backupDir, file), gzipSync(readFileSync(tmpDb)))
  } finally {
    try { unlinkSync(tmpDb) } catch { /* 快照已删或不存在 */ }
  }
  const entry: BackupEntry = { file, time: now, auto }
  const list = readBackupManifest()
  list.push(entry)
  writeBackupManifest(list)
  new Notification({
    title:'积分管理系统 - 备份',
    body:'完成备份',
  }).show()
  return entry
}

// 自动备份：距上次备份超过间隔就备份，并清理一周以前的文件
function runAutoBackupIfDue() {
  const list = readBackupManifest()
  const last = list.length ? Math.max(...list.map((e) => Number(e.time) || 0)) : 0
  if (Date.now() - last < getBackupIntervalHours() * 60 * 60 * 1000) return
  createBackup(true)
  const now = Date.now()
  const kept: BackupEntry[] = []
  for (const e of readBackupManifest()) {
    if (now - (Number(e.time) || 0) > WEEK_MS) {
      try { unlinkSync(join(backupDir, e.file)) } catch { /* 已不存在 */ }
    } else {
      kept.push(e)
    }
  }
  writeBackupManifest(kept)
}

// 恢复：解压备份覆盖 sql.db，随后重启应用（让数据库重新打开）
function restoreBackup(file: string): boolean {
  if (!readBackupManifest().some((e) => e.file === file)) return false
  const restored = gunzipSync(readFileSync(join(backupDir, file)))
  if (!restored.length) return false
  try { db.close() } catch { /* 已关闭 */ }
  writeFileSync(join(dataDir, 'sql.db'), restored)
  // 清理可能残留的 WAL/SHM，避免旧日志污染恢复后的库
  for (const suffix of ['-wal', '-shm']) {
    try { unlinkSync(join(dataDir, `sql.db${suffix}`)) } catch { /* 不存在 */ }
  }
  // 不自动重启：renderer 弹不可关闭的 dialog 提示用户手动重启
  return true
}

function createWindow(): BrowserWindow {
  // Create the browser window.
  // const mainWindow = new BrowserWindow({
  //   width: 1900,
  //   height: 1000,
  //   minHeight: 670,
  //   minWidth: 900,
  //   show: false,
  //   autoHideMenuBar: true,
  //   ...(process.platform === 'linux' ? { icon } : {}),
  //   webPreferences: {
  //     preload: join(__dirname, '../preload/index.js'),
  //     sandbox: false
  //   }
  // })
  const mainWindow = Splashscreen.initSplashScreen(config)
  const FB = FloatScreen()
  FB.setFocusable(false)
  ipcMain.on('clicked', () => {
    if (mainWindow.isMinimized()) {
      mainWindow.restore()
    } else if (mainWindow.isFocused()) {
      mainWindow.minimize()
    } else {
      mainWindow.focus()
    }
  })
  mainWindow.on('ready-to-show', () => {
    mainWindow.show()
  })

  mainWindow.webContents.setWindowOpenHandler((details) => {
    shell.openExternal(details.url)
    return { action: 'deny' }
  })
  mainWindow.on('close', () => {
    FB.close()
  })

  // Windows 关机/重启/注销：before-quit 不一定触发，用窗口的 session-end 兜底关库
  // 该事件无法阻止系统关机，只能同步关闭连接让数据落盘（重复 close 用 try 吞掉）
  mainWindow.on('session-end', () => {
    try { db.close() } catch { /* 已关闭 */ }
    try { recDb.close() } catch { /* 已关闭 */ }
    
    fs.unlink(lockPath,()=>null)
  })
  // HMR for renderer base on electron-vite cli.
  // Load the remote URL for development or the local html file for production.
  if (is.dev && process.env['ELECTRON_RENDERER_URL']) {
    mainWindow.loadURL(process.env['ELECTRON_RENDERER_URL'])
  } else {
    mainWindow.loadFile(join(__dirname, '../renderer/index.html'))
  }
  return mainWindow
}

// 子窗口缓存：同一路由只开一个，窗口关闭后移除
const subWindows = new Map<string, BrowserWindow>()

function createSubWindow(route: string): BrowserWindow {
  const win = new BrowserWindow({
    width: 720,
    height: 520,
    minWidth: 480,
    minHeight: 360,
    show: false,
    autoHideMenuBar: true,
    ...(process.platform === 'linux' ? { icon } : {}),
    webPreferences: {
      nodeIntegration: true,
      contextIsolation: false,
      preload: join(__dirname, '../preload/index.js'),
      sandbox: false
    }
  })

  win.on('ready-to-show', () => win.show())
  win.webContents.setWindowOpenHandler((details) => {
    shell.openExternal(details.url)
    return { action: 'deny' }
  })

  if (is.dev && process.env['ELECTRON_RENDERER_URL']) {
    win.loadURL(`${process.env['ELECTRON_RENDERER_URL']}/window.html#${route}`)
  } else {
    win.loadFile(join(__dirname, '../renderer/window.html'), { hash: route })
  }

  subWindows.set(route, win)
  win.on('closed', () => {
    subWindows.delete(route)
  })
  return win;
}

// 注册本地背景图协议 bgimg://<文件名>，dev（http）和打包（file）下都能加载，
// 绕开 CSP 对 file:// 的限制。standard 让 URL 解析正常，secure 让它被视为安全源。
protocol.registerSchemesAsPrivileged([
  { scheme: 'bgimg', privileges: { standard: true, secure: true, supportFetchAPI: true } }
])
registerPluginSchemes()

// This method will be called when Electron has finished
// initialization and is ready to create browser windows.
// Some APIs can only be used after this event occurs.
app.whenReady().then(() => {
  fs.stat(lockPath, e => {
    if(e?.code=='ENOENT'){
      writeFile(lockPath,JSON.stringify({
        pid:process.pid,
        path:__filename
      }),()=>null)
      return;
    }
    if (e) {
      showAlert(null, {
        title: '错误',
        type: 'error',
        message: '错误' + e.code
      })
      return;
    }
    showAlert(null,{
      title:'提示',
      type:'info',
      message:'当前启动了了另一个应用'
    }).then(()=>{
      process.exit(1)
    })
  })
  // 背景图协议：bgimg://background.png → 数据目录 bg-image/ 下的文件
  protocol.registerFileProtocol('bgimg', (request, callback) => {
    const name = basename(decodeURIComponent(request.url.replace(/^bgimg:\/\//, '')))
    callback({ path: join(bgDir, name) })
  })
  // Set app user model id for windows
  electronApp.setAppUserModelId('com.score.manager')

<<<<<<< HEAD
  // 插件系统：初始化插件目录/协议并注册插件 IPC
  initPluginSystem({ db, recDb, dataDir })
=======
  // 插件系统：初始化插件目录和 smplugin:// 协议
  initPlugins(dataDir)
>>>>>>> d850da0fe755b5fa6eedb942a69431d227403687

  // 首次启动解包音效资源（缺哪个解哪个，不覆盖已有文件）
  unpackRts()

  // 数据备份：启动时检查一次，之后每分钟判断一次是否到间隔
  runAutoBackupIfDue()
  setInterval(runAutoBackupIfDue, 60 * 1000)
  // Default open or close DevTools by F12 in development
  // and ignore CommandOrControl + R in production.
  // see https://github.com/alex8088/electron-toolkit/tree/master/packages/utils
  app.on('browser-window-created', (_, window) => {
    optimizer.watchWindowShortcuts(window)
  })
  ipcMain.handle('getInfo', () => {
    return db.prepare(`
      SELECT s.id, s.name, s.score, COALESCE(g.name, '') AS "group"
      FROM students s
      LEFT JOIN groups g ON s.group_id = g.id
      ORDER BY s.id ASC
    `).all()
  })

  ipcMain.handle('SQLExec', (_event, sql: string) => {
    db.exec(sql)
  })

  // 清空全部学生积分（设置页「数据」tab 调用）
  ipcMain.on('clean', () => {
    db.exec('UPDATE students SET score = 0;')
  })

  // 清空积分前自动生成 HTML 预览备份（用户取消保存则不清空）
  ipcMain.handle('cleanWithHtmlBackup', async () => {
    try {
      const res = await createHtmlBackup()
      if (res.canceled) return { canceled: true }
      db.exec('UPDATE students SET score = 0;')
      return { ok: true, file: res.file }
    } catch (err) {
      return { ok: false, error: err instanceof Error ? err.message : String(err) }
    }
  })

  // 恢复出厂设置（设置页「数据」tab 调用）：删设置文件和数据库，然后重启
  ipcMain.on('cleanall', () => {
    try { db.close() } catch { /* 已关闭 */ }
    for (const p of [
      settingsPath,
      join(dataDir, './sql.db'),
      join(dataDir, './sql.db-wal'),
      join(dataDir, './sql.db-shm'),
      join(dataDir, './rec.db'),
      join(dataDir, './rec.db-wal'),
      join(dataDir, './rec.db-shm')
    ]) {
      try { unlinkSync(p) } catch { /* 文件不存在 */ }
    }
    // 不自动重启：renderer 弹不可关闭的 dialog 提示用户手动重启
  })
  // 退出应用（备份/恢复出厂后的 dialog「退出应用」按钮调用）
  ipcMain.on('quitApp', () => {
    app.quit()
  })
  ipcMain.handle('getRecords', (_event, from: number, limits: number) => {
    return recDb.prepare('SELECT * FROM record ORDER BY time desc LIMIT ? OFFSET ?').all(limits, from)
  })
  ipcMain.handle('getAllRecords', (_event) => {
    var res = recDb.prepare(`select * from record order by time desc`)
    return res.all()
  })
  ipcMain.on('addNewRecords', (_event, payload: any, studentId = 0) => {
    const insert = recDb.prepare(`insert into record (info,time,student_id) values (?,datetime('now','localtime'),?)`)
    // 结构化 JSON 记录：{ id, changes, 'before-change' }，上一条 JSON 且学号相同则合并
    if (payload && typeof payload === 'object' && !Array.isArray(payload) && 'changes' in payload) {
      const id = Number(payload.id) || 0
      const changes = Number(payload.changes) || 0
      const before = Number(payload['before-change']) || 0
      const info = JSON.stringify({ id, changes, 'before-change': before })
      const last = recDb.prepare('SELECT id, info FROM record ORDER BY time DESC, id DESC LIMIT 1').get() as { id: number; info: string } | undefined
      if (last) {
        try {
          const lastInfo = JSON.parse(last.info)
          if (lastInfo && typeof lastInfo === 'object' && Number(lastInfo.id) === id) {
            const merged = JSON.stringify({ ...lastInfo, changes: (Number(lastInfo.changes) || 0) + changes })
            recDb.prepare(`UPDATE record SET info = ?, time = datetime('now','localtime') WHERE id = ?`).run(merged, last.id)
            return
          }
        } catch { /* 旧文本或非 JSON：不合并，直接插新记录 */ }
      }
      insert.run(info, id)
      return
    }
    // 非结构化（添加/删除/绝对值修改等）：保留原始文本兜底
    insert.run(String(payload), Number(studentId) || 0)
  })
  ipcMain.handle('getRecordsById', (_event, id: number, from?: number, limits?: number) => {
    if (typeof from === 'number' && typeof limits === 'number') {
      const total = (recDb.prepare('SELECT COUNT(*) AS n FROM record WHERE student_id = ?').get(id) as { n: number }).n
      const rows = recDb.prepare('SELECT * FROM record WHERE student_id = ? ORDER BY time desc LIMIT ? OFFSET ?').all(id, limits, from)
      return { rows, total }
    }
    return recDb.prepare('SELECT * FROM record WHERE student_id = ? ORDER BY time desc').all(id)
  })
  ipcMain.on('clearRecords', () => {
    recDb.exec('DELETE FROM record;')
  })
  // 在新窗口打开页面（无 Layout 的独立窗口）
  ipcMain.handle('openWindow', (_event, route: string, reuse: boolean) => {
    const existing = subWindows.get(route)
    if (reuse && existing && !existing.isDestroyed()) {
      existing.focus()
      return
    }
    createSubWindow(route)
  })

  // 读文件（唯一新增的 handle）：读取 settingsPath，不存在返回空串
  ipcMain.handle('GetFile', () => {
    try {
      return readFileSync(settingsPath, 'utf-8')
    } catch {
      return ''
    }
  })

  // 写文件（唯一新增的 on）：写入 settingsPath
  ipcMain.on('WriteFile', (_event, content: string) => {
    writeFileSync(settingsPath, content, 'utf-8')
  })

  // ===== 个性化：scss 文件列表 / 读写 / 模板下载 / 背景图选择 =====
  ipcMain.handle('getScssFiles', () => {
    try {
      return readdirSync(scssDir).filter((f) => f.endsWith('.scss') || f.endsWith('.css'))
    } catch { return [] }
  })
  ipcMain.handle('readScssFile', (_event, name: string) => {
    try { return readFileSync(join(scssDir, name), 'utf-8') } catch { return '' }
  })
  ipcMain.on('writeScssFile', (_event, name: string, content: string) => {
    writeFileSync(join(scssDir, name), content, 'utf-8')
  })
  ipcMain.handle('openScssFolder', () => {
    shell.openPath(scssDir)
  })
  ipcMain.handle('downloadScssTemplate', async () => {
    const { canceled, filePath } = await dialog.showSaveDialog({
      title: '下载 SCSS 模板',
      defaultPath: 'custom.scss',
      filters: [{ name: 'SCSS', extensions: ['scss'] }]
    })
    if (canceled || !filePath) return false
    writeFileSync(filePath, SCSS_TEMPLATE, 'utf-8')
    return true
  })
  ipcMain.handle('getBackgroundImages', () => {
    try {
      return readdirSync(bgDir).filter((f) => /\.(png|jpe?g|gif|webp|bmp)$/i.test(f))
    } catch { return [] }
  })
  ipcMain.handle('getBackgroundImageUrl', (_event, name: string) => {
    if (!name) return ''
    return `bgimg://${encodeURIComponent(name)}`
  })
  ipcMain.handle('openBgFolder', () => {
    shell.openPath(bgDir)
  })

  // 导入 Excel 名单：接收前端传来的文件字节流 → 解析 → 批量入库
  ipcMain.handle('importExcel', (_event, data: ArrayBuffer | Uint8Array) => {
    try {
      const arr = data instanceof Uint8Array ? data : new Uint8Array(data as ArrayBuffer)
      const workbook = XLSX.read(arr, { type: 'array' })
      const sheet = workbook.Sheets[workbook.SheetNames[0]]
      const rows = XLSX.utils.sheet_to_json<Record<string, unknown>>(sheet)

      // 学号必须由 Excel 提供，不再自动生成；重复学号跳过
      const insert = db.prepare('INSERT OR IGNORE INTO students (id, name, score) VALUES (?, ?, ?)')
      let count = 0
      for (const row of rows) {
        // 兼容中英文表头：学号/id，姓名/name，积分/score
        const rawId = row['学号'] ?? row['id'] ?? row['ID'] ?? row['Id']
        const name = (row['姓名'] ?? row['name'] ?? row['Name']) as string | undefined
        const score = (row['积分'] ?? row['score'] ?? row['Score']) as number | string | undefined
        const id = Number(rawId)
        if (!name || !Number.isInteger(id) || id <= 0) continue
        const result = insert.run(id, String(name).trim(), Number(score) || 0)
        count += Number(result.changes ?? 0)
      }

      return { ok: true, count }
    } catch (err) {
      return { ok: false, count: 0, error: err instanceof Error ? err.message : String(err) }
    }
  })

  // 手动备份
  ipcMain.handle('backupNow', () => {
    try {
      return { ok: true, entry: createBackup(false) }
    } catch (err) {
      return { ok: false, error: err instanceof Error ? err.message : String(err) }
    }
  })

  // 读取备份清单
  ipcMain.handle('getBackups', () => readBackupManifest())

  // 恢复备份（成功会重启应用，正常不会返回）
  ipcMain.handle('restoreBackup', (_event, file: string) => {
    try {
      const ok = restoreBackup(file)
      return { ok, error: ok ? undefined : '备份文件不在清单中' }
    } catch (err) {
      return { ok: false, error: err instanceof Error ? err.message : String(err) }
    }
  })

  // 导出学生导入模板：表头 + 一行示例
  ipcMain.handle('exportStudentTemplate', async () => {
    const { canceled, filePath } = await dialog.showSaveDialog({
      title: '导出学生导入模板',
      defaultPath: '学生导入模板.xlsx',
      filters: [{ name: 'Excel 文件', extensions: ['xlsx'] }]
    })
    if (canceled || !filePath) return false
    const sheet = XLSX.utils.aoa_to_sheet([
      ['学号', '姓名', '积分'],
      [1, '张三', 0]
    ])
    const workbook = XLSX.utils.book_new()
    XLSX.utils.book_append_sheet(workbook, sheet, '学生名单')
    XLSX.writeFile(workbook, filePath)
    return true
  })

<<<<<<< HEAD
  // 自定义弹窗：渲染进程调用，返回 { confirmed }
  ipcMain.handle('alert:show', (event, options: AlertOptions) =>
    showAlert(BrowserWindow.fromWebContents(event.sender), options)
  )

=======
  // ===== 插件管理 =====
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

>>>>>>> d850da0fe755b5fa6eedb942a69431d227403687
  // 退出前关闭数据库连接
  app.on('before-quit', (e) => {
    e.preventDefault() // 先阻止退出，等数据库关闭后再退出
    try { db.close() } catch { /* 恢复备份时已关闭 */ }
    try { recDb.close() } catch { /* 恢复备份时已关闭 */ }
    fs.unlink(lockPath,()=>null)
    app.exit(0) // 退出应用
  })

  createWindow()
  app.on('activate', function () {
    // On macOS it's common to re-create a window in the app when the
    // dock icon is clicked and there are no other windows open.
    if (BrowserWindow.getAllWindows().length === 0) createWindow()
  })
})

// Quit when all windows are closed, except on macOS. There, it's common
// for applications and their menu bar to stay active until the user quits
// explicitly with Cmd + Q.
app.on('window-all-closed', () => {
  if (process.platform !== 'darwin') {
    app.quit()
  }
})
