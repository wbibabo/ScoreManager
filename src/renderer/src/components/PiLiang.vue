<script setup lang="ts">
import { Minus, Plus } from '@element-plus/icons-vue';
import { studentsInfo } from '@renderer/store/store';
import { ElMessageBox, ElInputNumber, ElMessage } from 'element-plus';
import { onMounted, ref, h } from 'vue'
const sel = ref<number[]>([])
const pinia = studentsInfo();
const num = ref<number>(1)
onMounted(() => {
    pinia.load()
})
const selAll = () => {
    sel.value = pinia.studentsScore.map(v => v.id);
}
const selNone = () => {
    sel.value = []
}
const PlusScore = () => {
    num.value = 0;
    ElMessageBox({
        title: '加分',
        // 核心：使用 h 函数渲染 VNode，嵌入 el-input-number
        message: () => h('div', null, [
            h('p', { style: 'margin-bottom: 10px;' }, '请输入分数'),
            h(ElInputNumber, {
                modelValue: num.value,
                'onUpdate:modelValue': (val: number | undefined) => {
                    num.value = val ?? 0
                },
                min: 1,
                precision: 0, // 只能输入整数
                style: 'width: 100%;'
            })
        ]),
        showCancelButton: true,
        confirmButtonText: '确定',
        cancelButtonText: '取消',
        closeOnClickModal: false
    }).then(() => {
        sel.value.forEach((value) => {
            pinia.addScoreById(value, num.value)
        })
        ElMessage.success({
            message: '操作成功'
        })
    })
}
const RemoScore = () => {
    num.value = 0;
    ElMessageBox({
        title: '扣分',
        // 核心：使用 h 函数渲染 VNode，嵌入 el-input-number
        message: () => h('div', null, [
            h('p', { style: 'margin-bottom: 10px;' }, '请输入分数'),
            h(ElInputNumber, {
                modelValue: num.value,
                'onUpdate:modelValue': (val: number | undefined) => {
                    num.value = val ?? 0
                },
                min: 1,
                precision: 0, // 只能输入整数
                style: 'width: 100%;'
            })
        ]),
        showCancelButton: true,
        confirmButtonText: '确定',
        cancelButtonText: '取消',
        closeOnClickModal: false
    }).then(() => {
        sel.value.forEach((value) => {
            pinia.removeScoreById(value, num.value)
        })
    })
}
</script>

<template>
    <div class="flex-tab">
        <h2 style="display: block;">学生列表</h2>
        <div>
            <el-button-group>
                <el-button @click="selAll">全选</el-button>
                <el-button @click="selNone">全不选</el-button>
            </el-button-group>
            <el-button-group>
                <el-button :icon="Plus" plain type="success" @click="PlusScore"></el-button>
                <el-button :icon="Minus" plain type="danger" @click="RemoScore"></el-button>
            </el-button-group>
        </div>
    </div>
    <div style="margin-top: 10px;">
        <el-scrollbar height="100%" :always="true">
            <div class="card">
                <el-checkbox-group v-model="sel">
                    <el-checkbox v-for="name in pinia.studentsScore" :key="name.id" :value="name.id" size="large"
                        :border="true"><span style="text-align: center;">{{ name.name }}</span><el-tag type="primary"
                            style="position: absolute;right: 10px;bottom: 50%;transform: translate(0px,50%);">{{
                                name.score
                            }}</el-tag></el-checkbox>
                </el-checkbox-group>
            </div>
        </el-scrollbar>
    </div>
</template>
<style scoped>
:deep(.el-checkbox) {
    width: 125px !important;
    background-color: white !important;
}
</style>