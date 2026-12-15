import { create } from 'zustand'
import type { TtsVoice } from './api/speech.js'
import { normalizeLocation, type UserLocation } from './location.js'

export type Locale = 'zh-CN' | 'en-US'

/** 主题偏好；默认跟随系统 */
export type ThemePreference = 'light' | 'dark' | 'system'

/** 上下文模式：自动=按估算预算收缩历史；标准=固定保留最近轮数；最大化=尽量全部，超限自动截断重试 */
export type ContextMode = 'auto' | 'standard' | 'max'

/** 界面字号：标准 / 大 / 超大，映射到根字号变量 */
export type FontScale = 'm' | 'l' | 'xl'

/** 本机设置，存 localStorage：API Key、语言、主题、位置、朗读音色、深度思考与智能搜索开关、侧边栏收起状态 */
type Settings = {
  apiKey: string | null
  locale: Locale
  themePreference: ThemePreference
  location: UserLocation | null
  ttsVoice: TtsVoice
  thinking: boolean
  search: boolean
  siderCollapsed: boolean
  contextMode: ContextMode
  fontScale: FontScale
  /** 回复完成后自动朗读（方案B；朗读音色走 ttsVoice） */
  autoSpeak: boolean
  /** 回复下方显示该回复所用人设卡名称；默认关闭 */
  showCardTag: boolean
}

const KEYS = {
  apiKey: 'chat-demo:api-key',
  locale: 'chat-demo:locale',
  location: 'chat-demo:location',
  themePreference: 'chat-demo:theme-preference',
  ttsVoice: 'chat-demo:tts-voice',
  thinking: 'chat-demo:thinking',
  search: 'chat-demo:search',
  siderCollapsed: 'chat-demo:sider-collapsed',
  contextMode: 'chat-demo:context-mode',
  fontScale: 'chat-demo:font-scale',
  autoSpeak: 'chat-demo:auto-speak',
  showCardTag: 'chat-demo:show-card-tag',
} as const

const read = (key: string) => {
  try {
    return localStorage.getItem(key)
  } catch {
    return null
  }
}

const write = (key: string, value: string | null) => {
  try {
    if (value === null) {
      localStorage.removeItem(key)
    } else {
      localStorage.setItem(key, value)
    }
  } catch {
    // 存储不可用时只在内存中生效
  }
}

/** 位置选择模式跟随浏览器语言，与应用内选择的界面语言无关。 */
export const isChineseBrowser = (): boolean =>
  (typeof navigator === 'undefined' ? 'zh' : navigator.language).toLowerCase().startsWith('zh')

const initialLocale = (): Locale => {
  const saved = read(KEYS.locale)
  if (saved === 'zh-CN' || saved === 'en-US') {
    return saved
  }
  return isChineseBrowser() ? 'zh-CN' : 'en-US'
}

const initialLocation = (): UserLocation | null => {
  try {
    const location = normalizeLocation(JSON.parse(read(KEYS.location) ?? 'null'))
    if (!location) {
      return null
    }
    return isChineseBrowser()
      ? location.region === 'CN' && location.province
        ? location
        : null
      : { region: location.region }
  } catch {
    return null
  }
}

/** 未保存过时跟随系统 */
const initialThemePreference = (): ThemePreference => {
  const saved = read(KEYS.themePreference)
  return saved === 'light' || saved === 'dark' ? saved : 'system'
}

/** 未保存过时使用服务端默认音色 stella（海星） */
const initialTtsVoice = (): TtsVoice => (read(KEYS.ttsVoice) === 'tide' ? 'tide' : 'stella')

/** 未保存过时默认自动模式 */
const initialContextMode = (): ContextMode => {
  const saved = read(KEYS.contextMode)
  return saved === 'standard' || saved === 'max' ? saved : 'auto'
}

/** 未保存过时使用标准字号 */
const initialFontScale = (): FontScale => {
  const saved = read(KEYS.fontScale)
  return saved === 'l' || saved === 'xl' ? saved : 'm'
}

export const useSettings = create<Settings>(() => ({
  apiKey: read(KEYS.apiKey),
  locale: initialLocale(),
  location: initialLocation(),
  themePreference: initialThemePreference(),
  ttsVoice: initialTtsVoice(),
  thinking: read(KEYS.thinking) === 'true',
  search: read(KEYS.search) === 'true',
  siderCollapsed: read(KEYS.siderCollapsed) === 'true',
  contextMode: initialContextMode(),
  fontScale: initialFontScale(),
  autoSpeak: read(KEYS.autoSpeak) === 'true',
  showCardTag: read(KEYS.showCardTag) === 'true',
}))

export const setLocale = (locale: Locale) => {
  write(KEYS.locale, locale)
  useSettings.setState({ locale })
}

export const setLocation = (value: UserLocation | null) => {
  const location = normalizeLocation(value)
  write(KEYS.location, location ? JSON.stringify(location) : null)
  useSettings.setState({ location })
}

export const setThemePreference = (themePreference: ThemePreference) => {
  write(KEYS.themePreference, themePreference)
  useSettings.setState({ themePreference })
}

export const setTtsVoice = (ttsVoice: TtsVoice) => {
  write(KEYS.ttsVoice, ttsVoice)
  useSettings.setState({ ttsVoice })
}

export const setApiKey = (apiKey: string | null) => {
  write(KEYS.apiKey, apiKey)
  useSettings.setState({ apiKey })
}

export const setThinking = (thinking: boolean) => {
  write(KEYS.thinking, String(thinking))
  useSettings.setState({ thinking })
}

export const setSearch = (search: boolean) => {
  write(KEYS.search, String(search))
  useSettings.setState({ search })
}

export const setSiderCollapsed = (siderCollapsed: boolean) => {
  write(KEYS.siderCollapsed, String(siderCollapsed))
  useSettings.setState({ siderCollapsed })
}

export const setContextMode = (contextMode: ContextMode) => {
  write(KEYS.contextMode, contextMode)
  useSettings.setState({ contextMode })
}

export const setFontScale = (fontScale: FontScale) => {
  write(KEYS.fontScale, fontScale)
  useSettings.setState({ fontScale })
}

export const setAutoSpeak = (autoSpeak: boolean) => {
  write(KEYS.autoSpeak, String(autoSpeak))
  useSettings.setState({ autoSpeak })
}

export const setShowCardTag = (showCardTag: boolean) => {
  write(KEYS.showCardTag, String(showCardTag))
  useSettings.setState({ showCardTag })
}
