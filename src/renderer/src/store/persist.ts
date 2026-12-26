// 给 pinia-plugin-persistedstate 用的存储适配器。
// 优先写 cookie；Electron 用 file:// 加载时 cookie 可能不可写，自动回退 localStorage。
const PREFIX = 'starlightpointsmanager_'

function readCookie(key: string): string | null {
  try {
    const name = encodeURIComponent(PREFIX + key) + '='
    const parts = document.cookie ? document.cookie.split(';') : []
    for (const part of parts) {
      const c = part.trim()
      if (c.startsWith(name)) return decodeURIComponent(c.slice(name.length))
    }
  } catch {
    // file:// 下 document.cookie 可能被拒绝
  }
  return null
}

function writeCookie(key: string, value: string): boolean {
  try {
    document.cookie = `${encodeURIComponent(PREFIX + key)}=${encodeURIComponent(value)}; path=/; max-age=31536000; SameSite=Lax`
    return readCookie(key) === value
  } catch {
    return false
  }
}

function clearCookie(key: string): void {
  try {
    document.cookie = `${encodeURIComponent(PREFIX + key)}=; path=/; max-age=0; SameSite=Lax`
  } catch {
    // ignore
  }
}

export const cookieStorage = {
  getItem(key: string): string | null {
    const fromCookie = readCookie(key)
    if (fromCookie !== null) return fromCookie
    try {
      return localStorage.getItem(PREFIX + key)
    } catch {
      return null
    }
  },

  setItem(key: string, value: string): void {
    if (writeCookie(key, value)) {
      // cookie 生效时清掉可能存在的旧 localStorage 副本，避免读到脏数据
      try {
        localStorage.removeItem(PREFIX + key)
      } catch {
        // ignore
      }
      return
    }
    try {
      localStorage.setItem(PREFIX + key, value)
    } catch {
      // ignore
    }
  },

  removeItem(key: string): void {
    clearCookie(key)
    try {
      localStorage.removeItem(PREFIX + key)
    } catch {
      // ignore
    }
  }
}
