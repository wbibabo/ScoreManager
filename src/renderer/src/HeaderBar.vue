<template>
    <div class="flex flex-row items-start bg-white bar">
        <div>
            <el-dropdown trigger="click">
                <span>系统</span>
                <template #dropdown>
                    <el-dropdown-menu>
                        <el-dropdown-item @click="open('/settings')">设置</el-dropdown-item>
                        <el-dropdown-item @click="open('/backup')">备份</el-dropdown-item>
                        <el-dropdown-item divided @click="exit">退出</el-dropdown-item>
                    </el-dropdown-menu>
                </template>
            </el-dropdown>
        </div>
    </div>
</template>
<script setup lang="ts">
import { useSettingsStore } from '@renderer/store/settingsStore'
const settings = useSettingsStore()
const open = (i: string) => {
    window.api.openWindow(i, settings.reuseWindow)
}
const exit = () => {
    (window as any).require('electron').ipcRenderer.send('quitApp')
}
</script>
<style>
.bar{
    padding: 10px 0px 1px 10px;
    transform: translateY(-10px);
}
</style>