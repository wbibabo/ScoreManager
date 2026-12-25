// src/router/index.ts
import { createRouter, createWebHashHistory } from 'vue-router'
import Home from './Home.vue' // 确保存在该组件
import StudentManager from './StudentManager.vue'
import Piliang from './PiLiang.vue'
import GroupManager from './GroupManager.vue'
import Settings from './Settings.vue'
import Random from './Random.vue'
import Tasks from './Tasks.vue'
import Rocord from './Rocord.vue'
import Plugins from './Plugins.vue'

const routes= [
  {
    path: '/',
    name: '主页',
    component: Home
  },
  {
    path: '/students',
    name: '学生管理',
    component: StudentManager
  },
  {
    path: '/plPlus',
    name: '批量加分',
    component: Piliang
  },
  {
    path: '/groups',
    name: '小组模式',
    component: GroupManager
  },
  {
    path: '/settings',
    name: '系统设置',
    component: Settings
  },{
    path: '/random',
    name: '随机点名',
    component: Random
  },
  {
    path: '/tasks',
    name: '任务清单',
    component: Tasks
  },
  {
    path: '/record',
    name: '积分记录',
    component: Rocord
  },
  {
    path: '/plugins',
    name: '插件管理',
    component: Plugins
  }
]

const router = createRouter({
  history: createWebHashHistory(),
  routes
})

export default router
