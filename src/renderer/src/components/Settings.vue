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
                    <span class="setting-desc">清空全部学生积分</span>
                  </div>
                  <el-button type="danger" @click="handleOnClean('score')">清空</el-button>
                </div>
                <div class="setting-row">
                  <div class="setting-info">
                    <span class="setting-label">恢复出厂设置</span>
                  </div>
                  <el-button type="danger" @click="handleOnClean('all')">恢复</el-button>
                </div>
                <h3 style="margin-top: 24px;">数据备份</h3>
                <p class="settings-hint">备份学生数据到 backup 目录，自动备份会清理一周以前的文件。</p>
                <div class="setting-row column">
                  <div class="setting-info">
                    <span class="setting-label">自动备份间隔</span>
                    <span class="setting-desc">启动与运行期间按此间隔自动备份（小时）</span>
                  </div>
                  <el-select v-model="settings.backupInterval" style="width: 120px" @change="settings.save">
                    <el-option v-for="h in backupIntervalOptions" :key="h" :label="`${h} 小时`" :value="h" />
                  </el-select>
                </div>
                <div class="setting-row">
                  <div class="setting-info">
                    <span class="setting-label">手动备份</span>
                    <span class="setting-desc">立即备份一次当前学生数据</span>
                  </div>
                  <el-button type="primary" @click="handleBackupNow">备份</el-button>
                </div>
                <div class="setting-row column">
                  <div class="setting-info">
                    <span class="setting-label">恢复备份</span>
                    <span class="setting-desc">从备份恢复学生数据，完成后需手动重启应用</span>
                  </div>
                  <div style="display: flex; gap: 8px; width: 100%;">
                    <el-select v-model="selectedBackup" placeholder="选择备份文件" style="flex: 1;">
                      <el-option v-for="b in backups" :key="b.file" :label="formatBackupLabel(b)" :value="b.file" />
                    </el-select>
                    <el-button type="danger" :disabled="!selectedBackup" @click="handleRestoreBackup">恢复</el-button>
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
        <Teleport to="body">
          <el-dialog v-model="restartDialog" title="请重启应用" width="420px" :close-on-click-modal="false"
            :close-on-press-escape="false" :show-close="false" align-center>
            <span>数据已恢复，请手动关闭并重新打开应用后生效。</span>
            <template #footer>
              <div class="dialog-footer">
                <el-button type="primary" @click="handleQuitApp">退出应用</el-button>
              </div>
            </template>
          </el-dialog>
        </Teleport>
      </el-scrollbar>
    </template>
  </el-auto-resizer>
</template>

<script lang="ts" setup>
import { onMounted, reactive, ref } from 'vue'
import { useSettingsStore, BACKUP_INTERVAL_OPTIONS, type RemoveConfirm } from '@renderer/store/settingsStore'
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

// ===== 数据备份 =====
type BackupEntry = { file: string; time: number; auto: boolean }
const backupIntervalOptions = BACKUP_INTERVAL_OPTIONS
const backups = ref<BackupEntry[]>([])
const selectedBackup = ref('')
const restartDialog = ref(false)

const handleQuitApp = () => {
  ipcRenderer.send('quitApp')
}

const formatBackupLabel = (b: BackupEntry) => {
  const d = new Date(b.time)
  const p = (n: number) => String(n).padStart(2, '0')
  return `${d.getFullYear()}-${p(d.getMonth() + 1)}-${p(d.getDate())} ${p(d.getHours())}:${p(d.getMinutes())} ${b.auto ? '自动' : '手动'}`
}

const loadBackups = async () => {
  backups.value = await ipcRenderer.invoke('getBackups')
  // 选中项若已不存在则清空
  if (selectedBackup.value && !backups.value.some((b) => b.file === selectedBackup.value)) {
    selectedBackup.value = ''
  }
}

const handleBackupNow = async () => {
  const res = await ipcRenderer.invoke('backupNow')
  if (res.ok) {
    ElMessage.success('备份成功')
    loadBackups()
  } else {
    ElMessage.error(`备份失败：${res.error}`)
  }
}

const handleRestoreBackup = () => {
  ElMessageBox.confirm('恢复后当前学生数据将被覆盖，确定继续吗？', '警告', {
    confirmButtonText: '确定恢复',
    cancelButtonText: '取消',
    type: 'warning'
  }).then(async () => {
    const res = await ipcRenderer.invoke('restoreBackup', selectedBackup.value)
    if (res.ok) restartDialog.value = true
    else ElMessage.error(`恢复失败：${res.error}`)
  }).catch(() => { })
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
      }).then(() => {
        ipcRenderer.send('clean')
        ElMessage.success({
          message: '操作成功'
        })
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
        restartDialog.value = true
      })
    }
  }
}
onMounted(async () => {
  await settings.load()
  settings.applyZoom()
  loadBackups()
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
