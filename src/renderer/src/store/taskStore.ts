import { defineStore } from 'pinia'
import { ref } from 'vue'
import { studentsInfo } from './store'
import { cookieStorage } from './persist'

export type Task = {
  id: number
  title: string
  undone: number[]
  done: number[]
}

export const useTasksStore = defineStore(
  'tasks',
  () => {
    const tasks = ref<Task[]>([])

    function allStudentIds(): number[] {
      const data = studentsInfo()
      return data.studentsScore.map((s: any) => s.id)
    }

    function createTask(title: string): number {
      const name = String(title ?? '').trim()
      const id = Date.now() + Math.floor(Math.random() * 1000)
      tasks.value.push({
        id,
        title: name,
        undone: allStudentIds(),
        done: []
      })
      return id
    }

    function renameTask(id: number, title: string) {
      const name = String(title ?? '').trim()
      const task = tasks.value.find((t) => t.id === id)
      if (task && name) task.title = name
    }

    function removeTask(id: number) {
      tasks.value = tasks.value.filter((t) => t.id !== id)
    }

    function toggleStudent(taskId: number, studentId: number) {
      const task = tasks.value.find((t) => t.id === taskId)
      if (!task) return
      if (task.undone.includes(studentId)) {
        task.undone = task.undone.filter((id) => id !== studentId)
        if (!task.done.includes(studentId)) task.done.push(studentId)
      } else if (task.done.includes(studentId)) {
        task.done = task.done.filter((id) => id !== studentId)
        if (!task.undone.includes(studentId)) task.undone.push(studentId)
      }
    }

    function resetMembers(taskId: number) {
      const task = tasks.value.find((t) => t.id === taskId)
      if (!task) return
      task.undone = allStudentIds()
      task.done = []
    }

    return {
      tasks,
      createTask,
      renameTask,
      removeTask,
      toggleStudent,
      resetMembers
    }
  },
  {
    persist: {
      key: 'tasks',
      storage: cookieStorage
    }
  }
)
