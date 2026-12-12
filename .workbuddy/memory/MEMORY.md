# ScoreManager 项目约定

## 协作规则（用户明确要求，最高优先级）
- **每改一处代码前，必须先用提问工具向用户确认「是 / 否」，得到明确答复后才动手。未经确认不许改任何项目文件。**
- **类型检查 / 构建（`npm run typecheck`、`npm run build`）也要先用 AskUserQuestion 问「是 / 否」，确认后才执行。（2026-12-04 用户要求）**
- 不要改用户自己动过的 UI / 代码；用户说「我自己改」的部分绝对不碰。
- 不要主动添加 UI 元素、不要擅自改变量名，除非用户明确要求。
- 涉及界面/结构改动时先写 `changes.md`，等用户勾选后再应用（除非用户明确说「不需要 changes.md」）。
- 用户反复强调过：先检查、先解释、不要乱改界面。

## 技术约定
- Electron renderer 里要直接用 Electron 模块，只能写 `window.require('electron')`（依赖 `nodeIntegration: true` + `contextIsolation: false`）；**绝不能写 `import ... from 'electron'`**，会被 Vite 打成 `require___vite_browser_external()` 空壳，导致组件 setup 抛错、整页白屏。
- `clean` 通道（2026-11-29 用户要求）：`Settings.vue` 用 switch case + `ipcRenderer.send('clean')`，主进程用 `ipcMain.on('clean')`；不走 preload。
- 改完源码必须 `npm run build`，否则 `out/` 旧产物会导致「改了没反应」。
- 数据库：`students` 表存学生（靠 `group_id` 关联），`groups` 表只存小组定义不存学生；删学生时要顺带清理「因本次删除才变空」的组。
- 学号必须显式指定：新增学生和 Excel 导入都必须写 `id` 列，不能省略以复用已删学号（表里的 AUTOINCREMENT 会导致删掉的学号永久占用）。
