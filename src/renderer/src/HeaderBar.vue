<template>
    <div class="flex flex-row items-start bg-white bar">
        <div>
            <span class="menu-trigger" :class="{ active: openMenu === 'system' }" @click="toggleMenu('system', $event)">系统</span>
        </div>
        <div>
            <span class="menu-trigger" :class="{ active: openMenu === 'help' }" @click="toggleMenu('help', $event)">帮助</span>
        </div>
    </div>

    <teleport to="body">
        <transition name="mask-fade">
            <div v-if="openMenu" class="menu-mask" :style="{ top: barBottom + 'px' }" @click="closeMenu"></div>
        </transition>
        <transition name="menu-pop">
            <div v-if="openMenu" class="menu-popup" :style="popupStyle">
                <template v-if="openMenu === 'system'">
                    <div class="menu-item" @click="clickItem(() => open('/settings'))">
                        <el-icon><Setting /></el-icon><span>设置</span>
                    </div>
                    <div class="menu-item" @click="clickItem(() => open('/backup'))">
                        <el-icon><FolderChecked /></el-icon><span>备份</span>
                    </div>
                    <div class="menu-divider"></div>
                    <div class="menu-item" @click="clickItem(exit)">
                        <el-icon><CloseBold /></el-icon><span>退出</span>
                    </div>
                </template>
                <template v-else>
                    <div class="menu-item" @click="clickItem(showAbout)">
                        <el-icon><InfoFilled /></el-icon><span>关于</span>
                    </div>
                    <div class="menu-item" @click="clickItem(showElectronAbout)">
                        <el-icon><InfoFilled /></el-icon><span>关于“electron”</span>
                    </div>
                </template>
            </div>
        </transition>
    </teleport>
</template>
<script setup lang="ts">
import { onBeforeUnmount, onMounted, ref } from 'vue'
import { useSettingsStore } from '@renderer/store/settingsStore'
import { ElMessageBox } from 'element-plus'
const settings = useSettingsStore()
const openMenu = ref('')
const barBottom = ref(0)
const popupStyle = ref({})
const toggleMenu = (name, e) => {
    if (openMenu.value === name) {
        closeMenu()
        return
    }
    const bar = document.querySelector('.bar')
    barBottom.value = bar ? bar.getBoundingClientRect().bottom : 0
    const rect = e.currentTarget.getBoundingClientRect()
    popupStyle.value = { top: `${rect.bottom + 4}px`, left: `${rect.left}px` }
    openMenu.value = name
}
const closeMenu = () => {
    openMenu.value = ''
}
const clickItem = (fn) => {
    closeMenu()
    fn()
}
const open = (i: string) => {
    window.api.openWindow(i, settings.reuseWindow)
}
const exit = () => {
    (window as any).require('electron').ipcRenderer.send('quitApp')
}
const showAbout = () => {
    ElMessageBox.alert('星光积分管理系统，作者赵子航。Github仓库：<a href=\'https://github.com/wbibabo/StarlightPointsManager\' target=\'_blank\'>https://github.com/wbibabo/StarlightPointsManager</a>', { dangerouslyUseHTMLString: true, type: 'info' })
}
const showElectronAbout = () => {
    ElMessageBox.alert('一个应用框架。官方文档 <a href=\'https://www.electronjs.org/\' target=\'_blank\'>https://www.electronjs.org/</a>', '关于“electron”', { dangerouslyUseHTMLString: true, type: 'info' })
}
const onKeydown = (e) => {
    if (e.key === 'Escape') closeMenu()
}
onMounted(() => window.addEventListener('keydown', onKeydown))
onBeforeUnmount(() => window.removeEventListener('keydown', onKeydown))
</script>
<style>
.bar {
    padding: 0px 0px 1px 10px;
    transform: translateY(-10px);
    gap: 2px;
    font-size: medium !important;
}

.menu-trigger {
    display: inline-block;
    padding: 4px 10px;
    border-radius: 5px;
    cursor: pointer;
    user-select: none;
    transition: background-color 0.15s;
}

.menu-trigger:hover,
.menu-trigger.active {
    background-color: var(--el-fill-color-light);
}

.menu-mask {
    position: fixed;
    left: 0;
    right: 0;
    bottom: 0;
    background-color: rgba(0, 0, 0, 0.25);
    z-index: 900;
}

.menu-popup {
    position: fixed;
    min-width: 150px;
    padding: 5px;
    border-radius: 3px;
    background: var(--el-bg-color-overlay);
    border: 1px solid var(--el-border-color-light);
    box-shadow: var(--el-box-shadow-light);
    z-index: 901;
}

.menu-item {
    display: flex;
    align-items: center;
    gap: 8px;
    padding: 7px 10px;
    border-radius: 5px;
    font-size: 13px;
    color: var(--el-text-color-regular);
    cursor: pointer;
    white-space: nowrap;
}

.menu-item:hover {
    background-color: var(--el-fill-color-light);
    color: var(--el-color-primary);
}

.menu-divider {
    height: 1px;
    margin: 4px 0;
    background-color: var(--el-border-color-lighter);
}

/* 动画预设：遮罩 mask-fade */
.mask-fade-enter-active,
.mask-fade-leave-active {
    transition: opacity 0.18s ease;
}
.mask-fade-enter-from,
.mask-fade-leave-to {
    opacity: 0;
}

/* 动画预设：菜单 menu-pop */
.menu-pop-enter-active,
.menu-pop-leave-active {
    transition: opacity 0.18s ease, transform 0.18s ease;
    
    transform-origin: 10px 0px;
}
.menu-pop-enter-from,
.menu-pop-leave-to {
    opacity: 0;
    transform: scale(0.7);
}
</style>
