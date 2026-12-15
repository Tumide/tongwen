/**
 * 聊天背景图（v1）：
 * - 用户在设置里选择本地图片，画布压缩后以 dataURL 存 localStorage（chat-demo:chat-bg）；
 * - 应用到聊天内容区的 --tongwen-chat-bg CSS 变量，蒙层颜色随主题由 theme.css 控制；
 * - 图片仅存本机，不上传。
 */

import { translate } from '../../i18n/index.js'

const BG_KEY = 'chat-demo:chat-bg'

export const getChatBg = (): string => {
  try {
    return localStorage.getItem(BG_KEY) ?? ''
  } catch {
    return ''
  }
}

/** 应用到页面（挂载时与更换后调用） */
export const applyChatBg = (): void => {
  const bg = getChatBg()
  const root = document.documentElement
  if (bg) {
    root.style.setProperty('--tongwen-chat-bg', `url("${bg}")`)
  } else {
    root.style.removeProperty('--tongwen-chat-bg')
  }
}

/** 画布压缩：最长边限 1440px，JPEG 0.85，控制 localStorage 体积 */
const compressImage = (file: File): Promise<string> =>
  new Promise((resolve, reject) => {
    const url = URL.createObjectURL(file)
    const img = new Image()
    img.onload = () => {
      URL.revokeObjectURL(url)
      const scale = Math.min(1, 1440 / Math.max(img.width, img.height))
      const canvas = document.createElement('canvas')
      canvas.width = Math.round(img.width * scale)
      canvas.height = Math.round(img.height * scale)
      const ctx = canvas.getContext('2d')
      if (!ctx) {
        reject(new Error('canvas unavailable'))
        return
      }
      ctx.drawImage(img, 0, 0, canvas.width, canvas.height)
      resolve(canvas.toDataURL('image/jpeg', 0.85))
    }
    img.onerror = () => {
      URL.revokeObjectURL(url)
      reject(new Error('image decode failed'))
    }
    img.src = url
  })

/** 更换背景图；返回压缩后的 dataURL */
export const setChatBgFrom = async (file: File): Promise<string> => {
  const dataUrl = await compressImage(file)
  try {
    localStorage.setItem(BG_KEY, dataUrl)
  } catch {
    throw new Error(translate('chatbgStorageFull'))
  }
  applyChatBg()
  return dataUrl
}

/** 清除背景图 */
export const clearChatBg = (): void => {
  try {
    localStorage.removeItem(BG_KEY)
  } catch {
    /* 静默失败 */
  }
  applyChatBg()
}
