import { execFileSync, spawn } from 'node:child_process'
import { closeSync, existsSync, fstatSync, mkdirSync, openSync, readSync, readdirSync } from 'node:fs'
import { homedir } from 'node:os'
import { join, parse } from 'node:path'
import AdmZip from 'adm-zip'

/** exe 尾部 overlay 的标识，与 scripts/build-installer.mjs 保持一致 */
export const FOOTER_MAGIC = 'STARLIGHTINST'
export const FOOTER_VERSION = 1
export const FOOTER_SIZE = FOOTER_MAGIC.length + 8 + 1

/** 将 Windows 控制台切到 UTF-8，保证边框字符与中文正常显示（失败不影响运行） */
export function setupConsole(): void {
  try {
    execFileSync('cmd.exe', ['/c', 'chcp', '65001'], { stdio: 'ignore', windowsHide: true })
  } catch {
    /* 非控制台环境忽略 */
  }
}

export function psQuote(value: string): string {
  return `'${value.replace(/'/g, "''")}'`
}

export function runPowerShell(script: string): string {
  return execFileSync('powershell.exe', ['-NoProfile', '-NonInteractive', '-Command', script], {
    encoding: 'utf8',
    windowsHide: true
  }).trim()
}

export function specialFolder(kind: 'Desktop' | 'Programs'): string {
  return runPowerShell(`[Environment]::GetFolderPath('${kind}')`)
}

export interface DirEntry {
  name: string
  path: string
}

/** 列出某个目录下的子目录（用于控制台内的目录浏览器） */
export function listDirectories(dir: string): DirEntry[] {
  try {
    return readdirSync(dir, { withFileTypes: true })
      .filter((entry) => entry.isDirectory())
      .map((entry) => ({ name: entry.name, path: join(dir, entry.name) }))
      .sort((a, b) => a.name.localeCompare(b.name, 'zh-CN'))
  } catch {
    return []
  }
}

/** 在指定目录下新建子文件夹，返回新目录完整路径；校验失败或创建失败时抛错 */
export function createDirectory(parent: string, name: string): string {
  const trimmed = name.trim()
  if (!trimmed) throw new Error('文件夹名称不能为空')
  if (/[\\/:*?"<>|]/.test(trimmed)) throw new Error('名称不能包含 \\ / : * ? " < > |')
  const target = join(parent, trimmed)
  if (existsSync(target)) throw new Error('同名文件夹已存在')
  mkdirSync(target)
  return target
}

/** Windows 下的磁盘根目录列表，其它平台返回根路径 */
export function listRoots(): DirEntry[] {
  if (process.platform !== 'win32') return [{ name: parse(process.cwd()).root, path: parse(process.cwd()).root }]
  const result: DirEntry[] = []
  for (let code = 'A'.charCodeAt(0); code <= 'Z'.charCodeAt(0); code++) {
    const letter = String.fromCharCode(code)
    const root = `${letter}:\\`
    if (existsSync(root)) result.push({ name: `${letter}:`, path: root })
  }
  return result
}

export function defaultInstallDir(appName: string): string {
  const local = process.env.LOCALAPPDATA || join(homedir(), 'AppData', 'Local')
  return join(local, 'Programs', appName)
}

/** 从安装程序 exe 自身的尾部读取内嵌的 app.zip */
export function readEmbeddedZip(): Buffer {
  const fd = openSync(process.execPath, 'r')
  try {
    const size = fstatSync(fd).size
    if (size <= FOOTER_SIZE) throw new Error('安装包不完整：缺少内嵌的应用数据')
    const footer = Buffer.alloc(FOOTER_SIZE)
    readSync(fd, footer, 0, FOOTER_SIZE, size - FOOTER_SIZE)
    if (footer.subarray(0, FOOTER_MAGIC.length).toString('ascii') !== FOOTER_MAGIC) {
      throw new Error('无法识别安装包格式，请使用完整的安装程序 exe')
    }
    const version = footer[FOOTER_MAGIC.length + 8]
    if (version !== FOOTER_VERSION) throw new Error(`不支持的安装包版本：${version}`)
    const zipLen = Number(footer.readBigUInt64LE(FOOTER_MAGIC.length))
    if (zipLen <= 0 || zipLen > size - FOOTER_SIZE) throw new Error('内嵌应用数据长度异常')
    const zipBuffer = Buffer.allocUnsafe(zipLen)
    readSync(fd, zipBuffer, 0, zipLen, size - FOOTER_SIZE - zipLen)
    return zipBuffer
  } finally {
    closeSync(fd)
  }
}

export interface InstallOptions {
  desktopShortcut: boolean
  startMenuShortcut: boolean
  launchAfterInstall: boolean
}

/** 解压应用文件到目标目录 */
export function installApplication(
  zipBuffer: Buffer,
  targetDir: string,
  onProgress: (percent: number, entryName: string) => void
): void {
  mkdirSync(targetDir, { recursive: true })
  const zip = new AdmZip(zipBuffer)
  const entries = zip.getEntries().filter((entry) => !entry.isDirectory)
  const total = entries.length || 1
  entries.forEach((entry, index) => {
    zip.extractEntryTo(entry, targetDir, true, true)
    onProgress(Math.round(((index + 1) / total) * 100), entry.entryName)
  })
}

export interface ShortcutResult {
  desktop?: string
  startMenu?: string
}

/** 创建桌面与开始菜单快捷方式 */
export function createShortcuts(targetDir: string, exeName: string, options: InstallOptions): ShortcutResult {
  const result: ShortcutResult = {}
  const exePath = join(targetDir, exeName)
  const icon = join(targetDir, 'resources', 'app.ico')

  const make = (lnkPath: string): void => {
    mkdirSync(join(lnkPath, '..'), { recursive: true })
    const lines = [
      '$ws = New-Object -ComObject WScript.Shell',
      `$sc = $ws.CreateShortcut(${psQuote(lnkPath)})`,
      `$sc.TargetPath = ${psQuote(exePath)}`,
      `$sc.WorkingDirectory = ${psQuote(targetDir)}`,
      existsSync(icon) ? `$sc.IconLocation = ${psQuote(icon)}` : '',
      '$sc.Save()'
    ].filter(Boolean)
    runPowerShell(lines.join('\n'))
  }

  if (options.desktopShortcut) {
    const lnk = join(specialFolder('Desktop'), '星光积分管理系统.lnk')
    make(lnk)
    result.desktop = lnk
  }
  if (options.startMenuShortcut) {
    const menuDir = join(specialFolder('Programs'), '星光积分管理系统')
    const lnk = join(menuDir, '星光积分管理系统.lnk')
    make(lnk)
    result.startMenu = lnk
  }
  return result
}

/** 启动已安装的应用 */
export function launchApp(exePath: string): void {
  const child = spawn(exePath, [], { detached: true, stdio: 'ignore' })
  child.on('error', () => {})
  child.unref()
}
