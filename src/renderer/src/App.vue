<template>
  <header-bar />
  <el-container>
    <el-header>
      <div class="flex-tab">
        <div style="max-width: min-content;">
          <el-button :text="true" :icon="leftCol ? Fold : Expand" @click="leftCol = !leftCol" v-if="WindowWidth>=1000"/>
          <el-button :text="true" :icon="Expand" @click="drawer.left=true" v-else/>
        </div>
        <div>
          <h1>{{ router.currentRoute.value.name }}</h1>
        </div>
        <div style="max-width: min-content;">
          <el-button :text="true" :icon="rightCol ? Expand : Fold" @click="rightCol = !rightCol" v-if="WindowWidth>=1000"/>
          <el-button :text="true" :icon="Fold" @click="drawer.right=true" v-else/>
        </div>
      </div>
    </el-header>
    <el-container>
      <el-drawer v-model="drawer.left" title="页面列表" direction="ltr" size="50%">
        <el-card class="no-bg-border-card" shadow="never">
          <div v-for="btns in leftbtns" :key="btns.path">
            <el-button style="text-align: center;width: 100%;" text
              :type="router.currentRoute.value.fullPath == btns.path ? 'primary' : ''"
              :bg="router.currentRoute.value.fullPath == btns.path" @click="go(btns.path)">{{ btns.name }}</el-button>
          </div>
        </el-card>
      </el-drawer>
      
      <el-drawer v-model="drawer.right" size="50%":title="showGroupRanking ? '小组排行榜' : '排行榜'">
        
        <el-scrollbar height="100%">
          <el-card class="no-bg-border-card" shadow="never">
            <el-card v-for="item in PHB" :key="item.key" shadow="hover" class="phb-item">
              <div class="flex-tab">
                <div>{{ item.name }}</div>
                <div>
                  <el-tag v-if="item.score >= 0" type="primary">{{ item.score }}</el-tag>
                  <el-tag v-else type="danger">{{ item.score }}</el-tag>
                </div>
              </div>
            </el-card>
          </el-card>
        </el-scrollbar>
      </el-drawer>

      <el-aside v-if="leftCol&&WindowWidth>=1000" class="float-card">
        <el-card class="no-bg-border-card" shadow="never">
          <template #header>
            <div class="card-header">
              <span>页面列表</span>
            </div>
          </template>
          <div v-for="btns in leftbtns" :key="btns.path">
            <el-button style="text-align: center;width: 100%;" text
              :type="router.currentRoute.value.fullPath == btns.path ? 'primary' : ''"
              :bg="router.currentRoute.value.fullPath == btns.path" @click="go(btns.path)">{{ btns.name }}</el-button>
          </div>
        </el-card>
      </el-aside>
      <el-main class="float-card" style="overflow: hidden;">
        <keep-alive>
          <router-view />
        </keep-alive>
      </el-main>
      <el-aside v-if="rightCol&&WindowWidth>=1000" class="float-card">

        <el-scrollbar height="100%">
          <el-card class="no-bg-border-card" shadow="never">
            <template #header>
              <div class="card-header">
                <span>{{ showGroupRanking ? '小组排行榜' : '排行榜' }}</span>
              </div>
            </template>
            <el-card v-for="item in PHB" :key="item.key" shadow="hover" class="phb-item">
              <div class="flex-tab">
                <div>{{ item.name }}</div>
                <div>
                  <el-tag v-if="item.score >= 0" type="primary">{{ item.score }}</el-tag>
                  <el-tag v-else type="danger">{{ item.score }}</el-tag>
                </div>
              </div>
            </el-card>
          </el-card>
        </el-scrollbar>
      </el-aside>
    </el-container>
  </el-container>
  <el-tooltip class="box-item" effect="dark" content="新窗口打开" placement="top">
    <el-button type="primary" icon="CopyDocument" :circle="true" style="position: fixed;bottom: 20px;right: 20px;"
      size="large" @click="handleInNewWindowBtn"></el-button>
  </el-tooltip>
</template>
<script lang="ts" setup>
import { computed, onMounted, reactive, ref } from 'vue';
import { useRouter } from 'vue-router';
import { Expand, Fold } from '@element-plus/icons-vue';
import { studentsInfo } from '@renderer/store/store'
import { useSettingsStore } from '@renderer/store/settingsStore'
import HeaderBar from './HeaderBar.vue'
const leftCol = ref(false)
const rightCol = ref(false)
const drawer=reactive({
  left: false,right:false
})
const WindowWidth = ref()
onMounted(()=>{
  window.addEventListener('resize',()=>{
    WindowWidth.value=window.innerWidth
  })
  WindowWidth.value=window.innerWidth
})
const leftbtns = ref([
  {
    'name': '主页',
    'path': '/'
  },
  {
    'name': '学生管理',
    'path': '/students'
  },
  {
    'name': '批量操作',
    'path': '/plPlus'
  },
  {
    'name': '小组模式',
    'path': '/groups'
  },
  {
    'name': '系统设置',
    'path': '/settings'
  },
  {
    'name': '随机点名',
    'path': '/random'
  },
  {
    'name': '任务清单',
    'path': '/tasks'
  },
  {
    'name': '积分记录',
    'path': '/record'
  },
  {
    'name': '插件管理',
    'path': '/plugins'
  }
])
const Data = studentsInfo()
const settings = useSettingsStore()
onMounted(() => {
  Data.load()
  settings.load()
})
const router = useRouter()

// 小组模式页面 + 开关开启时，右侧排行榜切换为「小组排行榜」
const showGroupRanking = computed(() =>
  router.currentRoute.value.path === '/groups' && settings.groupLeaderboard
)

const PHB = computed(() => {
  if (showGroupRanking.value) {
    // 按小组聚合总分，降序排行（未分组排最后）
    const map = new Map<string, { key: string; name: string; score: number }>()
    for (const s of Data.studentsScore) {
      const name = s.group || '未分组'
      const cur = map.get(name) ?? { key: name, name, score: 0 }
      cur.score += Number(s.score) || 0
      map.set(name, cur)
    }
    return [...map.values()].sort((a, b) =>
      a.name === '未分组' ? 1 : b.name === '未分组' ? -1 : b.score - a.score
    )
  }
  return [...Data.studentsScore]
    .sort((a, b) => b.score - a.score || a.id - b.id)
    .map((s) => ({ key: s.id, name: s.name, score: s.score }))
})
const go = (p: string) => {
  drawer.left=false
  drawer.right=false
  router.push(p)
}

const handleInNewWindowBtn = () => {
  router.go(-1);
  openInNewWindow(router.currentRoute.value.path)
}
// 供模板调用：把指定路由（默认当前页）在弹出的无 Layout 窗口打开
// 复用开关由设置项 settings.reuseWindow 决定
const openInNewWindow = (route?: string) => {
  const target = route ?? router.currentRoute.value.fullPath
  window.api.openWindow(target, settings.reuseWindow)
}
</script>
<style scoped>
.float-card {
  margin: 10px !important;
  border-radius: 10px !important;
  background-color: rgba(255, 255, 255, 0.2);
  backdrop-filter: blur(16px) !important;
}

.phb-item {
  --el-card-padding: 5px
}

.no-bg-border-card {
  background: none;
  border: none;
  --el-card-border-color: rgba(0, 0, 0, 0);
}

.no-bg-border-card .el-card__body .el-card {
  background: none;
  border: none;
}

</style>