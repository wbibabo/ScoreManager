import './assets/main.css'
import './assets/app.css'
import './theme.css'
import 'element-plus/dist/index.css'
import { createApp, type Component } from 'vue'
import ElementPlus from 'element-plus'
import * as ElementPlusIconsVue from '@element-plus/icons-vue'
import { createPinia, setActivePinia } from 'pinia'
import { createPersistedState } from 'pinia-plugin-persistedstate'
import zhCn from 'element-plus/es/locale/lang/zh-cn'

import Home from './components/Home.vue'
import StudentManager from './components/StudentManager.vue'
import Piliang from './components/PiLiang.vue'
import GroupManager from './components/GroupManager.vue'
import Settings from './components/Settings.vue'
import Random from './components/Random.vue'
import Tasks from './components/Tasks.vue'
import Rocord from './components/Rocord.vue'
import BackupSettings from './components/BackupSettings.vue'
import Plugins from './components/Plugins.vue'
import { useSettingsStore } from './store/settingsStore'

// 不含 Layout：按 hash 直接挂载单个组件
const routes: Record<string, Component> = {
  '#/': Home,
  '#/students': StudentManager,
  '#/plPlus': Piliang,
  '#/groups': GroupManager,
  '#/settings': Settings,
  '#/random': Random,
  '#/tasks': Tasks,
  '#/record': Rocord,
  '#/backup': BackupSettings,
  '#/plugins': Plugins
}
const Comp = routes[location.hash] ?? Home
const pinia = createPinia()
pinia.use(createPersistedState())
setActivePinia(pinia)
const app = createApp(Comp)
app.use(pinia)
app.use(ElementPlus, { locale: zhCn })
for (const [key, component] of Object.entries(ElementPlusIconsVue)) {
  app.component(key, component)
}
app.mount('#app')

// 恢复界面缩放，与主窗口保持一致
const settings = useSettingsStore(pinia)
settings.load().then(() => settings.applyZoom())
import('./customStyle').then((m) => m.applyCustomStyle())
