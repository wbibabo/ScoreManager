<template>
  <div class="group-manager">
    <div class="toolbar">
      <el-button type="primary" @click="openCreate">
        <el-icon class="btn-icon"><Plus /></el-icon>
        <span>新建小组</span>
      </el-button>
      <span class="toolbar-tip">共 {{ grouped.length }} 个组 · {{ Data.studentsScore.length }} 名学生</span>
    </div>

    <el-empty v-if="Data.studentsScore.length === 0" description="无学生" />
    <el-scrollbar v-else height="100%">
      <div class="card-panel">
        <el-card v-for="g in grouped" :key="g.name" shadow="hover" class="group-card">
          <template #header>
            <div class="flex-tab">
              <span class="group-name">
                {{ g.name }}
                <el-tag type="info" effect="plain" size="small">{{ g.members.length }} 人</el-tag>
              </span>
              <el-button-group v-if="g.name !== UNASSIGNED">
                <el-button size="small" text :icon="EditPen" @click="openRename(g.name)" />
                <el-button size="small" text :icon="Delete" @click="handleDelete(g.name)" />
              </el-button-group>
            </div>
          </template>
          <div class="group-stats">
            <span>总分 <b>{{ g.total }}</b></span>
            <span>平均 <b>{{ g.avg }}</b></span>
          </div>
          <el-divider />
          <div v-for="s in g.members" :key="s.id" class="group-member">
            <span class="member-name">{{ s.name }}</span>
            <el-tag v-if="s.score >= 0" type="primary" effect="plain" size="small">{{ s.score }}</el-tag>
            <el-tag v-else type="danger" effect="plain" size="small">{{ s.score }}</el-tag>

            <!-- 未分组：显示分配小组的下拉框 -->
            <el-select
              v-if="g.name === UNASSIGNED"
              model-value=""
              placeholder="选择小组"
              size="small"
              class="member-group"
              filterable
              clearable
              @change="(val: string) => moveStudent(s.id, val)"
            >
              <el-option v-for="name in moveOptions(g.name)" :key="name" :label="name" :value="name" />
            </el-select>

            <!-- 已分组：加减分按钮组 + 圆形移出按钮 -->
            <div v-else class="member-actions">
              <el-button-group>
                <el-button type="success" plain size="small" icon="Plus" @click="adjust(s, 1)" />
                <el-button type="danger" plain size="small" icon="Minus" @click="adjust(s, -1)" />
              </el-button-group>
              <el-popconfirm
                v-if="settings.removeConfirm === 'popconfirm'"
                :title="`确定将 ${s.name} 移出小组吗？`"
                confirm-button-text="移出"
                cancel-button-text="取消"
                confirm-button-type="danger"
                width="200"
                @confirm="removeFromGroup(s)"
              >
                <template #reference>
                  <el-button circle type="danger" :icon="Close" size="small" />
                </template>
              </el-popconfirm>
              <el-button
                v-else
                circle
                type="danger"
                :icon="Close"
                size="small"
                @click="removeFromGroup(s)"
              />
            </div>
          </div>
        </el-card>
      </div>
    </el-scrollbar>

    <!-- 新建 / 重命名 小组 -->
    <el-dialog
      v-model="groupDialog"
      :title="editingGroup ? '重命名小组' : '新建小组'"
      width="400px"
      transition="dialog-scale"
      :close-on-click-modal="false"
    >
      <el-form ref="formRef" :model="form" :rules="rules" label-width="80px">
        <el-form-item :label="editingGroup ? '新组名' : '组名'" prop="name">
          <el-input v-model="form.name" placeholder="请输入组名" @keyup.enter="submitGroup" />
        </el-form-item>
      </el-form>
      <template #footer>
        <el-button @click="groupDialog = false">取消</el-button>
        <el-button type="primary" @click="submitGroup">确定</el-button>
      </template>
    </el-dialog>
  </div>
</template>

<script lang="ts" setup>
import { computed, onMounted, reactive, ref } from 'vue'
import { ElMessage, ElMessageBox, type FormInstance, type FormRules } from 'element-plus'
import { Plus, EditPen, Delete, Close } from '@element-plus/icons-vue'
import { studentsInfo } from '@renderer/store/store'
import { useSettingsStore } from '@renderer/store/settingsStore'

const UNASSIGNED = '未分组'
const Data = studentsInfo()
const settings = useSettingsStore()

const grouped = computed(() => {
  const map = new Map<string, any[]>()
  for (const s of Data.studentsScore) {
    const key = s.group || UNASSIGNED
    if (!map.has(key)) map.set(key, [])
    map.get(key)!.push(s)
  }
  const realGroups = [...map.entries()]
    .map(([name, members]) => {
      const sorted = [...members].sort((a, b) => b.score - a.score || a.id - b.id)
      const total = sorted.reduce((sum, s) => sum + (Number(s.score) || 0), 0)
      return {
        name,
        members: sorted,
        total,
        avg: sorted.length ? Math.round((total / sorted.length) * 10) / 10 : 0
      }
    })
    .sort((a, b) => b.total - a.total)

  // 空组（本地记录但暂无学生）也显示出来，方便管理
  const shown = new Set(realGroups.map((g) => g.name))
  for (const name of Data.groups) {
    if (!shown.has(name)) {
      realGroups.push({ name, members: [], total: 0, avg: 0 })
    }
  }
  realGroups.sort((a, b) => (a.name === UNASSIGNED ? 1 : b.name === UNASSIGNED ? -1 : b.total - a.total))
  return realGroups
})

// 学生所在下拉的可选项：除当前组外的所有组，未分组排最后
function moveOptions(current: string): string[] {
  const others = Data.groups.filter((g) => g !== current)
  return [...others, UNASSIGNED]
}

async function moveStudent(id: number, val: string) {
  const name = val === UNASSIGNED ? '' : val
  await Data.setGroup(id, name)
  ElMessage.success(name ? `已移入「${name}」` : '已移出小组')
}

// 已分组学生的加减分（走 JSON 加减分记录，支持合并）
async function adjust(student: any, delta: number) {
  if (delta > 0) await Data.addScoreById(student.id, delta)
  else if (delta < 0) await Data.removeScoreById(student.id, -delta)
}

// 圆形按钮：移出小组（确认方式由设置决定）
async function removeFromGroup(student: any) {
  // 气泡确认由 el-popconfirm 的 @confirm 触发，这里不再二次弹窗
  if (settings.removeConfirm === 'fullscreen') {
    try {
      await ElMessageBox.confirm(
        `确定将 ${student.name} 移出小组吗？`,
        '移出小组',
        { confirmButtonText: '移出', cancelButtonText: '取消', type: 'warning' }
      )
    } catch {
      return
    }
  }
  await Data.setGroup(student.id, '')
  ElMessage.success(`已将 ${student.name} 移出小组`)
}

// —— 新建 / 重命名 ——
const groupDialog = ref(false)
const editingGroup = ref<string | null>(null)
const formRef = ref<FormInstance>()
const form = reactive({ name: '' })
const rules: FormRules = {
  name: [{ required: true, message: '请输入组名', trigger: 'blur' }]
}

function openCreate() {
  editingGroup.value = null
  form.name = ''
  groupDialog.value = true
}
function openRename(name: string) {
  editingGroup.value = name
  form.name = name
  groupDialog.value = true
}
async function submitGroup() {
  if (!formRef.value) return
  try {
    await formRef.value.validate()
  } catch {
    return
  }
  const name = form.name.trim()
  if (editingGroup.value) {
    await Data.renameGroup(editingGroup.value, name)
    ElMessage.success('已重命名')
  } else {
    await Data.createGroup(name)
    ElMessage.success(`已新建「${name}」`)
  }
  groupDialog.value = false
}

async function handleDelete(name: string) {
  try {
    await ElMessageBox.confirm(
      `删除「${name}」后，组内学生将变为未分组，确定吗？`,
      '删除小组',
      { confirmButtonText: '删除', cancelButtonText: '取消', type: 'warning' }
    )
  } catch {
    return
  }
  await Data.deleteGroup(name)
  ElMessage.success(`已删除「${name}」`)
}

onMounted(() => {
  Data.load()
})
</script>

<style scoped>
.group-manager {
  height: 100%;
  display: flex;
  flex-direction: column;
  gap: 12px;
}
.toolbar {
  display: flex;
  align-items: center;
  gap: 12px;
}
.toolbar .btn-icon {
  font-size: 16px;
}
.toolbar-tip {
  font-size: 13px;
  color: var(--el-text-color-secondary);
}
.group-card {
  min-width: 260px;
  max-width: 340px;
}
.group-name {
  font-weight: 600;
  display: inline-flex;
  align-items: center;
  gap: 8px;
}
.group-stats {
  display: flex;
  justify-content: space-between;
  font-size: 13px;
  color: var(--el-text-color-regular);
}
.group-stats b {
  color: var(--el-text-color-primary);
}
.group-member {
  display: flex;
  align-items: center;
  gap: 8px;
  padding: 3px 0;
}
.member-name {
  flex: 1;
}
.member-group {
  width: 110px;
}
.member-actions {
  display: flex;
  align-items: center;
  gap: 6px;
  flex-shrink: 0;
}
.member-actions :deep(.el-button + .el-button) {
  margin-left: 0;
}
.el-divider {
  margin: 10px 0;
}
</style>
