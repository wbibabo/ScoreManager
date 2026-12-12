# 新功能：在新窗口打开页面（重写版 · 待审查）

> 状态：**方案待审查，代码一行未动**。你勾选/批注后我才应用。
> 设计按你的要求重做：弹出的窗口**不含 Layout**（无 header / 左侧导航 / 右侧排行榜），用独立 HTML + 独立挂载入口，靠 hash 决定挂哪个组件。

## 核心设计

主窗口继续走 `index.html` → `App.vue`（布局原样不动）。
新窗口走**第二个 HTML 入口** `window.html` → `window-main.ts`：

- 入口脚本 import 所有组件，建一张 `hash → 组件` 的 map
- 读 `location.hash`，从 map 里取组件，`createApp(Comp).mount('#app')`
- 不套 `App.vue`，所以没有任何 Layout 元素

新窗口加载地址：主进程按当前路由拼 `window.html#/xxx`。

## 关键技术约束

1. **多入口构建**：electron-vite 默认只打 `index.html`。必须在 `renderer.build.rollupOptions.input` 里加第二个入口，否则 `window.html` 不会被产出、打包后找不到文件。
2. **插件要各自注册**：`window-main.ts` 是独立 Vue app，必须自己注册 `ElementPlus`、图标组件、`Pinia`、中文 locale、CSS 和主题，否则页面没样式、图标缺失。
3. **组件不依赖 router**：已确认所有组件内部没有 `useRouter` / `router-view`，可以脱离 vue-router 直接挂载。这是本方案能成立的前提。
4. **hash 传参**：route 统一用不带 `#` 的形式（如 `/students`）。dev 下 `loadURL(url + '/window.html#' + route)`；生产下 `loadFile(path, { hash: route })`（Electron 的 hash 选项自动加 `#`，别重复写）。

## 改动项（按文件）

### 1. 新建 `src/renderer/window.html`
- 第二个 HTML 入口，`<div id="app">` + `<script type="module" src="/src/window-main.ts">`
- CSP meta 与 `index.html` 保持一致

### 2. 新建 `src/renderer/src/window-main.ts`
- import 全部样式与插件：`main.css`、`app.css`、`theme.css`、Element Plus css、`zh-cn`
- `createApp` + `use(Pinia)` + `use(ElementPlus, { locale })` + 注册全部图标（与 `main.ts` 对齐）
- 组件 map（key 与 `location.hash` 对应）：

  | hash | 组件 |
  |---|---|
  | `#/` 或空 | `Home.vue` |
  | `#/students` | `StudentManager.vue` |
  | `#/plPlus` | `PiLiang.vue` |
  | `#/groups` | `GroupManager.vue` |
  | `#/settings` | `Settings.vue` |
  | `#/random` | `Random.vue`（主窗口没注册这个路由，见需拍板 3） |

- `const Comp = map[location.hash] ?? Home`，`createApp(Comp).mount('#app')`
- 顺带恢复界面缩放（`settingsStore.load()` + `applyZoom()`），让新窗口和主窗口缩放一致

### 3. `electron.vite.config.ts`
- `renderer.build.rollupOptions.input` 配两个入口：`main: index.html`、`window: window.html`
- 不动 alias / plugins / main / preload 配置

### 4. `src/main/index.ts`
- 新增 `createSubWindow(route: string)`：新建 `BrowserWindow`（不带菜单，尺寸见需拍板 2），带**同一个 preload**、`sandbox: false`，加载 `window.html` + hash
- 新窗口同样设 `setWindowOpenHandler`（`deny + openExternal`）
- 新增 1 个 handler：`ipcMain.handle('openWindow', (_e, route: string) => createSubWindow(route))`
- 窗口缓存 `Map<string, BrowserWindow>`：同路由再次打开 → `focus()`；`closed` 时移除
- db 生命周期不动：`db.close()` 仍只在 `before-quit`

### 5. `src/preload/index.ts` + `index.d.ts`
- `api.openWindow = (route: string) => ipcRenderer.invoke('openWindow', route)`
- d.ts 声明 `openWindow: (route: string) => Promise<void>`

### 6. `src/renderer/src/App.vue`（唯一 UI 改动）
- header 区加一个「新窗口打开」按钮，点击 `openCurrent()` → `window.api.openWindow(router.currentRoute.value.fullPath)`
- 只加按钮 + 一个函数，不动左侧导航、右侧排行榜、布局与样式

## 明确不改动

各业务组件（Home / StudentManager / GroupManager / PiLiang / Settings / Random）、`routes.ts`、`store/*`、`settingsStore.ts`、所有 CSS、index.html。

## 需你拍板

1. **触发入口**：默认在 header 加一个按钮打开「当前页」。要不要改成左侧每个导航项各带一个「新窗口打开」图标（打开指定页）？还是两者都要？
>你给我在App.vue里留个函数，我自己调。
2. **新窗口尺寸**：默认 900×670（与主窗口一致）。要不要更小（比如 720×520）当辅助窗口？
>更小
1. **`Random.vue`**：它存在但主窗口路由没注册。新窗口 map 里要不要包含 `#/random`？默认包含。
>这个我没做完、先不加
2. **窗口复用**：同路由重复点击默认 `focus()` 已开窗口，不再新建一个。同意？
>添加一个设置项，用户设置里更改，这个更改不用确认（设置相关的代码我已经看不懂了，不必要在纠结了）

> 勾选/批注后我按此应用；没勾的按上面的默认值执行。

---

# 新功能：任务完成名单 `tasks.vue`（待审查）

> 状态：**方案待审查，代码一行未动**。你勾选/批注后我才应用。
> 按你的描述理解：**任务 = 一份学生完成名单**。每个任务内部有「未完成 / 已完成」两栏，默认全部学生在未完成；点学生 → Popover 确认 → 移到另一栏。

## 数据模型

```ts
type Task = {
  id: number          // 自增/时间戳
  title: string       // 任务名
  undone: number[]    // 未完成学生 id
  done: number[]      // 已完成学生 id
}
```

- **新建任务**：`undone` = 当前 `studentsInfo().studentsScore` 的全部 `id`，`done = []`
- **编辑任务**：改名（不重置成员）；如需重置成员单独按钮（见需拍板 3）
- **删除任务**：`ElMessageBox.confirm` 二次提醒
- **学生条目点击**：`el-popconfirm` 确认后 `undone ⇄ done` 移动
- 显示姓名用 `studentsScore` 按 id 查，任务池只存 id（ avoiding 姓名变更不同步）

## 改动项（按文件）

### 1. 新建 `src/renderer/src/store/taskStore.ts`
- 独立 Pinia store（`defineStore('tasks', setup)`），只存任务数组
- 开启 `persist: { storage: cookieStorage }`
- 方法：`createTask(title)`、`renameTask(id, title)`、`removeTask(id)`、`toggleStudent(taskId, studentId)`、`resetMembers(taskId)`

### 2. 新建 `src/renderer/src/components/tasks.vue`
- 顶部：新建 / 编辑 / 删除 任务按钮
- 主体：两个并列列表（`未完成` / `已完成`），学生条目可点击触发 `el-popconfirm`
- 样式只在本文件内，不动任何现有 CSS

### 3. `src/renderer/src/main.ts` 与 `src/renderer/src/window-main.ts`
- 各加 2 行：导入 `createPersistedState`，`piana.use(...)` / `pinia.use(...)`
- **不改变量名**（`piana` / `pinia` 保持原样）

### 4. 新建 `src/renderer/src/store/persist.ts`
- 导出 `cookieStorage`（`getItem/setItem/removeItem` 基于 `document.cookie`）
- 两个入口和 taskStore 共用

### 5. `src/renderer/src/components/routes.ts`
- 加一条 `{ path: '/tasks', name: '任务清单', component: Tasks }`

### 6. `src/renderer/src/App.vue`
- 只在 `leftbtns` 数组加一项 `任务清单 /tasks`
- 不动 header、右侧排行榜、布局或样式

### 7. `src/renderer/src/window-main.ts`
- hash map 加 `'#/tasks': Tasks`（子窗口也能打开）

## 明确不改动
`Home / StudentManager / PiLiang / GroupManager / Settings / Random`、所有现有 CSS、`index.html`、主进程 IPC、数据库结构。

## 需你拍板

1. **持久化存储**：你说了 cookie，但 Electron 用 `file://` 加载页面时 `document.cookie` 不一定可靠。默认我用 **cookie，失败自动回退 localStorage**。如果你坚持纯 cookie，告诉我。
> 默认就用localStorage吧，我给他忘了
2. **路由与导航**：默认全接（路由 + 左侧导航一项 + 子窗口 map）。若你想自己接，勾选“只建两个新文件”。
> OK
3. **编辑任务**：默认只改名；要不要顺便提供“重置成员（全部移回未完成）”按钮？
> NO！！！！！！！！！！！！！！！！！！！！！！！！！！！！！

>Tasks.vue新建好了，但我只是新建了

> 勾选/批注后我按此应用；没勾的按上面的默认值执行。
