import { defineStore } from 'pinia'
import { ref } from 'vue'

export type RemoveConfirm = 'fullscreen' | 'popconfirm' | 'none'

const DEFAULTS = {
  zoom: 1,
  groupLeaderboard: true,
  removeConfirm: 'popconfirm' as RemoveConfirm,
  reuseWindow: true,
  backupInterval: 24,
  selectedScss: 'custom.scss',
  selectedBackground: ''
}

export const BACKUP_INTERVAL_OPTIONS = [1, 6, 12, 24, 48]

export const useSettingsStore = defineStore('settings', () => {
  const zoom = ref(DEFAULTS.zoom)
  const groupLeaderboard = ref(DEFAULTS.groupLeaderboard)
  const removeConfirm = ref<RemoveConfirm>(DEFAULTS.removeConfirm)
  const reuseWindow = ref(DEFAULTS.reuseWindow)
  const backupInterval = ref(DEFAULTS.backupInterval)
  const selectedScss = ref(DEFAULTS.selectedScss)
  const selectedBackground = ref(DEFAULTS.selectedBackground)
  const loaded = ref(false)

  async function load() {
    if (loaded.value) return
    const raw = await window.api.GetFile()
    if (raw) {
      try {
        const parsed = JSON.parse(raw)
        if (typeof parsed.zoom === 'number' && parsed.zoom >= 0.5 && parsed.zoom <= 2) {
          zoom.value = parsed.zoom
        }
        if (typeof parsed.groupLeaderboard === 'boolean') {
          groupLeaderboard.value = parsed.groupLeaderboard
        }
        if (['fullscreen', 'popconfirm', 'none'].includes(parsed.removeConfirm)) {
          removeConfirm.value = parsed.removeConfirm as RemoveConfirm
        }
        if (typeof parsed.reuseWindow === 'boolean') {
          reuseWindow.value = parsed.reuseWindow
        }
        if (BACKUP_INTERVAL_OPTIONS.includes(parsed.backupInterval)) {
          backupInterval.value = parsed.backupInterval
        }
        if (typeof parsed.selectedScss === 'string' && parsed.selectedScss) {
          selectedScss.value = parsed.selectedScss
        }
        if (typeof parsed.selectedBackground === 'string') {
          selectedBackground.value = parsed.selectedBackground
        }
      } catch {
        // settings.json 损坏，用默认值
      }
    }
    loaded.value = true
  }

  function applyZoom() {
    const el = document.getElementById('app')
    if (el) el.style.zoom = String(zoom.value)
  }

  function save() {
    window.api.WriteFile(
      JSON.stringify({
        zoom: zoom.value,
        groupLeaderboard: groupLeaderboard.value,
        removeConfirm: removeConfirm.value,
        reuseWindow: reuseWindow.value,
        backupInterval: backupInterval.value,
        selectedScss: selectedScss.value,
        selectedBackground: selectedBackground.value
      })
    )
  }

  function resetZoom() {
    zoom.value = DEFAULTS.zoom
    applyZoom()
    save()
  }

  return {
    zoom,
    groupLeaderboard,
    removeConfirm,
    reuseWindow,
    backupInterval,
    selectedScss,
    selectedBackground,
    loaded,
    load,
    applyZoom,
    save,
    resetZoom
  }
})
