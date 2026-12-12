<template>
    <div class="flex justify-center items-center h-3/4">
        <el-card class="max-w-60 text-center max-block-min" v-if="loaded" shadow="hover" v-loading="loading"
            element-loading-background="#FFF" element-loading-text="好运轮到谁？">
            <template #default>
                <el-avatar :size="60">{{ info.name.charAt(0) }}</el-avatar>
                <span style="display: block;width: 100%;text-align: center;margin-top: 3px;">{{ info.name
                }}<el-tag type="primary" effect="plain">{{ info.score }}</el-tag></span>
            </template>
            <template #footer>
                <el-button type="success" plain icon="Plus" @click="handleOnPlus"></el-button>
                <el-input-number v-model="value" :min="1" style="width:55px!important;border-radius: 0px!important;"
                    controls-position="right" />
                <el-button type="danger" plain icon="Minus" @click="handleOnMinus"></el-button>
            </template>
        </el-card>
        <el-empty description="点击“开始抽取”来随机点名" v-else />
    </div>
    <el-dialog v-model="HistoryVisible" title="抽取历史" transition="dialog-scale">
        <el-table :data="historyList" style="width: 100%">
            <el-table-column prop="name" label="学生姓名" width="180" />
            <el-table-column prop="score" label="分数" width="180" />
        </el-table>
        <template #footer>
            <div class="dialog-footer">
                <el-button type="primary" @click="HistoryVisible = false">关闭</el-button>
            </div>
        </template>
    </el-dialog>

    <footer style="position: absolute;bottom: 20px;">
        <div class="text-center">
            <el-button icon="MagicStick" type="primary" @click="handleOnRandom" :loading="loading" :disabled="loading">{{ loading?'正在抽取':'点击抽取' }}</el-button>
            <el-switch v-model="reChou" active-text="允许重复抽取" inactive-text="禁用重复抽取"
                style="margin-left: 20px;--el-switch-off-color: #13ce66;" />
            <el-button v-if="!reChou" style="margin-left: 20px;" icon="List" @click="handleOnHistory">抽取历史</el-button>
        </div>
    </footer>
</template>
<script setup lang="js">
import { List } from '@element-plus/icons-vue';
import { studentsInfo } from '@renderer/store/store'
import { ElNotification } from 'element-plus';
import { reactive, ref, watch, computed } from 'vue';

const data = studentsInfo()
data.load()
const value = ref(1)
const reChou = ref(true) // reChou=重复抽取
const info = reactive({
    name: 'None',
    score: 0,
    id: 0
})
const ChouED = ref([])

const HistoryVisible = ref(false)
const handleOnHistory = () => {
    HistoryVisible.value = true
}
const historyList = computed(() => {
    return ChouED.value.map(id => data.studentsScore.find(s => s.id === id));
});

watch(reChou, () => { ChouED.value = [] })
const loading = ref(false)
const loaded = ref(false)
const handleOnRandom = () => {
    if (!data.studentsScore.length) return
    loading.value = true;
    loaded.value = true
    setTimeout(() => {
        // reChou=false 时排除当前已抽到的学生，避免连续重复抽取
        const candidates = reChou.value
            ? data.studentsScore
            : data.studentsScore.filter((s) => !ChouED.value.includes(s.id))
        if (candidates.length == 0) {
            ElNotification.success({
                title: '提示',
                message: '所有学生都抽过一遍了，这是新一回合'
            })
            ChouED.value = []
        }
        const pool = candidates.length ? candidates : data.studentsScore
        Object.assign(info, pool[Math.floor(Math.random() * pool.length)])
        loaded.value = true
        ChouED.value.push(info.id)
        loading.value = false
    }, 1000)
}
const handleOnReset = () => {
    loaded.value = false
    Object.assign(info, { name: 'None', score: 0, id: 0 })
    ChouED.value = []
}
const handleOnPlus = () => {
    data.addScoreById(info.id, value.value)
    info.score += value.value
}
const handleOnMinus = () => {
    data.removeScoreById(info.id, value.value)
    info.score -= value.value
}
</script>

<style scoped>
/* scoped 只会给本组件根节点加 data-v 属性，Element Plus 内部按钮没有这个属性，
   所以要用 :deep() 穿透；这样既生效又不会污染其他页面。 */
:deep(.el-input-number__increase),
:deep(.el-input-number__decrease) {
    width: 15px !important;
}

:deep(.el-input-number.is-controls-right .el-input__wrapper) {
    padding-right: 20px;
    padding-left: 10px;
}
</style>