<template>
  <div>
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
  </div>
</template>

<script lang="ts" setup>
import { onMounted, ref } from 'vue'
import { useSettingsStore, BACKUP_INTERVAL_OPTIONS } from '@renderer/store/settingsStore'
import { ElMessage, ElMessageBox } from 'element-plus'

const { ipcRenderer } = (window as any).require('electron')
const settings = useSettingsStore()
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
onMounted(loadBackups)
</script>

<style scoped>
.settings-hint {
  font-size: 13px;
  color: var(--el-text-color-secondary);
  margin: 0 0 24px;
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
.setting-info {
  display: flex;
  flex-direction: column;
  align-items: flex-start;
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
