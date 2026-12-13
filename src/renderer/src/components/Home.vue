<template>
    <el-scrollbar height="100%" :always="true">
        <div class="home">
            <el-empty v-if="Data.studentsScore.length === 0" description="无学生" />
            <div class="card-panel">
                <el-card v-for="student in Data.studentsScore" :key="student.id" style="text-align: center;" shadow="hover">
                    <el-avatar :size="60" @click="() => handleOnAvatarClick(student.id)">{{ student.name[0] }}</el-avatar>
                    <span style="display: block;width: 100%;text-align: center;margin-top: 3px;">
                        <el-button color="black" @click="() => handleOnNameClick(student.id)"
                            link>{{ student.name }}</el-button>
                        <el-tag type="primary" effect="plain">{{ student.score }}</el-tag></span>
                    <template #footer>
                        <el-button-group>
                            <el-button type="success" plain icon="Plus" @click="adjust(student, 1)"></el-button>
                            <el-button type="danger" plain icon="Minus" @click="adjust(student, -1)"></el-button>
                        </el-button-group>
                    </template>
                </el-card>
            </div>
        </div>
    </el-scrollbar>
    <el-dialog v-model="RecordsVisible" title="记录查询" transition="dialog-scale">
        <el-table :data="RecordsStudent" v-loading="RecordsLoading" height="400" stripe size="small">
            <el-table-column prop="id" label="ID" width="90" />
            <el-table-column prop="info" label="信息" min-width="220" />
            <el-table-column prop="time" label="时间" width="180" />
            <template #empty>
                <el-empty description="暂无记录" />
            </template>
        </el-table>
        <el-pagination background layout="prev, pager, next" :page-size="recordsPageSize" :total="recordsTotal"
            @current-change="handleRecordsPageChange" style="margin-top:10px;justify-content:flex-end" />
        <template #footer>
            <div class="dialog-footer">
                <el-button type="primary" @click="RecordsVisible = false">关闭</el-button>
            </div>
        </template>
    </el-dialog>
    <el-dialog v-model="EditVisible" title="编辑学生" transition="dialog-scale">
        <el-form ref="editFormRef" :model="editForm" :rules="editRules" label-width="60px">
            <el-form-item label="学号" prop="id">
                <el-input-number v-model="editForm.id" :min="1" :precision="0" />
            </el-form-item>
            <el-form-item label="姓名" prop="name">
                <el-input v-model="editForm.name" />
            </el-form-item>
        </el-form>
        <template #footer>
            <div class="dialog-footer">
                <el-button @click="EditVisible = false">取消</el-button>
                <el-button type="primary" @click="submitEdit">保存</el-button>
            </div>
        </template>
    </el-dialog>
</template>
<script lang="ts" setup>
import { onMounted, reactive, ref } from 'vue'
import { ElMessage, type FormInstance, type FormRules } from 'element-plus'
import { studentsInfo } from '@renderer/store/store'
import useRecordStore from '@renderer/store/record'

const Records = useRecordStore()
const Data = studentsInfo()

async function adjust(student: any, delta: number) {
    if (delta > 0) await Data.addScoreById(student.id, delta)
    else if (delta < 0) await Data.removeScoreById(student.id, -delta)
}

const RecordsVisible = ref(false)
const RecordsStudent = ref<any[]>([])
const RecordsLoading = ref(false)
const recordsPageSize = 20
const recordsTotal = ref(0)
const recordsPage = ref(1)
const recordsStudentId = ref(0)
// JSON 记录显示成「学号X 加分 +N 原积分 M」；非 JSON 原样显示
const formatRecordInfo = (raw: any): string => {
    if (typeof raw !== 'string') return String(raw ?? '')
    try {
        const obj = JSON.parse(raw)
        if (obj && typeof obj === 'object' && 'changes' in obj) {
            const id = obj.id ?? '-'
            const changes = Number(obj.changes) || 0
            const action = changes >= 0 ? '加分' : '减分'
            const value = changes >= 0 ? `+${changes}` : String(changes)
            return `学号${id} ${action} ${value} 原积分 ${obj['before-change'] ?? '-'}`
        }
    } catch { /* 非 JSON：原样显示 */ }
    return raw
}
const loadRecordsByPage = async () => {
    RecordsLoading.value = true
    try {
        const res: any = await Records.getRecordsById(recordsStudentId.value, recordsPage.value, recordsPageSize)
        recordsTotal.value = res?.total ?? 0
        const rows = Array.isArray(res?.rows) ? res.rows : []
        RecordsStudent.value = rows.map((r: any) => ({ ...r, info: formatRecordInfo(r.info) }))
    } finally {
        RecordsLoading.value = false
    }
}
const handleRecordsPageChange = (p: number) => {
    recordsPage.value = p
    loadRecordsByPage()
}
const handleOnAvatarClick = async i => {
    recordsStudentId.value = i
    recordsPage.value = 1
    await loadRecordsByPage()
    RecordsVisible.value = true
}

const EditVisible = ref(false)
const editFormRef = ref<FormInstance>()
const editForm = reactive({ id: 0, name: '' })
const editingId = ref(0)

const noQuote = (_rule: any, value: string, callback: (err?: Error) => void) => {
    if (value && value.includes("'")) callback(new Error('不能包含单引号'))
    else callback()
}
const validateEditId = (_rule: any, value: number, callback: (err?: Error) => void) => {
    if (!Number.isInteger(value) || value <= 0) {
        callback(new Error('学号必须是正整数'))
        return
    }
    if (value !== editingId.value && Data.studentsScore.some((s: any) => s.id === value)) {
        callback(new Error('学号已存在'))
        return
    }
    callback()
}
const editRules: FormRules = {
    id: [{ validator: validateEditId, trigger: 'change' }],
    name: [
        { required: true, message: '请输入姓名', trigger: 'blur' },
        { validator: noQuote, trigger: 'blur' }
    ]
}

const handleOnNameClick = i => {
    const s = Data.studentsScore.find((item: any) => item.id === i)
    if (!s) return
    editingId.value = i
    editForm.id = i
    editForm.name = s.name
    EditVisible.value = true
}

const submitEdit = async () => {
    if (!editFormRef.value) return
    try {
        await editFormRef.value.validate()
    } catch {
        return
    }
    try {
        await Data.updateStudent({ id: editingId.value, newId: editForm.id, name: editForm.name })
    } catch (e) {
        ElMessage.error(`保存失败：${(e as Error).message}`)
        return
    }
    EditVisible.value = false
    ElMessage.success('已保存')
}

onMounted(() => {
    Data.load()
})
</script>
