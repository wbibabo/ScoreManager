import { join } from 'node:path'
import {
  createDirectory,
  createShortcuts,
  defaultInstallDir,
  installApplication,
  launchApp,
  listDirectories,
  listRoots,
  readEmbeddedZip,
  setupConsole,
  type DirEntry,
  type InstallOptions
} from './core'
import { S, Term, type KeyEvent } from './term'

const APP_NAME = 'starlight_points_manager'
const EXE_NAME = `${APP_NAME}.exe`

let installDir = defaultInstallDir(APP_NAME)
const options: InstallOptions = {
  desktopShortcut: true,
  startMenuShortcut: true,
  launchAfterInstall: true
}

const term = new Term()
let focus = 0
let busy = false
let draft = ''
let newFolderDraft = ''

// 目录浏览器状态（空路径代表「此电脑」）
const THIS_PC = ''
let browsePath = THIS_PC
const browseStack: string[] = [] // 进入目录时压栈，返回时精确回退，不依赖 dirname
let browseEntries: DirEntry[] = []
let browseIndex = 0
let browseScroll = 0

type Page = 'welcome' | 'location' | 'edit' | 'browser' | 'newfolder' | 'options' | 'confirm' | 'installing' | 'done' | 'error'
let page: Page = 'welcome'
let errorMessage = ''
let browseMessage = ''

const BROWSE_ROWS = 10

/* ---------------- 通用绘制 ---------------- */

function chrome(title: string): void {
  term.frame()
  term.at(1, 2, `${S.bold}${S.cyan}星光积分管理系统${S.reset}  ${S.gray}·  ${title}${S.reset}`)
  term.at(24, 2, `${S.gray}↑↓/Tab 切换   Enter/鼠标点击 确认   空格 勾选   Esc 返回/退出${S.reset}`)
}

function buttonRow(
  row: number,
  startCol: number,
  gap: number,
  labels: string[],
  actions: Array<() => void>,
  focusBase = 0
): void {
  labels.forEach((label, i) => term.button(row, startCol + i * gap, label, i + focusBase === focus, actions[i]))
}

function centeredRow(
  labels: string[],
  gap: number,
  row: number,
  actions: Array<() => void>,
  focusBase = 0
): void {
  // 按按钮实际宽度排布，gap 是按钮之间的空隙，避免命中区重叠
  const widths = labels.map((label) => label.length + 4)
  const total = widths.reduce((sum, w) => sum + w, 0) + gap * (labels.length - 1)
  let col = Math.max(2, Math.floor((80 - total) / 2))
  labels.forEach((label, i) => {
    term.button(row, col, label, i + focusBase === focus, actions[i])
    col += widths[i] + gap
  })
}

/* ---------------- 目录浏览器逻辑 ---------------- */

function openBrowser(): void {
  browsePath = THIS_PC
  browseStack.length = 0
  browseIndex = 0
  browseScroll = 0
  browseMessage = ''
  refreshBrowse()
  go('browser')
}

function refreshBrowse(): void {
  browseEntries = browsePath === THIS_PC ? listRoots() : listDirectories(browsePath)
  if (browseIndex >= browseEntries.length) browseIndex = 0
  clampScroll()
}

function clampScroll(): void {
  if (browseIndex < browseScroll) browseScroll = browseIndex
  if (browseIndex >= browseScroll + BROWSE_ROWS) browseScroll = browseIndex - BROWSE_ROWS + 1
}

function enterDir(): void {
  const entry = browseEntries[browseIndex]
  if (!entry) return
  browseStack.push(browsePath)
  browsePath = entry.path
  browseIndex = 0
  browseScroll = 0
  refreshBrowse()
}

function parentDir(): void {
  const previous = browseStack.pop()
  if (previous === undefined) return
  browsePath = previous
  browseIndex = 0
  browseScroll = 0
  browseMessage = ''
  refreshBrowse()
}

function createFolder(): void {
  if (browsePath === THIS_PC) {
    browseMessage = `${S.yellow}请先进入一个磁盘再新建文件夹${S.reset}`
    draw()
    return
  }
  const name = newFolderDraft.trim()
  if (!name) {
    browseMessage = '请输入文件夹名称'
    draw()
    return
  }
  try {
    const path = createDirectory(browsePath, name)
    newFolderDraft = ''
    browseMessage = `${S.green}✓${S.reset} 已创建 ${name}`
    refreshBrowse()
    // 光标定位到新建的文件夹
    const index = browseEntries.findIndex((entry) => entry.path === path)
    if (index >= 0) { browseIndex = index; clampScroll() }
    go('browser')
  } catch (err) {
    browseMessage = `${S.red}${err instanceof Error ? err.message : String(err)}${S.reset}`
    draw()
  }
}

/* ---------------- 绘制 ---------------- */

function draw(): void {
  switch (page) {
    case 'welcome': {
      chrome('安装向导')
      term.box(3, 2, 76, 8, ' 欢迎 ')
      term.at(5, 5, '本向导将把 星光积分管理系统 安装到您的计算机。')
      term.at(7, 5, '支持键盘操作，也可以直接用鼠标点击按钮。')
      centeredRow(['开始安装', '退出'], 6, 14, [() => go('location'), () => finish()])
      break
    }
    case 'location': {
      chrome('选择安装目录')
      term.box(3, 2, 76, 12, ' 安装位置 ')
      term.at(6, 5, '请输入安装路径：')
      const display = installDir.length > 58 ? `…${installDir.slice(-57)}` : installDir
      term.at(8, 5, `${S.bgBlue}${S.white} ${display}${' '.repeat(Math.max(0, 58 - display.length))} ${S.reset}`)
      buttonRow(17, 5, 18, ['编辑路径', '浏览...', '下一步', '上一步'], [
        () => { draft = installDir; focus = 0; go('edit') },
        () => openBrowser(),
        () => go('options'),
        () => go('welcome')
      ])
      break
    }
    case 'edit': {
      chrome('编辑安装路径')
      term.box(3, 2, 76, 10, ' 路径 ')
      term.at(5, 5, '直接输入路径，完成后点击「保存」或「退出」：')
      const caret = focus === 0 ? `${S.cyan}▌${S.reset}` : ''
      term.at(7, 5, `${S.bgBlue}${S.white} ${draft}${caret}${' '.repeat(Math.max(0, 58 - draft.length - 1))} ${S.reset}`)
      centeredRow(['保存', '退出'], 6, 10, [
        () => { if (draft.trim()) installDir = draft.trim(); go('location') },
        () => go('location')
      ], 1)
      break
    }
    case 'browser': {
      chrome('浏览目录')
      term.box(2, 2, 76, 21, ' 选择文件夹 ')

      const shown = browsePath === THIS_PC ? '此电脑' : (browsePath.length > 62 ? `…${browsePath.slice(-61)}` : browsePath)
      term.at(4, 5, `当前：${S.cyan}${shown}${S.reset}`)
      term.at(5, 5, `${S.gray}↑↓ 选择   Enter/双击 进入   Esc 返回${S.reset}`)

      const visible = browseEntries.slice(browseScroll, browseScroll + BROWSE_ROWS)
      visible.forEach((entry, i) => {
        const index = browseScroll + i
        term.listItem(7 + i, 5, `${browsePath === THIS_PC ? '[盘]' : '[ ]'} ${entry.name}`, index === browseIndex, () => {
          browseIndex = index
          enterDir()
          draw()
        })
      })
      if (browseEntries.length === 0) term.at(7, 5, `${S.gray}（此目录为空）${S.reset}`)
      if (browseMessage) term.at(17, 5, browseMessage)

      centeredRow(['进入', '上级', '新建文件夹', '选此目录', '返回'], 3, 19, [
        () => { enterDir(); draw() },
        () => { parentDir(); draw() },
        () => { newFolderDraft = ''; browseMessage = ''; go('newfolder') },
        () => { if (browsePath !== THIS_PC) installDir = browsePath; go('location') },
        () => go('location')
      ], 1)
      break
    }
    case 'newfolder': {
      chrome('新建文件夹')
      term.box(3, 2, 76, 11, ' 创建 ')
      term.at(5, 5, `在 ${browsePath === THIS_PC ? '此电脑' : browsePath} 下新建文件夹`)
      term.at(7, 5, '请输入文件夹名称：')
      const caret = focus === 0 ? `${S.cyan}▌${S.reset}` : ''
      term.at(9, 5, `${S.bgBlue}${S.white} ${newFolderDraft}${caret}${' '.repeat(Math.max(0, 58 - newFolderDraft.length - 1))} ${S.reset}`)
      if (browseMessage) term.at(11, 5, browseMessage)
      centeredRow(['创建', '返回'], 6, 15, [
        () => createFolder(),
        () => { browseMessage = ''; go('browser') }
      ])
      break
    }
    case 'options': {
      chrome('安装选项')
      term.box(3, 2, 76, 11, ' 选项 ')
      const items: Array<{ key: keyof InstallOptions; text: string }> = [
        { key: 'desktopShortcut', text: '创建桌面快捷方式' },
        { key: 'startMenuShortcut', text: '创建开始菜单快捷方式' },
        { key: 'launchAfterInstall', text: '安装完成后启动应用' }
      ]
      items.forEach((item, i) =>
        term.checkbox(6 + i * 2, 6, item.text, options[item.key] as boolean, i === focus, () => {
          focus = i
          const key = item.key
          options[key] = !options[key]
          draw()
        })
      )
      centeredRow(['下一步', '上一步'], 6, 15, [() => go('confirm'), () => go('location')])
      break
    }
    case 'confirm': {
      chrome('确认安装')
      term.box(3, 2, 76, 12, ' 摘要 ')
      term.at(6, 5, `安装目录：${S.green}${installDir}${S.reset}`)
      term.at(8, 5, `桌面快捷方式：${options.desktopShortcut ? `${S.green}是` : `${S.gray}否`}${S.reset}`)
      term.at(9, 5, `开始菜单快捷方式：${options.startMenuShortcut ? `${S.green}是` : `${S.gray}否`}${S.reset}`)
      term.at(10, 5, `安装后启动：${options.launchAfterInstall ? `${S.green}是` : `${S.gray}否`}${S.reset}`)
      centeredRow(['开始安装', '上一步'], 6, 17, [() => startInstall(), () => go('options')])
      break
    }
    case 'installing': {
      chrome('正在安装')
      term.box(3, 2, 76, 15, ' 进度 ')
      term.progress(6, 5, 70, installProgress)
      installLog.forEach((line, i) => term.at(8 + i, 5, line))
      break
    }
    case 'done': {
      chrome('完成')
      term.box(3, 2, 76, 9, ' 完成 ')
      term.at(6, 5, `${S.bold}${S.green}星光积分管理系统已成功安装${S.reset}`)
      term.at(8, 5, `安装目录：${S.cyan}${installDir}${S.reset}`)
      centeredRow([options.launchAfterInstall ? '启动应用' : '完成', '退出'], 6, 15, [
        () => { if (options.launchAfterInstall) launchApp(join(installDir, EXE_NAME)); finish() },
        () => finish()
      ])
      break
    }
    case 'error': {
      chrome('错误')
      term.box(4, 6, 66, 10, ' 出错了 ')
      const lines = errorMessage.match(/.{1,58}/g) || [errorMessage]
      lines.slice(0, 5).forEach((line, i) => term.at(7 + i, 9, `${S.red}${line}${S.reset}`))
      term.button(12, 36, '返回', true, () => go('welcome'))
      break
    }
  }
}

let installProgress = 0
let installLog: string[] = []

function go(next: Page): void {
  page = next
  focus = 0
  draw()
}

/* ---------------- 安装流程 ---------------- */

function startInstall(): void {
  page = 'installing'
  busy = true
  installProgress = 0
  installLog = [`${S.cyan}读取应用数据...${S.reset}`]
  draw()

  setTimeout(() => {
    try {
      const zip = readEmbeddedZip()
      installLog[0] = `${S.green}✓${S.reset} 已读取应用数据 (${(zip.length / 1024 / 1024).toFixed(1)} MB)`
      installLog[1] = `${S.cyan}解压应用文件...${S.reset}`
      draw()

      installApplication(zip, installDir, (percent) => {
        installProgress = percent
        draw()
      })
      installProgress = 100
      installLog[1] = `${S.green}✓${S.reset} 应用文件已解压`

      installLog[2] = `${S.cyan}创建快捷方式...${S.reset}`
      draw()
      const shortcuts = createShortcuts(installDir, EXE_NAME, options)
      installLog[2] = shortcuts.desktop
        ? `${S.green}✓${S.reset} 已创建桌面快捷方式`
        : `${S.gray}-${S.reset} 桌面快捷方式（未选择）`
      installLog[3] = shortcuts.startMenu
        ? `${S.green}✓${S.reset} 已创建开始菜单快捷方式`
        : `${S.gray}-${S.reset} 开始菜单快捷方式（未选择）`
      installLog[4] = `${S.bold}${S.green}安装完成！${S.reset}`
      draw()

      busy = false
      setTimeout(() => go('done'), 500)
    } catch (err) {
      busy = false
      errorMessage = err instanceof Error ? err.message : String(err)
      go('error')
    }
  }, 40)
}

function finish(): void {
  term.stop()
  process.exit(0)
}

/* ---------------- 输入分发 ---------------- */

function optionKeys(): void {
  const keys: Array<keyof InstallOptions> = ['desktopShortcut', 'startMenuShortcut', 'launchAfterInstall']
  if (focus < keys.length) {
    const key = keys[focus]
    options[key] = !options[key]
    draw()
  }
}

term.onKey((event: KeyEvent) => {
  if (event.type === 'interrupt') return finish()
  if (busy) return

  if (event.type === 'mouse') {
    // SGR 1006 滚轮：64=上滚，65=下滚（按下时触发）
    if (event.down && (event.button === 64 || event.button === 65) && page === 'browser') {
      const step = event.button === 64 ? -1 : 1
      browseIndex = Math.max(0, Math.min(browseEntries.length - 1, browseIndex + step))
      clampScroll()
      draw()
      return
    }
    if (event.down) term.click(event.col, event.row)
    return
  }

  // 编辑路径页：输入到 draft，焦点在输入框时接收字符
  if (page === 'edit') {
    if (event.type === 'char' && focus === 0) { draft += event.value; draw(); return }
    if (event.type === 'backspace' && focus === 0) { draft = draft.slice(0, -1); draw(); return }
  }

  // 新建文件夹页：输入到 newFolderDraft
  if (page === 'newfolder') {
    if (event.type === 'char' && focus === 0) { newFolderDraft += event.value; draw(); return }
    if (event.type === 'backspace' && focus === 0) { newFolderDraft = newFolderDraft.slice(0, -1); draw(); return }
  }

  // 目录浏览器：上下选择、左右翻页滚动
  if (page === 'browser') {
    if (event.type === 'up') { browseIndex = Math.max(0, browseIndex - 1); clampScroll(); draw(); return }
    if (event.type === 'down') { browseIndex = Math.min(browseEntries.length - 1, browseIndex + 1); clampScroll(); draw(); return }
    if (event.type === 'right') { enterDir(); draw(); return }
    if (event.type === 'left') { parentDir(); draw(); return }
    if (event.type === 'enter' && focus === 0) { enterDir(); draw(); return }
  }

  if (page === 'options' && event.type === 'space') { optionKeys(); return }

  const counts: Partial<Record<Page, number>> = {
    welcome: 2, location: 4, edit: 3, browser: 6, newfolder: 3, options: 5, confirm: 2, done: 2, error: 1
  }
  const count = counts[page]
  if (!count) return

  if (event.type === 'up') {
    focus = (focus - 1 + count) % count
    draw()
  } else if (event.type === 'down' || event.type === 'tab') {
    focus = (focus + 1) % count
    draw()
  } else if (event.type === 'enter' || event.type === 'space') {
    focusAction()
  } else if (event.type === 'esc') {
    if (page === 'welcome') finish()
    else if (page === 'edit' || page === 'location') go('location')
    else if (page === 'browser') go('location')
    else if (page === 'newfolder') { browseMessage = ''; go('browser') }
    else if (page === 'options' || page === 'confirm') go('location')
    else if (page === 'error') go('welcome')
  }
})

function focusAction(): void {
  switch (page) {
    case 'welcome':
      focus === 0 ? go('location') : finish()
      break
    case 'location':
      if (focus === 0) { draft = installDir; focus = 0; go('edit') }
      else if (focus === 1) openBrowser()
      else if (focus === 2) go('options')
      else go('welcome')
      break
    case 'edit':
      if (focus === 0) { focus = 1; draw() }
      else if (focus === 1) { if (draft.trim()) installDir = draft.trim(); go('location') }
      else go('location')
      break
    case 'browser':
      if (focus === 1) { enterDir(); draw() }
      else if (focus === 2) { parentDir(); draw() }
      else if (focus === 3) { newFolderDraft = ''; browseMessage = ''; go('newfolder') }
      else if (focus === 4) { if (browsePath !== THIS_PC) installDir = browsePath; go('location') }
      else if (focus === 5) go('location')
      else { enterDir(); draw() }
      break
    case 'newfolder':
      if (focus === 0) { focus = 1; draw() }
      else if (focus === 1) createFolder()
      else { browseMessage = ''; go('browser') }
      break
    case 'options':
      focus === 3 ? go('confirm') : focus === 4 ? go('location') : optionKeys()
      break
    case 'confirm':
      focus === 0 ? startInstall() : go('options')
      break
    case 'done':
      if (focus === 0) { if (options.launchAfterInstall) launchApp(join(installDir, EXE_NAME)); finish() }
      else finish()
      break
    case 'error':
      go('welcome')
      break
  }
}

setupConsole()
term.center(80, 26)
term.start()
draw()
