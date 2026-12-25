import { resolve } from 'path'
import { defineConfig } from 'electron-vite'
import vue from '@vitejs/plugin-vue'
import taliwindcss from '@tailwindcss/vite'

export default defineConfig({
  main: {},
  preload: {
    build: {
      rollupOptions: {
        input: {
          index: resolve('src/preload/index.ts'),
          plugin: resolve('src/preload/plugin.ts')
        }
      }
    }
  },
  renderer: {
    resolve: {
      alias: {
        '@renderer': resolve('src/renderer/src')
      }
    },
    plugins: [vue(),taliwindcss()],
    build: {
      rollupOptions: {
        input: {
          main: resolve('src/renderer/index.html'),
          window: resolve('src/renderer/window.html'),
          FloatButton: resolve('src/renderer/FloatButton.html'),
          alert: resolve('src/renderer/tk/alert/index.html')
        }
      }
    },
    server:{
      host: 'localhost',
      port: 16600,
      strictPort: false
    }
  }
})
