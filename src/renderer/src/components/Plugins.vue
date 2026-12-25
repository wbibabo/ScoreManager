<template>
  <el-auto-resizer>
    <template #default="{ height }">
      <el-scrollbar :height="height" :always="true">
        <div class="plugin-page">
          <div class="plugin-toolbar">
            <el-button type="primary" icon="Upload" :loading="installing" @click="handleInstallFile">
              安装插件
            </el-button>
            <el-button icon="FolderOpened" @click="handleOpenFolder">打开插件目录</el-button>
            <el-button icon="Refresh" @click="loadPlugins">刷新</el-button>
            <span class="plugin-count">共 {{ plugins.length }} 个插件</span>
          </div>

          <div class="plugin-drop" :class="{ dragging }" @dragover.prevent="dragging = true"
            @dragleave.prevent="dragging = false" @drop.prevent="handleDrop">
            也可以把 .zip 插件包直接拖到这里安装（不支持加密压缩包）
          </div>

          <el-empty v-if="!plugins.length" description="还没有安装插件，点击「安装插件」或拖入 zip 包" />

          <div v-else class="plugin-list">
            <el-card v-for="p in plugins" :key="p.pkg_name" class="plugin-item" shadow="hover">
              <div class="plugin-row">
                <div class="plugin-main">
                  <div class="plugin-title-row">
                    <span class="plugin-name">{{ p.name }}</span>
                    <el-tag size="small" type="info" effect="plain">{{ p.pkg_name }}</el-tag>
                    <el-tag v-if="!p.enabled" size="small" type="warning" effect="plain">已禁用</el-tag>
                    <el-tag v-if="!p.hasEntry" size="small" type="danger" effect="plain">缺少入口</el-tag>
                  </div>
                  <div v-if="p.desc.length" class="plugin-desc">
                    <div v-for="(line, i) in p.desc" :key="i"
                      :class="line.trim().startsWith('>') ? 'plugin-desc-quote' : 'plugin-desc-line'">
                      {{ line.trim().startsWith('>') ? line.trim().slice(1).trim() : line }}
                    </div>
                  </div>
                </div>
                <div class="plugin-actions">
                  <el-switch :model-value="p.enabled" @change="(v: any) => handleToggle(p, !!v)" />
                  <el-button type="primary" size="small" icon="Open" :disabled="!p.enabled || !p.hasEntry"
                    @click="handleOpen(p)">打开</el-button>
                  <el-button size="small" :disabled="!p.readme" @click="showReadme = p">说明</el-button>
                  <el-popconfirm :title="`确定卸载「${p.name}」？`" confirm-button-text="卸载"
                    cancel-button-text="取消" @confirm="handleUninstall(p)">
                    <template #reference>
                      <el-button type="danger" size="small" icon="Delete">卸载</el-button>
                    </template>
                  </el-popconfirm>
                </div>
              </div>
            </el-card>
          </div>
        </div>
      </el-scrollbar>
    </template>
  </el-auto-resizer>

  <el-dialog v-model="readmeVisible" :title="showReadme ? `${showReadme.name} · 说明` : '说明'" width="640px">
    <pre class="plugin-readme">{{ showReadme?.readme }}</pre>
  </el-dialog>
</template>

<script lang="ts" setup>
import { computed, onMounted, ref } from 'vue'
import { ElMessage } from 'element-plus'

const plugins = ref<PluginInfo[]>([])
const installing = ref(false)
const dragging = ref(false)
const showReadme = ref<PluginInfo | null>(null)
const readmeVisible = computed({
  get: () => !!showReadme.value,
  set: (v: boolean) => { if (!v) showReadme.value = null }
})

const loadPlugins = async () => {
  plugins.value = await window.api.pluginList()
}

const handleOpenFolder = () => {
  window.api.pluginOpenFolder()
}

const handleInstallFile = async () => {
  installing.value = true
  try {
    const res = await window.api.pluginInstallFile()
    if (res.canceled) return
    if (res.ok) {
      ElMessage.success(`已安装「${res.info?.name ?? res.info?.pkg_name}」`)
      await loadPlugins()
    } else {
      ElMessage.error(`安装失败：${res.error ?? '未知错误'}`)
    }
  } finally {
    installing.value = false
  }
}

const handleDrop = async (e: DragEvent) => {
  dragging.value = false
  const file = e.dataTransfer?.files?.[0]
  if (!file) return
  if (!file.name.toLowerCase().endsWith('.zip')) {
    ElMessage.warning('请选择 .zip 插件包')
    return
  }
  installing.value = true
  try {
    const buffer = await file.arrayBuffer()
    const res = await window.api.pluginInstall(buffer)
    if (res.ok) {
      ElMessage.success(`已安装「${res.info?.name ?? res.info?.pkg_name}」`)
      await loadPlugins()
    } else {
      ElMessage.error(`安装失败：${res.error ?? '未知错误'}`)
    }
  } finally {
    installing.value = false
  }
}

const handleToggle = async (p: PluginInfo, enabled: boolean) => {
  plugins.value = await window.api.pluginSetEnabled(p.pkg_name, enabled)
}

const handleOpen = async (p: PluginInfo) => {
  const res = await window.api.pluginOpen(p.pkg_name)
  if (!res.ok) ElMessage.error(`打开失败：${res.error ?? '未知错误'}`)
}

const handleUninstall = async (p: PluginInfo) => {
  const res = await window.api.pluginUninstall(p.pkg_name)
  if (res.ok) {
    ElMessage.success(`已卸载「${p.name}」`)
    await loadPlugins()
  } else {
    ElMessage.error(`卸载失败：${res.error ?? '未知错误'}`)
  }
}

onMounted(loadPlugins)
</script>

<style scoped>
.plugin-page {
  padding: 16px 24px;
  height: 100%;
}

.plugin-toolbar {
  display: flex;
  align-items: center;
  gap: 10px;
  margin-bottom: 14px;
}

.plugin-count {
  margin-left: auto;
  font-size: 13px;
  color: var(--el-text-color-secondary);
}

.plugin-drop {
  border: 1px dashed var(--el-border-color);
  border-radius: 8px;
  padding: 12px 16px;
  font-size: 13px;
  color: var(--el-text-color-secondary);
  text-align: center;
  margin-bottom: 16px;
  transition: border-color 0.2s, background-color 0.2s;
}

.plugin-drop.dragging {
  border-color: var(--el-color-primary);
  background-color: var(--el-color-primary-light-9);
}

.plugin-list {
  display: flex;
  flex-direction: column;
  gap: 12px;
}

.plugin-item {
  --el-card-padding: 14px 18px;
}

.plugin-row {
  display: flex;
  align-items: flex-start;
  justify-content: space-between;
  gap: 18px;
}

.plugin-main {
  flex: 1;
  min-width: 0;
}

.plugin-title-row {
  display: flex;
  align-items: center;
  gap: 10px;
  flex-wrap: wrap;
}

.plugin-name {
  font-size: 16px;
  font-weight: 600;
}

.plugin-desc {
  margin-top: 8px;
  font-size: 13px;
  color: var(--el-text-color-secondary);
  line-height: 1.6;
}

.plugin-desc-quote {
  padding-left: 10px;
  border-left: 3px solid var(--el-color-primary-light-5);
  color: var(--el-text-color-regular);
}

.plugin-actions {
  display: flex;
  align-items: center;
  gap: 8px;
  flex-shrink: 0;
}

.plugin-readme {
  margin: 0;
  white-space: pre-wrap;
  word-break: break-word;
  font-family: inherit;
  font-size: 13px;
  line-height: 1.6;
}
</style>
