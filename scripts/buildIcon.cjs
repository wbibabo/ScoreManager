// 把 resources/icon.svg 转成应用图标：PNG / ICO / ICNS
// 用法：node scripts/buildIcon.cjs
const sharp = require('sharp')
const { resolve, join } = require('path')
const { writeFileSync } = require('fs')

const root = resolve(__dirname, '..')
const svgPath = join(root, 'resources', 'icon.svg')

// 生成指定尺寸的 PNG buffer
const png = (size) => sharp(svgPath).resize(size, size).png().toBuffer()

// ICO = 头部 + 若干 PNG 条目（Vista+ 支持 PNG 压缩）
function makeIco(images) {
  const count = images.length
  const header = Buffer.alloc(6 + 16 * count)
  header.writeUInt16LE(0, 0)
  header.writeUInt16LE(1, 2)
  header.writeUInt16LE(count, 4)
  let offset = header.length
  images.forEach(({ size, data }, i) => {
    const p = 6 + 16 * i
    header.writeUInt8(size >= 256 ? 0 : size, p)
    header.writeUInt8(size >= 256 ? 0 : size, p + 1)
    header.writeUInt8(0, p + 2)
    header.writeUInt8(0, p + 3)
    header.writeUInt16LE(1, p + 4)
    header.writeUInt16LE(32, p + 6)
    header.writeUInt32LE(data.length, p + 8)
    header.writeUInt32LE(offset, p + 12)
    offset += data.length
  })
  return Buffer.concat([header, ...images.map((x) => x.data)])
}

// ICNS = 'icns' + 总长度 + 若干 (类型 + 长度 + PNG) 条目
function makeIcns(entries) {
  const body = Buffer.concat(
    entries.map(({ type, data }) => {
      const head = Buffer.alloc(8)
      head.write(type, 0, 4, 'ascii')
      head.writeUInt32BE(data.length + 8, 4)
      return Buffer.concat([head, data])
    })
  )
  const head = Buffer.alloc(8)
  head.write('icns', 0, 4, 'ascii')
  head.writeUInt32BE(body.length + 8, 4)
  return Buffer.concat([head, body])
}

async function main() {
  const sizes = [16, 32, 48, 64, 128, 256, 512]
  const buffers = {}
  for (const s of sizes) buffers[s] = await png(s)

  const icoImages = []
  for (const s of [16, 32, 48, 64, 128, 256]) {
    icoImages.push({ size: s, data: buffers[s] })
  }
  const icnsEntries = [
    { type: 'ic07', data: buffers[128] },
    { type: 'ic08', data: buffers[256] },
    { type: 'ic09', data: buffers[512] }
  ]

  writeFileSync(join(root, 'build', 'icon.ico'), makeIco(icoImages))
  writeFileSync(join(root, 'build', 'icon.icns'), makeIcns(icnsEntries))
  writeFileSync(join(root, 'build', 'icon.png'), buffers[512])
  writeFileSync(join(root, 'resources', 'icon.png'), buffers[256])

  console.log('[buildIcon] 已生成 build/icon.ico, build/icon.icns, build/icon.png, resources/icon.png')
}

main().catch((e) => {
  console.error('[buildIcon] 失败:', e)
  process.exit(1)
})
