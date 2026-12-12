// 把项目根 rts/ 压缩成 resources/rts.zip
// 用法：npm run packRTS
const AdmZip = require('adm-zip')
const { resolve, join } = require('path')
const { existsSync, mkdirSync } = require('fs')

const root = resolve(__dirname, '..')
const srcDir = join(root, 'rts')
const outFile = join(root, 'resources', 'rts.zip')

if (!existsSync(srcDir)) {
  console.error('[packRTS] 找不到源目录:', srcDir)
  process.exit(1)
}

mkdirSync(join(root, 'resources'), { recursive: true })
const zip = new AdmZip()
zip.addLocalFolder(srcDir)
zip.writeZip(outFile)
console.log('[packRTS] 已生成:', outFile)
