<template>
  <el-auto-resizer>
    <template #default="{ height }">
      <el-scrollbar :height="height" :always="true">
        <div class="student-manager">
          <div class="flex items-start flex-wrap">
            <el-button class="big-btn" type="primary" size="large" @click="openDialog('add')">
              <el-icon class="btn-icon">
                <Plus />
              </el-icon>
              <span>添加学生</span>
            </el-button>
            <el-button class="big-btn" type="warning" size="large" @click="openDialog('score')">
              <el-icon class="btn-icon">
                <EditPen />
              </el-icon>
              <span>修改积分</span>
            </el-button>
            <el-button class="big-btn" type="danger" size="large" @click="handleRemoveClick">
              <el-icon class="btn-icon">
                <Delete />
              </el-icon>
              <span>删除学生</span>
            </el-button>
            <el-button class="big-btn" type="success" size="large" @click="openDialog('group')">
              <el-icon class="btn-icon">
                <User />
              </el-icon>
              <span>设置小组</span>
            </el-button>
            <el-upload class="import-upload" drag :auto-upload="false" :show-file-list="false" accept=".xlsx,.xls,.csv"
              :on-change="onFileChange">
              <el-icon class="btn-icon">
                <Upload />
              </el-icon>
              <span>导入 Excel</span>
              <template #tip>
                <div class="upload-tip">
                  点击或拖拽文件到此处
                  <el-button link type="primary" size="small" @click="handleExportTemplate">下载模板</el-button>
                </div>
              </template>
            </el-upload>
          </div>

          <el-card>
            <template #header>
              <span>学生列表</span>
            </template>
            <el-table :data="Data.studentsScore" style="width: 100%" @selection-change="onSelectionChange"
              :default-sort="{ prop: 'id', order: 'ascending' }">
              <el-table-column type="selection" width="50" />
              <el-table-column prop="id" label="学号" width="80" sortable />
              <el-table-column prop="name" label="姓名" />
              <el-table-column prop="score" label="积分" />
              <el-table-column label="小组">
                <template #default="{ row }">
                  <el-tag v-if="row.group" type="info" effect="plain">{{ row.group }}</el-tag>
                  <span v-else>—</span>
                </template>
              </el-table-column>
            </el-table>
          </el-card>

          <!-- 添加学生 -->
          <el-dialog v-model="dialogs.add" title="添加学生" width="420px" transition="dialog-scale"
            :close-on-click-modal="false">
            <el-form ref="addFormRef" :model="addForm" :rules="addRules" label-width="80px">
              <el-form-item label="姓名" prop="name">
                <el-input v-model="addForm.name" placeholder="请输入姓名" />
              </el-form-item>
              <el-form-item label="学号" prop="id">
                <el-input-number v-model="addForm.id" :min="1" :precision="0" placeholder="请输入学号"
                  controls-position="right" style="width: 100%" />
              </el-form-item>
              <el-form-item label="初始积分" prop="score">
                <el-input-number v-model="addForm.score" />
              </el-form-item>
              <el-form-item label="小组" prop="group">
                <el-select v-model="addForm.group" placeholder="可选：选择已有小组或输入新组名" style="width: 100%" filterable
                  allow-create clearable>
                  <el-option v-for="g in Data.groups" :key="g" :label="g" :value="g" />
                </el-select>
              </el-form-item>
            </el-form>
            <template #footer>
              <el-button @click="dialogs.add = false">取消</el-button>
              <el-button type="primary" @click="submitAdd">确定</el-button>
            </template>
          </el-dialog>

          <!-- 修改积分 -->
          <el-dialog v-model="dialogs.score"
            :title="selectedRows.length > 0 ? `批量修改积分（已选 ${selectedRows.length} 人）` : '修改积分'" width="420px"
            transition="dialog-scale" :close-on-click-modal="false">
            <el-form ref="scoreFormRef" :model="scoreForm" :rules="scoreRules" label-width="80px">
              <el-form-item label="学生" prop="id">
                <el-select v-model="scoreForm.id" placeholder="请选择学生" style="width: 100%"
                  :disabled="selectedRows.length > 0">
                  <el-option v-for="s in Data.studentsScore" :key="s.id" :label="s.name" :value="s.id" />
                </el-select>
              </el-form-item>
              <el-form-item label="新积分" prop="score">
                <el-input-number v-model="scoreForm.score" />
              </el-form-item>
            </el-form>
            <template #footer>
              <el-button @click="dialogs.score = false">取消</el-button>
              <el-button type="primary" @click="submitScore">确定</el-button>
            </template>
          </el-dialog>

          <!-- 删除学生 -->
          <el-dialog v-model="dialogs.remove" title="删除学生" width="420px" transition="dialog-scale"
            :close-on-click-modal="false">
            <el-form ref="removeFormRef" :model="removeForm" :rules="removeRules" label-width="80px">
              <el-form-item label="学生" prop="id">
                <el-select v-model="removeForm.id" placeholder="请选择学生" style="width: 100%">
                  <el-option v-for="s in Data.studentsScore" :key="s.id" :label="s.name" :value="s.id" />
                </el-select>
              </el-form-item>
            </el-form>
            <template #footer>
              <el-button @click="dialogs.remove = false">取消</el-button>
              <el-button type="danger" @click="submitRemove">删除</el-button>
            </template>
          </el-dialog>

          <!-- 设置小组 -->
          <el-dialog v-model="dialogs.group"
            :title="selectedRows.length > 0 ? `设置小组（已选 ${selectedRows.length} 人）` : '设置小组'" width="420px"
            transition="dialog-scale" :close-on-click-modal="false">
            <el-form ref="groupFormRef" :model="groupForm" :rules="groupRules" label-width="90px">
              <el-form-item label="学生" prop="id">
                <el-select v-model="groupForm.ids" multiple collapse-tags placeholder="不选择则对表格中勾选的行生效"
                  style="width: 100%" :disabled="selectedRows.length > 0">
                  <el-option v-for="s in Data.studentsScore" :key="s.id" :label="s.name" :value="s.id" />
                </el-select>
                <div v-if="selectedRows.length > 0" class="form-tip">已使用表格中选中的 {{ selectedRows.length }} 行</div>
                <div v-else class="form-tip">可在表格勾选多行批量设置，或在此多选</div>
              </el-form-item>
              <el-form-item label="小组" prop="group">
                <el-select v-model="groupForm.group" placeholder="选择/输入组名，留空清除分组" style="width: 100%" filterable
                  allow-create clearable>
                  <el-option v-for="g in Data.groups" :key="g" :label="g" :value="g" />
                </el-select>
              </el-form-item>
            </el-form>
            <template #footer>
              <el-button @click="dialogs.group = false">取消</el-button>
              <el-button type="primary" @click="submitGroup">确定</el-button>
            </template>
          </el-dialog>
        </div>
      </el-scrollbar>
    </template>
  </el-auto-resizer>
</template>

<script lang="ts" setup>
import { onMounted, reactive, ref } from 'vue'
import {
  ElMessage,
  ElMessageBox,
  type FormInstance,
  type FormRules,
  type UploadFile
} from 'element-plus'
import { Plus, EditPen, Delete, Upload } from '@element-plus/icons-vue'
import { studentsInfo } from '@renderer/store/store'

const Data = studentsInfo()

const selectedRows = ref<any[]>([])

function onSelectionChange(rows: any[]) {
  selectedRows.value = rows
}

const dialogs = reactive({
  add: false,
  score: false,
  remove: false,
  group: false
})

type DialogKey = 'add' | 'score' | 'remove' | 'group'
function openDialog(key: DialogKey) {
  dialogs[key] = true
}

// 单引号检测：SQLExec 是字符串拼接，单引号会破坏 SQL（store 层也已做转义，这里双保险）
function noQuote(_rule: any, value: string, callback: (err?: Error) => void) {
  if (value && value.includes("'")) {
    callback(new Error('不能包含单引号'))
  } else {
    callback()
  }
}

// —— 添加 ——
const addFormRef = ref<FormInstance>()
const addForm = reactive({ name: '', score: 0, group: '', id: null as number | null })

function validateStudentId(_rule: any, value: number | null, callback: (err?: Error) => void) {
  if (value === null || value === undefined) {
    callback(new Error('请输入学号'))
    return
  }
  const v = Number(value)
  if (!Number.isInteger(v) || v <= 0) {
    callback(new Error('学号必须是正整数'))
    return
  }
  if (Data.studentsScore.some((s: any) => s.id === v)) {
    callback(new Error('学号已存在'))
    return
  }
  callback()
}

const addRules: FormRules = {
  name: [
    { required: true, message: '请输入姓名', trigger: 'blur' },
    { validator: noQuote, trigger: 'blur' }
  ],
  id: [{ validator: validateStudentId, trigger: 'change' }],
  group: [{ validator: noQuote, trigger: 'change' }]
}

async function submitAdd() {
  if (!addFormRef.value) return
  try {
    await addFormRef.value.validate()
  } catch {
    return
  }
  try {
    await Data.add(addForm.name.trim(), addForm.score, addForm.group, addForm.id!)
  } catch (e) {
    ElMessage.error(`添加失败：${(e as Error).message}`)
    return
  }
  addForm.name = ''
  addForm.score = 0
  addForm.group = ''
  addForm.id = null
  dialogs.add = false
  ElMessage.success('已添加')
}

// —— 修改积分 ——
const scoreFormRef = ref<FormInstance>()
const scoreForm = reactive({ id: null as number | null, score: 0 })
const scoreRules: FormRules = {
  id: [{ required: true, message: '请选择学生', trigger: 'change' }]
}

async function submitScore() {
  if (!scoreFormRef.value) return
  const isBatch = selectedRows.value.length > 0
  if (!isBatch) {
    // 单选：校验 id 必选
    try {
      await scoreFormRef.value.validate()
    } catch {
      return
    }
  }
  if (isBatch) {
    const ids = selectedRows.value.map((r) => r.id)
    await Data.updateScoreBatch(ids, scoreForm.score)
    ElMessage.success(`已批量修改 ${ids.length} 名学生的积分`)
  } else {
    await Data.updateScore(scoreForm.id!, scoreForm.score)
    ElMessage.success('已修改')
  }
  scoreForm.id = null
  scoreForm.score = 0
  dialogs.score = false
}

// —— 删除 ——
const removeFormRef = ref<FormInstance>()
const removeForm = reactive({ id: null as number | null })
const removeRules: FormRules = {
  id: [{ required: true, message: '请选择学生', trigger: 'change' }]
}

async function handleRemoveClick() {
  if (selectedRows.value.length > 0) {
    // 有选中：批量删除
    const ids = selectedRows.value.map((r) => r.id)
    try {
      await ElMessageBox.confirm(
        `确定删除选中的 ${ids.length} 名学生吗？`,
        '批量删除',
        { confirmButtonText: '删除', cancelButtonText: '取消', type: 'warning' }
      )
    } catch {
      return
    }
    await Data.removeBatch(ids)
    ElMessage.success(`已删除 ${ids.length} 名学生`)
    selectedRows.value = []
  } else {
    // 无选中：打开单选 dialog
    dialogs.remove = true
  }
}

async function submitRemove() {
  if (!removeFormRef.value) return
  try {
    await removeFormRef.value.validate()
  } catch {
    return
  }
  await Data.remove(removeForm.id!)
  removeForm.id = null
  dialogs.remove = false
  ElMessage.success('已删除')
}

// —— 设置小组 ——
const groupFormRef = ref<FormInstance>()
const groupForm = reactive({ ids: [] as number[], group: '' })
const groupRules: FormRules = {
  group: [{ validator: noQuote, trigger: 'change' }]
}

async function submitGroup() {
  if (!groupFormRef.value) return
  try {
    await groupFormRef.value.validate()
  } catch {
    return
  }
  // 表格勾选优先；否则用 dialog 里多选的 id
  const ids = selectedRows.value.length > 0
    ? selectedRows.value.map((r) => r.id)
    : groupForm.ids
  if (ids.length === 0) {
    ElMessage.warning('请先选择学生')
    return
  }
  await Data.setGroupBatch(ids, groupForm.group)
  ElMessage.success(
    (groupForm.group ? `已将 ${ids.length} 人设为「${groupForm.group}」` : `已清除 ${ids.length} 人的分组`)
  )
  groupForm.ids = []
  groupForm.group = ''
  selectedRows.value = []
  dialogs.group = false
}

const { ipcRenderer } = (window as any).require('electron')

const handleExportTemplate = async () => {
  const ok = await ipcRenderer.invoke('exportStudentTemplate')
  if (ok) ElMessage.success('模板已导出')
}

async function onFileChange(uploadFile: UploadFile) {
  const raw = uploadFile.raw
  if (!raw) return
  try {
    const buf = await raw.arrayBuffer()
    const res = await Data.importExcel(buf)
    if (res.ok) {
      ElMessage.success(`成功导入 ${res.count} 名学生`)
    } else {
      ElMessage.error(`导入失败：${res.error || '未知错误'}`)
    }
  } catch (err) {
    ElMessage.error('导入失败，请检查文件格式')
    console.error(err)
  }
}

onMounted(() => {
  Data.load()
})
</script>

<style scoped>
.student-manager {
  display: flex;
  flex-direction: column;
  gap: 16px;
  flex-wrap: wrap;
}

.big-btn {
  height: 96px;
  min-width: 160px;
  font-size: 16px;
  display: flex;
  flex-direction: column;
  gap: 8px;
}

.btn-icon {
  font-size: 28px;
}

.import-upload :deep(.el-upload) {
  margin-left: 15px;
  display: block;
}

.import-upload :deep(.el-upload-dragger) {
  width: 160px;
  height: 96px;
  padding: 12px;
  display: flex;
  flex-direction: column;
  align-items: center;
  justify-content: center;
  gap: 8px;
}

.upload-tip {
  margin-left: 15px;
  font-size: 11px;
  color: var(--el-text-color-secondary);
}

.form-tip {
  font-size: 12px;
  color: var(--el-text-color-secondary);
  line-height: 1.4;
  margin-top: 4px;
}
</style>
