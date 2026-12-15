/** 主题主色（番茄小说式可选）：青碧为默认，切换即写入 body data-accent */

export const ACCENTS = [
  { id: 'jade', label: '青碧', color: 'rgb(16, 152, 122)' },
  { id: 'tomato', label: '番茄红', color: 'rgb(230, 68, 56)' },
  { id: 'tangerine', label: '暖橙', color: 'rgb(235, 120, 10)' },
  { id: 'violet', label: '紫罗兰', color: 'rgb(122, 84, 230)' },
  { id: 'azure', label: '海蓝', color: 'rgb(86, 134, 254)' },
] as const

export type AccentId = (typeof ACCENTS)[number]['id']

const ACCENT_KEY = 'chat-demo:accent'

export const getAccent = (): AccentId => {
  try {
    const value = localStorage.getItem(ACCENT_KEY) as AccentId | null
    return value && ACCENTS.some((a) => a.id === value) ? value : 'jade'
  } catch {
    return 'jade'
  }
}

export const setAccent = (id: AccentId): void => {
  try {
    localStorage.setItem(ACCENT_KEY, id)
  } catch {
    /* 静默失败 */
  }
  applyAccent()
}

/** 应用到页面（启动时与切换后调用） */
export const applyAccent = (): void => {
  const accent = getAccent()
  if (accent === 'jade') {
    delete document.body.dataset.accent
  } else {
    document.body.dataset.accent = accent
  }
}
