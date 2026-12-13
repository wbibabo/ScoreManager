// 启动时读取选中的 scss 文件，编译后注入 <style>；背景图片由 selectedBackground 自动注入 body。
import { useSettingsStore } from './store/settingsStore'

// 应用背景图片：文件名 → 主进程转成 file:// URL → 注入 body（切换即时生效）
export async function applyBackground() {
  const settings = useSettingsStore()
  if (!settings.loaded) await settings.load()
  if (!settings.selectedBackground) {
    // 留空：移除内联样式，恢复 theme.css 里的默认背景
    document.body.style.removeProperty('background-image')
    return
  }
  const url = await window.api.getBackgroundImageUrl(settings.selectedBackground)
  if (url) document.body.style.backgroundImage = `url("${url}")`
}

export async function applyCustomStyle() {
  const settings = useSettingsStore()
  if (!settings.loaded) await settings.load()
  // 背景图独立于 scss，先应用，避免下面 scss 分支提前 return 时漏掉
  await applyBackground()
  const name = settings.selectedScss
  if (!name) return
  try {
    const raw = await window.api.readScssFile(name)
    if (!raw) return
    // sass 由 Vite 以异步 import 方式加载，避免打进首屏阻塞
    const sass = await import('sass')
    const css = sass.compileString(raw, { style: 'expanded' }).css
    let el = document.getElementById('custom-style') as HTMLStyleElement | null
    if (!el) {
      el = document.createElement('style')
      el.id = 'custom-style'
      document.head.appendChild(el)
    }
    el.textContent = css
  } catch (e) {
    console.error('[customStyle] 编译失败', e)
  }
}
