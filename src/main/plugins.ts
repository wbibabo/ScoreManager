import { existsSync, mkdirSync, readFileSync, readdirSync, renameSync, rmSync, writeFileSync } from 'fs'
import { dirname, join, resolve, sep } from 'path'
import AdmZip from 'adm-zip'
import { BrowserWindow, protocol, shell } from 'electron'

export interface PluginManifest {
  name: string | Record<string, string>
  pkg_name: string
  desc?: string[]
  customs?: Record<string, any>
}

export interface PluginInfo {
  pkg_name: string
  /** 按当前语言解析后的显示名 */
  name: string
  desc: string[]
  enabled: boolean
  hasEntry: boolean
  path: string
  readme: string
}

export interface PluginWindow extends BrowserWindow {
  pluginPkgName?: string
}

const FORBIDDEN_CUSTOM_KEYS = ['nodeIntegration', 'contextIsolation', 'preload']
const PKG_NAME_RE = /^[A-Za-z0-9._-]+$/

let pluginsDir = ''
let enabledMap: Record<string, boolean> = {}

/** 必须在 app.whenReady() 之前调用 */
export function registerPluginSchemes(): void {
  protocol.registerSchemesAsPrivileged([
    {
      scheme: 'smplugin',
      privileges: { standard: true, secure: true, supportFetchAPI: true, stream: true }
    }
  ])
}

export function initPlugins(dataDir: string): void {
  pluginsDir = join(dataDir, 'plugins')
  mkdirSync(pluginsDir, { recursive: true })
  enabledMap = readEnabledMap()

  // smplugin://<pkg_name>/<相对路径> → <pluginsDir>/<pkg_name>/data/<相对路径>
  protocol.registerFileProtocol('smplugin', (request, callback) => {
    try {
      const url = new URL(request.url)
      const pkg = findPluginDir(url.hostname)
      if (!pkg) return callback({ error: -6 })
      const base = resolve(join(pkg, 'data'))
      const pathname = decodeURIComponent(url.pathname || '/')
      const target = resolve(base, `.${pathname === '/' ? '/index.html' : pathname}`)
      if (target !== base && !target.startsWith(base + sep)) return callback({ error: -6 })
      if (!existsSync(target)) return callback({ error: -6 })
      callback({ path: target })
    } catch {
      callback({ error: -6 })
    }
  })
}

export function getPluginsDir(): string {
  return pluginsDir
}

export function openPluginsFolder(): void {
  shell.openPath(pluginsDir)
}

function enabledFile(): string {
  return join(pluginsDir, 'enabled.json')
}

function readEnabledMap(): Record<string, boolean> {
  try {
    const parsed = JSON.parse(readFileSync(enabledFile(), 'utf-8'))
    return parsed && typeof parsed === 'object' && !Array.isArray(parsed) ? parsed : {}
  } catch {
    return {}
  }
}

function saveEnabledMap(): void {
  writeFileSync(enabledFile(), JSON.stringify(enabledMap, null, 2), 'utf-8')
}

/** 大小写不敏感地查找插件目录，避免 URL hostname 自动小写带来的差异 */
function findPluginDir(pkgName: string): string | null {
  if (!PKG_NAME_RE.test(pkgName)) return null
  const direct = join(pluginsDir, pkgName)
  if (existsSync(direct)) return direct
  try {
    const hit = readdirSync(pluginsDir, { withFileTypes: true }).find(
      (d) => d.isDirectory() && d.name.toLowerCase() === pkgName.toLowerCase()
    )
    return hit ? join(pluginsDir, hit.name) : null
  } catch {
    return null
  }
}

export function resolvePluginName(name: PluginManifest['name']): string {
  if (typeof name === 'string') return name
  if (name && typeof name === 'object') {
    return name.zh_CN ?? name['zh-CN'] ?? name.en ?? Object.values(name)[0] ?? '未命名插件'
  }
  return '未命名插件'
}

function readManifest(dir: string): PluginManifest | null {
  try {
    const parsed = JSON.parse(readFileSync(join(dir, 'manifest.json'), 'utf-8'))
    if (!parsed || typeof parsed !== 'object') return null
    if (typeof parsed.pkg_name !== 'string' || !PKG_NAME_RE.test(parsed.pkg_name)) return null
    if (parsed.pkg_name === '.' || parsed.pkg_name === '..') return null
    if (typeof parsed.name !== 'string' && (typeof parsed.name !== 'object' || !parsed.name)) return null
    return parsed as PluginManifest
  } catch {
    return null
  }
}

/** 过滤 customs 中不允许覆盖的启动参数（node 集成、模板位置、上下文隔离） */
export function sanitizeCustoms(customs?: Record<string, any>): Record<string, any> {
  const result: Record<string, any> = {}
  if (!customs || typeof customs !== 'object') return result
  for (const [key, value] of Object.entries(customs)) {
    if (FORBIDDEN_CUSTOM_KEYS.includes(key)) continue
    if (key === 'webPreferences' && value && typeof value === 'object') {
      const wp: Record<string, any> = {}
      for (const [k, v] of Object.entries(value)) {
        if (!FORBIDDEN_CUSTOM_KEYS.includes(k)) wp[k] = v
      }
      result.webPreferences = wp
    } else {
      result[key] = value
    }
  }
  return result
}

export function listPlugins(): PluginInfo[] {
  let entries: string[]
  try {
    entries = readdirSync(pluginsDir, { withFileTypes: true })
      .filter((d) => d.isDirectory())
      .map((d) => d.name)
  } catch {
    return []
  }
  const result: PluginInfo[] = []
  for (const dirName of entries) {
    const dir = join(pluginsDir, dirName)
    const manifest = readManifest(dir)
    if (!manifest) continue
    let readme = ''
    try {
      readme = readFileSync(join(dir, 'README.md'), 'utf-8')
    } catch { /* 可选 */ }
    result.push({
      pkg_name: manifest.pkg_name,
      name: resolvePluginName(manifest.name),
      desc: Array.isArray(manifest.desc) ? manifest.desc.map(String) : [],
      enabled: enabledMap[manifest.pkg_name] !== false,
      hasEntry: existsSync(join(dir, 'data', 'index.html')),
      path: dir,
      readme
    })
  }
  return result.sort((a, b) => a.pkg_name.localeCompare(b.pkg_name, 'zh-CN'))
}

/** 从 zip 字节流安装插件；返回安装后的插件信息或错误 */
export function installPluginFromBuffer(
  buffer: ArrayBuffer | Uint8Array
): { ok: true; info: PluginInfo } | { ok: false; error: string } {
  try {
    const arr = buffer instanceof Uint8Array ? buffer : new Uint8Array(buffer)
    const zip = new AdmZip(Buffer.from(arr))
    const entries = zip.getEntries()

    if (entries.length === 0) return { ok: false, error: '压缩包为空' }

    // 不支持加密 zip（通用标志位 bit 0 表示加密）
    if (entries.some((e) => (e.header.flags & 0x1) !== 0)) {
      return { ok: false, error: '不支持加密的 zip 包' }
    }

    // 路径规范化：安全校验，拒绝 zip-slip / 绝对路径 / 盘符
    const files = new Map<string, AdmZip.IZipEntry>()
    for (const entry of entries) {
      if (entry.isDirectory) continue
      let name = entry.entryName.replace(/\\/g, '/')
      while (name.startsWith('./')) name = name.slice(2)
      if (!name || name.includes('\0') || name.includes(':')) {
        return { ok: false, error: `非法压缩包路径：${entry.entryName}` }
      }
      if (name.split('/').includes('..')) {
        return { ok: false, error: `非法压缩包路径：${entry.entryName}` }
      }
      files.set(name, entry)
    }

    // 兼容「所有文件包在一层目录里」的 zip
    if (!files.has('manifest.json')) {
      const topDirs = new Set([...files.keys()].map((n) => n.split('/')[0]))
      if (topDirs.size === 1) {
        const top = [...topDirs][0] + '/'
        const stripped = new Map<string, AdmZip.IZipEntry>()
        for (const [name, entry] of files) {
          if (name.startsWith(top)) stripped.set(name.slice(top.length), entry)
        }
        if (stripped.has('manifest.json')) {
          files.clear()
          for (const [name, entry] of stripped) files.set(name, entry)
        }
      }
    }

    const manifestEntry = files.get('manifest.json')
    if (!manifestEntry) return { ok: false, error: '缺少 manifest.json（必须位于包根目录）' }

    let manifest: PluginManifest
    try {
      manifest = JSON.parse(manifestEntry.getData().toString('utf-8'))
    } catch {
      return { ok: false, error: 'manifest.json 不是合法的 JSON' }
    }
    if (typeof manifest?.pkg_name !== 'string' || !PKG_NAME_RE.test(manifest.pkg_name)) {
      return { ok: false, error: 'manifest.json 缺少合法的 pkg_name' }
    }
    if (typeof manifest.name !== 'string' && (typeof manifest.name !== 'object' || !manifest.name)) {
      return { ok: false, error: 'manifest.json 缺少 name' }
    }
    if (typeof manifest.name === 'object' && typeof manifest.name.en !== 'string') {
      return { ok: false, error: '多语言 name 必须包含 en' }
    }
    if (!files.has('data/index.html')) {
      return { ok: false, error: '缺少入口文件 data/index.html' }
    }

    // 先在临时目录解包并校验，全部通过后再替换目标目录
    const target = join(pluginsDir, manifest.pkg_name)
    const tmp = join(pluginsDir, `.tmp-${manifest.pkg_name}-${Date.now()}`)
    mkdirSync(tmp, { recursive: true })
    try {
      for (const [name, entry] of files) {
        const dest = resolve(tmp, name)
        if (!dest.startsWith(tmp + sep)) throw new Error(`非法路径：${name}`)
        mkdirSync(dirname(dest), { recursive: true })
        writeFileSync(dest, entry.getData())
      }
      rmSync(target, { recursive: true, force: true })
      renameSync(tmp, target)
    } finally {
      rmSync(tmp, { recursive: true, force: true })
    }

    const info = listPlugins().find((p) => p.pkg_name === manifest.pkg_name)
    return info
      ? { ok: true, info }
      : { ok: false, error: '安装完成但无法读取插件信息' }
  } catch (err) {
    return { ok: false, error: err instanceof Error ? err.message : String(err) }
  }
}

export function uninstallPlugin(pkgName: string): { ok: boolean; error?: string } {
  const dir = findPluginDir(pkgName)
  if (!dir) return { ok: false, error: '插件不存在' }
  try {
    const manifest = readManifest(dir)
    rmSync(dir, { recursive: true, force: true })
    if (manifest) delete enabledMap[manifest.pkg_name]
    saveEnabledMap()
    return { ok: true }
  } catch (err) {
    return { ok: false, error: err instanceof Error ? err.message : String(err) }
  }
}

export function setPluginEnabled(pkgName: string, enabled: boolean): void {
  const dir = findPluginDir(pkgName)
  if (!dir) return
  const manifest = readManifest(dir)
  if (!manifest) return
  enabledMap[manifest.pkg_name] = enabled
  saveEnabledMap()
}

/** 打开插件窗口；窗口加载 smplugin://<pkg_name>/index.html */
export function createPluginWindow(
  pkgName: string,
  preloadPath: string
): { ok: true; win: PluginWindow } | { ok: false; error: string } {
  const dir = findPluginDir(pkgName)
  if (!dir) return { ok: false, error: '插件不存在' }
  const manifest = readManifest(dir)
  if (!manifest) return { ok: false, error: '插件清单无效' }
  if (enabledMap[manifest.pkg_name] === false) return { ok: false, error: '插件已禁用' }
  if (!existsSync(join(dir, 'data', 'index.html'))) {
    return { ok: false, error: '插件缺少入口文件 data/index.html' }
  }

  const customs = sanitizeCustoms(manifest.customs)
  const win = new BrowserWindow({
    width: 1000,
    height: 700,
    autoHideMenuBar: true,
    ...customs,
    webPreferences: {
      ...(customs.webPreferences ?? {}),
      preload: preloadPath,
      contextIsolation: true,
      nodeIntegration: false,
      sandbox: false
    }
  }) as PluginWindow
  win.pluginPkgName = manifest.pkg_name
  win.loadURL(`smplugin://${encodeURIComponent(manifest.pkg_name)}/index.html`)
  return { ok: true, win }
}
