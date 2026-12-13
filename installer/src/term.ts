import { StringDecoder } from 'node:string_decoder'

export type KeyEvent =
  | { type: 'up' }
  | { type: 'down' }
  | { type: 'left' }
  | { type: 'right' }
  | { type: 'enter' }
  | { type: 'tab' }
  | { type: 'space' }
  | { type: 'esc' }
  | { type: 'backspace' }
  | { type: 'char'; value: string }
  | { type: 'mouse'; col: number; row: number; down: boolean; button: number }
  | { type: 'interrupt' }

interface HitBox {
  row: number
  col1: number
  col2: number
  onClick: () => void
}

export const S = {
  reset: '\x1b[0m',
  bold: '\x1b[1m',
  dim: '\x1b[2m',
  cyan: '\x1b[36m',
  blue: '\x1b[34m',
  green: '\x1b[32m',
  yellow: '\x1b[33m',
  red: '\x1b[31m',
  gray: '\x1b[90m',
  white: '\x1b[97m',
  bgBlue: '\x1b[44m',
  bgGreen: '\x1b[42m',
  bgRed: '\x1b[41m'
}

export class Term {
  private decoder = new StringDecoder('utf8')
  private buffer = ''
  private listeners: Array<(event: KeyEvent) => void> = []
  private hits: HitBox[] = []
  private started = false
  private originRow = 0
  private originCol = 0

  /** 根据终端尺寸设置内容区偏移，使界面居中 */
  center(width: number, height: number): void {
    const cols = process.stdout.columns || 80
    const rows = process.stdout.rows || 24
    this.originCol = Math.max(0, Math.floor((cols - width) / 2))
    this.originRow = Math.max(0, Math.floor((rows - height) / 2))
  }

  start(): void {
    if (this.started) return
    this.started = true
    if (process.stdin.isTTY) process.stdin.setRawMode(true)
    process.stdin.resume()
    // 1002h 按钮事件追踪（含滚轮）+ 1006h SGR 扩展坐标
    this.write('\x1b[?1049h\x1b[?25l\x1b[?1002h\x1b[?1006h\x1b[2J\x1b[H')
    process.stdin.on('data', this.onData)
  }

  stop(): void {
    if (!this.started) return
    this.started = false
    this.write('\x1b[?1006l\x1b[?1002l\x1b[?25h\x1b[?1049l')
    process.stdin.removeListener('data', this.onData)
    if (process.stdin.isTTY) process.stdin.setRawMode(false)
    process.stdin.pause()
  }

  onKey(listener: (event: KeyEvent) => void): void {
    this.listeners.push(listener)
  }

  private write(text: string): void {
    process.stdout.write(text)
  }

  private emit(event: KeyEvent): void {
    for (const listener of this.listeners) listener(event)
  }

  private onData = (chunk: Buffer): void => {
    this.buffer += this.decoder.write(chunk)
    this.parse()
  }

  private parse(): void {
    while (this.buffer.length > 0) {
      // SGR 鼠标事件: ESC [ < btn ; col ; row M / m
      if (this.buffer.startsWith('\x1b[<')) {
        const end = this.buffer.search(/[Mm]/)
        if (end < 0) return
        const params = this.buffer.slice(3, end).split(';').map(Number)
        const down = this.buffer[end] === 'M'
        this.buffer = this.buffer.slice(end + 1)
        if (params.length >= 3) this.emit({ type: 'mouse', col: params[1], row: params[2], down, button: params[0] })
        continue
      }
      // 方向键 / Shift-Tab
      if (this.buffer.startsWith('\x1b[')) {
        if (this.buffer.length < 3) return
        const code = this.buffer[2]
        this.buffer = this.buffer.slice(3)
        if (code === 'A') this.emit({ type: 'up' })
        else if (code === 'B') this.emit({ type: 'down' })
        else if (code === 'C') this.emit({ type: 'right' })
        else if (code === 'D') this.emit({ type: 'left' })
        else if (code === 'Z') this.emit({ type: 'tab' })
        continue
      }
      // 单独的 Esc
      if (this.buffer.startsWith('\x1b')) {
        if (this.buffer.length === 1) return
        this.buffer = this.buffer.slice(1)
        this.emit({ type: 'esc' })
        continue
      }
      const ch = this.buffer[0]
      this.buffer = this.buffer.slice(1)
      if (ch === '\r' || ch === '\n') this.emit({ type: 'enter' })
      else if (ch === '\t') this.emit({ type: 'tab' })
      else if (ch === ' ') this.emit({ type: 'space' })
      else if (ch === '\x7f' || ch === '\x08') this.emit({ type: 'backspace' })
      else if (ch === '\x03') this.emit({ type: 'interrupt' })
      else if (ch >= ' ' && ch !== '\x1b') this.emit({ type: 'char', value: ch })
    }
  }

  /** 清空并准备绘制新的一帧 */
  frame(): void {
    this.hits = []
    this.write('\x1b[2J\x1b[H')
  }

  at(row: number, col: number, text: string): void {
    this.write(`\x1b[${row + this.originRow};${col + this.originCol}H${text}${S.reset}`)
  }

  box(row: number, col: number, width: number, height: number, title?: string): void {
    const h = '─'.repeat(Math.max(0, width - 2))
    const top = title ? `┌${title}${h.slice(0, Math.max(0, width - 2 - title.length))}┐` : `┌${h}┐`
    this.at(row, col, top)
    for (let i = 1; i < height - 1; i++) this.at(row + i, col, `│${' '.repeat(width - 2)}│`)
    this.at(row + height - 1, col, `└${'─'.repeat(Math.max(0, width - 2))}┘`)
  }

  button(row: number, col: number, label: string, selected: boolean, onClick: () => void): void {
    const width = label.length + 4
    const style = selected ? `${S.bgGreen}${S.bold}${S.white}` : `${S.bgBlue}${S.white}`
    this.at(row, col, `${style} ${label} ${S.reset}`)
    this.hits.push({ row, col1: col, col2: col + width - 1, onClick })
  }

  checkbox(row: number, col: number, label: string, checked: boolean, selected: boolean, onClick?: () => void): void {
    const mark = checked ? `${S.green}[✓]` : `${S.gray}[ ]`
    const focus = selected ? `${S.yellow}` : ''
    this.at(row, col, `${focus}${mark} ${label}${S.reset}`)
    if (onClick) this.hits.push({ row, col1: col, col2: col + label.length + 4, onClick })
  }

  listItem(row: number, col: number, text: string, selected: boolean, onClick: () => void): void {
    const style = selected ? `${S.bgBlue}${S.white}` : S.gray
    this.at(row, col, `${style} ${text}${' '.repeat(Math.max(0, 66 - text.length))} ${S.reset}`)
    this.hits.push({ row, col1: col, col2: col + 68, onClick })
  }

  progress(row: number, col: number, width: number, percent: number): void {
    const filled = Math.round((percent / 100) * (width - 2))
    const bar = `${S.green}${'█'.repeat(filled)}${S.gray}${'░'.repeat(Math.max(0, width - 2 - filled))}${S.reset}`
    this.at(row, col, `│${bar}│ ${percent}%`)
  }

  click(col: number, row: number): boolean {
    const localCol = col - this.originCol
    const localRow = row - this.originRow
    for (const hit of this.hits) {
      if (hit.row === localRow && localCol >= hit.col1 && localCol <= hit.col2) {
        hit.onClick()
        return true
      }
    }
    return false
  }
}
