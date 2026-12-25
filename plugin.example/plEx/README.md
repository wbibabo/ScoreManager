# 高级批量管理（示例插件）

演示 `window.SMplugin` API 的打包插件，可直接把整个 `plEx` 目录压成 zip 安装。

## 功能

- 按学号/姓名关键字、小组、积分区间筛选
- 勾选多条（全选当前 / 反选 / 清空选择）
- 批量增加、减少、设为、清零积分，并写入积分记录
- 批量移入指定小组（不存在则自动创建），或移出到未分组

## 打包

在 `plugin.example` 目录下执行：

```bash
powershell -Command "Compress-Archive -Path plEx\* -DestinationPath plEx.zip -Force"
```

安装时选择生成的 `plEx.zip` 即可。

## 用到的 API

- `window.SMplugin.getStudents()`：读取学生列表
- `window.SMplugin.getPluginInfo()`：读取插件信息
- `window.SMplugin.sql(sql)`：执行 SQL 更新
- `window.SMplugin.addRecord(payload, studentId)`：写入积分记录
