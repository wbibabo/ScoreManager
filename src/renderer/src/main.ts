import './assets/main.css'
import './assets/app.css'
import { createApp } from 'vue'
import App from './App.vue'
import ElementPlus from 'element-plus'
import 'element-plus/dist/index.css'
import * as ElementPlusIconsVue from '@element-plus/icons-vue'
import { createPinia } from 'pinia'
import { createPersistedState } from 'pinia-plugin-persistedstate'
import router from './components/routes'
import { useSettingsStore } from './store/settingsStore'
import zhCn from 'element-plus/es/locale/lang/zh-cn'
import './theme.css'
const piana = createPinia()
piana.use(createPersistedState())
const app = createApp(App)
app.use(piana)
app.use(ElementPlus, {
  locale: zhCn 
})
app.use(router)
for (const [key, component] of Object.entries(ElementPlusIconsVue)) {
  app.component(key, component)
}
app.mount('#app')

// 启动时读取设置并恢复界面缩放（统一走 settingsStore）
const settings = useSettingsStore(piana)
settings.load().then(() => settings.applyZoom())
// 启动时编译并注入自定义样式（只编译一次）
import('./customStyle').then((m) => m.applyCustomStyle())