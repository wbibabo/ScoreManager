<template>
    <div class="flex flex-row items-start bg-white bar">
        <div>
            <el-dropdown trigger="click" placement="bottom-start" :show-arrow="false">
                <span>系统</span>
                <template #dropdown>
                    <el-dropdown-menu>
                        <el-dropdown-item @click="open('/settings')" icon="Setting">设置</el-dropdown-item>
                        <el-dropdown-item @click="open('/backup')" icon="FolderChecked">备份</el-dropdown-item>
                        <el-dropdown-item divided @click="exit" icon="CloseBold">退出</el-dropdown-item>
                    </el-dropdown-menu>
                </template>
            </el-dropdown>
        </div>
        <div>
            <el-dropdown trigger="click" placement="bottom-start" :show-arrow="false">
                <span>帮助</span>
                <template #dropdown>
                    <el-dropdown-menu>
                        <el-dropdown-item @click="ElMessageBox.alert('积分管理系统，作者赵子航。Github仓库：<a href=\'https://github.com/wbibabo/ScoreManager\' target=\'_blank\'>https://github.com/wbibabo/ScoreManager</a>', { dangerouslyUseHTMLString: true, type: 'info' } )"
                            icon="InfoFilled">关于</el-dropdown-item>
                        <el-dropdown-item icon="InfoFilled"
                            @click="ElMessageBox.alert('一个应用框架。官方文档 <a href=\'https://www.electronjs.org/\' target=\'_blank\'>https://www.electronjs.org/</a>', '关于“electron”', { dangerouslyUseHTMLString: true, type: 'info' })">关于“electron”</el-dropdown-item>
                    </el-dropdown-menu>
                </template>
            </el-dropdown>
        </div>
    </div>
</template>
<script setup lang="ts">
import { useSettingsStore } from '@renderer/store/settingsStore'
import { ElMessageBox } from 'element-plus'
const settings = useSettingsStore()
const open = (i: string) => {
    window.api.openWindow(i, settings.reuseWindow)
}
const exit = () => {
    (window as any).require('electron').ipcRenderer.send('quitApp')
}
</script>
<style>
.bar {
    padding: 10px 0px 1px 10px;
    transform: translateY(-10px);
    gap: 10px;
}
</style>