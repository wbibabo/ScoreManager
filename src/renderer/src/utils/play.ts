import pkg from '../../../../package.json'

// 纯渲染进程实现：nodeIntegration 下用原生 require 拿 path/process，
// 不 import Node 模块（会被 Vite 打成浏览器空壳），也不碰主进程。
const path = (window as any).require('path')
const proc = (window as any).require('process')

// 应用名从 package.json 读取，不硬编码；rts 与数据库 sql.db 同在 dataDir 下
const rtPath = path.join(proc.env.APPDATA || '', pkg.name, 'data', 'rts')

export function play(id: string) {
  const file = path.join(rtPath, id).replace(/\\/g, '/')
  const audio = new Audio(`file:///${file}`)
  audio.play()
}
