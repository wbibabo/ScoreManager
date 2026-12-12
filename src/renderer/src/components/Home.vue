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
        <div style="height: 400px;">
            <el-auto-resizer>
                <template #default="{ height, width }">
                    <el-table-v2 :columns="columns" :data="RecordsStudent" :width="width" :height="height">
                        <template #empty>
                            <el-empty description="暂无记录" />
                        </template>
                    </el-table-v2>
                </template>
            </el-auto-resizer>
        </div>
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
    const next = Number(student.score) + delta
    await Data.updateScore(student.id, next)
}

const RecordsVisible = ref(false)
const RecordsStudent = ref([])
const columns = [
    { key: 'id', dataKey: 'id', title: 'ID', width: 180 },
    { key: 'info', dataKey: 'info', title: '信息', width: 180 },
    { key: 'time', dataKey: 'time', title: '时间', width: 180 }
]
const handleOnAvatarClick = async i => {
    RecordsStudent.value = await Records.getRecordsById(i)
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
