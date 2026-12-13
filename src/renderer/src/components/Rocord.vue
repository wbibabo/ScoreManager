<template>
    <el-auto-resizer>
        <template #default="{ height }">
            <el-scrollbar :height="height" :always="true">
                <h3>积分记录</h3>
                <el-card shadow="never" style="margin-top: 10px;">
                    <template #header>
                        <div class="flex-tab">
                            <span>共 {{ total }} 条记录</span>
                            <div>
                                <el-input-number v-model="queryId" placeholder="学号" style="margin-right: 20px;"
                                    size="small" />
                                <el-button size="small" @click="handleQueryById">查询</el-button>
                                <el-button size="small" icon="Refresh" @click="loadRecords">刷新</el-button>
                                <el-button size="small" type="danger" @click="handleClearRecords">清空记录</el-button>
                            </div>
                        </div>
                    </template>
                    <el-table :data="records" v-loading="loading" stripe size="small">
                        <el-table-column prop="id" label="序号" width="90" />
                        <el-table-column prop="info" label="记录内容" min-width="200" />
                        <el-table-column prop="time" label="时间" width="180" />
                    </el-table>
                    <div v-if="!queryId" style="display: flex; justify-content: flex-end; margin-top: 10px;">
                        <el-pagination background layout="prev, pager, next" :page-size="pageSize" :total="total"
                            @current-change="handlePageChange" />
                    </div>
                </el-card>
            </el-scrollbar>
        </template>
    </el-auto-resizer>
</template>
<script setup lang="ts">
import { onMounted, ref } from 'vue'
import { ElMessageBox } from 'element-plus'
import useRecordStore from '@renderer/store/record'

const Data = useRecordStore()
const records = ref<any[]>([])
const total = ref(0)
const page = ref(1)
const pageSize = 20
const loading = ref(false)
const queryId = ref('')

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
const formatRows = (rows: any[]) => rows.map((r: any) => ({ ...r, info: formatRecordInfo(r.info) }))

async function loadRecords() {
    loading.value = true
    try {
        const [all, part] = await Promise.all([
            Data.getRecordAll(),
            Data.getRecords(page.value, pageSize)
        ])
        total.value = Array.isArray(all) ? all.length : 0
        records.value = Array.isArray(part) ? formatRows(part) : []
    } finally {
        loading.value = false
    }
}

const handlePageChange = (p: number) => {
    page.value = p
    loadRecords()
}

const handleQueryById = async () => {
    if (!queryId.value) {
        loadRecords()
        return
    }
    loading.value = true
    try {
        const rows = await Data.getRecordsById(Number(queryId.value))
        records.value = Array.isArray(rows) ? formatRows(rows) : []
        total.value = records.value.length
    } finally {
        loading.value = false
    }
}

const handleClearRecords = async () => {
    try {
        await ElMessageBox.confirm('确定清空全部积分记录吗？此操作不可逆！', '警告', {
            confirmButtonText: '确定',
            cancelButtonText: '取消',
            type: 'warning'
        })
    } catch {
        return
    }
    Data.clearRecords()
    page.value = 1
    loadRecords()
}

onMounted(loadRecords)
</script>
