<template>
    <el-auto-resizer>
        <template #default="{ height }">
            <el-scrollbar :height="height" :always="true">
                <div class="task-page">
                    <div class="task-toolbar">
                        <el-button type="primary" icon="Plus" @click="openCreate">新建任务</el-button>
                        <el-select v-model="currentId" placeholder="选择任务" style="width: 220px">
                            <el-option v-for="t in Data.tasks" :key="t.id" :label="t.title" :value="t.id" />
                        </el-select>
                        <el-button icon="Edit" :disabled="!currentTask" @click="openRename">编辑</el-button>
                        <el-popconfirm title="确定把全部学生移回未完成？" confirm-button-text="确定" cancel-button-text="取消"
                            @confirm="doReset">
                            <template #reference>
                                <el-button icon="Refresh" :disabled="!currentTask">重置成员</el-button>
                            </template>
                        </el-popconfirm>
                        <el-button type="danger" icon="Delete" :disabled="!currentTask" @click="doRemove">删除</el-button>
                    </div>

                    <template v-if="currentTask">
                        <div class="task-columns">
                            <el-card class="task-col" shadow="never">
                                <template #header>
                                    <span>未完成（{{ currentTask.undone.length }}）</span>
                                </template>
                                <div class="card-panel student-cards">
                                    <el-popconfirm v-for="sid in currentTask.undone" :key="sid" title="标记为已完成？"
                                        confirm-button-text="确定" cancel-button-text="取消" @confirm="moveStudent(sid)">
                                        <template #reference>
                                            <el-card class="student-card" shadow="hover">
                                                <div class="student-name">{{ nameOf(sid) }}</div>
                                                <div class="student-id">学号 {{ sid }}</div>
                                            </el-card>
                                        </template>
                                    </el-popconfirm>
                                </div>

                                <el-empty v-if="!currentTask.undone.length" description="没有未完成学生" />
                            </el-card>

                            <el-card class="task-col" shadow="never">
                                <template #header>
                                    <span>已完成（{{ currentTask.done.length }}）</span>
                                </template>
                                <div class="card-panel student-cards">
                                    <el-popconfirm v-for="sid in currentTask.done" :key="sid" title="移回未完成？"
                                        confirm-button-text="确定" cancel-button-text="取消" @confirm="moveStudent(sid)">
                                        <template #reference>
                                            <el-card class="student-card done-card" shadow="hover">
                                                <div class="student-name">{{ nameOf(sid) }}</div>
                                                <div class="student-id">学号 {{ sid }}</div>
                                            </el-card>
                                        </template>
                                    </el-popconfirm>
                                </div>
                                <el-empty v-if="!currentTask.done.length" description="没有未完成学生" />
                            </el-card>
                        </div>
                    </template>
                    <el-empty v-else description="还没有任务，点“新建任务”开始" />

                    <el-dialog v-model="dialogVisible" :title="dialogMode === 'create' ? '新建任务' : '编辑任务'" width="420px"
                        transition="dialog-scale">
                        <el-form label-width="70px">
                            <el-form-item label="任务名">
                                <el-input v-model="taskTitle" placeholder="请输入任务名" maxlength="40"
                                    @keyup.enter="submitDialog" />
                            </el-form-item>
                        </el-form>
                        <template #footer>
                            <el-button @click="dialogVisible = false">取消</el-button>
                            <el-button type="primary" @click="submitDialog">确定</el-button>
                        </template>
                    </el-dialog>
                </div>
            </el-scrollbar>
        </template>
    </el-auto-resizer>
</template>

<script setup lang="ts">
import { computed, onMounted, ref } from 'vue'
import { ElMessage, ElMessageBox } from 'element-plus'
import { studentsInfo } from '@renderer/store/store'
import { useTasksStore } from '@renderer/store/taskStore'

const Data = useTasksStore()
const students = studentsInfo()

const currentId = ref<number | null>(null)
const currentTask = computed(() => Data.tasks.find((t) => t.id === currentId.value))

const nameMap = computed(() => new Map(students.studentsScore.map((s: any) => [s.id, s.name])))
const nameOf = (id: number) => nameMap.value.get(id) ?? `未知学生(${id})`

const dialogVisible = ref(false)
const dialogMode = ref<'create' | 'rename'>('create')
const taskTitle = ref('')

function openCreate() {
    dialogMode.value = 'create'
    taskTitle.value = ''
    dialogVisible.value = true
}

function openRename() {
    if (!currentTask.value) return
    dialogMode.value = 'rename'
    taskTitle.value = currentTask.value.title
    dialogVisible.value = true
}

function submitDialog() {
    const name = taskTitle.value.trim()
    if (!name) {
        ElMessage.warning('任务名不能为空')
        return
    }
    if (dialogMode.value === 'create') {
        currentId.value = Data.createTask(name)
        ElMessage.success('已新建任务')
    } else if (currentId.value !== null) {
        Data.renameTask(currentId.value, name)
        ElMessage.success('已保存')
    }
    dialogVisible.value = false
}

async function doRemove() {
    const task = currentTask.value
    if (!task) return
    try {
        await ElMessageBox.confirm(`确定删除任务「${task.title}」？此操作不可恢复。`, '删除任务', {
            type: 'warning',
            confirmButtonText: '删除',
            cancelButtonText: '取消'
        })
    } catch {
        return
    }
    Data.removeTask(task.id)
    currentId.value = Data.tasks[0]?.id ?? null
    ElMessage.success('已删除任务')
}

function doReset() {
    if (currentId.value !== null) {
        Data.resetMembers(currentId.value)
        ElMessage.success('已重置成员')
    }
}

function moveStudent(studentId: number) {
    if (currentId.value !== null) Data.toggleStudent(currentId.value, studentId)
}

onMounted(async () => {
    await students.load()
    if (currentId.value === null && Data.tasks.length) currentId.value = Data.tasks[0].id
})
</script>

<style scoped>
.task-page {
    display: flex;
    flex-direction: column;
    gap: 12px;
    height: 100%;
}

.task-toolbar {
    display: flex;
    align-items: center;
    gap: 8px;
    flex-wrap: wrap;
}

.task-columns {
    display: flex;
    align-items: flex-start;
    justify-content: flex-start;
    gap: 12px;
    flex: 1;
    min-height: 0;
}

.task-col {
    flex: 1;
    min-width: 0;
}

/* 沿用 app.css 里的 .card-panel：自动换行、对齐顶部、5px 间距 */
.student-cards {
    max-height: 60vh;
    overflow-y: auto;
    align-content: flex-start;
    min-height: 90px;
}

.student-card {
    width: 120px;
    cursor: pointer;
    text-align: center;
    --el-card-padding: 8px;
}

.student-name {
    font-weight: 600;
}

.student-id {
    font-size: 12px;
    color: var(--el-text-color-secondary);
}

.done-card {
    opacity: 0.75;
}
</style>
