const $ = (id) => document.getElementById(id)
const esc = (s) => String(s ?? '').replace(/'/g, "''")
const num = (v) => Number(v) || 0

let all = []
let shown = []
const selected = new Set()

function toast(text) {
    const el = $('msg')
    el.textContent = text
    el.classList.add('show')
    clearTimeout(toast.timer)
    toast.timer = setTimeout(() => el.classList.remove('show'), 2200)
}

function refreshStats() {
    $('statAll').textContent = String(all.length)
    $('statShow').textContent = String(shown.length)
    $('statSel').textContent = String(selected.size)
    $('chkHead').checked = shown.length > 0 && shown.every((s) => selected.has(s.id))
}

function filterStudents() {
    const kw = $('kw').value.trim().toLowerCase()
    const group = $('groupFilter').value
    const min = $('minScore').value.trim()
    const max = $('maxScore').value.trim()
    shown = all.filter((s) => {
        if (kw && !String(s.id).includes(kw) && !s.name.toLowerCase().includes(kw)) return false
        if (group && s.group !== group) return false
        if (min !== '' && s.score < Number(min)) return false
        if (max !== '' && s.score > Number(max)) return false
        return true
    })
    render()
}

function render() {
    const tbody = $('tbody')
    tbody.innerHTML = ''
    $('empty').style.display = shown.length ? 'none' : ''
    for (const s of shown) {
        const tr = document.createElement('tr')
        const cls = s.score > 0 ? 'score pos' : s.score < 0 ? 'score neg' : 'score'
        tr.innerHTML = `
            <td><input type="checkbox" ${selected.has(s.id) ? 'checked' : ''} /></td>
            <td class="num">${s.id}</td>
            <td></td>
            <td></td>
            <td class="num ${cls}">${s.score}</td>`
        tr.children[2].textContent = s.name
        tr.children[3].textContent = s.group || '未分组'
        tr.children[0].firstElementChild.onchange = (e) => {
            if (e.target.checked) selected.add(s.id)
            else selected.delete(s.id)
            refreshStats()
        }
        tbody.appendChild(tr)
    }
    refreshStats()
}

function loadGroupOptions() {
    const sel = $('groupFilter')
    const cur = sel.value
    const groups = [...new Set(all.map((s) => s.group).filter(Boolean))].sort((a, b) => a.localeCompare(b, 'zh-CN'))
    sel.innerHTML = '<option value="">全部</option>'
    for (const g of groups) {
        const opt = document.createElement('option')
        opt.value = g
        opt.textContent = g
        sel.appendChild(opt)
    }
    sel.value = cur
}

const targets = () => all.filter((s) => selected.has(s.id))

function applyScore(mode, val) {
    const list = targets()
    if (!list.length) return toast('请先勾选学生')
    try {
        for (const s of list) {
            let next = s.score
            if (mode === 'add') next = s.score + val
            else if (mode === 'sub') next = s.score - val
            else if (mode === 'set') next = val
            else if (mode === 'zero') next = 0
            if (next === s.score) continue
            window.SMplugin.sql(`UPDATE students SET score = ${next} WHERE id = ${s.id}`)
            window.SMplugin.addRecord({ id: s.id, changes: next - s.score, 'before-change': s.score }, s.id)
        }
        toast(`已更新 ${list.length} 名学生的积分`)
        reload()
    } catch (err) {
        toast(`操作失败：${err.message || err}`)
    }
}

function applyGroup(groupName) {
    const list = targets()
    if (!list.length) return toast('请先勾选学生')
    const name = groupName.trim()
    try {
        if (name) window.SMplugin.sql(`INSERT OR IGNORE INTO groups (name) VALUES ('${esc(name)}')`)
        for (const s of list) {
            if (name) {
                window.SMplugin.sql(`UPDATE students SET group_id = (SELECT id FROM groups WHERE name = '${esc(name)}') WHERE id = ${s.id}`)
            } else {
                window.SMplugin.sql(`UPDATE students SET group_id = 0 WHERE id = ${s.id}`)
            }
            window.SMplugin.addRecord(`移入小组：${name || '未分组'}`, s.id)
        }
        toast(`已移动 ${list.length} 名学生到「${name || '未分组'}」`)
        reload()
    } catch (err) {
        toast(`操作失败：${err.message || err}`)
    }
}

async function reload() {
    all = await window.SMplugin.getStudents()
    // 清掉已不存在的勾选
    const ids = new Set(all.map((s) => s.id))
    for (const id of selected) if (!ids.has(id)) selected.delete(id)
    loadGroupOptions()
    filterStudents()
}

function bind() {
    $('btnFilter').onclick = filterStudents
    $('btnReset').onclick = () => { $('kw').value = ''; $('groupFilter').value = ''; $('minScore').value = ''; $('maxScore').value = ''; filterStudents() }
    $('kw').oninput = filterStudents
    $('groupFilter').onchange = filterStudents
    $('minScore').oninput = filterStudents
    $('maxScore').oninput = filterStudents

    $('chkHead').onchange = (e) => {
        if (e.target.checked) shown.forEach((s) => selected.add(s.id))
        else shown.forEach((s) => selected.delete(s.id))
        render()
    }
    $('btnAll').onclick = () => { shown.forEach((s) => selected.add(s.id)); render() }
    $('btnInvert').onclick = () => { shown.forEach((s) => selected.has(s.id) ? selected.delete(s.id) : selected.add(s.id)); render() }
    $('btnNone').onclick = () => { selected.clear(); render() }

    $('btnScore').onclick = () => applyScore($('scoreOp').value, num($('scoreVal').value))
    $('btnClearScore').onclick = () => applyScore('zero', 0)
    $('btnGroup').onclick = () => applyGroup($('groupTarget').value)
}

async function init() {
    const info = await window.SMplugin.getPluginInfo()
    if (info) $('pluginInfo').textContent = `${info.name} · ${info.pkg_name}`
    bind()
    await reload()
}
init()
