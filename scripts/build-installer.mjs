// 构建自定义控制台安装程序：
//   1) esbuild 把 installer/src/main.ts 打成单文件 CJS
//   2) 用本机 Node 的 SEA（Single Executable Application）生成 exe —— 无需联网下载
//   3) 压缩 dist/win-unpacked 为 app.zip
//   4) 把 zip + 尾部标记拼接到 exe 末尾，生成最终安装程序
// 用法：node scripts/build-installer.mjs（通常由 build:win 自动调用）
import { execFileSync } from 'node:child_process'
import { copyFileSync, existsSync, mkdirSync, readFileSync, rmSync, statSync, writeFileSync } from 'node:fs'
import { createRequire } from 'node:module'
import { dirname, join, resolve } from 'node:path'
import { fileURLToPath } from 'node:url'
import { build } from 'esbuild'
import AdmZip from 'adm-zip'

const require = createRequire(import.meta.url)
const root = resolve(dirname(fileURLToPath(import.meta.url)), '..')

const unpackedDir = join(root, 'dist', 'win-unpacked')
const outDir = join(root, 'out', 'installer')
const bundleFile = join(outDir, 'installer.cjs')
const seaBlob = join(outDir, 'sea-prep.blob')
const baseExe = join(outDir, 'installer-base.exe')
const finalExe = join(root, 'dist', 'starlight_points_manager-installer.exe')

const SEA_FUSE = 'NODE_SEA_FUSE_fce680ab2cc467b6e072b8b5df1996b2'
const FOOTER_MAGIC = 'STARLIGHTINST'
const FOOTER_VERSION = 1
const FOOTER_SIZE = FOOTER_MAGIC.length + 8 + 1

function log(msg) {
  console.log(`[build-installer] ${msg}`)
}

function fail(msg) {
  console.error(`[build-installer] ${msg}`)
  process.exit(1)
}

if (!existsSync(unpackedDir)) {
  fail(`找不到 ${unpackedDir}，请先执行 electron-builder --win`)
}

mkdirSync(outDir, { recursive: true })

// 1) esbuild bundle
log('打包 TypeScript ...')
await build({
  entryPoints: [join(root, 'installer', 'src', 'main.ts')],
  bundle: true,
  platform: 'node',
  format: 'cjs',
  target: 'node18',
  outfile: bundleFile,
  minify: true,
  legalComments: 'none',
  logLevel: 'warning'
})

// 2) 生成 SEA 准备 blob（使用本机 Node，无需下载 base binary）
log('生成 SEA blob ...')
writeFileSync(
  join(outDir, 'sea-config.json'),
  `${JSON.stringify(
    {
      main: 'installer.cjs',
      output: 'sea-prep.blob',
      disableExperimentalSEAWarning: true,
      useSnapshot: false,
      useCodeCache: false
    },
    null,
    2
  )}\n`
)
execFileSync(process.execPath, ['--experimental-sea-config', 'sea-config.json'], {
  cwd: outDir,
  stdio: 'inherit'
})

// 3) 用本机 node.exe 作为底座，注入 SEA blob
log('生成 exe（基于本机 Node，无需联网）...')
copyFileSync(process.execPath, baseExe)
const postjectBin = require.resolve('postject/dist/cli.js')
execFileSync(
  process.execPath,
  [postjectBin, baseExe, 'NODE_SEA_BLOB', seaBlob, '--sentinel-fuse', SEA_FUSE],
  { stdio: 'inherit' }
)

if (!existsSync(baseExe)) fail('未能生成 exe')

// 4) 压缩应用文件
log('压缩应用文件 ...')
const zip = new AdmZip()
zip.addLocalFolder(unpackedDir)
const zipBuffer = zip.toBuffer()

// 5) 拼接 exe + zip + footer
log('写入最终安装程序 ...')
const footer = Buffer.alloc(FOOTER_SIZE)
footer.write(FOOTER_MAGIC, 0, 'ascii')
footer.writeBigUInt64LE(BigInt(zipBuffer.length), FOOTER_MAGIC.length)
footer.writeUInt8(FOOTER_VERSION, FOOTER_MAGIC.length + 8)
writeFileSync(finalExe, Buffer.concat([readFileSync(baseExe), zipBuffer, footer]))

rmSync(baseExe, { force: true })
log(`完成：${finalExe} (${(statSync(finalExe).size / 1024 / 1024).toFixed(1)} MB)`)
