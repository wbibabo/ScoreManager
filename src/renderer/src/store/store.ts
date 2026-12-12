import { defineStore } from 'pinia'
import { ref } from 'vue'
import useRecordStore from './record'

export const studentsInfo = defineStore('students', () => {
  const studentsScore = ref<any[]>([])
  const groups = ref<string[]>([])
  const rec = useRecordStore()
  const nameOf = (id: number) => studentsScore.value.find((s) => s.id === id)?.name ?? String(id)
  // 新建但尚无学生的组：getInfo 只返回学生，空组需本地记一份才能显示
  const emptyGroups = ref<string[]>([])

  // group 是 SQL 关键字，SQLExec 拼接时把单引号翻倍转义
  const esc = (s: string) => s.replace(/'/g, "''")

  async function load() {
    const data = await window.api.GetInfo()
    if (data) {
      studentsScore.value = data
    }
    loadGroups()
  }

  // 从已加载的学生 + 本地空组，聚合出去重组名（空串 = 未分组，不列入）
  function loadGroups() {
    const set = new Set<string>(emptyGroups.value)
    for (const s of studentsScore.value) {
      if (s.group) set.add(s.group)
    }
    groups.value = [...set]
  }

  // 设组：组名为空则清除分组；否则先建组（幂等）再关联
  async function setGroup(id: number, groupName: string) {
    const name = String(groupName ?? '').trim()
    if (!name) {
      await window.api.db.SQLExec(`UPDATE students SET group_id = 0 WHERE id = ${id};`)
    } else {
      const g = esc(name)
      await window.api.db.SQLExec(`
        INSERT OR IGNORE INTO groups (name) VALUES ('${g}');
        UPDATE students SET group_id = (SELECT id FROM groups WHERE name = '${g}') WHERE id = ${id};
      `)
    }
    await load()
  }

  // 组管理：建组 / 重命名 / 删除（删除后组内学生变回未分组）
  async function createGroup(name: string) {
    const raw = String(name ?? '').trim()
    const g = esc(raw)
    if (!g) return
    await window.api.db.SQLExec(`INSERT OR IGNORE INTO groups (name) VALUES ('${g}');`)
    if (!emptyGroups.value.includes(raw)) emptyGroups.value.push(raw)
    await load()
  }

  async function renameGroup(oldName: string, newName: string) {
    const o = esc(oldName)
    const rawNew = String(newName ?? '').trim()
    const n = esc(rawNew)
    if (!n || rawNew === oldName) return
    await window.api.db.SQLExec(`
      INSERT OR IGNORE INTO groups (name) VALUES ('${n}');
      UPDATE students SET group_id = (SELECT id FROM groups WHERE name = '${n}')
        WHERE group_id = (SELECT id FROM groups WHERE name = '${o}');
      DELETE FROM groups WHERE name = '${o}';
    `)
    emptyGroups.value = emptyGroups.value.map((x) => (x === oldName ? rawNew : x))
    await load()
  }

  async function deleteGroup(name: string) {
    const g = esc(name)
    await window.api.db.SQLExec(`
      UPDATE students SET group_id = 0 WHERE group_id = (SELECT id FROM groups WHERE name = '${g}');
      DELETE FROM groups WHERE name = '${g}';
    `)
    emptyGroups.value = emptyGroups.value.filter((x) => x !== name)
    await load()
  }

  async function setGroupBatch(ids: number[], groupName: string) {
    if (ids.length === 0) return
    const idList = ids.join(',')
    const name = String(groupName ?? '').trim()
    if (!name) {
      await window.api.db.SQLExec(`UPDATE students SET group_id = 0 WHERE id IN (${idList});`)
    } else {
      const g = esc(name)
      await window.api.db.SQLExec(`
        INSERT OR IGNORE INTO groups (name) VALUES ('${g}');
        UPDATE students SET group_id = (SELECT id FROM groups WHERE name = '${g}') WHERE id IN (${idList});
      `)
    }
    await load()
  }

  // 学号必须由用户指定，不再自动生成（AUTOINCREMENT 会让已删学号一直被占着）
  async function add(name: string, score: number, groupName: string, id: number) {
    const groupId = String(groupName ?? '').trim()
    const n = esc(String(name).trim())
    const sc = Number(score) || 0
    const safeId = Math.trunc(Number(id))
    if (!Number.isInteger(safeId) || safeId <= 0) throw new Error('学号必须是正整数')
    if (groupId) {
      const g = esc(groupId)
      await window.api.db.SQLExec(`
        INSERT OR IGNORE INTO groups (name) VALUES ('${g}');
        INSERT INTO students (id, name, score, group_id)
          VALUES (${safeId}, '${n}', ${sc}, (SELECT id FROM groups WHERE name = '${g}'));
      `)
    } else {
      await window.api.db.SQLExec(
        `INSERT INTO students (id, name, score) VALUES (${safeId}, '${n}', ${sc});`
      )
    }
    await load()
    rec.record(`添加学生 ${name}(${safeId})，初始积分 ${sc}`, safeId)
  }

  async function updateScore(id: number, score: number) {
    await window.api.db.SQLExec(
      `UPDATE students SET score = ${Number(score) || 0} WHERE id = ${id};`
    )
    await load()
    rec.record(`修改 ${nameOf(id)}(${id}) 的积分为 ${score}`, id)
  }

  // 编辑学生：学号是主键，改学号时先排除与其他学生冲突
  async function updateStudent(info: { id: number; newId: number; name: string }) {
    const oldId = Number(info.id)
    const newId = Number(info.newId)
    const rawName = String(info.name ?? '').trim()
    if (!Number.isInteger(newId) || newId <= 0) throw new Error('学号必须是正整数')
    if (!rawName) throw new Error('姓名不能为空')
    if (newId !== oldId && studentsScore.value.some((s) => s.id === newId)) {
      throw new Error('学号已存在')
    }
    await window.api.db.SQLExec(
      `UPDATE students SET id = ${newId}, name = '${esc(rawName)}' WHERE id = ${oldId};`
    )
    await load()
  }

  // groups 表只存组定义，不存学生；删学生后要清掉“仅因这次删除而变空”的组
  async function cleanupGroupsAfterDelete(ids: number[]) {
    const deletedSet = new Set(ids)
    const affected = new Set<string>()
    const stillUsed = new Set<string>()
    for (const s of studentsScore.value) {
      if (!s.group) continue
      if (deletedSet.has(s.id)) affected.add(s.group)
      else stillUsed.add(s.group)
    }
    const emptyNow = [...affected].filter((g) => !stillUsed.has(g))
    if (emptyNow.length === 0) return
    const list = emptyNow.map((g) => `'${esc(g)}'`).join(',')
    await window.api.db.SQLExec(`DELETE FROM groups WHERE name IN (${list});`)
    emptyGroups.value = emptyGroups.value.filter((g) => !emptyNow.includes(g))
  }

  async function remove(id: number) {
    const name = nameOf(id)
    await cleanupGroupsAfterDelete([id])
    await window.api.db.SQLExec(`DELETE FROM students WHERE id = ${id};`)
    await load()
    rec.record(`删除学生 ${name}(${id})`, id)
  }

  async function updateScoreBatch(ids: number[], score: number) {
    if (ids.length === 0) return
    const idList = ids.join(',')
    await window.api.db.SQLExec(
      `UPDATE students SET score = ${Number(score) || 0} WHERE id IN (${idList});`
    )
    await load()
    ids.forEach((id) => rec.record(`批量修改 ${nameOf(id)}(${id}) 的积分为 ${score}`, id))
  }

  async function removeBatch(ids: number[]) {
    if (ids.length === 0) return
    const names = ids.map((id) => nameOf(id))
    await cleanupGroupsAfterDelete(ids)
    const idList = ids.join(',')
    await window.api.db.SQLExec(`DELETE FROM students WHERE id IN (${idList});`)
    await load()
    ids.forEach((id, i) => rec.record(`删除学生 ${names[i]}(${id})`, id))
  }

  async function importExcel(data: ArrayBuffer) {
    const res = await window.api.importExcel(data)
    if (res.ok) {
      await load()
    }
    return res
  }
  async function addScoreById(id: number, addValue: number) {
    if (addValue <= 0) return
    await window.api.db.SQLExec(
      `UPDATE students SET score = score + ${Number(addValue) || 0} WHERE id = ${id};`
    )
    await load()
    const now = studentsScore.value.find((s) => s.id === id)?.score ?? 0
    const add = Number(addValue) || 0
    rec.record({ id, changes: add, 'before-change': now - add }, id)
  }
  async function removeScoreById(id: number, remValue: number) {
    if (remValue <= 0) return
    await window.api.db.SQLExec(
      `UPDATE students SET score = score - ${Number(remValue) || 0} WHERE id = ${id};`
    )
    await load()
    const now = studentsScore.value.find((s) => s.id === id)?.score ?? 0
    const rem = Number(remValue) || 0
    rec.record({ id, changes: -rem, 'before-change': now + rem }, id)
  }

  return {
    studentsScore,
    groups,
    load,
    loadGroups,
    add,
    updateScore,
    updateStudent,
    remove,
    updateScoreBatch,
    removeBatch,
    setGroup,
    setGroupBatch,
    createGroup,
    renameGroup,
    deleteGroup,
    importExcel,
    addScoreById,
    removeScoreById
  }
})
