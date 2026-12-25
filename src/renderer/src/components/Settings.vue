<template>
  <el-auto-resizer>
    <template #default="{ height }">
      <el-scrollbar :height="height" :always="true">
        <div class="settings-page">
          <el-tabs tab-position="left" class="settings-tabs">
            <el-tab-pane label="布局">
              <div class="settings-content">
                <h3>布局大小</h3>
                <p class="settings-hint">调整整个界面的显示大小.</p>
                <div class="zoom-row">
                  <span class="zoom-label">界面缩放</span>
                  <el-slider v-model="settings.zoom" :min="0.5" :max="2.0" :step="0.05"
                    :format-tooltip="(v: number) => Math.round(v * 100) + '%'" @input="settings.applyZoom"
                    @change="settings.save" />
                  <span class="zoom-value">{{ Math.round(settings.zoom * 100) }}%</span>
                </div>
                <el-button size="small" @click="settings.resetZoom">恢复默认（100%）</el-button>
                <div class="setting-row" style="margin-top: 24px">
                  <div class="setting-info">
                    <span class="setting-label">复用新窗口</span>
                    <span class="setting-desc">开启时同一页面再次在新窗口打开只切换到已有窗口</span>
                  </div>
                  <el-switch v-model="settings.reuseWindow" @change="settings.save" />
                </div>
              </div>
            </el-tab-pane>

            <el-tab-pane label="小组">
              <div class="settings-content">
                <h3>小组页面</h3>
                <p class="settings-hint">这些设置作用于「小组模式」页面。</p>
                <div class="setting-row">
                  <div class="setting-info">
                    <span class="setting-label">使用小组排行榜</span>
                    <span class="setting-desc">开启后在「小组模式」页面里排行榜变为小组排行榜</span>
                  </div>
                  <el-switch v-model="settings.groupLeaderboard" @change="settings.save" />
                </div>
                <div class="setting-row column">
                  <div class="setting-info">
                    <span class="setting-label">人员移除确认</span>
                    <span class="setting-desc">将成员移出小组时的确认方式</span>
                  </div>
                  <el-segmented v-model="settings.removeConfirm" :options="confirmOptions" @change="settings.save" />
                </div>
              </div>
            </el-tab-pane>
            <el-tab-pane label="数据">
              <div class="settings-content">
                <h3>数据管理</h3>
                <div class="setting-row">
                  <div class="setting-info">
                    <span class="setting-label">清空积分</span>
                    <span class="setting-desc">清空全部学生积分，清空前会自动备份为 HTML 文件供预览</span>
                  </div>
                  <el-button type="danger" @click="handleOnClean('score')">清空</el-button>
                </div>
                <div class="setting-row">
                  <div class="setting-info">
                    <span class="setting-label">恢复出厂设置</span>
                  </div>
                  <el-button type="danger" @click="handleOnClean('all')">恢复</el-button>
                </div>
                <BackupSettings />
              </div>
            </el-tab-pane>

            <el-tab-pane label="个性化">
              <div class="settings-content">
                <h3>自定义样式</h3>
                <p class="settings-hint">选择数据目录 scss/ 下的样式文件，启动时编译注入，修改后需重启生效。</p>
                <div class="setting-row column">
                  <div class="setting-info">
                    <span class="setting-label">样式文件</span>
                    <span class="setting-desc">数据目录 data/scss/ 下的 .scss 文件</span>
                  </div>
                  <div style="display: flex; gap: 8px; margin-top: 12px;">
                    <el-select v-model="settings.selectedScss" placeholder="选择样式文件" style="flex: 1;" @change="settings.save">
                      <el-option v-for="f in scssFiles" :key="f" :label="f" :value="f" />
                    </el-select>
                    <el-button @click="handleOpenScssFolder">打开文件夹</el-button>
                    <el-button @click="handleDownloadTemplate">下载模板</el-button>
                  </div>
                </div>
                <div class="setting-row column">
                  <div class="setting-info">
                    <span class="setting-label">编辑样式</span>
                    <span class="setting-desc">直接编辑选中的文件，保存后需重启生效</span>
                  </div>
                  <el-input v-model="scssContent" type="textarea" :rows="10" style="margin-top: 12px;" />
                  <el-button size="small" style="margin-top: 8px;" @click="handleSaveScss">保存样式</el-button>
                </div>
                <h3 style="margin-top: 24px;">自定义背景图片</h3>
                <div class="setting-row column">
                  <div class="setting-info">
                    <span class="setting-label">背景图片</span>
                    <span class="setting-desc">data/bg-image/ 下的图片，选中即时生效（留空则无背景）</span>
                  </div>
                  <div style="display: flex; gap: 8px; margin-top: 12px;">
                    <el-select v-model="settings.selectedBackground" placeholder="不使用背景" clearable style="flex: 1;" @change="onBackgroundChange">
                      <el-option v-for="f in backgroundImages" :key="f" :label="f" :value="f" />
                    </el-select>
                    <el-button @click="handleOpenBgFolder">打开目录</el-button>
                  </div>
                </div>
              </div>
            </el-tab-pane>
          </el-tabs>
        </div>
        <el-dialog v-model="dangerDialog" :title="dangerDialogManifest.title" :fullscreen="true"
          style="background-color: red;">
          <span>{{ dangerDialogManifest.text }}</span>
          <template #footer>
            <div class="dialog-footer">
              <el-button @click="dangerDialog = false">取消</el-button>
              <el-button type="primary" @click="dangerDialog = false; dangerDialogThen()">确认</el-button>
            </div>
          </template>
        </el-dialog>
      </el-scrollbar>
    </template>
  </el-auto-resizer>
</template>

<script lang="ts" setup>
import { onMounted, reactive, ref, watch } from 'vue'
import { useSettingsStore, type RemoveConfirm } from '@renderer/store/settingsStore'
import BackupSettings from './BackupSettings.vue'
import { ElMessage, ElMessageBox } from 'element-plus'

// 和 FloatButton.html 一致：nodeIntegration + contextIsolation=false 下直接用原生 require，
// 不能写 import { ipcRenderer } from 'electron'，那会被 Vite 打包成浏览器空壳。
const { ipcRenderer } = (window as any).require('electron')
const dangerDialogManifest = reactive({
  title: '',
  text: ''
})
const dangerDialogThen = ref(() => { })
const dangerDialog = ref(false);
const settings = useSettingsStore()

// ===== 个性化 =====
const scssFiles = ref<string[]>([])
const scssContent = ref('')
const loadScssFiles = async () => {
  scssFiles.value = await window.api.getScssFiles()
  if (settings.selectedScss && !scssFiles.value.includes(settings.selectedScss)) {
    settings.selectedScss = scssFiles.value[0] ?? ''
  }
  if (settings.selectedScss) {
    scssContent.value = await window.api.readScssFile(settings.selectedScss)
  }
}
watch(() => settings.selectedScss, async (name) => {
  if (name) scssContent.value = await window.api.readScssFile(name)
})
const handleSaveScss = () => {
  window.api.writeScssFile(settings.selectedScss, scssContent.value)
  ElMessage.success('已保存，重启后生效')
}
const handleOpenScssFolder = () => {
  window.api.openScssFolder()
}
const handleDownloadTemplate = async () => {
  const ok = await window.api.downloadScssTemplate()
  if (ok) ElMessage.success('模板已下载')
}
const backgroundImages = ref<string[]>([])
const loadBackgroundImages = async () => {
  backgroundImages.value = await window.api.getBackgroundImages()
  if (settings.selectedBackground && !backgroundImages.value.includes(settings.selectedBackground)) {
    settings.selectedBackground = ''
    settings.save()
  }
}
const handleOpenBgFolder = () => {
  window.api.openBgFolder()
}
const onBackgroundChange = async () => {
  settings.save()
  const { applyBackground } = await import('@renderer/customStyle')
  await applyBackground()
}
const confirmOptions: { label: string; value: RemoveConfirm }[] = [
  { label: '全屏确认', value: 'fullscreen' },
  { label: '气泡确认', value: 'popconfirm' },
  { label: '不确认', value: 'none' }
]
const openDangerDialog = (text: string, title: string, fn: () => void) => {
  dangerDialogManifest.text = text
  dangerDialogManifest.title = title
  dangerDialogThen.value = fn
  dangerDialog.value = true
}
const handleOnClean = (type: string) => {
  switch (type) {
    case 'score': {
      ElMessageBox.confirm('你将要清空积分，此操作不可逆！', '警告', {
        confirmButtonText: '确定以及肯定',
        cancelButtonText: 'NOOOOOOOO!',
        type: 'warning'
      }).then(async () => {
        const res = await ipcRenderer.invoke('cleanWithHtmlBackup')
        if (res.canceled) return
        if (res.ok) {
          ElMessage.success(`操作成功，已自动备份：${res.file}`)
        } else {
          ElMessage.error(`清空失败：${res.error}`)
        }
      })
      break
    } case 'all': {
      openDangerDialog('你确定要删除所有设置吗？此操作不可逆！', '危险操作', () => {
        settings.zoom = 1
        settings.groupLeaderboard = true
        settings.removeConfirm = 'popconfirm'
        settings.reuseWindow = true
        settings.applyZoom()
        ipcRenderer.send('cleanall')
        ElMessageBox.alert('已恢复出厂设置，请手动关闭并重新打开应用后生效。', '请重启应用', {
          confirmButtonText: '知道了',
          type: 'warning'
        })
      })
    }
  }
}
onMounted(async () => {
  await settings.load()
  settings.applyZoom()
  loadScssFiles()
  loadBackgroundImages()
})
</script>

<style scoped>
.settings-page {
  height: 100%;
}

.settings-tabs {
  height: 100%;
}

.settings-content {
  padding: 8px 24px;
  max-width: 560px;
}

.settings-content h3 {
  margin: 0 0 8px;
}

.settings-hint {
  font-size: 13px;
  color: var(--el-text-color-secondary);
  margin: 0 0 24px;
}

.zoom-row {
  display: flex;
  align-items: center;
  gap: 16px;
  margin-bottom: 20px;
}

.zoom-label {
  white-space: nowrap;
  font-size: 14px;
}

.zoom-row :deep(.el-segmented) {
  flex: 1;
}

.zoom-value {
  width: 48px;
  text-align: right;
  font-variant-numeric: tabular-nums;
}

.setting-row {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 24px;
  margin-bottom: 24px;
}

.setting-row.column {
  display: block;
}

.setting-row.column :deep(.el-segmented) {
  margin-top: 12px;
}

.setting-info {
  display: flex;
  flex-direction: column;
  gap: 4px;
}

.setting-label {
  font-size: 14px;
}

.setting-desc {
  font-size: 12px;
  color: var(--el-text-color-secondary);
}
</style>
