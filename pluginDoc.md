### 插件开发文档
#### 目录结构

插件是一个zip包，目录结构如下：
> 不支持加密的zip包
```mermaid
---
config:
  treeView:
    showIcons: true
  themeVariables:
    treeView:
      labelColor: '#2563EB'
      lineColor: '#3B82F6'
      iconColor: '#3B82F6'
      descriptionColor: '#6A9955'
      highlightBg: 'rgba(37, 99, 235, 0.18)'
      highlightStroke: '#2563EB'
---
treeView-beta
├── manifest.json :::highlight ## !必须
├── data/
│   ├── index.html ## 入口文件
│   └── index.js ## 其他文件
└── README.md
```
#### 清单文件格式
```json
{
    "name":"Example", //插件名
    //或者
    "name":{
        "zh_CN":"示例"
        //其他
        //必须包含en
    },

    "pkg_name":"com.example", //包名

    "desc":[
        "第一行",
        "第二行",
        "> Markdown兼容"
    ],//描述

    "customs":{
        //启动参数，与默认参数合并
        //不支持：
        //node集成、模版位置、上下文隔离
    }
}
```
#### customs 说明

`customs` 的内容会与插件窗口的默认 `BrowserWindow` 参数合并（如 `width`、`height`、`resizable` 等）。

**不允许覆盖**（会被静默忽略）：`nodeIntegration`、`contextIsolation`、`preload`（含 `webPreferences` 内同名字段）。

#### 插件运行机制

- 插件安装后解压到数据目录 `data/plugins/<pkg_name>/`
- 插件页面通过 `smplugin://<pkg_name>/<相对路径>` 加载，入口为 `data/index.html`
- 每个插件运行在独立窗口，通过 `window.SMplugin` 与主进程通信，无 Node 集成

#### api
```javascript
// 当前插件信息
await window.SMplugin.getPluginInfo()
// => { pkg_name, name, desc, enabled, path }

// 学生列表（与主页数据源一致）
const students = await window.SMplugin.getStudents()
// => [{ id, name, score, group }, ...]

// 执行 SQL（操作 sql.db）
await window.SMplugin.sql("UPDATE students SET score = score + 1 WHERE id = 1")

// 积分记录
await window.SMplugin.getRecords(from = 0, limits = 50)
await window.SMplugin.getAllRecords()
await window.SMplugin.addRecord({ id: 1, changes: 1, 'before-change': 0 }, 1)

// 插件独立持久化存储（按 pkg_name 隔离，卸载插件不删除）
await window.SMplugin.storage.set('key', { any: 'value' })
await window.SMplugin.storage.get('key')
await window.SMplugin.storage.remove('key')

// 窗口控制
await window.SMplugin.window.setTitle('我的插件')
await window.SMplugin.window.close()
```